// Geometry kit: catalogue builders add parts to named slots; build() merges them to one mesh per slot.
// Units are metres. A piece stands on y = 0, is centred on x/z and faces +z. UVs are metres, so patterns keep true scale.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const rnd = (seed = 1) => { let s = seed * 9301 + 49297; return (a = 0, b = 1) => { s = (s * 16807 + 11) % 2147483647; return a + (b - a) * (s / 2147483647); }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// box projection in metres. grain = axis the pattern's U direction follows
export function boxUV(g, grain = 'x', ox = 0, oy = 0) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const G = { x: 0, y: 1, z: 2 }[grain];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a)); const q = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)], d = q[0] > q[1] ? (q[0] > q[2] ? 0 : 2) : (q[1] >= q[2] ? 1 : 2);
    const plane = [0, 1, 2].filter(k => k !== d); let U = plane.includes(G) ? G : (plane.includes(0) ? 0 : 2), V = plane.find(k => k !== U);
    [a, b, c].forEach((v, k) => { uv[(i + k) * 2] = v.getComponent(U) + ox; uv[(i + k) * 2 + 1] = v.getComponent(V) + oy; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}

export function smooth(g) { const q = g.clone(); q.deleteAttribute('uv'); q.deleteAttribute('normal'); const m = mergeVertices(q, 1e-5); m.computeVertexNormals(); return m; }

// upholstery: a rounded box that bulges like it is filled. puff in metres, noise = soft wrinkles
export function softBox(w, h, d, { r = .05, puff = .03, side = 0, noise = .004, seed = 1, seg = 14, pinch = 0 } = {}) {
  const s = (L) => clamp(Math.round(L / (Math.max(w, h, d) / seg)) + 4, 6, 24), g = new THREE.BoxGeometry(2, 2, 2, s(w), s(h), s(d)), p = g.attributes.position, R = rnd(seed), f = [R(3, 7), R(3, 7), R(3, 7), R(0, 6), R(0, 6), R(0, 6)];
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const cl = u => Math.sign(u) * (1 - Math.pow(1 - Math.abs(u), 1.7)), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const X = cl(p.getX(i)), Y = cl(p.getY(i)), Z = cl(p.getZ(i)); v.set(X * w / 2, Y * h / 2, Z * d / 2);
    q.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r)); v.sub(q); if (v.lengthSq() > 1e-12) v.setLength(r); v.add(q);
    const bx = 1 - X ** 4, by = 1 - Y ** 4, bz = 1 - Z ** 4, N = (Math.sin(v.x * f[0] * 3 + f[3]) * Math.sin(v.z * f[1] * 3 + f[4]) + Math.sin(v.y * f[2] * 4 + v.x * 9 + f[5]) * .6) * noise;
    v.y += Y * bx * bz * puff + N * bx * bz; v.x += X * by * bz * side; v.z += Z * bx * by * side + N * bx * by;
    if (pinch) { const c = Math.pow(Math.abs(X * Z), 3); v.x *= 1 + pinch * c - pinch * .55 * (X * X) * (1 - Z ** 2); v.z *= 1 + pinch * c - pinch * .55 * (Z * Z) * (1 - X ** 2); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smooth(g);
}
// a filled pillow lying flat: thick in the middle, thin at the seam, corners pulled out
export function pillow(w, d, h, { seed = 1, wrinkle = .006, n = 26 } = {}) {
  const R = rnd(seed), ph = [R(0, 6), R(0, 6), R(0, 6)], parts = [];
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), e = (1 - x * x) * (1 - y * y), t = Math.pow(Math.max(0, e), .42);
      const X = x * (1 - .07 * (1 - y * y) * 1) * w / 2, Z = y * (1 - .07 * (1 - x * x)) * d / 2;
      const a = Math.atan2(y, x), wr = wrinkle * Math.sin(a * 11 + ph[0] + x * 3) * (1 - t) * Math.min(1, e * 6) + wrinkle * .8 * Math.sin(x * 4 + ph[1]) * Math.sin(y * 5 + ph[2]) * t;
      p.setXYZ(i, X, s * (t * h / 2 + wr), s > 0 ? -Z : Z);
    }
    if (s < 0) { for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i)); } parts.push(g);
  }
  return smooth(mergeGeometries(parts.map(g => g.toNonIndexed())));
}
// hanging cloth with folds: hangs from y = 0 down to -h, centred on x
export function curtain(w, h, { folds = 7, depth = .045, seed = 1, gather = .55, flare = 1, tie = null, nx = 0, ny = 24 } = {}) {
  nx = nx || Math.round(folds * 12); const R = rnd(seed), ph = [R(0, 6), R(0, 6), R(0, 6)], g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position, uv = g.attributes.uv, stretch = 1.9;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + .5, t = .5 - p.getY(i) / h, k = u * folds * Math.PI * 2; let amp = depth * (gather + (1 - gather) * Math.min(1, t * 2.2)) * (.75 + .25 * Math.sin(u * 9 + ph[0]));
    const drift = Math.sin(t * 2.3 + ph[1] + u * 4) * .35 * t; let x = (u - .5) * w * (1 + (flare - 1) * t) + Math.cos(k + drift) * depth * .28, z = Math.sin(k + drift) * amp + Math.sin(k * .5 + ph[2]) * amp * .3;
    if (tie) { const q = Math.exp(-(((t - tie.t) / tie.w) ** 2)); x += (tie.x - x) * q * tie.k; z = z * (1 - q * .5) + q * .05; }
    p.setXYZ(i, x, -t * h, z); uv.setXY(i, u * w * stretch, (1 - t) * h);
  }
  g.computeVertexNormals(); return g.toNonIndexed();
}
// one leaf along +z, arching down by bend
export function leaf(L, W, { bend = .6, fold = .18, lift = .5, n = 7, tip = .8 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 4, n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, t = .5 - p.getY(i), w = Math.pow(Math.sin(Math.PI * Math.pow(t * .985 + .012, tip)), .8) * W / 2, a = lift - bend * t * 1.6; let y = 0, z = 0; for (let k = 0; k < 6; k++) { const q = lift - bend * (t * k / 6) * 1.6; z += Math.cos(q) * L * t / 6; y += Math.sin(q) * L * t / 6; } p.setXYZ(i, s * w, y + Math.abs(s) * w * fold * 2 * Math.cos(a), z - Math.abs(s) * w * fold * Math.sin(a)); }
  g.computeVertexNormals(); return g;
}

