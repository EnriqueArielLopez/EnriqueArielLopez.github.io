// Las piezas del teclado, la luz de la pieza a oscuras, el reflejo de la mesa y la planta que se mueve con el viento.
// Lo usan la portada (keyboard.js) y la película de carga (pelicula-render.js), para que sean exactamente el mismo teclado.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const LIME = '#d4ff1a';
// [código, texto, ancho, tono]
const ROWS = [
  [['Escape', 'esc', 1, 'lime'], ...'1234567890'.split('').map((n) => [`Digit${n}`, n, 1]), ['Minus', "'", 1], ['Equal', '¿', 1], ['Backspace', 'borrar', 2, 'dark']],
  [['Tab', 'tab', 1.5, 'dark'], ...'QWERTYUIOP'.split('').map((c) => [`Key${c}`, c, 1]), ['BracketLeft', '´', 1], ['BracketRight', '+', 1], ['Backslash', '}', 1.5, 'dark']],
  [['CapsLock', 'mayús', 1.75, 'dark'], ...'ASDFGHJKL'.split('').map((c) => [`Key${c}`, c, 1]), ['Semicolon', 'Ñ', 1], ['Quote', '{', 1], ['Enter', 'enter', 2.25, 'lime']],
  [['ShiftLeft', 'shift', 2.25, 'dark'], ...'ZXCVBNM'.split('').map((c) => [`Key${c}`, c, 1]), ['Comma', ',', 1], ['Period', '.', 1], ['Slash', '-', 1], ['ShiftRight', 'shift', 2.75, 'dark']],
  [['ControlLeft', 'ctrl', 1.25, 'dark'], ['MetaLeft', 'win', 1.25, 'dark'], ['AltLeft', 'alt', 1.25, 'dark'], ['Space', '', 6.25], ['AltRight', 'alt', 1.25, 'dark'], ['Fn', 'fn', 1.25, 'dark'], ['ContextMenu', 'menú', 1.25, 'dark'], ['ControlRight', 'ctrl', 1.25, 'dark']],
];
export function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function capGeometry(w, detail = 6) {
  const h = 0.66;
  const wide = w - 0.07;
  let g = new RoundedBoxGeometry(wide, h, 0.93, detail, 0.1);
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

function legends(keys, glow, atlas) {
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
  const t = atlas || new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  // A oscuras las letras se iluminan desde adentro, como en un teclado retroiluminado
  mat.onBeforeCompile = (s) => {
    s.uniforms.glow = glow;
    // Agrupadas, cada letra trae su lugar en la lámina
    if (atlas) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vMapUv+cell)/8.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float glow;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,1.15,.01),glow*smoothstep(.3,.7,diffuseColor.r/max(diffuseColor.a,.01)));');
  };
  if (atlas) mat.customProgramCacheKey = () => 'letras';
  return mat;
}

