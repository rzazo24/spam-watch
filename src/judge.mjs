import { BIG_CROWD, MIN_SIGNALS } from './config.mjs'

const pct = (x) => `${Math.round(x * 100)}%`

/** Each signal alone has an innocent explanation (a viral story, a new app): a campaign needs several. Unknown (null) counts for nothing. */
export function judge(m, { follows = null, asked = 0, ageDays = null, listed = null } = {}, before = null) {
  const signals = [
    [m.replies >= 0.7, `${pct(m.replies)} are replies`],
    [m.repeated >= 0.7, `${pct(m.repeated)} of the sentences are repeats`],
    [follows !== null && asked >= 10 && follows / asked <= 0.2, follows === null ? 'follow lists: not known' : `${follows} of ${asked} accounts follow anyone`],
    [ageDays !== null && ageDays <= 90, ageDays === null ? 'domain age: not known' : `domain registered ${ageDays} days ago`],
    [listed === true, listed === null ? 'Scam Sniffer list: not read' : listed ? "on Scam Sniffer's blocklist" : "not on Scam Sniffer's blocklist"],
  ]
  const yes = signals.filter(([on]) => on).length
  // someone's bots can be a dozen steady accounts: what is there every day is not a new campaign
  const steady = m.usual * 2 >= m.keys.length && before !== 'campaign'
  const [, [repeats], [alone]] = signals
  const enough = yes >= MIN_SIGNALS || (m.keys.length >= BIG_CROWD && repeats && alone)
  return { campaign: enough && !steady, steady, yes, signals: signals.map(([on, text]) => ({ on, text })) }
}
