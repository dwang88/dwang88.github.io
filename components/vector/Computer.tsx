import type { ReactNode } from "react";
import styles from "./Vector.module.css";
import { BitDefs, SANS } from "./bits";
import { Cable } from "./Cable";
import { Ground } from "./Ground";
import { Keyboard } from "./Keyboard";
import { Monitor } from "./Monitor";
import { SystemUnit } from "./SystemUnit";
import { FACE_RECT, KB, UNIT, VIEW, kb, kbDesk, line, num, project } from "./project";

/** A small deterministic generator, so the grain is the same on every build. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Side of the square of grain that repeats across the plastic, in centimetres. */
const GRAIN_TILE = 3;

/**
 * Texture of moulded ABS. Smooth noise, drawn once on a small tile and
 * repeated: where the noise runs high it lightens the plastic a touch, where
 * it runs low it darkens it, and in between it leaves it alone. Because the
 * noise is computed rather than drawn as dots, it stays soft however far the
 * view moves in.
 */
function Grain({ id }: { id: string }) {
  return (
    <>
      <filter
        id={`${id}Noise`}
        x="0"
        y="0"
        width={GRAIN_TILE}
        height={GRAIN_TILE}
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        {/* A dozen cells to the centimetre, and a whole number of them to the tile, so the edges meet. */}
        <feTurbulence type="fractalNoise" baseFrequency="12" numOctaves="2" seed="7" stitchTiles="stitch" />
        {/* One channel of the noise becomes both the shade and how strongly it is laid on. */}
        <feColorMatrix type="matrix" values="0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 1 0" />
        <feComponentTransfer>
          <feFuncR type="discrete" tableValues="0.2 1" />
          <feFuncG type="discrete" tableValues="0.17 1" />
          <feFuncB type="discrete" tableValues="0.1 1" />
          <feFuncA type="table" tableValues="0.085 0 0.16" />
        </feComponentTransfer>
      </filter>
      <pattern id={id} width={GRAIN_TILE} height={GRAIN_TILE} patternUnits="userSpaceOnUse">
        {/* The noise ignores what it is applied to; the faint fill only matters if a browser skips the filter. */}
        <rect width={GRAIN_TILE} height={GRAIN_TILE} fill="#fff" fillOpacity=".01" filter={`url(#${id}Noise)`} />
      </pattern>
    </>
  );
}

/**
 * Fine specks for the lit patch of desk on a dark page. A glow this faint is
 * only a couple of dozen shades from edge to centre, which shows as rings
 * unless something breaks them up.
 */
const FLOOR_GRAIN = (() => {
  const size = 64;
  const rand = rng(23);
  const specks = (count: number) =>
    Array.from({ length: count }, () => `M${num(rand() * (size - 1.5))} ${num(rand() * (size - 1.5))}h1.5v1.5h-1.5z`).join("");
  return { size, light: specks(300), dark: specks(260) };
})();

/** Outline of the keyboard on the drawing, for the area that responds to a click. */
const KEYBOARD_AREA = [
  kb(-KB.width / 2, KB.rim, -KB.depth / 2),
  kb(KB.width / 2, KB.rim, -KB.depth / 2),
  kb(KB.width / 2, kbDesk(KB.depth / 2), KB.depth / 2),
  kb(-KB.width / 2, kbDesk(KB.depth / 2), KB.depth / 2),
].map(project);
const UNIT_AREA = [
  [-UNIT.width / 2, UNIT.top + 0.2, -6],
  [UNIT.width / 2, UNIT.top + 0.2, -6],
  [UNIT.width / 2, 0.4, 0],
  [-UNIT.width / 2, 0.4, 0],
].map((p) => project(p as [number, number, number]));

interface Props {
  /** Initials shown on the two badges. */
  badge: string;
  /** What the tube shows. It is drawn in the units of the drawing itself. */
  children: ReactNode;
}

/**
 * The whole machine as one drawing. Nothing here runs in the browser: it is
 * laid out when the page is built and arrives as part of the page.
 */
export function Computer({ badge, children }: Props) {
  return (
    <svg
      className={styles.art}
      viewBox={`${num(VIEW.x)} ${num(VIEW.y)} ${num(VIEW.w)} ${num(VIEW.h)}`}
      preserveAspectRatio="xMidYMid meet"
      fontFamily={SANS}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <BitDefs />
        <Grain id="v-grain" />
        <radialGradient id="v-pool">
          <stop offset="0" stopColor="#fff1dc" stopOpacity=".1" />
          <stop offset=".2" stopColor="#fff1dc" stopOpacity=".072" />
          <stop offset=".4" stopColor="#fff1dc" stopOpacity=".039" />
          <stop offset=".6" stopColor="#fff1dc" stopOpacity=".014" />
          <stop offset=".8" stopColor="#fff1dc" stopOpacity=".002" />
          <stop offset="1" stopColor="#fff1dc" stopOpacity="0" />
        </radialGradient>
        <pattern id="v-floorGrain" width={FLOOR_GRAIN.size} height={FLOOR_GRAIN.size} patternUnits="userSpaceOnUse">
          <path d={FLOOR_GRAIN.light} fill="#fff1dc" fillOpacity=".012" />
          <path d={FLOOR_GRAIN.dark} fill="#000" fillOpacity=".05" />
        </pattern>
        {/* The same specks twice more, moved, so that the grain can thin out toward the edge of the glow. */}
        <pattern id="v-floorGrain2" href="#v-floorGrain" patternTransform="translate(21 37)" />
        <pattern id="v-floorGrain3" href="#v-floorGrain" patternTransform="translate(43 13)" />
        <filter id="v-castBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="v-contactBlur" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>

      <Ground />
      <Cable />
      <SystemUnit badge={badge} />
      <Monitor badge={badge}>{children}</Monitor>
      <Keyboard />

      {/* Clear shapes over the machine: clicking any of them turns it on. */}
      <g className={styles.hit} fill="#000" fillOpacity="0">
        <rect data-hit="monitor" x={FACE_RECT.x} y={FACE_RECT.y - 12} width={FACE_RECT.w} height={FACE_RECT.h + 12} rx="17" />
        <path data-hit="unit" d={line(UNIT_AREA)} />
        <path data-hit="keyboard" d={line(KEYBOARD_AREA)} />
      </g>
    </svg>
  );
}
