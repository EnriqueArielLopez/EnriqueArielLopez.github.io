// La entrada: apenas se abre la página está el teclado y una mano lo golpea. Con eso se arma la página, sin esperas ni carteles.
// Es una película, que cualquier máquina reproduce fluida. El 3D se prepara cuando termina, detrás del último cuadro, que es igual.
(() => {
  const root = document.documentElement;
  const box = document.querySelector('#carga');
  let finish;
  let started;
  // El teclado 3D espera esto para escribir el nombre
  window.cargaLista = new Promise((r) => { finish = r; });
  // Y esto para empezar a prepararse
  window.cargaEmpezo = new Promise((r) => { started = r; });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Sin movimiento, o entrando directo a otra sección, la página se abre de una
  if (!box || calm || (location.hash && location.hash !== '#inicio')) { box?.remove(); root.classList.remove('cargando'); started(); finish(); return; }

  const shot = box.querySelector('.c-shot');
  const film = box.querySelector('video');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const got = new Map();
  const when = (what) => { if (!got.has(what)) { let done; const p = new Promise((r) => { done = r; }); got.set(what, [p, done]); } return got.get(what); };
  addEventListener('carga', (e) => when(e.detail)[1]());
  // Si falta el código, se abre la página igual
  const broken = new Promise((r) => addEventListener('error', (e) => { if (e.target.tagName === 'SCRIPT') r(false); }, true));

  const close = () => {
    box.remove(); root.classList.remove('cargando', 'armando');
    document.querySelector('.tall')?.animate([{ opacity: 0, translate: '0 60px' }, { opacity: 1, translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
    finish();
  };
  const fade = async () => { await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.catch(() => {}); close(); };
  // Las imágenes de más abajo se bajan antes de llegar a ellas, para que no aparezcan de a poco
  const images = () => [...document.images].forEach((i) => { i.loading = 'eager'; i.decode().catch(() => {}); });

  async function play() {
    // La película tiene que estar bajada entera: así no se corta en el medio
    const whole = async () => { while (!(film.readyState >= 3 && film.buffered.length && film.buffered.end(film.buffered.length - 1) > film.duration - 0.1)) await sleep(25); return true; };
    // Con una conexión muy lenta no se hace esperar a nadie: se entra directo
    const ready = await Promise.race([Promise.all([whole(), when('codigo')[0]]).then(() => true), sleep(4000).then(() => false), broken]);
    // El primer cuadro ya tiene que estar en pantalla: si no, se pierde el comienzo
    if (!document.hidden) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const moving = ready && scrollY <= 4 && await film.play().then(() => true, () => false);
    if (!moving) { started(); images(); await fade(); return; }
    await window.cargaGolpe({ box, shot, film });
    started();
    // El último cuadro queda puesto hasta que el teclado 3D está listo debajo
    await Promise.race([when('teclado')[0], sleep(9000), broken]);
    close();
    images();
  }
  play().catch(() => { started(); close(); });
})();
