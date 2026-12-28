import * as THREE from "three";
import { COLS, KEYS, ROWS, type KeyDef } from "./keyboardLayout";

/** Shape of a keycap in centimetres, shared by the mesh and its legend. */
export const CAP = {
  gap: 0.1,
  height: 0.92,
  side: 0.27,
  back: 0.19,
  front: 0.36,
};

export const CAP_COLORS = { pearl: "#dedacb", pebble: "#9c9889" };

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** A small deterministic generator so the grain is the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Height map for moulded ABS: fine speckle over slightly larger blotches.
 * Tiles in both directions.
 */
export function makeGrainTexture(size = 256) {
  const rand = rng(7);
  const layer = (cells: number) => {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = rand();
    return (x: number, y: number) => {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const x0 = Math.floor(fx) % cells;
      const y0 = Math.floor(fy) % cells;
      const x1 = (x0 + 1) % cells;
      const y1 = (y0 + 1) % cells;
      const tx = fx - Math.floor(fx);
      const ty = fy - Math.floor(fy);
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = g[y0 * cells + x0] * (1 - sx) + g[y0 * cells + x1] * sx;
      const b = g[y1 * cells + x0] * (1 - sx) + g[y1 * cells + x1] * sx;
      return a * (1 - sy) + b * sy;
    };
  };
  const fine = layer(size);
  const mid = layer(size / 2);
  const coarse = layer(size / 8);

  const c = canvas(size, size);
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = fine(x, y) * 0.5 + mid(x, y) * 0.35 + coarse(x, y) * 0.15;
      const o = (y * size + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(v * 255);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One texture holding the colour and legend of every keycap, seen from above. */
export function makeKeyAtlas(anisotropy: number) {
  const PPU = 176;
  const c = canvas(COLS * PPU, ROWS * PPU);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = CAP_COLORS.pearl;
  ctx.fillRect(0, 0, c.width, c.height);

  const toU = (cm: number) => cm / 1.905;
  const left = toU(CAP.gap / 2 + CAP.side);
  const top = toU(CAP.gap / 2 + CAP.back);

  const drawLegend = (k: KeyDef) => {
    const x = (k.x + left) * PPU;
    const y = (k.y + top) * PPU;
    ctx.fillStyle = "#34322c";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    if (k.kind === "alpha") {
      ctx.font = `600 ${0.37 * PPU}px ${SANS}`;
      ctx.fillText(k.legend[0], x + 0.05 * PPU, y + 0.07 * PPU);
    } else if (k.kind === "pair") {
      ctx.font = `500 ${0.27 * PPU}px ${SANS}`;
      ctx.fillText(k.legend[0], x + 0.06 * PPU, y + 0.04 * PPU);
      ctx.fillText(k.legend[1], x + 0.06 * PPU, y + 0.34 * PPU);
    } else if (k.kind === "word") {
      ctx.font = `500 ${0.168 * PPU}px ${SANS}`;
      k.legend.forEach((line, i) =>
        ctx.fillText(line, x + 0.04 * PPU, y + (0.07 + i * 0.19) * PPU),
      );
    }
  };

  for (const k of KEYS) {
    ctx.fillStyle = CAP_COLORS[k.tone];
    ctx.fillRect(k.x * PPU, k.y * PPU, k.w * PPU, k.h * PPU);
  }
  for (const k of KEYS) drawLegend(k);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export interface LabelLine {
  text: string;
  /** Font size as a fraction of the label height. */
  size: number;
  /** Position as fractions of the label, from the top-left. */
  x: number;
  y: number;
  weight?: number;
  italic?: boolean;
  align?: CanvasTextAlign;
  color?: string;
  spacing?: number;
}

/** Ink printed straight onto the plastic. Transparent everywhere else. */
export function makeLabel(lines: LabelLine[], aspect: number, px = 256) {
  const c = canvas(Math.round(px * aspect), px);
  const ctx = c.getContext("2d")!;
  ctx.textBaseline = "middle";
  for (const l of lines) {
    ctx.font = `${l.italic ? "italic " : ""}${l.weight ?? 600} ${l.size * px}px ${SANS}`;
    ctx.fillStyle = l.color ?? "#3d3a33";
    ctx.textAlign = l.align ?? "left";
    if (l.spacing) ctx.letterSpacing = `${l.spacing * px}px`;
    else ctx.letterSpacing = "0px";
    ctx.fillText(l.text, l.x * c.width, l.y * px);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abfgcd",
};

/** The two-digit speed readout on the front of the case. */
export function makeSevenSegment(digits: string) {
  const W = 256;
  const H = 144;
  const c = canvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  const dw = 62;
  const dh = 104;
  const t = 13;
  const gap = 34;
  const x0 = (W - (dw * digits.length + gap * (digits.length - 1))) / 2;
  const y0 = (H - dh) / 2;

  const seg = (x: number, y: number, w: number, h: number) => {
    const b = Math.min(w, h) / 2;
    ctx.beginPath();
    if (w > h) {
      ctx.moveTo(x + b, y);
      ctx.lineTo(x + w - b, y);
      ctx.lineTo(x + w, y + b);
      ctx.lineTo(x + w - b, y + h);
      ctx.lineTo(x + b, y + h);
      ctx.lineTo(x, y + b);
    } else {
      ctx.moveTo(x, y + b);
      ctx.lineTo(x + b, y);
      ctx.lineTo(x + w, y + b);
      ctx.lineTo(x + w, y + h - b);
      ctx.lineTo(x + b, y + h);
      ctx.lineTo(x, y + h - b);
    }
    ctx.closePath();
    ctx.fill();
  };

  digits.split("").forEach((d, i) => {
    const x = x0 + i * (dw + gap);
    const half = (dh - t) / 2;
    const shapes: Record<string, [number, number, number, number]> = {
      a: [x + 3, y0, dw - 6, t],
      g: [x + 3, y0 + half, dw - 6, t],
      d: [x + 3, y0 + dh - t, dw - 6, t],
      f: [x, y0 + 3, t, half - 2],
      b: [x + dw - t, y0 + 3, t, half - 2],
      e: [x, y0 + half + t - 1, t, half - 2],
      c: [x + dw - t, y0 + half + t - 1, t, half - 2],
    };
    for (const [name, r] of Object.entries(shapes)) {
      ctx.fillStyle = (SEGMENTS[d] ?? "").includes(name) ? "#ffffff" : "#1c1c1c";
      seg(...r);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
