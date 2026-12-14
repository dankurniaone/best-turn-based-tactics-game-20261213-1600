// THORNVALE sound: tiny WebAudio synth, no audio files.
let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }
export function soundOn() { return enabled; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!enabled) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (e) { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => tone(330, 0.09, 'triangle', 0.05, 440),
  sword: () => { tone(1200, 0.12, 'sawtooth', 0.05, 300); tone(180, 0.15, 'square', 0.07); },
  bow: () => tone(900, 0.14, 'sine', 0.08, 240),
  fire: () => { tone(220, 0.3, 'sawtooth', 0.07, 90); tone(1400, 0.2, 'sine', 0.04, 500); },
  heal: () => { tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, null, 0.1); },
  fall: () => tone(300, 0.4, 'triangle', 0.1, 70),
  turn: () => { tone(392, 0.14, 'triangle', 0.08); tone(587, 0.2, 'triangle', 0.08, null, 0.12); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.1, null, i * 0.16)),
};
