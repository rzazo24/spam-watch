import { SAME_CROWD } from './config.mjs'
import { sentences, sites } from './links.mjs'

const HOUR = 3600, DAY = 86400
const hourOf = (t) => Math.floor(t / HOUR), dayOf = (t) => new Date(t * 1000).toISOString().slice(0, 10)
const EXAMPLES = 3

export const empty = () => ({ lastRun: 0, seen: {}, sites: {} })

/** Adds the notes of one relay. A note already counted only adds the relay. */
export function count(state, notes, relay, now) {
  for (const e of notes) {
    const found = sites(e.content)
    if (!found.size) continue
    const id = e.id.slice(0, 16), again = id in state.seen, h = hourOf(e.created_at)
    state.seen[id] = e.created_at
    for (const [s, host] of found) {
      const site = state.sites[s] ??= { first: now, days: {}, hours: {}, examples: [] }
      const b = site.hours[h] ??= { keys: {}, notes: 0, replies: 0, sentences: {}, relays: {}, hosts: {} }
      ;(b.relays[relay] ??= {})[e.pubkey] = 1
      if (again) continue
      b.keys[e.pubkey] = 1
      b.notes++
      b.hosts[host] = (b.hosts[host] ?? 0) + 1
      if (e.tags.some((t) => t[0] === 'e')) b.replies++
      for (const t of sentences(e.content)) b.sentences[t] = (b.sentences[t] ?? 0) + 1
      if (site.examples.length < EXAMPLES) site.examples.push({ id: e.id, text: e.content.slice(0, 200) })
    }
  }
}

/** Past days are kept as one number each; what hardly anyone linked to is forgotten. */
export function prune(state, now) {
  for (const [id, t] of Object.entries(state.seen)) if (t < now - 3 * HOUR) delete state.seen[id]
  const oldest = dayOf(now - 14 * DAY)
  for (const [s, site] of Object.entries(state.sites)) {
    for (const [h, b] of Object.entries(site.hours)) {
      if (+h > hourOf(now) - 24) continue
      const d = dayOf(h * HOUR), keys = Object.keys(b.keys).length
      site.days[d] = Math.max(site.days[d] ?? 0, keys) // the busiest hour of the day
      delete site.hours[h]
    }
    for (const [d, keys] of Object.entries(site.days)) if (d < oldest || keys < 3) delete site.days[d]
    if (!Object.keys(site.hours).length && !Object.keys(site.days).length && !site.told) delete state.sites[s]
  }
}

/** The busiest of the last two clock hours, with what the earlier days say. */
export function measure(site, now) {
  const at = [hourOf(now), hourOf(now) - 1].map((h) => site.hours[h]).filter(Boolean)
  if (!at.length) return null
  const b = at.reduce((x, y) => (Object.keys(y.keys).length > Object.keys(x.keys).length ? y : x))
  const keys = Object.keys(b.keys), said = Object.values(b.sentences), total = said.reduce((x, y) => x + y, 0)
  return {
    keys, notes: b.notes, replies: b.replies / b.notes, repeated: total ? 1 - said.length / total : 0,
    usual: Math.max(0, ...Object.values(site.days)),
    relays: Object.entries(b.relays).map(([r, k]) => [r, Object.keys(k).length]).sort((x, y) => y[1] - x[1]),
    host: Object.entries(b.hosts).sort((x, y) => y[1] - x[1])[0][0],
  }
}

const crowd = (site) => new Set(Object.values(site.hours).flatMap((b) => Object.keys(b.keys))) // of the last day

/** The busiest site that nearly all of these accounts link to as well, if it is busier than this one. */
export function hub(state, name, m) {
  const size = crowd(state.sites[name]).size
  let best = null
  for (const [s, site] of Object.entries(state.sites)) {
    if (s === name) continue
    const c = crowd(site)
    if (c.size < size || (c.size === size && s > name) || c.size <= (best?.size ?? 0)) continue
    if (m.keys.filter((k) => c.has(k)).length >= m.keys.length * SAME_CROWD) best = { site: s, size: c.size }
  }
  return best?.site ?? null
}