function board() {
  // Pistas de cobre sobre la placa
  const random = seeded(12);
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#14231d'; g.fillRect(0, 0, 1536, 512);
  g.lineWidth = 3; g.lineJoin = 'round';
  for (let i = 0; i < 90; i++) {
    let x = Math.round(random() * 60) * 26; let y = Math.round(random() * 20) * 26;
    g.strokeStyle = i % 5 ? '#2c4a3c' : '#6e7f3a'; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { const d = (1 + Math.round(random() * 4)) * 26; if (k % 2) y += random() > 0.5 ? d : -d; else x += d; g.lineTo(x, y); }
    g.stroke(); g.fillStyle = '#b9a45a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** De noche suma lo que hace que una pieza parezca de verdad: borde de luz fresnel, oclusión donde se apoya y brillo desparejo por el uso. */
function aged(mat, night, live, { wear = 0.25, low = -0.33, high = 0.12, dark = 0.5 } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.night = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform float night;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb*=mix(1.,mix(${dark.toFixed(2)},1.,smoothstep(${low.toFixed(2)},${high.toFixed(2)},vP.y)),night);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+night*${wear.toFixed(2)}*(${live ? 'vn(vP.xz*6.+vP.y*3.)*1.5-.7' : 'fbm(vP.xz*5.+vP.y*3.)*1.7-.95+.35*vn(vec2(vP.x*2.,vP.z*60.))'}),.08,1.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.2); totalEmissiveRadiance+=vec3(.20,.31,.62)*edge*night*.3;`);
  };
  mat.customProgramCacheKey = () => `aged${live}${wear}${low}${high}${dark}`;
  return mat;
}

/** Niebla con volumen: recorre el haz de la lámpara y suma la luz que rebota en el aire. */
export function buildFog(scene, live = false) {
  const steps = live ? 8 : 11;
  const uniforms = { k: { value: 0 }, wall: { value: 0 }, inv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform float k,wall; uniform mat4 inv; uniform vec3 eye; ${NOISE}
      void main(){ vec4 q=inv*vec4(u,1.,1.); vec3 d=normalize(q.xyz/q.w-eye); vec3 L=vec3(-9.,20.,7.); vec3 ax=normalize(-L);
        float t0=max(0.,(eye.y-15.)/-min(d.y,-.05)); float t1=(eye.y+.9)/-min(d.y,-.05); float st=(t1-t0)/${steps}.; float s=0.; float o=h2(gl_FragCoord.xy+fract(wall)*17.);
        for(int i=0;i<${steps};i++){ vec3 p=eye+d*(t0+(float(i)+o)*st); vec3 r=p-L; float a=dot(r,ax); float w=length(r-ax*a)/(a*.36+.4);
          float n=vn(p.xz*.22+vec2(wall*.22,p.y*.3))*.65+vn(p.zx*.55+vec2(p.y*.5,-wall*.3))*.35; s+=exp(-w*w*1.6)*smoothstep(.22,.85,n)*(.35+.65*clamp(p.y/15.,0.,1.)); }
        gl_FragColor=vec4(vec3(.62,.66,.74)*s*st*k*.0052,0.);
        ${live ? '' : '#include <tonemapping_fragment>\n#include <colorspace_fragment>'}
        gl_FragColor.a=0.; }`,
  }));
  let paint = () => {}; let free = () => {};
  if (live) {
    const target = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType, depthBuffer: false });
    const small = new THREE.Scene(); const wide = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const inner = new THREE.Mesh(mesh.geometry, mesh.material); inner.frustumCulled = false; small.add(inner);
    inner.material.blending = THREE.NoBlending;
    mesh.material = new THREE.ShaderMaterial({ uniforms: { t: { value: target.texture } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; void main(){ vec2 e=vec2(.0022,.0039); gl_FragColor=vec4((texture2D(t,u+e).rgb+texture2D(t,u-e).rgb+texture2D(t,u+vec2(e.x,-e.y)).rgb+texture2D(t,u+vec2(-e.x,e.y)).rgb)*.25,0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a=0.; }` });
    paint = (renderer) => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.render(small, wide); renderer.setRenderTarget(old); };
    free = () => { target.dispose(); inner.material.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); };
  }
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.userData.noMirror = true; scene.add(mesh);
  return { mesh, free, set(camera, amount, wall, renderer) { mesh.visible = amount > 0.01; uniforms.k.value = amount; uniforms.wall.value = wall; camera.updateMatrixWorld(); uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld); uniforms.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); if (mesh.visible) paint(renderer); } };
}

/** Arma el teclado. `rig` se agrega a la escena; el resto son las piezas sueltas. */
export function buildKeyboard(live = false) {
  const glow = { value: 0 };
  const rig = new THREE.Group();
  const layer = () => { const g = new THREE.Group(); rig.add(g); return g; };
  const [caps, switches, plate, base] = [layer(), layer(), layer(), layer()];
  const solid = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tones = {
    light: aged(new THREE.MeshStandardMaterial({ color: '#eceae4', roughness: 0.62 }), glow, live),
    dark: aged(new THREE.MeshStandardMaterial({ color: '#30333c', roughness: 0.58 }), glow, live),
    lime: aged(new THREE.MeshStandardMaterial({ color: LIME, roughness: 0.55 }), glow, live),
  };
  const keys = ROWS.flatMap((row, r) => {
    let x = -7.5;
    return row.map(([code, text, w, tone = 'light']) => { const k = { code, text, w, tone, x: x + w / 2, z: r - 2, down: 0, press: 0, speed: 0 }; x += w; return k; });
  });
  const shapes = {};
  const print = legends(keys, glow);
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

  /** Las mismas teclas en pocos dibujos. `follow` las acomoda según dónde está cada una. */
  const group = () => {
    const sets = new Map(); const marked = keys.filter((k) => k.text);
    keys.forEach((k) => { const id = `${k.w} ${k.tone}`; if (!sets.has(id)) sets.set(id, []); sets.get(id).push(k); });
    const all = [...sets.values()].map((list) => { const o = new THREE.InstancedMesh(capGeometry(list[0].w, 3), list[0].mesh.material, list.length); o.castShadow = o.receiveShadow = true; return [o, list]; });
    const face = new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2).translate(0, 0.322, -0.035);
    face.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(marked.flatMap((k) => { const i = keys.indexOf(k); return [i % 8, 7 - Math.floor(i / 8)]; })), 2));
    const text = legends([], glow, print.map); const words = new THREE.InstancedMesh(face, text, marked.length);
    all.forEach(([o]) => { o.frustumCulled = false; caps.add(o); }); words.frustumCulled = false; caps.add(words);
    keys.forEach((k) => { k.mesh.visible = false; });
    const plain = new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 0.22, emissive: '#5c7a00', emissiveIntensity: 0 }); house.material = plain; glass = plain;
    return {
      words,
      follow() { keys.forEach((k) => k.mesh.updateMatrix()); all.forEach(([o, list]) => { list.forEach((k, i) => o.setMatrixAt(i, k.mesh.matrix)); o.instanceMatrix.needsUpdate = true; }); marked.forEach((k, i) => words.setMatrixAt(i, k.mesh.matrix)); words.instanceMatrix.needsUpdate = true; },
      free() { all.forEach(([o]) => { o.removeFromParent(); o.geometry.dispose(); o.dispose(); }); house.material = glass = shell; plain.dispose(); words.removeFromParent(); words.dispose(); face.dispose(); text.dispose(); keys.forEach((k) => { k.mesh.visible = true; }); },
    };
  };

  // Los interruptores, uno por tecla. De noche, el vástago emite luz
  const stem = new THREE.MeshStandardMaterial({ color: LIME, roughness: 0.55 }); stem.emissive.set(LIME); stem.emissiveIntensity = 0;
  const shell = new THREE.MeshPhysicalMaterial({ color: '#eef0f2', roughness: 0.25, clearcoat: 0.5, emissive: '#5c7a00', emissiveIntensity: 0 });
  let glass = shell;
  const house = new THREE.InstancedMesh(new RoundedBoxGeometry(0.62, 0.36, 0.62, 2, 0.06), shell, keys.length);
  const foot = new THREE.InstancedMesh(new RoundedBoxGeometry(0.56, 0.26, 0.56, 2, 0.04), tones.dark, keys.length);
  const stemA = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.22, 0.09), stem, keys.length);
  const stemB = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.22, 0.26), stem, keys.length);
  const inst = [[house, 0.24], [foot, -0.02], [stemA, 0.48], [stemB, 0.48]];
  const m = new THREE.Matrix4(); const off = new THREE.Matrix4();
  /** Mueve un interruptor entero. Sin `matrix`, vuelve a su lugar. */
  const setSwitch = (i, matrix) => inst.forEach(([o, y]) => {
    const k = keys[i];
    o.setMatrixAt(i, matrix ? m.multiplyMatrices(matrix, off.makeTranslation(0, y - 0.24, 0)) : m.makeTranslation(k.x, y, k.z));
    o.instanceMatrix.needsUpdate = true;
  });
  keys.forEach((_, i) => setSwitch(i));
  inst.forEach(([o]) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; switches.add(o); });

  solid(new RoundedBoxGeometry(15, 0.1, 5, 2, 0.04), new THREE.MeshStandardMaterial({ map: board(), roughness: 0.42, metalness: 0.25 }), 0, -0.12, 0, plate);
  const chip = new THREE.MeshStandardMaterial({ color: '#101114', roughness: 0.4 });
  [[-5, 1.5, 0.9], [1.5, -1.5, 1.1], [5.5, 0.5, 0.7], [-1.8, 0.5, 0.5]].forEach(([x, z, s]) => solid(new RoundedBoxGeometry(s, 0.12, s, 1, 0.02), chip, x, -0.02, z, plate));

  const metal = aged(new THREE.MeshStandardMaterial({ color: '#dcdee2', metalness: 0.9, roughness: 0.36, envMapIntensity: 1.5 }), glow, live, { wear: 0.13, low: -0.75, high: 0.1, dark: 0.45 });
  solid(new RoundedBoxGeometry(15.9, 0.34, 5.9, 4, 0.14), metal, 0, -0.72, 0, base);
  solid(new RoundedBoxGeometry(15.9, 1.5, 0.36, 4, 0.12), metal, 0, -0.14, -2.77, base);
  solid(new RoundedBoxGeometry(15.9, 1.5, 0.36, 4, 0.12), metal, 0, -0.14, 2.77, base);
  solid(new RoundedBoxGeometry(0.36, 1.5, 5.9, 4, 0.12), metal, -7.77, -0.14, 0, base);
  solid(new RoundedBoxGeometry(0.36, 1.5, 5.9, 4, 0.12), metal, 7.77, -0.14, 0, base);
  const lights = (n) => { glow.value = n; stem.emissiveIntensity = n * 1.05; glass.emissiveIntensity = n * 0.16; };
  return { rig, caps, switches, plate, base, keys, setSwitch, lights, group };
}

/** La luz principal y cuánto queda de noche: 1 es la pieza a oscuras con una lámpara, 0 es la portada. */
export function buildLight(scene, live) {
  const light = new THREE.DirectionalLight('#fff', 2.7);
  light.position.set(-9, 20, 7);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(live ? 1024 : 2048);
  light.shadow.bias = live ? -0.002 : -0.0006;
  light.shadow.normalBias = 0.03;
  if (live) { light.shadow.radius = 3; light.shadow.blurSamples = 6; }
  Object.assign(light.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  // Contraluz frío: dibuja el borde de las piezas en la oscuridad
  const rim = new THREE.DirectionalLight('#9db8ff', 0);
  rim.position.set(8, 6, -14);
  scene.add(light, rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: '#15161a', opacity: 0.34 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(floor);
  const warmth = new THREE.Color('#ffdcb0'); const white = new THREE.Color('#fff');
  return { light, rim, floor, night(n) {
    light.intensity = 2.7 - n * 0.75; light.color.lerpColors(white, warmth, n); rim.intensity = n * 1.5;
    scene.environmentIntensity = 0.55 - n * 0.45; floor.material.opacity = 0.34 + n * 0.3;
  } };
}
export const FLOOR = -0.95;

// Ruido procedural: valor suave en 2D, el mismo para la mesa y para el viento
export const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
float fbm2(vec2 p){ return vn(p)*.62+vn(p*2.03+7.1)*.36; }`;

/** Reflejo plano: dibuja la escena dada vuelta y la mezcla con la mesa, más borrosa donde el ruido la hace menos lisa. */
export function buildMirror(scene, w, h, { live = false, skip = [] } = {}) {
  const taps = live ? 5 : 12;
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR);
  const flip = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * FLOOR, 0);
  const uniforms = { t: { value: target.texture }, vp: { value: new THREE.Matrix4() }, k: { value: 0 }, jit: { value: new THREE.Vector2() } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec4 q; varying vec3 wp; uniform mat4 vp; void main(){ vec4 p=modelMatrix*vec4(position,1.); wp=p.xyz; q=vp*p; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec4 q; varying vec3 wp; uniform sampler2D t; uniform float k; uniform vec2 jit; ${NOISE}
      void main(){ vec2 u=q.xy/q.w*.5+.5; float n=${live ? 'vn' : 'fbm'}(wp.xz*vec2(.9,2.6)); float r=.0035+.012*n; vec3 s=vec3(0.);
        for(int i=0;i<${taps};i++){ float a=float(i)*2.39996+jit.x*6.28; float d=sqrt((float(i)+.5+jit.y*.4)/${taps}.); s+=min(texture2D(t,u+vec2(cos(a),sin(a)*1.7)*r*d).rgb,vec3(3.)); }
        float graze=pow(1.-clamp(normalize(cameraPosition-wp).y,0.,1.),1.6);
        gl_FragColor=vec4(s/${taps}.*k*(.2+.75*graze)*(.75+.5*n),0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a=0.; }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(live ? 44 : 120, live ? 30 : 120), mat);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = FLOOR + 0.004; mesh.renderOrder = 2;
  scene.add(mesh);
  return { mesh, target, uniforms, size: (a, b) => target.setSize(a, b),
    render(renderer, camera, amount) {
      uniforms.k.value = amount; mesh.visible = amount > 0.004;
      if (!mesh.visible) return;
      camera.updateMatrixWorld();
      cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
      cam.projectionMatrix.copy(camera.projectionMatrix);
      // La cámara mira desde abajo de la mesa; se espeja también en su eje vertical para no invertir las caras
      cam.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(MIRROR_Y);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      uniforms.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const hidden = [...scene.children.filter((o) => o.userData.noMirror), ...skip].filter((o) => o.visible); hidden.forEach((o) => { o.visible = false; });
      mesh.visible = false;
      const auto = renderer.shadowMap.autoUpdate; const old = renderer.getRenderTarget(); const cut = renderer.clippingPlanes;
      renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [plane];
      const bg = scene.background; scene.background = null;
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
      renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; renderer.clippingPlanes = cut; scene.background = bg;
      hidden.forEach((o) => { o.visible = true; }); mesh.visible = true;
    } };
}
const MIRROR_Y = new THREE.Matrix4().makeScale(1, -1, 1);

const wave = (x) => Math.sin(x) * 0.6 + Math.sin(x * 2.17 + 1.3) * 0.28 + Math.sin(x * 4.3 + 0.4) * 0.12;
/** Viento: una ráfaga suave que avanza de costado. */
export const wind = (x, z, t) => wave(t * 1.15 - x * 0.16 + z * 0.09) * (0.65 + 0.35 * Math.sin(t * 0.43 + x * 0.05));

/** Una planta fuera de cuadro. Solo se ve su sombra sobre el teclado, movida por el viento. */
export function buildPlant(scene) {
  const random = seeded(77);
  const geo = new THREE.PlaneGeometry(1, 1, 6, 14); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5; const s = Math.sin(Math.PI * v ** 0.8) * 0.3; const x = p.getX(i) * 2 * s; p.setXYZ(i, x, v, Math.abs(x) * 0.4 - v * v * 0.25); }
  geo.computeVertexNormals();
  const COUNT = 64;
  const leaves = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), COUNT);
  leaves.castShadow = true; leaves.frustumCulled = false; leaves.userData.noMirror = true;
  scene.add(leaves);
  // Dos ramas que entran desde la esquina de la luz
  const list = Array.from({ length: COUNT }, (_, i) => {
    const branch = i % 2; const u = Math.floor(i / 2) / (COUNT / 2 - 1); const side = i % 4 < 2 ? 1 : -1;
    return { x: -14 + u * (branch ? 12 : 9), y: 8.6 + u * 0.8, z: (branch ? -1.5 : 4.6) + u * (branch ? 3.4 : 1.2) + Math.sin(u * 5) * 0.4, yaw: (branch ? 0.25 : -0.2) + side * (0.75 + random() * 0.4), tilt: 1.25 + random() * 0.35, size: 1.75 + random() * 0.9 - u * 0.5, u };
  });
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(0, 0, 0, 'YXZ'); const s = new THREE.Vector3(); const v = new THREE.Vector3();
  return { mesh: leaves, sway(t, force = 1) {
    list.forEach((l, i) => {
      const w = wind(l.x, l.z, t) * force; const f = wind(l.x * 3 + i, l.z * 2, t * 2.3) * force;
      e.set(l.tilt + f * 0.16, -Math.PI / 2 - l.yaw + w * 0.2, f * 0.22);
      leaves.setMatrixAt(i, m.compose(v.set(l.x + w * l.u * 0.7, l.y + f * 0.1, l.z + w * l.u * 0.4), q.setFromEuler(e), s.setScalar(l.size)));
    });
    leaves.instanceMatrix.needsUpdate = true;
  } };
}

/** El encuadre con el que termina la película. La película se recorta para llenar la pantalla: acá se calcula ese mismo recorte. */
export function introShot(w, h) {
  const tall = h > w; const film = tall ? 0.5 : 16 / 9;
  return { pitch: tall ? 1.02 : 0.98, dist: tall ? 84 : 35, turn: tall ? -0.86 : -0.1, zoom: Math.max(w / film, h) / h, x: 0, y: tall ? 0.02 : 0.03 };
}
