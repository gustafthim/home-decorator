// The copy that is put online for others has no computer behind it: the designs come with the page, and what a visitor changes stays in their own browser.
export const SHARED = globalThis.document?.documentElement?.dataset.shared !== undefined;
const KEY = 'apt-shared', answer = (status, body) => ({ ok: status < 400, status, json: async () => body });
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
// the visitor's own list, plus published designs that are new or newer and that they have not changed
export function combine({ designs = [], seen = {} }, published) {
  const own = new Map(designs.map(d => [d.id, d])), out = [...designs]; for (const p of published) { const d = own.get(p.id); if (d && d.updated === seen[p.id]) out[out.indexOf(d)] = p; else if (!d && seen[p.id] !== p.updated) out.push(p); } return out;
}
// answers like the server does (GET and PUT api/designs)
export async function sharedDesigns(o = {}) {
  const r = await fetch('designs.json'); if (!r.ok) return answer(500, {}); const published = (await r.json()).designs, m = mine(); if (o.method !== 'PUT') return answer(200, { version: m.version || 0, designs: combine(m, published) });
  const b = JSON.parse(o.body), version = (m.version || 0) + 1; if (b.version !== (m.version || 0)) return answer(409, { version: m.version || 0, designs: combine(m, published) });
  try { localStorage.setItem(KEY, JSON.stringify({ version, designs: b.designs, seen: Object.fromEntries(published.map(p => [p.id, p.updated])) })); } catch { return answer(507, {}); } return answer(200, { version });
}
