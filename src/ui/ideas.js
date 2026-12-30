// The Ideas tab: mark pieces, say what you want, send it to the chat, and look at what comes back.
import { h, icon, btn, seg } from './dom.js';
import { colourPicker } from './picker.js';
import { CAT, inText } from '../catalog/index.js';
import { ROOMS } from '../apartment.js';
import { STYLES, WOODS, LIMIT } from '../wish.js';
import { kr } from '../shop.js';
import { isOpen } from '../ideas.js';
const PALETTES = { Calm: ['#f7f5f0', '#e0d5c3', '#a89c8c', '#4f4a45'], Forest: ['#efe8dc', '#b9c7ae', '#6a8468', '#2f4a3c'], Coast: ['#f7f5f0', '#b3c6cf', '#527389', '#cbbfae'], Terracotta: ['#efe8dc', '#e6b89a', '#b45f3f', '#5a2a29'], Blush: ['#f7f5f0', '#f2dfdd', '#c08a90', '#653f52'], Honey: ['#f7f5f0', '#ecd48f', '#b58a2f', '#47624e'] };
const EXAMPLES = ['More flowers', 'A bigger desk', 'A smaller table here', 'A new chair by the window', 'More storage'], BUDGETS = [2000, 5000, 10000, 25000], VERB = { replace: 'Replace', remove: 'Remove' };
const clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), day = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const filters = w => [...w.rooms.map(r => ROOMS[r].name), w.style, w.wood && w.wood + ' wood'].filter(Boolean);
const short = w => [w.marks.length && many(w.marks.length, 'piece') + ' marked', w.text && '“' + (w.text.length > 34 ? w.text.slice(0, 32).trim() + '…' : w.text) + '”', w.budget && 'up to ' + kr(w.budget), ...filters(w)].filter(Boolean).slice(0, 3).join(', ') || 'Idea';
const can = it => !!CAT[it.t] && !CAT[it.t].fixed && !CAT[it.t].isCat;

