import styles from "./Vector.module.css";
import { Bevel, Button, Ink, Lamp, Recess } from "./bits";
import { UNIT, hull, line, num, plane, project, shadow, type V2, type V3 } from "./project";
import { monitorBody, standBody } from "./solids";

const W = UNIT.width;
const H = UNIT.faceH;
const TOP = UNIT.faceY0 + UNIT.faceH;
const n = (v: number) => num(v, 3);

/** The front panel: x from its centre, y down from its top edge, in centimetres. */
const PANEL = plane([0, TOP, 0], [1, 0, 0], [0, -1, 0], W / 2, H);

const LID: V3[] = [
  [-20.5, UNIT.top, -UNIT.depth],
  [20.5, UNIT.top, -UNIT.depth],
  [20.5, UNIT.top, -1.9],
  [-20.5, UNIT.top, -1.9],
];
const LEDGE: V3[] = [
  [-W / 2, TOP, -2],
  [W / 2, TOP, -2],
  [W / 2, TOP, 0],
  [-W / 2, TOP, 0],
];

const onLid = (points: V3[]) => line(hull(points.map((p) => project(shadow(p, UNIT.top)))));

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

/** The bars of a two-digit readout 3.2 cm wide, as outlines and whether each is lit. */
function readout(digits: string, x0: number, y0: number) {
  const k = 3.2 / 256;
  const dw = 62;
  const dh = 104;
  const t = 13;
  const gap = 34;
  const left = (256 - (dw * digits.length + gap * (digits.length - 1))) / 2;
  const topEdge = (144 - dh) / 2;
  const bar = (x: number, y: number, w: number, h: number): V2[] => {
    const b = Math.min(w, h) / 2;
    const pts: V2[] =
      w > h
        ? [[x + b, y], [x + w - b, y], [x + w, y + b], [x + w - b, y + h], [x + b, y + h], [x, y + b]]
        : [[x, y + b], [x + b, y], [x + w, y + b], [x + w, y + h - b], [x + b, y + h], [x, y + h - b]];
    return pts.map(([px, py]) => [x0 + px * k, y0 + py * k] as V2);
  };
  return digits.split("").flatMap((digit, i) => {
    const x = left + i * (dw + gap);
    const half = (dh - t) / 2;
    const shapes: Record<string, [number, number, number, number]> = {
      a: [x + 3, topEdge, dw - 6, t],
      g: [x + 3, topEdge + half, dw - 6, t],
      d: [x + 3, topEdge + dh - t, dw - 6, t],
      f: [x, topEdge + 3, t, half - 2],
      b: [x + dw - t, topEdge + 3, t, half - 2],
      e: [x, topEdge + half + t - 1, t, half - 2],
      c: [x + dw - t, topEdge + half + t - 1, t, half - 2],
    };
    return Object.entries(shapes).map(([name, r]) => ({
      d: line(bar(...r), true, 3),
      lit: (SEGMENTS[digit] ?? "").includes(name),
    }));
  });
}

