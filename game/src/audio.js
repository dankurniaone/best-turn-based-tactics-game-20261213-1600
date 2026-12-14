// Tiny WebAudio synth: shots, wrench clangs, the coupling snap, a train bell.
let ctx = null;
let muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start(); o.stop(a.currentTime + dur);
}
export const sfx = {
  move: () => tone(220, 0.07, 'triangle', 0.04),
  shot: () => { tone(900, 0.12, 'square', 0.05, -700); tone(140, 0.16, 'sawtooth', 0.06, -80); },
  clang: () => { tone(1240, 0.18, 'triangle', 0.07); tone(1870, 0.12, 'sine', 0.05); },
  cut: () => { tone(1800, 0.3, 'sawtooth', 0.07, -1600); tone(90, 0.5, 'sine', 0.1, -40); },
  bell: () => { tone(1046, 0.5, 'sine', 0.07); setTimeout(() => tone(1046, 0.6, 'sine', 0.07), 240); },
  hurt: () => tone(160, 0.15, 'sawtooth', 0.06, -60),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.08), i * 150)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.08), i * 180)),
};
