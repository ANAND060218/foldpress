// Pure PCM instrument rack. No sampled instruments or network dependency.
import { tracks, type Mood } from "./arrangements";
export { tracks, genres, type Mood } from "./arrangements";
// Existing six mood IDs are retained for saved selections and legacy callers.
export const moods: Mood[] = [
  "Calm Lo-Fi",
  "Warm Piano",
  "Happy Acoustic",
  "Rainy Night",
  "Nostalgic Tape",
  "Upbeat Spark",
];
const tau = Math.PI * 2;
const sine = Float32Array.from({ length: 8192 }, (_, i) =>
  Math.sin((tau * i) / 8192),
);
const wave = (cycles: number) => sine[(cycles * 8192) & 8191];
type Sound =
  | "keys"
  | "piano"
  | "pluck"
  | "reed"
  | "strings"
  | "bell"
  | "pulse"
  | "organ"
  | "air"
  | "bass";
const leads: Sound[] = [
  "keys",
  "piano",
  "pluck",
  "reed",
  "strings",
  "bell",
  "pulse",
  "organ",
  "air",
];
const pads: Sound[] = [
  "organ",
  "strings",
  "pluck",
  "air",
  "strings",
  "keys",
  "pulse",
  "piano",
  "air",
];
export function renderLoop(id: Mood, rate: number) {
  const song = tracks.find((t) => t.id === id);
  if (!song || !Number.isInteger(rate) || rate < 4000 || rate > 192000)
    throw Error("Invalid track or sample rate.");
  const { bpm, kit, bass, lead, harmony, swing, key, index } = song,
    g = Math.floor(index / 6),
    variant = index % 6;
  const seconds = 240 / bpm,
    pcm = new Float32Array(Math.round(rate * seconds * 4));
  let seed = 1337 + index;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  const scale =
    g === 3
      ? [0, 2, 4, 5, 7, 9, 10]
      : g === 4 || g === 6 || index === 3
        ? [0, 2, 3, 5, 7, 8, 10]
        : [0, 2, 4, 5, 7, 9, 11];
  const pitch = (n: number) => key + scale[n % 7] + 12 * Math.floor(n / 7);
  function tone(
    at: number,
    key: number,
    len: number,
    amp: number,
    voice: Sound,
  ) {
    const start = Math.floor(at * rate),
      n = Math.round(len * rate),
      hz = 440 * 2 ** ((key - 69) / 12);
    const soft = voice === "strings" || voice === "air",
      attack = soft ? 0.15 : voice === "reed" ? 0.045 : 0.005;
    const decay = soft
      ? 0.45
      : voice === "organ" || voice === "pulse" || voice === "reed"
        ? 1
        : voice === "pluck"
          ? 6
          : 3.7;
    const release = soft ? 0.39 : 0.13;
    for (let i = 0; i < n; i++) {
      const t = i / rate,
        p = t * hz,
        x = i / n,
        v = wave(p),
        e = Math.min(1, t / attack, (1 - x) / release) * Math.exp(-x * decay);
      let sample = 0;
      switch (voice) {
        case "bass":
          sample = v + 0.19 * wave(2 * p);
          break;
        case "keys":
          sample =
            wave(p + 0.06 * wave(p * 2) * Math.exp(-5 * t)) +
            0.12 * wave(p * 3.002);
          break;
        case "piano":
          sample =
            v +
            0.34 * wave(p * 2.002) +
            0.18 * wave(p * 3.006) * Math.exp(-6 * t) +
            0.12 * wave(p * 1.003);
          break;
        case "pluck":
          sample =
            v +
            0.38 * wave(2 * p) +
            0.31 * wave(3 * p) +
            0.12 * noise() * Math.exp(-90 * t);
          break;
        case "reed":
          sample =
            wave(p + 0.036 * wave(5 * t) - 0.12 * Math.exp(-32 * t)) +
            0.28 * wave(2 * p) +
            0.1 * wave(4 * p);
          break;
        case "strings":
          sample =
            0.55 * v +
            0.42 * wave(p * 1.005) +
            0.3 * wave(p * 0.996) +
            0.24 * wave(p * 2.002);
          break;
        case "bell":
          sample =
            wave(p + 0.09 * wave(p * 2.5) * Math.exp(-4 * t)) +
            0.16 * wave(4.01 * p);
          break;
        case "pulse":
          sample =
            v + 0.33 * wave(3 * p) + 0.2 * wave(5 * p) + 0.14 * wave(7 * p);
          break;
        case "organ":
          sample =
            0.84 * v +
            0.23 * wave(p * 2) +
            0.24 * wave(3 * p) +
            0.12 * wave(p * 0.5);
          break;
        case "air":
          sample =
            0.6 * wave(p + 0.1 * wave(2 * t)) +
            0.4 * wave(p * 1.002) +
            0.05 * noise();
          break;
      }
      pcm[(start + i) % pcm.length] += amp * sample * e;
    }
  }
  function strike(at: number, s: string, accent: number) {
    const start = Math.floor(at * rate),
      size = Math.ceil(rate * ("kdnw".includes(s) ? 0.48 : 0.22));
    let prev = 0;
    for (let j = 0; j < size; j++) {
      const t = j / rate,
        white = noise(),
        hp = white - prev;
      prev = white;
      let v = 0;
      switch (s) {
        case "k":
          v =
            0.44 *
            wave(48 * t + 1.88 * (1 - Math.exp(-45 * t))) *
            Math.exp(-13 * t);
          break;
        case "s":
          v = (0.22 * white + 0.17 * wave(186 * t)) * Math.exp(-23 * t);
          break;
        case "h":
          v = 0.09 * hp * Math.exp(-66 * t);
          break;
        case "b":
          v = 0.046 * hp * Math.sin((Math.PI * j) / size);
          break;
        case "c":
          v = 0.21 * white * (1 + 0.5 * wave(85 * t)) * Math.exp(-20 * t);
          break;
        case "r":
          v = 0.19 * (wave(751 * t) + 0.55 * wave(471 * t)) * Math.exp(-52 * t);
          break;
        case "d":
          v =
            0.37 *
              wave(93 * t + 0.88 * (1 - Math.exp(-39 * t))) *
              Math.exp(-10 * t) +
            0.1 * wave(245 * t) * Math.exp(-23 * t);
          break;
        case "n":
        case "t": {
          const p = t * (s === "n" ? 226 : 318);
          v =
            (0.23 * wave(p) +
              0.14 * wave(2.017 * p) +
              0.08 * wave(3.064 * p) +
              0.08 * white * Math.exp(-60 * t)) *
            Math.exp(-(s === "n" ? 12 : 26) * t);
          break;
        }
        case "w":
          v =
            0.08 *
            wave((780 + variant * 100) * t + 0.9 * (1 - Math.exp(-66 * t))) *
            Math.exp(-10 * t);
      }
      pcm[(start + j) % pcm.length] +=
        v * accent * Math.min(1, (size - j) / 24);
    }
  }
  for (let bar = 0; bar < 4; bar++) {
    const degree = +harmony[bar] - 1;
    const note = (n: number) =>
      pitch(degree + 2 * (n % 4)) + 12 * Math.floor(n / 4);
    const time = (i: number, count: number) =>
      seconds * (bar + (i + (i % 2 ? swing / 100 : 0)) / count);
    for (const [i, s] of [...kit].entries())
      if (s !== ".")
        strike(
          time(i, kit.length),
          s,
          (i % 4 ? 0.82 : 1) * (bar === 3 ? 1.05 : 1),
        );
    for (const [i, s] of [...bass].entries())
      if (s !== ".")
        tone(
          time(i, bass.length),
          note(+s) - 12,
          seconds * (g === 8 ? 0.94 : g === 4 ? 0.48 : 0.23),
          0.18,
          "bass",
        );
    const strums =
      g === 2
        ? [0, 0.375, 0.625, 0.875]
        : g === 7
          ? [0.125, 0.44, 0.75]
          : g === 5 || g === 6
            ? [0, 0.5]
            : [0];
    for (const pos of strums)
      for (let j = 0; j < (g === 7 || g === 0 ? 4 : 3); j++) {
        const delay = g === 2 ? j * 0.015 : 0;
        tone(
          (bar + pos) * seconds + delay,
          note(j),
          seconds * (strums.length === 1 ? 1.1 : 0.32),
          g === 4 ? 0.104 : 0.068,
          pads[g],
        );
      }
    for (const [i, s] of [...lead].entries())
      if (s !== ".") {
        const at = time(i, lead.length),
          key = note(+s) + (g === 2 || g === 7 ? 0 : 12);
        tone(
          at,
          key,
          seconds * [0.28, 0.38, 0.18, 0.23, 0.52, 0.18, 0.091, 0.21, 0.65][g],
          0.14,
          leads[g],
        );
        if (g === 0 || g === 3 || g === 4 || g === 8)
          tone(
            at + (0.375 * seconds) / 4,
            key,
            seconds * 0.18,
            0.034,
            leads[g],
          );
      }
  }
  let low = 0;
  for (let i = 0; i < pcm.length; i++) {
    if (g === 8 || g === 0) {
      const n = noise();
      low += (0.04 + variant * 0.023) * (n - low);
      const swell = 0.71 + 0.29 * wave((i / pcm.length) * (variant + 1));
      pcm[i] +=
        g === 0 ? 0.009 * low : (variant === 0 ? 0.06 * n : 0.19 * low) * swell;
    }
    pcm[i] = 0.86 * Math.tanh(pcm[i] * 1.18);
  }
  return pcm;
}
export function duck(level: number) {
  return Math.min(1, Math.max(0, level)) * 0.23;
}
export function score(
  ac: BaseAudioContext,
  dest: AudioNode,
  mood: Mood,
  volume: number,
) {
  const pcm = renderLoop(mood, ac.sampleRate);
  const buffer = ac.createBuffer(1, pcm.length, ac.sampleRate);
  buffer.getChannelData(0).set(pcm);
  const source = ac.createBufferSource(),
    gain = ac.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  gain.connect(dest);
  const v = Math.min(1, Math.max(0, volume));
  return (
    start: number,
    duration: number,
    voices: { at: number; length: number }[],
  ) => {
    const g = gain.gain;
    g.setValueAtTime(0, start);
    g.linearRampToValueAtTime(v, start + 0.1);
    for (const { at, length } of voices) {
      g.setValueAtTime(v, start + at - 0.12);
      g.linearRampToValueAtTime(duck(v), start + at);
      g.setValueAtTime(duck(v), start + at + length);
      g.linearRampToValueAtTime(v, start + at + length + 0.18);
    }
    g.setValueAtTime(v, start + duration - 0.04);
    g.linearRampToValueAtTime(0, start + duration);
    source.start(start);
    source.stop(start + duration);
  };
}