export function SystemUnit({ badge }: { badge: string }) {
  const disc = { x: 11.4, y: H - 8.5 };
  const floppy = { x: 13.7, y: H - 3.6 };
  const bars = readout("66", -7.9 - 1.6, H - 9.7 - 0.9);

  return (
    <g>
      <defs>
        <linearGradient id="v-lid" gradientUnits="userSpaceOnUse" x1="0" y1={num(project(LID[0])[1])} x2="0" y2={num(project(LID[2])[1])}>
          <stop offset="0" stopColor="#d6cfbb" />
          <stop offset="1" stopColor="#e8e2cf" />
        </linearGradient>
        <clipPath id="v-lidClip">
          <path d={line(LID.map(project))} />
        </clipPath>
        <linearGradient id="v-panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6cfb9" />
          <stop offset="1" stopColor="#cdc6af" />
        </linearGradient>
        <linearGradient id="v-drive" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfd9c5" />
          <stop offset="1" stopColor="#d3ccb7" />
        </linearGradient>
        <radialGradient id="v-lock" cx=".38" cy=".3" r=".8">
          <stop offset="0" stopColor="#efefec" />
          <stop offset=".55" stopColor="#b5b5b1" />
          <stop offset="1" stopColor="#77777a" />
        </radialGradient>
        <radialGradient id="v-readoutGlow">
          <stop offset="0" stopColor="#5cff4d" stopOpacity=".3" />
          <stop offset="1" stopColor="#5cff4d" stopOpacity="0" />
        </radialGradient>
        <filter id="v-lidBlur" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* Steel lid, with the shadow the monitor and its stand throw across it. */}
      <path d={line(LID.map(project))} fill="url(#v-lid)" />
      <g clipPath="url(#v-lidClip)">
        <g filter="url(#v-lidBlur)" fill="#4f452c" opacity=".46">
          <path d={onLid(monitorBody())} />
          <path d={onLid(standBody())} />
        </g>
      </g>
      <path d={line(LEDGE.map(project))} fill="#ebe5d3" />
      <path d={line([LEDGE[0], LEDGE[1]].map(project), false)} stroke="#5d563f" strokeOpacity=".45" strokeWidth=".7" fill="none" />

      <g transform={PANEL}>
        <rect x={-W / 2} y="0" width={W} height={H} rx=".5" fill="url(#v-panel)" />
        <rect x={-W / 2} y="0" width={W} height={H} rx=".5" fill="url(#v-grain)" />
        <Bevel id="v-panelEdge" x={-W / 2} y={0} w={W} h={H} r={0.5} d={0.5} top={0.55} bottom={-0.4} left={-0.16} right={-0.26} />

        {/* Air intake: nine slots, each with a lit lower lip. */}
        {Array.from({ length: 9 }, (_, i) => {
          const y = H - (1.9 + i * 0.47) - 0.1;
          return (
            <g key={i}>
              <rect x="-18.5" y={n(y)} width="15.4" height=".2" fill="#0d0c09" />
              <rect x="-18.5" y={n(y + 0.2)} width="15.4" height=".05" fill="#fff" opacity=".3" />
            </g>
          );
        })}

        <g fill="#3d3a33">
          <Ink x={-18.8} y={H - 9.75 - 0.03} size={0.99} weight={800} italic>
            {badge}
          </Ink>
          <Ink x={-18.6 + badge.length * 0.76} y={H - 9.75 + 0.06} size={0.75} weight={400}>
            486
          </Ink>
          <Ink x={-17.15 + badge.length * 0.76} y={H - 9.75 + 0.21} size={0.36} weight={500}>
            DX2
          </Ink>
          {["POWER", "TURBO", "H.D.D"].map((text, i) => (
            <Ink key={text} x={-4.35 + i * 1.5} y={H - 9.72} size={0.25} weight={500} anchor="middle">
              {text}
            </Ink>
          ))}
          {["TURBO", "RESET"].map((text, i) => (
            <Ink key={text} x={-3.6 + i * 1.75} y={H - 7.82} size={0.2} weight={500} anchor="middle">
              {text}
            </Ink>
          ))}
        </g>

        {/* Speed readout. */}
        <Recess x={-7.9} y={H - 9.7} w={3.7} h={2.1} r={0.08} />
        <rect x={n(-7.9 - 1.75)} y={n(H - 9.7 - 0.95)} width="3.5" height="1.9" rx=".05" fill="#070707" />
        {bars.map((b, i) => (
          <path key={i} d={b.d} fill="#151514" />
        ))}
        <g className={`${styles.lit} ${styles.on}`}>
          <ellipse cx="-7.9" cy={n(H - 9.7)} rx="2.6" ry="1.7" fill="url(#v-readoutGlow)" />
          {bars
            .filter((b) => b.lit)
            .map((b, i) => (
              <path key={i} d={b.d} fill="#6cff5c" />
            ))}
        </g>
        <rect x={n(-7.9 - 1.75)} y={n(H - 9.7 - 0.95)} width="3.5" height=".7" rx=".05" fill="#fff" opacity=".05" />

        {/* Lamps, then turbo and reset. */}
        <Lamp x={-4.35} y={H - 10.25} r={0.17} color="green" />
        <Lamp x={-2.85} y={H - 10.25} r={0.17} color="yellow" />
        <Lamp x={-1.35} y={H - 10.25} r={0.17} color="red" when="disk" />
        <Button x={-3.6} y={H - 8.45} w={1.35} h={0.72} />
        <Button x={-1.85} y={H - 8.45} w={1.35} h={0.72} />

        {/* Key lock. */}
        <circle cx="1.45" cy={n(H - 9.35)} r=".8" fill="#2f2b20" opacity=".3" />
        <circle cx="1.45" cy={n(H - 9.35)} r=".72" fill="url(#v-lock)" />
        <circle cx="1.45" cy={n(H - 9.35)} r=".5" fill="none" stroke="#5f5f61" strokeOpacity=".55" strokeWidth=".05" />
        <rect x={n(1.45 - 0.065)} y={n(H - 9.35 - 0.41)} width=".13" height=".82" rx=".03" fill="#0c0c0c" />

        {/* Power switch. */}
        <Recess x={5.6} y={floppy.y} w={2.75} h={2.75} r={0.1} />
        <Button x={5.6} y={floppy.y} w={2.4} h={2.4} r={0.22} lift={0.7} />

        {/* CD-ROM drive. */}
        <Recess x={disc.x} y={disc.y} w={15.05} h={4.45} />
        <rect x={n(disc.x - 7.35)} y={n(disc.y - 2.05)} width="14.7" height="4.1" rx=".14" fill="url(#v-drive)" />
        <Bevel id="v-discEdge" x={disc.x - 7.35} y={disc.y - 2.05} w={14.7} h={4.1} r={0.14} d={0.14} top={0.7} bottom={-0.3} left={0.25} right={-0.2} steps={2} />
        <rect x={n(disc.x - 6.75)} y={n(disc.y - 0.85 - 0.86)} width="13.5" height="1.72" rx=".05" fill="#12110d" />
        <rect x={n(disc.x - 6.65)} y={n(disc.y - 0.85 - 0.76)} width="13.3" height="1.52" rx=".08" fill="url(#v-drive)" />
        <Bevel id="v-trayEdge" x={disc.x - 6.65} y={disc.y - 0.85 - 0.76} w={13.3} h={1.52} r={0.08} d={0.09} top={0.7} bottom={-0.3} left={0.2} right={-0.2} steps={2} />
        <circle cx={n(disc.x - 5.9)} cy={n(disc.y + 1.15)} r=".19" fill="#0b0b0b" />
        <circle cx={n(disc.x - 5.9)} cy={n(disc.y + 1.15)} r=".23" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".03" />
        <rect x={n(disc.x - 5)} y={n(disc.y + 1.15 - 0.17)} width="1" height=".34" rx=".04" fill="#1c1c1e" />
        <Lamp x={disc.x + 3.1} y={disc.y + 1.15} w={0.42} h={0.2} color="amber" when="never" />
        <Button x={disc.x + 5.4} y={disc.y + 1.15} w={1.6} h={0.58} r={0.1} lift={0.7} />

        {/* 3.5-inch floppy drive. */}
        <Recess x={floppy.x} y={floppy.y} w={10.45} h={2.85} />
        <rect x={n(floppy.x - 5.05)} y={n(floppy.y - 1.25)} width="10.1" height="2.5" rx=".12" fill="url(#v-drive)" />
        <Bevel id="v-floppyEdge" x={floppy.x - 5.05} y={floppy.y - 1.25} w={10.1} h={2.5} r={0.12} d={0.12} top={0.7} bottom={-0.3} left={0.25} right={-0.2} steps={2} />
        <rect x={n(floppy.x - 4.55)} y={n(floppy.y - 0.48 - 0.22)} width="9.1" height=".44" fill="#080807" />
        <rect x={n(floppy.x - 1.15)} y={n(floppy.y - 0.3 - 0.4)} width="2.3" height=".8" rx=".05" fill="#080807" />
        <rect x={n(floppy.x - 4.55)} y={n(floppy.y - 0.48 + 0.22)} width="9.1" height=".04" fill="#fff" opacity=".4" />
        <Button x={floppy.x + 3.3} y={floppy.y + 0.62} w={1.5} h={0.74} lift={1.2} />
        <Lamp x={floppy.x - 3.7} y={floppy.y + 0.7} w={0.55} h={0.22} color="green" when="floppy" />
      </g>
    </g>
  );
}
