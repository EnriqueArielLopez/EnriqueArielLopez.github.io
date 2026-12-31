// Teclado sintetizado en el momento. No hay archivos de audio.
let ctx;
let air;
let rub;
let out;
let takes;
let on = globalThis.localStorage?.getItem('sonido') !== 'no';
const listeners = new Set();

export const soundOn = () => on;
export const onSoundChange = (fn) => listeners.add(fn);
export function setSound(value) {
  on = value;
  localStorage.setItem('sonido', on ? 'si' : 'no');
  if (on) wake(); else if (ctx) out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  listeners.forEach((fn) => fn(on));
}

// Un teclado común de computadora. Cada tecla son dos o tres golpecitos: cuándo empieza (ms), cuánto tarda en apagarse (ms)
// y qué fuerza tiene cada zona, de grave a agudo [Hz, dB]. Las proporciones salen de medir un teclado real.
const HIT = [[330, -37], [460, -33], [670, -24], [980, -15], [1470, -5], [2200, 0], [3290, -8], [4900, -30], [7350, -27], [11200, -14]];
const PARTS = {
  key: { long: 0.26, level: 0.62, hits: [
    { at: 0, fall: 5, gain: -13, zones: [[670, -20], [980, -13], [1470, -6], [2200, 0], [3290, -4], [4900, -12], [7350, -7], [11200, -4]] },
    { at: 10, fall: 10, gain: 0, zones: HIT },
    { at: 21, fall: 30, gain: -10, zones: HIT },
  ] },
  space: { long: 0.3, level: 0.66, hits: [
    { at: 0, fall: 6, gain: -13, zones: [[670, -14], [980, -8], [1470, -3], [2200, 0], [3290, -5], [11200, -8]] },
    { at: 12, fall: 13, gain: 0, zones: [[250, -20], [460, -14], [670, -8], [980, -3], [1470, 0], [2200, -2], [3290, -9], [4900, -20], [11200, -18]] },
    { at: 24, fall: 34, gain: -10, zones: HIT },
  ] },
  // Una pieza que se suelta del teclado: encastre de plástico y un segundo toque cuando queda libre
  piece: { long: 0.3, level: 0.5, hits: [
    { at: 0, fall: 5, gain: -7, zones: [[980, -5], [1470, 0], [2200, -2], [3290, -5], [4900, -12]] },
    { at: 13, fall: 16, gain: 0, zones: [[250, -15], [460, -8], [670, -3], [980, 0], [1470, -3], [2200, -7], [3290, -13]] },
    { at: 41, fall: 26, gain: -11, zones: [[460, -7], [670, -3], [980, 0], [1470, -4], [2200, -8]] },
  ] },
  up: { long: 0.18, level: 0.24, hits: [
    { at: 0, fall: 6, gain: 0, zones: [[670, -17], [980, -10], [1470, -4], [2200, 0], [3290, -3], [4900, -13], [7350, -11], [11200, -7]] },
    { at: 9, fall: 22, gain: -8, zones: HIT },
  ] },
};

/** Dibuja la onda de una tecla con ruido filtrado por zonas. Cada toma sale apenas distinta. */
export function render(name, rate, random = Math.random) {
  const { long, level, hits } = PARTS[name];
  const data = new Float32Array(Math.ceil(rate * long));
  const vary = (n, by) => n * (1 + (random() * 2 - 1) * by);
  const rise = rate * 0.0012;
  for (const { at, fall, gain, zones } of hits) {
    const start = Math.floor((rate * vary(at, 0.12)) / 1000);
    for (const [hz, db] of zones) {
      // Pasabanda de dos polos, apenas corrido en cada toma
      const w = (2 * Math.PI * vary(hz, 0.05)) / rate, alpha = Math.sin(w) / 8;
      const g = 10 ** ((db + gain + (random() * 2 - 1) * 1.5) / 20) / Math.sqrt(alpha);
      const a1 = -2 * Math.cos(w), a2 = 1 - alpha, a0 = 1 + alpha;
      // Los agudos se apagan antes
      const last = (rate * fall * (hz > 4000 ? 0.65 : 1)) / 1000;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = start - 200; i < data.length; i++) {
        const x = random() * 2 - 1;
        const y = (alpha * x - alpha * x2 - a1 * y1 - a2 * y2) / a0;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        const s = i - start;
        if (s >= 0) data[i] += y * g * Math.exp(-s / last) * Math.min(1, s / rise);
      }
    }
  }
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const tail = Math.floor(rate * 0.01);
  for (let i = 0; i < data.length; i++) data[i] *= (level / peak) * Math.min(1, (data.length - 1 - i) / tail);
  return data;
}

