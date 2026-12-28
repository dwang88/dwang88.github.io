import * as THREE from "three";

/**
 * Almost every part of the computer is a rounded rectangle whose size and
 * depth change along one axis: the bezel, the tube housing, the keycaps,
 * the keyboard case. `rectLoft` skins a stack of such rings into one mesh.
 *
 * Rings are drawn in the XY plane, counter-clockwise seen from +Z, and are
 * stacked along Z.
 */
export interface RectRing {
  w: number;
  h: number;
  r: number;
  cx?: number;
  cy?: number;
  z: number;
  /** Depth per point, for rings that follow a curved surface. Overrides z. */
  zf?: (x: number, y: number) => number;
  /** Hard crease at this ring instead of a smooth blend. */
  sharp?: boolean;
}

export interface LoftOptions {
  /** Segments per corner arc. */
  seg?: number;
  /** Segments per straight edge. Raise it when rings use `zf`. */
  edgeSeg?: number;
  capStart?: boolean;
  capEnd?: boolean;
  /** Reverse the faces. Needed when the rings grow outward or run toward -Z. */
  flip?: boolean;
  /** Texture tiles per unit of surface. */
  uvScale?: number;
}

function ringPoints(ring: RectRing, seg: number, edgeSeg: number) {
  const hw = Math.max(ring.w / 2, 1e-4);
  const hh = Math.max(ring.h / 2, 1e-4);
  const r = Math.max(1e-4, Math.min(ring.r, hw, hh));
  const cx = ring.cx ?? 0;
  const cy = ring.cy ?? 0;
  const corners = [
    [hw - r, -hh + r, -Math.PI / 2],
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
  ];
  const arc = (k: number, i: number): [number, number] => {
    const [x, y, a0] = corners[k];
    const a = a0 + (i / seg) * (Math.PI / 2);
    return [cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r];
  };
  const pts: THREE.Vector3[] = [];
  const add = (x: number, y: number) =>
    pts.push(new THREE.Vector3(x, y, ring.zf ? ring.zf(x, y) : ring.z));

  for (let k = 0; k < 4; k++) {
    for (let i = 0; i <= seg; i++) add(...arc(k, i));
    const a = arc(k, seg);
    const b = arc((k + 1) % 4, 0);
    for (let i = 1; i < edgeSeg; i++) {
      const t = i / edgeSeg;
      add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    }
  }
  return pts;
}

export function rectLoft(rings: RectRing[], opts: LoftOptions = {}) {
  const seg = opts.seg ?? 6;
  const edgeSeg = opts.edgeSeg ?? 1;
  const k = opts.uvScale ?? 0.16;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const seams: [number, number][] = [];
  let n = 0;

  // Every ring takes its distance-around from the largest ring, and each
  // point keeps its own distance-along, so the grain neither shears nor
  // stretches where rings differ in size or spacing.
  const all = rings.map((ring) => ringPoints(ring, seg, edgeSeg));
  const perimeter = (pts: THREE.Vector3[]) =>
    pts.reduce((sum, p, j) => sum + p.distanceTo(pts[(j + 1) % pts.length]), 0);
  const widest = all.reduce((a, b) => (perimeter(b) > perimeter(a) ? b : a));
  const around = [0];
  for (let j = 1; j <= widest.length; j++) {
    around.push(around[j - 1] + widest[j % widest.length].distanceTo(widest[j - 1]));
  }

  const pushRow = (pts: THREE.Vector3[], v: Float32Array) => {
    const start = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      const p = pts[j % n];
      pos.push(p.x, p.y, p.z);
      uv.push(around[j] * k, v[j % n] * k);
    }
    seams.push([start, start + n]);
    return start;
  };

  const tri = (a: number, b: number, c: number) =>
    opts.flip ? idx.push(a, c, b) : idx.push(a, b, c);

  let prevRow = -1;
  let prevPts: THREE.Vector3[] | null = null;
  let v = new Float32Array(0);
  let first: THREE.Vector3[] = [];
  let last: THREE.Vector3[] = [];

  rings.forEach((ring, i) => {
    const pts = all[i];
    n = pts.length;
    if (i === 0) {
      first = pts;
      v = new Float32Array(n);
    }
    last = pts;
    if (prevPts) {
      for (let j = 0; j < n; j++) v[j] += pts[j].distanceTo(prevPts[j]);
    }
    let row = pushRow(pts, v);
    if (prevRow >= 0) {
      for (let j = 0; j < n; j++) {
        const a = prevRow + j;
        const b = prevRow + j + 1;
        const c = row + j + 1;
        const d = row + j;
        tri(a, b, c);
        tri(a, c, d);
      }
    }
    if (ring.sharp && i > 0 && i < rings.length - 1) row = pushRow(pts, v);
    prevRow = row;
    prevPts = pts;
  });

  const cap = (pts: THREE.Vector3[], facingForward: boolean) => {
    const c = new THREE.Vector3();
    pts.forEach((p) => c.add(p));
    c.multiplyScalar(1 / pts.length);
    const center = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    uv.push(c.x * k, c.y * k);
    const start = pos.length / 3;
    for (const p of pts) {
      pos.push(p.x, p.y, p.z);
      uv.push(p.x * k, p.y * k);
    }
    for (let j = 0; j < pts.length; j++) {
      const a = start + j;
      const b = start + ((j + 1) % pts.length);
      if (facingForward) tri(center, a, b);
      else tri(center, b, a);
    }
  };
  if (opts.capStart) cap(first, false);
  if (opts.capEnd) cap(last, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();

  // The first and last point of every row sit on top of each other. Share
  // their normals so the seam does not show up in the shading.
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const [i0, i1] of seams) {
    a.fromBufferAttribute(nrm, i0);
    b.fromBufferAttribute(nrm, i1);
    a.add(b).normalize();
    nrm.setXYZ(i0, a.x, a.y, a.z);
    nrm.setXYZ(i1, a.x, a.y, a.z);
  }
  return g;
}

/** Samples of a quarter circle: `s` rises 0→1 while `c` eases 0→1. */
export function quarter(steps: number) {
  return Array.from({ length: steps }, (_, i) => {
    const a = ((i + 1) / steps) * (Math.PI / 2);
    return { s: Math.sin(a), c: 1 - Math.cos(a) };
  });
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Turn a loft built along Z into one that stands up along Y. */
export function upright(g: THREE.BufferGeometry) {
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A coil wound around a path, straight for a short run at both ends. */
export class CoilCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private path: THREE.Curve<THREE.Vector3>,
    private turns: number,
    private radius: number,
    private straight = 0.1,
  ) {
    super();
  }

  override getPoint(t: number, target = new THREE.Vector3()) {
    const p = this.path.getPoint(t);
    const tan = this.path.getTangent(t);
    const n = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    const b = new THREE.Vector3().crossVectors(n, tan).normalize();
    const s = this.straight;
    const e = smoothstep(s, s + 0.06, t) * (1 - smoothstep(1 - s - 0.06, 1 - s, t));
    const a = t * this.turns * Math.PI * 2;
    return target
      .copy(p)
      .addScaledVector(n, Math.cos(a) * this.radius * e)
      .addScaledVector(b, Math.sin(a) * this.radius * e);
  }
}