export class IdeasTab {
  constructor(ui, app) { this.ui = ui; this.app = app; this.ideas = app.ideas; this.how = 'replace'; this.ideas.on(ready => this.#news(ready)); }
  get item() { return this.ideas.cur && this.ideas.get(this.ideas.cur); }
  get marking() { return this.ui.tab === 'ideas' && !this.item && !this.ui.cmp; }
  view() { const i = this.item; return !i ? this.#form() : i.status === 'done' ? this.#result(i) : this.#status(i); }
  go(id) { this.ideas.show(id); this.ui.open('ideas'); this.ui.panel.scrollTop = 0; this.ui.badge(this.ideas.news); }
  // something came in from the computer. The form is never redrawn while someone types in it
  #news(ready) {
    if (this.ui.tab === 'ideas') { this.ideas.show(this.ideas.cur); this.#refresh(); } this.ui.badge(this.ideas.news);
    for (const i of ready) if (this.ui.tab !== 'ideas' || i.id !== this.ideas.cur) this.ui.say(i.status === 'done' ? `Your idea “${i.name}” is ready` : 'Your idea could not be done', ['Show', () => this.go(i.id)]);
  }
  #refresh() {
    const i = this.item; if (!i && this.pill?.isConnected) { this.#listening(); this.#earlier(); return; }
    if (i && this.drawn === i.id + i.status) { if (this.steps?.isConnected) this.#steps(i); return; } this.ui.render();
  }
  // ---- in the picture: what is marked, or which pieces are new
  tags() {
    if (this.ui.tab !== 'ideas') return []; if (!this.item) return this.ideas.marks().map(m => ({ id: m.id, text: VERB[m.do], cls: m.do, tint: true }));
    const full = this.ideas.full.get(this.ideas.cur); return full && this.ideas.shown === full.id ? full.answer.added.flatMap((l, n) => l.ids.map(id => ({ id, text: String(n + 1), cls: 'new' }))) : [];
  }
  tap(hit) { // a tap in the picture marks a piece instead of choosing it
    if (!this.marking || hit?.door) return false; const it = hit?.id && this.app.store.item(hit.id); if (!it) return true;
    if (!can(it)) { this.ui.say(CAT[it.t].isCat ? 'The cats stay' : `${CAT[it.t].name}: built in, so it stays`); return true; }
    if (this.ideas.draft.marks.find(q => q.id === it.id)?.do === this.how) this.#unmark(it.id); else { this.#mark(it.id, this.how); this.ui.say(`${VERB[this.how]}: ${inText(CAT[it.t])}`); } return true;
  }
  #mark(id, how) { const d = this.ideas.draft, m = d.marks.find(q => q.id === id); if (m) m.do = how; else if (d.marks.length < LIMIT.marks) d.marks.push({ id, do: how, note: '' }); this.#changed(); }
  #unmark(id) { const d = this.ideas.draft; d.marks = d.marks.filter(m => m.id !== id); this.#changed(); }
  #changed() { this.ideas.keep(); this.#marks(); this.#ready(); this.app.tools.setTags(this.tags()); }
  #save(p) { Object.assign(this.ideas.draft, p); this.ideas.keep(); this.#ready(); }

  // ---- the form
  #form() {
    this.drawn = null; this.pill = h('p', { class: 'pill', role: 'status' }); this.#listening(); this.list = h('div', { class: 'marks' }); this.#marks(); this.now = h('div', {}); this.earlier = h('div', {}); this.#earlier();
    this.sendB = btn('Send to Claude', 'spark', () => this.#send(), { class: 'main' }); this.need = h('small', {}); this.#ready(); const d = () => this.ideas.draft, one = k => v => this.#save({ [k]: d()[k] === v ? '' : v }), names = l => l.map(s => [s, s]);
    return { title: 'Ideas', body: [h('p', { class: 'note' }, 'Say what you want changed and get a new design back, with furniture from IKEA.'), this.pill, this.now,
      h('h3', {}, 'What should go?'), seg('When you tap a piece', [['replace', 'Replace it'], ['remove', 'Remove it']], this.how, v => { this.how = v; }), h('p', { class: 'note' }, 'Tap pieces in the picture. Tap again to let one stay. Everything you don’t mark is kept.'), this.list,
      h('h3', {}, 'What do you want?'), ...this.#text(), h('h3', {}, 'Budget'), ...this.#budget(), h('h3', {}, 'Colours'), this.#colours(),
      h('h3', {}, 'Rooms'), this.#choice('Rooms', Object.entries(ROOMS).map(([k, r]) => [k, r.name]), () => d().rooms, k => this.#save({ rooms: d().rooms.includes(k) ? d().rooms.filter(r => r !== k) : [...d().rooms, k] })),
      h('h3', {}, 'Style'), this.#choice('Style', names(STYLES), () => [d().style], one('style')), h('h3', {}, 'Wood'), this.#choice('Wood', names(WOODS), () => [d().wood], one('wood')),
      this.earlier, h('div', { class: 'send' }, this.need, this.sendB)] };
  }
  #ready() { if (!this.sendB) return; const ok = this.ideas.ready; this.sendB.disabled = !ok || !!this.busy; this.need.textContent = 'Mark a piece, write something, or choose a room, style or wood.'; this.need.hidden = ok; }
  #listening() {
    const { online, listening, list } = this.ideas, busy = list.some(i => i.status === 'working' && !i.quiet), text = !online ? 'No contact with the computer. Try again when it is on.' : listening ? 'Claude is listening and starts as soon as you send.' : busy ? 'Claude is working on an idea. A new one waits in line.' : 'Claude is not open right now. You can still send: it is saved and picked up when Claude is open on this PC.';
    if (this.pill.textContent === text) return; this.pill.className = 'pill' + (online && (listening || busy) ? ' on' : ''); this.pill.replaceChildren(h('i', {}), h('span', {}, text));
  }
  #text() {
    const t = h('textarea', { rows: '3', maxlength: String(LIMIT.text), 'aria-label': 'What you want', placeholder: 'For example: more flowers, a bigger desk, a smaller table here' }); t.value = this.ideas.draft.text; t.addEventListener('input', () => this.#save({ text: t.value }));
    const say = s => { const old = t.value.trim().replace(/[,.]$/, ''); t.value = (old ? old + ', ' + s.toLowerCase() : s).slice(0, LIMIT.text); this.#save({ text: t.value }); }; return [t, h('div', { class: 'eg', role: 'group', 'aria-label': 'Examples' }, EXAMPLES.map(s => h('button', { type: 'button', class: 'chip', onclick: () => say(s) }, s)))];
  }
  #marks() {
    const { store, items } = this.app, marks = this.ideas.marks(), taken = new Set(marks.map(m => m.id)), room = id => items.map.get(id)?.room, free = store.state.items.filter(i => can(i) && !taken.has(i.id));
    const pick = h('select', { 'aria-label': 'Mark a piece from a list' }, h('option', { value: '' }, 'Or choose from a list…'), Object.entries(ROOMS).map(([k, r]) => { const l = free.filter(i => room(i.id) === k); return l.length > 0 && h('optgroup', { label: r.name }, l.map(i => h('option', { value: i.id }, CAT[i.t].name))); })); pick.addEventListener('change', () => { if (!pick.value) return; this.#mark(pick.value, this.how); this.list.querySelector('select').focus(); });
    this.list.replaceChildren(...marks.map(m => this.#markRow(m, CAT[store.item(m.id).t], ROOMS[room(m.id)]?.name)), pick);
  }
  #markRow(m, e, room) {
    const name = e?.name || 'Unknown piece', note = h('input', { type: 'text', maxlength: String(LIMIT.note), placeholder: m.do === 'replace' ? 'Note, e.g. smaller' : 'Note', 'aria-label': 'Note about ' + name }); note.value = m.note || ''; note.addEventListener('input', () => { m.note = note.value; this.ideas.keep(); });
    return h('div', { class: 'mark ' + m.do }, h('b', {}, name, room && h('small', {}, ' ' + room)), btn(`Let ${name} stay`, 'close', () => this.#unmark(m.id), { icon: 1 }), seg(name, Object.entries(VERB), m.do, v => this.#mark(m.id, v)), note);
  }
  #budget() {
    const i = h('input', { type: 'number', min: '1', max: String(LIMIT.budget), step: '100', inputmode: 'numeric', placeholder: 'No limit' }), cur = () => this.ideas.draft.budget, quick = this.#choice('Budget', BUDGETS.map(b => [b, kr(b)]), () => [cur()], b => { this.#save({ budget: cur() === b ? null : b }); i.value = cur() ?? ''; });
    i.value = cur() ?? ''; i.addEventListener('input', () => { const v = Math.round(+i.value); this.#save({ budget: v > 0 ? Math.min(v, LIMIT.budget) : null }); quick.draw(); }); return [h('div', { class: 'nums' }, h('label', { class: 'num' }, h('span', {}, 'At most, for new furniture'), i, h('em', {}, 'kr'))), quick];
  }
  #colours() {
    const box = h('div', {}), cur = () => this.ideas.draft.palette, all = Object.values(PALETTES).flat(), put = l => { this.#save({ palette: l.slice(0, LIMIT.colours) }); draw(); }; let own = null, next = '#b9c7ae';
    const ready = ([n, l]) => { const on = l.every(c => cur().includes(c)); return h('button', { type: 'button', class: 'palette', 'aria-pressed': String(on), onclick: () => { const mine = cur().filter(c => !all.includes(c)); put(on ? mine : [...l, ...mine]); [...box.querySelectorAll('.palette')].find(b => b.textContent === n).focus(); } }, h('i', {}, l.map(c => h('b', { style: 'background:' + c }))), n); };
    const add = () => { own = h('div', { class: 'own' }, colourPicker(next, c => { next = c; }), btn('Add this colour', 'add', () => { if (!cur().includes(next)) put([...cur(), next]); own = null; draw(); }, { class: 'wide' })); draw(); };
    const draw = () => box.replaceChildren(...[h('div', { class: 'pals' }, Object.entries(PALETTES).map(ready)), cur().length > 0 && h('div', { class: 'mine', role: 'group', 'aria-label': 'Chosen colours' }, cur().map(c => h('button', { type: 'button', class: 'sw', style: 'background:' + c, title: 'Take away ' + c, 'aria-label': 'Take away ' + c, onclick: () => put(cur().filter(q => q !== c)) }, icon('close', 14)))), own || btn('Add a colour of your own', 'add', add, { class: 'wide', disabled: cur().length >= LIMIT.colours })].filter(Boolean)); draw(); return box;
  }
  #choice(label, opts, val, on) { const box = h('div', { class: 'eg', role: 'group', 'aria-label': label }, opts.map(([k, t]) => { const b = h('button', { type: 'button', class: 'chip', onclick: () => { on(k); box.draw(); } }, t); b.key = k; return b; })); box.draw = () => { for (const b of box.children) b.setAttribute('aria-pressed', String(val().includes(b.key))); }; box.draw(); return box; }
  #earlier() { const text = i => ({ waiting: 'Waiting', working: 'Being worked on', done: 'Ready, ' + kr(i.total ?? 0), failed: 'Could not be done' })[i.status], all = [...this.ideas.list].reverse(), fresh = i => isOpen(i) || i.updated > this.ideas.seen, put = (box, title, l) => box.replaceChildren(...(l.length ? [h('h3', {}, title), ...l.map(i => h('button', { type: 'button', class: 'past', onclick: () => this.go(i.id) }, h('strong', {}, i.name || short(i.wish)), h('small', {}, `${text(i)} · ${day(i.created)}`)))] : [])); put(this.now, 'New and under way', all.filter(fresh)); put(this.earlier, 'Earlier ideas', all.filter(i => !fresh(i))); }
  async #send() {
    if (this.busy) return; this.busy = true; this.#ready(); try { await this.ideas.send(); this.ui.render(); this.ui.panel.scrollTop = 0; } catch (e) { this.ui.say('Not sent: ' + e.message); } finally { this.busy = false; this.#ready(); }
  }

  // ---- waiting, being worked on, or not possible
  #status(i) {
    this.drawn = i.id + i.status; this.steps = h('div', { role: 'status' }); this.#steps(i); const failed = i.status === 'failed', drop = () => this.ideas.cancel(i.id).then(() => { this.ui.render(); this.ui.say(failed ? 'Taken away' : 'Cancelled. What you asked for is back in the form.'); }, e => this.ui.say('Not cancelled: ' + e.message));
    return { title: 'Your idea', sub: 'Sent ' + clock(i.created), body: [this.steps, h('h3', {}, 'What you asked for'), this.#asked(i.wish), h('div', { class: 'acts' }, failed && btn('Try again with changes', 'pen', () => this.#again(i.id)), btn(failed ? 'Take away' : i.status === 'working' ? 'Stop' : 'Cancel', 'close', drop), btn('New idea', 'add', () => this.go(null)))] };
  }
  #waiting(i) {
    const { listening, list, online } = this.ideas; if (!online) return 'No contact with the computer right now.'; if (i.status === 'working') return i.quiet ? 'No news for a while. It will be picked up again when Claude is open on this PC.' : 'You can keep decorating meanwhile. The design you started from stays as it is.';
    if (listening) return 'Claude is listening and picks it up in a moment.'; return list.some(q => q.status === 'working' && !q.quiet) ? 'Claude is working on another idea. Yours waits in line.' : 'Saved. It will be picked up when Claude is open on this PC.';
  }
  #steps(i) {
    const failed = i.status === 'failed', busy = i.status === 'working' && !i.quiet; this.steps.replaceChildren(h('div', { class: 'state' + (failed ? ' bad' : busy ? ' busy' : '') }, h('strong', {}, { waiting: 'Waiting', working: 'Being worked on', failed: 'Could not be done' }[i.status]), h('p', {}, failed ? i.reason : this.#waiting(i)), i.progress.length > 0 && h('ol', {}, i.progress.slice(-6).map(p => h('li', {}, h('small', {}, clock(p.at)), h('span', {}, p.text))))));
  }
  #asked(w) { const name = m => CAT[this.app.store.item(m.id)?.t]?.name || 'a piece', f = filters(w); return h('ul', { class: 'asked' }, w.marks.map(m => h('li', {}, `${VERB[m.do]}: ${name(m)}${m.note ? ` (${m.note})` : ''}`)), w.text && h('li', {}, `“${w.text}”`), w.budget && h('li', {}, 'At most ' + kr(w.budget)), w.palette.length > 0 && h('li', { class: 'dots' }, w.palette.map(c => h('i', { style: 'background:' + c }))), f.length > 0 && h('li', {}, f.join(', '))); }
  async #again(id) { const had = this.ideas.ready; try { const undo = await this.ideas.again(id); this.go(null); this.ui.say('The form is filled in with what you asked for', had ? ['Undo', () => { undo(); this.ui.render(); }] : null); } catch (e) { this.ui.say('Could not open it: ' + e.message); } }

  // ---- the answer
  #result(i) {
    this.drawn = i.id + i.status; const full = this.ideas.full.get(i.id), acts = h('div', { class: 'acts' }, full && btn('Try again with changes', 'pen', () => this.#again(i.id)), btn('New idea', 'add', () => this.go(null))); if (!full) { this.#fetch(i.id); return { title: i.name, sub: 'Opening…', body: [acts] }; }
    const { answer: a, wish: w } = full, here = this.ideas.shown === i.id, see = here ? this.ui.hold(btn(`Hold to see “${w.from.name}”`, 'compare', null, { class: 'wide' })) : btn('Show it in the apartment', 'eye', () => this.#open(i.id), { class: 'main' }), part = (t, l, row) => l.length ? [h('h3', {}, t), h('ul', { class: 'lines' }, l.map(row))] : [], plain = r => h('li', { class: 'out' }, h('strong', {}, r.name), h('small', {}, [r.room, r.size].filter(Boolean).join(', ')), r.why && h('p', {}, r.why));
    return { title: a.name, sub: `Based on “${w.from.name}”, ${day(i.updated)}`, body: [h('p', { class: 'why' }, a.why), see, this.#sum(a), ...part('New', a.added, (l, n) => this.#line(l, n + 1)), a.added.length > 0 && h('p', { class: 'note' }, 'Prices as they were on ikea.com on the day shown, without delivery. Check before you buy.' + (a.earlier ? ` The design also holds IKEA pieces for ${kr(a.earlier)} from before, not counted here.` : '')), ...part('Taken out', a.removed, plain), ...part('Changed', a.changed, plain), acts] };
  }
  #fetch(id) { this.ideas.load(id).then(() => { if (this.ideas.cur === id && this.ui.tab === 'ideas') this.ui.render(); }, e => this.ui.say('The idea could not be read: ' + e.message)); }
  #sum(a) { const left = a.budget - a.total; return h('div', { class: 'sum' + (a.budget && left < 0 ? ' over' : '') }, h('strong', {}, kr(a.total)), h('span', {}, !a.budget ? 'for everything new' : left < 0 ? `${kr(-left)} over your budget of ${kr(a.budget)}` : `of ${kr(a.budget)}, ${kr(left)} left`), a.over && h('p', {}, a.over)); }
  #line(l, n) {
    const im = h('img', { alt: '', width: '72', height: '58' }); if (CAT[l.t]) this.app.thumb(l.t, u => { im.src = u; });
    return h('li', {}, h('b', { class: 'n' }, String(n)), im, h('div', {}, h('strong', {}, l.name), h('small', {}, `${l.size} · ${l.rooms.join(', ')}`), l.why && h('p', {}, l.why), h('p', { class: 'cost' }, h('span', {}, l.own ? 'You already have it' : l.qty > 1 ? `${l.qty} × ${kr(l.price)} = ${kr(l.sum)}` : kr(l.sum)), l.url && h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open on ikea.com')), !l.own && h('small', {}, l.text)));
  }
  async #open(id) { try { await this.ideas.open(id); this.ui.render(); } catch (e) { this.ui.say('The design could not be opened: ' + e.message); } }
}
