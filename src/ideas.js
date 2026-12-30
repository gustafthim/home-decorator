// The Ideas form's memory and its line to the chat: what is filled in, what has been sent, what came back.
import { EMPTY, hasWish } from './wish.js';
import { clone, newId } from './store.js';
import { TODAY } from './designs.js';
import { SHARED } from './shared.js';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const PRE = 'idea-', isOpen = i => i.status === 'waiting' || i.status === 'working';
export class Ideas {
  constructor(store, designs) { this.store = store; this.designs = designs; this.list = []; this.listening = false; this.online = true; this.full = new Map(); this.subs = []; this.draft = { ...clone(EMPTY), ...read('apt-idea-form', {}) }; this.cur = read('apt-idea', null); this.seen = read('apt-ideas-seen', 0); this.watching = false; }
  on(f) { this.subs.push(f); }
  async init() { addEventListener('visibilitychange', () => { if (!document.hidden) this.poll(); }); this.designs.on(() => this.#base()); await this.poll(); this.#base(); }
  async #call(path, o) { const r = await fetch('api/ideas' + path, { cache: 'no-store', ...o }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || 'the computer did not answer'), { status: r.status }); return j; }
  // ask again every few seconds, but only while something is under way or the form is open
  async poll() {
    if (SHARED) return; // nobody answers there
    clearTimeout(this.timer); const was = new Map(this.list.map(i => [i.id, i.status])), old = JSON.stringify([this.list, this.listening, this.online]);
    if (!document.hidden) try { const j = await this.#call(''); this.list = j.ideas; this.listening = j.listening; this.online = true; } catch { this.online = false; }
    clearTimeout(this.timer); if (this.watching || this.list.some(isOpen)) this.timer = setTimeout(() => this.poll(), 3000);
    if (old === JSON.stringify([this.list, this.listening, this.online])) return; const ready = this.list.filter(i => !isOpen(i) && ['waiting', 'working'].includes(was.get(i.id))); for (const f of this.subs) f(ready);
  }
  watch(on) { if (on === this.watching) return; this.watching = on; if (on) this.poll(); }
  get(id) { return this.list.find(i => i.id === id); }
  show(id) { this.cur = id; write('apt-idea', id); const i = id && this.get(id); if (i && !isOpen(i) && i.updated > this.seen) { this.seen = i.updated; write('apt-ideas-seen', this.seen); } }
  get news() { return this.list.some(i => !isOpen(i) && i.updated > this.seen); }
  // ---- the form
  keep() { write('apt-idea-form', this.draft); }
  marks() { return this.draft.marks.filter(m => this.store.item(m.id)); }
  get ready() { return hasWish({ ...this.draft, marks: this.marks() }); }
  async send() {
    const w = { ...this.draft, marks: this.marks(), from: { id: this.designs.cur, name: this.designs.name, state: this.store.state } }, { id } = await this.#call('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(w) });
    this.draft = clone(EMPTY); this.keep(); await this.poll(); this.show(id); return id;
  }
  // what was asked goes back into the form, unless something new is already being filled in
  async cancel(id) { const i = this.get(id); await this.#call('/' + id, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; }); this.full.delete(id); if (this.cur === id) this.show(null); if (i && isOpen(i) && !this.ready) { const { from, ...w } = i.wish; this.draft = clone(w); this.keep(); } await this.poll(); }
  // ---- the answer
  async load(id) { if (!this.full.has(id)) { const i = await this.#call('/' + id); if (isOpen(i)) return i; this.full.set(id, i); } return this.full.get(id); }
  designOf(id) { return PRE + id; }
  get shown() { const d = this.designs.cur; return d.startsWith(PRE) ? d.slice(PRE.length) : null; } // the idea behind the design on screen
  async open(id) { const { answer } = await this.load(id); await this.designs.adopt(this.designOf(id), answer.name, answer.state); }
  async #base() { if (!SHARED && this.shown && !this.full.has(this.shown)) await this.load(this.shown).catch(() => 0); }
  get base() { return this.full.get(this.shown)?.wish.from || null; } // what the design on screen started from
  // fill in the form again, in the design the idea started from
  async again(id) {
    const { wish: { from, ...w } } = await this.load(id), was = this.draft; if (from.id === TODAY || this.designs.list.some(d => d.id === from.id)) await this.designs.open(from.id); else await this.designs.adopt(newId(), from.name, from.state);
    this.draft = { ...clone(w), again: id }; this.keep(); this.show(null); return () => { this.draft = was; this.keep(); };
  }
}
export { isOpen };
