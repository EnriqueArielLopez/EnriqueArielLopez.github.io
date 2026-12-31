// Un teclado mecánico. Suena al escribir y, con el scroll, se separa en sus capas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { fit, motionOff, onMotionChange, warm } from './motion.js';
import { keyDown, keyUp, piece, slide } from './sound.js';
import { buildKeyboard, buildLight } from './piezas.js';

// Cuánto tiene que abrirse el teclado para que suene cada capa
const LOOSE = [0.08, 0.28, 0.5, 0.74];

const clamp = (v) => Math.min(1, Math.max(0, v));
const part = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

export async function startKeyboard({ section, canvas, onType }) {
  const steps = [...section.querySelectorAll('.layer')];
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  // Revisar los shaders frena la página; los errores se siguen viendo en la consola del navegador
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const light = buildLight(scene, true);
  const { floor } = light;
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 200);

  const kit = buildKeyboard(true);
  const { rig, caps, switches, plate, base, keys } = kit;
  scene.add(rig);
  const parts = [caps, switches, plate, base];
  const spread = [3.5, 1.35, -0.9, -2.6];

  let shown = 0;
  let id = 0;
  let near = true;
  let built = false;
  let before = 0;
  let wasOpen = false;
  let gap = null;
  let facing = -1;
  // En el celular el teclado entra entero debajo del texto: acá se guarda dónde termina cada texto
  let free = [0, 0];
  const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [-1, 1].map((y) => [x * 7.95, y, z * 2.95])));

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 760 ? 1.75 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const from = section.getBoundingClientRect().top;
    free = [
      section.querySelector('.typed').getBoundingClientRect().bottom - from,
      Math.max(...steps.map((s) => s.offsetTop + s.offsetHeight)),
    ];
  }
  const goal = () => { const r = section.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  // La primera pantalla es la portada; después, cuatro capas
  const at = (p) => (p < 0.17 ? -1 : Math.min(3, Math.floor((p - 0.17) / 0.195)));

  function draw(p, dt) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const narrow = w <= 1100 && h > w;
    const go = ease(part(p, 0.02, 0.17));
    const open = ease(part(p, 0.1, 0.24)) * (1 - ease(part(p, 0.93, 1)));
    parts.forEach((g, i) => {
      const middle = 0.17 + 0.195 * (i + 0.5);
      const focus = ease(clamp(1.45 - Math.abs(p - middle) / 0.098)) * open;
      g.position.set(focus * (narrow ? 0.5 : 1.15), spread[i] * open, focus * (narrow ? 0.4 : 0.9));
    });
    rig.position.y = open * 2.2;
    rig.rotation.y = mix(narrow ? -0.86 : -0.42, (narrow ? -0.8 : -0.62) + p * 0.42, go);
    floor.material.opacity = 0.34 - open * 0.16;
    const pitch = mix(narrow ? 1.02 : 0.86, 0.42, go);
    const dist = mix(46, 54, go) * Math.max(1, 1.5 / (w / h));
    const place = (d) => { camera.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d); camera.lookAt(0, 0, 0); };
    if (narrow) {
      rig.updateMatrixWorld();
      const points = corners.map(([x, y, z]) => new THREE.Vector3(x, y < 0 ? spread[3] * open - 0.9 : spread[0] * open + 1.05, z).applyMatrix4(rig.matrixWorld));
      const top = mix(free[0], free[1], go) + 18;
      fit(camera, points, w, h, top, Math.max(top + 150, h - 26), place, 80);
    } else {
      place(dist);
      camera.setViewOffset(w, h, -mix(0.225, 0.21, go) * w, -mix(0.225, 0.09, go) * h, w, h);
    }
    keys.forEach((k) => { k.mesh.position.y = 0.72 - k.press * 0.24; });
    renderer.render(scene, camera);
    if (gap !== null && dt && !motionOff()) {
      slide((open - gap) / dt);
      LOOSE.forEach((limit, i) => { if ((gap < limit) !== (open < limit)) piece(i); });
      // Ya abierto, cada capa que pasa al frente se apoya apenas
      const front = at(p);
      if (front !== facing && facing >= 0 && front >= 0 && open > 0.9) piece(front, 0.45);
      facing = front;
    }
    gap = open;
    if (wasOpen && open < 0.03) { keyDown(0, 1.5); wasOpen = false; }
    if (open > 0.5) wasOpen = true;
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
    before = now;
    id = 0;
    if (!near || document.hidden) return;
    const target = goal();
    const step = at(target);
    steps.forEach((s, i) => s.classList.toggle('is-current', i === step));
    section.classList.toggle('is-apart', step >= 0);
    if (motionOff()) shown = step < 0 ? 0 : 0.17 + 0.195 * (step + 0.5);
    else shown += (target - shown) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - shown) < 0.0003) shown = target;
    let busy = !motionOff() && shown !== target;
    keys.forEach((k) => {
      // Un resorte por tecla: baja seca y vuelve con un rebote mínimo
      k.speed += ((k.down ? 1 : 0) - k.press) * 1500 * dt;
      k.speed *= Math.exp(-dt * 48);
      k.press = Math.max(-0.06, Math.min(1, k.press + k.speed * dt));
      if (Math.abs(k.speed) > 0.01 || Math.abs((k.down ? 1 : 0) - k.press) > 0.002) busy = true;
    });
    draw(shown, dt);
    if (busy) id = requestAnimationFrame(tick); else before = 0;
  }
  const ask = () => { if (!id && near && built) id = requestAnimationFrame(tick); };

  const press = (k, quiet) => { if (k.down) return; k.down = 1; if (!quiet) keyDown(k.x / 9, k.w > 2 ? 1.35 : 1); ask(); };
  const release = (k, quiet) => { if (!k.down) return; k.down = 0; if (!quiet) keyUp(k.x / 9); ask(); };
  const byCode = new Map(keys.map((k) => [k.code, k]));
  addEventListener('keydown', (e) => { const k = byCode.get(e.code); if (k && near && !e.repeat) { press(k); onType?.(e.key); } });
  addEventListener('keyup', (e) => { const k = byCode.get(e.code); if (k) release(k); });
  addEventListener('blur', () => keys.forEach((k) => release(k, true)));

  // Con el mouse o el dedo se tocan las teclas de la pantalla
  const ray = new THREE.Raycaster();
  let held;
  const find = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    return ray.intersectObjects(keys.map((k) => k.mesh), false)[0]?.object.userData.key;
  };
  section.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || e.target.closest('a, button')) return;
    const k = find(e);
    if (k === held) return;
    if (held) release(held);
    held = k;
    if (held) press(held);
  });
  const tap = (e) => {
    if (e.target.closest('a, button')) return;
    const k = find(e);
    if (!k) return;
    release(k, true);
    setTimeout(() => { press(k); if (k.text.length === 1) onType?.(k.text); }, 20);
    setTimeout(() => release(k), 130);
  };
  // Con el dedo se escribe al levantarlo: si solo estaba deslizando la página, no se toca ninguna tecla
  section.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') tap(e); });
  section.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') tap(e); });
  section.addEventListener('pointerleave', () => { if (held) release(held); held = null; });

  new IntersectionObserver(([e]) => { near = e.isIntersecting; ask(); }).observe(section);
  new ResizeObserver(() => { resize(); ask(); }).observe(canvas);
  addEventListener('scroll', ask, { passive: true });
  document.addEventListener('visibilitychange', ask);
  onMotionChange(ask);
  resize();
  shown = goal();
  await warm(renderer, scene, camera);
  built = true;
  shown = goal();
  draw(shown, 0);

  // Al entrar, alguien escribe el nombre
  (window.cargaLista || Promise.resolve()).then(() => {
    if (!motionOff() && shown < 0.05)
    [...'ARIEL', 'Enter'].forEach((c, i) => {
      const k = byCode.get(c.length > 1 ? c : `Key${c}`);
      setTimeout(() => press(k), 350 + i * 190);
      setTimeout(() => release(k), 460 + i * 190);
    }); });
  ask();
}
