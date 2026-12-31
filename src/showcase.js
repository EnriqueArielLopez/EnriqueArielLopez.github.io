// Una notebook que gira: en cada vuelta cambia el proyecto de la pantalla y el color de toda la página.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fit, motionOff, onMotionChange, warm } from './motion.js';
import { keyDown, wind } from './sound.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

function laptop(screen) {
  const note = new THREE.Group();
  const box = (w, h, d, r, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);
  const add = (geo, mat, x, y, z, to = note) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const alu = new THREE.MeshPhysicalMaterial({ color: '#eef0f3', metalness: 0.72, roughness: 0.38, envMapIntensity: 1.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#131416', roughness: 0.5 });
  const cap = new THREE.MeshStandardMaterial({ color: '#1f2124', roughness: 0.62 });
  const W = 6.2;
  const D = 4.25;
  add(box(W, 0.17, D, 0.08), alu, 0, 0.115, 0);
  add(box(W - 0.62, 0.012, 1.86, 0.006, 2), dark, 0, 0.2, -0.72);
  const keys = [];
  let z = -1.55;
  for (const [n, h] of [[14, 0.62], [14, 1], [14, 1], [13, 1], [12, 1]]) {
    const span = W - 0.72;
    const w = (span - (n - 1) * 0.045) / n;
    for (let i = 0; i < n; i++) keys.push([-span / 2 + w / 2 + i * (w + 0.045), z + 0.155 * h, w, 0.31 * h]);
    z += 0.31 * h + 0.045;
  }
  const row = [0.36, 0.36, 0.36, 0.46, 1.95, 0.46, 0.36, 0.36, 0.36];
  let x = -(row.reduce((a, b) => a + b) + 8 * 0.045) / 2;
  for (const w of row) { keys.push([x + w / 2, z + 0.13, w, 0.26]); x += w + 0.045; }
  const all = new THREE.InstancedMesh(box(1, 1, 1, 0.05, 1), cap, keys.length);
  const m = new THREE.Matrix4();
  keys.forEach(([kx, kz, w, d], i) => all.setMatrixAt(i, m.makeScale(w, 0.035, d).setPosition(kx, 0.215, kz)));
  note.add(all);
  add(box(2.1, 0.006, 1.22, 0.003, 2), new THREE.MeshStandardMaterial({ color: '#c4c6ca', metalness: 0.7, roughness: 0.3 }), 0, 0.2, 1.2).castShadow = false;
  const lid = new THREE.Group();
  lid.position.set(0, 0.2, -D / 2 + 0.06);
  lid.rotation.x = -0.24;
  note.add(lid);
  const H = 4.08;
  add(box(W, H, 0.085, 0.04), alu, 0, H / 2, 0, lid);
  add(box(W - 0.05, H - 0.05, 0.02, 0.01, 3), dark, 0, H / 2, 0.04, lid);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.24, (W - 0.24) * 0.625), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }));
  pane.position.set(0, H / 2 + 0.05, 0.0525);
  lid.add(pane);
  add(new THREE.CylinderGeometry(0.06, 0.06, W * 0.72, 24).rotateZ(Math.PI / 2), dark, 0, 0.17, -D / 2 + 0.07);
  return { note, pane };
}

