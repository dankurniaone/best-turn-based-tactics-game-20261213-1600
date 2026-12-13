// Emberfall Tactics sound: small WebAudio synth, no audio files.
// Every cue is two or three oscillators shaped by an envelope.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, type, gainPeak, slideTo) {
  const audio = ensureContext();
  if (!audio || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const t0 = audio.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.05);
}

export function playCue(name) {
  if (muted) return;
  if (name === 'select') tone(660, 0, 0.09, 'sine', 0.05);
  else if (name === 'move') { tone(300, 0, 0.12, 'triangle', 0.05, 420); }
  else if (name === 'hit') { tone(180, 0, 0.16, 'square', 0.07, 70); tone(920, 0, 0.07, 'triangle', 0.04); }
  else if (name === 'crit') { tone(140, 0, 0.24, 'sawtooth', 0.08, 60); tone(1320, 0.03, 0.14, 'triangle', 0.06); }
  else if (name === 'miss') tone(520, 0, 0.16, 'sine', 0.045, 240);
  else if (name === 'heal') { tone(523, 0, 0.16, 'sine', 0.05); tone(784, 0.1, 0.2, 'sine', 0.05); }
  else if (name === 'nova') { tone(90, 0, 0.4, 'sawtooth', 0.09, 40); tone(1200, 0, 0.2, 'triangle', 0.04, 300); }
  else if (name === 'shield') tone(392, 0, 0.18, 'triangle', 0.06, 587);
  else if (name === 'death') tone(220, 0, 0.35, 'triangle', 0.07, 55);
  else if (name === 'turn') { tone(440, 0, 0.1, 'sine', 0.04); tone(660, 0.09, 0.12, 'sine', 0.04); }
  else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.3, 'triangle', 0.06));
  else if (name === 'lose') [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.34, 'triangle', 0.06));
}
