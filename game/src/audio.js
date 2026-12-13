// Bellwarden sound: tiny WebAudio cues, no files, no network.
let ctx = null;
let muted = false;

export const isMuted = () => muted;
export function setMuted(value) { muted = Boolean(value); }

const CUES = {
  move: [330, 0.07, 'sine', 0.05],
  hit: [160, 0.12, 'square', 0.09],
  crit: [90, 0.22, 'sawtooth', 0.12],
  splash: [520, 0.18, 'sine', 0.08],
  heal: [660, 0.16, 'sine', 0.06],
  death: [70, 0.4, 'sawtooth', 0.12],
  slam: [55, 0.3, 'square', 0.14],
  bell: [880, 0.5, 'triangle', 0.1],
  select: [440, 0.05, 'sine', 0.04],
};

export function playCue(name) {
  if (muted || !CUES[name]) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const [freq, dur, type, gain] = CUES[name];
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    if (name === 'bell') setTimeout(() => playCue('select'), 180);
  } catch {
    // Sound is garnish; a blocked AudioContext never stops the game.
  }
}