export async function startShowcase(section) {
  const canvas = section.querySelector('canvas');
  const panels = [...section.querySelectorAll('.project')];
  const names = [...section.querySelectorAll('.names button')];
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  // El alto de la sección se fija antes de cargar nada, para que la página no salte
  section.style.setProperty('--n', panels.length);
  section.classList.toggle('is-live', !motionOff());
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();
  const light = new THREE.DirectionalLight('#fff', 2.2);
  light.position.set(-5, 12, 6);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.radius = 14;
  light.shadow.blurSamples = 24;
  light.shadow.bias = -0.0008;
  light.shadow.normalBias = 0.02;
  Object.assign(light.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  scene.add(light);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#0b0a0c', opacity: 0.4 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 80);

  const loader = new THREE.TextureLoader();
  // La notebook aparece enseguida con la pantalla apagada; cada imagen se prende cuando llega
  const off = new THREE.DataTexture(new Uint8Array([19, 20, 22, 255]), 1, 1);
  off.colorSpace = THREE.SRGBColorSpace;
  off.needsUpdate = true;
  const screens = panels.map(() => off);
  const load = async (p, i) => {
    const t = await loader.loadAsync(p.querySelector('img').getAttribute('src'));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    renderer.initTexture(t);
    screens[i] = t;
    ask();
  };
  const { note, pane } = laptop(screens[0]);
  scene.add(note);

  let id = 0;
  let near = false;
  let shown = -1;
  let before = 0;
  let current = -1;
  let lean = 0;
  let leaning = 0;
  let landed = 0;
  let spin = null;
  let rest = -0.2;
  const list = section.querySelector('.names');

  // Se mide la sección y no la ventana: en el celular la ventana cambia de alto cuando se esconde la barra
  const step = () => section.offsetHeight * 135 / ((panels.length - 0.65) * 135 + 100);
  const goal = () => Math.max(0, Math.min(panels.length - 1 + 0.35, -section.getBoundingClientRect().top / step()));
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 760 ? 1.75 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const narrow = w <= 1100 && h > w;
    // Un celular acostado: la notebook va a la izquierda y el texto a la derecha
    const short = h < 520 && w > h;
    const dist = short ? 27 : Math.max(24, 36 / camera.aspect);
    const place = (d) => { camera.position.set(0, d * 0.3, d); camera.lookAt(0, 1.75, 0); };
    rest = narrow ? -0.13 : -0.2;
    if (narrow && panels[0].offsetHeight) {
      note.rotation.y = rest;
      note.position.y = 0;
      note.updateMatrixWorld(true);
      const points = [[-3.1, 0, 2.1], [3.1, 0, 2.1], [-3.1, 0, -2.1], [3.1, 0, -2.1], [-3.1, 4.2, -3.05], [3.1, 4.2, -3.05]].map((p) => new THREE.Vector3(...p).applyMatrix4(note.matrixWorld));
      const title = panels[0].querySelector('h3');
      fit(camera, points, w, h, title.offsetTop + title.offsetHeight + 8, list.offsetTop - 14, place, 40);
      return;
    }
    place(dist);
    camera.setViewOffset(w, h, short ? w * 0.13 : 0, short ? -h * 0.1 : -h * 0.125, w, h);
    camera.updateProjectionMatrix();
  }
  function draw(u, dt) {
    const k = Math.min(panels.length - 1, Math.floor(u));
    const f = k === panels.length - 1 ? 0 : ease(clamp((u - k - 0.35) / 0.65));
    const reach = Math.hypot(innerWidth, innerHeight) * 0.62;
    panels.forEach((p, i) => { p.style.clipPath = i <= k ? 'none' : i === k + 1 && f ? `circle(${f * reach}px at 50% 58%)` : 'circle(0px at 50% 58%)';
      // El texto sale antes de que lo corte el círculo y el nuevo entra cuando ya hay lugar
      p.style.setProperty('--text', i === k ? clamp(1 - f * 5) : i === k + 1 ? clamp((f - 0.72) / 0.28) : 0); });
    const now = f > 0.5 ? k + 1 : k;
    pane.material.map = screens[now];
    note.rotation.y = rest + lean + f * Math.PI * 2;
    note.position.y = Math.sin(f * Math.PI) * 0.7;
    const angle = (k + f) * Math.PI * 2;
    if (spin !== null && dt) wind((angle - spin) / dt, angle);
    spin = angle;
    if (now !== current) {
      current = now;
      names.forEach((b, i) => b.setAttribute('aria-current', String(i === now)));
      // Acostado, la lista no entra entera: se corre hasta el proyecto que se ve
      list.scrollTo({ left: names[now].offsetLeft - list.clientWidth / 3, behavior: 'smooth' });
      section.dataset.tone = panels[now].dataset.tone || '';
      // Safari pinta sus barras con este color
      canvas.parentElement.style.background = getComputedStyle(panels[now]).backgroundColor;
    }
    if (f === 0 && landed !== k) { landed = k; keyDown(0, 1.5); }
    renderer.render(scene, camera);
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
    before = now;
    id = 0;
    if (!near || document.hidden || motionOff()) return;
    const target = goal();
    if (shown < 0) { shown = target; landed = Math.floor(target); spin = null; }
    shown += (target - shown) * (1 - Math.exp(-dt * 8));
    lean += (leaning - lean) * (1 - Math.exp(-dt * 5));
    if (Math.abs(target - shown) < 0.0004) shown = target;
    draw(shown, dt);
    if (shown !== target || Math.abs(leaning - lean) > 0.001) id = requestAnimationFrame(tick); else before = 0;
  }
  const ask = () => { if (!id && near) id = requestAnimationFrame(tick); };
  const go = (i, how) => scrollTo({ top: section.getBoundingClientRect().top + scrollY + i * step() + 2, behavior: how });

  names.forEach((b, i) => b.addEventListener('click', () => go(i, 'smooth')));
  // Con Tab, la página va hasta el proyecto del enlace enfocado
  panels.forEach((p, i) => p.addEventListener('focusin', () => { if (section.classList.contains('is-live') && i !== current) go(i, 'instant'); }));
  section.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { leaning = (e.clientX / innerWidth - 0.5) * 0.34; ask(); } });
  function mode() {
    section.classList.toggle('is-live', !motionOff());
    if (motionOff()) panels.forEach((p) => { p.style.clipPath = ''; }); else { resize(); shown = -1; current = -1; ask(); }
  }
  new IntersectionObserver(([e]) => { near = e.isIntersecting; ask(); }).observe(section);
  new ResizeObserver(() => { resize(); ask(); }).observe(canvas);
  addEventListener('scroll', ask, { passive: true });
  document.addEventListener('visibilitychange', ask);
  onMotionChange(mode);
  mode();
  await warm(renderer, scene, camera);
  await Promise.all(panels.map((p, i) => load(p, i).catch(() => console.warn('No cargó la imagen de', p.querySelector('h3').textContent))));
}
