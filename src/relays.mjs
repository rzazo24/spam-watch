const isNote = (e) => e && typeof e.id === 'string' && /^[0-9a-f]{64}$/.test(e.id) && typeof e.pubkey === 'string' && /^[0-9a-f]{64}$/.test(e.pubkey) &&
  Number.isInteger(e.created_at) && typeof e.content === 'string' && Array.isArray(e.tags)

/** Runs `use(ask)` over one connection; ask(filter) gives { events, error? }. */
export function withRelay(url, use, wait = 12_000) {
  return new Promise((done) => {
    const ws = new WebSocket(url)
    let pending = null, n = 0, over = false
    const finish = (r) => { if (over) return; over = true; clearTimeout(opening); try { ws.close() } catch { /* already closed */ } done(r) }
    const settle = (error) => { const p = pending; pending = null; if (p) { clearTimeout(p.timer); p.ok({ events: p.events, error }) } }
    const opening = setTimeout(() => { finish({ error: 'did not open' }) }, wait)
    const ask = (filter) => new Promise((ok) => {
      if (over || ws.readyState !== WebSocket.OPEN) return ok({ events: [], error: 'closed' })
      const id = `s${++n}`
      pending = { id, ok, events: [], timer: setTimeout(() => settle('timeout'), wait) }
      ws.send(JSON.stringify(['REQ', id, filter]))
    })
    ws.onopen = async () => {
      clearTimeout(opening)
      try { finish({ value: await use(ask) }) } catch (e) { finish({ error: e.message }) }
    }
    ws.onmessage = ({ data }) => {
      let m
      try { m = JSON.parse(data) } catch { return }
      if (!Array.isArray(m) || !pending || m[1] !== pending.id) return
      if (m[0] === 'EVENT' && isNote(m[2])) pending.events.push(m[2])
      else if (m[0] === 'EOSE') { ws.send(JSON.stringify(['CLOSE', pending.id])); settle() }
      else if (m[0] === 'CLOSED') settle(String(m[2] ?? 'closed by the relay').slice(0, 120))
    }
    ws.onerror = () => { settle('connection error'); finish({ error: 'connection error' }) }
    ws.onclose = () => { settle('connection closed'); finish({ error: 'connection closed' }) }
  })
}

/** The newest notes back to `since`, or as many as fit in `pages`. */
export async function newest(url, since, pages, now) {
  const notes = new Map()
  let until = now, error
  const r = await withRelay(url, async (ask) => {
    for (let i = 0; i < pages; i++) {
      const page = await ask({ kinds: [1], since, until, limit: 500 })
      const before = notes.size
      for (const e of page.events) if (e.created_at >= since && e.created_at <= now) notes.set(e.id, e)
      error = page.error
      if (error || notes.size === before) return i > 0 || !error
      until = Math.min(...page.events.map((e) => e.created_at))
    }
    return false
  })
  return { url, notes: [...notes.values()], from: until, complete: r.value === true && !error, error: error ?? r.error }
}

/** Which of these accounts follow someone (kind 3): real ones nearly always do, throwaway ones never. */
export async function withFollows(urls, authors) {
  const found = new Set()
  let answered = 0
  await Promise.all(urls.map((u) => withRelay(u, async (ask) => {
    const { events, error } = await ask({ kinds: [3], authors, limit: 500 })
    if (!error) answered++
    for (const e of events) if (e.tags.some((t) => t[0] === 'p')) found.add(e.pubkey)
  })))
  return answered ? authors.filter((a) => found.has(a)).length : null
}
