import fs from "node:fs";
import assert from "node:assert/strict";
import { BEAT, LENGTH, SOUNDS } from "./cues.mjs";

const RATE = 48000;
const N = RATE * LENGTH;
const TAU = Math.PI * 2;
const dry = [new Float32Array(N), new Float32Array(N)];
const wet = [new Float32Array(N), new Float32Array(N)];
const duck = new Float32Array(N).fill(1);

let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function play(at, seconds, voice, { gain = 1, pan = 0, send = 0, ducked = false } = {}) {
  const start = Math.round(at * RATE);
  const left = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const right = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  const count = Math.min(Math.round(seconds * RATE), N - start);
  for (let i = 0; i < count; i++) {
    const edge = Math.min(1, i / 48, (count - i) / 480);
    const s = voice(i / RATE, i) * edge * (ducked ? duck[start + i] : 1);
    dry[0][start + i] += s * left;
    dry[1][start + i] += s * right;
    wet[0][start + i] += s * left * send;
    wet[1][start + i] += s * right * send;
  }
}

function lowpass(q = 0.7) {
  let low = 0;
  let band = 0;
  return (x, cutoff) => {
    const f = 2 * Math.sin((Math.PI * Math.min(cutoff, 10000)) / RATE);
    low += f * band;
    const high = x - low - q * band;
    band += f * high;
    return low;
  };
}

function saws(note, detune = 0.006, voices = 5) {
  const phases = Array.from({ length: voices }, () => (noise() + 1) / 2);
  const steps = phases.map((_, i) => (hz(note) * (1 + detune * (i / (voices - 1 || 1) - 0.5) * 2)) / RATE);
  return () => {
    let sum = 0;
    for (let i = 0; i < voices; i++) {
      phases[i] = (phases[i] + steps[i]) % 1;
      sum += phases[i] * 2 - 1;
    }
    return sum / Math.sqrt(voices);
  };
}

const kick = (at, gain = 0.9) => {
  let phase = 0;
  play(at, 0.42, (t) => {
    phase += (46 + 130 * Math.exp(-t * 32)) / RATE;
    return Math.tanh(Math.sin(phase * TAU) * 1.6) * Math.exp(-t * 7);
  }, { gain });
  const start = Math.round(at * RATE);
  for (let i = 0; i < RATE * 0.34 && start + i < N; i++) duck[start + i] = Math.min(duck[start + i], 0.22 + 0.78 * (i / (RATE * 0.34)) ** 1.4);
};
const clap = (at, gain = 0.34) => {
  const f = lowpass(0.5);
  let last = 0;
  play(at, 0.3, (t) => {
    const x = noise();
    const high = x - last;
    last = x;
    const burst = t < 0.03 ? (Math.floor(t * 100) % 2 ? 0.35 : 1) : Math.exp(-(t - 0.03) * 17);
    return f(high, 5200) * burst;
  }, { gain, send: 0.35 });
};
const hat = (at, open = false, gain = 0.1) => {
  let a = 0;
  let b = 0;
  play(at, open ? 0.22 : 0.06, (t) => {
    const x = noise();
    const h = x - 2 * a + b;
    b = a;
    a = x;
    return h * Math.exp(-t * (open ? 16 : 70));
  }, { gain, pan: 0.25 });
};
const bass = (at, note, seconds, gain = 0.3) => {
  const f = lowpass(0.55);
  const osc = saws(note, 0.003, 2);
  play(at, seconds, (t) => Math.tanh(f(osc() + Math.sin(t * TAU * hz(note)) * 0.9, 180 + 900 * Math.exp(-t * 9)) * 1.5), { gain, ducked: true });
};
const pluck = (at, note, gain = 0.12, pan = 0, bright = 1) => {
  const f = lowpass(0.35);
  const osc = saws(note, 0.004, 3);
  play(at, 0.32, (t) => f(osc(), 300 + 4800 * bright * Math.exp(-t * 14)) * Math.exp(-t * 9), { gain, pan, send: 0.5, ducked: true });
};
const pad = (at, notes, seconds, from, to, gain = 0.075) => {
  for (const [i, note] of notes.entries()) {
    const f = lowpass(0.8);
    const osc = saws(note, 0.009, 5);
    play(at, seconds, (t) => f(osc(), from + (to - from) * (t / seconds)) * Math.min(1, t * 8, (seconds - t) * 12), { gain, pan: i / (notes.length - 1) - 0.5, send: 0.4, ducked: true });
  }
};
const riser = (at, seconds, gain = 0.16) => {
  const f = lowpass(0.25);
  play(at, seconds, (t) => f(noise(), 300 + 7500 * (t / seconds) ** 2) * (t / seconds) ** 2, { gain, send: 0.3 });
};

