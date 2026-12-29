import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sentences, site, sites } from '../src/links.mjs'
import { count, empty, hub, measure, prune } from '../src/tally.mjs'
import { judge } from '../src/judge.mjs'
import { onList } from '../src/evidence.mjs'
import { entry } from '../src/report.mjs'

const now = 1_797_900_000 + 1800
let n = 0
const hex = (x) => x.toString(16).padStart(64, '0')
const id = (i) => hex(i).split('').reverse().join('') // differs in the first characters, as real ids do
const note = (key, content, over = {}) => ({ id: id(++n), pubkey: hex(key), created_at: now - 60, content, tags: [], ...over })

test('links: the domain, whatever the subdomain or the ref code', () => {
  assert.equal(site('ai.evmnest.cc', '/?ref=a'), 'evmnest.cc')
  assert.equal(site('shop.example.co.uk'), 'example.co.uk')
  assert.equal(site('i.nostr.build'), null)
  assert.equal(site('scam.pages.dev'), 'scam.pages.dev')
  assert.equal(site('t.me', '/channel/12?x=1'), 't.me/channel')
  assert.deepEqual([...sites('a https://ai.evmnest.cc/?ref=1 b https://pixel.evmnest.cc c https://youtu.be/x').keys()], ['evmnest.cc'])
})

test('links: a warning with the domain defanged is not one more link', () => {
  assert.equal(sites("Don't open ai.evmnest[.]cc or hxxps://ai.evmnest.cc").size, 0)
})

test('sentences: links, numbers, hashtags and emoji do not tell two copies apart', () => {
  assert.deepEqual(sentences('🎁 Claim 0.5 ETH! https://a.cc/?ref=1 #eth'), sentences('Claim 2 ETH https://a.cc/?ref=2'))
  assert.notDeepEqual(sentences('Claim your ETH'), sentences('Read my article'))
  const [a, b] = [sentences('Claim your bonus! Scan wallet: https://a.cc'), sentences('Snapshot ready. Scan wallet: https://a.cc')]
  assert.equal(a.filter((x) => b.includes(x)).length, 1)
})

test('a note on two relays, or read twice, counts once', () => {
  const s = empty(), e = note(1, 'https://a.cc')
  count(s, [e], 'wss://one', now); count(s, [e], 'wss://two', now); count(s, [e], 'wss://two', now)
  const m = measure(s.sites['a.cc'], now)
  assert.deepEqual([m.keys.length, m.notes, m.relays.length], [1, 1, 2])
})

test('one account posting a lot is one account', () => {
  const s = empty()
  count(s, Array.from({ length: 50 }, () => note(7, 'https://a.cc')), 'wss://one', now)
  assert.equal(measure(s.sites['a.cc'], now).keys.length, 1)
})

const crowd = (text, tags) => { const s = empty(); count(s, Array.from({ length: 60 }, (_, i) => note(100 + i, text(i), { tags })), 'wss://one', now); return measure(s.sites['a.cc'], now) }

test('a wave of throwaway accounts is a campaign; a viral story is not', () => {
  const wave = crowd((i) => `Claim your ETH https://x.a.cc/?ref=${i}`, [['e', 'x']])
  assert.equal(judge(wave, { follows: 0, asked: 40, ageDays: 29, listed: true }).campaign, true)
  assert.equal(judge(wave).campaign, false, 'two signals and nothing else known')
  const story = crowd((i) => `${'abcdefghijklmnopqrstuvwxyz'[i % 26].repeat(i + 1)} https://a.cc/story`, [])
  assert.equal(judge(story, { follows: 38, asked: 40, ageDays: 20, listed: false }).campaign, false)
})

test('what was already there on earlier days is not a new campaign', () => {
  const s = empty(), day = 86400
  const wave = (at) => Array.from({ length: 60 }, (_, i) => note(100 + i, 'Buy https://a.cc', { created_at: at, tags: [['e', 'x']] }))
  count(s, wave(now - 2 * day), 'wss://one', now - 2 * day)
  prune(s, now)
  assert.equal(s.sites['a.cc'].days[new Date((now - 2 * day) * 1000).toISOString().slice(0, 10)], 60)
  count(s, wave(now - 60), 'wss://one', now)
  const j = judge(measure(s.sites['a.cc'], now), { follows: 0, asked: 40 })
  assert.deepEqual([j.campaign, j.steady], [false, true])
})

test('pruning forgets what hardly anyone linked to', () => {
  const s = empty()
  count(s, [note(1, 'https://a.cc', { created_at: now - 2 * 86400 })], 'wss://one', now)
  prune(s, now)
  assert.deepEqual([s.sites, s.seen], [{}, {}])
})

test('the report never carries a live link', () => {
  const s = empty()
  count(s, Array.from({ length: 12 }, (_, i) => note(i, 'Go `now` https://x.a.cc/?ref=1')), 'wss://one', now)
  const m = measure(s.sites['a.cc'], now), text = entry('a.cc', m, judge(m), s.sites['a.cc'].examples, now)
  assert.doesNotMatch(text, /https?:|a\.cc/)
  assert.match(text, /a\[\.\]cc/)
})

test('a site that a campaign links to along with its own is not a campaign', () => {
  const s = empty()
  count(s, Array.from({ length: 80 }, (_, i) => note(100 + i, `Mine https://camp.cc and https://${i < 40 ? 'relay-a' : 'relay-b'}.org/x`)), 'wss://one', now)
  count(s, Array.from({ length: 40 }, (_, i) => note(500 + i, 'Other https://other.cc')), 'wss://one', now)
  count(s, Array.from({ length: 5 }, (_, i) => note(500 + i, 'Both https://other.cc https://camp.cc')), 'wss://one', now)
  const of = (x) => hub(s, x, measure(s.sites[x], now))
  assert.deepEqual(['relay-a.org', 'relay-b.org', 'camp.cc', 'other.cc'].map(of), ['camp.cc', 'camp.cc', null, null])
})

test('two sites with the very same accounts: one stands for both', () => {
  const s = empty()
  count(s, Array.from({ length: 40 }, (_, i) => note(100 + i, 'https://a.cc https://b.cc')), 'wss://one', now)
  assert.deepEqual(['a.cc', 'b.cc'].map((x) => hub(s, x, measure(s.sites[x], now))), [null, 'a.cc'])
})

test('a big crowd needs only to repeat itself and follow nobody', () => {
  const m = { keys: Array(300).fill('k'), notes: 300, replies: 0, repeated: 0.9, usual: 20 }
  assert.equal(judge(m, { follows: 0, asked: 40 }).campaign, true)
  assert.equal(judge({ ...m, keys: Array(299).fill('k') }, { follows: 0, asked: 40 }).campaign, false)
  assert.equal(judge({ ...m, repeated: 0.1 }, { follows: 0, asked: 40, ageDays: 80 }).campaign, false, 'news bots')
})

test('a campaign that goes on for days is still a campaign', () => {
  const m = { keys: Array(300).fill('k'), notes: 300, replies: 1, repeated: 1, usual: 400 }
  assert.equal(judge(m, { follows: 0, asked: 40 }).campaign, false)
  assert.equal(judge(m, { follows: 0, asked: 40 }, 'campaign').campaign, true)
})

test('a bad page under a big domain does not put the domain on the list', () => {
  assert.equal(onList(['scam.yahoo.com'], 'yahoo.com', 'finance.yahoo.com'), false)
  assert.equal(onList(['ai.evmnest.cc'], 'evmnest.cc', 'ai.evmnest.cc'), true)
})
