// Each face is a rigid rectangle one page wide. The slit separates columns
// two and three so the two rows can bow in opposite directions after folding.
export const coverAt = 93;
const ease = (v: number) => v * v * (3 - 2 * v);

export function foldSize(w: number, h: number) {
  const ratio = 420 / 594;
  return {
    pageWidth: Math.min(w * 0.23, Math.max(1, h - 32) * ratio * 0.5, 240),
    coverWidth: Math.min(w * 0.62, Math.max(1, h - 58) * ratio, 364),
  };
}

export function foldFaces(
  t: number,
  width: number,
  targetWidth = width * 1.52,
) {
  const portion = (start: number, end: number) =>
    Math.min(1, Math.max(0, (t - start) / (end - start)));
  const half = portion(0, 35),
    pinch = portion(35, 70),
    wrap = ease(portion(70, coverAt)),
    settle = ease(portion(87, 100));
  const rad = Math.PI / 180;
  const angle = 90 * pinch;
  const cos = Math.cos(rad * angle),
    sin = Math.sin(rad * angle);
  const faces = Array.from({ length: 8 }, (_, j) => {
    const top = j < 4,
      col = j % 4;
    let x = [-1 - cos, -cos, 0, cos][col],
      z = 0;
    let yaw = [0, -angle, angle, 0][col] * (top ? -1 : 1);
    if (col === 2) z = sin * (top ? -1 : 1);
    if (wrap > 0) {
      // Four arms in reading order [1,2], [3,4], [5,6], [7,8].
      const arm = col === 3 ? 0 : col === 0 ? 2 : top ? 1 : 3;
      const a = 90 * arm * (1 - wrap) + arm * wrap * 0.9;
      // The cut edges (columns 1 and 2) traverse each arm in opposite
      // directions. Column 2 and the far left face end at the spine.
      const reverse = col === 0 || col === 2;
      x = reverse ? Math.cos(a * rad) : 0;
      // Separate the paper layers at the spine as the four arms converge.
      z = (reverse ? -Math.sin(a * rad) : 0) - arm * wrap * 0.009;
      yaw = a + (reverse ? 180 : 0);
    }
    const dz = (top ? -1 : 1) * half * 0.45;
    return (
      "translate3d(" +
      x * width +
      "px,0," +
      (z * width + dz) +
      "px) rotateY(" +
      yaw +
      "deg) " +
      (top ? "rotateX(" + 180 * half + "deg) translateY(-100%)" : "")
    );
  });
  // Finish with one opaque cover. Matching the final page's camera and
  // dimensions keeps the handoff continuous without coplanar SVG layers.
  const tilt = (half - wrap) * -32 + 3 * settle;
  const turn = (pinch - wrap) * -36 - 10 * settle;
  const pose = `rotateX(${tilt}deg) rotateY(${turn}deg) rotateZ(${-3 * settle}deg)`;
  const base = width * (1 + 0.45 * wrap);
  const coverWidth = base + (targetWidth - base) * settle;
  const scale = coverWidth / Math.max(width, 0.001);
  const x = -width * wrap * 0.5;
  const y = -width * (594 / 420) * 0.5 * half;
  const view = `${pose} scale(${scale}) translate3d(${x}px,${y}px,0)`;
  return { faces, view, pose, coverWidth, coverOnly: t >= coverAt };
}
