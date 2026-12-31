// La mano: una malla con esqueleto. Modelo de Whorl Hand (github.com/britonbaker/whorl-hand, licencia MIT).
import * as THREE from 'three';

const SCALE = 52.5; // una tecla son 19,05 mm: la mano queda a su tamaño real

export async function loadHand(path = 'assets/') {
  const load = (name) => new THREE.TextureLoader().loadAsync(`${path}${name}.webp`).then((t) => { t.flipY = false; t.anisotropy = 8; return t; });
  const [buffer, color, relief, orm] = await Promise.all([fetch(`${path}mano.bin`).then((r) => { if (!r.ok) throw new Error('mano'); return r.arrayBuffer(); }), load('mano-color'), load('mano-relieve'), load('mano-orm')]);
  color.colorSpace = THREE.SRGBColorSpace;
  const size = new DataView(buffer).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const d = new DataView(buffer, 4 + size); const { n } = info;
  const [pos, nor, uv, si, sw] = [3, 3, 2, 4, 4].map((k) => new Float32Array(n * k));
  for (let i = 0; i < n; i++) {
    const o = i * 24;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = (d.getUint16(o + k * 2, true) / 65535) * info.span[k] + info.min[k]; nor[i * 3 + k] = d.getInt8(o + 8 + k) / 127; }
    uv[i * 2] = d.getUint16(o + 12, true) / 65535; uv[i * 2 + 1] = d.getUint16(o + 14, true) / 65535;
    let sum = 0; for (let k = 0; k < 4; k++) sum += d.getUint8(o + 20 + k);
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = d.getUint8(o + 16 + k); sw[i * 4 + k] = d.getUint8(o + 20 + k) / sum; }
  }
  const geo = new THREE.BufferGeometry();
  Object.entries({ position: [pos, 3], normal: [nor, 3], uv: [uv, 2], skinWeight: [sw, 4] }).forEach(([name, [a, k]]) => geo.setAttribute(name, new THREE.BufferAttribute(a, k)));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(si), 4));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer.slice(4 + size + n * 24)), 1));

  const skin = new THREE.MeshStandardMaterial({ color: '#cfc8ca', map: color, normalMap: relief, roughnessMap: orm, aoMap: orm, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(3, 3) });
  // La luz entra en la piel y sale roja cerca del borde de la sombra
  skin.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { float w=dot(normal,directionalLights[0].direction); float under=smoothstep(-.6,.05,w)*smoothstep(.75,.05,w);
      reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.15,.045,.026)*under;
      float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); reflectedLight.directSpecular+=vec3(.035,.05,.08)*rim*directionalLights[1].color; }`); };
  const mesh = new THREE.SkinnedMesh(geo, skin);
  const bones = info.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  const grip = new THREE.Group();
  info.bones.forEach((b, i) => (b.up < 0 ? grip : bones[b.up]).add(bones[i]));
  mesh.bind(new THREE.Skeleton(bones, info.bones.map((b) => new THREE.Matrix4().fromArray(b.inv))), new THREE.Matrix4().fromArray(info.bind));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  grip.add(mesh);

  // La manga: un buzo oscuro con pliegues hechos con ruido
  const cloth = new THREE.CylinderGeometry(0.052, 0.07, 0.62, 56, 90, true); const p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); const a = Math.atan2(p.getZ(i), p.getX(i)); const down = 0.31 - y; const cuff = down < 0.05;
    const fold = cuff ? Math.sin(a * 46) * 0.0007 : (Math.sin(y * 92 + Math.sin(a * 2 + y * 20) * 1.6) * 0.0032 + Math.sin(y * 41 - a * 3) * 0.0028) * Math.min(1, (down - 0.05) * 14) * (0.65 + 0.35 * Math.sin(a + 1));
    const r = 1 + (cuff ? -0.03 : 0.1 * Math.min(1, (down - 0.05) * 22)) + fold / 0.05;
    p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r * 0.9);
  }
  cloth.computeVertexNormals();
  const sleeve = new THREE.Mesh(cloth, new THREE.MeshPhysicalMaterial({ color: '#2a3140', roughness: 0.95, sheen: 0.8, sheenColor: '#7f8dab', sheenRoughness: 0.6, side: THREE.DoubleSide }));
  sleeve.position.set(-0.002, -0.462, -0.004); sleeve.castShadow = sleeve.receiveShadow = true; grip.add(sleeve);

  // Del modelo a la escena: dedos hacia el fondo, palma hacia abajo
  grip.matrixAutoUpdate = false;
  grip.matrix.makeBasis(new THREE.Vector3(-SCALE, 0, 0), new THREE.Vector3(0, 0, -SCALE), new THREE.Vector3(0, -SCALE, 0)).setPosition(0, 0, -14);
  const elbow = new THREE.Group(); elbow.add(grip); elbow.visible = false;

  const poses = Object.fromEntries(Object.entries(info.poses).map(([name, list]) => [name, list.map((v) => [new THREE.Vector3(v[0], v[1], v[2]), new THREE.Quaternion(v[3], v[4], v[5], v[6])])]));
  /** Mezcla dos poses hueso por hueso. */
  const pose = (from, to, t) => bones.forEach((b, i) => { b.position.lerpVectors(poses[from][i][0], poses[to][i][0], t); b.quaternion.slerpQuaternions(poses[from][i][1], poses[to][i][1], t); });
  pose('Relaxed', 'Open', 0);
  return { elbow, pose, bones, dispose() { elbow.removeFromParent(); geo.dispose(); cloth.dispose(); [color, relief, orm, skin, sleeve.material].forEach((o) => o.dispose()); } };
}
