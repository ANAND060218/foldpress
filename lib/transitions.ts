export const transitions = {
  fade: "Fade",
  slide: "Slide Left",
  up: "Slide Up",
  in: "Zoom In",
  out: "Zoom Out",
  page: "Page Turn",
  wipe: "Wipe Diagonal",
  iris: "Iris Circle Reveal",
  flash: "Flash Cut",
  blur: "Blur Dissolve",
} as const;
export type Transition = keyof typeof transitions;
type Paint = () => void;
export function ease(x: number) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
}
// Paint page content only. The header, timed subtitles and progress stay stationary.
export function transition(
  g: CanvasRenderingContext2D,
  kind: Transition,
  step: number,
  x: number,
  y: number,
  w: number,
  h: number,
  back: Paint,
  front: Paint,
) {
  const u = ease(step),
    cx = x + w / 2,
    cy = y + h / 2;
  if (u === 1) {
    front();
    return;
  }
  if (u === 0) {
    back();
    return;
  }
  const draw = (fn: Paint, alpha = 1, dx = 0, dy = 0, scale = 1, blur = 0) => {
    g.save();
    g.globalAlpha *= alpha;
    g.translate(cx + dx, cy + dy);
    g.scale(scale, scale);
    g.translate(-cx, -cy);
    if (blur) g.filter = "blur(" + blur + "px)";
    fn();
    g.restore();
  };
  g.save();
  switch (kind) {
    case "slide":
    case "up": {
      const dx = kind === "slide" ? w * 1.1 : 0,
        dy = kind === "up" ? h * 1.12 : 0;
      g.beginPath();
      g.rect(x - w * 0.055, y - h * 0.056, w * 1.11, h * 1.112);
      g.clip();
      draw(back, 1, -dx * u, -dy * u);
      draw(front, 1, dx * (1 - u), dy * (1 - u));
      break;
    }
    case "in":
    case "out": {
      const dir = kind === "in" ? 1 : -1;
      draw(back, 1 - u, 0, 0, 1 + dir * u * 0.18);
      draw(front, u, 0, 0, 1 - dir * (1 - u) * 0.18);
      break;
    }
    case "wipe":
    case "iris": {
      back();
      g.beginPath();
      if (kind === "iris")
        g.arc(cx, cy, 0.61 * Math.hypot(w, h) * u, 0, Math.PI * 2);
      else {
        const stop = x + w * (1.52 * u - 0.08);
        g.moveTo(x - w * 0.1, y - 0.1 * h);
        g.lineTo(stop, y - 0.1 * h);
        g.lineTo(stop - 0.36 * w, y + 1.1 * h);
        g.lineTo(x - 0.1 * w, y + 1.1 * h);
        g.closePath();
      }
      g.clip();
      front();
      break;
    }
    case "flash": {
      draw(u < 0.5 ? back : front);
      g.globalAlpha *= 0.85 * Math.sin(Math.PI * u) ** 4;
      g.fillStyle = "#fff7dd";
      g.fillRect(x - 0.05 * w, y - 0.055 * h, 1.1 * w, 1.11 * h);
      break;
    }
    case "blur": {
      const px = Math.sin(Math.PI * u) * Math.min(10, w * 0.02);
      draw(back, 1 - u, 0, 0, 1, px);
      draw(front, u, 0, 0, 1, px);
      break;
    }
    case "page": {
      // A curved fold travels right to left. Draw the rolled paper's reverse
      // with a reflected piece of the outgoing artwork, highlight and cast shadow.
      front();
      const bend = Math.sin(Math.PI * u),
        fold = x + w * (1.07 - 1.14 * u),
        radius = w * 0.2 * bend,
        top = y - 0.05 * h,
        bottom = y + 1.05 * h;
      const crease = (offset: number, reverse = false) => {
        const a = fold + offset;
        g.quadraticCurveTo(
          a + radius * 0.6,
          cy,
          a + (reverse ? radius * 0.13 : -radius * 0.13),
          reverse ? top : bottom,
        );
      };
      g.save();
      g.beginPath();
      g.moveTo(x - 0.08 * w, top);
      g.lineTo(fold + radius * 0.13, top);
      crease(0);
      g.lineTo(x - 0.08 * w, bottom);
      g.closePath();
      g.clip();
      back();
      g.restore();
      if (radius > 0.05) {
        const glow = g.createLinearGradient(fold - radius, 0, fold + radius, 0);
        glow.addColorStop(0, "#111e2800");
        glow.addColorStop(0.58, "#10172070");
        glow.addColorStop(1, "#111e2800");
        g.fillStyle = glow;
        g.fillRect(fold - radius, y, 2 * radius, h);
        g.beginPath();
        g.moveTo(fold + radius * 0.13, top);
        crease(0);
        g.lineTo(fold - radius * 0.98, bottom - radius * 0.5);
        g.quadraticCurveTo(
          fold - radius * 0.4,
          cy,
          fold - radius * 0.64,
          top + radius * 0.35,
        );
        g.closePath();
        g.clip();
        g.fillStyle = "#f8e7ce";
        g.fillRect(x - w, top, 3 * w, 1.2 * h);
        g.save();
        g.translate(2 * fold, 0);
        g.scale(-1, 1);
        g.globalAlpha = 0.13;
        back();
        g.restore();
        const paper = g.createLinearGradient(
          fold - radius,
          0,
          fold + radius * 0.33,
          0,
        );
        paper.addColorStop(0, "#4729176b");
        paper.addColorStop(0.49, "#ffffffcc");
        paper.addColorStop(1, "#66452b70");
        g.fillStyle = paper;
        g.fillRect(x - w, top, 3 * w, 1.2 * h);
      }
      break;
    }
    default:
      draw(back);
      draw(front, u);
  }
  g.restore();
}
