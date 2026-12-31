// Un teclado mecánico. Suena al escribir y, con el scroll, se separa en sus capas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fit, motionOff, onMotionChange, warm } from './motion.js';
import { keyDown, keyUp, piece, slide } from './sound.js';

// Cuánto tiene que abrirse el teclado para que suene cada capa
const LOOSE = [0.08, 0.28, 0.5, 0.74];

const LIME = '#d4ff1a';
// [código, texto, ancho, tono]
const ROWS = [
  [['Escape', 'esc', 1, 'lime'], ...'1234567890'.split('').map((n) => [`Digit${n}`, n, 1]), ['Minus', "'", 1], ['Equal', '¿', 1], ['Backspace', 'borrar', 2, 'dark']],
  [['Tab', 'tab', 1.5, 'dark'], ...'QWERTYUIOP'.split('').map((c) => [`Key${c}`, c, 1]), ['BracketLeft', '´', 1], ['BracketRight', '+', 1], ['Backslash', '}', 1.5, 'dark']],
  [['CapsLock', 'mayús', 1.75, 'dark'], ...'ASDFGHJKL'.split('').map((c) => [`Key${c}`, c, 1]), ['Semicolon', 'Ñ', 1], ['Quote', '{', 1], ['Enter', 'enter', 2.25, 'lime']],
  [['ShiftLeft', 'shift', 2.25, 'dark'], ...'ZXCVBNM'.split('').map((c) => [`Key${c}`, c, 1]), ['Comma', ',', 1], ['Period', '.', 1], ['Slash', '-', 1], ['ShiftRight', 'shift', 2.75, 'dark']],
  [['ControlLeft', 'ctrl', 1.25, 'dark'], ['MetaLeft', 'win', 1.25, 'dark'], ['AltLeft', 'alt', 1.25, 'dark'], ['Space', '', 6.25], ['AltRight', 'alt', 1.25, 'dark'], ['Fn', 'fn', 1.25, 'dark'], ['ContextMenu', 'menú', 1.25, 'dark'], ['ControlRight', 'ctrl', 1.25, 'dark']],
];
const clamp = (v) => Math.min(1, Math.max(0, v));
const part = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

function capGeometry(w) {
  const h = 0.66;
  const wide = w - 0.07;
  let g = new RoundedBoxGeometry(wide, h, 0.93, 6, 0.1);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 0.0005);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / h + 0.5;
    const x = pos.getX(i) * (1 - (0.27 / wide) * t);
    const z = pos.getZ(i) * (1 - (0.24 / 0.93) * t) - 0.035 * t;
    const dip = t > 0.7 ? 0.05 * (1 - Math.min(1, (x / (wide * 0.42)) ** 2)) : 0;
    pos.setXYZ(i, x, pos.getY(i) - dip, z);
  }
  g.computeVertexNormals();
  return g;
}

