// Fabrica la película de entrada: la mano golpea el teclado y las piezas vuelven a su lugar. No va en la página.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Studio, disk, save } from './taller.js';
import { buildKeyboard, buildLight } from './piezas.js';
import { NIGHT_COLOR, exposure } from './color.js';
import { buildSmash, HIT } from './golpe.js';
import { loadHand } from './mano.js';

const RATE = 1.4; const FPS = 60; const TOTAL = Math.round(((HIT + 2.3) / RATE) * FPS);
const studio = new Studio(); const { r } = studio;
r.toneMapping = NIGHT_COLOR;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
await document.fonts.load('500 60px Poppins', 'A');
const kit = buildKeyboard(); scene.add(kit.rig);
const light = buildLight(scene, false); light.light.shadow.mapSize.set(2048, 2048);
const smash = await buildSmash({ scene, kit, light, renderer: r, hand: await loadHand('') });
const rooms = await Promise.all(['sala.webp', 'sala-celu.webp'].map((f) => new THREE.TextureLoader().loadAsync(f)));
const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 200);
const mix = (a, b, t) => a + (b - a) * t;
// Revelado: el teclado sobre la mesa de noche o sobre el papel de la página, dividido por ese papel porque después se multiplica con él
const print = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
  uniforms: { t: { value: null }, glow: { value: null }, room: { value: null }, night: { value: 0 }, seed: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t,glow,room; uniform float night,seed;
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453); }
    void main(){ vec4 c=texture2D(t,u); float a=clamp(c.a,0.,1.); gl_FragColor=vec4(c.rgb+texture2D(glow,u).rgb*.5*night,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 paper=vec3(239.,239.,236.)/255.;
      gl_FragColor.rgb=(gl_FragColor.rgb+(1.-a)*mix(paper,texture2D(room,u).rgb,night))/paper;
      gl_FragColor.rgb+=(n(gl_FragCoord.xy)-.5)*(.012*night+1./255.)*step(.002,a+night); }` });

let clock = 0; let state;
function place(t, i, w, h) {
  const tall = h > w; const dt = Math.max(0, t - clock); clock = t;
  kit.keys.forEach((k) => { k.speed += -k.press * 900 * dt; k.speed *= Math.exp(-dt * 34); k.press = Math.max(-0.08, k.press + k.speed * dt); });
  const a = tall ? { pitch: 1.02, dist: 84, turn: -0.86, y: 0 } : { pitch: 0.98, dist: 35, turn: -0.1, y: 0.03 };
  const b = tall ? a : { pitch: 0.86, dist: 46, turn: -0.42, y: 0 };
  camera.aspect = w / h;
  state = smash.at(t, a.turn, camera, 3.4 + t / RATE);
  const m = state.move; const high = mix(a.pitch, b.pitch, m); const d = a.dist * (b.dist / a.dist) ** m; const jolt = state.shake * 0.35;
  kit.rig.rotation.y = mix(a.turn, b.turn, m);
  camera.position.set(0, Math.sin(high) * d, Math.cos(high) * d); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
  camera.rotateZ(Math.sin(t * 64) * jolt * 0.03);
  camera.setViewOffset(w, h, 0, (mix(a.y, b.y, m) + Math.sin(t * 79) * jolt * 0.05) * h, w, h);
  const [c, e] = disk(i, 3, 5); light.light.position.set(-9 + c * 0.6, 20 + e * 0.3, 7 + e * 0.6);
  smash.mirror.uniforms.jit.value.set((i * 0.618) % 1, (i * 0.377) % 1);
  r.toneMappingExposure = exposure(1.05, state.night);
  smash.mirror.render(r, camera, state.night); smash.fog.set(camera, state.night, state.wall + i * 0.00131, r);
}
window.cuadro = async (f, w, h, n, name, q = 0.95) => {
  studio.size(w, h); smash.mirror.size(w >> 1, h >> 1);
  await studio.shoot(scene, camera, n, (i) => place(((f + (f === TOTAL - 1 ? 0 : (i / n) * 0.45)) / FPS) * RATE, i, w, h), { bloom: 0.5, cut: 0.75, spread: 0.05 });
  Object.entries({ t: studio.sum.texture, glow: studio.gb.texture, room: rooms[h > w ? 1 : 0], night: state.night, seed: f % 97 }).forEach(([k, v]) => { print.uniforms[k].value = v; });
  studio.pass(print, null);
  return name ? save(r.domElement, name, w, h, q) : 0;
};
window.pelicula = async (w, h, n, dir, from = 0) => {
  for (let f = from; f < TOTAL; f++) { await cuadro(f, w, h, n, `${dir}/${String(f).padStart(4, '0')}.jpg`); window.va = `${dir} ${f + 1}/${TOTAL}`; }
};
r.domElement.style.cssText = 'width:100vw;height:auto';
window.TOTAL = TOTAL; window.lista = true;
