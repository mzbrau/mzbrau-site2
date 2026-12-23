import * as THREE from "three";
import { seeded } from "./timing";

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function paint(w: number, h: number, painter: Painter, color = true): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  painter(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const DISPLAY = '"Fraunces", Georgia, serif';
const BODY = '"Outfit", "Segoe UI", sans-serif';

/** Boards running up and down stage. Returns colour and a matching bump map. */
export function planks(): { map: THREE.Texture; bump: THREE.Texture } {
  const boards = 12;
  const draw = (bump: boolean): Painter => (ctx, w, h) => {
    const rand = seeded(41);
    const bw = w / boards;
    for (let i = 0; i < boards; i += 1) {
      const tone = 0.82 + rand() * 0.36;
      ctx.fillStyle = bump
        ? "#b0b0b0"
        : `rgb(${Math.round(92 * tone)},${Math.round(60 * tone)},${Math.round(38 * tone)})`;
      ctx.fillRect(i * bw, 0, bw, h);
      for (let g = 0; g < 46; g += 1) {
        const x = i * bw + rand() * bw;
        const dark = rand() > 0.35;
        ctx.strokeStyle = dark
          ? `rgba(20,10,4,${0.05 + rand() * 0.16})`
          : `rgba(255,214,170,${0.02 + rand() * 0.05})`;
        ctx.lineWidth = 0.6 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        const drift = (rand() - 0.5) * 10;
        ctx.bezierCurveTo(x + drift, h * 0.3, x - drift, h * 0.7, x, h);
        ctx.stroke();
      }
      const joint = rand() * h;
      ctx.fillStyle = "rgba(5,2,1,0.85)";
      ctx.fillRect(i * bw, 0, 2.5, h);
      ctx.fillRect(i * bw, joint, bw, 2.5);
      ctx.fillStyle = bump ? "#555" : "rgba(10,6,4,0.7)";
      for (const dy of [-12, 12]) {
        for (const dx of [0.2, 0.8]) {
          ctx.beginPath();
          ctx.arc(i * bw + bw * dx, (joint + dy + h) % h, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Scuffs left by years of wagons.
      for (let s = 0; s < 5; s += 1) {
        ctx.strokeStyle = `rgba(210,190,170,${0.03 + rand() * 0.05})`;
        ctx.beginPath();
        const y = rand() * h;
        ctx.moveTo(i * bw, y);
        ctx.lineTo(i * bw + bw, y + (rand() - 0.5) * 18);
        ctx.stroke();
      }
    }
  };
  const map = paint(1024, 1024, draw(false));
  const bump = paint(1024, 1024, draw(true), false);
  for (const texture of [map, bump]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(0.4, 0.4);
  }
  return { map, bump };
}

/** Velvet with a bullion fringe along the hem (v = 0). */
export function velvet(): THREE.Texture {
  return paint(256, 1024, (ctx, w, h) => {
    const rand = seeded(7);
    ctx.fillStyle = "#8e1424";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,120,120" : "20,0,4"},${rand() * 0.05})`;
      ctx.fillRect(rand() * w, rand() * h, 1.5, 10 + rand() * 40);
    }
    const hem = h * 0.055;
    ctx.fillStyle = "#c79a4b";
    ctx.fillRect(0, h - hem, w, hem);
    ctx.fillStyle = "#6d4a17";
    for (let x = 0; x < w; x += 6) ctx.fillRect(x, h - hem * 0.72, 2, hem);
    ctx.fillStyle = "#f0cf86";
    ctx.fillRect(0, h - hem, w, 6);
    ctx.fillStyle = "#c79a4b";
    ctx.fillRect(0, h - hem * 1.7, w, 5);
  });
}

/** Damask paper for the auditorium walls. */
export function damask(): THREE.Texture {
  const texture = paint(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#3a1016";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(196,120,84,0.17)";
    const motif = (cx: number, cy: number) => {
      for (let i = 0; i < 8; i += 1) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(0, -30, 8, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    };
    motif(w / 2, h / 2);
    for (const x of [0, w]) for (const y of [0, h]) motif(x, y);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** The unpainted back of a flat: canvas, stretchers and a stencilled scene mark. */
export function flatBack(mark: string): THREE.Texture {
  return paint(1024, 614, (ctx, w, h) => {
    ctx.fillStyle = "#8f8067";
    ctx.fillRect(0, 0, w, h);
    const rand = seeded(19);
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = `rgba(40,28,14,${rand() * 0.09})`;
      ctx.fillRect(rand() * w, rand() * h, rand() * 70, 1);
    }
    ctx.fillStyle = "#5e4427";
    for (const x of [0, w * 0.25, w * 0.5, w * 0.75, w - 26]) ctx.fillRect(x, 0, 26, h);
    for (const y of [0, h * 0.5, h - 26]) ctx.fillRect(0, y, w, 26);
    ctx.fillStyle = "rgba(24,16,10,0.82)";
    ctx.font = `600 64px ${BODY}`;
    ctx.fillText(mark, w * 0.29, h * 0.36);
  });
}

export function placard(scene: string, title: string, accent: string): THREE.Texture {
  return paint(512, 680, (ctx, w, h) => {
    ctx.fillStyle = "#efe2c6";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#5b1621";
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.textAlign = "center";
    ctx.fillStyle = "#5b1621";
    ctx.font = `500 42px ${BODY}`;
    ctx.fillText(scene, w / 2, 170);
    ctx.fillStyle = accent;
    ctx.fillRect(w / 2 - 50, 214, 100, 5);
    ctx.fillStyle = "#24120f";
    const words = title.split(" ");
    let size = 118;
    ctx.font = `600 ${size}px ${DISPLAY}`;
    const widest = () => Math.max(...words.map((word) => ctx.measureText(word).width));
    while (widest() > w - 130) {
      size -= 4;
      ctx.font = `600 ${size}px ${DISPLAY}`;
    }
    words.forEach((word, i) => {
      ctx.fillText(word, w / 2, 390 + (i - (words.length - 1) / 2) * size * 1.02 + size * 0.2);
    });
    ctx.font = `500 26px ${BODY}`;
    ctx.fillStyle = "#5b1621";
    ctx.fillText("Michael Browne", w / 2, h - 90);
  });
}

export function plate(text: string, fg: string, bg: string): THREE.Texture {
  return paint(256, 64, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 34px ${BODY}`;
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

export function note(command: string, body: string[]): THREE.Texture {
  return paint(300, 240, (ctx, w, h) => {
    ctx.fillStyle = "#f4e7cb";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#a0622a";
    ctx.font = `600 34px ${BODY}`;
    ctx.fillText(command, 24, 56);
    ctx.fillStyle = "#3a2c22";
    ctx.font = `400 25px ${BODY}`;
    body.forEach((line, i) => ctx.fillText(line, 24, 106 + i * 36));
  });
}

export function clockFace(): THREE.Texture {
  return paint(512, 512, (ctx, w) => {
    const c = w / 2;
    const grad = ctx.createRadialGradient(c, c, 20, c, c, c);
    grad.addColorStop(0, "#f7e7c2");
    grad.addColorStop(1, "#d3ab6a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, w);
    ctx.translate(c, c);
    ctx.fillStyle = "#2b190c";
    for (let i = 0; i < 60; i += 1) {
      ctx.save();
      ctx.rotate((i / 60) * Math.PI * 2);
      const major = i % 5 === 0;
      ctx.fillRect(major ? -4 : -1.5, -c + 16, major ? 8 : 3, major ? 28 : 14);
      ctx.restore();
    }
    ctx.font = `600 50px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2;
      ctx.fillText(n, Math.sin(a) * c * 0.68, -Math.cos(a) * c * 0.68);
    });
  });
}

export function softDot(): THREE.Texture {
  return paint(64, 64, (ctx) => {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.4)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
}

/** Samples lettering into a grid of bulb positions, one unit per text-height. */
export function bulbPoints(text: string, rows: number): { x: number; y: number }[] {
  const h = rows * 8;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  const font = `600 ${h * 0.98}px ${BODY}`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.width = w;
  canvas.height = h;
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, 8, h * 0.86);
  const data = ctx.getImageData(0, 0, w, h).data;
  const points: { x: number; y: number }[] = [];
  for (let y = 4; y < h; y += 8) {
    for (let x = 4; x < w; x += 8) {
      if (data[(y * w + x) * 4 + 3] > 120) points.push({ x: (x - w / 2) / h, y: 0.5 - y / h });
    }
  }
  return points;
}
