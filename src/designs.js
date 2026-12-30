// Saved designs live on the computer (data/designs.json). Changes are saved by themselves; two devices never overwrite each other silently.
import { newId, clone } from './store.js';
import { HOME } from './home.js';
import { SHARED, sharedDesigns } from './shared.js';
const call = o => SHARED ? sharedDesigns(o) : fetch('api/designs', o);
export const TODAY = 'today';
export class Designs {
  constructor(store) { this.store = store; this.list = []; this.version = 0; this.cur = TODAY; this.gone = new Set(); this.status = 'saved'; this.subs = []; this.timer = null; this.busy = null; try { this.cur = localStorage.getItem('apt-design') || TODAY; } catch { } }
  on(f) { this.subs.push(f); } say(s) { this.status = s; for (const f of this.subs) f(s); }
  get name() { return this.cur === TODAY ? 'Our home today' : this.list.find(d => d.id === this.cur)?.name || 'New design'; }
  async init() { for (let i = 0; ; i++) try { await this.pull(); break; } catch { if (i === 4) { this.say('offline'); break; } await new Promise(q => setTimeout(q, 150 * 2 ** i)); } const d = this.list.find(x => x.id === this.cur); if (d) this.store.load(d.state); else this.#set(TODAY); this.store.on((s, why) => { if (why !== 'load') this.#touched(); }); addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); else this.flush(); }); this.say(this.status); }
  #set(id) { this.cur = id; try { localStorage.setItem('apt-design', id); } catch { } }
  async pull() { const r = await call({ cache: 'no-store' }); if (!r.ok) throw Error('load failed'); const j = await r.json(); this.version = j.version; this.list = j.designs; for (const d of this.list) d.base = d.updated; }
  #free(base) { let n = base, i = 2; while (this.list.some(d => d.name === n)) n = base + ' ' + i++; return n; }
  #touched() { if (this.cur === TODAY) { const id = newId(); this.list.push({ id, name: this.#free('New design'), updated: Date.now(), state: clone(this.store.state) }); this.#set(id); this.created = true; } const d = this.list.find(x => x.id === this.cur); if (d) { d.state = this.store.state; d.updated = Date.now(); d.mine = true; } this.say('saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 700); }
  async flush() { clearTimeout(this.timer); if (this.status !== 'saving') return; if (this.busy) { await this.busy; if (this.status !== 'saving') return; } this.busy = this.#push(); try { await this.busy; } finally { this.busy = null; } }
  async #push(tries = 3) {
    const sent = this.list.map(d => ({ id: d.id, name: d.name, updated: d.updated, state: d.state })), marks = new Map(this.list.map(d => [d.id, d.updated])); let r; try { r = await call({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: this.version, designs: sent }), keepalive: false }); } catch { this.say('offline'); setTimeout(() => { if (this.status === 'offline') { this.say('saving'); this.flush(); } }, 5000); return; }
    if (r.status === 409 && tries) { this.#merge(await r.json()); return this.#push(tries - 1); } if (!r.ok) { this.say('error'); return; } this.version = (await r.json()).version; let more = false; for (const d of this.list) if (marks.get(d.id) === d.updated) { delete d.mine; d.base = d.updated; } else more = true; this.gone.clear(); this.say(more ? 'saving' : 'saved'); if (more) this.timer = setTimeout(() => this.flush(), 300);
  }
  // another device saved in the meantime: take theirs, keep mine, and split a design both have changed
  #merge(srv) { const mine = new Map(this.list.map(d => [d.id, d])), out = []; for (const d of srv.designs) { if (this.gone.has(d.id)) continue; const m = mine.get(d.id); mine.delete(d.id); if (!m || !m.mine) { out.push(d); continue; } if (m.base !== undefined && d.updated !== m.base && d.updated !== m.updated) { const copy = { ...m, id: newId(), name: this.#free(m.name + ' (this device)') }; out.push(d, copy); if (this.cur === d.id) { this.#set(copy.id); this.split = true; } } else out.push(m); } for (const m of mine.values()) if (m.mine) out.push(m); this.version = srv.version; this.list = out; }
  async refresh() { if (this.status !== 'saved') return; const v = this.version, cur = this.list.find(d => d.id === this.cur), at = cur?.updated; try { await this.pull(); } catch { return; } if (v === this.version) { return; } const d = this.list.find(x => x.id === this.cur); if (this.cur !== TODAY && !d) this.open(TODAY); else if (d && d.updated !== at) this.store.load(d.state); this.say('saved'); }
  async open(id) { await this.flush(); const d = this.list.find(x => x.id === id); this.#set(d ? id : TODAY); if (d) d.base ??= d.updated; this.store.load(d ? d.state : HOME); this.say(this.status); }
  #edit(f) { f(); this.say('saving'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 200); }
  rename(id, name) { name = name.trim().slice(0, 80); const d = this.list.find(x => x.id === id); if (!d || !name) return false; this.#edit(() => { d.name = name; d.updated = Date.now(); d.mine = true; }); return true; }
  copy(id) { const src = id === TODAY ? { name: 'New design', state: HOME } : this.list.find(x => x.id === id); if (!src) return; const n = { id: newId(), name: this.#free(id === TODAY ? 'New design' : src.name + ' copy'), updated: Date.now(), state: clone(src.state), mine: true }; this.#edit(() => this.list.push(n)); return n.id; }
  // a design that came from somewhere else, such as an idea. Opened if it is already here
  async adopt(id, name, state) { if (!this.list.some(d => d.id === id)) this.#edit(() => { this.gone.delete(id); this.list.push({ id, name: this.#free(name), updated: Date.now(), state: clone(state), mine: true }); }); await this.open(id); }
  remove(id) { const i = this.list.findIndex(x => x.id === id); if (i < 0) return null; const d = this.list[i]; this.#edit(() => { this.list.splice(i, 1); this.gone.add(id); }); if (this.cur === id) { this.#set(TODAY); this.store.load(HOME); } return d; }
  restore(d) { this.#edit(() => { this.gone.delete(d.id); this.list.push({ ...d, mine: true, updated: Date.now() }); }); }
}