// El navegador solo deja sonar después de un gesto de la persona
export function wake() {
  if (!on) return;
  if (!ctx) build();
  // En iPhone también puede quedar "interrupted", por ejemplo después de una llamada
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  out.gain.setTargetAtTime(1, ctx.currentTime, 0.01);
}

/** El ambiente: recibe el sonido seco y devuelve el eco de la pieza. */
export function makeRoom(ctx) {
  const rate = ctx.sampleRate;
  // Una pieza alrededor del escritorio: sin esto cada tecla se corta de golpe
  const impulse = ctx.createBuffer(2, Math.floor(rate * 0.55), rate);
  for (let c = 0; c < 2; c++) {
    const d = impulse.getChannelData(c);
    let low = 0, slow = 0;
    for (let i = 0; i < d.length; i++) {
      low += 0.35 * (Math.random() * 2 - 1 - low);
      slow += 0.08 * (low - slow);
      d[i] = (low - slow) * (1 - i / d.length) ** 3.2;
    }
  }
  const room = ctx.createConvolver();
  room.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 2;
  room.connect(wet);
  return { input: room, output: wet };
}

function build() {
  ctx = new AudioContext({ latencyHint: 'interactive' });
  const rate = ctx.sampleRate;
  takes = Object.fromEntries(Object.keys(PARTS).map((name) => [name, Array.from({ length: 10 }, () => {
    const data = render(name, rate);
    const buffer = ctx.createBuffer(1, data.length, rate);
    buffer.copyToChannel(data, 0);
    return buffer;
  })]));

  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -6;
  limit.ratio.value = 6;
  limit.attack.value = 0.003;
  limit.release.value = 0.1;
  out = ctx.createGain();
  out.gain.value = 0;
  // Volumen general de la página: va al final para que todo baje parejo
  const volume = ctx.createGain();
  volume.gain.value = 0.5;
  out.connect(limit).connect(volume).connect(ctx.destination);
  const room = makeRoom(ctx);
  out.connect(room.input);
  room.output.connect(limit);
  air = makeWind(ctx);
  air.output.connect(out);
  rub = makeWind(ctx, { low: 620, high: 2100, force: 0.55 });
  rub.output.connect(out);
}

