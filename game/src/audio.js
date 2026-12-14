// audio.js — tiny WebAudio synth for the mountain: wind steps, sword
// clangs, pickup chimes, the storm. No assets; first gesture creates it.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.1, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.09, delay = 0, lowpass = 900) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  step() { noise(0.05, 0.025, 0, 600); },
  bump() { tone(140, 0.09, 'triangle', 0.07, 90); },
  hit() { noise(0.14, 0.11, 0, 2600); tone(900, 0.12, 'square', 0.04, 420); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.07, 130); },
  pickup() { tone(880, 0.12, 'triangle', 0.09); tone(1319, 0.2, 'triangle', 0.09, null, 0.09); },
  clue() { [523, 659, 784].forEach((f, i) => tone(f, 0.26, 'sine', 0.08, null, i * 0.13)); },
  quest() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.12)); },
  storm() { noise(1.4, 0.14, 0, 500); tone(98, 1.2, 'sine', 0.1, 65); },
  death() { tone(330, 0.9, 'triangle', 0.11, 55); noise(0.8, 0.07, 0.1, 400); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, null, i * 0.16)); },
};
