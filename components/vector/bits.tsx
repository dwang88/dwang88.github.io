import type { ReactNode } from "react";
import styles from "./Vector.module.css";
import { num } from "./project";

/**
 * Small pieces the three parts of the computer share. They are drawn in
 * frames measured in centimetres, seen square-on.
 */

export const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export const INK = "#3d3a33";

const n = (v: number) => num(v, 3);

interface InkProps {
  x: number;
  /** Middle of the line of type. */
  y: number;
  /** Height of the type in centimetres. */
  size: number;
  weight?: number;
  italic?: boolean;
  anchor?: "start" | "middle" | "end";
  spacing?: number;
  fill?: string;
  children: ReactNode;
}

/** Type printed straight onto the plastic. */
export function Ink({ x, y, size, weight = 600, italic, anchor, spacing, fill, children }: InkProps) {
  // Browsers lay out very small type badly, so it is set large and scaled down.
  const k = size / 100;
  return (
    <text
      transform={`translate(${n(x)} ${n(y + size * 0.35)}) scale(${num(k, 5)})`}
      fontSize="100"
      fontWeight={weight}
      fontStyle={italic ? "italic" : undefined}
      textAnchor={anchor}
      letterSpacing={spacing ? num(spacing / k, 1) : undefined}
      fill={fill}
    >
      {children}
    </text>
  );
}

interface BevelProps {
  /** Unique within the drawing; names the two gradients. */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius of the face. */
  r: number;
  /** Width of the rounded edge. */
  d: number;
  /** How much each side catches the light: above zero is lighter, below is darker. */
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  steps?: number;
}

/**
 * The rounded edge of a moulded face. The edge turns away from the viewer,
 * so it picks up more of whatever is above, below or beside it: the top edge
 * catches the ceiling, the bottom edge falls into shade. Shading runs out
 * round each corner exactly as it would on a real fillet.
 */
export function Bevel({ id, x, y, w, h, r, d, top = 0.5, bottom = -0.35, left = -0.2, right = -0.2, steps = 3 }: BevelProps) {
  const tint = (v: number) => (v > 0 ? "#fff" : "#000");
  const turn = Math.max(r, d);
  const sides = [
    { key: "v", x2: x, y2: y + h, a: top, b: bottom, t: turn / h },
    { key: "h", x2: x + w, y2: y, a: left, b: right, t: turn / w },
  ].filter((s) => s.a || s.b);
  return (
    <g fill="none">
      {sides.map((s) => (
        <linearGradient key={s.key} id={`${id}${s.key}`} gradientUnits="userSpaceOnUse" x1={n(x)} y1={n(y)} x2={n(s.x2)} y2={n(s.y2)}>
          <stop offset="0" stopColor={tint(s.a)} stopOpacity={n(Math.abs(s.a))} />
          <stop offset={n(s.t)} stopColor={tint(s.a)} stopOpacity="0" />
          <stop offset={n(1 - s.t)} stopColor={tint(s.b)} stopOpacity="0" />
          <stop offset="1" stopColor={tint(s.b)} stopOpacity={n(Math.abs(s.b))} />
        </linearGradient>
      ))}
      {Array.from({ length: steps }, (_, i) => {
        const inset = (d * (i + 0.5)) / steps;
        return sides.map((s) => (
          <rect
            key={`${i}${s.key}`}
            x={n(x + inset)}
            y={n(y + inset)}
            width={n(w - 2 * inset)}
            height={n(h - 2 * inset)}
            rx={n(Math.max(0.01, r - inset))}
            stroke={`url(#${id}${s.key})`}
            strokeWidth={n((d / steps) * 1.1)}
            strokeOpacity={n(1 - (i + 0.5) / steps)}
          />
        ));
      })}
    </g>
  );
}

