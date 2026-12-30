// Pointer and keyboard: pick, move, rotate, nudge; footprint and distance overlay.
import * as THREE from 'three';
import { CAT, dims, params } from '../catalog/index.js';
import { ROOMS, H, WALLS, faceKey, roomAt } from '../apartment.js';
import { rects, problems, gaps, settle, supported, seat, holderOf, aabb, span } from '../plan.js';
const rad = r => r * Math.PI / 180, norm = r => ((Math.round(r) % 360) + 360) % 360;

export class Tools {
  constructor({ stage, shell, items, store, ui }) {
    Object.assign(this, { stage, shell, items, store, ui }); this.sel = null; this.surface = null; this.measure = true; this.ray = new THREE.Raycaster(); this.ov = new THREE.Group(); this.ov.userData.noAO = true; stage.scene.add(this.ov); this.labels = document.createElement('div'); this.labels.className = 'gaps'; this.labels.setAttribute('aria-hidden', 'true'); stage.canvas.parentElement.append(this.labels); this.ptrs = new Map(); this.tags = []; this.mk = new THREE.Group(); stage.scene.add(this.mk); this.flags = this.labels.cloneNode(); this.flags.className = 'flags'; stage.canvas.parentElement.append(this.flags); this.#bind(); stage.before.push(() => { this.#labels(); this.#follow(); });
  }
  get item() { return this.sel ? this.store.item(this.sel) : null; }
  select(id, surface = null) { const ch = id !== this.sel || surface !== this.surface; this.sel = id; this.surface = surface; this.overlay(); if (ch) this.ui.onSelect(); this.stage.touch(); }
  locked(it) { return CAT[it.t].fixed && !it.free; }
  #cast(e) { const r = this.stage.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.stage.camera); return this.ray; }
  #shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  #pick(e) { this.#cast(e); const a = this.ray.intersectObjects(this.items.meshes.filter(m => this.#shown(m)), false)[0], b = this.ray.intersectObjects(this.shell.pick.filter(m => this.#shown(m)), false)[0]; if (a && (!b || a.distance < b.distance + .02)) return { id: a.object.userData.id, p: a.point }; if (b) return { door: b.object.userData.door, surface: b.object.userData.surface, p: b.point }; return null; }
  #bind() {
    const c = this.stage.canvas; c.addEventListener('pointerdown', e => this.#down(e)); c.addEventListener('pointermove', e => this.#move(e)); for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => this.#up(e)); c.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.stage.walk.keys.clear());
    addEventListener('keydown', e => this.#key(e)); addEventListener('keyup', e => this.stage.walk.keys.delete(e.code)); c.addEventListener('wheel', e => { if (this.stage.mode === 'walk') { e.preventDefault(); const p = this.stage.persp; p.fov = THREE.MathUtils.clamp(p.fov + Math.sign(e.deltaY) * 3, 35, 90); p.updateProjectionMatrix(); this.stage.touch(); } }, { passive: false });
  }
  #down(e) {
    this.stage.canvas.focus({ preventScroll: true }); this.ptrs.set(e.pointerId, e); this.tap = { x: e.clientX, y: e.clientY, t: performance.now(), n: this.ptrs.size }; this.lastP = { x: e.clientX, y: e.clientY }; if (this.ptrs.size > 1) { this.#cancel(); return; } if (e.button) return;
    const it = this.item; if (!it || this.locked(it)) return; const h = this.#pick(e); if (h?.id !== it.id) return; this.stage.orbit.enabled = false; try { this.stage.canvas.setPointerCapture(e.pointerId); } catch { }
    const kids = supported(it, this.store.state.items).map(k => ({ ...k })); this.drag = { it: { ...it }, from: { ...it }, p: h.p.clone(), kids, moved: false, y: h.p.y };
  }
  #cancel() { if (this.drag) { this.items.preview(this.drag.from); for (const k of this.drag.kids) this.items.preview(k); this.drag = null; this.overlay(); } if (this.stage.mode !== 'walk') this.stage.orbit.enabled = true; }
  #move(e) {
    if (!this.ptrs.has(e.pointerId)) return; const L = this.lastP, dx = e.clientX - L.x, dy = e.clientY - L.y; this.lastP = { x: e.clientX, y: e.clientY }; const d = this.drag;
    if (!d) { if (this.stage.mode === 'walk' && this.ptrs.size === 1) this.stage.look(dx, dy); return; } if (!d.moved && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 5) return; d.moved = true; const n = this.#dragTo(d, e, !e.altKey); if (!n) return; d.it = n; this.items.preview(n);
    for (const k of d.kids) this.items.preview(this.#carry(k, d.from, n)); this.overlay(n);
  }
  #carry(k, a, b) { const t = rad(b.r - a.r), dx = k.x - a.x, dz = k.z - a.z; return { ...k, x: b.x + dx * Math.cos(t) + dz * Math.sin(t), z: b.z - dx * Math.sin(t) + dz * Math.cos(t), y: k.y + (dims(b).h - dims(a).h) + ((b.y || 0) - (a.y || 0)), r: norm(k.r + b.r - a.r) }; }
  #dragTo(d, e, snap) {
    const m = CAT[d.it.t].mount, ray = this.#cast(e).ray, hit = new THREE.Vector3();
    if (m === 'wall') return this.#onWall(d, ray, snap); if (m === 'surface') return this.#onTop(d, snap);
    const y = m === 'ceiling' ? d.p.y : THREE.MathUtils.clamp(d.y, 0, 1.4); if (!ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), hit) || hit.distanceTo(ray.origin) > 60) return null; const x = d.from.x + hit.x - d.p.x, z = d.from.z + hit.z - d.p.z;
    if (m === 'ceiling') { const r = roomAt(x, z); if (!r) return null; const R = ROOMS[r], q = v => snap ? Math.round(v / .05) * .05 : v; return { ...d.it, x: THREE.MathUtils.clamp(q(x), R.x0 + .15, R.x1 - .15), z: THREE.MathUtils.clamp(q(z), R.z0 + .15, R.z1 - .15) }; } const n = seat(settle(d.it, x, z, { snap }), this.store.state.items.filter(i => !d.kids.some(k => k.id === i.id))); return roomAt(n.x, n.z) ? n : null;
  }
  #onWall(d, ray, snap) { // slide along any visible wall
    let best = null; for (const w of WALLS) for (const s of ['neg', 'pos']) { if (!w[s] || (this.stage.mode !== 'walk' && this.shell.walls[w.id].isLow)) continue; const ax = w.axis === 'x', sg = s === 'pos' ? 1 : -1, face = w.at + sg * w.t / 2, o = ax ? ray.origin.z : ray.origin.x, v = ax ? ray.direction.z : ray.direction.x; if (v * sg >= 0) continue; const t = (face - o) / v; if (t <= 0) continue; const p = ray.at(t, new THREE.Vector3()), l = ax ? p.x : p.z, R = ROOMS[w[s]], lo = Math.max(w.from, ax ? R.x0 : R.z0), hi = Math.min(w.to, ax ? R.x1 : R.z1); if (l < lo || l > hi || p.y < -.4 || p.y > H + .3) continue; if (!best || t < best.t) best = { t, p, w, s, sg, face, ax, lo, hi, l }; }
    if (!best) return null; const it = d.it, { w: iw, h } = dims(it), g = v => snap ? Math.round(v / .05) * .05 : v, print = it.t === 'print', off = d.offY ??= d.p.y - d.from.y, half = Math.min(iw / 2, (best.hi - best.lo) / 2), l = THREE.MathUtils.clamp(g(best.l), best.lo + half, best.hi - half), y = CAT[it.t].y === 0 ? it.y : THREE.MathUtils.clamp(g(best.p.y - off), print ? h / 2 : 0, H - (print ? h / 2 : h)); return { ...it, x: best.ax ? l : best.face, z: best.ax ? best.face : l, y: +y.toFixed(3), r: best.ax ? (best.sg > 0 ? 0 : 180) : (best.sg > 0 ? 90 : 270) };
  }
  #onTop(d, snap) { // stand on whatever is under the pointer
    const hs = this.ray.intersectObjects([...this.items.meshes, ...this.shell.pick, ...(this.shell.surf.sill || [])].filter(m => m.userData.id !== d.it.id && this.#shown(m)), false); for (const h of hs) { const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.y < .8) continue; const o = h.object.userData.id && this.store.item(h.object.userData.id); if (o && CAT[o.t].mount === 'surface') continue; const q = v => snap ? Math.round(v / .02) * .02 : v; return { ...d.it, x: q(h.point.x), z: q(h.point.z), y: +h.point.y.toFixed(3) }; } return null;
  }
  #up(e) {
    const was = this.ptrs.delete(e.pointerId), d = this.drag, t = this.tap; if (d) { this.drag = null; if (this.stage.mode !== 'walk') this.stage.orbit.enabled = true; if (d.moved) { this.commitMove(d.from, d.it, d.kids); return; } }
    if (!was || e.type === 'pointercancel' || !t || t.n > 1 || performance.now() - t.t > 450 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6 || e.button) return;
    const h = this.#pick(e); if (this.ui.onTap(h)) return; if (!h) { this.select(null); return; } if (h.id) this.select(h.id); else if (h.door) this.toggleDoor(h.door); else if (h.surface) this.select(null, h.surface);
  }
  toggleDoor(r) { r.open = !r.open; this.stage.touch(true); }
  commitMove(from, to, kids = supported(from, this.store.state.items), label = 'Move') { this.store.change(label, s => { const put = o => { const i = s.items.findIndex(q => q.id === o.id); if (i >= 0) s.items[i] = o; }; put(clean(to)); for (const k of kids) put(clean(this.#carry(k, from, to))); }); this.overlay(); }
  rotate(step = 90) { const it = this.item; if (!it || this.locked(it) || CAT[it.t].mount === 'wall') return; let n = { ...it, r: norm(it.r + step) }; if (CAT[it.t].mount === 'floor') n = settle(n, n.x, n.z, { snap: true, grid: .0001, s: .03 }); this.commitMove(it, n, undefined, 'Rotate'); }
  nudge(dx, dz) { let it = this.item; if (!it || this.locked(it)) return; for (let b; (b = holderOf(it, this.store.state.items));) it = b; // a potted plant moves with its pot
    const m = CAT[it.t].mount, w = Math.round(Math.sin(rad(it.r))) === 0; let n = { ...it, x: it.x + (m === 'wall' && !w ? 0 : dx), z: it.z + (m === 'wall' && w ? 0 : dz) }; if (m === 'floor') n = settle(n, n.x, n.z, { snap: false }); this.commitMove(it, n, undefined, 'Move'); }
  #key(e) {
    if (e.target.closest?.('input,textarea,select,[contenteditable],dialog')) return; const k = e.code, cmd = e.ctrlKey || e.metaKey, walk = this.stage.mode === 'walk'; const go = f => { e.preventDefault(); f(); };
    if (cmd && k === 'KeyZ') return go(() => e.shiftKey ? this.ui.redo() : this.ui.undo()); if (cmd && k === 'KeyY') return go(() => this.ui.redo()); if (cmd && k === 'KeyD' && this.sel) return go(() => this.ui.duplicate()); if (cmd || e.altKey) return; const inUi = e.target.closest?.('#ui'); if (k === 'Tab' && !inUi && e.target === this.stage.canvas && !e.shiftKey) return go(() => this.ui.toggleMode());
    if (inUi && ['Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) return; if (k === 'Escape') return this.select(null); if (this.sel && (k === 'Comma' || k === 'Period')) return go(() => this.ui.flip(k === 'Comma' ? -1 : 1)); if (k === 'KeyC' && !e.repeat) return this.ui.toggleMode(); if (k === 'KeyR') return this.rotate(e.shiftKey ? 15 : 90); if ((k === 'Delete' || k === 'Backspace') && this.sel) return go(() => this.ui.remove());
    if (walk) { if (/^(Key[WASDQE]|Arrow|Shift)/.test(k)) { if (k.startsWith('Arrow')) e.preventDefault(); this.stage.walk.keys.add(k); } return; } if (k === 'KeyQ') return this.stage.turn(1); if (k === 'KeyE') return this.stage.turn(-1);
    const a = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; if (a && this.sel) go(() => { const f = this.stage.facing, s = e.shiftKey ? .01 : .05, th = Math.round(Math.atan2(f.x, f.z) / (Math.PI / 2) - .001) * Math.PI / 2; this.nudge(+((a[0] * Math.cos(th) + a[1] * Math.sin(th)) * s).toFixed(4), +((-a[0] * Math.sin(th) + a[1] * Math.cos(th)) * s).toFixed(4)); });
  }
  // ---- overlay: footprint in green or red, distances in cm
  overlay(live) {
    for (const o of this.ov.children.slice()) { o.geometry.dispose(); this.ov.remove(o); } this.lab = []; const it = live || this.item; this.bad = null; if (!it || it.hide) { this.#labels(true); this.ui.onProblem?.(null); return; } const e = CAT[it.t], all = this.store.state.items, kids = new Set(supported(this.item || it, all).map(k => k.id)), P = problems(it, all.filter(o => !kids.has(o.id))), bad = P.items.length || P.wall || P.door; this.bad = bad ? P : null; const col = bad ? '#e0483c' : '#2fb68a', y = e.mount === 'floor' ? .012 : e.mount === 'ceiling' ? H - dims(it).h : (it.y || 0) + .012;
    outline(this.ov, it, col, .022, y);
    if (this.measure && e.mount === 'floor' && !e.flat) for (const g of gaps(it, all.filter(o => !kids.has(o.id)))) { if (g.g < .015) continue; g.ax === 'x' ? strip(this.ov, g.from, g.at, g.to, g.at, .012, '#f2a33a', .014) : strip(this.ov, g.at, g.from, g.at, g.to, .012, '#f2a33a', .014); this.lab.push({ p: new THREE.Vector3(g.ax === 'x' ? (g.from + g.to) / 2 : g.at, .02, g.ax === 'x' ? g.at : (g.from + g.to) / 2), t: Math.round(g.g * 100) + ' cm', w: g.g }); }
    this.labels.replaceChildren(...this.lab.map(l => { const s = document.createElement('span'); s.textContent = l.t; if (l.w < .6) s.className = 'tight'; l.el = s; return s; })); this.#labels(true); this.ui.onProblem?.(this.bad); this.stage.touch();
  }
  // ---- tags: pieces marked in the Ideas form, or the new ones in an idea: [{ id, text, cls, tint }]
  setTags(list) { if (!list.length && !this.tags.length) return; for (const t of this.tags) this.#untag(t); this.tags = list.map(t => ({ ...t, el: Object.assign(document.createElement('span'), { className: t.cls, textContent: t.text }) })); this.flags.replaceChildren(...this.tags.map(t => t.el)); this.#follow(true); this.stage.touch(); }
  #untag(t) { for (const m of t.veil || []) m.removeFromParent(); t.group?.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); t.group?.removeFromParent(); t.rec = t.group = t.veil = null; }
  #tag(t, rec) { // a line round its place and a veil of colour over the piece itself
    this.#untag(t); const it = rec.it, m = CAT[it.t].mount, col = TAG[t.cls]; Object.assign(t, { rec, it, group: new THREE.Group() }); this.mk.add(t.group); outline(t.group, it, col, .035, m === 'floor' ? .013 : m === 'ceiling' ? H - dims(it).h : (it.y || 0) + .013); if (!t.tint) return;
    const own = []; rec.g.traverse(o => { if (o.isMesh && !o.userData.noPick) own.push(o); }); t.veil = own.map(o => { const q = new THREE.Mesh(o.geometry, veil(col)); q.position.copy(o.position); q.userData = { noAO: true, noPick: true }; q.raycast = () => { }; q.renderOrder = 3; o.parent.add(q); return q; });
  }
  #follow(force) { // keeps up with the camera, with pieces that are redrawn and with walls that hide
    if (!this.tags.length || !force && !this.stage.dirty) return; const v = new THREE.Vector3(), walk = this.stage.mode === 'walk', here = walk && roomAt(this.stage.walk.x, this.stage.walk.z);
    for (const t of this.tags) {
      const rec = this.items.map.get(t.id); if (!rec) this.#untag(t); else if (rec !== t.rec || rec.it !== t.it) this.#tag(t, rec); const see = !!rec?.g.visible && (!walk || rec.room === here); if (t.group) t.group.visible = see;
      if (see) v.set(rec.it.x, span(rec.it)[1], rec.it.z).project(this.stage.camera); const out = !see || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05; t.el.style.display = out ? 'none' : ''; if (!out) t.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * this.stage.w).toFixed(1)}px,${((1 - v.y) / 2 * this.stage.h - 4).toFixed(1)}px)`;
    }
  }
  #labels(force) { if (!this.lab?.length) { if (force) this.labels.replaceChildren(); return; } if (!force && !this.stage.dirty) return; const v = new THREE.Vector3(); for (const l of this.lab) { v.copy(l.p).project(this.stage.camera); const out = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1; l.el.style.display = out ? 'none' : ''; l.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2 * this.stage.w).toFixed(1)}px,${((1 - v.y) / 2 * this.stage.h).toFixed(1)}px)`; } }
}
const TAG = { replace: '#d9822b', remove: '#c8372c', new: '#1f8a68' }, veils = {}, veil = c => veils[c] ??= new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
function strip(group, x0, z0, x1, z1, w, c, y) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .002) return; const g = new THREE.PlaneGeometry(L, w); g.rotateX(-Math.PI / 2); g.rotateY(-Math.atan2(dz, dx)); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .95, side: THREE.DoubleSide, toneMapped: false })); m.renderOrder = 20; m.userData.noAO = true; group.add(m); }
// a line round the footprint, or round the front of a piece on a wall
function outline(group, it, col, w, y) {
  const c = Math.cos(rad(it.r)), s = Math.sin(rad(it.r));
  if (CAT[it.t].mount === 'wall') { const { w: W, h } = dims(it), y0 = it.y - (it.t === 'print' ? h / 2 : 0), pts = [[-W / 2, y0], [W / 2, y0], [W / 2, y0 + h], [-W / 2, y0 + h]].map(([a, b]) => new THREE.Vector3(it.x + a * c + s * .03, b, it.z - a * s + c * .03)), m = new THREE.Line(new THREE.BufferGeometry().setFromPoints([...pts, pts[0]]), new THREE.LineBasicMaterial({ color: col, depthTest: false, toneMapped: false })); m.renderOrder = 20; m.userData.noAO = true; group.add(m); return; }
  for (const q of rects(it)) { const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [q.cx + a * q.hw * c + b * q.hd * s, q.cz - a * q.hw * s + b * q.hd * c]); p.forEach((a, i) => { const b = p[(i + 1) % 4]; strip(group, a[0], a[1], b[0], b[1], w, col, y); }); }
}
const clean = o => { const c = { ...o, x: +o.x.toFixed(4), z: +o.z.toFixed(4), y: +(o.y || 0).toFixed(4) }; delete c.offY; return c; };
// walking: a 20 cm wide person slides along walls and furniture
export function walker(store) {
  let key = null, obs = []; const R = .2; const refresh = () => { if (key === store.state) return; key = store.state; obs = SOLIDS.map(o => o); for (const it of store.state.items) { const e = CAT[it.t]; if (!e || it.hide || e.flat || e.over || e.isCat || e.mount === 'ceiling' || e.mount === 'surface') continue; const { h } = dims(it), y0 = it.y || 0; if (e.mount === 'wall' && (y0 > 1.3 || dims(it).d < .12)) continue; if (h < .12) continue; obs.push(...rects(it)); } };
  const inside = (x, z) => obs.some(q => { const c = Math.cos(rad(q.r)), s = Math.sin(rad(q.r)), dx = x - q.cx, dz = z - q.cz, lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c); const a = Math.max(0, lx - q.hw), b = Math.max(0, lz - q.hd); return a * a + b * b < R * R; }) || !roomAt(x, z) && !(x > -.1 && x < 9.2 && z > -.05 && z < 5.95);
  return { move(x, z, dx, dz) { refresh(); if (inside(x, z)) { return roomAt(x + dx, z + dz) ? { x: x + dx, z: z + dz } : { x, z }; } const nx = inside(x + dx, z) ? x : x + dx, nz = inside(nx, z + dz) ? z : z + dz; return { x: nx, z: nz }; }, free(x, z) { refresh(); return !inside(x, z); } };
}
import { SOLID, STORE, box2 } from '../plan.js';
const SOLIDS = [...SOLID, STORE].map(box2);
