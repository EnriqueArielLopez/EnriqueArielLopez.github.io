// La entrada: mientras pasa la película del golpe, la página se arma detrás y el teclado viaja hasta su lugar en la portada.
import * as THREE from 'three';
import { fit } from './motion.js';
import { land, thud } from './sound.js';

const RATE = 1.4; // la película pasa el golpe a esta velocidad (golpe-render.js)
const HIT = 0.74 / RATE;

/** Cuánto hay que correr y achicar la película para que su último cuadro caiga justo sobre el teclado 3D de la portada. */
function landing(w, h) {
  const narrow = w <= 1100 && h > w;
  if (!narrow) return { x: 0.225 * w, y: 0.225 * h, size: 1 / Math.max(1, 1.5 / (w / h)) };
  // En el celular el teclado entra entero debajo del texto, con la misma cuenta que usa keyboard.js
  const camera = new THREE.PerspectiveCamera(22, w / h, 1, 200);
  const points = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [-0.9, 1.05].map((y) => new THREE.Vector3(x * 7.95, y, z * 2.95).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.86))));
  const top = document.querySelector('.typed').getBoundingClientRect().bottom - document.querySelector('.desk').getBoundingClientRect().top + 18;
  const dist = fit(camera, points, w, h, top, Math.max(top + 150, h - 26), (d) => { camera.position.set(0, Math.sin(1.02) * d, Math.cos(1.02) * d); camera.lookAt(0, 0, 0); }, 80);
  return { x: -camera.view.offsetX, y: -camera.view.offsetY, size: 84 / dist };
}

/** Lo llama la pantalla de carga (js/carga.js) apenas la película empieza a moverse. Termina cuando quedó todo en su lugar. */
export function enter({ box, shot, film }) {
  const stage = document.querySelector('.stage'); const w = stage.clientWidth; const h = stage.clientHeight;
  const to = landing(w, h);
  return new Promise((end) => {
    const hit = () => {
      const after = film.currentTime - HIT;
      thud();
      const page = assemblePage(w * 0.52, h * 0.44, RATE);
      box.style.background = 'none';
      document.documentElement.classList.add('armando');
      const move = shot.animate([{ transform: 'none' }, { transform: `translate(${to.x}px, ${to.y - (box.clientHeight - h) / 2}px) scale(${(h * to.size) / shot.offsetHeight})` }], { duration: 1000 / RATE, delay: Math.max(0, 0.5 / RATE - after) * 1000, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'both' });
      // Las teclas caen de izquierda a derecha
      for (let i = 0; i < 14; i++) setTimeout(land, (1.4 / RATE - after + i * 0.034) * 1000, i / 7 - 1);
      const over = new Promise((r) => { film.addEventListener('ended', r, { once: true }); if (film.ended) r(); });
      Promise.all([page.done, move.finished, over]).then(end, end);
    };
    const wait = () => { if (film.currentTime >= HIT || film.ended) hit(); else requestAnimationFrame(wait); };
    wait();
  });
}

/** La página se arma: cada parte sale despedida del golpe y cae en su lugar. */
function assemblePage(x, y, rate = 1) {
  const title = document.querySelector('.hero h1'); const plain = title.innerHTML;
  // El título vuela palabra por palabra; al terminar queda como estaba
  title.innerHTML = plain.split(' ').map((w) => `<span style="display:inline-block">${w}</span>`).join(' ');
  const list = [document.querySelector('.tag'), ...title.children, document.querySelector('.hero > p:not(.tag):not(.typed)'), document.querySelector('.typed'), document.querySelector('.top')].filter(Boolean);
  document.querySelector('.tag').style.animation = 'none';
  let seed = 9; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const all = list.map((el, i) => {
    const r = el.getBoundingClientRect(); const dx = x - (r.left + r.width / 2); const dy = y - (r.top + r.height / 2); const turn = (random() - 0.5) * 70; const big = r.width > innerWidth * 0.6;
    const end = getComputedStyle(el).transform; const own = end === 'none' ? '' : ` ${end}`; const lift = (random() - 0.5) * innerHeight * 0.35;
    const a = el.animate(big
      ? [{ opacity: 0, transform: `translate(${dx * 0.12}px, ${el.matches('.top') ? -140 : 0}px)${own}` }, { opacity: 1, transform: `translate(0px, 0px)${own}` }]
      : [{ opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(.15)${own}` }, { opacity: 1, offset: 0.25 }, { transform: `translate(${dx * 0.42}px, ${dy * 0.42 + lift}px) rotate(${turn * 0.7}deg) scale(1.12)${own}`, offset: 0.45, easing: 'cubic-bezier(.6,0,.15,1)' }, { opacity: 1, transform: `translate(0px, 0px) rotate(0deg) scale(1)${own}` }],
    { duration: big ? 800 : 1150, delay: (big ? 750 : 60) + i * 48, fill: 'backwards', easing: big ? 'cubic-bezier(.16,1,.3,1)' : 'linear' });
    a.playbackRate = rate;
    return a;
  });
  return { all, done: Promise.all(all.map((a) => a.finished)).catch(() => {}).then(() => { title.innerHTML = plain; }) };
}
