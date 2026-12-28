/**
 * The drawn version of the computer uses the measurements of the 3D model and
 * looks at it from where the 3D camera stands when idle. This file holds those
 * measurements and turns points in the room into points on the drawing.
 *
 * Room: centimetres, x to the right, y up from the desk, z toward the viewer.
 * Drawing: y down, origin at the centre of the monitor's face, PX units per
 * centimetre on that face.
 */

export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];

export const rad = (deg: number) => (deg * Math.PI) / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** A desktop case that lies flat under the monitor. */
export const UNIT = {
  width: 41.5,
  /** Height of the lid above the desk, which is where the monitor stands. */
  top: 12.1,
  depth: 39.5,
  /** The moulded front panel stands a little proud of the lid. */
  faceH: 11.9,
  faceY0: 0.4,
};

/** A 14-inch tube monitor. Its own origin is the centre of its face. */
export const MONITOR = {
  width: 37,
  height: 32.5,
  /** Opening in the bezel that the glass shows through. */
  screenW: 29.2,
  screenH: 22.2,
  /** The screen sits above centre, leaving a tall chin for the controls. */
  screenY: 1.75,
  /** Backward lean on the swivel. */
  tilt: rad(5),
  /** Swivel point, relative to the centre of the face. */
  pivot: [0, -17.05, -17] as V3,
  corner: 1.7,
  screenCorner: 1.5,
};

export const KB = {
  width: 47.6,
  depth: 17.4,
  /** Typing angle. */
  tilt: rad(6),
  /** Height of the case top above the plate the keys stand on. */
  rim: 0.8,
  /** Height of the front edge above the desk. */
  front: 1.9,
  /** How far forward of the case centre the key well sits. */
  wellZ: 1.06,
  corner: 1.15,
};

/** Shape of a keycap. */
export const CAP = { gap: 0.1, height: 0.92, side: 0.27, back: 0.19, front: 0.36 };

const MONITOR_AT: V3 = [0, UNIT.top + 4.2 + MONITOR.height / 2, -2.5];
export const KEYBOARD_Z = 6.4 + KB.depth / 2;
export const KB_LIFT = KB.front - KB.rim * Math.cos(KB.tilt) + (KB.depth / 2) * Math.sin(KB.tilt);

const ST = Math.sin(MONITOR.tilt);
const CT = Math.cos(MONITOR.tilt);
const SWIVEL: V3 = [
  MONITOR_AT[0] + MONITOR.pivot[0],
  MONITOR_AT[1] + MONITOR.pivot[1],
  MONITOR_AT[2] + MONITOR.pivot[2],
];

/** Foot of the dish the monitor swivels on, where it stands on the case. */
export const STAND: V3 = [SWIVEL[0], SWIVEL[1] - 3.4, SWIVEL[2]];

/** A point given in the monitor's own frame, lean included. */
export function mon(x: number, y: number, z: number): V3 {
  const qy = y - MONITOR.pivot[1];
  const qz = z - MONITOR.pivot[2];
  return [x + MONITOR_AT[0], SWIVEL[1] + qy * CT + qz * ST, SWIVEL[2] - qy * ST + qz * CT];
}

const SK = Math.sin(KB.tilt);
const CK = Math.cos(KB.tilt);

/** A point given in the keyboard's own frame: y is up from the key plate. */
export function kb(x: number, y: number, z: number): V3 {
  return [x, KB_LIFT + y * CK - z * SK, KEYBOARD_Z + y * SK + z * CK];
}

/** Height, in the keyboard's frame, at which a point of the case meets the desk. */
export const kbDesk = (z: number) => (z * SK - KB_LIFT) / CK;

/** Where the idle camera of the 3D version stands on a wide screen. */
export const EYE: V3 = [0, 91.1, 171.8];

/** Drawing units per centimetre on the face of the monitor. */
export const PX = 10;

const FACE = mon(0, 0, 0);
/** Distance from the eye to the plane of the monitor's face, and its height above the face centre. */
const EYE_N = (EYE[1] - FACE[1]) * ST + (EYE[2] - FACE[2]) * CT;
const EYE_U = (EYE[1] - FACE[1]) * CT - (EYE[2] - FACE[2]) * ST;

/**
 * Perspective onto a plane parallel to the monitor's face, the way a view
 * camera with a shifted lens sees it. The face comes out as a true rectangle,
 * so moving in on it later needs nothing but a plain zoom.
 */
export function project(p: V3): V2 {
  const dy = p[1] - EYE[1];
  const dz = p[2] - EYE[2];
  const k = (PX * EYE_N) / -(dy * ST + dz * CT);
  return [(p[0] - EYE[0]) * k, -(dy * CT - dz * ST) * k - EYE_U * PX];
}

/** Drawing units per centimetre at a point in the room: things further off are drawn smaller. */
export function scaleAt(p: V3) {
  return (PX * EYE_N) / -((p[1] - EYE[1]) * ST + (p[2] - EYE[2]) * CT);
}

/** Light that casts the shadows: the direction toward the lamp. */
const LAMP: V3 = [-0.284, 0.868, 0.4];

