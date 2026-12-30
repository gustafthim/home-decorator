// Floor plan maths: footprints, overlaps, distances, wall snapping. No three.js here, so it can be tested on its own.
import { ROOMS, H, WALLS, solids, doorZones, roomAt, SHAFTS } from './apartment.js';
import { CAT, dims, params, KINDS } from './catalog/index.js';
const rad = r => r * Math.PI / 180, EPS = .012;
export const SOLID = solids(), ZONES = doorZones(), STORE = { x0: 6.93, z0: 1.42, x1: 7.35, z1: 2.1 };
// footprint rectangles of a piece as [{cx, cz, hw, hd, r}]
export function rects(it) { const e = CAT[it.t], { w, d } = dims(it), P = e.parts ? e.parts(params(it)) : [[0, e.mount === 'wall' ? d / 2 : 0, w, d]], c = Math.cos(rad(it.r)), s = Math.sin(rad(it.r)); return P.map(([x, z, pw, pd]) => ({ cx: it.x + x * c + z * s, cz: it.z - x * s + z * c, hw: pw / 2, hd: pd / 2, r: it.r })); }
const corners = q => { const c = Math.cos(rad(q.r)), s = Math.sin(rad(q.r)); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [q.cx + a * q.hw * c + b * q.hd * s, q.cz - a * q.hw * s + b * q.hd * c]); };
export const box2 = r => ({ cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, hw: (r.x1 - r.x0) / 2, hd: (r.z1 - r.z0) / 2, r: 0 });
export function aabb(list) { const p = list.flatMap(corners); return { x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) }; }
export function hit(a, b, eps = EPS) { const A = corners(a), B = corners(b); for (const q of [a, b]) for (const [x, z] of [[Math.cos(rad(q.r)), -Math.sin(rad(q.r))], [Math.sin(rad(q.r)), Math.cos(rad(q.r))]]) { const pa = A.map(p => p[0] * x + p[1] * z), pb = B.map(p => p[0] * x + p[1] * z); if (Math.min(...pa) > Math.max(...pb) - eps || Math.min(...pb) > Math.max(...pa) - eps) return false; } return true; }
export const span = it => { const e = CAT[it.t], { h } = dims(it); if (e.mount === 'ceiling') return [H - h, H]; const y = it.y || 0; return e.id === 'print' ? [y - h / 2, y + h / 2] : [y, y + h]; };
const soft = e => e.flat || e.over || e.mount === 'ceiling' || e.isCat;
// what a piece collides with: { items: [names], wall: bool, door: kind|null }
export function problems(it, items) {
  const e = CAT[it.t], out = { items: [], wall: false, door: null }; if (e.flat || e.over || e.mount === 'ceiling') return out; const R = rects(it), [y0, y1] = span(it);
  for (const o of items) { if (o.id === it.id || o.hide) continue; const f = CAT[o.t]; if (!f || soft(f)) continue; if ((e.tuck && f.cat === 'Tables') || (f.tuck && e.cat === 'Tables')) continue; const [a, b] = span(o); if (y0 > b - .015 || a > y1 - .015) continue; if (heldBy(o, [it]).length || heldBy(it, [o]).length) continue; if (e.isCat || (e.mount === 'surface' && f.mount !== 'surface' && y0 > .05)) continue; if (f.mount === 'surface' && a > .05 && e.mount !== 'surface') continue; if (R.some(p => rects(o).some(q => hit(p, q)))) out.items.push(o.id); }
  if (e.mount === 'floor') { out.wall = R.some(p => [...SOLID, STORE].some(s => hit(p, box2(s), .02))) || !roomAt(it.x, it.z); if (y0 < 1.9) out.door = ZONES.find(z => z.kind !== 'closet' && R.some(p => hit(p, box2(z), .03)))?.kind || null; } return out;
}
// distance from a piece to the nearest wall or furniture in the four directions of the plan
export function gaps(it, items) {
  const me = aabb(rects(it)), room = ROOMS[roomAt(it.x, it.z)]; if (!room) return []; const others = [...SOLID, STORE]; const [y0, y1] = span(it);
  for (const o of items) { const f = CAT[o.t]; if (o.id === it.id || o.hide || !f || soft(f) || f.mount === 'surface') continue; const [a, b] = span(o); if (y0 > b - .01 || a > y1 - .01) continue; for (const q of rects(o)) others.push(aabb([q])); }
  const cx = (me.x0 + me.x1) / 2, cz = (me.z0 + me.z1) / 2, out = []; const go = (ax, dir) => { const [lo, hi] = ax === 'x' ? ['z0', 'z1'] : ['x0', 'x1'], from = me[ax + (dir > 0 ? 1 : 0)]; let best = null; for (const o of others) { if (o[hi] < me[lo] + .02 || o[lo] > me[hi] - .02) continue; const edge = o[ax + (dir > 0 ? 0 : 1)], g = (edge - from) * dir; if (g > -.03 && (!best || g < best.g)) { const a = Math.max(o[lo], me[lo]), b = Math.min(o[hi], me[hi]), mid = Math.min(b, Math.max(a, ax === 'x' ? cz : cx)); best = { g: Math.max(0, g), ax, from, to: edge, at: mid }; } } if (best && best.g < 7) out.push(best); };
  go('x', 1); go('x', -1); go('z', 1); go('z', -1); return out;
}
// is there whole wall behind a wall piece, with no door, window or gap?
export function wallBehind(it) { const { w } = dims(it), ax = Math.round(Math.sin(rad(it.r))) === 0 ? 'x' : 'z', at = ax === 'x' ? it.z : it.x, m = it[ax], [y0, y1] = span(it); return WALLS.some(q => q.axis === ax && Math.abs(Math.abs(at - q.at) - q.t / 2) < .02 && m - w / 2 >= q.from - .001 && m + w / 2 <= q.to + .001 && !(q.open || []).some(o => o[0] < m + w / 2 && o[1] > m - w / 2 && o[2] < y1 && o[3] > y0)); }
// a piece that is fixed to a wall turns to the nearest one and stays against it
function toWall(t, R) { const d = dims(t).d / 2, [, set] = [[t.z - R.z0, () => { t.r = 0; t.z = R.z0 + d; }], [R.z1 - t.z, () => { t.r = 180; t.z = R.z1 - d; }], [t.x - R.x0, () => { t.r = 90; t.x = R.x0 + d; }], [R.x1 - t.x, () => { t.r = 270; t.x = R.x1 - d; }]].sort((a, b) => a[0] - b[0])[0]; set(); }
// keep a floor piece inside its room and snap it to walls (within s metres)
export function settle(it, x, z, { snap = true, s = .09, grid = .05 } = {}) {
  const room = roomAt(x, z), t = { ...it, x, z }; if (snap) { t.x = Math.round(x / grid) * grid; t.z = Math.round(z / grid) * grid; } if (!room) return t; const R = ROOMS[room]; if (CAT[it.t].hang) toWall(t, R); const list = rects(t), b = aabb(list), flat = CAT[it.t].flat;
  const fix = (lo, hi, a, c) => { if (hi - lo > c - a) return flat ? 0 : (a + c) / 2 - (lo + hi) / 2; if (lo < a + (snap ? s : 0)) return a - lo; if (hi > c - (snap ? s : 0)) return c - hi; return 0; }; const open = room === 'living' || room === 'hall';
  if (!(flat && open)) { let z0 = R.z0, z1 = R.z1; if (room === 'living' && b.x0 > 4.32 && z < 3) z0 = .0; if (room === 'hall' && b.x0 > 4.3 && b.x1 < 5.82) z1 = 5.9; t.x += fix(b.x0, b.x1, R.x0, R.x1); t.z += fix(b.z0, b.z1, z0, z1); }
  if (snap && !flat) for (const q of SHAFTS) { const c = aabb(rects(t)); if (c.x0 < q.x1 && c.x1 > q.x0 && c.z0 < q.z1 && c.z1 > q.z0) { const dx = c.x1 - q.x0 < q.x1 - c.x0 ? q.x0 - c.x1 : q.x1 - c.x0, dz = c.z1 - q.z0 < q.z1 - c.z0 ? q.z0 - c.z1 : q.z1 - c.z0; Math.abs(dx) < Math.abs(dz) ? t.x += dx : t.z += dz; } } t.x = +t.x.toFixed(4); t.z = +t.z.toFixed(4); return t;
}
// pots and plant stands hold a plant (or a pot with a plant in it): holds = how high up it stands. Everything held follows along.
export const heldBy = (base, items) => { const e = CAT[base.t], { w, d } = dims(base); return e.holds === undefined ? [] : items.filter(o => o.id !== base.id && CAT[o.t]?.cat === 'Plants' && Math.abs((o.y || 0) - (base.y || 0) - e.holds) < .02 && Math.hypot(o.x - base.x, o.z - base.z) < Math.min(w, d) / 2); };
export const holderOf = (it, items) => items.find(b => CAT[b.t]?.holds !== undefined && heldBy(b, [it]).length);
// a plant or pot dropped close to a pot or a stand goes into it, otherwise it stands on the floor
export function seat(it, items) { const e = CAT[it.t]; if (e.cat !== 'Plants' || e.mount !== 'floor') return it; const near = items.filter(b => b.id !== it.id && !b.hide && CAT[b.t]?.holds !== undefined && !(e.pot && CAT[b.t].pot) && CAT[b.t].mount === 'floor' && fits(it, b) && !heldBy(it, [b]).length && !heldBy(b, items).some(k => k.id !== it.id) && Math.hypot(b.x - it.x, b.z - it.z) < .18).sort((a, b) => (b.y || 0) - (a.y || 0))[0]; return near ? { ...it, x: near.x, z: near.z, y: +((near.y || 0) + CAT[near.t].holds).toFixed(3) } : { ...it, y: 0 }; }
const fits = (it, b) => (CAT[it.t].foot ?? .24) <= (CAT[b.t].room ?? .24) + .001;
export function supported(base, items) { const out = resting(base, items); for (const k of [base, ...out]) for (const p of heldBy(k, items)) if (p.id !== base.id && !out.some(q => q.id === p.id)) out.push(p); return out; }
function resting(base, items) { const e = CAT[base.t]; if (e.mount !== 'floor' || e.flat) return []; const R = rects(base), out = items.filter(o => o.id !== base.id && CAT[o.t]?.mount === 'surface' && (o.y || 0) > .08 && (o.y || 0) <= dims(base).h + .06 && R.some(q => hit(q, { cx: o.x, cz: o.z, hw: .02, hd: .02, r: 0 }, 0))); return out; }
// how high things stand on a piece: near the bottom of a pot, on the duvet of a bed and not on its headboard, else on top
export const surfaceOf = it => { const e = CAT[it.t]; return e.holds ?? (e.cat === 'Beds' && e.tops ? e.tops[0].y : dims(it).h); };
// what stands on a piece follows when that piece becomes another size or another piece: same place on top, moved in from the edge if needed
export function carry(o, n, items) { const a = dims(o), b = dims(n), A = rad(o.r), B = rad(n.r); return supported(o, items).map(k => { const y = +(k.y + surfaceOf(n) - surfaceOf(o)).toFixed(3); if (CAT[n.t].parts || CAT[o.t].parts) return { ...k, y }; const q = dims(k), m = Math.min(q.w, q.d) / 2, lim = (v, s) => { const e = Math.max(0, s / 2 - m); return Math.min(e, Math.max(-e, v)); }, dx = k.x - o.x, dz = k.z - o.z, x = lim(dx * Math.cos(A) - dz * Math.sin(A), b.w), z = lim(dx * Math.sin(A) + dz * Math.cos(A), b.d); return { ...k, y, x: +(n.x + x * Math.cos(B) + z * Math.sin(B)).toFixed(4), z: +(n.z - x * Math.sin(B) + z * Math.cos(B)).toFixed(4), r: k.r + n.r - o.r }; }); }
// put another floor piece in the place of o: the edge against the wall stays there, and in the middle of a room it keeps its centre. A table whose front was at the wall is turned round.
export function replace(o, n) {
  const s = Math.sin(rad(o.r)), c = Math.cos(rad(o.r)), h = dims(o).d / 2, R = ROOMS[roomAt(o.x, o.z)], left = q => { const x = o.x + s * h * q, z = o.z + c * h * q, X = s * q, Z = c * q; return !R ? 9 : Math.abs(Z) > .9 ? (Z > 0 ? R.z1 - z : z - R.z0) : Math.abs(X) > .9 ? (X > 0 ? R.x1 - x : x - R.x0) : 9; };
  const turn = CAT[o.t].cat === 'Tables' && left(1) < .12 && left(-1) > .12 ? -1 : 1, free = CAT[n.t].flat || Math.min(left(1), left(-1)) > .4, k = free ? 0 : (dims(n).d / 2 - h) * turn, m = { ...n, r: turn < 0 ? (o.r + 180) % 360 : o.r }; return settle(m, o.x + s * k, o.z + c * k, { snap: false });
}
// what could stand where a piece of type t stands. home = what stood there first: always among them, also when it is no longer sold
export const choices = (t, home) => { const kind = CAT[t].kind, l = kind ? KINDS[kind].filter(q => !CAT[q].old || q === home || q === t) : []; return l.length > 1 ? l : []; };
// type t in the place of o, with what stood on o (kids) on top. look = colours and size it had the last time
export function swapFor(o, kids, t, look = {}) {
  if (t === o.t) return structuredClone([o, ...kids]); const e = CAT[t]; let n = { ...structuredClone(look), id: o.id, t, x: o.x, z: o.z, y: e.mount === 'wall' && e.y !== undefined && e.cat !== CAT[o.t].cat ? e.y : o.y, r: o.r };
  if (e.mount === 'floor') n = replace(o, n); if (o.free) n.free = 1; return [n, ...carry(o, n, [o, ...kids])];
}
// fold a table in or out: its back edge and its left side stay where they are
export function reshape(it, p, items) { const n = { ...it, p: { ...it.p, ...p } }, s = Math.sin(rad(it.r)), c = Math.cos(rad(it.r)), k = (dims(n).d - dims(it).d) / 2, j = CAT[it.t].grow === 'both' ? 0 : (dims(n).w - dims(it).w) / 2, m = settle(n, it.x + s * k + c * j, it.z + c * k - s * j, { snap: false }); return [m, ...carry(it, m, items)]; }
