// Muestra qué hace cada herramienta: yo pido, la IA propone, yo reviso.
import { motionOff } from './motion.js';
import { keyDown, keyUp } from './sound.js';

const demos = [
  {
    file: 'Claude Code',
    ask: { kind: 'chat', text: 'Leé los precios del Excel, sumales el recargo y actualizá la tienda.' },
    answer: [
      ['done', 'Leyó precios.xlsx'],
      ['done', 'Cambió cargar_precios.py'],
      ['done', 'Corrió las pruebas'],
    ],
    check: 'Miro cada cambio y comparo algunos precios con el Excel.',
    steps: ['Le explico con palabras lo que necesito.', 'Lee el proyecto, cambia los archivos y lo prueba.', 'Miro qué tocó antes de darlo por bueno.'],
  },
  {
    file: 'Codex',
    ask: { kind: 'chat', text: '¿Este código puede leer mal algún precio?' },
    answer: [
      ['note', 'Sí. Si el precio viene con coma, falla.'],
      ['del', 'precio = float(celda)'],
      ['add', 'precio = float(celda.replace(",", "."))'],
    ],
    check: 'Pruebo con 1250,50 y ahora lo lee bien.',
    steps: ['Le paso código que ya está escrito.', 'Encuentra el error y me muestra cómo arreglarlo.', 'Pruebo el caso que fallaba.'],
  },
  {
    file: 'Copilot',
    ask: { kind: 'code', text: 'def con_recargo(precio, recargo):' },
    answer: [['ghost', '    return round(precio * (1 + recargo / 100))']],
    check: 'Pruebo con $ 1.000 y 10 % de recargo: da $ 1.100.',
    steps: ['Empiezo a escribir el código.', 'Me sugiere en gris cómo sigue. Si me sirve, lo acepto con Tab.', 'Hago la cuenta para ver si da bien.'],
  },
];

export function startAi(section) {
  const keys = [...section.querySelectorAll('.tools button')];
  const screen = section.querySelector('.ai-screen');
  const steps = [...section.querySelectorAll('.ai-steps li')];
  let run = 0;
  const line = (kind, text = '') => {
    const p = document.createElement('p');
    p.className = `ai-${kind}`;
    p.textContent = text;
    screen.append(p);
    return p;
  };
  async function play(index) {
    const mine = ++run;
    const still = motionOff();
    const wait = (ms) => (still ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
    const demo = demos[index];
    keys.forEach((k, i) => k.setAttribute('aria-pressed', String(i === index)));
    steps.forEach((s, i) => { s.querySelector('p').textContent = demo.steps[i]; s.classList.toggle('is-on', still); });
    screen.replaceChildren();
    const step = (n) => still || steps.forEach((s, i) => s.classList.toggle('is-on', i <= n));
    const ask = line(demo.ask.kind);
    ask.classList.add('is-writing');
    step(0);
    await wait(350);
    if (still) ask.textContent = demo.ask.text;
    else for (const letter of demo.ask.text) {
      if (mine !== run) return;
      ask.textContent += letter;
      await wait(letter === ' ' ? 48 : 26);
    }
    if (mine !== run) return;
    ask.classList.remove('is-writing');
    await wait(500);
    if (mine !== run) return;
    step(1);
    for (const [kind, text] of demo.answer) {
      const p = line(kind, text);
      await wait(620);
      if (mine !== run) return;
      if (kind === 'ghost') {
        const tab = document.createElement('kbd');
        tab.textContent = 'Tab';
        p.append(tab);
        await wait(1100);
        if (mine !== run) return;
        tab.classList.add('is-down');
        await wait(220);
        if (mine !== run) return;
        p.className = 'ai-code';
        tab.remove();
      }
    }
    await wait(700);
    if (mine !== run) return;
    step(2);
    line('check', demo.check);
  }
  keys.forEach((key, i) => key.addEventListener('click', () => {
    keyDown(0, 1.5);
    setTimeout(() => keyUp(0), 110);
    play(i);
  }));
  new IntersectionObserver((entries, watch) => {
    if (!entries[0].isIntersecting) return;
    watch.disconnect();
    if (!run) play(0);
  }, { threshold: 0.35 }).observe(screen);
}
