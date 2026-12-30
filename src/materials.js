// Every surface = { m: material id, c: colour, g: gloss 0-1, s: pattern scale, c2: grout }. The maps are neutral grey, so the colour does the work.
import * as THREE from 'three';
import { ROOMS, OPENING } from './apartment.js';

// size = how many metres one texture repeat covers
const M = (group, name, tex, size, c, g, o = {}) => ({ group, name, tex, size, c, g, ...o });
export const MATS = {
  oak: M('Wood', 'Oak', 'oak', 1.83, '#cf9f68', .42), birch: M('Wood', 'Birch', 'birch', 1, '#e8cfa4', .4), pine: M('Wood', 'Pine', 'pine', 1.05, '#e3b273', .4), walnut: M('Wood', 'Walnut', 'walnut', 1.8, '#83573c', .45),
  ash: M('Wood', 'Ash', 'ash', 1, '#d9c4a5', .38), black: M('Wood', 'Black-stained', 'blackwood', 1, '#2b2826', .42), whitewood: M('Wood', 'White-painted wood', 'ash', 1, '#f3f1ec', .5, { n: .6 }),
  paint: M('Paint & lacquer', 'Matt paint', 'plaster', 2, '#f1efea', .12, { n: .05 }), satin: M('Paint & lacquer', 'Satin lacquer', null, 1, '#f4f3f0', .55), gloss: M('Paint & lacquer', 'High gloss', null, 1, '#f6f6f5', .9), plastic: M('Paint & lacquer', 'Plastic', null, 1, '#e9e9e7', .5),
  linen: M('Fabric', 'Linen', 'linen', .34, '#d9cfbd', .08), cotton: M('Fabric', 'Cotton', 'fleece', .3, '#efeae0', .06, { n: .6 }), melange: M('Fabric', 'Mélange weave', 'melange', .42, '#6d7076', .05), wool: M('Fabric', 'Wool', 'wool', .34, '#7a7670', .05, { sheen: .25 }), boucle: M('Fabric', 'Bouclé', 'boucle', .34, '#eae3d6', .04, { sheen: .3, n: 1.3 }),
  velvet: M('Fabric', 'Velvet', 'velvet', .3, '#5c6b63', .16, { sheen: 1 }), knit: M('Fabric', 'Chunky knit', 'knit', .3, '#e6dfd1', .03, { n: 1.1 }), corduroy: M('Fabric', 'Corduroy', 'corduroy', .3, '#8a6b4f', .06, { sheen: .4 }), waffle: M('Fabric', 'Waffle', 'waffle', .3, '#d8cdb9', .05), terry: M('Fabric', 'Terry', 'terry', .36, '#c3b19c', .03, { n: 1.3 }),
  floral: M('Fabric', 'Floral print', 'floral', .8, '#f0e9e0', .06), jacquard: M('Fabric', 'Jacquard', 'jacquard', .4, '#b9b1ab', .14), lace: M('Fabric', 'Lace', 'lace', .5, '#fbf8f2', .06, { alpha: 1 }), sheer: M('Fabric', 'Sheer', 'linen', .3, '#ffffff', .06, { opacity: .62 }),
  leather: M('Leather', 'Leather', 'leather', .4, '#7b4a2e', .42), 
  flatweave: M('Rugs & fibre', 'Flat-woven', 'flatweave', .5, '#e3dccd', .02, { n: 1.2 }), shag: M('Rugs & fibre', 'Deep pile', 'shag', .55, '#77797d', .02, { n: 1.5, sheen: .3 }), jute: M('Rugs & fibre', 'Jute', 'jute', .3, '#b99a6c', .04), sisal: M('Rugs & fibre', 'Sisal rope', 'sisal', .4, '#d9bd90', .04), wicker: M('Rugs & fibre', 'Wicker', 'wicker', .34, '#e9dfcb', .1),
  steel: M('Metal', 'Brushed steel', 'ash', .6, '#c4c6c8', .62, { metal: 1, n: .12 }), chrome: M('Metal', 'Chrome', null, 1, '#dfe2e4', .93, { metal: 1 }), brass: M('Metal', 'Brass', null, 1, '#c9a25a', .7, { metal: 1 }), copper: M('Metal', 'Copper', null, 1, '#c07a56', .7, { metal: 1 }), blackmetal: M('Metal', 'Powder-coated', 'plaster', .4, '#1f1f21', .34, { n: .5 }),
  marble: M('Stone', 'Marble', 'marble', 1.5, '#f2f0ec', .78), granite: M('Stone', 'Granite', 'granite', 1.8, '#6e6a67', .6), terrazzo: M('Stone', 'Terrazzo', 'terrazzo', 2, '#d9cfc4', .55), limestone: M('Stone', 'Limestone slabs', 'limestone', 1.2, '#c9bda8', .5), concrete: M('Stone', 'Concrete', 'vinyl', 1.4, '#9b9a97', .3), stoneplain: M('Stone', 'Composite stone', 'plaster', 1, '#dcd8d1', .6, { n: .3 }), ceramic: M('Stone', 'Ceramic', null, 1, '#f4f2ee', .8),
  parquet: M('Floor', 'Strip parquet', 'parquet', 2.1, '#a98258', .5), plank: M('Floor', 'Wide planks', 'plank', 1.7, '#c5a27a', .42), herringbone: M('Floor', 'Herringbone', 'herringbone', 2.4, '#b78a5c', .45), vinyl: M('Floor', 'Vinyl', 'vinyl', 2, '#4a4441', .52, { n: .2 }),
  tileMetro: M('Tiles', 'Metro 20 × 10', null, 1, '#f3f2ee', .82, { tile: [.2, .1, 0] }), tileBond: M('Tiles', 'Metro, half bond', null, 1, '#f3f2ee', .82, { tile: [.2, .1, .5] }), tileTall: M('Tiles', 'Upright 20 × 25', null, 1, '#f2f2f0', .82, { tile: [.2, .25, 0] }), tileSmall: M('Tiles', 'Small 10 × 10', null, 1, '#2a2a2c', .55, { tile: [.1, .1, 0] }), tileBig: M('Tiles', 'Large 60 × 30', null, 1, '#cfcac1', .5, { tile: [.6, .3, .5] }), tileStack: M('Tiles', 'Slim upright 5 × 20', null, 1, '#dfe4dc', .85, { tile: [.05, .2, 0] }),
  glass: M('Glass', 'Clear glass', null, 1, '#dfeae8', .95, { opacity: .22 }), smoked: M('Glass', 'Smoked glass', null, 1, '#6b6660', .95, { opacity: .5 }), mirror: M('Glass', 'Mirror', null, 1, '#eef1f2', .99, { metal: 1 }),
};
export const GROUPS = [...new Set(Object.values(MATS).map(m => m.group))];
export const isMat = m => Object.hasOwn(MATS, m);
export const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || '');

