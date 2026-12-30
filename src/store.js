// One state for the whole home, with undo. Views subscribe and compare what changed.
export const clone = o => structuredClone(o);
export class Store {
  constructor(state) { this.state = clone(state); this.undoS = []; this.redoS = []; this.subs = new Set(); this.last = null; }
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }
  emit(why) { for (const f of this.subs) f(this.state, why); }
  // change(label, fn): fn edits a copy. Same key within 900 ms = one undo step (dragging a slider)
  change(label, fn, key = null) {
    const next = clone(this.state); if (fn(next) === false) return false; const now = Date.now();
    if (!(key && this.last?.key === key && now - this.last.t < 900 && this.undoS.length)) { this.undoS.push({ label, state: this.state }); if (this.undoS.length > 120) this.undoS.shift(); }
    this.last = { key, t: now }; this.redoS = []; this.state = next; this.emit(label); return true;
  }
  undo() { const u = this.undoS.pop(); if (!u) return null; this.redoS.push({ label: u.label, state: this.state }); this.state = u.state; this.last = null; this.emit('undo'); return u.label; }
  redo() { const u = this.redoS.pop(); if (!u) return null; this.undoS.push({ label: u.label, state: this.state }); this.state = u.state; this.last = null; this.emit('redo'); return u.label; }
  load(state) { this.state = clone(state); this.undoS = []; this.redoS = []; this.last = null; this.emit('load'); }
  item(id) { return this.state.items.find(i => i.id === id); }
}
export const newId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
