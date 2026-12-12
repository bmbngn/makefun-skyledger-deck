// SKYLEDGER sound — tiny WebAudio synth, no audio files. Every effect is a
// few oscillators with an envelope; a soft wind-and-chime loop sits under
// the game. Muted state persists in localStorage.
let ctx = null;
let master = null;
export let muted = false;
try { muted = localStorage.getItem('skyledger-muted') === '1'; } catch (e) { /* private mode */ }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startWind();
  } catch (e) { ctx = null; }
  return ctx;
}
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('skyledger-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  if (master) master.gain.value = m ? 0 : 0.5;
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ensure()) return;
  const t = ctx.currentTime + (delay || 0);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, freq, delay) {
  if (!ensure()) return;
  const t = ctx.currentTime + (delay || 0);
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = vol || 0.12;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}
function startWind() {
  // Looped filtered noise = high-altitude wind, very quiet.
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.025;
  lfo.connect(lfoG); lfoG.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(); lfo.start();
}
export const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.1),
  card: () => { noise(0.09, 0.1, 1800); tone(520, 0.08, 'triangle', 0.07, 760); },
  hit: () => { noise(0.13, 0.18, 500); tone(150, 0.16, 'square', 0.1, 70); },
  block: () => tone(240, 0.14, 'triangle', 0.13, 180),
  venom: () => tone(880, 0.22, 'sine', 0.1, 440),
  heal: () => { tone(523, 0.18, 'sine', 0.11); tone(784, 0.24, 'sine', 0.11, null, 0.09); },
  gold: () => { tone(1180, 0.09, 'square', 0.06); tone(1560, 0.14, 'square', 0.06, null, 0.06); },
  hurt: () => tone(220, 0.2, 'sawtooth', 0.1, 110),
  power: () => { tone(392, 0.2, 'triangle', 0.12); tone(587, 0.26, 'triangle', 0.12, null, 0.1); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, null, i * 0.17)),
  turn: () => tone(440, 0.1, 'triangle', 0.09, 560),
};
