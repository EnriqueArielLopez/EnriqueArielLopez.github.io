// La pantalla de carga: a tu nombre le falta una tecla, y la que falta llega corriendo.
// Los saltos se le entregan enteros al navegador antes de armar el 3D: así siguen aunque la página esté ocupada.
// El último espera a que todo haya cargado. No usa nada más, para aparecer antes que el resto.
// Las imágenes salen de src/carga-render.js.
(() => {
  const root = document.documentElement;
  const box = document.querySelector('#carga');
  let finish;
  let started;
  // El teclado 3D espera esto para escribir el nombre
  window.cargaLista = new Promise((r) => { finish = r; });
  // Y el 3D espera esto para empezar a armarse
  window.cargaEmpezo = new Promise((r) => { started = r; });
  if (!box) { started(); finish(); return; }

  const $ = (s) => box.querySelector(s);
  const cam = $('.c-cam');
  const guy = $('.c-guy');
  const jump = $('.c-jump');
  const body = $('.c-body');
  const shade = $('.c-shade');
  const line = $('.c-line');
  const back = $('.c-bg');
  const photo = $('.c-bg img');
  const keys = [...box.querySelectorAll('.c-key')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pose = (name) => { guy.dataset.pose = name; };
  const UP = -0.9; // parada arriba de una tecla
  let rate = 1;
  let over = false;

  photo.decode().then(() => back.classList.add('on'), () => {});
  const art = new Image();
  art.src = 'assets/carga.webp';

  // Lo que se espera: tipografía, código, teclado 3D e imágenes de los proyectos
  const got = new Set();
  const waiting = [];
  const mark = (what) => { got.add(what); waiting.splice(0).forEach((f) => f()); };
  addEventListener('carga', (e) => mark(e.detail));
  document.fonts.load('500 40px Poppins', 'A').catch(() => {}).then(() => mark('letra'));
  const until = async (n) => { while (got.size < n && !over) await new Promise((r) => waiting.push(r)); };

  const run = (el, frames, ms, easing = 'linear') => {
    const a = el.animate(frames, { duration: ms, easing, fill: 'both' });
    a.playbackRate = rate;
    return a.finished.catch(() => {});
  };
  // Un clic, una tecla o el scroll apuran la historia
  const hurry = () => { rate = 3; box.getAnimations({ subtree: true }).forEach((a) => { if (a.effect.getTiming().iterations === 1) a.playbackRate = 3; }); };
  const inputs = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  inputs.forEach((t) => addEventListener(t, hurry, { passive: true }));
  // Si algo no llega, la página se abre igual
  const giveUp = () => { over = true; hurry(); mark('tiempo'); };
  setTimeout(giveUp, 8000);
  addEventListener('error', (e) => { if (e.target.tagName === 'SCRIPT') giveUp(); }, true);

  // La cámara va pegada al personaje y al final se aleja para mostrar el nombre entero
  let shot = 0;
  const view = (i) => {
    const w = innerWidth;
    const h = innerHeight;
    const k = Math.min(w * 0.5, h * 0.33);
    cam.style.fontSize = `${k}px`;
    if (i === 'todo') {
      const s = Math.min(1, (w * 0.92) / (k * 5.8));
      return `translate(${w / 2 - 2 * k * s}px, ${h * 0.6}px) scale(${s})`;
    }
    return `translate(${w / 2 - i * k}px, ${h * 0.66}px) scale(1)`;
  };
  let act = null; // la película de los primeros saltos
  const turn = () => { if (act) act.cam.effect.setKeyframes(act.shots()); else run(cam, [{ transform: view(shot) }, { transform: view(shot) }], 1); };
  addEventListener('resize', turn);

  // Arma todos los saltos desde `from` hasta la E en una sola película
  function plan(from) {
    const marks = { cam: [], guy: [], jump: [], body: [], shade: [], poses: [], keys: keys.map(() => []) };
    const fall = 'cubic-bezier(.6,0,.8,.4)';
    let t = 0;
    const at = (track, time, props, easing = 'linear') => marks[track].push([time, props, easing]);
    const x = (i) => ({ transform: `translateX(${i}em)` });
    const y = (v, turned = 0) => ({ transform: `translateY(${v}em) rotate(${turned}deg)` });
    const touch = (i, time) => {
      marks.keys[i].push([time, { transform: 'none', filter: 'brightness(.2) saturate(.5)' }, 'ease-out'], [time + 80, { transform: 'translateY(.09em)', filter: 'none' }, 'ease-out'], [time + 260, { transform: 'none', filter: 'none' }, 'linear']);
      at('body', time, { transform: 'scale(1.18,.78)' }, 'ease-out');
      at('body', time + 140, { transform: 'scale(.95,1.06)' }, 'ease-in-out');
      at('body', time + 260, { transform: 'none' });
    };
    at('cam', 0, from); at('guy', 0, x(from)); at('body', 0, { transform: 'none' });
    at('jump', 0, y(-3.8, -14), 'cubic-bezier(.5,0,.9,.6)'); at('shade', 0, { opacity: 0, transform: 'none' }, 'ease-in'); at('poses', 0, 'salto');
    t = 460;
    at('jump', t, y(UP)); at('shade', t, { opacity: 0.8, transform: 'none' }); at('poses', t, 'parado'); touch(from, t);
    for (let i = from; i < 3; i++) {
      // Cada espera dura distinto, para que no parezca un metrónomo
      const rest = t + 260 + [120, 420, 200][i];
      if (i === 1) { at('poses', rest - 330, 'parpadeo'); at('poses', rest - 200, 'parado'); }
      const up = rest + 100;
      const down = up + 430;
      at('body', rest, { transform: 'none' }, 'ease-out'); at('body', up, { transform: 'scale(1.13,.82)' }); at('body', up + 30, { transform: 'scale(.9,1.13)' }, 'ease-in'); at('body', down - 10, { transform: 'none' });
      at('poses', up, 'salto'); at('poses', down, 'parado');
      at('guy', up, x(i)); at('guy', down, x(i + 1));
      at('jump', up, y(UP), 'cubic-bezier(.2,.7,.4,1)'); at('jump', up + 206, y(UP - 0.5, 7), fall); at('jump', down, y(UP));
      at('shade', up, { opacity: 0.8, transform: 'none' }); at('shade', up + 215, { opacity: 0.2, transform: 'scale(.6)' }); at('shade', down, { opacity: 0.8, transform: 'none' });
      at('cam', rest, i, 'cubic-bezier(.6,0,.2,1)'); at('cam', down + 60, i === 2 ? 'todo' : i + 1);
      touch(i + 1, down);
      t = down;
    }
    if (from === 3) { at('cam', 300, 3, 'cubic-bezier(.6,0,.2,1)'); at('cam', 760, 'todo'); }
    // Llegó a la E y mira el hueco
    at('poses', t + 340, 'mira');
    const total = t + 420;
    const frames = (list, fn = (p) => p) => {
      const all = [...list];
      if (all.at(-1)[0] < total) all.push([total, all.at(-1)[1], 'linear']);
      if (all[0][0] > 0) all.unshift([0, all[0][1], 'linear']);
      return all.map(([time, p, easing]) => ({ offset: time / total, easing, ...fn(p) }));
    };
    const shots = () => frames(marks.cam, (i) => ({ transform: view(i) }));
    const play = (el, k) => { const a = el.animate(k, { duration: total, fill: 'both' }); a.playbackRate = rate; return a; };
    const list = [play(guy, frames(marks.guy)), play(jump, frames(marks.jump)), play(body, frames(marks.body)), play(shade, frames(marks.shade))];
    marks.keys.forEach((k, i) => { if (k.length) list.push(play(keys[i], frames(k))); });
    const faces = ['parado', 'parpadeo', 'salto', 'mira'].map((name) => play($(`.${name}`), frames(marks.poses.map(([time, p]) => [time, p, 'step-end']), (p) => ({ opacity: p === name ? 1 : 0 }))));
    act = { cam: play(cam, shots()), shots };
    const every = [...list, ...faces, act.cam];
    return {
      quick: () => every.forEach((a) => { a.playbackRate = Math.max(a.playbackRate, 1.8); }),
      done: Promise.all(every.map((a) => a.finished)).catch(() => {}).then(() => {
        pose('mira');
        shot = 'todo';
        act = null;
        turn();
        keys.forEach((k) => k.classList.add('on'));
        faces.forEach((a) => a.cancel());
      }),
    };
  }
  async function hop(from, to, { ms = 430, high = 0.5, end = UP } = {}) {
    await run(body, [{ transform: 'none' }, { transform: 'scale(1.13,.82)' }], 100, 'ease-out');
    pose('salto');
    run(body, [{ transform: 'scale(.9,1.13)' }, { transform: 'none' }], ms, 'ease-in');
    run(guy, [{ transform: `translateX(${from}em)` }, { transform: `translateX(${to}em)` }], ms);
    run(shade, [{ opacity: 0.8, transform: 'none' }, { opacity: 0.2, transform: 'scale(.6)', offset: 0.5 }, { opacity: end ? 0.8 : 0, transform: 'none' }], ms);
    await run(jump, [
      { transform: `translateY(${UP}em) rotate(0)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translateY(${UP - high}em) rotate(7deg)`, offset: 0.48, easing: 'cubic-bezier(.6,0,.8,.4)' },
      { transform: `translateY(${end}em) rotate(0)` },
    ], ms);
  }

  // El verde de la tecla llena la pantalla y se achica hasta ser la etiqueta de la portada
  const sheet = document.createElement('div');
  sheet.className = 'c-sheet';
  const cover = () => { const size = Math.ceil(Math.hypot(innerWidth, innerHeight) * 1.1); sheet.style.width = sheet.style.height = `${size}px`; return size; };
  async function open() {
    const tag = document.querySelector('.tag');
    const k = $('.letra').getBoundingClientRect();
    const r = tag?.getBoundingClientRect();
    const seen = r && r.bottom > 0 && r.top < innerHeight;
    const w = seen ? tag.offsetWidth : 200;
    const h = seen ? tag.offsetHeight : 40;
    const cx = seen ? r.left + r.width / 2 : innerWidth / 2;
    const cy = seen ? r.top + r.height / 2 : innerHeight / 2;
    // Nace del tamaño de la pantalla y solo se achica: agrandarlo obliga al navegador a redibujarlo enorme
    const size = cover();
    Object.assign(sheet.style, { width: `${size}px`, height: `${size}px`, left: `${cx - size / 2}px`, top: `${cy - size / 2}px` });
    const full = `translate(${innerWidth / 2 - cx}px, ${innerHeight / 2 - cy}px) rotate(-4.5deg) scale(1, 1)`;
    const small = `translate(0px, 0px) rotate(-4.5deg) scale(${w / size}, ${h / size})`;
    await run(sheet, [
      { opacity: 0, transform: `translate(${k.left + k.width / 2 - cx}px, ${k.top + k.height * 0.36 - cy}px) rotate(0deg) scale(${(k.width * 0.4) / size}, ${(k.width * 0.26) / size})` },
      { opacity: 1, offset: 0.12 },
      { opacity: 1, transform: full },
    ], 430, 'cubic-bezier(.7,0,.3,1)');
    if (tag) tag.style.animation = 'none';
    box.remove();
    root.classList.remove('cargando');
    finish();
    if (seen) await run(sheet, [{ transform: full }, { transform: small }], 720, 'cubic-bezier(.76,0,.18,1)');
    else await run(sheet, [{ transform: full }, { transform: `translateY(-${innerHeight * 1.6}px) ${full}` }], 600, 'cubic-bezier(.76,0,.24,1)');
    sheet.remove();
  }

  async function play() {
    // Sin el dibujo no hay historia, pero tampoco se lo espera para siempre
    await Promise.race([art.decode().catch(() => {}), sleep(2500)]);
    box.classList.add('is-on');
    if (calm) {
      started();
      // Con movimiento reducido el nombre ya está completo y la pantalla solo se va
      keys.forEach((k) => k.classList.add('on'));
      cam.style.transform = view('todo');
      guy.style.transform = 'translateX(4em)';
      jump.style.transform = 'none';
      pose('letra');
      line.textContent = 'Ya casi está.';
      await until(4);
      box.remove();
      root.classList.remove('cargando');
      finish();
      return;
    }
    let again = false;
    try { again = sessionStorage.getItem('carga') === '1'; sessionStorage.setItem('carga', '1'); } catch { /* sin permiso para guardar */ }
    if (again) rate = Math.max(rate, 1.7);
    const late = setTimeout(() => { line.textContent = 'Perdón, se me hizo tarde.'; }, 5500);
    // El túnel se acerca despacio a la luz
    run(photo, [{ transform: 'scale(1.02)' }, { transform: 'scale(1.32)' }], 9000, 'cubic-bezier(.2,.4,.6,1)');
    // Si ya la viste en esta visita, arranca en la última tecla
    const from = again ? 3 : 0;
    for (let i = 0; i < from; i++) keys[i].classList.add('on');
    guy.classList.add('here');
    const first = plan(from);
    // Dos cuadros después la película ya está en marcha y el 3D puede ocupar la página
    requestAnimationFrame(() => requestAnimationFrame(started));
    setTimeout(started, 200);
    until(4).then(first.quick);
    await first.done;
    // Ya queda dibujado, invisible, para que después no se trabe
    cover();
    document.body.append(sheet);
    await until(4);
    clearTimeout(late);
    await hop(3, 4, { ms: 560, high: 0.7, end: 0 });
    pose('adentro');
    line.textContent = 'Ahora sí.';
    keys.forEach((k) => run(k, [{ transform: 'none' }, { transform: 'translateY(.05em)', offset: 0.35 }, { transform: 'none' }], 240, 'ease-out'));
    await run(jump, [{ transform: 'translateY(.1em)' }, { transform: 'translateY(-.03em)', offset: 0.6 }, { transform: 'none' }], 240, 'ease-out');
    await sleep(60 / rate);
    pose('guino');
    await sleep(340 / rate);
    // La carita se vuelve letra y el nombre queda completo
    pose('letra');
    await sleep(200 / rate);
    await open();
  }
  play().catch(() => { started(); sheet.remove(); box.remove(); root.classList.remove('cargando'); finish(); }).then(() => {
    inputs.forEach((t) => removeEventListener(t, hurry));
    removeEventListener('resize', turn);
  });
})();
