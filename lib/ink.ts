export type Finish = "color" | "mono" | "riso";
const clamp = (n: number) => Math.max(0, Math.min(1, n));
// Simulate two ink screens at opposite angles, preserving solid dark lettering.
export function screen(d: Uint8ClampedArray, w: number, scale: number) {
  const pitch = 3.8 * scale;
  const dot = (x: number, y: number, ink: number) => {
    if (ink > 0.94) return 1;
    const a = x / pitch,
      b = y / pitch;
    const distance = (a - Math.round(a)) ** 2 + (b - Math.round(b)) ** 2;
    return (
      clamp((ink * 0.37 - distance) * 11 * scale + 0.32) * Math.min(1, ink * 7)
    );
  };
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255,
      g = d[i + 1] / 255,
      b = d[i + 2] / 255,
      x = (i / 4) % w,
      y = Math.floor(i / 4 / w);
    const navy = dot(
      x * 0.866 - y * 0.5,
      y * 0.866 + x * 0.5,
      clamp(1.18 * (1 - r) + 0.18 * (b - g)),
    );
    const coral = dot(
      x * 0.866 + y * 0.5 + scale,
      y * 0.866 - x * 0.5,
      clamp((r - g) * 1.25 + (g - b) * 0.32 + 0.16 * (1 - g)),
    );
    d[i] = 255 - 232 * navy - 7 * coral;
    d[i + 1] = 248 - 178 * navy - 168 * coral + 132 * navy * coral;
    d[i + 2] = 226 - 124 * navy - 170 * coral + 103 * navy * coral;
  }
}
// A print warning, not a physical measurement of absorption or printer ink.
export function coverage(d: Uint8ClampedArray) {
  let dense = 0;
  for (let i = 0; i < d.length; i += 4)
    if (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] < 90) dense++;
  return Math.round((400 * dense) / d.length);
}
