// Fabrica assets/carga.webp (el teclado y la tecla que llega tarde, en todas sus poses) y el fondo, assets/tunel-*.webp.
// No va en la página. Se corre una vez y la pantalla de carga usa la imagen, así aparece sin esperar al 3D.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PX = 360; // píxeles por tecla
const PITCH = 0.75;
const SS = 2;
const INK = '#15171d';

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.3;
const sun = new THREE.DirectionalLight('#fdf6ea', 2.1);
sun.position.set(-7, 7.5, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.radius = 7;
sun.shadow.blurSamples = 25;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.015;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
const rim = new THREE.DirectionalLight('#c9dcff', 2.4);
rim.position.set(6, 3, -5);
scene.add(sun, rim);

// Grano fino, como el plástico PBT
const grain = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); const d = g.createImageData(512, 512);
  for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 60; d.data.set([v, v, v, 255], i); }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); t.anisotropy = 8; return t;
})();
const plastic = (color, more) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.56, bumpMap: grain, bumpScale: 0.55, sheen: 0.15, clearcoat: 0.08, clearcoatRoughness: 0.5, ...more });
const cream = plastic('#dcd9d0');
const lime = plastic('#b6e80a', { roughness: 0.48, clearcoat: 0.25 });
const skin = plastic('#a3d00a', { bumpScale: 0.2, roughness: 0.42, clearcoat: 0.3 });
const metal = new THREE.MeshPhysicalMaterial({ color: '#6d717b', metalness: 0.92, roughness: 0.34, envMapIntensity: 1.4 });
const plate = new THREE.MeshStandardMaterial({ color: '#191b20', roughness: 0.6 });
const white = new THREE.MeshPhysicalMaterial({ color: '#fbfaf5', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
const black = new THREE.MeshPhysicalMaterial({ color: '#0c0d10', roughness: 0.1, clearcoat: 1 });
const matte = new THREE.MeshStandardMaterial({ color: '#1c1410', roughness: 0.7 });
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

// La misma forma que las teclas de la portada, con más detalle porque se ve de cerca
const shape = (fine) => {
  const h = 0.66; const wide = 0.94;
  let g;
  if (fine) {
    // Una caja con muchos cortes, redondeada a mano: hace falta para que la cara de arriba quede cóncava
    g = new THREE.BoxGeometry(wide, h, 0.94, 72, 48, 72);
    const v = new THREE.Vector3(); const inner = new THREE.Vector3(); const p = g.attributes.position; const R = 0.1;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      inner.set(Math.max(-wide / 2 + R, Math.min(wide / 2 - R, v.x)), Math.max(-h / 2 + R, Math.min(h / 2 - R, v.y)), Math.max(-0.47 + R, Math.min(0.47 - R, v.z)));
      v.sub(inner).normalize().multiplyScalar(R).add(inner);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  } else g = new RoundedBoxGeometry(wide, h, 0.94, 6, 0.1);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 0.0003);
  const pos = g.attributes.position; const uv = [];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / h + 0.5;
    const x = pos.getX(i) * (1 - (0.25 / wide) * t);
    const z = pos.getZ(i) * (1 - (0.22 / 0.94) * t) - 0.03 * t;
    const q = Math.max(0, (t - 0.72) / 0.28); const dip = t > 0.72 ? 0.05 * q * q * (3 - 2 * q) * (1 - Math.min(1, (x / (wide * 0.42)) ** 2)) : 0;
    const y = pos.getY(i) - dip;
    pos.setXYZ(i, x, y, z); uv.push(x, z - y);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
};
const capShape = shape(true);
function letter(text, color = INK) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 270px Poppins'; g.fillText(text, 256, 276);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74, 24, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -0.05 * (1 - Math.min(1, (p.getX(i) / 0.395) ** 2)));
  m.position.set(0, 0.337, -0.03); m.receiveShadow = true;
  return m;
}
const cap = (mat, text) => { const g = new THREE.Group(); mesh(capShape, mat, g); if (text) g.add(letter(text)); return g; };

