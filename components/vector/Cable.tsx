import { EYE, KB, KEYBOARD_Z, line, num, project, scaleAt, smoothstep, type V2, type V3 } from "./project";

/**
 * The coiled keyboard lead. It leaves the back of the keyboard, runs round
 * the corner of the case and away down its left side.
 */

const ROUTE: V3[] = [
  [-9, 2.9, KEYBOARD_Z - KB.depth / 2 + 0.5],
  [-10.5, 1.1, 5],
  [-15, 0.74, 3.4],
  [-22, 0.74, 2.2],
  [-25.6, 0.74, -4],
  [-25.2, 0.74, -18],
  [-23.6, 0.74, -31],
  [-20, 2.6, -39],
];
const TURNS = 95;
const COIL = 0.52;
const WIRE = 0.17;
/** Share of the lead that runs straight at each end before the coil starts. */
const STRAIGHT = 0.12;

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a: V3, b: V3, wa: number, wb: number): V3 => [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];

/** A smooth curve through the given points (centripetal Catmull-Rom). */
function through(points: V3[], perSpan = 40) {
  const p = [add(points[0], sub(points[0], points[1])), ...points, add(points[points.length - 1], sub(points[points.length - 1], points[points.length - 2]))];
  const out: V3[] = [];
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const knot = (a: V3, b: V3) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    const t1 = knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    for (let j = 0; j < perSpan; j++) {
      const t = t1 + ((t2 - t1) * j) / perSpan;
      const a1 = mix(p0, p1, (t1 - t) / t1, t / t1);
      const a2 = mix(p1, p2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
      const a3 = mix(p2, p3, (t3 - t) / (t3 - t2), (t - t2) / (t3 - t2));
      const b1 = mix(a1, a2, (t2 - t) / t2, t / t2);
      const b2 = mix(a2, a3, (t3 - t) / (t3 - t1), (t - t1) / (t3 - t1));
      out.push(mix(b1, b2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function build() {
  const path = through(ROUTE);
  const lengths = [0];
  for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + Math.hypot(...sub(path[i], path[i - 1])));
  const total = lengths[lengths.length - 1];
  /** Point and direction of travel at a share `t` of the way along. */
  const at = (t: number) => {
    const s = Math.min(1, Math.max(0, t)) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < s) i++;
    const k = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return {
      p: mix(path[i - 1], path[i], 1 - k, k),
      tangent: unit(sub(path[i], path[i - 1])),
    };
  };

  const pitch = total / TURNS;
  const pt = (v: V2) => `${num(v[0])} ${num(v[1])}`;
  let turns = "";
  let crests = "";
  // Far turns first, so each nearer one is drawn over the one behind it.
  for (let k = TURNS - 1; k >= 0; k--) {
    const t = (k + 0.5) / TURNS;
    const swell = smoothstep(STRAIGHT, STRAIGHT + 0.06, t) * (1 - smoothstep(1 - STRAIGHT - 0.06, 1 - STRAIGHT, t));
    if (swell < 0.25) continue;
    const { p, tangent } = at(t);
    const r = COIL * swell;
    // Split each turn into the half that faces the eye and the half that faces away.
    const view = unit(sub(EYE, p));
    const toward = unit(add(view, tangent, -dot(view, tangent)));
    const side = cross(tangent, toward);
    const bulge = (4 / 3) * r;
    const a = add(add(p, tangent, -pitch / 2), side, -r);
    const b = add(p, side, r);
    const c = add(add(p, tangent, pitch / 2), side, -r);
    const half = (from: V3, to: V3, out: number, shift: number) =>
      `C${pt(project(add(add(from, toward, out), tangent, shift)))} ${pt(project(add(add(to, toward, out), tangent, -shift)))} ${pt(project(to))}`;
    turns += `M${pt(project(a))}${half(a, b, -bulge, pitch / 6)}${half(b, c, bulge, pitch / 6)}`;
    crests += `M${pt(project(b))}${half(b, c, bulge, pitch / 6)}`;
  }

  // The body of the coil as a run of short lengths, each as wide as the coil looks from here.
  const spans: { d: string; width: number }[] = [];
  const from = STRAIGHT + 0.03;
  const to = 1 - STRAIGHT - 0.03;
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / count;
    const b = from + ((to - from) * (i + 1)) / count;
    const pts = Array.from({ length: 9 }, (_, j) => at(a + ((b - a) * j) / 8).p);
    spans.push({ d: line(pts.map(project), false), width: 1.5 * COIL * scaleAt(at((a + b) / 2).p) });
  }
  const lead = (a: number, b: number) =>
    line(Array.from({ length: 12 }, (_, j) => project(at(a + ((b - a) * j) / 11).p)), false);
  const centre = line(Array.from({ length: 40 }, (_, j) => project(at(0.1 + (0.86 * j) / 39).p)), false);

  return {
    turns,
    crests,
    spans,
    leads: [lead(0, STRAIGHT + 0.05), lead(1 - STRAIGHT - 0.05, 1)],
    centre,
    wire: 2 * WIRE * scaleAt(at(0.5).p),
  };
}

const CABLE = build();

export function Cable() {
  const { turns, crests, spans, leads, centre, wire } = CABLE;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={centre} stroke="#1d190f" strokeOpacity=".3" strokeWidth="13" filter="url(#v-contactBlur)" transform="translate(2.5 3.5)" />
      {leads.map((d, i) => (
        <path key={i} d={d} stroke="#b1ab99" strokeWidth={num(wire)} />
      ))}
      {/* The dark inside of the coil, seen between the turns. */}
      {spans.map((s, i) => (
        <path key={i} d={s.d} stroke="#5b5646" strokeWidth={num(s.width)} />
      ))}
      {/* Every turn three times from one outline: its shadow, the wire, then the light along the near edge. */}
      <defs>
        <path id="v-coil" d={turns} />
      </defs>
      <use href="#v-coil" stroke="#6a6453" strokeWidth={num(wire)} transform="translate(0.7 0.9)" />
      <use href="#v-coil" stroke="#b9b3a1" strokeWidth={num(wire)} />
      <path d={crests} stroke="#ebe7d9" strokeWidth={num(wire * 0.45)} transform="translate(-0.4 -0.6)" />
    </g>
  );
}
