// KALDERA LINE — sound, all synthesised. Twin-prop drone that follows
// the throttle, wind that follows the airspeed, spray on the skim, a
// chime for a ring, a horn near the stall. No audio files anywhere.

let ctx = null, master = null, propOsc = null, propGain = null;
let windSrc = null, windGain = null, sprayGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    propOsc = ctx.createOscillator(); propOsc.type = 'sawtooth'; propOsc.frequency.value = 62;
    const propFilter = ctx.createBiquadFilter(); propFilter.type = 'lowpass'; propFilter.frequency.value = 420;
    propGain = ctx.createGain(); propGain.gain.value = 0;
    propOsc.connect(propFilter).connect(propGain).connect(master); propOsc.start();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(master); windSrc.start();
    const spray = ctx.createBufferSource(); spray.buffer = buf; spray.loop = true; spray.playbackRate.value = 0.6;
    const sprayFilter = ctx.createBiquadFilter(); sprayFilter.type = 'highpass'; sprayFilter.frequency.value = 2400;
    sprayGain = ctx.createGain(); sprayGain.gain.value = 0;
    spray.connect(sprayFilter).connect(sprayGain).connect(master); spray.start();
  } catch { ctx = null; }
}

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

export function updateAudio(f, flying) {
  if (!ctx || !propOsc) return;
  const t = ctx.currentTime;
  propOsc.frequency.setTargetAtTime(48 + f.throttle * 58, t, 0.1);
  propGain.gain.setTargetAtTime(flying ? 0.028 + f.throttle * 0.05 : 0, t, 0.15);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.09, f.speed / 2400) : 0, t, 0.2);
  sprayGain.gain.setTargetAtTime(f.env?.skimming ? 0.11 : 0, t, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

export const sfx = {
  ring: () => { tone(880, 0.16); setTimeout(() => tone(1318, 0.22), 90); },
  pod: () => tone(520, 0.35, 'sine', 0.1, -320),
  wash: () => tone(340, 0.4, 'triangle', 0.06, 180),
  call: () => { tone(660, 0.14, 'square', 0.05); setTimeout(() => tone(660, 0.14, 'square', 0.05), 180); },
  damage: () => tone(140, 0.4, 'sawtooth', 0.14, -70),
  stall: () => tone(392, 0.18, 'square', 0.045),
  land: () => { tone(196, 0.5, 'triangle', 0.14); setTimeout(() => tone(523, 0.4), 160); },
  feat: () => { tone(784, 0.15); setTimeout(() => tone(1046, 0.25), 110); },
  click: () => tone(700, 0.06, 'triangle', 0.06),
};
