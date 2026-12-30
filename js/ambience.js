// Ambient sound for each room, made in the page with Web Audio: no audio files to download.
// It only reads window.__room.debug (camera, sky, room walls), so no other module depends on it.
// Off until the visitor presses the Sound button; the choice is remembered.

const KEY = 'room-sound';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);

let ctx = null, on = false, timer = 0, rig = null;

function noiseBuffer(kind, seconds = 4) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; }
    else d[i] = w;
  }
  return buf;
}

// sparse ticks and drips, so rain has drops in it and is not only hiss
function dropBuffer(seconds = 5, perSecond = 70) {
  const rate = ctx.sampleRate, n = Math.floor(rate * seconds), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0);
  for (let k = 0; k < seconds * perSecond; k++) {
    const at = Math.floor(Math.random() * (n - 600)), f = rnd(900, 4200), amp = Math.random() ** 3, len = Math.floor(rnd(80, 500));
    for (let i = 0; i < len; i++) d[at + i] += amp * Math.sin((2 * Math.PI * f * i) / rate) * Math.exp((-5 * i) / len);
  }
  return buf;
}

const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (type, freq, to, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; f.connect(to); return f; };
function loop(buffer, to) { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(0, Math.random() * buffer.duration); return s; }
function osc(type, freq, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(to); o.start(); return o; }
const glide = (param, v, t = 0.35) => param.setTargetAtTime(v, ctx.currentTime, t);

// one short note with its own envelope, freed when it ends
function blip(to, freq, { at = 0, len = 0.1, vol = 0.05, type = 'sine', end = freq } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = gain(0, to);
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); o.start(t); o.stop(t + len + 0.02); o.onended = () => g.disconnect();
}
function burst(to, buffer, { at = 0, len = 0.2, vol = 0.1, type = 'bandpass', freq = 2000, q = 1, attack = 0.01 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), g = gain(0, to), f = filter(type, freq, g, q);
  s.buffer = buffer; s.loop = true; s.connect(f);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.start(t, Math.random() * buffer.duration); s.stop(t + len + 0.02); s.onended = () => { g.disconnect(); f.disconnect(); };
}

function build() {
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  const master = gain(0, comp);
  const white = noiseBuffer('white'), pink = noiseBuffer('pink'), brown = noiseBuffer('brown', 6), drops = dropBuffer();
  const rooms = [0, 1, 2, 3].map(() => gain(0, master));
  const [bed, living, maker, studio] = rooms;

  // weather: one bus, muffled and quieter the further the listener is from the window
  const outside = gain(1), muffle = filter('lowpass', 12000, master);
  outside.connect(muffle);
  const rainHiss = gain(0, outside); loop(pink, filter('highpass', 500, filter('lowpass', 6500, rainHiss)));
  const rainDrops = gain(0, outside); loop(drops, rainDrops);
  const rainRoof = gain(0, outside); loop(brown, filter('lowpass', 500, rainRoof));
  const wind = gain(0, outside), windBand = filter('bandpass', 380, wind, 1.6); loop(pink, windBand);

  // bedroom: quiet air, and whatever is outside the window (birds by day, crickets by night)
  loop(brown, filter('lowpass', 220, gain(0.05, bed)));
  const birds = gain(0, bed), crickets = gain(0, bed);

  // living room: a warmer room tone and the gaming PC's fans
  loop(brown, filter('lowpass', 320, gain(0.07, living)));
  loop(pink, filter('bandpass', 750, gain(0.035, living), 0.8));
  osc('sine', 98, gain(0.006, living));

  // maker room: AI PC fans, mains hum, and the 3D printer's steppers
  loop(pink, filter('bandpass', 1100, gain(0.07, maker), 0.7));
  loop(brown, filter('lowpass', 180, gain(0.08, maker)));
  osc('sine', 120, gain(0.008, maker));
  const motor = gain(0, maker), motorTone = filter('lowpass', 1800, motor);
  const stepA = osc('square', 220, motorTone), stepB = osc('triangle', 330, motorTone);

  // art studio: still air; brush and pencil strokes are scheduled as they happen
  loop(brown, filter('lowpass', 260, gain(0.04, studio)));
  loop(pink, filter('highpass', 2500, gain(0.006, studio)));

  return { master, rooms, muffle, outside, rainHiss, rainDrops, rainRoof, wind, windBand, birds, crickets, motor, stepA, stepB, white, brown, next: {}, flash: 0 };
}

// where the listener is: a weight for each room, cross-fading through the doorways
function weights(x, nook) {
  const edges = [nook.X0 - 0.06, nook.X1 + 0.06, nook.maker.X1 + 0.06];
  const s = edges.map((e) => step(e - 0.55, e + 0.55, x));
  return [1 - s[0], s[0] * (1 - s[1]), s[1] * (1 - s[2]), s[2]];
}

function due(name, now, lo, hi) {
  if (rig.next[name] === undefined) rig.next[name] = now + rnd(0, lo);
  if (now < rig.next[name]) return false;
  rig.next[name] = now + rnd(lo, hi);
  return true;
}