// ---- own lighting: lamps and windows stay inside their room (no light through walls), plus contact shadow on indirect light
export const MAXL = 16, MAXW = 6, rooms = Object.keys(ROOMS), E = .07;
export const U = {
  lampP: { value: Array.from({ length: MAXL }, () => new THREE.Vector4(0, 0, 0, -1)) }, lampC: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
  winP: { value: Array.from({ length: MAXW }, () => new THREE.Vector4(0, 0, 0, -1)) }, winN: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) }, winC: { value: Array.from({ length: MAXW }, () => new THREE.Vector3()) },
  roomB: { value: rooms.map(k => new THREE.Vector4(ROOMS[k].x0 - E, ROOMS[k].z0 - E, ROOMS[k].x1 + E, ROOMS[k].z1 + E)) }, amb: { value: rooms.map(() => new THREE.Vector3(.3, .3, .3)) },
  link: { value: new THREE.Vector4(rooms.indexOf(OPENING.a), rooms.indexOf(OPENING.b), OPENING.x0, OPENING.x1) }, linkZ: { value: OPENING.z }, aoMap: { value: null }, aoOn: { value: 0 }, aoRes: { value: new THREE.Vector2(1, 1) },
};
const PARS = `
uniform vec4 lampP[${MAXL}]; uniform vec3 lampC[${MAXL}]; uniform vec4 winP[${MAXW}]; uniform vec4 winN[${MAXW}]; uniform vec3 winC[${MAXW}];
uniform vec4 roomB[${rooms.length}]; uniform vec3 amb[${rooms.length}]; uniform vec4 link; uniform float linkZ; uniform sampler2D aoMap; uniform float aoOn; uniform vec2 aoRes;
float inRoom(int r, vec3 p){ vec4 b = roomB[r]; return step(b.x,p.x)*step(b.y,p.z)*step(p.x,b.z)*step(p.z,b.w); }
float seen(vec3 l, float r, vec3 p){ int i = int(r + .5); float v = inRoom(i, p); int o = r == link.x ? int(link.y) : r == link.y ? int(link.x) : -1;
  if (o >= 0 && v < .5 && inRoom(o, p) > .5) { float t = (linkZ - l.z) / (p.z - l.z), x = l.x + t * (p.x - l.x); v = smoothstep(link.z - .12, link.z + .12, x) * (1. - smoothstep(link.w - .12, link.w + .12, x)); } return v; }
`;
const LIGHT = `
vec3 wPos = cameraPosition + (-vViewPosition) * mat3(viewMatrix); vec3 wNor = inverseTransformDirection(geometryNormal, viewMatrix);
float aoV = 1.; if (aoOn > .5) aoV = textureLod(aoMap, gl_FragCoord.xy / aoRes, 0.).r;
// lamps use a short highlight formula: the full one, sixteen times over, took the graphics card six seconds to prepare
vec3 wView = inverseTransformDirection(geometryViewDir, viewMatrix); float lr = max(.05, material.roughness), la = lr * lr * lr * lr;
for (int i = 0; i < ${MAXL}; i++) { if (lampP[i].w < -.5) continue; vec3 L = lampP[i].xyz - wPos; float d2 = dot(L, L), s = seen(lampP[i].xyz, lampP[i].w, wPos);
  vec3 l = L / sqrt(d2 + 1e-4), H = normalize(l + wView); float nl = saturate(dot(wNor, l)), nh = saturate(dot(wNor, H)), lh = max(.1, saturate(dot(l, H))), q = nh * nh * (la - 1.) + 1.;
  vec3 e = lampC[i] * (s * nl * mix(1., aoV, .55) * pow2(saturate(1. - d2 / 64.)) / (d2 + .12)); reflectedLight.directDiffuse += e * material.diffuseContribution * RECIPROCAL_PI; reflectedLight.directSpecular += e * material.specularColorBlended * min(40., la / (3.1416 * q * q) * .25 / (lh * lh));
  irradiance += lampC[i] * s * .11 / (1. + d2 * .25); }
for (int i = 0; i < ${MAXW}; i++) { if (winP[i].w < -.5) continue; vec3 L = winP[i].xyz - wPos; float s = seen(winP[i].xyz + winN[i].xyz * -.05, winP[i].w, wPos); if (s <= 0.) continue; float d2 = dot(L, L); vec3 D = L / sqrt(d2 + 1e-4);
  float cw = max(0., dot(-D, winN[i].xyz)) * .85 + .15, cs = saturate((dot(D, wNor) + .25) / 1.25); irradiance += winC[i] * s * winN[i].w * cw * cs / (d2 * 1.6 + winN[i].w * 1.2 + .25); }
{ vec3 a = vec3(.0); float hit = 0.; for (int i = 0; i < ${rooms.length}; i++) { float k = inRoom(i, wPos); a += amb[i] * k; hit += k; } if (hit < .5) a = (amb[3] + amb[4]) * .5; else a /= hit; irradiance += a * (.82 + .18 * wNor.y); }
`;
const AO = `
reflectedLight.indirectDiffuse *= aoV; reflectedLight.indirectSpecular *= mix(1., aoV, .8) * mix(.68, 1., metalnessFactor) * (wPos.y < .06 ? .38 : 1.); // floors mirror the room, not the bright studio lamps
`;
export function patch(mat) {
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n' + PARS).replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + LIGHT).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AO); };
  mat.customProgramCacheKey = () => 'apt4'; return mat;
}

