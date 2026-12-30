// Turns the furniture list into meshes, and keeps them in step with the state.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CAT, params, dims, slotSpec } from '../catalog/index.js';
import { Kit, boxUV } from '../geo.js';
import { material, glow, U } from '../materials.js';
import { H, WALLS, roomAt } from '../apartment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const glassShape = ({ w, h, round: r }) => { if (!r) return new THREE.PlaneGeometry(w, h); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]].forEach(([x, y, q]) => s.absarc(x, y, r, q * Math.PI / 2, (q + 1) * Math.PI / 2)); s.closePath(); return new THREE.ShapeGeometry(s, 32); };
export const WARM = { warm: '#ffd3a3', neutral: '#ffecd2', cool: '#e4edff' };
const FIXED = { steel: { m: 'steel', c: '#b9bcc0' }, sole: { m: 'plastic', c: '#d8d2c6' }, black: { m: 'gloss', c: '#0c0c0e', g: .92 }, screen: { m: 'gloss', c: '#0d0f12', g: .9 }, screen2: { m: 'gloss', c: '#0e1014', g: .88 } };
const rad = r => r * Math.PI / 180, geoCache = new Map(), glbs = new Map();
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 9973 + 1; };

export async function loadModels(files) {
  const L = new GLTFLoader(); await Promise.all(files.map(async f => { let g; for (let i = 0; !g; i++) try { g = await L.loadAsync('assets/models/' + f + '.glb'); } catch (e) { if (i === 4) throw e; await new Promise(q => setTimeout(q, 200 * 2 ** i)); } const out = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const part = /^(head|tail)/.exec(o.name) || /^(head|tail)/.exec(o.parent?.name || ''), key = (part ? part[1] : 'main'), slot = (o.material.name || 'body').replace(/\.\d+$/, ''), q = o.geometry.clone(); q.applyMatrix4(o.matrixWorld); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); ((out[key] ??= {})[slot] ??= []).push(boxUV(q)); });
    for (const p of Object.values(out)) for (const s of Object.keys(p)) p[s] = mergeGeometries(p[s]); let hp = null; g.scene.traverse(o => { if (!hp && /^head/.test(o.name)) hp = o; }); glbs.set(f, { parts: out, head: hp ? hp.getWorldPosition(new THREE.Vector3()) : null }); }));
}
function build(it) { // geometry per slot, shared by equal pieces
  const e = CAT[it.t], p = params(it), key = it.t + JSON.stringify(p); if (geoCache.has(key)) return geoCache.get(key); let r;
  if (e.glb) { const g = glbs.get(e.glb); if (!g) return null; r = { parts: g.parts, head: g.head, lights: [], mirrors: [], sx: e.baseW ? p.w / e.baseW : 1 }; }
  else { const k = new Kit(hash(it.t)); e.build(k, p); const parts = {}; for (const m of k.build().children) parts[m.name] = m.geometry; r = { parts: { main: parts }, lights: k.lights, mirrors: k.mirrors, sx: 1 }; }
  geoCache.set(key, r); if (geoCache.size > 260) geoCache.delete(geoCache.keys().next().value); return r;
}
export const isOn = it => it.on ?? !CAT[it.t].off;

