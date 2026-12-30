// The apartment itself, in metres. x runs right on the sketch, z runs down it; (0,0) is the kitchen's top left inner corner.
// Estimated from photos and the sketch. Replace the numbers when the rooms have been measured.
export const H = 2.5;                       // ceiling height
export const T = .1;                        // inner wall
export const TO = .24;                      // outer wall
export const COMPASS = 270;                 // the sketch's left side faces west

export const ROOMS = {
  kitchen:  { name: 'Kitchen',     x0: 0,    z0: 0,    x1: 4.2,  z1: 2.1 },
  hall:     { name: 'Hall',        x0: 4.3,  z0: 0,    x1: 7.35, z1: 2.1 },
  bathroom: { name: 'Bathroom',    x0: 7.45, z0: 0,    x1: 9.15, z1: 2.1 },
  living:   { name: 'Living room', x0: 0,    z0: 2.2,  x1: 5.8,  z1: 5.9 },
  bedroom:  { name: 'Bedroom',     x0: 5.9,  z0: 2.2,  x1: 9.15, z1: 5.9 },
};
export const CLOSET = { x0: 4.35, z0: -1.34, x1: 5.4, z1: -.24 };
export const OPENING = { z: 2.15, x0: 4.3, x1: 5.8, a: 'hall', b: 'living' };   // open passage hall <-> living room

// axis: the direction the wall runs. at = its centre line. neg/pos = the room on the low / high side of it
// openings: [from, to, sill, head, kind]
export const WALLS = [
  { id: 'n-kitchen', axis: 'x', at: -TO / 2, from: -TO, to: 4.25, t: TO, pos: 'kitchen', outer: 1 },
  { id: 'n-hall', axis: 'x', at: -TO / 2, from: 4.25, to: 7.4, t: TO, pos: 'hall', outer: 1, open: [[4.5, 5.12, 0, 2.02, 'closet'], [5.98, 6.83, 0, 2.05, 'front']] },
  { id: 'n-bath', axis: 'x', at: -TO / 2, from: 7.4, to: 9.15 + TO, t: TO, pos: 'bathroom', outer: 1 },
  { id: 'w-kitchen', axis: 'z', at: -TO / 2, from: 0, to: 2.15, t: TO, pos: 'kitchen', outer: 1, open: [[.68, 1.68, .82, 2.05, 'window']] },
  { id: 'w-living', axis: 'z', at: -TO / 2, from: 2.15, to: 5.9 + TO, t: TO, pos: 'living', outer: 1, open: [[2.82, 3.58, .04, 2.1, 'balcony'], [3.66, 5.06, .8, 2.1, 'window']] },
  { id: 's-living', axis: 'x', at: 5.9 + TO / 2, from: 0, to: 5.85, t: TO, neg: 'living', outer: 1 },
  { id: 's-bed', axis: 'x', at: 5.9 + TO / 2, from: 5.85, to: 9.15 + TO, t: TO, neg: 'bedroom', outer: 1 },
  { id: 'e-bed', axis: 'z', at: 9.15 + TO / 2, from: 2.15, to: 5.9, t: TO, neg: 'bedroom', outer: 1, open: [[2.95, 4.2, .85, 2.08, 'window']] },
  { id: 'e-bath', axis: 'z', at: 9.15 + TO / 2, from: 0, to: 2.15, t: TO, neg: 'bathroom', outer: 1, open: [[.62, 1.24, 1.22, 2.08, 'frosted']] },
  { id: 'kitchen-hall', axis: 'z', at: 4.25, from: 0, to: 2.1, t: T, neg: 'kitchen', pos: 'hall', open: [[.75, 1.55, 0, 2.03, 'door', { hinge: 'from', swing: 1, angle: 172 }]] },
  { id: 'hall-bath', axis: 'z', at: 7.4, from: 0, to: 2.1, t: T, neg: 'hall', pos: 'bathroom', open: [[.64, 1.34, 0, 2.03, 'door', { hinge: 'from', swing: -1, angle: 100 }]] },
  { id: 'kitchen-living', axis: 'x', at: 2.15, from: 0, to: 4.3, t: T, neg: 'kitchen', pos: 'living' },
  { id: 'hall-bed', axis: 'x', at: 2.15, from: 5.8, to: 7.4, t: T, neg: 'hall', pos: 'bedroom', open: [[6.05, 6.85, 0, 2.03, 'door', { hinge: 'from', swing: 1, angle: 93 }]] },
  { id: 'bath-bed', axis: 'x', at: 2.15, from: 7.4, to: 9.15, t: T, neg: 'bathroom', pos: 'bedroom' },
  { id: 'living-bed', axis: 'z', at: 5.85, from: 2.2, to: 5.9, t: T, neg: 'living', pos: 'bedroom' },
];
// boxed-in pipes: x0,z0,x1,z1
export const SHAFTS = [{ room: 'kitchen', x0: 0, z0: 0, x1: .34, z1: .5 }, { room: 'bathroom', x0: 8.97, z0: 1.42, x1: 9.15, z1: 2.1 }];

export const DIRS = { north: 'Top wall', south: 'Bottom wall', west: 'Left wall', east: 'Right wall' };
export const area = () => Object.values(ROOMS).reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0) + (CLOSET.x1 - CLOSET.x0) * (CLOSET.z1 - CLOSET.z0);
export function roomAt(x, z) { for (const [k, r] of Object.entries(ROOMS)) if (x >= r.x0 - .06 && x <= r.x1 + .06 && z >= r.z0 - .06 && z <= r.z1 + .06) return k; return null; }
// wall face as seen from a room
export function faceKey(w, side) { const r = w[side]; if (!r) return null; return r + ':' + (w.axis === 'x' ? (side === 'pos' ? 'north' : 'south') : (side === 'pos' ? 'west' : 'east')); }
// solid rectangles on the floor plan that nothing can walk or be placed through
export function solids() {
  const out = SHAFTS.map(s => ({ x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1 }));
  for (const w of WALLS) { let a = w.from; const cut = (w.open || []).filter(o => o[4] === 'door').sort((p, q) => p[0] - q[0]); for (const o of [...cut, [w.to, w.to]]) { if (o[0] > a) out.push(w.axis === 'x' ? { x0: a, x1: o[0], z0: w.at - w.t / 2, z1: w.at + w.t / 2 } : { z0: a, z1: o[0], x0: w.at - w.t / 2, x1: w.at + w.t / 2 }); a = o[1]; } }
  return out;
}
// the floor in front of every door that should stay free
export function doorZones() {
  const out = []; for (const w of WALLS) for (const o of w.open || []) if (['door', 'front', 'balcony', 'closet'].includes(o[4])) for (const s of ['neg', 'pos']) { if (!w[s]) continue; const k = s === 'pos' ? 1 : -1, f = w.at + k * w.t / 2, a = Math.min(f, f + k * .55), b = Math.max(f, f + k * .55), m = .06; out.push(w.axis === 'x' ? { x0: o[0] + m, x1: o[1] - m, z0: a, z1: b, kind: o[4], room: w[s] } : { z0: o[0] + m, z1: o[1] - m, x0: a, x1: b, kind: o[4], room: w[s] }); }
  return out;
}