// ---- textures
const base = new Map(), clones = new Map(); let onChange = () => { }, aniso = 8;
export const setup = (cb, a) => { onChange = cb; aniso = a; };
export const loading = { left: 0 };
async function bitmap(url) { // fetched and decoded by hand: plain <img> loads were sometimes cancelled by the browser while the page was busy
  for (let i = 0; ; i++) try { const r = await fetch(url); if (!r.ok) throw Error(r.status); return await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }); } catch (e) { if (i === 4) throw e; await new Promise(q => setTimeout(q, 150 * 2 ** i)); }
}
function raw(file, srgb) {
  if (base.has(file)) return base.get(file); loading.left++; const t = new THREE.Texture(); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; base.set(file, t);
  bitmap('assets/tex/' + file + '.webp').then(b => { t.image = b; clones.forEach((c, k) => { if (k.startsWith(file + '|')) c.needsUpdate = true; }); }, e => { base.delete(file); console.error('texture missing: ' + file + ' ' + e.message); }).finally(() => { loading.left--; onChange(); }); return t;
}
function tex(file, size, srgb) { const k = file + '|' + size.toFixed(3); if (clones.has(k)) return clones.get(k); const t = raw(file, srgb).clone(); t.repeat.setScalar(1 / size); t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!raw(file).image?.width) t.version = 0; clones.set(k, t); return t; }
// tiles are drawn on the fly, with their own grout colour
const tileCache = new Map();
function tileMaps([w, h, bond], c, c2) {
  const key = [w, h, bond, c, c2].join(); if (tileCache.has(key)) return tileCache.get(key);
  const nx = Math.max(2, Math.round(.8 / w)), ny = Math.max(2, 2 * Math.round(.4 / h)), W = 1024, Hh = Math.round(1024 * (ny * h) / (nx * w)), S = W / (nx * w), g = Math.max(2.4, .0026 * S), mk = () => { const q = document.createElement('canvas'); q.width = W; q.height = Hh; return q; };
  const cc = mk(), nc = mk(), rc = mk(), a = cc.getContext('2d'), n = nc.getContext('2d'), r = rc.getContext('2d'), col = new THREE.Color(c), hsl = {}; col.getHSL(hsl);
  a.fillStyle = c2; a.fillRect(0, 0, W, Hh); n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, W, Hh); r.fillStyle = '#e8e8e8'; r.fillRect(0, 0, W, Hh); let seed = 5; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let j = 0; j < ny; j++) for (let i = -1; i <= nx; i++) { const x = (i + (j % 2) * bond) * w * S, y = j * h * S, tw = w * S, th = h * S, k = new THREE.Color().setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + (((i + nx) % nx * 7 + j * 13) % 5 - 2) * .006, 0, 1));
    a.fillStyle = '#' + k.getHexString(); a.fillRect(x + g / 2, y + g / 2, tw - g, th - g); const b = Math.max(2, g * .9), tl = Math.round((R() - .5) * 3), t2 = Math.round((R() - .5) * 3);
    n.fillStyle = `rgb(${128 + tl},${128 + t2},255)`; n.fillRect(x + g / 2, y + g / 2, tw - g, th - g); n.fillStyle = 'rgb(75,128,235)'; n.fillRect(x + g / 2, y + g / 2, b, th - g); n.fillStyle = 'rgb(181,128,235)'; n.fillRect(x + tw - g / 2 - b, y + g / 2, b, th - g); n.fillStyle = 'rgb(128,181,235)'; n.fillRect(x + g / 2, y + g / 2, tw - g, b); n.fillStyle = 'rgb(128,75,235)'; n.fillRect(x + g / 2, y + th - g / 2 - b, tw - g, b); r.fillStyle = '#5a5a5a'; r.fillRect(x + g / 2, y + g / 2, tw - g, th - g); }
  const mkT = (q, srgb) => { const t = new THREE.CanvasTexture(q); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.repeat.set(1 / (nx * w), 1 / (ny * h)); return t; };
  const out = { map: mkT(cc, 1), normalMap: mkT(nc), roughnessMap: mkT(rc), nx: nx * w, ny: ny * h }; tileCache.set(key, out); if (tileCache.size > 40) { const [k, v] = tileCache.entries().next().value; tileCache.delete(k); v.map.dispose(); v.normalMap.dispose(); v.roughnessMap.dispose(); } return out;
}

