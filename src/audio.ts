// Tiny synthesised sound kit — no audio files to download.
let ctx: AudioContext | null = null;
let muted = localStorage.getItem("fathom.muted") === "1";

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) { const C = window.AudioContext || (window as any).webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
let master: GainNode | null = null;
function out(c: AudioContext): AudioNode {
  if (!master) { const comp = c.createDynamicsCompressor(); master = c.createGain(); master.gain.value = 2.4; master.connect(comp).connect(c.destination); }
  return master;
}
/** call from the first user gesture so the browser lets sounds play */
export function primeAudio() { const c = ac(); if (c) out(c); }
function tone(freq: number, t0: number, dur: number, type: OscillatorType, gain: number, c: AudioContext, glideTo?: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out(c)); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(t0: number, dur: number, gain: number, c: AudioContext, freq = 500) {
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = gain;
  s.connect(f).connect(g).connect(out(c)); s.start(t0);
}

export const sound = {
  get muted() { return muted; },
  toggle() { muted = !muted; localStorage.setItem("fathom.muted", muted ? "1" : "0"); return muted; },
  /** a ship's bell that climbs a pentatonic ladder (2+ octaves) as the streak grows */
  good(streak = 0) {
    const c = ac(); if (!c) return; const t = c.currentTime;
    const pent = [0, 2, 4, 7, 9], n = Math.min(streak, 14), semis = pent[n % 5] + 12 * Math.floor(n / 5);
    const base = 523.25 * Math.pow(2, semis / 12);
    tone(base, t, 0.7, "sine", 0.22, c); tone(base * 2.76, t, 0.35, "sine", 0.07, c); tone(base * 1.5, t + 0.09, 0.6, "sine", 0.12, c);
    if (streak >= 2) tone(base * 2, t + 0.04, 0.4, "triangle", 0.08 + Math.min(streak, 8) * 0.01, c);
  },
  /** coins clinking: n bright metallic pings, higher when n is larger */
  coin(n = 4) {
    const c = ac(); if (!c) return; const t = c.currentTime;
    for (let i = 0; i < n; i++) {
      const f = 1900 + Math.random() * 1800 + Math.min(n, 30) * 40, at = t + i * (n > 12 ? 0.035 : 0.055) + Math.random() * 0.02;
      tone(f, at, 0.16, "triangle", 0.07, c); tone(f * 1.51, at, 0.1, "sine", 0.05, c); noise(at, 0.03, 0.04, c, 6000);
    }
  },
  /** a rising run of coins: 3 in a row = short arpeggio, 5+ = long bright one */
  streak(level: 3 | 5) {
    const c = ac(); if (!c) return; const t = c.currentTime + 0.12;
    const notes = level === 3 ? [0, 4, 7, 12] : [0, 4, 7, 12, 16, 19, 24];
    notes.forEach((s, i) => { const f = 784 * Math.pow(2, s / 12); tone(f, t + i * 0.07, 0.35, "triangle", 0.14, c); tone(f * 2, t + i * 0.07, 0.2, "sine", 0.06, c); });
    for (let i = 0; i < (level === 3 ? 3 : 7); i++) { tone(2600 + i * 220, t + 0.05 + i * 0.06, 0.12, "sine", 0.05, c); }
  },
  /** finish jackpot: two-octave glissando with a rain of clinks */
  jackpot() {
    const c = ac(); if (!c) return; const t = c.currentTime;
    for (let i = 0; i < 16; i++) { const f = 523.25 * Math.pow(2, i / 8); tone(f, t + i * 0.07, 0.5, "triangle", 0.15, c); tone(f * 2, t + i * 0.07, 0.3, "sine", 0.06, c); }
    for (let i = 0; i < 26; i++) tone(2200 + Math.random() * 2200, t + 0.2 + i * 0.06, 0.1, "sine", 0.05, c);
  },
  /** a dull thud on a wooden hull */
  bad() {
    const c = ac(); if (!c) return; const t = c.currentTime;
    tone(150, t, 0.28, "triangle", 0.35, c, 55); noise(t, 0.18, 0.25, c, 380);
  },
  hint() { const c = ac(); if (!c) return; const t = c.currentTime; tone(520, t, 0.12, "sine", 0.12, c); tone(780, t + 0.1, 0.22, "sine", 0.12, c); },
  win() {
    const c = ac(); if (!c) return; const t = c.currentTime;
    [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, t + i * 0.11, 0.55, "triangle", 0.18, c); tone(f / 2, t + i * 0.11, 0.55, "sine", 0.1, c); });
  },
  lose() {
    const c = ac(); if (!c) return; const t = c.currentTime;
    [330, 277, 220, 165].forEach((f, i) => tone(f, t + i * 0.2, 0.5, "sawtooth", 0.1, c, f * 0.9)); noise(t + 0.6, 0.6, 0.18, c, 300);
  },
  tick() { const c = ac(); if (!c) return; tone(900, c.currentTime, 0.04, "square", 0.04, c); },
};
