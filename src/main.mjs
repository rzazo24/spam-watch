import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { GROWTH, MIN_KEYS, PAGES, RELAYS } from './config.mjs'
import { gather } from './evidence.mjs'
import { judge } from './judge.mjs'
import { newest } from './relays.mjs'
import { companion, entry } from './report.mjs'
import { count, empty, hub, measure, prune } from './tally.mjs'

const dir = process.env.SPAM_WATCH_STATE ?? join(homedir(), '.local/state/spam-watch')
const file = join(dir, 'state.json')
const now = Math.floor(Date.now() / 1000)

async function load() {
  try { return JSON.parse(await readFile(file, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return empty(); throw e }
}

const state = await load()

if (process.argv.includes('--status')) {
  console.log(`last run ${state.lastRun ? new Date(state.lastRun * 1000).toISOString() : 'never'}, ${Object.keys(state.sites).length} sites`)
  const top = Object.entries(state.sites).map(([s, x]) => [s, measure(x, now), x.told]).filter(([, m]) => m).sort((a, b) => b[1].keys.length - a[1].keys.length)
  for (const [s, m, told] of top.slice(0, 15)) console.log(`${String(m.keys.length).padStart(5)} accounts  ${s}${told ? `  (${told.verdict})` : ''}`)
  process.exit(0)
}

const since = Math.max(state.lastRun - 300, now - 3600)
const reads = await Promise.all(RELAYS.map((r) => newest(r, since, PAGES, now)))
for (const r of reads) {
  count(state, r.notes, r.url, now)
  console.log(`${r.url}: ${r.notes.length} notes, ${Math.round((now - r.from) / 60)} min${r.complete ? '' : ', a sample'}${r.error ? ` (${r.error})` : ''}`)
}
if (reads.every((r) => !r.notes.length)) { console.error('no relay gave any note'); process.exit(1) }
prune(state, now)

async function report(text) {
  await mkdir(join(dir, 'reports'), { recursive: true })
  await appendFile(join(dir, 'reports', `${new Date(now * 1000).toISOString().slice(0, 10)}.md`), text + '\n')
}

for (const [s, site] of Object.entries(state.sites)) {
  const m = measure(site, now)
  if (!m || m.keys.length < MIN_KEYS) continue
  const of = hub(state, s, m)
  if (of) {
    const verdict = `same crowd as ${of}`
    if (site.told?.verdict !== verdict) { await report(companion(s, of, m, now)); console.log(`${s}: ${verdict}`) }
    site.told = { at: now, seen: now, keys: m.keys.length, verdict }
    continue
  }
  // told once; again if it grows a lot, or after a week of silence
  if (site.told && m.keys.length < site.told.keys * GROWTH && now - site.told.seen < 7 * 86400) { site.told.seen = now; continue }
  const facts = await gather(s, m, RELAYS, now), j = judge(m, facts, site.told?.verdict)
  if (!j.campaign && !j.steady && (facts.follows === null || facts.listed === null)) { console.log(`${s}: some evidence could not be read, next time`); continue }
  const verdict = j.campaign ? 'campaign' : j.steady ? 'steady' : 'not enough signals'
  site.told = { at: now, seen: now, keys: m.keys.length, verdict }
  await report(entry(s, m, j, site.examples, now))
  console.log(`${verdict}: ${s}, ${m.keys.length} accounts, ${j.yes} signals`)
}

state.lastRun = now
await mkdir(dir, { recursive: true })
await writeFile(`${file}.tmp`, JSON.stringify(state))
await rename(`${file}.tmp`, file)
process.exit(0) // sockets still closing
