export const effects = [
  "None",
  "Rain",
  "Heavy Storm",
  "Snow",
  "Drifting Clouds",
  "Twinkling Stars",
  "Falling Leaves",
  "Cherry Blossoms",
  "Fireflies",
  "Confetti",
  "Sparkles",
  "Floating Hearts",
  "Rising Bubbles",
  "Dust Motes",
  "Film Grain",
  "Vintage Vignette",
  "Speed Lines",
  "Halftone Pulse",
  "Sun Rays",
  "Lightning Flash",
  "Neon Scanlines",
] as const;
export const intensities = ["Subtle", "Medium", "Bold"] as const;
export type Effect = (typeof effects)[number];
export type Intensity = (typeof intensities)[number];
type Context = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const mod = (a: number, n: number) => ((a % n) + n) % n;
export function seed(index: number, salt = 0) {
  let n = Math.imul(index + 113, 0x45d9f3b) ^ Math.imul(salt + 87, 0x27d4eb2d);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const warm = ["#ff764a", "#ffcc48", "#ff5f87", "#5ae1c8", "#b2a2ff"];
// Every particle is a pure function of its index and time. Seeking and preview need no state.
export function sceneEffect(
  g: Context,
  e: Effect,
  t: number,
  intensity: Intensity = "Medium",
) {
  if (e === "None") return;
  const a = intensities.indexOf(intensity),
    density = [0.53, 1, 1.6][a],
    opacity = g.globalAlpha * [0.48, 0.77, 0.99][a];
  const alpha = (v: number) => {
    g.globalAlpha = opacity * v;
  };
  const dot = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  const line = (x: number, y: number, u: number, v: number) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
  };
  g.save();
  g.beginPath();
  g.rect(0, 0, 420, 594);
  g.clip();
  g.lineCap = "round";
  const frame = Math.floor(t * 24);
  if (e === "Vintage Vignette") {
    const grad = g.createRadialGradient(
      210,
      297,
      92 + 8 * Math.sin(2 * t),
      210,
      297,
      362,
    );
    grad.addColorStop(0, "#ad5c0d00");
    grad.addColorStop(0.65, "#73390449");
    grad.addColorStop(1, "#270d0cec");
    alpha(0.96);
    g.fillStyle = grad;
    g.fillRect(0, 0, 420, 594);
  } else if (e === "Film Grain") {
    for (let i = 0; i < 1300 * density; i++) {
      alpha(seed(i, 8) * 0.34);
      g.fillStyle = i % 2 ? "#fff" : "#111";
      g.fillRect(seed(i, frame) * 420, seed(i, frame + 321) * 594, 1.5, 1.5);
    }
  } else if (e === "Halftone Pulse") {
    g.fillStyle = "#213445";
    alpha(0.37);
    const step = [22, 18, 14][a];
    for (let y = 0; y < 606; y += step)
      for (let x = 0; x < 428; x += step)
        dot(
          x + (((y / step) % 2) * step) / 2,
          y,
          step * (0.17 + 0.11 * Math.sin(4 * t - 0.035 * x - 0.025 * y)),
        );
  } else if (e === "Sun Rays") {
    g.translate(66, -12);
    g.rotate(0.08 * Math.sin(t));
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 650);
    gradient.addColorStop(0, "#fff4b4");
    gradient.addColorStop(1, "#ffe28200");
    g.fillStyle = gradient;
    alpha(0.53);
    for (let j = 0; j < 15; j++) {
      g.rotate(0.16);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(680, 0);
      g.lineTo(680, 43 + 8 * Math.sin(t + j));
      g.fill();
    }
  } else if (e === "Neon Scanlines") {
    g.fillStyle = "#0afbe9";
    alpha(0.28);
    for (let y = (t * 24) % 7; y < 594; y += 7) g.fillRect(0, y, 420, 1.2);
    const y = ((t * 112) % 714) - 60,
      grad = g.createLinearGradient(0, y - 32, 0, y + 32);
    grad.addColorStop(0, "#00fff000");
    grad.addColorStop(0.5, "#78fef6ab");
    grad.addColorStop(1, "#00fff000");
    g.fillStyle = grad;
    alpha(0.86);
    g.fillRect(0, y - 32, 420, 64);
  } else if (e === "Lightning Flash") {
    // A single soft pulse per cycle, with a stationary fork during each strike.
    const n = Math.floor(t / 2.9),
      strength = Math.exp(-((((t % 2.9) - 0.51) / 0.245) ** 2));
    alpha(0.17 * strength);
    g.fillStyle = "#eef4ff";
    g.fillRect(0, 0, 420, 594);
    g.strokeStyle = "#f7fdff";
    g.shadowColor = "#5367fc";
    g.shadowBlur = 8;
    g.lineWidth = 3;
    alpha(0.92 * strength);
    let x = 80 + seed(n) * 240,
      y = 0;
    for (let i = 1; i < 16; i++) {
      const u = x + seed(i, n) * 62 - 32,
        v = y + 24;
      line(x, y, u, v);
      if (i % 5 === 0) line(x, y, x + 58, y + 57);
      x = u;
      y = v;
    }
  } else {
    const count =
      e === "Drifting Clouds"
        ? 5
        : e === "Heavy Storm"
          ? 145
          : e === "Rain"
            ? 74
            : e === "Speed Lines"
              ? 55
              : 32;
    for (let i = 0; i < Math.ceil(count * density); i++) {
      const k = seed(i, 1),
        j = seed(i, 2),
        p = seed(i, 3),
        speed = 0.55 + k,
        r = 1.1 + 3 * p;
      const x = mod(480 * j + 14 * Math.sin(1.5 * t + i), 480) - 30,
        y = mod(660 * p + speed * 52 * t, 660) - 33;
      const rise = 594 - y;
      g.fillStyle = "#ffffff";
      alpha(0.4 + 0.5 * k);
      switch (e) {
        case "Rain":
        case "Heavy Storm": {
          const heavy = e === "Heavy Storm",
            v = mod(p * 675 + (heavy ? 510 : 295) * t * speed, 675) - 35;
          const u = mod(500 * j - t * (heavy ? 130 : 45) * speed, 500) - 40;
          g.lineWidth = 0.7 + 1.5 * k;
          g.strokeStyle = i % 3 ? "#8ac8ff" : "#e1fbff";
          line(u, v, u - (heavy ? 13 : 4), v + (heavy ? 42 : 16));
          break;
        }
        case "Snow":
          dot(x, y, r);
          break;
        case "Drifting Clouds": {
          const u = mod(j * 680 + t * (14 + i * 3), 680) - 120,
            v = 40 + k * 290;
          alpha(0.39);
          g.beginPath();
          for (const [dx, dy, r] of [
            [0, 0, 21],
            [25, -12, 30],
            [58, -2, 23],
            [80, 2, 16],
          ]) {
            g.moveTo(u + dx + r, v + dy);
            g.arc(u + dx, v + dy, r, 0, tau);
          }
          g.fill();
          break;
        }
        case "Twinkling Stars":
        case "Sparkles": {
          const s = e === "Sparkles",
            u = s ? x : j * 420,
            v = s ? rise : p * 594,
            sz = (s ? 13 : 8) * (0.57 + 0.42 * Math.cos(t * 4 + i));
          g.fillStyle = s ? "#fff7cf" : i % 2 ? "white" : "#ffcf52";
          g.beginPath();
          for (let a = 0; a < 8; a++) {
            const radius = a % 2 ? sz * 0.25 : sz;
            g.lineTo(
              u + Math.cos((a * tau) / 8) * radius,
              v + Math.sin((a * tau) / 8) * radius,
            );
          }
          g.closePath();
          g.fill();
          if (s) dot(u + 8, v - 7, 1.6);
          break;
        }
        case "Confetti":
        case "Falling Leaves":
        case "Cherry Blossoms": {
          g.save();
          g.translate(x, y);
          g.rotate(i + t * speed * 2);
          g.fillStyle = warm[i % 5];
          if (e === "Confetti") g.fillRect(-r, -6, r * 2, 12);
          else if (e === "Cherry Blossoms") {
            g.fillStyle = i % 2 ? "#ff92ba" : "#ffe3eb";
            for (let v = 0; v < 5; v++) {
              dot(0, 4, 3);
              g.rotate(tau / 5);
            }
            g.fillStyle = "#f5ad5d";
            dot(0, 0, 2);
          } else {
            g.fillStyle = ["#dc6920", "#d3a321", "#8b9946"][i % 3];
            g.beginPath();
            g.moveTo(-10, 0);
            g.quadraticCurveTo(0, -11, 10, 0);
            g.quadraticCurveTo(0, 11, -10, 0);
            g.fill();
            g.strokeStyle = "#743611";
            line(-11, 0, 4, 0);
          }
          g.restore();
          break;
        }
        case "Fireflies":
        case "Dust Motes": {
          const fire = e === "Fireflies";
          alpha((fire ? 0.5 : 0.26) * (0.95 + 0.7 * Math.sin(t * 2 + i)));
          g.fillStyle = fire ? "#f9ff84" : "#fff3ce";
          if (fire) {
            g.shadowColor = "#fbff20";
            g.shadowBlur = 9;
          }
          dot(
            x,
            mod(600 * p - t * 13 * speed + 11 * Math.sin(i + t), 600),
            r * (fire ? 0.83 : 0.62),
          );
          break;
        }
        case "Floating Hearts":
          g.fillStyle = i % 2 ? "#e44468" : "#ff9aa6";
          g.beginPath();
          g.moveTo(x, rise + 8);
          g.bezierCurveTo(x - 18, rise - 3, x - 5, rise - 13, x, rise - 6);
          g.bezierCurveTo(x + 5, rise - 13, x + 18, rise - 3, x, rise + 8);
          g.fill();
          break;
        case "Rising Bubbles":
          g.strokeStyle = "#b0f7ff";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x, rise, r * 3, 0, tau);
          g.stroke();
          dot(x - r, rise - r, 1.7);
          break;
        case "Speed Lines": {
          const angle = i * 2.4,
            c = Math.cos(angle),
            s = Math.sin(angle),
            inner = 116 + mod(p * 155 + t * 90, 155);
          g.lineWidth = 1 + k * 2;
          g.strokeStyle = i % 2 ? "#ffffff" : "#152936";
          line(
            210 + c * inner,
            297 + 1.35 * s * inner,
            210 + c * 343,
            297 + s * 470,
          );
          break;
        }
      }
    }
  }
  g.restore();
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
