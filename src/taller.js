// Cámara de estudio: suma muchas tomas con la luz, el lente y el tiempo apenas corridos.
// De ahí salen sombras suaves de verdad, desenfoque de lente y movimiento.
import * as THREE from 'three';

export const halton = (i, b) => { let f = 1; let r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const disk = (i, a = 2, b = 3) => { const r = Math.sqrt(halton(i + 1, a)); const t = 2 * Math.PI * halton(i + 1, b); return [r * Math.cos(t), r * Math.sin(t)]; };
export function seeded(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const stage = new THREE.Scene(); stage.add(quad);
const add = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, k: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor=min(texture2D(t,u),vec4(40.))*k; }',
});
const develop = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, glow: { value: null }, bloom: { value: 0 }, grain: { value: 0 }, edge: { value: 0 }, seed: { value: 0 } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform sampler2D glow; uniform float bloom, grain, edge, seed;
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453); }
    void main(){ vec4 c=texture2D(t,u); c.rgb+=texture2D(glow,u).rgb*bloom;
      vec2 q=(u-.5)*1.25; c.rgb*=mix(1.,smoothstep(1.,.25,length(q)),edge);
      gl_FragColor=c;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(n(gl_FragCoord.xy)-.5)*(grain+1./255.); }`,
});
const blur = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 d; uniform float cut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-24;i<=24;i++){ float f=float(i)/24.; float g=exp(-f*f*4.); s+=max(texture2D(t,u+d*f).rgb-cut,0.)*g; w+=g; } gl_FragColor=vec4(s/w,1.); }',
});

export class Studio {
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NeutralToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    document.body.append(this.r.domElement);
  }
  size(w, h) {
    if (this.w === w && this.h === h) return;
    this.one?.dispose(); this.sum?.dispose(); this.ga?.dispose(); this.gb?.dispose();
    this.w = w; this.h = h;
    this.r.setPixelRatio(1); this.r.setSize(w, h, false);
    this.one = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const small = { type: THREE.HalfFloatType, depthBuffer: false };
    this.ga = new THREE.WebGLRenderTarget(w >> 2, h >> 2, small); this.gb = new THREE.WebGLRenderTarget(w >> 2, h >> 2, small);
  }
  pass(mat, target) { quad.material = mat; this.r.setRenderTarget(target); this.r.render(stage, flat); }
  /** each(i, n) acomoda luces, cámara y tiempo antes de cada toma. */
  async shoot(scene, camera, n, each, { bloom = 0, cut = 1, spread = 0.06, grain = 0.012, edge = 0, seed = 0, breathe = 0 } = {}) {
    const { r } = this;
    r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear();
    r.autoClear = true;
    for (let i = 0; i < n; i++) {
      each(i, n);
      // Un corrimiento de menos de un píxel por toma: bordes limpios
      const v = camera.view?.enabled ? { ...camera.view } : null;
      const jx = halton(i + 1, 5) - 0.5; const jy = halton(i + 1, 7) - 0.5;
      if (v) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX + (jx * v.width) / this.w, v.offsetY + (jy * v.height) / this.h, v.width, v.height);
      else camera.setViewOffset(this.w, this.h, jx, jy, this.w, this.h);
      r.setRenderTarget(this.one); r.render(scene, camera);
      if (v) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height); else camera.clearViewOffset();
      add.uniforms.t.value = this.one.texture; add.uniforms.k.value = 1 / n;
      r.autoClear = false; this.pass(add, this.sum); r.autoClear = true;
      if (breathe && i % breathe === breathe - 1) await new Promise((k) => setTimeout(k));
    }
    if (bloom) {
      blur.uniforms.t.value = this.sum.texture; blur.uniforms.cut.value = cut; blur.uniforms.d.value.set(spread * this.h / this.w, 0); this.pass(blur, this.ga);
      blur.uniforms.t.value = this.ga.texture; blur.uniforms.cut.value = 0; blur.uniforms.d.value.set(0, spread); this.pass(blur, this.gb);
    }
    Object.assign(develop.uniforms.t, { value: this.sum.texture }); develop.uniforms.glow.value = this.gb.texture;
    for (const [k, value] of Object.entries({ bloom, grain, edge, seed })) develop.uniforms[k].value = value;
    this.pass(develop, null);
    return r.domElement;
  }
}
/** Mueve la cámara dentro del lente sin perder de vista el punto enfocado. */
export function lens(camera, eye, focus, radius, i) {
  const [a, b] = disk(i);
  camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(focus); camera.updateMatrixWorld();
  if (!radius) return;
  // Corrimiento con el plano de foco fijo: se inclina la mirada hacia el mismo punto
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  camera.position.addScaledVector(right, a * radius).addScaledVector(up, b * radius);
  camera.lookAt(focus); camera.updateMatrixWorld();
}
export async function save(source, name, w, h, quality, crop) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (crop) g.drawImage(source, ...crop, 0, 0, w, h); else g.drawImage(source, 0, 0, w, h);
  const blob = await new Promise((k) => c.toBlob(k, name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', quality));
  await fetch(`/${name}`, { method: 'POST', body: blob });
  return Math.round(blob.size / 1024);
}
