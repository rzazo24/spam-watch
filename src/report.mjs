export const defang = (s) => s.replace(/\.(?=[^.]*$)/, '[.]').replace(/^http/i, 'hxxp')
const clean = (s) => s.replace(/[\p{Cc}\p{Cf}`]+/gu, ' ').replace(/https?:\/\/\S+/g, '<link>').replace(/\s+/g, ' ').trim()
const time = (now) => new Date(now * 1000).toISOString().slice(11, 16)

const named = (site) => (site.includes('/') ? site.replace('.', '[.]') : defang(site))

export const companion = (site, of, m, now) => `## ${time(now)} UTC — same crowd as ${named(of)}: ${named(site)}

- ${m.keys.length} accounts within an hour, nearly all of them also link to ${named(of)}: judged there, not here
`

export function entry(site, m, j, examples, now) {
  return `## ${time(now)} UTC — ${j.campaign ? 'campaign' : j.steady ? 'steady bots' : 'not enough signals'}: ${named(site)}

- ${m.keys.length} accounts, ${m.notes} notes within an hour, most to ${m.host.replaceAll('.', '[.]')}; earlier days, at most ${m.usual} accounts in an hour
- Where: ${m.relays.map(([r, n]) => `${r.replace('wss://', '')} ${n}`).join(', ')}
${j.signals.map((s) => `- [${s.on ? 'x' : ' '}] ${s.text}`).join('\n')}
${examples.map((e) => `- Example (written by a stranger): \`${clean(e.text)}\` ${e.id.slice(0, 12)}…`).join('\n')}
`
}
