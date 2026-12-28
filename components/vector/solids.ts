import { KB, MONITOR, STAND, UNIT, kb, kbDesk, mon, ring, roundRect, type V3 } from "./project";

/**
 * Rough outlines of the three solid parts, as points in the room. The
 * shadows are worked out from these: each point is carried along the light
 * to the surface it lands on.
 */

export function monitorBody(): V3[] {
  const slices: [w: number, h: number, r: number, cy: number, z: number][] = [
    [MONITOR.width, MONITOR.height, MONITOR.corner, 0, 0],
    [MONITOR.width, MONITOR.height, MONITOR.corner, 0, -5.6],
    [34.6, 30, 2.4, -0.45, -19],
    [27.6, 23.6, 4, -2.9, -31],
    [18, 15, 3, -4.2, -39.6],
  ];
  return slices.flatMap(([w, h, r, cy, z]) => roundRect(w / 2, h / 2, r, 3).map(([x, y]) => mon(x, y + cy, z)));
}

export function standBody(): V3[] {
  const [x, y, z] = STAND;
  return [...ring(x, y + 0.9, z, 11.9, 24), ...ring(x, y + 3.4, z, 6.4, 12)];
}

export function unitBody(): V3[] {
  const hw = UNIT.width / 2;
  const top = UNIT.faceY0 + UNIT.faceH;
  return [-hw, hw].flatMap((x) => [0, -UNIT.depth].flatMap((z) => [[x, 0, z] as V3, [x, top, z] as V3]));
}

export function keyboardBody(): V3[] {
  return roundRect(KB.width / 2, KB.depth / 2, KB.corner, 3).flatMap(([x, z]) => [kb(x, KB.rim, z), kb(x, kbDesk(z), z)]);
}