// Todo se mide desde la primera tecla ya apoyada. La base queda en y = -0.72 de cada tecla
function board() {
  const g = new THREE.Group();
  const [x0, x1] = [-0.78, 4.78]; const w = x1 - x0; const cx = 2;
  mesh(new RoundedBoxGeometry(w, 0.3, 1.62, 8, 0.1), metal, g, cx, -0.86, 0);
  mesh(new RoundedBoxGeometry(w, 0.62, 0.27, 8, 0.08), metal, g, cx, -0.6, -0.675);
  mesh(new RoundedBoxGeometry(w, 0.62, 0.27, 8, 0.08), metal, g, cx, -0.6, 0.675);
  mesh(new RoundedBoxGeometry(0.27, 0.62, 1.62, 8, 0.08), metal, g, x0 + 0.135, -0.6, 0);
  mesh(new RoundedBoxGeometry(0.27, 0.62, 1.62, 8, 0.08), metal, g, x1 - 0.135, -0.6, 0);
  mesh(new THREE.BoxGeometry(w - 0.4, 0.06, 1.2), plate, g, cx, -0.62, 0);
  const house = new THREE.MeshPhysicalMaterial({ color: '#4a4f5a', roughness: 0.22, clearcoat: 0.6 });
  for (let i = 0; i < 5; i++) {
    mesh(new RoundedBoxGeometry(0.62, 0.3, 0.62, 4, 0.06), house, g, i, -0.45, 0);
    mesh(new RoundedBoxGeometry(0.3, 0.06, 0.3, 3, 0.02), plate, g, i, -0.3, 0);
    mesh(new RoundedBoxGeometry(0.26, 0.2, 0.09, 3, 0.02), lime, g, i, -0.22, 0);
    mesh(new RoundedBoxGeometry(0.09, 0.2, 0.26, 3, 0.02), lime, g, i, -0.22, 0);
  }
  return g;
}

const tube = (points, r, mat, parent) => {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  mesh(new THREE.TubeGeometry(curve, 32, r, 16), mat, parent);
  for (const p of [points[0], points.at(-1)]) mesh(new THREE.SphereGeometry(r, 20, 16), mat, parent, ...p);
};
// gaze: hacia dónde mira, en pantalla. wink: 'uno' | 'dos'
function hero({ gaze = [0.35, 0], shut = '', mouth = 'o', legs = null, arms = null, tilt = 0, text = '' }) {
  const all = new THREE.Group();
  const g = new THREE.Group();
  g.rotation.x = tilt;
  all.add(g);
  mesh(capShape, lime, g);
  if (text) { g.add(letter(text)); return all; }
  const face = PITCH + tilt; // ángulo entre la cara y la cámara
  [-1, 1].forEach((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.165, 0.325, -0.12);
    g.add(eye);
    const closed = shut === 'dos' || (shut === 'uno' && side === 1);
    const ball = mesh(new THREE.SphereGeometry(0.15, 48, 32), closed ? skin : white, eye);
    ball.scale.set(1, 0.85, 1.06);
    // De frente a la cámara, en las coordenadas de la cara
    const toCam = new THREE.Vector3(0, Math.sin(face), Math.cos(face));
    const up = new THREE.Vector3(0, Math.cos(face), -Math.sin(face));
    if (closed) {
      const arc = []; for (let a = 0; a <= 12; a++) { const u = (a / 12 - 0.5) * 1.7; arc.push(toCam.clone().multiplyScalar(0.15 * Math.cos(u)).add(new THREE.Vector3(Math.sin(u) * 0.15, 0, 0)).addScaledVector(up, 0.035 * Math.cos(u * 1.7)).toArray()); }
      tube(arc, 0.014, matte, eye);
      return;
    }
    const dir = toCam.clone().add(new THREE.Vector3(gaze[0], 0, 0)).addScaledVector(up, gaze[1]).normalize();
    const pupil = mesh(new THREE.SphereGeometry(0.082, 40, 28), black, eye);
    pupil.position.copy(dir).multiplyScalar(0.083); pupil.position.y *= 0.9;
    const glint = mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), eye);
    glint.position.copy(pupil.position).addScaledVector(toCam, 0.072).addScaledVector(up, 0.034).add(new THREE.Vector3(-0.028, 0, 0));
    glint.castShadow = false;
  });
  const y = 0.292;
  if (mouth === 'smile') tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 2; return [a * 0.12, y + 0.008, 0.115 + 0.06 * (1 - a * a)]; }), 0.017, matte, g);
  else mesh(new THREE.SphereGeometry(1, 32, 20), matte, g, 0, y - 0.004, 0.155).scale.set(mouth === 'grito' ? 0.078 : 0.046, 0.022, mouth === 'grito' ? 0.092 : 0.052);
  const cuff = new THREE.MeshPhysicalMaterial({ color: '#f1efe8', roughness: 0.5 });
  legs?.forEach((points) => {
    tube(points, 0.052, skin, all);
    const [fx, fy, fz] = points.at(-1);
    mesh(new THREE.SphereGeometry(1, 32, 20), cuff, all, fx + 0.03, fy - 0.01, fz + 0.05).scale.set(0.115, 0.075, 0.15);
  });
  arms?.forEach((points) => { tube(points, 0.04, skin, all); mesh(new THREE.SphereGeometry(0.066, 24, 18), skin, all, ...points.at(-1)); });
  return all;
}
const T = 0.5;
const stand = [[[-0.2, -0.25, 0.05], [-0.21, -0.55, 0.03], [-0.2, -0.86, 0.02]], [[0.2, -0.25, 0.05], [0.21, -0.55, 0.03], [0.2, -0.86, 0.02]]];
const leap = [[[-0.2, -0.25, 0.05], [-0.34, -0.5, 0.1], [-0.5, -0.66, 0]], [[0.2, -0.25, 0.05], [0.36, -0.42, 0.2], [0.34, -0.74, 0.12]]];
const down = [[[-0.43, -0.05, 0.1], [-0.56, -0.2, 0.16], [-0.53, -0.36, 0.22]], [[0.43, -0.05, 0.1], [0.56, -0.2, 0.16], [0.53, -0.36, 0.22]]];
const cheer = [[[-0.43, -0.02, 0.1], [-0.6, 0.1, 0.08], [-0.64, 0.33, 0.04]], [[0.43, -0.02, 0.1], [0.6, 0.12, 0.08], [0.68, 0.34, 0.04]]];
const POSES = {
  parado: { legs: stand, arms: down, tilt: T },
  parpadeo: { legs: stand, arms: down, tilt: T, shut: 'dos' },
  salto: { legs: leap, arms: cheer, tilt: T, mouth: 'grito', gaze: [0.5, -0.15] },
  mira: { legs: stand, arms: down, tilt: T, gaze: [0.55, -0.5] },
  adentro: { gaze: [0, 0.05], mouth: 'smile' },
  guino: { gaze: [0, 0.05], mouth: 'smile', shut: 'uno' },
  letra: { text: 'L' },
};

