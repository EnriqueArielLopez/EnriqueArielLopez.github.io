// Una sola fuente de verdad para el movimiento: sistema + botón de la página.
const system = matchMedia('(prefers-reduced-motion: reduce)');
const listeners = new Set();
let paused = false;

export const motionOff = () => paused || system.matches;
export const onMotionChange = (fn) => listeners.add(fn);

function publish() {
  document.documentElement.dataset.motion = motionOff() ? 'off' : 'on';
  listeners.forEach((fn) => fn());
}
system.addEventListener('change', publish);

export function setupMotionButton(button) {
  const sync = () => {
    button.setAttribute('aria-pressed', String(motionOff()));
    button.textContent = motionOff() ? 'Activar movimiento' : 'Pausar movimiento';
    button.disabled = system.matches;
  };
  button.addEventListener('click', () => { paused = !paused; publish(); });
  onMotionChange(sync);
  publish();
}

// Compila sin frenar la página, dibuja una vez y espera a que la placa de video termine de verdad
export async function warm(renderer, scene, camera) {
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const limit = performance.now() + 4000;
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() < limit) await new Promise((r) => setTimeout(r, 30));
}

// Encuadra un objeto en el lugar libre de la pantalla: lo acerca hasta que entra y lo centra.
// `place(dist)` ubica la cámara; `points` son las esquinas del objeto en el mundo.
export function fit(camera, points, w, h, top, bottom, place, start) {
  const wide = 1.84;
  const tall = (2 * (bottom - top)) / h;
  let dist = start;
  let box;
  camera.clearViewOffset();
  for (let i = 0; i < 4; i++) {
    place(dist);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    box = [9, -9, 9, -9];
    for (const p of points) {
      const v = p.clone().project(camera);
      box = [Math.min(box[0], v.x), Math.max(box[1], v.x), Math.min(box[2], v.y), Math.max(box[3], v.y)];
    }
    if (i < 3) dist *= Math.max((box[1] - box[0]) / wide, (box[3] - box[2]) / tall);
  }
  camera.setViewOffset(w, h, ((box[0] + box[1]) / 4) * w, ((1 - (box[2] + box[3]) / 2) / 2) * h - (top + bottom) / 2, w, h);
  return dist;
}

// Corre un bucle solo con el elemento a la vista, la pestaña activa y el movimiento permitido
export function whileVisible(element, frame, still) {
  let visible = false;
  let id = 0;
  const loop = (now) => { frame(now); id = requestAnimationFrame(loop); };
  const update = () => {
    cancelAnimationFrame(id);
    id = 0;
    if (motionOff()) { still?.(); return; }
    if (visible && !document.hidden) id = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(element);
  document.addEventListener('visibilitychange', update);
  onMotionChange(update);
}