const FLOOR = new THREE.Color().setRGB(.0175, .0165, .0155); // nothing at home is blacker than about 2 %: keeps edges and grain in black things
const lift = c => { const q = new THREE.Color(c), l = q.r * .21 + q.g * .72 + q.b * .07, k = Math.max(0, 1 - l / .035); return q.add(FLOOR.clone().multiplyScalar(k)); }; // every other colour stays exactly as chosen
export const full = s => { const d = MATS[s.m] || MATS.paint; return { m: isMat(s.m) ? s.m : 'paint', c: hexOk(s.c) ? s.c.toLowerCase() : d.c, g: Number.isFinite(s.g) ? s.g : d.g, s: Number.isFinite(s.s) ? THREE.MathUtils.clamp(s.s, .25, 4) : 1, c2: hexOk(s.c2) ? s.c2 : '#b9b7b2' }; };
const cache = new Map();
export function material(spec, o = {}) {
  const s = full(spec), d = MATS[s.m], key = [s.m, s.c, s.g.toFixed(2), s.s.toFixed(2), d.tile ? s.c2 : '', o.double ? 'd' : '', o.glow ? o.glow.c + o.glow.k : ''].join('|'); if (cache.has(key)) return cache.get(key);
  const phys = d.sheen || s.m === 'gloss', P = { color: lift(s.c), roughness: THREE.MathUtils.clamp((1 - s.g) / (d.tex || d.tile ? .75 : 1), .04, 1), metalness: d.metal ? .95 : 0, side: o.double || d.alpha || d.opacity ? THREE.DoubleSide : THREE.FrontSide };
  const mat = phys ? new THREE.MeshPhysicalMaterial(P) : new THREE.MeshStandardMaterial(P); mat.envMapIntensity = d.metal ? 1.6 : 1;
  if (d.tile) { const t = tileMaps(d.tile, s.c, s.c2); mat.color.set('#ffffff'); for (const k of ['map', 'normalMap', 'roughnessMap']) { mat[k] = t[k]; if (s.s !== 1) { mat[k] = t[k].clone(); mat[k].repeat.multiplyScalar(1 / s.s); } } mat.normalScale.setScalar(.55); mat.roughness = 1.6 * (1 - s.g) + .12; }
  else if (d.tex) { const z = d.size * s.s; if (!d.metal) { mat.map = tex(d.tex + '_c', z, true); mat.color.multiplyScalar(1 / .62); } if (!d.alpha) { mat.normalMap = tex(d.tex + '_n', z); mat.normalScale.setScalar((d.n ?? .8)); mat.roughnessMap = tex(d.tex + '_r', z); } else { mat.alphaMap = tex(d.tex + '_a', z); } }
  if (d.alpha) { mat.transparent = true; mat.depthWrite = false; mat.opacity = 1; } if (d.opacity) { mat.transparent = true; mat.opacity = d.opacity; mat.depthWrite = false; }
  if (d.sheen) { mat.sheen = d.sheen; mat.sheenRoughness = .5; mat.sheenColor = new THREE.Color(s.c).lerp(new THREE.Color('#ffffff'), .35).multiplyScalar(.6); } if (s.m === 'gloss') { mat.clearcoat = .6; mat.clearcoatRoughness = .08; }
  if (o.glow) { mat.emissive = new THREE.Color(s.c).multiply(new THREE.Color(o.glow.c)); mat.emissiveIntensity = o.glow.k; mat.emissiveMap = mat.map; if (d.opacity || d.alpha) mat.opacity = Math.min(1, (d.opacity || 1) + .1); }
  mat.userData.see = !!(d.alpha || d.opacity); patch(mat); cache.set(key, mat); if (cache.size > 900) cache.delete(cache.keys().next().value); return mat;
}
// lamp shades and bulbs light up with their lamp; screens glow on their own
export function glow(color, on, warm, k = 1, o = {}) {
  const key = ['glow', color, on, warm, k, o.op || ''].join('|'); if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide, emissive: warm, emissiveIntensity: on ? k : 0 }); if (o.op) { m.transparent = true; m.opacity = on ? Math.min(1, o.op + .35) : o.op; m.depthWrite = false; m.roughness = .1; m.userData.see = true; } patch(m); cache.set(key, m); return m;
}