export class Items {
  constructor(stage, shell) { this.stage = stage; this.shell = shell; this.root = new THREE.Group(); stage.scene.add(this.root); this.map = new Map(); this.meshes = []; this.focus = null; this.cats = true; this.showCeiling = false; }
  sync(state) {
    const seen = new Set(); let geo = false; for (const it of state.items) { if (!CAT[it.t]) continue; seen.add(it.id); const old = this.map.get(it.id); if (old && old.it === it) continue; const sig = it.t + JSON.stringify(params(it)); let rec = old; if (!old || old.sig !== sig) { if (old) this.#drop(old); rec = this.#make(it, sig); if (!rec) continue; this.map.set(it.id, rec); geo = true; } rec.it = it; this.#place(rec, it); this.#dress(rec, it); }
    for (const [id, r] of this.map) if (!seen.has(id)) { this.#drop(r); this.map.delete(id); geo = true; }
    this.cats = state.cats !== false; if (geo) { this.meshes = []; for (const r of this.map.values()) r.g.traverse(o => { if (o.isMesh && !o.userData.noPick) this.meshes.push(o); }); } this.visibility(); this.lights(); this.stage.touch(true);
  }
  #drop(r) { this.root.remove(r.g); r.g.traverse(o => { if (o.isReflector) o.dispose(); }); }
  #make(it, sig) {
    const b = build(it); if (!b) return null; const g = new THREE.Group(), rec = { g, sig, b, slots: {}, lights: b.lights, anim: null }; g.userData.id = it.id; const inner = new THREE.Group(); g.add(inner); inner.scale.x = b.sx;
    for (const [part, slots] of Object.entries(b.parts)) { let P = inner; if (part === 'head') { P = new THREE.Group(); P.position.copy(b.head); inner.add(P); rec.head = P; } for (const [slot, geo] of Object.entries(slots)) { const m = new THREE.Mesh(geo); if (part === 'head') m.position.copy(b.head).negate(); m.name = slot; m.userData.id = it.id; m.receiveShadow = true; (rec.slots[slot] ??= []).push(m); P.add(m); } }
    for (const q of b.mirrors) { const geo = glassShape(q), flat = new THREE.Mesh(geo, material({ m: 'mirror' })); flat.position.set(q.x, q.y, q.z); flat.userData.id = it.id; g.add(flat); rec.flat = flat;
      if (!this.stage.lite) { const s = Math.min(1, devicePixelRatio), r = new Reflector(geo, { color: new THREE.Color().setRGB(.49, .5, .495), textureWidth: 1024 * s, textureHeight: Math.round(1024 * s * q.h / q.w), clipBias: .001, multisample: 4 }); r.position.set(q.x, q.y, q.z + .001); r.userData = { noAO: true, noPick: true }; const f = r.onBeforeRender; r.onBeforeRender = (...a) => { const on = U.aoOn.value; U.aoOn.value = 0; f.apply(r, a); U.aoOn.value = on; }; g.add(r); rec.refl = r; } }
    const e = CAT[it.t]; if (e.mount === 'floor' && !e.flat && !e.isCat && !this.stage.bare) { const { w, d } = dims(it), k = .16, m = new THREE.Mesh(new THREE.PlaneGeometry(w + k * 2, d + k * 2), soft(w + k * 2, d + k * 2, k)); m.rotation.x = -Math.PI / 2; m.position.y = .0165; m.renderOrder = -1; /* above thin rugs (13 mm at most), below thick ones (22 mm or more) */ m.userData = { noAO: true, noPick: true }; m.raycast = () => { }; g.add(m); }
    if (e.isCat) rec.anim = { t: hash(it.id) % 7, inner }; this.root.add(g); return rec;
  }
  #place(rec, it) { const e = CAT[it.t], y = e.mount === 'ceiling' ? H : (it.y || 0) + (e.flat ? .001 : 0); rec.g.position.set(it.x, y, it.z); rec.g.rotation.y = rad(it.r); rec.wall = e.mount === 'wall' ? this.#wallOf(it) : e.mount === 'surface' && it.y > .3 ? this.#sillOf(it) : null; rec.room = roomAt(it.x + Math.sin(rad(it.r)) * .1 * (e.mount === 'wall'), it.z + Math.cos(rad(it.r)) * .1 * (e.mount === 'wall')); }
  #sillOf(it) { for (const q of this.shell.windows) { const ax = q.w.axis === 'x', l = ax ? it.x : it.z, a = ax ? it.z : it.x, f = q.w.at + q.inner * q.w.t / 2; if (l > q.a - .1 && l < q.b + .1 && Math.abs(a - f) < .17) return q.w.id; } return null; }
  #wallOf(it) { const fx = Math.round(Math.sin(rad(it.r))), fz = Math.round(Math.cos(rad(it.r))); let best = null, bd = .3; for (const w of WALLS) { const ax = w.axis === 'x', side = (ax ? fz : fx) > 0 ? 'pos' : 'neg'; if ((ax ? fz : fx) === 0 || !w[side]) continue; const face = w.at + (side === 'pos' ? 1 : -1) * w.t / 2, d = Math.abs((ax ? it.z : it.x) - face), l = ax ? it.x : it.z; if (l < w.from - .05 || l > w.to + .05) continue; if (d < bd) { bd = d; best = w.id; } } return best; }
  #dress(rec, it) {
    const e = CAT[it.t], lit = !!e.lamp && isOn(it), wc = WARM[it.k] || e.warm || WARM.warm; for (const [slot, list] of Object.entries(rec.slots)) { let m; const fx = e.fixedSlots[slot];
      if (fx === 'bulb' || slot === 'bulb') m = glow('#fff6e6', lit, wc, 3.2 * (e.glowK || 1), e.lamp === 'bulb' && it.t !== 'flushLight' ? { op: .45 } : {}); else if (fx) m = material(FIXED[fx]); else { const sp = slotSpec(it, slot) || { m: 'satin' }; m = material(sp, { double: e.double?.includes(slot) || slot === e.lamp, glow: lit && slot === e.lamp ? { c: wc, k: .9 * (e.glowK || 1) } : null }); }
      for (const q of list) { q.material = m; const see = m.userData.see; q.castShadow = !see && !(e.lamp && (slot === e.lamp || slot === 'bulb')); q.renderOrder = see ? 2 : 0; } }
    rec.g.userData.hidden = !!it.hide;
  }
  visibility() { const walk = this.stage.mode === 'walk'; for (const r of this.map.values()) { const e = CAT[r.it.t]; let v = !r.it.hide && (!e.isCat || this.cats); if (v && !walk) { if (this.focus && r.room !== this.focus) v = false; if (r.wall && this.shell.walls[r.wall].isLow) v = false; if (e.mount === 'ceiling' && !this.showCeiling) v = false; } r.g.visible = v; if (r.refl) { r.refl.visible = walk; r.flat.visible = !walk; } } }
  lights() { const L = [], v = new THREE.Vector3(); for (const r of this.map.values()) { if (r.it.hide || !CAT[r.it.t].lamp || !isOn(r.it) || !r.room) continue; for (const q of r.lights) { v.set(q.x, q.y, q.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad(r.it.r)).add(r.g.position); L.push({ x: v.x, y: v.y, z: v.z, room: r.room, color: WARM[r.it.k] || CAT[r.it.t].warm || WARM.warm, power: q.power * .9 * (r.it.b ?? 1) }); } } this.stage.lamps(L.slice(0, 16)); }
  // quiet life: cats breathe and look around now and then
  tick(t) { if (!this.cats) return false; let any = false; for (const r of this.map.values()) { if (!r.anim || !r.g.visible) continue; any = true; const q = t + r.anim.t * 3; r.anim.inner.scale.y = 1 + .012 * Math.sin(q * 1.7); if (r.head) { const k = q % 17, a = k < 6 ? 0 : k < 11 ? Math.min(1, k - 6) : Math.max(0, 12 - k); const s = a * a * (3 - 2 * a); r.head.rotation.y = r.it.t === 'catCurl' ? 0 : s * .55 * (r.anim.t % 2 ? 1 : -1); } } return any; }
  // live preview while dragging, without touching the state
  preview(it) { const r = this.map.get(it.id); if (!r) return; this.#place(r, it); this.visibility(); this.stage.touch(); }
  box(id) { const r = this.map.get(id); if (!r) return null; const b = new THREE.Box3(); r.g.traverse(o => { if (o.isMesh) b.expandByObject(o); }); return b; }
}
// the soft shade a piece of furniture leaves on the floor, so thin legs do not look pasted on
const shades = new Map();
function soft(w, d, k) {
  const key = w.toFixed(2) + d.toFixed(2); if (shades.has(key)) return shades.get(key); const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), ss = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = Math.min(i + .5, S - i - .5) / S * w, b = Math.min(j + .5, S - j - .5) / S * d; im.data[(j * S + i) * 4 + 3] = 255 * .34 * ss(a / (k * 2)) * ss(b / (k * 2)); } x.putImageData(im, 0, 0);
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.userData.see = true; shades.set(key, m); return m;
}
export { dims };
