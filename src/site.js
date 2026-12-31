import { setupMotionButton, motionOff } from './motion.js';
import { startKeyboard } from './keyboard.js';
import { startShowcase } from './showcase.js';
import { startAi } from './ia.js';
import { enter } from './entrada.js';
import { soundOn, setSound, onSoundChange, wake, tick } from './sound.js';

const $ = (selector) => document.querySelector(selector);
// Le avisa a la pantalla de carga (js/carga.js) qué ya está listo
const ready = (what) => dispatchEvent(new CustomEvent('carga', { detail: what }));
window.cargaGolpe = enter;
ready('codigo');
const phone = matchMedia('(max-width: 1100px) and (orientation: portrait)');

setupMotionButton($('#motion'));

const sound = $('#sonido');
const syncSound = () => {
  sound.setAttribute('aria-pressed', String(soundOn()));
  sound.querySelector('span').textContent = soundOn() ? 'Sonido' : 'Sin sonido';
};
onSoundChange(syncSound);
syncSound();
sound.addEventListener('click', () => { setSound(!soundOn()); setTimeout(tick, 60); });
// En el celular el permiso para sonar llega al levantar el dedo, no al apoyarlo
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(type, wake, { passive: true });
addEventListener('keydown', wake);
// Si ya empezó a escribir, la barra espaciadora escribe en vez de bajar la página
addEventListener('keydown', (e) => { if (e.code === 'Space' && text && scrollY < innerHeight / 2 && e.target === document.body) e.preventDefault(); });
document.addEventListener('click', (event) => { if (event.target.closest('a, button') && !event.target.closest('#sonido, .tools')) tick(); });

// Las letras se imprimen sobre las teclas: primero tiene que estar la tipografía
const written = $('#escrito');
let text = '';
function type(key) {
  if (key === 'Backspace') text = text.slice(0, -1);
  else if (key.length === 1) text = (text + key).slice(phone.matches ? -20 : -34);
  else return;
  written.textContent = text || 'Escribí algo, el teclado suena.';
}
// Preparar el 3D ocupa toda la placa de video: espera a que termine la película de entrada
const go = window.cargaEmpezo || Promise.resolve();
const first = Promise.race([document.fonts.load('500 60px Poppins', 'A'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(() => go).then(async () => {
  const section = $('.desk');
  // Sin WebGL la página se lee igual
  try { await startKeyboard({ section, canvas: section.querySelector('canvas'), onType: type }); } catch (error) { console.warn('Sin 3D:', error.message); section.classList.add('no-3d'); }
  ready('teclado');
});

first.then(() => startShowcase($('.show'))).catch((error) => { console.warn('Sin 3D:', error.message); $('.show').classList.remove('is-live'); }).then(() => ready('proyectos'));

startAi($('#ia'));

// La palabra vertical avanza con el scroll
const tall = $('.tall div');
const slide = () => { if (!motionOff()) {
  // En el celular la palabra va acostada y avanza de costado
  const flat = phone.matches;
  const loop = (flat ? tall.scrollWidth : tall.scrollHeight) / 6;
  tall.style.transform = `translate${flat ? 'X' : 'Y'}(${-((scrollY * 0.45) % loop)}px)`;
} };
addEventListener('scroll', slide, { passive: true });

const menu = $('#menu');
$('#abrir-menu').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', (event) => { if (event.target === menu || event.target.closest('a, button')) menu.close(); });

const answer = $('.know-answer');
const skills = [...document.querySelectorAll('.know li button')];
// En el celular la respuesta se abre abajo de lo que tocaste; en la compu queda fija al costado
const grid = $('.know-grid');
const stacked = matchMedia('(max-width: 760px)');
const place = (button) => { if (stacked.matches) button.after(answer); else grid.prepend(answer); };
stacked.addEventListener('change', () => place(skills.find((b) => b.getAttribute('aria-pressed') === 'true')));
function pick(button) {
  if (button.getAttribute('aria-pressed') === 'true') return;
  skills.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  answer.querySelector('strong').textContent = button.firstElementChild.textContent;
  answer.querySelector('p').textContent = button.dataset.use;
  place(button);
  const link = answer.querySelector('a');
  link.hidden = !button.dataset.href;
  if (button.dataset.href) { link.href = button.dataset.href; link.textContent = button.dataset.link; }
}
skills.forEach((b) => { b.addEventListener('click', () => pick(b)); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { pick(b); tick(); } }); });
pick(skills[0]);

$('#copiar').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  try { await navigator.clipboard.writeText('ariellopez2097@gmail.com'); button.textContent = 'Mail copiado'; } catch { button.textContent = 'No se pudo copiar'; }
  setTimeout(() => { button.textContent = 'Copiar mail'; }, 3000);
});
