import { createHash } from 'node:crypto'
import { KNOWN, SHARED_HOSTS, SHARED_PATHS } from './config.mjs'

const LINK = /https?:\/\/([a-z0-9][a-z0-9.-]*\.[a-z][a-z0-9-]+)(?::\d+)?(\/[^\s"'<>)\]]*)?/gi
const SECOND_LEVEL = /^(com?|net|org|gov|edu|ac|or|ne|go)\.[a-z]{2}$/ // co.uk, com.au…

/** The part of a link that a campaign cannot change for free. Null: a place where everybody links to. */
export function site(host, path = '') {
  const parts = host.toLowerCase().replace(/\.+$/, '').split('.')
  const last = parts.slice(-2).join('.')
  const domain = SECOND_LEVEL.test(last) ? parts.slice(-3).join('.') : last
  if (SHARED_PATHS.has(domain)) return `${domain}/${path.split(/[/?#]/)[1] ?? ''}`.slice(0, 80)
  if (SHARED_HOSTS.has(domain)) return parts.join('.')
  return KNOWN.has(domain) ? null : domain
}

export function sites(text) {
  const out = new Map() // site → the host as written
  for (const [, host, path] of text.matchAll(LINK)) {
    const s = site(host, path)
    if (s && !out.has(s)) out.set(s, host.toLowerCase())
  }
  return out
}

/** One mark per sentence, the same whatever the links, numbers, emoji or mentions: campaigns shuffle a few sentences so that no two messages are equal. */
export function sentences(text) {
  const bare = text.toLowerCase().replace(/https?:\/\/\S+/g, '\n').replace(/nostr:\S+/g, ' ').replace(/#\S+/g, ' ')
  const parts = bare.split(/[.!?:;]+(?=\s|$)|\n+/).map((p) => p.replace(/[^\p{L}]+/gu, ' ').trim()).filter((p) => p.length > 5)
  return [...new Set(parts)].slice(0, 20).map((p) => createHash('sha256').update(p).digest('hex').slice(0, 10))
}