// Cámara sin perspectiva: así cada pieza se puede mover por separado y sigue encajando
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
camera.position.set(0, Math.sin(PITCH) * 30, Math.cos(PITCH) * 30);
camera.lookAt(0, 0, 0);
function shoot(objects, [x0, x1, y0, y1]) {
  objects.forEach((o) => scene.add(o));
  const w = Math.round((x1 - x0) * PX); const h = Math.round((y1 - y0) * PX);
  renderer.setSize(w * SS, h * SS, false);
  Object.assign(camera, { left: x0, right: x1, top: y1, bottom: y0 });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, w, h);
  objects.forEach((o) => scene.remove(o));
  return c;
}
const shade = (skip) => [0, 1, 2, 3].filter((i) => i !== skip).map((i) => { const m = new THREE.Mesh(capShape, ghost); m.castShadow = true; m.position.x = i; return m; });

export async function bake() {
  await document.fonts.load('500 270px Poppins', 'ARIEL');
  const BOARD = [-0.9, 4.9, -1.5, 0.35]; const KEY = [-0.55, 0.55, -0.7, 0.6]; const GUY = [-0.8, 0.8, -1.05, 0.8];
  const px = (b) => [Math.round((b[1] - b[0]) * PX), Math.round((b[3] - b[2]) * PX)];
  const sheet = document.createElement('canvas');
  const [bw, bh] = px(BOARD); const [kw, kh] = px(KEY); const [gw, gh] = px(GUY);
  sheet.width = gw * 4; sheet.height = bh + gh * 2 + kh;
  const g = sheet.getContext('2d');
  g.drawImage(shoot([board(), ...shade(-1)], BOARD), 0, 0);
  // Las letras: se corre toda la escena para que cada tecla reciba la sombra de sus vecinas
  ['A', 'R', 'I', 'E'].forEach((t, i) => {
    const others = shade(i); others.forEach((m) => { m.position.x -= i; });
    g.drawImage(shoot([cap(cream, t), ...others], KEY), i * kw, bh);
  });
  Object.values(POSES).forEach((p, i) => g.drawImage(shoot([hero(p)], GUY), (i % 4) * gw, bh + kh + Math.floor(i / 4) * gh));
  const blob = await new Promise((r) => sheet.toBlob(r, 'image/webp', 0.86));
  document.body.append(sheet); sheet.style.cssText = 'width:100%;background:#1b1d23';
  await fetch('/carga.webp', { method: 'POST', body: blob });
  return { hoja: [sheet.width, sheet.height], bh, kh, gw, gh, kw, kb: Math.round(blob.size / 1024) };
}
// El fondo: un túnel de teclas gigantes con una luz al final
export async function tunnel() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const world = new THREE.Scene();
  world.background = new THREE.Color('#05070a');
  world.fog = new THREE.FogExp2('#0a0f16', 0.011);
  world.environment = scene.environment;
  world.environmentIntensity = 0.07;
  const mat = new THREE.MeshPhysicalMaterial({ color: '#59616e', roughness: 0.36, metalness: 0.55, bumpMap: grain, bumpScale: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const W = 8; const H = 5; const LONG = 92; const CELL = 1.6;
  const spots = [];
  const wall = (count, place) => { for (let z = 0; z < LONG / CELL; z++) for (let i = 0; i < count; i++) spots.push(place(i, -z * CELL, rnd() ** 2.2 * 1.05, 0.92 + rnd() * 0.06)); };
  const across = Math.ceil((2 * W) / CELL); const tall = Math.ceil((2 * H) / CELL);
  const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  wall(across, (i, z, d, s) => [new THREE.Vector3(-W + (i + 0.5) * CELL, -H + d * 0.7 - 0.9, z), q(0, 0, 0), s]);
  wall(across, (i, z, d, s) => [new THREE.Vector3(-W + (i + 0.5) * CELL, H - d + 0.9, z), q(Math.PI, 0, 0), s]);
  wall(tall, (i, z, d, s) => [new THREE.Vector3(-W + d - 0.9, -H + (i + 0.5) * CELL, z), q(0, 0, -Math.PI / 2), s]);
  wall(tall, (i, z, d, s) => [new THREE.Vector3(W - d + 0.9, -H + (i + 0.5) * CELL, z), q(0, 0, Math.PI / 2), s]);
  // La forma de una tecla, más alta
  const geo = shape(false).scale(1.7, 2.6, 1.7);
  const blocks = new THREE.InstancedMesh(geo, mat, spots.length);
  const m = new THREE.Matrix4(); const c = new THREE.Color();
  spots.forEach(([p, r, s], i) => { blocks.setMatrixAt(i, m.compose(p, r, new THREE.Vector3(s, 1, s))); const v = 0.55 + rnd() * 0.6; blocks.setColorAt(i, c.setRGB(v, v, v * (1 + rnd() * 0.06))); });
  blocks.castShadow = blocks.receiveShadow = true;
  world.add(blocks);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ color: '#fbfdf6', fog: false, toneMapped: false }));
  door.position.z = -LONG - 1; world.add(door);
  const beam = new THREE.SpotLight('#eaf3ff', 9000, 0, 0.5, 0.6, 1.72);
  beam.position.set(0, 0.6, -LONG + 1); beam.target.position.set(0, -0.4, 10); beam.castShadow = true;
  beam.shadow.mapSize.set(4096, 4096); beam.shadow.radius = 4; beam.shadow.bias = -0.0005; beam.shadow.camera.near = 1; beam.shadow.camera.far = 120;
  world.add(beam, beam.target);
  for (const [z, power] of [[-70, 260], [-48, 150], [-28, 80], [-12, 36]]) { const p = new THREE.PointLight('#cfe0f5', power, 0, 1.7); p.position.set(0, 1.2, z); world.add(p); }
  const eye = new THREE.PerspectiveCamera(66, 16 / 9, 0.1, 200);
  eye.position.set(0, -0.2, 3); eye.lookAt(0, 0, -60);
  const w = 3840; const h = 2160;
  renderer.setSize(w, h, false);
  renderer.render(world, eye);
  const full = document.createElement('canvas'); full.width = w; full.height = h;
  const g = full.getContext('2d');
  g.drawImage(renderer.domElement, 0, 0);
  // El resplandor y la viñeta
  const v = new THREE.Vector3(0, 0, -LONG).project(eye); const [cx, cy] = [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h];
  g.globalCompositeOperation = 'screen';
  for (const [r, a] of [[260, 0.85], [700, 0.36], [1700, 0.16]]) { const x = g.createRadialGradient(cx, cy, 0, cx, cy, r); x.addColorStop(0, `rgba(226,238,250,${a})`); x.addColorStop(0.4, `rgba(170,196,226,${a * 0.35})`); x.addColorStop(1, 'rgba(120,150,190,0)'); g.fillStyle = x; g.fillRect(0, 0, w, h); }
  g.globalCompositeOperation = 'multiply';
  const x = g.createRadialGradient(cx, cy, h * 0.35, cx, cy, w * 0.6); x.addColorStop(0, '#fff'); x.addColorStop(1, '#4a4f58'); g.fillStyle = x; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  const out = {};
  for (const [size, quality] of [[3840, 0.72], [1920, 0.74], [1080, 0.72]]) {
    const o = document.createElement('canvas');
    // El de celular va parado, recortado al medio
    const tallCut = size === 1080; o.width = tallCut ? 900 : size; o.height = tallCut ? 1600 : size * 9 / 16;
    const p = o.getContext('2d'); p.imageSmoothingQuality = 'high';
    if (tallCut) p.drawImage(full, cx - 607.5, 0, 1215, 2160, 0, 0, 900, 1600); else p.drawImage(full, 0, 0, o.width, o.height);
    const blob = await new Promise((r) => o.toBlob(r, 'image/webp', quality));
    const name = tallCut ? 'tunel-celu' : `tunel-${size}`;
    out[name] = Math.round(blob.size / 1024);
    await fetch(`/${name}.webp`, { method: 'POST', body: blob });
  }
  document.body.append(full); full.style.cssText = 'width:100%;display:block';
  return out;
}
Object.assign(window, { bake, tunnel });
