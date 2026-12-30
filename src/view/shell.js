// Walls, floors, ceilings, windows, doors. Walls exist twice: full height and cut low; the dollhouse camera picks which one to show.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WALLS, ROOMS, SHAFTS, CLOSET, OPENING, H, T, TO, faceKey } from '../apartment.js';
import { material, glow } from '../materials.js';
import { Kit, boxUV } from '../geo.js';

export const CUT = .1;
export const STORAGE = { x0: 6.93, z0: 1.42, x1: 7.35, z1: 2.1 };
const quadBuf = () => ({ p: [], n: [], u: [] });
function quad(b, a, c, n, uv) { // a,c = opposite corners of an axis-aligned rectangle, n = normal, uv = [axis for u, axis for v]
  const k = ['x', 'y', 'z'], d = n.findIndex(v => v), [e, f] = [0, 1, 2].filter(i => i !== d), P = [[a[e], a[f]], [c[e], a[f]], [c[e], c[f]], [a[e], c[f]]].map(q => { const v = [0, 0, 0]; v[d] = a[d]; v[e] = q[0]; v[f] = q[1]; return v; });
  const flip = (d === 1 ? -1 : 1) * n[d] < 0, o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const i of o) { b.p.push(...P[i]); b.n.push(...n); b.u.push(P[i][uv[0]], P[i][uv[1]]); }
}
const toGeo = b => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); return g; };

function wallGeo(w, top) { // -> { surfaceKey: geometry }
  const out = {}, B = k => out[k] ??= quadBuf(), ax = w.axis === 'x', a0 = w.at - w.t / 2, a1 = w.at + w.t / 2, P = (l, y, a) => ax ? [l, y, a] : [a, y, l], N = (l, y, a) => ax ? [l, y, a] : [a, y, l], uv = ax ? [0, 1] : [2, 1];
  const kn = faceKey(w, 'neg') || 'outside', kp = faceKey(w, 'pos') || 'outside', end = w.pos ? kp : kn;
  const piece = (f, t, y0, y1, ends) => { if (y1 - y0 < .001 || t - f < .001) return; quad(B(kn), P(f, y0, a0), P(t, y1, a0), N(0, 0, -1), uv); quad(B(kp), P(f, y0, a1), P(t, y1, a1), N(0, 0, 1), uv); const top_ = y1 >= top - .001; quad(B(top_ ? 'cap' : 'trim'), P(f, y1, a0), P(t, y1, a1), [0, 1, 0], [0, 2]); if (y0 > .01) quad(B('trim'), P(f, y0, a0), P(t, y0, a1), [0, -1, 0], [0, 2]); if (ends[0]) quad(B(ends[0]), P(f, y0, a0), P(f, y1, a1), N(-1, 0, 0), ax ? [2, 1] : [0, 1]); if (ends[1]) quad(B(ends[1]), P(t, y0, a0), P(t, y1, a1), N(1, 0, 0), ax ? [2, 1] : [0, 1]); };
  let x = w.from; const op = [...(w.open || [])].sort((p, q) => p[0] - q[0]).filter(o => o[2] < top);
  op.forEach((o, i) => { piece(x, o[0], 0, top, [i ? 'trim' : end, 'trim']); piece(o[0], o[1], 0, Math.min(o[2], top), []); if (o[3] < top) piece(o[0], o[1], o[3], top, []); x = o[1]; }); piece(x, w.to, 0, top, [op.length ? 'trim' : end, end]);
  return Object.fromEntries(Object.entries(out).map(([k, b]) => [k, toGeo(b)]));
}

