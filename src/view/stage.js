// Renderer, the two cameras, daylight and contact shadows. Draws only when something changed.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOMS, H, OPENING } from '../apartment.js';
import { U, MAXL, MAXW, setup } from '../materials.js';

const roomIds = Object.keys(ROOMS), lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep, ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const CENTER = new THREE.Vector3(4.55, .6, 2.75);

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.lite = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('lite');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('shots') });
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.5 : 2));
    this.scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r), env = new RoomEnvironment(); this.scene.environment = pm.fromScene(env, .04).texture; env.dispose?.();
    this.dirty = 2; this.time = 15; this.compass = 0; this.before = []; this.after = []; setup(() => this.touch(), Math.min(8, r.capabilities.getMaxAnisotropy()));
    this.sun = new THREE.DirectionalLight('#fff', 3); const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.setScalar(this.lite ? 2048 : 4096); s.bias = -.0004; s.normalBias = .018; s.radius = this.lite ? 2 : 3; Object.assign(s.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -6.5, near: 1, far: 50 }); this.scene.add(this.sun, this.sun.target); this.sun.target.position.copy(CENTER);
    this.#sky(); this.#cams(); this.#ao(); addEventListener('resize', () => this.resize()); this.resize(); r.setAnimationLoop(t => this.#tick(t));
  }
  touch(shadows) { this.dirty = Math.max(this.dirty, 2); if (shadows) this.renderer.shadowMap.needsUpdate = true; }
  #sky() {
    this.skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, k: { value: 1 }, town: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.skyU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 top, low, town; uniform float k;
      void main(){ vec3 n = normalize(d); float a = atan(n.x, n.z); vec3 c = mix(low, top, pow(max(n.y,0.), .55)); float e = n.y + .02, t = .045 + .018*sin(a*7.)+ .012*sin(a*17.+1.) + .006*sin(a*41.); c = mix(town, c, smoothstep(t-.035, t+.035, e)); gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), m); this.sky.userData.noAO = true; this.sky.visible = false; this.scene.add(this.sky);
  }
  // t = hour of the day
  daylight(t, compass = this.compass) {
    this.time = t; this.compass = compass; const a = (t - 12) / 24 * 2 * Math.PI, elev = Math.sin((t - 5.5) / 14.5 * Math.PI) * .78 * (t > 4 && t < 21.5 ? 1 : 0) - (t <= 4 || t >= 21.5 ? .3 : 0), az = a + compass * Math.PI / 180; // az 0 = south = +z
    const day = ss(elev, -.08, .3), warm = 1 - ss(elev, .05, .5), dusk = ss(elev, -.16, .06) * (1 - ss(elev, .06, .4)), e = Math.max(elev, .06); this.day = day;
    this.sun.position.copy(CENTER).add(new THREE.Vector3(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(22)); this.sun.color.set('#fff4e2').lerp(new THREE.Color('#ff9a52'), warm * .8); this.sun.intensity = 4.2 * ss(elev, .0, .16);
    const sky = new THREE.Color('#dbe8f7').lerp(new THREE.Color('#ffd0a8'), dusk * .65).lerp(new THREE.Color('#2a3a63'), 1 - ss(elev, -.12, .12)); this.skyCol = sky;
    const wc = sky.clone().multiplyScalar(.05 + 6.6 * day); for (let i = 0; i < MAXW; i++) U.winC.value[i].set(wc.r, wc.g, wc.b);
    const ac = new THREE.Color('#fbf6ee').lerp(new THREE.Color('#8f9ec4'), 1 - day).multiplyScalar(.16 + .64 * day); roomIds.forEach((r, i) => { const k = { hall: 1.15, bathroom: 1.1, kitchen: 1, living: 1, bedroom: .92 }[r]; U.amb.value[i].set(ac.r * k, ac.g * k, ac.b * k); });
    this.scene.environmentIntensity = .1 + .3 * day; const u = this.skyU; u.top.value.set('#6fa3dc').multiplyScalar(.02 + 1.1 * day); u.low.value.copy(sky).multiplyScalar(.06 + 1.5 * day); u.town.value.set('#66755f').lerp(new THREE.Color('#aab4bd'), .45).multiplyScalar(.03 + .75 * day);
    this.#backdrop(); this.touch(true);
  }
  #backdrop() { const c = new THREE.Color('#e9e2d6').lerp(new THREE.Color('#23263a'), 1 - Math.max(.0, this.day)); this.scene.background = this.mode === 'walk' ? null : c; document.documentElement.style.setProperty('--stage', '#' + c.getHexString()); }
  windows(list) { for (let i = 0; i < MAXW; i++) { const q = list[i], P = U.winP.value[i], N = U.winN.value[i]; if (!q) { P.w = -1; continue; } const m = (q.a + q.b) / 2, y = (q.y0 + q.y1) / 2, at = q.w.at + q.inner * q.w.t / 2; q.w.axis === 'x' ? P.set(m, y, at, roomIds.indexOf(q.room)) : P.set(at, y, m, roomIds.indexOf(q.room)); const k = q.blind === 'down' ? .78 : q.blind === 'half' ? .9 : 1; N.set(q.w.axis === 'x' ? 0 : q.inner, 0, q.w.axis === 'x' ? q.inner : 0, (q.b - q.a) * (q.y1 - q.y0) * k); } }
  lamps(list) { for (let i = 0; i < MAXL; i++) { const q = list[i], P = U.lampP.value[i]; if (!q) { P.w = -1; continue; } P.set(q.x, q.y, q.z, roomIds.indexOf(q.room)); const c = new THREE.Color(q.color).multiplyScalar(q.power); U.lampC.value[i].set(c.r, c.g, c.b); } }

  // ---- cameras
  #cams() {
    this.acc = 0; this.mode = 'doll'; this.inset = { top: 0, right: 0, bottom: 0 }; this.framed = null; this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 90); this.persp = new THREE.PerspectiveCamera(66, 1, .05, 90); this.persp.rotation.order = 'YXZ'; this.camera = this.ortho;
    this.half = 4.6; this.ortho.position.copy(CENTER).add(new THREE.Vector3(1, .82, 1).normalize().multiplyScalar(30)); const c = this.orbit = new OrbitControls(this.ortho, this.canvas); c.target.copy(CENTER); c.enableDamping = true; c.dampingFactor = .12; c.minPolarAngle = .02; c.maxPolarAngle = 1.35; c.minZoom = .22; c.maxZoom = 7; c.zoomToCursor = true; c.addEventListener('start', () => { this.framed = null; }); c.addEventListener('change', () => { this.touch(); this.onOrbit?.(); }); c.update();
    this.walk = { x: 5.1, z: 1.5, yaw: .6, pitch: -.08, eye: 1.65, vx: 0, vz: 0, stick: { x: 0, y: 0 }, keys: new Set() };
  }
  get facing() { const o = this.ortho.position.clone().sub(this.orbit.target); o.y = 0; return o.lengthSq() < 1e-4 ? new THREE.Vector3(0, 0, 1) : o.normalize(); }
  setMode(m) { this.mode = m; this.camera = m === 'walk' ? this.persp : this.ortho; this.orbit.enabled = m !== 'walk'; this.sky.visible = m === 'walk'; this.walk.keys.clear(); this.fly = null; this.#backdrop(); this.resize(); this.touch(); this.onMode?.(m); }
  turn(q) { const off = this.ortho.position.clone().sub(this.orbit.target), s = new THREE.Spherical().setFromVector3(off), step = Math.PI / 4; const to = (Math.round(s.theta / step) + q) * step; this.flyTo({ theta: to }); }
  view(name) { const v = { iso: { theta: Math.PI / 4, phi: 1.02 }, top: { theta: 0, phi: .02 } }[name]; if (v) this.flyTo(v); }
  frame(room) { const R = room && ROOMS[room], t = R ? new THREE.Vector3((R.x0 + R.x1) / 2, .5, (R.z0 + R.z1) / 2) : CENTER.clone(), s = R ? Math.max(Math.hypot(R.x1 - R.x0, R.z1 - R.z0) * .5 + .55, 1.9) : 4.9, i = this.inset, W = this.w - i.right, H = this.h - i.top - i.bottom; this.framed = [room]; this.flyTo({ target: t, zoom: Math.min(H / this.h * this.half / s, W / this.h * this.half / (s * 1.35)) }); }
  // the part of the picture covered by panels; the view is centred in what is left
  cover(o) { const i = this.inset; if (Object.keys(o).every(k => Math.abs(i[k] - o[k]) < 2)) return; Object.assign(i, o); this.#offset(); if (this.framed && this.mode === 'doll') this.frame(this.framed[0]); }
  #offset() { const i = this.inset; this.ortho.setViewOffset(this.w, this.h, i.right / 2, (i.bottom - i.top) / 2, this.w, this.h); this.touch(); }
  flyTo(o) { const off = this.ortho.position.clone().sub(this.orbit.target), s = new THREE.Spherical().setFromVector3(off); const th = o.theta ?? s.theta; let d = th - s.theta; if (o.theta !== undefined) d = Math.atan2(Math.sin(d), Math.cos(d)); this.fly = { t: 0, s0: s, th1: s.theta + d, ph1: o.phi ?? s.phi, a: this.orbit.target.clone(), b: o.target || this.orbit.target.clone(), z0: this.ortho.zoom, z1: o.zoom ?? this.ortho.zoom }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.fly.t = 1; this.touch(); }
  #fly(dt) { const f = this.fly; if (!f) return; f.t = Math.min(1, f.t + dt / .55); const k = ease(f.t); this.orbit.target.lerpVectors(f.a, f.b, k); this.ortho.position.setFromSpherical(new THREE.Spherical(30, lerp(f.s0.phi, f.ph1, k), lerp(f.s0.theta, f.th1, k))).add(this.orbit.target); this.ortho.zoom = lerp(f.z0, f.z1, k); this.ortho.updateProjectionMatrix(); this.onOrbit?.(); this.touch(); if (f.t >= 1) this.fly = null; }
  #walk(dt) {
    const w = this.walk, k = w.keys, on = (...a) => a.some(x => k.has(x)); let f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - w.stick.y, s = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0) + w.stick.x; const tr = (on('ArrowLeft', 'KeyQ') ? 1 : 0) - (on('ArrowRight', 'KeyE') ? 1 : 0); if (tr) { w.yaw += tr * dt * 1.9; this.touch(); }
    const L = Math.hypot(f, s); if (L > 1) { f /= L; s /= L; } const sp = on('ShiftLeft', 'ShiftRight') ? 2.6 : 1.5, sx = Math.sin(w.yaw), cz = Math.cos(w.yaw), tx = (-sx * f + cz * s) * sp, tz = (-cz * f - sx * s) * sp, q = 1 - Math.exp(-dt * 11); w.vx = lerp(w.vx, tx, q); w.vz = lerp(w.vz, tz, q); if (Math.hypot(w.vx, w.vz) < .004) w.vx = w.vz = 0;
    if (w.vx || w.vz) { const n = this.collide ? this.collide(w.x, w.z, w.vx * dt, w.vz * dt) : { x: w.x + w.vx * dt, z: w.z + w.vz * dt }; w.x = n.x; w.z = n.z; this.touch(); }
    this.persp.position.set(w.x, w.eye, w.z); this.persp.rotation.set(w.pitch, w.yaw, 0);
  }
  look(dx, dy) { const w = this.walk; w.yaw += dx * .0042; w.pitch = THREE.MathUtils.clamp(w.pitch + dy * .0042, -1.35, 1.25); this.touch(); }
  resize() {
    const p = this.canvas.parentElement, w = p.clientWidth || innerWidth, h = p.clientHeight || innerHeight; this.w = w; this.h = h; this.aspect = w / h; this.renderer.setSize(w, h, false); this.persp.aspect = w / h; this.persp.fov = w < h ? 80 : 66; this.persp.updateProjectionMatrix();
    const s = this.half; Object.assign(this.ortho, { left: -s * w / h, right: s * w / h, top: s, bottom: -s }); this.#offset(); const b = this.renderer.getDrawingBufferSize(new THREE.Vector2()); U.aoRes.value.copy(b); this.aoT?.forEach(t => t.setSize(b.x, b.y)); if (this.nT) this.nT.setSize(b.x, b.y); this.touch();
  }

  // ---- contact shadows: normals + depth -> occlusion -> blur; only dims indirect light
  #ao() {
    if (this.lite) { U.aoOn.value = 0; return; } const o = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.nT = new THREE.WebGLRenderTarget(4, 4, o); this.nT.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); this.aoT = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter })); this.nMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', com = `varying vec2 v; uniform sampler2D tN, tD, tA; uniform mat4 P, Pi; uniform vec2 res, dir; uniform float isO; vec3 pos(vec2 q){ float d = texture2D(tD, q).r; vec4 p = Pi * vec4(vec3(q, d) * 2. - 1., 1.); return p.xyz / p.w; } vec3 nor(vec2 q){ return normalize(texture2D(tN, q).xyz * 2. - 1.); }`;
    this.aoU = { tN: { value: this.nT.texture }, tD: { value: this.nT.depthTexture }, tA: { value: null }, P: { value: new THREE.Matrix4() }, Pi: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, dir: { value: new THREE.Vector2() }, isO: { value: 0 } };
    const q = (fs) => new THREE.ShaderMaterial({ uniforms: this.aoU, vertexShader: vs, fragmentShader: com + fs, depthTest: false, depthWrite: false });
    this.aoM = q(`void main(){ if (texture2D(tD, v).r >= .99999) { gl_FragColor = vec4(1.); return; } vec3 p = pos(v), n = nor(v); float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, occ = 0., wS = 0.;
      for (int s = 0; s < 2; s++) { float R = s == 0 ? .5 : .11; vec2 r = vec2(P[0][0], P[1][1]) * .5 * R / (isO > .5 ? 1. : max(.3, -p.z)); r = min(r, vec2(.22)); float o = 0.;
        for (int i = 0; i < 14; i++) { float k = (float(i) + .5) / 14., a = a0 + float(i) * 2.39996; vec2 q = v + vec2(cos(a), sin(a)) * r * sqrt(k); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue; vec3 d = pos(q) - p; float l2 = dot(d, d), c = dot(d, n) / sqrt(l2 + 1e-6); o += max(0., c - .08) * (1. - smoothstep(R * R * .35, R * R * 1.6, l2)); }
        occ += o / 14. * (s == 0 ? 1.1 : .85); } gl_FragColor = vec4(vec3(pow(clamp(1. - occ * 1.3, 0., 1.), 1.12)), 1.); }`);
    this.aoB = q(`void main(){ float dc = texture2D(tD, v).r; if (dc >= .99999) { gl_FragColor = vec4(1.); return; } vec3 p = pos(v), n = nor(v); float s = 0., w = 0.; for (int i = -4; i <= 4; i++) { vec2 q = v + dir * float(i) * 1.5 / res; vec3 d = pos(q) - p; float k = exp(-float(i * i) * .07) * exp(-abs(dot(d, n)) * 60.) * pow(max(0., dot(n, nor(q))), 12.); s += texture2D(tA, q).r * k; w += k; } gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.); }`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera(); U.aoOn.value = 1;
  }
  #drawAO() {
    const r = this.renderer, c = this.camera, hid = []; this.scene.traverseVisible(o => { if (o.isMesh && (o.userData.noAO || o.material?.userData?.see || o.material?.transparent)) hid.push(o); }); hid.forEach(o => o.visible = false);
    const bg = this.scene.background, sh = r.shadowMap.needsUpdate, tm = r.toneMapping; this.scene.background = null; r.shadowMap.needsUpdate = false; r.toneMapping = THREE.NoToneMapping; this.scene.overrideMaterial = this.nMat; r.setRenderTarget(this.nT); r.clear(); r.render(this.scene, c); this.scene.overrideMaterial = null; hid.forEach(o => o.visible = true); this.scene.background = bg;
    const u = this.aoU; u.P.value.copy(c.projectionMatrix); u.Pi.value.copy(c.projectionMatrixInverse); u.isO.value = c.isOrthographicCamera ? 1 : 0; r.getDrawingBufferSize(u.res.value); const pass = (m, t) => { this.quad.material = m; r.setRenderTarget(t); r.render(this.qs, this.qc); }; pass(this.aoM, this.aoT[0]); u.tA.value = this.aoT[0].texture; u.dir.value.set(1, 0); pass(this.aoB, this.aoT[1]); u.tA.value = this.aoT[1].texture; u.dir.value.set(0, 1); pass(this.aoB, this.aoT[0]);
    u.tA.value = null; U.aoMap.value = this.aoT[0].texture; r.setRenderTarget(null); r.toneMapping = tm; r.shadowMap.needsUpdate = sh;
  }
  #tick(t) {
    const dt = Math.min(.05, (t - (this.last || t)) / 1000); this.last = t; if (this.mode === 'walk') this.#walk(dt); else { this.#fly(dt); if (!this.fly) this.orbit.update(); } for (const f of this.before) f(dt, t / 1000); if (this.hold) return; if (!this.dirty) { this.#still(); return; } this.acc = 0; this.dirty--; this.frames = (this.frames || 0) + 1; this.draw();
  }
  async warm() { this.hold = true; const hid = []; this.scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } }); try { await this.renderer.compileAsync(this.scene, this.camera); } finally { for (const o of hid) o.visible = false; this.hold = false; this.touch(true); } } // prepares all materials side by side before the first picture
  aoOff() { const v = U.aoOn.value; U.aoOn.value = 0; return () => { U.aoOn.value = v; }; }
  // Standing still: average slightly shifted frames, which smooths thin edges, blinds and fine cloth. Any change starts over.
  soft() { if (!this.dirty && this.acc > 0) this.more = true; }
  #still() {
    const N = this.lite ? 8 : 20, r = this.renderer, b = r.getDrawingBufferSize(new THREE.Vector2()); if (this.acc >= N && !this.more) return; this.more = false; const n = Math.min(this.acc, N - 1);
    if (!this.accT) { const f = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.accT = [0, 1].map(() => new THREE.WebGLRenderTarget(b.x, b.y, f)); this.accU = { a: { value: null }, b: { value: null }, k: { value: 1 } }; this.accM = new THREE.ShaderMaterial({ uniforms: this.accU, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = vec4(mix(texture2D(a, v).rgb, texture2D(b, v).rgb, k), 1.); }' }); this.accQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.accM); this.accQ.frustumCulled = false; this.accS = new THREE.Scene(); this.accS.add(this.accQ); this.accC = new THREE.Camera(); }
    if (this.accT[0].width !== b.x || this.accT[0].height !== b.y) this.accT.forEach(t => t.setSize(b.x, b.y)); if (!this.shot || this.shot.image.width !== b.x || this.shot.image.height !== b.y) { this.shot?.dispose(); this.shot = new THREE.FramebufferTexture(b.x, b.y); }
    const c = this.camera, i = this.inset, h = (q, p) => { let f = 1, x = 0; for (; q > 0; q = Math.floor(q / p)) { f /= p; x += f * (q % p); } return x - .5; }, s = this.jit = (this.jit || 0) % 64 + 1, jx = h(s, 2) * 1.15 * this.w / b.x, jy = h(s, 3) * 1.15 * this.h / b.y, o = c === this.ortho ? [i.right / 2, (i.bottom - i.top) / 2] : [0, 0];
    c.setViewOffset(this.w, this.h, o[0] + jx, o[1] + jy, this.w, this.h); this.draw(); r.copyFramebufferToTexture(this.shot); if (c === this.ortho) c.setViewOffset(this.w, this.h, ...o, this.w, this.h); else c.clearViewOffset();
    const u = this.accU, [A, B] = this.accT; u.a.value = A.texture; u.b.value = this.shot; u.k.value = this.acc >= N ? .12 : 1 / (n + 1); r.setRenderTarget(B); r.render(this.accS, this.accC); u.a.value = B.texture; u.k.value = 0; r.setRenderTarget(null); r.render(this.accS, this.accC); u.a.value = u.b.value = null; this.accT.reverse(); this.acc++;
  }
  draw() { this.camera.updateMatrixWorld(); if (this.aoT) this.#drawAO(); this.renderer.render(this.scene, this.camera); }
}
