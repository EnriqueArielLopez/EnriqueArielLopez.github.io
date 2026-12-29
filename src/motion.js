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