function tick() {
  const d = window.__room && window.__room.debug;
  if (!d || !rig || ctx.state !== 'running') return;
  const now = ctx.currentTime, sky = d.sky.cur;
  const w = weights(d.cam.pos.x, d.nook);
  w.forEach((v, i) => glide(rig.rooms[i].gain, v));

  // the bedroom has the window; the living room hears less of it; the back rooms only the roof
  const near = w[0] + 0.45 * w[1] + 0.22 * w[2] + 0.22 * w[3];
  glide(rig.outside.gain, near);
  glide(rig.muffle.frequency, 12000 * w[0] + 2200 * w[1] + 700 * (w[2] + w[3]) + 1);
  const rain = clamp(Math.max(sky.rain, sky.storm), 0, 1), storm = clamp(sky.storm, 0, 1), snow = clamp(sky.snow, 0, 1);
  glide(rig.rainHiss.gain, rain * (0.22 + 0.14 * storm), 1.2);
  glide(rig.rainDrops.gain, rain * 0.3, 1.2);
  glide(rig.rainRoof.gain, rain * (0.16 + 0.12 * storm), 1.2);
  const gust = 0.6 + 0.4 * Math.sin(now * 0.37) * Math.sin(now * 0.13 + 1);
  glide(rig.wind.gain, (0.04 + 0.05 * clamp(sky.cover, 0, 1) + 0.4 * storm + 0.14 * snow) * gust * 0.7, 0.8);
  glide(rig.windBand.frequency, 260 + 320 * gust + 160 * storm, 0.8);

  const fair = (1 - rain) * (1 - snow);
  const day = step(-2, 6, sky.elev), night = 1 - step(-8, 0, sky.elev);
  glide(rig.birds.gain, day * fair, 1.5);
  glide(rig.crickets.gain, night * fair, 1.5);
  if (w[0] > 0.02 && day * fair > 0.05 && due('bird', now, 2.5, 8)) {
    const base = rnd(2300, 4200), n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) blip(rig.birds, base * rnd(0.9, 1.1), { at: i * rnd(0.09, 0.15), len: rnd(0.05, 0.1), vol: rnd(0.012, 0.028), end: base * rnd(0.75, 1.35) });
  }
  if (w[0] > 0.02 && night * fair > 0.05 && due('cricket', now, 0.7, 1.3)) {
    for (let i = 0; i < 4; i++) blip(rig.crickets, 4400, { at: i * 0.055, len: 0.04, vol: 0.011 });
  }

  // lightning on screen brings thunder a moment later
  const flash = sky.storm > 0.5 ? window.__room.debug.sky.light.flash : 0;
  if (flash > 0.6 && rig.flash <= 0.6) {
    const at = rnd(0.6, 2.2);
    burst(rig.outside, rig.brown, { at, len: rnd(2.5, 4.5), vol: rnd(0.5, 0.8), type: 'lowpass', freq: rnd(140, 320), attack: rnd(0.04, 0.3) });
  }
  rig.flash = flash;

  if (w[2] > 0.02) {
    if (due('move', now, 0.18, 0.8)) {
      const notes = [165, 196, 220, 262, 294, 330, 392, 440], f = notes[Math.floor(Math.random() * notes.length)];
      glide(rig.stepA.frequency, f, 0.025); glide(rig.stepB.frequency, f * 1.5, 0.025);
      glide(rig.motor.gain, Math.random() < 0.15 ? 0 : rnd(0.008, 0.016), 0.04);
    }
  } else glide(rig.motor.gain, 0);

  if (w[3] > 0.02 && due('stroke', now, 1.2, 5)) {
    const n = 1 + Math.floor(Math.random() * 4), f = rnd(1800, 4500);
    for (let i = 0; i < n; i++) burst(rig.rooms[3], rig.white, { at: i * rnd(0.22, 0.32), len: rnd(0.12, 0.26), vol: rnd(0.012, 0.03), freq: f * rnd(0.85, 1.15), q: 1.2, attack: 0.05 });
  }
}

function start() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    rig = build();
  }
  ctx.resume();
  glide(rig.master.gain, 0.8, 0.5);
  clearInterval(timer); timer = setInterval(tick, 100);
}

function stop() {
  clearInterval(timer);
  if (!ctx) return;
  glide(rig.master.gain, 0, 0.08);
  setTimeout(() => { if (!on && ctx.state === 'running') ctx.suspend(); }, 500);
}

function init() {
  const tools = document.getElementById('tools');
  if (!tools || !(window.AudioContext || window.webkitAudioContext)) return;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'btn-sound'; btn.className = 'chip';
  const paint = () => { btn.textContent = on ? 'Sound on' : 'Sound off'; btn.setAttribute('aria-pressed', String(on)); };
  const save = () => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* storage blocked: not remembered */ } };
  btn.addEventListener('click', () => { on = !on; paint(); save(); if (on) start(); else stop(); });
  paint();
  tools.prepend(btn);

  // someone who turned it on last time gets it back at their first touch or key (browsers allow sound only then)
  let saved = false;
  try { saved = localStorage.getItem(KEY) === '1'; } catch (e) { /* ignore */ }
  if (saved) {
    on = true; paint();
    const evs = ['pointerdown', 'keydown'];
    const wake = (e) => { evs.forEach((n) => window.removeEventListener(n, wake, true)); if (on && e.target !== btn) start(); };
    evs.forEach((n) => window.addEventListener(n, wake, true));
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
  // for tests: the context and the mix, once sound has started
  window.__ambience = { get ctx() { return ctx; }, get rig() { return rig; }, get on() { return on; } };
}

init();