function legends(keys) {
  const cell = 128;
  const c = document.createElement('canvas');
  c.width = c.height = cell * 8;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  keys.forEach((k, i) => {
    g.fillStyle = k.tone === 'dark' ? '#f1f1ee' : '#191b21';
    g.font = `500 ${k.text.length > 1 ? (k.text.length > 4 ? 30 : 35) : 62}px Poppins`;
    g.fillText(k.text, ((i % 8) + 0.5) * cell, (Math.floor(i / 8) + 0.54) * cell);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
}

function board() {
  // Pistas de cobre sobre la placa
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#14231d'; g.fillRect(0, 0, 1536, 512);
  g.lineWidth = 3; g.lineJoin = 'round';
  for (let i = 0; i < 90; i++) {
    let x = Math.round(Math.random() * 60) * 26; let y = Math.round(Math.random() * 20) * 26;
    g.strokeStyle = i % 5 ? '#2c4a3c' : '#6e7f3a'; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { const d = (1 + Math.round(Math.random() * 4)) * 26; if (k % 2) y += Math.random() > 0.5 ? d : -d; else x += d; g.lineTo(x, y); }
    g.stroke(); g.fillStyle = '#b9a45a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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
  const light = new THREE.DirectionalLight('#fff', 2.7);
  light.position.set(-9, 20, 7);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 6;
  light.shadow.blurSamples = 14;
  light.shadow.bias = -0.002;
  light.shadow.normalBias = 0.03;
  Object.assign(light.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  scene.add(light);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: '#15161a', opacity: 0.34 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.95;
  floor.receiveShadow = true;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(22, 1, 1, 200);

  const rig = new THREE.Group();
  scene.add(rig);
  const layer = () => { const g = new THREE.Group(); rig.add(g); return g; };
  const [caps, switches, plate, base] = [layer(), layer(), layer(), layer()];
  const solid = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  const tones = {
    light: new THREE.MeshPhysicalMaterial({ color: '#eceae4', roughness: 0.62, sheen: 0.2 }),
    dark: new THREE.MeshPhysicalMaterial({ color: '#30333c', roughness: 0.58 }),
    lime: new THREE.MeshPhysicalMaterial({ color: LIME, roughness: 0.55 }),
  };
  const keys = ROWS.flatMap((row, r) => {
    let x = -7.5;
    return row.map(([code, text, w, tone = 'light']) => { const k = { code, text, w, tone, x: x + w / 2, z: r - 2, down: 0, press: 0, speed: 0 }; x += w; return k; });
  });
  const shapes = {};
  const print = legends(keys);
  keys.forEach((k, i) => {
    k.mesh = solid((shapes[k.w] ||= capGeometry(k.w)), tones[k.tone], k.x, 0.72, k.z, caps);
    k.mesh.userData.key = k;
    if (!k.text) return;
    const face = new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2);
    const uv = face.attributes.uv;
    for (let n = 0; n < 4; n++) uv.setXY(n, ((i % 8) + uv.getX(n)) / 8, 1 - (Math.floor(i / 8) + 1 - uv.getY(n)) / 8);
    const mark = new THREE.Mesh(face, print);
    mark.position.set(0, 0.322, -0.035);
    k.mesh.add(mark);
  });

  // Los interruptores, uno por tecla
  const house = new THREE.InstancedMesh(new RoundedBoxGeometry(0.62, 0.36, 0.62, 2, 0.06), new THREE.MeshPhysicalMaterial({ color: '#eef0f2', roughness: 0.25, clearcoat: 0.5 }), keys.length);
  const foot = new THREE.InstancedMesh(new RoundedBoxGeometry(0.56, 0.26, 0.56, 2, 0.04), tones.dark, keys.length);
  const stemA = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.22, 0.09), tones.lime, keys.length);
  const stemB = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.22, 0.26), tones.lime, keys.length);
  const m = new THREE.Matrix4();
  keys.forEach((k, i) => {
    house.setMatrixAt(i, m.makeTranslation(k.x, 0.24, k.z));
    foot.setMatrixAt(i, m.makeTranslation(k.x, -0.02, k.z));
    stemA.setMatrixAt(i, m.makeTranslation(k.x, 0.48, k.z));
    stemB.setMatrixAt(i, m.makeTranslation(k.x, 0.48, k.z));
  });
  [house, foot, stemA, stemB].forEach((o) => { o.castShadow = o.receiveShadow = true; switches.add(o); });

  solid(new RoundedBoxGeometry(15, 0.1, 5, 2, 0.04), new THREE.MeshStandardMaterial({ map: board(), roughness: 0.42, metalness: 0.25 }), 0, -0.12, 0, plate);
  const chip = new THREE.MeshStandardMaterial({ color: '#101114', roughness: 0.4 });
  [[-5, 1.5, 0.9], [1.5, -1.5, 1.1], [5.5, 0.5, 0.7], [-1.8, 0.5, 0.5]].forEach(([x, z, s]) => solid(new RoundedBoxGeometry(s, 0.12, s, 1, 0.02), chip, x, -0.02, z, plate));

  const metal = new THREE.MeshPhysicalMaterial({ color: '#dcdee2', metalness: 0.9, roughness: 0.36, envMapIntensity: 1.5 });
  solid(new RoundedBoxGeometry(15.9, 0.34, 5.9, 4, 0.14), metal, 0, -0.72, 0, base);
  solid(new RoundedBoxGeometry(15.9, 1.5, 0.36, 4, 0.12), metal, 0, -0.14, -2.77, base);
  solid(new RoundedBoxGeometry(15.9, 1.5, 0.36, 4, 0.12), metal, 0, -0.14, 2.77, base);
  solid(new RoundedBoxGeometry(0.36, 1.5, 5.9, 4, 0.12), metal, -7.77, -0.14, 0, base);
  solid(new RoundedBoxGeometry(0.36, 1.5, 5.9, 4, 0.12), metal, 7.77, -0.14, 0, base);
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
  (window.cargaLista || Promise.resolve()).then(() => { if (!motionOff() && shown < 0.05)
    [...'ARIEL', 'Enter'].forEach((c, i) => {
      const k = byCode.get(c.length > 1 ? c : `Key${c}`);
      setTimeout(() => press(k), 350 + i * 190);
      setTimeout(() => release(k), 460 + i * 190);
    }); });
  ask();
}
