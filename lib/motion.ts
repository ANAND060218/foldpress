export const effects = ["None", "Rain", "Clouds", "Stars", "Snow"] as const;
export type Effect = (typeof effects)[number];
export function sceneEffect(
  ctx: CanvasRenderingContext2D,
  e: Effect,
  t: number,
) {
  if (e === "None") return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 420, 594);
  ctx.clip();
  for (let i = 0; i < (e === "Clouds" ? 4 : 42); i++) {
    const seed = (i * 173.64) % 419,
      x = (seed + 21 * Math.sin(i + t)) % 420,
      y = ((i * 89.58 + t * (e === "Rain" ? 295 : 38)) % 620) - 15;
    ctx.fillStyle = "#fff";
    ctx.globalAlpha = 0.7;
    if (e === "Clouds") {
      ctx.globalAlpha = 0.43;
      const a = ((seed + t * (11 + 2 * i)) % 600) - 100;
      for (const [j, k, r] of [
        [0, 0, 18],
        [22, -9, 24],
        [46, 0, 15],
      ]) {
        ctx.beginPath();
        ctx.arc(a + j, 81 + i * 78 + k, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e === "Rain") {
      ctx.strokeStyle = "#75bced";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(seed, y);
      ctx.lineTo(seed - 6, y + 18);
      ctx.stroke();
    } else if (e === "Stars") {
      ctx.globalAlpha = 0.52 + 0.47 * Math.cos(3 * t + i);
      ctx.fillStyle = i % 2 ? "#ffd166" : "white";
      const a = 18 + (seed % 384),
        b = 60 + ((i * 117) % 397);
      ctx.beginPath();
      ctx.moveTo(a - 6, b);
      ctx.lineTo(a, b - 2);
      ctx.lineTo(a + 2, b - 9);
      ctx.lineTo(a + 3, b - 2);
      ctx.lineTo(a + 9, b);
      ctx.lineTo(a + 3, b + 2);
      ctx.lineTo(a + 2, b + 9);
      ctx.lineTo(a, b + 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 3), 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
}
export function speakingAt(clip: AudioBuffer | undefined, t: number) {
  if (!clip || t < 0 || t >= clip.duration) return false;
  const channel = clip.getChannelData(0),
    start = Math.floor(clip.sampleRate * t);
  let energy = 0;
  for (let i = start; i < Math.min(channel.length, start + 900); i += 6)
    energy += channel[i] ** 2;
  return energy > 0.018;
}
