// Alv Preview 3D: orbit view of the aircraft with the livery being tested.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';

function seedOf(s) { let h = 2166136261; for (const c of new TextEncoder().encode(s)) h = Math.imul(h ^ c, 16777619) >>> 0; return h || 1 }
async function loadModel(url) {
  const buf = await (await fetch(url, { cache: 'force-cache' })).arrayBuffer();
  const w = new Uint32Array(buf); let x = seedOf(location.hostname + '|alv3');
  for (let i = 0; i < w.length; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; w[i] ^= x }
  const n = w[0], z = new Uint8Array(buf, 4, n);
  const raw = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const dv = new DataView(raw); let o = 0;
  if (String.fromCharCode(...new Uint8Array(raw, 0, 4)) !== 'ALV3') throw Error('model');
  o = 8; const lo = [0, 1, 2].map(i => dv.getFloat32(o + i * 4, true)), sz = [0, 1, 2].map(i => dv.getFloat32(o + 12 + i * 4, true)); o += 24;
  const ng = dv.getUint32(o, true); o += 4; const groups = [];
  for (let g = 0; g < ng; g++) {
    const b = new Uint8Array(raw, o, 8); o += 8; const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8;
    const q = new Uint16Array(raw.slice(o, o + nv * 6)); o += nv * 6;
    const nn = new Int8Array(raw, o, nv * 4); o += nv * 4;
    let uv = null; if (b[0] === 0) { uv = new Uint16Array(raw.slice(o, o + nv * 4)); o += nv * 4 }
    const ao = new Uint8Array(raw, o, nv); o += nv; o = (o + 3) & ~3;
    const idx = new Uint16Array(raw.slice(o, o + ni * 2)); o += ni * 2; o = (o + 3) & ~3;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { pos[i * 3 + c] = lo[c] + q[i * 3 + c] / 65535 * sz[c]; nor[i * 3 + c] = nn[i * 4 + c] / 127; col[i * 3 + c] = Math.pow(ao[i] / 255, 2.2) }
    groups.push({ kind: b[0], slot: b[1], rgb: [b[2], b[3], b[4]], metal: b[5] / 255, rough: b[6] / 255, pos, nor, col, uv, idx });
  }
  return { lo, sz, groups };
}

let ui = null;
export async function open3D(api) {
  if (!ui) ui = build(api);
  ui.show();
  if (!ui.model) {
    ui.say(api.L('load3d'));
    try { ui.model = await loadModel(api.dir + 'model.alv?v=1'); ui.make(); ui.say(api.L('hint3d')) } catch (e) { ui.say(api.L('fail')) }
  } else ui.refresh();
}

function build(api) {
  const box = document.createElement('div'); box.id = 'v3d';
  box.innerHTML = `<style>#v3d{position:fixed;inset:0;z-index:50;background:radial-gradient(120% 90% at 50% 30%,#2a5b9c,#0d1f3d 70%);display:none;touch-action:none}
#v3d canvas{display:block;width:100%;height:100%}#v3d .x{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.15);color:#fff;font:600 16px -apple-system,system-ui,sans-serif}
#v3d .m{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));text-align:center;color:#fff;font:500 15px -apple-system,system-ui,sans-serif;text-shadow:0 1px 3px #0008;pointer-events:none;padding:0 16px}</style>
<button class="x" type="button"></button><div class="m"></div>`;
  document.body.append(box);
  const close = box.querySelector('.x'), msg = box.querySelector('.m');
  close.textContent = api.L('close3d'); close.onclick = () => { box.style.display = 'none'; running = false; document.body.style.overflow = '' };
  box.addEventListener('contextmenu', e => e.preventDefault());
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  // bright studio sky: light above, soft grey floor, a couple of softboxes (no dark corners to reflect at grazing angles)
  const envScene = new THREE.Scene();
  const sg = new THREE.SphereGeometry(50, 48, 24), cl = [];
  for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 50, v = y > 0 ? 0.82 + 0.18 * y : 0.82 + 0.5 * y; cl.push(v, v, v * 1.02) }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  envScene.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, w, h] of [[0, 40, 0, 40, 40], [-35, 15, 20, 10, 30], [35, 12, -20, 10, 30]]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    pl.position.set(x, y, z); pl.lookAt(0, 0, 0); pl.material.color.multiplyScalar(2.2); envScene.add(pl);
  }
  scene.environment = pm.fromScene(envScene, 0.03).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-30, 60, 40); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x334455, 0.5));
  const cam = new THREE.PerspectiveCamera(32, 1, 0.5, 2000);
  const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = false; ctl.rotateSpeed = 0.7;
  const texs = {}, mats = [];
  let running = false, model = null;
  function texFor(k) {
    const c = api.canvas(k); if (!c) return null;
    let t = texs[k]; if (!t) { t = texs[k] = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()) }
    else { t.image = c; t.needsUpdate = true }
    return t;
  }
  function make() {
    const m = ui.model, grp = new THREE.Group();
    for (const g of m.groups) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(g.col, 3)); if (g.uv) geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2, true));
      geo.setIndex(new THREE.BufferAttribute(g.idx, 1));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: g.rough, metalness: g.metal, envMapIntensity: 0.75, side: THREE.DoubleSide });
      if (g.kind === 0) { mat.map = texFor(g.slot); mat.userData.slot = g.slot } else mat.color.setRGB(...g.rgb.map(v => v / 255), THREE.SRGBColorSpace);
      mats.push(mat); grp.add(new THREE.Mesh(geo, mat));
      g.pos = g.nor = g.col = g.uv = g.idx = null;               // keep nothing around but the GPU copy
    }
    scene.add(grp);
    const c = [m.lo[0] + m.sz[0] / 2, m.lo[1] + m.sz[1] / 2, m.lo[2] + m.sz[2] / 2], r = Math.hypot(...m.sz) / 2;
    // soft contact shadow on the ground
    const sc = document.createElement('canvas'); sc.width = sc.height = 256; const x = sc.getContext('2d'), gr = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(m.sz[0] * 1.1, m.sz[2] * 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(c[0], m.lo[1] + 0.02, c[2]); scene.add(sh);
    ctl.target.set(c[0], c[1], c[2]); cam.position.set(c[0] - r * 1.15, c[1] + r * 0.32, c[2] - r * 1.2);
    ctl.minDistance = r * 0.6; ctl.maxDistance = r * 5; ctl.update();
  }
  function refresh() { for (const mt of mats) if (mt.userData.slot !== undefined) { mt.map = texFor(mt.userData.slot); mt.needsUpdate = true } }
  function resize() { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
  function loop() { if (!running) return; ctl.update(); renderer.render(scene, cam); requestAnimationFrame(loop) }
  addEventListener('resize', () => box.style.display === 'block' && resize());
  return {
    model: null, make, refresh, say: t => msg.textContent = t,
    show() { box.style.display = 'block'; document.body.style.overflow = 'hidden'; close.textContent = api.L('close3d'); resize(); if (!running) { running = true; loop() } }
  };
}
