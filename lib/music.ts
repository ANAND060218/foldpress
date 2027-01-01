// Original instrumental patterns. Generated PCM, no audio downloads or samples.
export const moods = [
  "Calm Lo-Fi",
  "Warm Piano",
  "Happy Acoustic",
  "Rainy Night",
  "Nostalgic Tape",
  "Upbeat Spark",
] as const;
export type Mood = (typeof moods)[number];
const recipes = [
  [76, [48, 52, 55, 50], [0, 7, 14, 3, 10, 7, 15, 10]],
  [84, [53, 48, 50, 55], [0, 7, 16, 12, 19, 16, 7, 12]],
  [112, [50, 55, 52, 57], [0, 12, 7, 16, 7, 19, 12, 16]],
  [64, [45, 50, 48, 43], [0, 10, 15, 7, 19, 14, 10, 7]],
  [89, [51, 46, 48, 53], [0, 7, 10, 14, 12, 15, 10, 19]],
  [126, [48, 53, 57, 55], [0, 19, 16, 7, 14, 19, 12, 24]],
] as const;
export function renderLoop(mood: Mood, rate: number) {
  const m = moods.indexOf(mood);
  const [bpm, roots, steps] = recipes[m];
  const beat = 60 / bpm;
  const pcm = new Float32Array(Math.round(beat * 16 * rate));
  const tau = Math.PI * 2;
  let seed = 3931 + m;
  const noise = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  function note(
    at: number,
    key: number,
    amp: number,
    len: number,
    bass = false,
  ) {
    const hz = 440 * Math.pow(2, (key - 69) / 12),
      offset = Math.round(at * beat * rate),
      size = Math.floor(len * beat * rate);
    for (let j = 0; j < size; j++) {
      const t = j / rate,
        x = j / size,
        phase = tau * hz * t + (m === 4 ? 0.19 * Math.sin(26 * t) : 0);
      const env =
        Math.min(1, t / (m === 3 ? 0.06 : 0.009)) *
        Math.exp(-x * (m === 2 ? 6 : 3.8)) *
        Math.min(1, (1 - x) * 18);
      const harmonic = bass
        ? 0
        : 0.25 * Math.sin(phase * 2.002) +
          [0.05, 0.13, 0.21, 0.02, 0.09, 0.19][m] *
            Math.sin(phase * 3) *
            Math.exp(-t * 6);
      pcm[(offset + j) % pcm.length] +=
        amp * env * (Math.sin(phase) + harmonic);
    }
  }
  roots.forEach((root, bar) => {
    note(bar * 4, root - 12, 0.21, 3.98, true);
    steps.forEach((n, i) => {
      const at = bar * 4 + i / 2 + (i % 2 && m === 0 ? 0.056 : 0);
      if (m === 3 && i % 2) return;
      note(
        at,
        root + n + (bar === 3 && i === 7 ? -7 : 0),
        0.17,
        m === 3 ? 3 : 1.4,
      );
      if (m === 1 && i % 4 === 0) note(at, root + 7, 0.11, 2.5);
      if (m === 2 && i % 2) note(at + 0.024, root + 12, 0.09, 0.71);
      if ([0, 2, 5].includes(m)) {
        const pos = Math.floor(at * rate * beat);
        for (let j = 0; j < 0.11 * rate; j++) {
          const t = j / rate;
          pcm[(pos + j) % pcm.length] +=
            (i % 4 === 0
              ? 0.23 * Math.sin(tau * (92 * t - 225 * t * t))
              : 0.047 * noise()) * Math.exp(-t * (i % 2 ? 84 : 38));
        }
      }
    });
  });
  let low = 0;
  for (let i = 0; i < pcm.length; i++) {
    if (m === 3 || m === 4) {
      low += 0.24 * (noise() - low);
      pcm[i] += low * (m === 3 ? 0.07 : 0.017);
    }
    pcm[i] = Math.tanh(pcm[i]) * 0.85;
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