const FX = {
  hit: (at) => {
    let phase = 0;
    play(at, 0.3, (t) => {
      phase += (90 + 260 * Math.exp(-t * 45)) / RATE;
      return Math.sin(phase * TAU) * Math.exp(-t * 14) + noise() * 0.3 * Math.exp(-t * 60);
    }, { gain: 0.4, send: 0.3 });
  },
  boom: (at) => {
    let phase = 0;
    const f = lowpass(0.6);
    play(at, 1.6, (t) => {
      phase += (34 + 70 * Math.exp(-t * 9)) / RATE;
      return Math.tanh(Math.sin(phase * TAU) * 1.8) * Math.exp(-t * 2.6) + f(noise(), 2600 * Math.exp(-t * 5) + 80) * 0.7 * Math.exp(-t * 4);
    }, { gain: 0.5, send: 0.35 });
  },
  whoosh: (at) => {
    const f = lowpass(0.3);
    play(at - 0.2, 0.6, (t) => f(noise(), 350 + 4200 * Math.sin((t / 0.6) * Math.PI) ** 2) * Math.sin((t / 0.6) * Math.PI) ** 2, { gain: 0.3, send: 0.25 });
  },
  suck: (at) => riser(at - 0.1, 0.6, 0.4),
  tick: (at) => play(at, 0.09, (t) => Math.sin(t * TAU * 1900) * Math.exp(-t * 60) + Math.sin(t * TAU * 2850) * 0.5 * Math.exp(-t * 80), { gain: 0.22, send: 0.25 }),
  click: (at) => play(at, 0.05, (t) => (noise() * 0.6 + Math.sin(t * TAU * 1100)) * Math.exp(-t * 130), { gain: 0.45, send: 0.1 }),
  chime: (at) => [76, 81, 88].forEach((note, i) => play(at + i * 0.07, 1.1, (t) => (Math.sin(t * TAU * hz(note)) + 0.3 * Math.sin(t * TAU * hz(note) * 2.01)) * Math.exp(-t * 4.5), { gain: 0.13, pan: i * 0.4 - 0.4, send: 0.6 })),
};

const CHORDS = [
  { root: 33, notes: [57, 60, 64, 67] },
  { root: 29, notes: [53, 57, 60, 64] },
  { root: 36, notes: [55, 60, 64, 67] },
  { root: 31, notes: [55, 59, 62, 67] },
];
const ARP = [0, 2, 1, 3, 2, 0, 3, 1];
const between = (t, a, b) => t >= a && t < b;

