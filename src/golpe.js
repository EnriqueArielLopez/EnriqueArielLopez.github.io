// El golpe: una mano pega en el teclado, se desarma, se prende la luz y las piezas vuelven a su lugar. Con esto se fabrica la película (golpe-render.js).
import * as THREE from 'three';
import { buildFog, buildMirror, buildPlant, seeded, wind, NOISE } from './piezas.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const part = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t) => 1 - (1 - t) ** 3;
const mix = (a, b, t) => a + (b - a) * t;

export const HIT = 0.74; // cuándo toca el teclado, en segundos
// Después del golpe el tiempo se frena: las piezas quedan casi suspendidas
const slow = (t) => { if (t <= 0.09) return Math.max(0, t); const u = t - 0.09; return u < 0.2 ? 0.09 + u - 2 * u * u : 0.21 + 0.2 * (u - 0.2); };

/** Prepara todo lo que solo se usa durante el golpe. `kit` son las piezas de buildKeyboard. */
export async function buildSmash({ scene, kit, light, renderer, hand }) {
  hand.elbow.userData.arm = true;
  scene.add(hand.elbow);
  const plant = buildPlant(scene);
  const mirror = buildMirror(scene, 960, 540);
  const fog = buildFog(scene);
  const random = seeded(2027);
  const center = new THREE.Vector3(0.6, 0.7, 0.2);
  const pieces = kit.keys.map((k, i) => {
    const home = new THREE.Vector3(k.x, 0.72, k.z);
    const away = home.clone().sub(center); const far = away.length(); away.y = 0; away.normalize();
    const push = 1 / (1 + far * 0.09);
    return {
      k, i, home, far, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), turns: 5 + random() * 11,
      speed: new THREE.Vector3(away.x * (7 + random() * 13) + (random() - 0.5) * 7, (17 + random() * 19) * push + 3, away.z * (6 + random() * 9) + (random() - 0.4) * 9),
      wait: 0.92 + (0.62 * (k.x + 8)) / 16 + random() * 0.14,
      down: new THREE.Vector3((random() - 0.5) * 9, 6 + random() * 9, (random() - 0.5) * 7), landed: false,
    };
  });
  const v = new THREE.Vector3(); const q = new THREE.Quaternion(); const still = new THREE.Quaternion(); const m = new THREE.Matrix4(); const one = new THREE.Vector3(1, 1, 1); const h = new THREE.Vector3();

  // Chispas y polvo: toda la cuenta la hace la placa de video
  const COUNT = 420; const seed = new Float32Array(COUNT * 4).map(() => random());
  const dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3)); dust.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const uniforms = { t: { value: 0 }, wall: { value: 0 }, px: { value: 1 }, k: { value: 0 } };
  const sparks = new THREE.Points(dust, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 seed; uniform float t,wall,px; varying vec3 c; varying float soft; ${NOISE}
      void main(){ float a=seed.x*6.2832; float hot=step(.62,seed.w); float sp=mix(3.,17.,seed.y*seed.y)*mix(.6,1.25,hot);
        vec3 p=vec3(.6+(seed.z-.5)*9.,.6,.2+(seed.w-.5)*3.); vec3 d=vec3(cos(a)*sp,mix(3.,15.,seed.z),sin(a)*sp*.7);
        p+=d*(1.-exp(-t*3.2))/3.2*1.6; p.y-=mix(1.2,9.,hot)*t*t;
        p+=(vec3(vn(p.xz*.35+wall),vn(p.zx*.4-wall*.7),vn(p.xy*.35+wall*.6))-.5)*t*4.;
        vec4 e=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; gl_PointSize=px*mix(.09+seed.y*.16,.05+seed.y*.05,hot)/-e.z;
        c=mix(vec3(.85,.72,.55)*.32,vec3(1.5,2.2,.25),hot)*exp(-t*mix(1.6,2.6,hot)); soft=hot; }`,
    fragmentShader: `varying vec3 c; varying float soft; uniform float k; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=mix(smoothstep(1.,0.,r)*.6,smoothstep(1.,.35,r),soft); gl_FragColor=vec4(c*a*k,0.); }`,
  }));
  sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);

  return {
    hand, plant, mirror, fog,
    /** Acomoda todo para el segundo `t` desde que arrancó. Devuelve cuánta noche queda, cuánto avanzó la cámara y cuánto tiembla. */
    at(t, turn, camera, wall) {
      const s = slow(t - HIT); const after = t - HIT;
      // El brazo entra levantado, toma impulso, baja de golpe y se va
      const come = out(part(t, 0, 0.5)); const load = smooth(part(t, 0.3, 0.6)); const fall = part(t, 0.62, HIT) ** 2.2; const leave = smooth(part(after, 0.2, 0.85));
      const lift = mix(0.1 + load * 0.15, -0.13, fall) + leave * 0.55;
      const yaw = turn * 0.5;
      hand.elbow.visible = t > 0 && leave < 1;
      hand.elbow.position.set(0.9, 4.15 + (1 - come) * 3 + leave * 5, 17.3 + (1 - come) * 20 + (1 - fall) * 3.4 + leave * 24).applyAxisAngle(v.set(0, 1, 0), yaw);
      hand.elbow.rotation.set(lift, yaw, (1 - fall) * -0.12, 'YXZ');
      // Los dedos: sueltos al subir, abiertos al pegar
      if (after < 0) hand.pose('Relaxed', 'Open', 0.55 + 0.45 * smooth(part(t, 0.42, HIT))); else hand.pose('Open', 'Relaxed', smooth(part(after, 0.12, 0.55)));

      const air = after > 0;
      pieces.forEach((p) => {
        const mesh = p.k.mesh; const back = inOut(part(after, p.wait, p.wait + 0.46));
        if (!air || back >= 1) {
          mesh.position.copy(p.home); mesh.quaternion.copy(still);
          if (air && !p.landed) { p.landed = true; p.k.press = 0.85; p.k.speed = 0; }
          mesh.position.y -= p.k.press * 0.24;
        } else {
          const blow = wind(p.home.x * 2.4, p.home.z * 3, wall * 1.6) * Math.min(1, after * 1.6);
          h.copy(p.speed).multiplyScalar(s).add(p.home); h.y -= 14 * s * s; h.x += blow * 1.3; h.y += blow * 0.35;
          mesh.position.lerpVectors(h, p.home, back);
          q.setFromAxisAngle(p.spin, p.turns * s + blow * 0.25); mesh.quaternion.slerpQuaternions(q, still, back);
        }
        // Los interruptores saltan menos y vuelven antes
        const home = inOut(part(after, p.wait - 0.42, p.wait - 0.02));
        if (air && home < 1) { h.copy(p.down).multiplyScalar(s * 0.8); v.set(p.k.x, 0.24, p.k.z).addScaledVector(h, 1 - home); q.setFromAxisAngle(p.spin, p.turns * 0.7 * s); q.slerp(still, home); kit.setSwitch(p.i, m.compose(v, q, one)); p.moved = true; } else if (p.moved || !air) { kit.setSwitch(p.i); p.moved = false; }
      });
      const low = air ? 1 - inOut(part(after, 0.5, 1)) : 0;
      kit.plate.position.y = s * 9 * low; kit.plate.rotation.set(s * 1.2 * low, 0, s * -0.7 * low);
      kit.base.position.y = s * 3.4 * low; kit.base.rotation.set(s * -0.5 * low, 0, s * 0.32 * low);

      sparks.visible = air && after < 2; uniforms.t.value = Math.max(0, after) * 0.75; uniforms.wall.value = wall; uniforms.px.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)) * camera.zoom;
      const night = 1 - smooth(part(after, 0.1, 0.75)); uniforms.k.value = 1.4;
      light.night(night); kit.lights(night); plant.sway(wall, 1 + Math.max(0, 1 - Math.abs(after - 0.25) * 2.5) * (air ? 1.6 : 0)); plant.mesh.visible = night > 0.02 && come < 1; plant.mesh.position.set(-9 * come * come, 0, 0);
      return { night, wall, move: inOut(part(after, 0.3, 1.45)), shake: air ? Math.exp(-after * 9) : 0 };
    },
  };
}