export class Shell {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.surf = {}; this.walls = {}; this.windows = []; this.doors = []; this.blocks = []; this.pick = [];
    for (const w of WALLS) this.#wall(w); this.#floors(); this.#blocks(); this.#casters(); this.#balcony();
  }
  #mesh(g, key, parent, o = {}) { const m = new THREE.Mesh(g); m.userData.surface = key; m.receiveShadow = true; m.castShadow = !!o.cast; parent.add(m); (this.surf[key] ??= []).push(m); if (key.includes(':')) this.pick.push(m); return m; }
  #kit(k, parent, o) { for (const m of k.build().children.slice()) { const s = m.userData.slot; this.#mesh(m.geometry, s, parent, o); } }
  #wall(w) {
    const full = new THREE.Group(), low = new THREE.Group(), rec = this.walls[w.id] = { w, full, low }; this.root.add(full, low); low.visible = false;
    for (const [k, g] of Object.entries(wallGeo(w, H))) this.#mesh(g, k, full); for (const [k, g] of Object.entries(wallGeo(w, CUT))) this.#mesh(g, k, low);
    const ax = w.axis === 'x', put = (k, slot, L, h, t, l, y, a, o) => ax ? k.box(slot, L, h, t, l, y, a, o) : k.box(slot, t, h, L, a, y, l, o);
    for (const s of ['neg', 'pos']) { const r = w[s]; if (!r) continue; const R = ROOMS[r], [lo, hi] = ax ? [R.x0, R.x1] : [R.z0, R.z1], face = w.at + (s === 'pos' ? 1 : -1) * w.t / 2, sg = s === 'pos' ? 1 : -1; if (r === 'bathroom') continue; // skirting
      const k = new Kit(3); let x = Math.max(lo, w.from); const doors = (w.open || []).filter(o => o[2] < .1); for (const o of [...doors, [Math.min(hi, w.to) + .06, 1e9]]) { const e = o[0] - .06; if (e - x > .03) { put(k, 'trim', e - x, .075, .014, (x + e) / 2, 0, face + sg * .007, { r: .003 }); } x = o[1] + .06; } if (Object.keys(k.parts).length) this.#kit(k, full); }
    for (const o of w.open || []) { if (o[4] === 'window' || o[4] === 'frosted' || o[4] === 'balcony') this.#window(w, o, full, put); else this.#door(w, o, full, put); }
  }
  #window(w, o, parent, put) {
    const [a, b, y0, y1, kind] = o, k = new Kit(9), inner = w.pos ? 1 : -1, W = b - a, h = y1 - y0, m = (a + b) / 2, room = w.pos || w.neg, plane = w.at - inner * .05, f = .055, gl = new Kit(1), face = w.at + inner * w.t / 2, id = room + '-' + kind;
    const bar = (L, hh, l, y, t = .06) => put(k, 'window', L, hh, t, l, y, plane, { r: .006 });
    bar(W, f, m, y0); bar(W, f, m, y1 - f); bar(f, h, a + f / 2, y0); bar(f, h, b - f / 2, y0); // frame
    const sash = (l0, l1, yy0, yy1) => { const L = l1 - l0, e = .045; put(k, 'window', L, e, .05, (l0 + l1) / 2, yy0, plane + inner * .02, { r: .008 }); put(k, 'window', L, e, .05, (l0 + l1) / 2, yy1 - e, plane + inner * .02, { r: .008 }); put(k, 'window', e, yy1 - yy0, .05, l0 + e / 2, yy0, plane + inner * .02, { r: .008 }); put(k, 'window', e, yy1 - yy0, .05, l1 - e / 2, yy0, plane + inner * .02, { r: .008 }); put(gl, 'g', L - .06, yy1 - yy0 - .06, .006, (l0 + l1) / 2, yy0 + .03, plane + inner * .02, { r: 0 }); };
    let gy = y0;
    if (kind === 'balcony') { gy = .95; put(k, 'window', W - .1, .82, .045, m, y0 + .06, plane + inner * .02, { r: .006 }); put(k, 'window', W - .3, .6, .012, m, y0 + .17, plane + inner * .047, { r: .004 }); sash(a + .05, b - .05, gy - .04, y1 - .05); const s = w.axis === 'x' ? [b - .1, 1.02, plane + inner * .06] : [plane + inner * .06, 1.02, b - .1]; k.box('handle', .02, .12, .02, ...s, { r: .006 }); }
    else if (kind === 'window' && W > 1.1) { sash(a + .05, m, y0 + .05, y1 - .05); sash(m, b - .05, y0 + .05, y1 - .05); } else sash(a + .05, b - .05, y0 + .05, y1 - .05);
    for (const s of [-1, 1]) put(k, 'trim', .06, h + .06, .014, s < 0 ? a - .03 : b + .03, y0, face + inner * .006, { r: .003 }); put(k, 'trim', W + .12, .06, .014, m, y1, face + inner * .006, { r: .003 });
    if (kind !== 'balcony') put(k, 'sill', W + .14, .028, .3, m, y0 - .026, w.at + inner * (w.t / 2 - .02), { r: .006 });
    this.#kit(k, parent); const gm = gl.build().children[0]; gm.material = kind === 'frosted' ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : material({ m: 'glass', g: .97 }); gm.renderOrder = 1; parent.add(gm);
    const rec = { id, kind, room, a, b, y0: kind === 'balcony' ? gy : y0, y1, w, inner, glass: gm, slats: null, parent, plane: w.at + inner * .025, blind: 'down' }; if (kind !== 'frosted') this.#blinds(rec); this.windows.push(rec);
  }
  #blinds(q) { // venetian blind: thin tilted slats
    const n = Math.floor((q.y1 - q.y0 - .06) / .024), g = [], W = q.b - q.a - .13, tilt = .62; for (let i = 0; i < n; i++) { const s = new THREE.BoxGeometry(W, .0012, .025); s.rotateX(-tilt); s.translate(0, q.y1 - .1 - i * .024, 0); g.push(s); }
    const mk = m => { const t = mergeGeometries(g.slice(0, m)); if (q.w.axis === 'z') t.rotateY(Math.PI / 2 * q.inner); else if (q.inner < 0) t.rotateY(Math.PI); t.translate(q.w.axis === 'x' ? (q.a + q.b) / 2 : q.plane, 0, q.w.axis === 'x' ? q.plane : (q.a + q.b) / 2); return new THREE.Mesh(t); };
    q.slats = { down: mk(n), half: mk(Math.round(n * .45)) }; for (const m of Object.values(q.slats)) { m.receiveShadow = false; m.castShadow = false; q.parent.add(m); }
  }
  #door(w, o, parent, put) {
    const [a, b, , y1, kind, d] = o, k = new Kit(4), W = b - a, m = (a + b) / 2;
    for (const s of ['neg', 'pos']) { if (!w[s]) continue; const sg = s === 'pos' ? 1 : -1, f = w.at + sg * (w.t / 2 + .006); put(k, 'trim', .065, y1 + .065, .016, a - .025, 0, f, { r: .004 }); put(k, 'trim', .065, y1 + .065, .016, b + .025, 0, f, { r: .004 }); put(k, 'trim', W + .115, .065, .016, m, y1, f, { r: .004 }); }
    if (kind === 'door') put(k, 'threshold', W, .012, w.t + .02, m, 0, w.at, { r: .004 }); this.#kit(k, parent);
    const L = new Kit(6), lw = W - .012, lh = y1 - .012, ty = kind === 'front' ? .055 : .04, slot = kind === 'front' ? 'frontdoor' : 'door'; L.box(slot, lw, lh, ty, lw / 2, .008, 0, { r: .004, grain: 'y' });
    if (kind === 'front') { for (const s of [1]) { L.box(slot, lw - .22, .02, .008, lw / 2, 1.02, s * .03, { r: .003 }); } L.cyl('handle', .016, .012, lw / 2, 1.5, .034, { rx: Math.PI / 2 }); L.box('handle', .05, .09, .012, lw - .06, 1.2, .034, { r: .004 }); L.box('trim', .22, .035, .01, lw / 2, .72, .03, { r: .004 }); }
    else for (const s of [1, -1]) for (const [y, h] of [[.16, .66], [.98, .88]]) { const f = .024, x0 = .12, ww = lw - .24; for (const [x, yy, bw, bh] of [[lw / 2, y, ww, f], [lw / 2, y + h - f, ww, f], [x0 + f / 2, y, f, h], [x0 + ww - f / 2, y, f, h]]) L.box(slot, bw, bh, .016, x, yy, s * ty / 2, { r: .007 }); }
    for (const s of [1, -1]) { L.cyl('handle', .024, .008, lw - .06, 1.0, s * (ty / 2 + .004), { rx: Math.PI / 2 }); L.cyl('handle', .008, .045, lw - .06, .982, s * (ty / 2 + .025), { rx: Math.PI / 2 }); L.box('handle', .115, .016, .016, lw - .11, .996, s * (ty / 2 + .046), { r: .007 }); }
    const piv = new THREE.Group(), leaf = new THREE.Group(); this.#kit(L, leaf, { cast: kind === 'door' }); piv.add(leaf); parent.add(piv);
    const hinge = d?.hinge === 'to' ? b - .006 : a + .006, dir = d?.hinge === 'to' ? -1 : 1, inner = w.pos ? 1 : -1, at = kind === 'door' ? w.at + d.swing * (w.t / 2 - ty / 2) : w.at + inner * (w.t / 2 - ty / 2 - .02);
    if (w.axis === 'x') { piv.position.set(hinge, 0, at); if (dir < 0) piv.rotation.y = Math.PI; } else { piv.position.set(at, 0, hinge); piv.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; }
    if (kind === 'door') { const sgn = (w.axis === 'x' ? -1 : 1) * d.swing * dir; const rec = { id: w.id, leaf, angle: d.angle * Math.PI / 180 * sgn, t: 1, open: true, piv, zone: { a, b, w } }; leaf.rotation.y = rec.angle; this.doors.push(rec); leaf.traverse(m => { if (m.isMesh) { m.userData.door = rec; this.pick.push(m); } }); }
  }
  #floors() {
    this.floor = new THREE.Group(); this.ceil = new THREE.Group(); this.root.add(this.floor, this.ceil); const F = {}, C = {}, f = (o, k, x0, z0, x1, z1, y, n) => quad(o[k] ??= quadBuf(), [x0, y, z0], [x1, y, z1], [0, n, 0], [0, 2]);
    for (const [r, R] of Object.entries(ROOMS)) { const e = T / 2; f(F, r + ':floor', R.x0 - .02, R.z0 - .02, R.x1 + e, R.z1 + (r === 'living' || r === 'bedroom' ? .02 : e), 0, 1); f(C, r + ':ceiling', R.x0 - .02, R.z0 - .02, R.x1 + e, R.z1 + e, H, -1); }
    f(F, 'living:floor', OPENING.x0, 2.15, OPENING.x1, 2.2, 0, 1); for (const [r, z0, z1] of [['living', 2.15, 2.2], ['bedroom', 2.15, 2.2]]) f(F, r + ':floor', r === 'living' ? 0 : 5.85, z0, r === 'living' ? 4.3 : 9.15, z1, -.0005, 1); f(C, 'living:ceiling', OPENING.x0, 2.14, OPENING.x1, 2.2, H - .0005, -1);
    for (const [k, b] of Object.entries(F)) this.#mesh(toGeo(b), k, this.floor); for (const [k, b] of Object.entries(C)) this.#mesh(toGeo(b), k, this.ceil);
    const s = new THREE.Mesh(new THREE.BoxGeometry(9.15 + 2 * TO, .3, 5.9 + 2 * TO)); s.position.set(9.15 / 2, -.152, 5.9 / 2); s.userData.surface = 'cap'; s.receiveShadow = true; (this.surf.cap ??= []).push(s); this.root.add(s); this.slab = s;
    const c = new Kit(2); for (const [r, R] of Object.entries(ROOMS)) if (r !== 'bathroom' && r !== 'hall' && r !== 'living') { const m = .035; c.box('trim', R.x1 - R.x0, m, m, (R.x0 + R.x1) / 2, H - m, R.z0 + m / 2, { r: .012 }); c.box('trim', R.x1 - R.x0, m, m, (R.x0 + R.x1) / 2, H - m, R.z1 - m / 2, { r: .012 }); c.box('trim', m, m, R.z1 - R.z0, R.x0 + m / 2, H - m, (R.z0 + R.z1) / 2, { r: .012 }); c.box('trim', m, m, R.z1 - R.z0, R.x1 - m / 2, H - m, (R.z0 + R.z1) / 2, { r: .012 }); } this.#kit(c, this.ceil);
    const p = new Kit(2), B = ROOMS.bathroom; for (let x = B.x0 + .55; x < B.x1; x += .6) p.box('trim', .022, .008, 2.1, x, H - .008, 1.05, { r: .002 }); for (let z = .45; z < 2.1; z += .6) p.box('trim', 1.7, .008, .022, 8.3, H - .008, z, { r: .002 }); this.#kit(p, this.ceil);
  }
  #blocks() { // shafts, closet, corner storage: solid, cut together with a wall
    const add = (q, wall, keys, extra) => { const g = {}; for (const [n, top] of [['full', H], ['low', CUT]]) { const b = {}, B = k => b[k] ??= quadBuf(); const { x0, z0, x1, z1 } = q; quad(B(keys.w), [x0, 0, z0], [x0, top, z1], [-1, 0, 0], [2, 1]); quad(B(keys.e), [x1, 0, z0], [x1, top, z1], [1, 0, 0], [2, 1]); quad(B(keys.n), [x0, 0, z0], [x1, top, z0], [0, 0, -1], [0, 1]); quad(B(keys.s), [x0, 0, z1], [x1, top, z1], [0, 0, 1], [0, 1]); quad(B('cap'), [x0, top, z0], [x1, top, z1], [0, 1, 0], [0, 2]); g[n] = new THREE.Group(); this.root.add(g[n]); for (const [k, v] of Object.entries(b)) this.#mesh(toGeo(v), k, g[n]); } if (extra) this.#kit(extra, g.full); g.low.visible = false; this.blocks.push({ ...g, wall }); };
    const k = { w: 'kitchen:west', e: 'kitchen:west', n: 'kitchen:north', s: 'kitchen:north' }, b = { w: 'bathroom:east', e: 'bathroom:east', n: 'bathroom:south', s: 'bathroom:south' }; add(SHAFTS[0], 'n-kitchen', k); add(SHAFTS[1], 'e-bath', b); { const q = new Kit(3), S = SHAFTS[1]; q.box('trim', .012, H, .012, S.x0 + .003, 0, S.z0 + .003, { r: .003 }); this.#kit(q, this.walls['e-bath'].full); }
    add({ ...CLOSET, z1: -.2 }, 'n-hall', { w: 'outside', e: 'outside', n: 'outside', s: 'outside' });
    const S = STORAGE, d = new Kit(8), mx = (S.x0 + S.x1) / 2, w = S.x1 - S.x0; d.box('trim', .03, 2.06, .014, S.x0 + .016, 0, S.z0 - .006); d.box('trim', .03, 2.06, .014, S.x1 - .016, 0, S.z0 - .006); d.box('trim', w - .004, .03, .014, mx, 2.03, S.z0 - .006); d.box('door', w - .07, 2.02, .022, mx, .008, S.z0 - .008, { r: .004, grain: 'y' }); d.ball('handle', .013, S.x0 + .075, 1.0, S.z0 - .036); d.cyl('handle', .006, .02, S.x0 + .075, .99, S.z0 - .025, { rx: Math.PI / 2 });
    add(S, 'hall-bed', { w: 'hall:south', e: 'hall:south', n: 'hall:south', s: 'hall:south' }, d);
  }
  #casters() { // the sun only comes in through the windows, whatever the camera has cut away
    const g = []; for (const w of WALLS) for (const q of Object.values(wallGeo(w, H))) g.push(q); const c = new THREE.BoxGeometry(9.15 + 2 * TO, .1, 5.9 + 2 * TO).toNonIndexed(); c.translate(9.15 / 2, H + .06, 5.9 / 2); g.push(c);
    const m = new THREE.Mesh(mergeGeometries(g), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); m.castShadow = true; m.layers.enable(0); m.renderOrder = -9; m.userData.noAO = true; this.caster = m; this.root.add(m);
  }
  #balcony() { const k = new Kit(5), z0 = 2.5, z1 = 5.35, x = -TO, d = 1.25, zc = (z0 + z1) / 2; k.box('balcony', d, .14, z1 - z0, x - d / 2, -.16, zc, { r: .01 }); const rail = (w, dd, px, pz, h, y) => k.box('rail', w, h, dd, px, y, pz, { r: .005 }); rail(.04, z1 - z0, x - d + .03, zc, .04, 1.02); rail(d, .04, x - d / 2, z0 + .03, .04, 1.02); rail(d, .04, x - d / 2, z1 - .03, .04, 1.02); k.box('balcony', .012, .86, z1 - z0 - .04, x - d + .03, .1, zc); k.box('balcony', d - .04, .86, .012, x - d / 2, .1, z0 + .03); k.box('balcony', d - .04, .86, .012, x - d / 2, .1, z1 - .03); this.balcony = new THREE.Group(); this.#kit(k, this.balcony); this.root.add(this.balcony); }

  // ---- looks
  paint(surfaces) { const get = k => surfaces[k] || surfaces[k.split(':')[1]] || FIX[k] || FIX.outside; for (const [k, list] of Object.entries(this.surf)) { const m = material(get(k)); for (const x of list) x.material = m; } }
  setBlinds(b) { for (const q of this.windows) { if (!q.slats) continue; q.blind = b[q.id] || 'down'; for (const [k, m] of Object.entries(q.slats)) m.visible = k === q.blind; } }
  daylight(c, k) { for (const q of this.windows) { if (q.kind === 'frosted') q.glass.material.color.copy(c).multiplyScalar(.12 + .88 * k); if (q.slats) for (const m of Object.values(q.slats)) m.material = glow('#f2f1ee', true, '#' + c.getHexString(), Math.round(k * 20) / 20 * .42); } }
  // which walls are cut: d = horizontal direction towards the camera
  cut(mode, d, focus) {
    for (const r of Object.values(this.walls)) { const w = r.w; let low; if (mode === 'full') low = false; else if (mode === 'low') low = true; else { const n = w.axis === 'x' ? d.z : d.x, facing = side => (side === 'neg' ? n : -n) > .02; // is this wall between the camera and the room on that side?
        if (focus) { const s = w.neg === focus ? 'neg' : w.pos === focus ? 'pos' : null; low = s ? facing(s) : true; } else low = !w.outer || facing(w.neg ? 'neg' : 'pos'); }
      r.isLow = low; r.full.visible = !low; r.low.visible = low; }
    for (const b of this.blocks) { const low = this.walls[b.wall].isLow; b.full.visible = !low; b.low.visible = low; }
  }
}
const FIX = { cap: { m: 'satin', c: '#5a534b', g: .15 }, outside: { m: 'paint', c: '#d9d2c4' }, handle: { m: 'steel', c: '#b9bbbd' }, balcony: { m: 'concrete', c: '#b5b1a8' }, rail: { m: 'blackmetal', c: '#5b5d5f' }, threshold: { m: 'oak', c: '#a37a4c' }, window: { m: 'satin', c: '#f6f5f2', g: .5 }, sill: { m: 'satin', c: '#efede8', g: .5 }, trim: { m: 'satin', c: '#f4f2ed', g: .5 }, door: { m: 'satin', c: '#f3f1ec', g: .5 }, frontdoor: { m: 'satin', c: '#efece5', g: .45 } };
export const SURF_DEFAULT = FIX;