for (let beat = 0; beat < LENGTH / BEAT; beat++) {
  const t = beat * BEAT;
  const quiet = between(t, 25.5, 26.5) || between(t, 51, 52) || between(t, 6, 6.5) || t >= 78;
  const drums = (between(t, 2, 6) || between(t, 8, 74) || between(t, 74, 78)) && !quiet;
  if (drums && !(between(t, 20, 22))) kick(t);
  if (drums && t >= 8 && beat % 2 === 1) clap(t);
  if (drums && t >= 8) for (let i = 0; i < 4; i++) hat(t + i * 0.125, i === 2, i === 2 ? 0.075 : 0.05);
}
for (let bar = 0; bar < LENGTH / 2; bar++) {
  const t = bar * 2;
  const chord = CHORDS[bar % 4];
  if (t < 78) {
    const heat = t < 8 ? 500 : between(t, 20, 26) ? 900 : t >= 36 ? 2600 : 1700;
    pad(t, chord.notes, 2, heat, heat * 1.5, t < 8 ? 0.06 : 0.075);
  } else pad(78, CHORDS[0].notes.map((n) => n + 12), 2, 1800, 200, 0.07);
  if (between(t, 8, 78)) for (const step of [0, 0.375, 0.75, 1, 1.375, 1.75]) if (!between(t + step, 25.5, 26.5) && !between(t + step, 51, 52)) bass(t + step, chord.root + (step === 1.75 ? 12 : 0), 0.24);
  if (between(t, 2, 78)) {
    for (let i = 0; i < 16; i++) {
      const at = t + i * 0.125;
      if (between(at, 51, 52)) continue;
      const up = t >= 36 && i % 4 === 2 ? 24 : 12;
      pluck(at, chord.notes[ARP[i % 8]] + up, t < 8 ? 0.06 : 0.1, i % 2 ? 0.55 : -0.55, t < 8 ? 0.35 : t >= 36 ? 1 : 0.7);
    }
  }
}
const LEAD = [[0, 76], [0.75, 74], [1, 72], [1.5, 74], [2, 72], [3, 69], [4, 79], [4.75, 76], [5, 74], [5.5, 76], [6, 74], [7, 71]];
for (const from of [36, 44, 56, 66]) for (const [at, note] of LEAD) if (!between(from + at, 51, 52) && from + at < 78) pluck(from + at, note + 12, 0.13, 0, 1.2);
for (const at of [6, 18, 34, 54, 64, 72]) riser(at, at === 6 ? 0.5 : 2);
for (const [at, kind] of SOUNDS) FX[kind](Math.max(0.2, at));

function reverb(input, spread) {
  const out = new Float32Array(N);
  for (const [size, gain] of [[1687, 0.8], [1931, 0.79], [2053, 0.78], [2251, 0.77], [2399, 0.76], [2677, 0.75]]) {
    const line = new Float32Array(size + spread);
    let at = 0;
    let soft = 0;
    for (let i = 0; i < N; i++) {
      const y = line[at];
      soft = y * 0.65 + soft * 0.35;
      line[at] = input[i] + soft * gain;
      at = (at + 1) % line.length;
      out[i] += y / 6;
    }
  }
  for (const size of [347, 113]) {
    const line = new Float32Array(size + spread);
    let at = 0;
    for (let i = 0; i < N; i++) {
      const y = line[at];
      const x = out[i] + y * 0.6;
      line[at] = x;
      out[i] = y - x * 0.6;
      at = (at + 1) % line.length;
    }
  }
  return out;
}

const mix = dry.map((channel, c) => {
  const tail = reverb(wet[c], c * 23);
  return channel.map((s, i) => Math.tanh((s + tail[i] * 0.55) * 0.95) * Math.min(1, (N - i) / (RATE * 0.8)));
});
const peak = mix.reduce((top, channel) => channel.reduce((m, s) => Math.max(m, Math.abs(s)), top), 0);
assert.ok(Number.isFinite(peak) && peak > 0.2, `the mix is silent or broken: ${peak}`);
const pcm = Buffer.alloc(44 + N * 4);
pcm.write("RIFF", 0);
pcm.writeUInt32LE(36 + N * 4, 4);
pcm.write("WAVEfmt ", 8);
pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20);
pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(RATE, 24);
pcm.writeUInt32LE(RATE * 4, 28);
pcm.writeUInt16LE(4, 32);
pcm.writeUInt16LE(16, 34);
pcm.write("data", 36);
pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) pcm.writeInt16LE(Math.round((mix[c][i] / peak) * 0.89 * 32767), 44 + i * 4 + c * 2);
fs.writeFileSync(process.argv[2], pcm);
console.log(`# ${process.argv[2]}: ${LENGTH} s, peak before levelling ${peak.toFixed(2)}`);
