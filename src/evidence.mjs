import { withFollows } from './relays.mjs'

// None of these opens the link itself.
const get = async (url, ms = 20_000) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'spam-watch' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export async function ageDays(site, now) {
  if (site.includes('/')) return null
  try {
    const d = await get(`https://rdap.org/domain/${encodeURIComponent(site)}`)
    const t = Date.parse(d.events?.find((e) => e.eventAction === 'registration')?.eventDate)
    return Number.isNaN(t) ? null : Math.max(0, Math.floor((now - t / 1000) / 86400))
  } catch { return null }
}

let list // one download per run, only when there is something to look up
export async function listed(site) {
  try {
    list ??= get('https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json', 60_000)
    return (await list).some((d) => typeof d === 'string' && (d === site || d.endsWith(`.${site}`)))
  } catch { return null }
}

export async function gather(site, m, relays, now) {
  const step = Math.max(1, Math.floor(m.keys.length / 40)), sample = m.keys.filter((_, i) => i % step === 0).slice(0, 40)
  const [follows, age, on] = await Promise.all([withFollows(relays, sample), ageDays(site, now), listed(site)])
  return { follows, asked: sample.length, ageDays: age, listed: on }
}
