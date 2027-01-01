import type { Mood } from "./music";
import { score } from "./music";
export async function encodeFrames(
  canvas: HTMLCanvasElement,
  duration: number,
  paint: (seconds: number) => void,
  signal: AbortSignal,
  report: (n: number) => void,
  tracks: (AudioBuffer | undefined)[],
  times: { start: number }[],
  options: { mood?: Mood; volume?: number; duck?: boolean },
) {
  const {
    Output,
    WebMOutputFormat,
    BufferTarget,
    AudioBufferSource,
    CanvasSource,
    canEncodeVideo,
    canEncodeAudio,
  } = await import("mediabunny");
  const width = canvas.width,
    height = canvas.height,
    fps = 24,
    sampleRate = 48000,
    bitrate = 3800000;
  const sound = !!options.mood || tracks.some(Boolean);
  if (
    !(await canEncodeVideo("vp8", { width, height })) ||
    (sound &&
      !(await canEncodeAudio("opus", { sampleRate, numberOfChannels: 1 })))
  )
    return;
  const target = new BufferTarget(),
    output = new Output({ target, format: new WebMOutputFormat() });
  const video = new CanvasSource(canvas, { codec: "vp8", bitrate });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = sound
    ? new AudioBufferSource({ codec: "opus", bitrate: 96000 })
    : null;
  if (audio) output.addAudioTrack(audio);
  const count = Math.ceil(fps * duration);
  try {
    await output.start();
    const writeAudio = async () => {
      if (!audio) return;
      const mix = new OfflineAudioContext(
        1,
        Math.ceil(duration * sampleRate),
        sampleRate,
      );
      if (options.mood) {
        score(
          mix,
          mix.destination,
          options.mood,
          options.volume ?? 0.32,
        )(
          0,
          duration,
          options.duck === false
            ? []
            : tracks.flatMap((a, i) =>
                a ? [{ at: times[i].start + 0.32, length: a.duration }] : [],
              ),
        );
      }
      tracks.forEach((buffer, i) => {
        if (buffer) {
          const src = mix.createBufferSource();
          src.buffer = buffer;
          src.connect(mix.destination);
          src.start(times[i].start + 0.32);
        }
      });
      const data = await mix.startRendering();
      signal.throwIfAborted();
      await audio.add(data);
      audio.close();
    };
    const writeVideo = async () => {
      for (let n = 0; n < count; n++) {
        signal.throwIfAborted();
        const t = n / fps;
        paint(t);
        await video.add(t, Math.min(1 / fps, duration - t));
        if (n % 4 === 0) report(0.1 + (0.89 * (n + 1)) / count);
        if (n % 12 === 0) await new Promise((ok) => setTimeout(ok, 0));
      }
      video.close();
    };
    await Promise.all([writeVideo(), writeAudio()]);
    await output.finalize();
    signal.throwIfAborted();
    if (!target.buffer?.byteLength) throw Error("No frames received.");
    report(1);
    return new Blob([target.buffer], { type: "video/webm" });
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
}