export class Kit {
  constructor(seed = 1) { this.parts = {}; this.R = rnd(seed); this.lights = []; this.mirrors = []; this.extra = []; }
  add(slot, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    (this.parts[slot] ??= []).push(g); return this;
  }
  // y = underside. o: r (edge radius), grain, rx/ry/rz (about the box centre)
  box(slot, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const m = Math.min(w, h, d), r = Math.min(o.r ?? .003, m / 2 - 1e-4), g = r > .0008 ? new RoundedBoxGeometry(w, h, d, o.seg ?? (r > .012 ? 3 : 1), r) : new THREE.BoxGeometry(w, h, d);
    const gr = o.grain || (w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z');
    return this.add(slot, boxUV(g, gr, this.R(0, 2), this.R(0, 2)), x, y + h / 2, z, o.rx, o.ry, o.rz);
  }
  soft(slot, w, h, d, x = 0, y = 0, z = 0, o = {}) { return this.add(slot, boxUV(softBox(w, h, d, { seed: this.R(1, 99) | 0, ...o }), o.grain || 'x', this.R(0, 1), this.R(0, 1)), x, y + h / 2, z, o.rx, o.ry, o.rz); }
  pillow(slot, w, d, h, x, y, z, o = {}) { return this.add(slot, boxUV(pillow(w, d, h, { seed: this.R(1, 99) | 0, ...o }), 'x', this.R(0, 1), this.R(0, 1)), x, y, z, o.rx, o.ry, o.rz); }
  // cylinder; y = underside
  cyl(slot, r1, h, x = 0, y = 0, z = 0, o = {}) {
    const g = new THREE.CylinderGeometry(o.r2 ?? r1, r1, h, o.seg ?? 20, 1, !!o.open), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r1, uv.getY(i) * h);
    return this.add(slot, g, x, y + h / 2, z, o.rx, o.ry, o.rz);
  }
  // turned shape: pts = [[radius, y], ...]
  lathe(slot, pts, x = 0, y = 0, z = 0, o = {}) {
    const c = o.sharp ? pts.map(p => new THREE.Vector2(...p)) : new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(pts.length * 5), g = new THREE.LatheGeometry(c, o.seg ?? 28), uv = g.attributes.uv, p = g.attributes.position, m = Math.max(...pts.map(q => q[0])); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * m, p.getY(i));
    if (o.ribs) { for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + o.ribDepth * Math.cos(a * o.ribs); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }
    return this.add(slot, g, x, y, z, o.rx, o.ry, o.rz);
  }
  tube(slot, pts, r, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.tension ?? .5), L = c.getLength(), g = new THREE.TubeGeometry(c, o.n ?? Math.max(8, pts.length * 6), r, o.seg ?? 8, !!o.closed), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * Math.PI * 2 * r); return this.add(slot, g); }
  ball(slot, r, x, y, z, o = {}) { const g = new THREE.SphereGeometry(r, o.seg ?? 20, o.seg2 ?? 14); g.scale(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1); return this.add(slot, g, x, y, z, o.rx, o.ry, o.rz); }
  torus(slot, R, r, x, y, z, o = {}) { return this.add(slot, new THREE.TorusGeometry(R, r, o.seg ?? 8, o.seg2 ?? 32, o.arc ?? Math.PI * 2), x, y, z, o.rx, o.ry, o.rz); }
  extrude(slot, shape, depth, x = 0, y = 0, z = 0, o = {}) { const b = o.bevel ?? .003, g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: o.curve ?? 20 }); g.translate(0, 0, b); return this.add(slot, boxUV(g, o.grain || 'x', this.R(0, 1), this.R(0, 1)), x, y, z, o.rx, o.ry, o.rz); }
  light(x, y, z, o = {}) { this.lights.push({ x, y, z, power: 1, ...o }); return this; }
  mirror(w, h, x, y, z, round = 0) { this.mirrors.push({ w, h, x, y, z, round }); return this; } // round = corner radius, half the width gives a circle or an oval
  build() {
    const G = new THREE.Group();
    for (const [slot, list] of Object.entries(this.parts)) { const g = mergeGeometries(list, false); if (!g) throw Error('merge failed in slot ' + slot); g.computeBoundingSphere(); g.computeBoundingBox(); const m = new THREE.Mesh(g); m.name = slot; m.userData.slot = slot; G.add(m); }
    return G;
  }
}