/** Where the shadow of a point lands on a level surface at the given height. */
export function shadow(p: V3, level = 0): V3 {
  const t = (p[1] - level) / LAMP[1];
  return [p[0] - LAMP[0] * t, level, p[2] - LAMP[2] * t];
}

/** Compact number for path data. */
export function num(v: number, digits = 1) {
  const s = v.toFixed(digits);
  const t = s.includes(".") ? s.replace(/\.?0+$/, "") : s;
  return t === "-0" ? "0" : t;
}

/** Path data through the given points. */
export function line(points: readonly V2[], close = true, digits = 1) {
  return `M${points.map(([x, y]) => `${num(x, digits)} ${num(y, digits)}`).join(" ")}${close ? "Z" : ""}`;
}

/** Convex outline of a set of points. */
export function hull(points: readonly V2[]): V2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: V2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: V2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * Points round a rectangle with rounded corners, centred on the origin.
 * `corner` is the number of steps in each quarter turn, `edge` the number of
 * extra points along each straight side (for sides that will end up curved).
 */
export function roundRect(hw: number, hh: number, r: number, corner = 6, edge = 0): V2[] {
  const out: V2[] = [];
  const centres: V2[] = [
    [hw - r, hh - r],
    [-(hw - r), hh - r],
    [-(hw - r), -(hh - r)],
    [hw - r, -(hh - r)],
  ];
  centres.forEach(([cx, cy], q) => {
    for (let i = 0; i <= corner; i++) {
      const a = ((q + i / corner) * Math.PI) / 2;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    const [nx, ny] = centres[(q + 1) % 4];
    const a = ((q + 1) * Math.PI) / 2;
    const from: V2 = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const to: V2 = [nx + r * Math.cos(a), ny + r * Math.sin(a)];
    for (let i = 1; i <= edge; i++) {
      const t = i / (edge + 1);
      out.push([lerp(from[0], to[0], t), lerp(from[1], to[1], t)]);
    }
  });
  return out;
}

/** Points round a level circle in the room. */
export function ring(cx: number, y: number, cz: number, r: number, steps = 48): V3[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)] as V3;
  });
}

/**
 * The `matrix(...)` that carries a flat patch onto the drawing, given where
 * its origin and the far ends of its two axes land. `unit` is the size of one
 * local unit in centimetres.
 */
export function fit(p0: V2, px: V2, py: V2, lx: number, ly: number, unit = 1) {
  const m = [
    ((px[0] - p0[0]) / lx) * unit,
    ((px[1] - p0[1]) / lx) * unit,
    ((py[0] - p0[0]) / ly) * unit,
    ((py[1] - p0[1]) / ly) * unit,
    p0[0],
    p0[1],
  ];
  return `matrix(${m.map((v, i) => num(v, i < 4 ? 4 : 1)).join(" ")})`;
}

/**
 * The same for a patch of the room: local x runs along `ux` and local y
 * along `uy` from `o`. Exact at `o` and at the far ends of both axes, and
 * within a hair in between.
 */
export function plane(o: V3, ux: V3, uy: V3, lx = 1, ly = 1) {
  return fit(
    project(o),
    project([o[0] + ux[0] * lx, o[1] + ux[1] * lx, o[2] + ux[2] * lx]),
    project([o[0] + uy[0] * ly, o[1] + uy[1] * ly, o[2] + uy[2] * ly]),
    lx,
    ly,
  );
}

/* ------------------------------------------------------------------------ */
/* Framing, shared by the drawing and by the code that zooms in on it.       */
/* ------------------------------------------------------------------------ */

/** The face of the monitor on the drawing. */
export const FACE_RECT = {
  x: (-MONITOR.width / 2) * PX,
  y: (-MONITOR.height / 2) * PX,
  w: MONITOR.width * PX,
  h: MONITOR.height * PX,
};

/** What the close view frames: the face, and the sliver of the top that shows above it. */
export const CLOSE_RECT = { ...FACE_RECT, y: FACE_RECT.y - 13, h: FACE_RECT.h + 13 };

/** Depth of the glass, which bulges toward the viewer like a slice of a sphere. */
export const glassZ = (x: number, y: number) =>
  -1.35 - (x * x + (y - MONITOR.screenY) * (y - MONITOR.screenY)) / 140;

/** The lit part of the tube on the drawing. It stops a little short of the edge of the glass. */
export const PICTURE = (() => {
  const hw = (MONITOR.screenW * 0.95) / 2;
  const hh = (MONITOR.screenH * 0.94) / 2;
  const z = -2;
  const [x0, y0] = project(mon(-hw, MONITOR.screenY + hh, z));
  const [x1, y1] = project(mon(hw, MONITOR.screenY - hh, z));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
})();

/** Everything that is drawn, shadows aside. */
export const MODEL = { x: -278, y: -176, w: 556, h: 666 };

/**
 * The window onto the drawing. At rest the machine fills two thirds of the
 * height, or four fifths of the width on a tall screen.
 */
export const VIEW = (() => {
  const w = MODEL.w / 0.8;
  const h = MODEL.h / 0.625;
  return {
    x: MODEL.x + MODEL.w / 2 - w / 2,
    y: MODEL.y + MODEL.h / 2 - h * 0.505,
    w,
    h,
  };
})();