/** A push button standing proud of the panel, centred on x, y. */
export function Button({ x, y, w, h, r = 0.12, lift = 1 }: { x: number; y: number; w: number; h: number; r?: number; lift?: number }) {
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const box = { width: n(w), height: n(h), rx: n(r) };
  return (
    <g>
      <rect x={n(x0 + 0.03 * lift)} y={n(y0 + 0.12 * lift)} {...box} fill="#2b2619" opacity=".22" />
      <rect x={n(x0 + 0.015 * lift)} y={n(y0 + 0.06 * lift)} {...box} fill="#2b2619" opacity=".3" />
      <rect x={n(x0)} y={n(y0)} {...box} fill="url(#v-button)" />
      <rect
        x={n(x0 + 0.02)}
        y={n(y0 + 0.02)}
        width={n(w - 0.04)}
        height={n(h - 0.04)}
        rx={n(Math.max(0.01, r - 0.02))}
        fill="none"
        stroke="url(#v-buttonEdge)"
        strokeWidth=".04"
      />
    </g>
  );
}

/** A part let into the panel: the dark gap round a drive or a switch. */
export function Recess({ x, y, w, h, r = 0.06 }: { x: number; y: number; w: number; h: number; r?: number }) {
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  return (
    <g>
      <rect x={n(x0)} y={n(y0)} width={n(w)} height={n(h)} rx={n(r)} fill="url(#v-recess)" />
      <rect x={n(x0)} y={n(y0)} width={n(w)} height={n(h)} rx={n(r)} fill="none" stroke="url(#v-recessEdge)" strokeWidth=".04" />
    </g>
  );
}

const LAMPS = {
  green: { on: "#6dff5f", dull: "#2a6a27" },
  yellow: { on: "#ffd84a", dull: "#86701f" },
  red: { on: "#ff6a34", dull: "#8a3b22" },
  amber: { on: "#ffb02e", dull: "#8a6a24" },
};

interface LampProps {
  x: number;
  y: number;
  /** Radius of a round lamp. */
  r?: number;
  /** Size of a bar-shaped lamp. */
  w?: number;
  h?: number;
  color: keyof typeof LAMPS;
  /** Which state of the machine lights it. */
  when?: "on" | "disk" | "floppy" | "locks" | "never";
}

/** A lamp behind a tinted lens: dull when off, lit from within when on. */
export function Lamp({ x, y, r, w = 0, h = 0, color, when = "on" }: LampProps) {
  const c = LAMPS[color];
  const shape = (fill: string, grow = 0) =>
    r ? (
      <circle cx={n(x)} cy={n(y)} r={n(r + grow)} fill={fill} />
    ) : (
      <rect x={n(x - w / 2 - grow)} y={n(y - h / 2 - grow)} width={n(w + grow * 2)} height={n(h + grow * 2)} rx={n(0.03 + grow)} fill={fill} />
    );
  const reach = (r ?? Math.max(w, h) / 2) * 4.5;
  return (
    <g>
      {shape("#2a261b", 0.035)}
      {shape(c.dull)}
      {when !== "never" && (
        <g className={`${styles.lit} ${styles[when]}`}>
          <circle cx={n(x)} cy={n(y)} r={n(reach)} fill={`url(#v-halo-${color})`} />
          {shape(c.on)}
        </g>
      )}
      {r ? <circle cx={n(x - r * 0.3)} cy={n(y - r * 0.32)} r={n(r * 0.32)} fill="#fff" opacity=".28" /> : null}
    </g>
  );
}

/** Gradients the bits above refer to. Rendered once, in the drawing's <defs>. */
export function BitDefs() {
  return (
    <>
      <linearGradient id="v-button" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e4dfcd" />
        <stop offset="1" stopColor="#cfc9b5" />
      </linearGradient>
      <linearGradient id="v-buttonEdge" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".85" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        <stop offset=".5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".32" />
      </linearGradient>
      <linearGradient id="v-recess" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6e6958" />
        <stop offset="1" stopColor="#938d7b" />
      </linearGradient>
      <linearGradient id="v-recessEdge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity=".4" />
        <stop offset=".5" stopColor="#000" stopOpacity="0" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" stopOpacity=".5" />
      </linearGradient>
      {Object.entries(LAMPS).map(([name, c]) => (
        <radialGradient key={name} id={`v-halo-${name}`}>
          <stop offset="0" stopColor={c.on} stopOpacity=".7" />
          <stop offset=".35" stopColor={c.on} stopOpacity=".22" />
          <stop offset="1" stopColor={c.on} stopOpacity="0" />
        </radialGradient>
      ))}
    </>
  );
}