/** Aire que se mueve: un soplido continuo, en silencio hasta que algo gira. */
export function makeWind(ctx, { low = 240, high = 900, force: loud = 1.1 } = {}) {
  const rate = ctx.sampleRate;
  const noise = ctx.createBuffer(1, rate * 3, rate);
  const d = noise.getChannelData(0);
  const fade = Math.floor(rate * 0.1);
  const raw = new Float32Array(d.length + fade);
  let slow = 0;
  for (let i = 0; i < raw.length; i++) {
    const x = Math.random() * 2 - 1;
    slow += 0.12 * (x - slow);
    raw[i] = slow * 1.6 + x * 0.16;
  }
  // El final se funde con el principio para que no se note la vuelta
  for (let i = 0; i < d.length; i++) {
    const k = Math.min(1, i / fade);
    d[i] = raw[i] * Math.sqrt(k) + (i < fade ? raw[d.length + i] * Math.sqrt(1 - k) : 0);
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const body = ctx.createBiquadFilter();
  body.type = 'bandpass';
  body.Q.value = 0.8;
  const hiss = ctx.createBiquadFilter();
  hiss.type = 'bandpass';
  hiss.Q.value = 0.6;
  const thin = ctx.createGain();
  thin.gain.value = 0.5;
  const level = ctx.createGain();
  level.gain.value = 0;
  const side = ctx.createStereoPanner();
  src.connect(body).connect(level);
  src.connect(hiss).connect(thin).connect(level);
  level.connect(side);
  src.start();
  const blow = (speed, angle, at = ctx.currentTime) => {
    const s = Math.min(1, Math.abs(speed) / 9);
    // La notebook corta más aire de frente que de canto: dos ráfagas por vuelta
    const gust = 0.62 + 0.38 * Math.abs(Math.cos(angle));
    const force = s < 0.015 ? 0 : s ** 1.3 * gust;
    level.gain.cancelScheduledValues(at);
    level.gain.setTargetAtTime(force * loud, at, force > level.gain.value ? 0.045 : 0.13);
    // Si dejan de llegar cuadros, el viento se apaga solo
    level.gain.setTargetAtTime(0, at + 0.12, 0.12);
    body.frequency.setTargetAtTime(low + s * 620, at, 0.07);
    hiss.frequency.setTargetAtTime(high + s * 1900, at, 0.07);
    side.pan.setTargetAtTime(Math.sin(angle) * 0.45, at, 0.05);
  };
  return { output: side, blow };
}

/** Las capas del teclado que se separan o se juntan: un roce que sigue la velocidad. */
export function slide(speed) {
  if (on && ctx && ctx.state === 'running') rub.blow(speed * 4, 0);
}

/** Se suelta o encastra una pieza: 0 es la de arriba, liviana; 3 es la base, la más grave. */
export const piece = (i, gain = 1) => strike('piece', { pan: (i - 1.5) * 0.3, pitch: [1.3, 1.08, 0.88, 0.68][i], gain });

/** El viento de un giro: velocidad en radianes por segundo y ángulo actual. */
export function wind(speed, angle) {
  if (on && ctx && ctx.state === 'running') air.blow(speed, angle);
}

function strike(name, { pan = 0, pitch = 1, gain = 1 } = {}) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const src = ctx.createBufferSource();
  const list = takes[name];
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * 0.02);
  const g = ctx.createGain();
  g.gain.value = gain * (0.6 + Math.random() * 0.4);
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-0.4, Math.min(0.4, pan * 0.35));
  src.connect(g).connect(p).connect(out);
  src.start();
}

// Cada tecla tiene su tono, siempre el mismo; las del borde, un poco más agudas
const place = (pan) => 0.96 + Math.abs(pan) * 0.1 + ((pan * 37) % 1) * 0.03;

/** La tecla toca fondo. Las largas, como la barra espaciadora, son más graves. */
export function keyDown(pan = 0, size = 1) {
  if (size > 1.2) strike('space', { pan });
  else strike('key', { pan, pitch: place(pan) });
}

/** La tecla vuelve: más liviana. */
export const keyUp = (pan = 0) => strike('up', { pan, pitch: place(pan) });

/** Una tecla que vuelve a su lugar mientras la página se arma: bajita. */
export const land = (pan = 0) => strike('key', { pan, pitch: place(pan) * 1.04, gain: 0.32 });

/** La mano sobre el teclado: un golpe grave y corto, apagado para que no asuste. */
export function thud() {
  if (!on || !ctx || ctx.state !== 'running') return;
  const at = ctx.currentTime; const low = ctx.createOscillator(); const g = ctx.createGain();
  low.frequency.setValueAtTime(118, at); low.frequency.exponentialRampToValueAtTime(52, at + 0.16);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.34, at + 0.006); g.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
  low.connect(g).connect(out); low.start(at); low.stop(at + 0.32);
  strike('piece', { pitch: 0.62, gain: 0.55 }); strike('space', { pitch: 0.8, gain: 0.45 });
}

/** Toque suave para botones y listas. */
export const tick = () => strike('up', { pitch: 0.9 });
