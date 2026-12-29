// Publishes a checked list of accounts as mute sets (NIP-51, kind 30029), signed with the watcher's own key.
//   node scripts/mute-sets.mjs lists/evmorbit-2026-12-29.txt evmorbit          a rehearsal: sends nothing
//   node scripts/mute-sets.mjs lists/evmorbit-2026-12-29.txt evmorbit --send
// With --profile, only the bot's profile and relay list.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { finalizeEvent, generateSecretKey, getPublicKey, nip19, SimplePool } from 'nostr-tools'

const RELAYS = ['relay.hivescope.xyz', 'relay.primal.net', 'relay.ditto.pub', 'nos.lol', 'nostr.mom', 'offchain.pub', 'nostr.bitcoiner.social'].map((h) => `wss://${h}`)
const PER_SET = 500 // about 37 KB: many relays refuse events over 64 KB
const [file, name] = process.argv.slice(2), send = process.argv.includes('--send')

// The secret key is never printed.
const dir = join(homedir(), '.config/spam-watch'), keyFile = join(dir, 'key')
mkdirSync(dir, { recursive: true, mode: 0o700 })
try { writeFileSync(keyFile, Buffer.from(generateSecretKey()).toString('hex') + '\n', { mode: 0o600, flag: 'wx' }) } catch (e) { if (e.code !== 'EEXIST') throw e }
const key = Uint8Array.from(Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'hex')), me = getPublicKey(key)

const keys = [...new Set(readFileSync(file, 'utf8').split('\n').filter(Boolean))]
if (!keys.length || !keys.every((k) => /^[0-9a-f]{64}$/.test(k))) throw new Error('the list must hold one hex public key per line')
const day = file.match(/\d{4}-\d\d-\d\d/)?.[0], total = Math.ceil(keys.length / PER_SET), created_at = Math.floor(Date.now() / 1000)
const about = `Throwaway accounts of the ${name} spam campaign, seen until ${day}. Each one posted its link at least twice; no note without the link and none from before the campaign was found on the relays checked. Made by a program: if your account is here by mistake, reply to this account.`
// The picture is assets/avatar.png.
const events = [
  { kind: 0, content: JSON.stringify({ name: 'Spam Watch', about: 'Bot. Publishes mute sets (kind 30029) of spam campaigns on Nostr. Run by nostr:npub1v7nf76fh474q4dnqfjpnkyqsmg439n5uw9x9jdpvzmmgczvrwhcsuhvl8a', picture: 'https://blossom.primal.net/21888e7eccd7f820e2eeccb04e0a5c01ebeedc0e528a33f2db3c4ee6e7a5737c.png', bot: true }), tags: [] },
  { kind: 10002, content: '', tags: RELAYS.map((r) => ['r', r, 'write']) },
  ...Array.from({ length: total }, (_, i) => ({
    kind: 30029, content: '',
    tags: [['d', `${name}-${i + 1}`], ['title', `${name} spam ${i + 1}/${total}`], ['description', about], ...keys.slice(i * PER_SET, (i + 1) * PER_SET).map((k) => ['p', k])],
  })),
].map((t) => finalizeEvent({ ...t, created_at }, key))

console.log(`${nip19.npubEncode(me)}: ${keys.length} accounts, ${total} sets`)
const pool = new SimplePool()
for (const e of process.argv.includes('--profile') ? events.slice(0, 2) : events) {
  const label = `kind ${e.kind} ${e.tags.find((t) => t[0] === 'd')?.[1] ?? ''} ${Math.ceil(JSON.stringify(e).length / 1024)} KB`
  if (!send) { console.log(label, e.kind === 0 ? e.content : ''); continue }
  const r = await Promise.allSettled(pool.publish(RELAYS, e).map((p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 15_000))])))
  console.log(label, r.map((x, i) => `${RELAYS[i].slice(6)} ${x.status === 'fulfilled' ? 'ok' : String(x.reason?.message ?? x.reason).slice(0, 80)}`).join(' | '))
  await new Promise((ok) => setTimeout(ok, 1500))
}
if (!send) console.log(about, '\nrehearsal: nothing sent')
process.exit(0)
