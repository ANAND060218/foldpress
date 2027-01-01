// Fill only the connected component of the sampled background, using the original RGB seed.
export function flood(
  d: Uint8ClampedArray,
  w: number,
  x: number,
  y: number,
  tolerance: number,
) {
  const origin = y * w + x,
    rows = d.length / (4 * w),
    target = d.slice(origin * 4, origin * 4 + 3);
  if (!d[origin * 4 + 3]) return;
  const queue = new Int32Array(w * rows);
  let count = 0;
  function visit(p: number) {
    const i = p * 4;
    if (
      !d[i + 3] ||
      (d[i] - target[0]) ** 2 +
        (d[i + 1] - target[1]) ** 2 +
        (d[i + 2] - target[2]) ** 2 >
        3 * tolerance ** 2
    )
      return;
    d[i + 3] = 0;
    queue[count++] = p;
  }
  visit(origin);
  for (let j = 0; j < count; j++) {
    const p = queue[j];
    if (p % w) visit(p - 1);
    if (p % w < w - 1) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p < w * (rows - 1)) visit(p + w);
  }
}
