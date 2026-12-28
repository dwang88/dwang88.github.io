import type { ReactNode } from "react";
import styles from "./Vector.module.css";
import { Bevel, Button, Ink, Lamp, Recess } from "./bits";
import { MONITOR, PX, STAND, glassZ, hull, line, mon, num, project, ring, roundRect, type V2 } from "./project";

const { width: BW, height: BH, screenW: SW, screenH: SH, screenY: SY, corner: BR, screenCorner: SR } = MONITOR;

/** A point of the monitor, in centimetres on the plane of its face, y down. */
const face = (x: number, y: number, z: number): V2 => {
  const [X, Y] = project(mon(x, y, z));
  return [X / PX, Y / PX];
};
const cm = (points: readonly V2[], close = true) => line(points, close, 2);
const n = (v: number) => num(v, 3);

/** The rim of the bezel that the glass sits behind. */
const lip = (x: number, y: number) => glassZ(x, y) + 0.5;

/**
 * Outline of the opening in the bezel, `grow` cm larger all round. The scoop
 * follows the bulge of the tube, so its inner edges come out gently bowed.
 */
function opening(grow: number, depth: (x: number, y: number) => number) {
  return roundRect(SW / 2 + grow, SH / 2 + grow, SR + grow * 0.7, 8, 10).map(([x, y]) =>
    face(x, y + SY, depth(x, y + SY)),
  );
}

/** Outline of a slice through the shell at depth z. */
function slice(w: number, h: number, r: number, cy: number, z: number) {
  return roundRect(w / 2, h / 2, r, 6).map(([x, y]) => face(x, y + cy, z));
}

const SCOOP = opening(2.05, () => 0);
const LIP_OUTER = opening(0.24, lip);
const LIP = opening(0.05, (x, y) => lip(x, y) - 0.1);
const GLASS = opening(0, glassZ);

/** Top of the housing behind the bezel, which the eye just sees over. */
const HOUSING = hull([
  ...slice(35.4, 31, 1.9, 0, -5.5),
  ...slice(35.3, 30.8, 2, -0.05, -15.5),
  ...slice(34.6, 30, 2.4, -0.45, -19),
]);
const BEZEL = hull([...slice(BW, BH, BR, 0, -0.8), ...slice(BW, BH, BR, 0, -5.6)]);
const VENTS = Array.from({ length: 9 }, (_, i) => {
  const z = -7.4 - i * 0.92;
  const y = 15.5 - i * 0.0138;
  return [face(-11.5, y, z + 0.17), face(11.5, y, z + 0.17), face(11.5, y, z - 0.17), face(-11.5, y, z - 0.17)];
});

const top = (points: readonly V2[]) => Math.min(...points.map((p) => p[1]));
const bottom = (points: readonly V2[]) => Math.max(...points.map((p) => p[1]));
const left = (points: readonly V2[]) => Math.min(...points.map((p) => p[0]));

const S = { t: top(SCOOP), b: bottom(SCOOP), l: left(SCOOP) };
const L = { t: top(LIP), b: bottom(LIP), l: left(LIP) };
const G = { t: top(GLASS), b: bottom(GLASS), l: left(GLASS) };

const CHIN = 13.45;

/** The dish the monitor swivels on, in drawing units. */
function Stand() {
  const at = STAND;
  const circle = (r: number, dy: number) => ring(at[0], at[1] + dy, at[2], r, 56).map(project);
  const foot = hull([...circle(11.6, 0), ...circle(11.9, 0.25), ...circle(11.9, 0.9), ...circle(11.4, 1.35)]);
  const dish = circle(11.4, 1.35);
  const cone = circle(8.2, 1.75);
  const neck = hull([...circle(6.6, 2.3), ...circle(6.2, 3.4)]);
  const [cx, cy] = project([at[0], at[1] + 1.35, at[2]]);
  return (
    <g>
      <linearGradient id="v-standRim" gradientUnits="userSpaceOnUse" x1={num(cx - 110)} y1="0" x2={num(cx + 110)} y2="0">
        <stop offset="0" stopColor="#b3ab94" />
        <stop offset=".22" stopColor="#ded8c4" />
        <stop offset=".6" stopColor="#bfb8a1" />
        <stop offset="1" stopColor="#8e8773" />
      </linearGradient>
      <linearGradient id="v-standTop" gradientUnits="userSpaceOnUse" x1={num(cx - 90)} y1={num(cy + 42)} x2={num(cx + 50)} y2={num(cy - 20)}>
        <stop offset="0" stopColor="#e0dac6" />
        <stop offset=".3" stopColor="#c2bba5" />
        <stop offset="1" stopColor="#8d8672" />
      </linearGradient>
      <path d={line(foot)} fill="url(#v-standRim)" />
      <path d={line(dish)} fill="url(#v-standTop)" />
      <path d={line(dish)} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" />
      <path d={line(cone)} fill="#000" opacity=".07" />
      <path d={line(neck)} fill="#857e6a" />
    </g>
  );
}

/** The sash window across the room, as the dark glass mirrors it. */
function WindowReflection() {
  const x0 = G.l + 0.25;
  const y0 = G.t - 3.55;
  const pane = { w: 3.35, h: 3.5, gap: 0.48 };
  return (
    <g filter="url(#v-glassBlur)" transform={`translate(${n(x0)} ${n(y0)}) skewY(-1.2)`}>
      {[0, 1].flatMap((i) =>
        [0, 1, 2].map((j) => (
          <rect
            key={`${i}${j}`}
            x={n(i * (pane.w + pane.gap))}
            y={n(j * (pane.h + pane.gap))}
            width={n(pane.w - i * 0.25)}
            height={pane.h}
            fill="url(#v-pane)"
          />
        )),
      )}
    </g>
  );
}

export function Monitor({ badge, children }: { badge: string; children: ReactNode }) {
  return (
    <>
      <Stand />
      <g transform={`scale(${PX})`} data-part="monitor">
        <defs>
          <linearGradient id="v-monFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d3ccb5" />
            <stop offset="1" stopColor="#cbc3ab" />
          </linearGradient>
          <linearGradient id="v-monTop" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#b9b29b" />
            <stop offset=".05" stopColor="#ece7d6" />
            <stop offset=".95" stopColor="#e8e2d0" />
            <stop offset="1" stopColor="#aaa38d" />
          </linearGradient>
          <clipPath id="v-scoop">
            <path d={cm(SCOOP) + cm(LIP)} clipRule="evenodd" />
          </clipPath>
          <clipPath id="v-glass">
            <path d={cm(GLASS)} />
          </clipPath>
          <linearGradient id="v-scoopL" gradientUnits="userSpaceOnUse" x1={n(S.l)} y1="0" x2={n(L.l)} y2="0">
            <stop offset="0" stopColor="#9d957f" />
            <stop offset="1" stopColor="#7a7360" />
          </linearGradient>
          <linearGradient id="v-scoopR" gradientUnits="userSpaceOnUse" x1={n(-S.l)} y1="0" x2={n(-L.l)} y2="0">
            <stop offset="0" stopColor="#c6bea6" />
            <stop offset="1" stopColor="#a9a189" />
          </linearGradient>
          <linearGradient id="v-scoopT" gradientUnits="userSpaceOnUse" x1="0" y1={n(S.t)} x2="0" y2={n(S.t + 6)}>
            <stop offset="0" stopColor="#857e6a" />
            <stop offset={n((L.t - S.t) / 6)} stopColor="#575242" />
            <stop offset={n((L.t - S.t) / 6 + 0.16)} stopColor="#575242" stopOpacity=".66" />
            <stop offset="1" stopColor="#575242" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="v-scoopB" gradientUnits="userSpaceOnUse" x1="0" y1={n(S.b)} x2="0" y2={n(S.b - 5.6)}>
            <stop offset="0" stopColor="#ebe5d1" />
            <stop offset={n((S.b - L.b) / 5.6)} stopColor="#dcd5c0" />
            <stop offset={n((S.b - L.b) / 5.6 + 0.2)} stopColor="#dcd5c0" stopOpacity=".5" />
            <stop offset="1" stopColor="#dcd5c0" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="v-scoopEdge" gradientUnits="userSpaceOnUse" x1="0" y1={n(S.t)} x2="0" y2={n(S.b)}>
            <stop offset="0" stopColor="#3a3527" stopOpacity=".35" />
            <stop offset=".12" stopColor="#3a3527" stopOpacity="0" />
            <stop offset=".8" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity=".7" />
          </linearGradient>
          <radialGradient id="v-glassFill" gradientUnits="userSpaceOnUse" cx="-4" cy={n(-SY - 4)} r="22">
            <stop offset="0" stopColor="#0a1210" />
            <stop offset="1" stopColor="#020605" />
          </radialGradient>
          <linearGradient id="v-pane" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e9eefb" />
            <stop offset="1" stopColor="#9aa6bd" />
          </linearGradient>
          <linearGradient id="v-windowFade" gradientUnits="userSpaceOnUse" x1={n(G.l)} y1={n(G.t)} x2={n(G.l + 9)} y2={n(G.t + 10)}>
            <stop offset="0" stopColor="#fff" />
            <stop offset=".75" stopColor="#fff" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff" stopOpacity=".3" />
          </linearGradient>
          <mask id="v-windowMask" maskUnits="userSpaceOnUse" x={n(G.l - 1)} y={n(G.t - 5)} width="12" height="17">
            <rect x={n(G.l - 1)} y={n(G.t - 5)} width="12" height="17" fill="url(#v-windowFade)" />
          </mask>
          <linearGradient id="v-sheen" gradientUnits="userSpaceOnUse" x1={n(G.l + 6)} y1="0" x2={n(G.l + 17)} y2="0">
            <stop offset="0" stopColor="#c8d4e6" stopOpacity="0" />
            <stop offset=".25" stopColor="#c8d4e6" stopOpacity=".04" />
            <stop offset="1" stopColor="#c8d4e6" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="v-vignette" gradientUnits="userSpaceOnUse" cx="0" cy={n((G.t + G.b) / 2)} r="19.5">
            <stop offset=".55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".6" />
          </radialGradient>
          <linearGradient id="v-glassShade" gradientUnits="userSpaceOnUse" x1="0" y1={n(G.t)} x2="0" y2={n(G.t + 2.2)}>
            <stop offset="0" stopColor="#000" stopOpacity=".6" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="v-glassFoot" gradientUnits="userSpaceOnUse" x1="0" y1={n(G.b)} x2="0" y2={n(G.b - 1.4)}>
            <stop offset="0" stopColor="#efe6cf" stopOpacity=".13" />
            <stop offset="1" stopColor="#efe6cf" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="v-glow" gradientUnits="userSpaceOnUse" cx="0" cy={n((G.t + G.b) / 2)} r="21">
            <stop offset=".55" stopColor="#dfe7ff" stopOpacity=".24" />
            <stop offset="1" stopColor="#dfe7ff" stopOpacity=".06" />
          </radialGradient>
          <filter id="v-glassBlur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation=".17" />
          </filter>
        </defs>

        {/* What shows of the top: the housing with its cooling slots, then the bezel. */}
        <path d={cm(HOUSING)} fill="#dcd6c3" />
        {VENTS.map((quad, i) => (
          <path key={i} d={cm(quad)} fill="#17150f" />
        ))}
        <path d={cm(BEZEL)} fill="url(#v-monTop)" />

        {/* The face. */}
        <rect x={-BW / 2} y={-BH / 2} width={BW} height={BH} rx={BR} fill="url(#v-monFace)" />
        <rect x={-BW / 2} y={-BH / 2} width={BW} height={BH} rx={BR} fill="url(#v-grain)" />
        <Bevel id="v-monEdge" x={-BW / 2} y={-BH / 2} w={BW} h={BH} r={BR} d={0.8} top={0.55} bottom={-0.42} left={-0.2} right={-0.26} steps={4} />

        {/* The scoop down to the glass: shaded above, lit below. */}
        <g clipPath="url(#v-scoop)">
          <rect x={n(S.l - 0.2)} y={n(S.t - 0.2)} width={n(-2 * S.l + 0.4)} height={n(S.b - S.t + 0.4)} fill="#b0a892" />
          <rect x={n(S.l - 0.2)} y={n(S.t)} width="3.4" height={n(S.b - S.t)} fill="url(#v-scoopL)" />
          <rect x={n(-S.l - 3.2)} y={n(S.t)} width="3.4" height={n(S.b - S.t)} fill="url(#v-scoopR)" />
          <rect x={n(S.l - 0.2)} y={n(S.t - 0.2)} width={n(-2 * S.l + 0.4)} height="6.2" fill="url(#v-scoopT)" />
          <rect x={n(S.l - 0.2)} y={n(S.b - 5.6)} width={n(-2 * S.l + 0.4)} height="5.8" fill="url(#v-scoopB)" />
          <rect x={n(S.l - 0.2)} y={n(S.t - 0.2)} width={n(-2 * S.l + 0.4)} height={n(S.b - S.t + 0.4)} fill="url(#v-grain)" />
          <path d={cm(LIP_OUTER)} fill="none" stroke="#2a251a" strokeOpacity=".3" strokeWidth=".55" />
          <g className={styles.glow}>
            <rect x={n(S.l)} y={n(S.t)} width={n(-2 * S.l)} height={n(S.b - S.t)} fill="url(#v-glow)" />
          </g>
        </g>
        <path d={cm(SCOOP)} fill="none" stroke="url(#v-scoopEdge)" strokeWidth=".07" />

        {/* Rim, the dark gap behind it, and the tube. */}
        <path d={cm(LIP)} fill="#14110c" stroke="#3d382d" strokeWidth=".1" />
        <path d={cm(GLASS)} fill="url(#v-glassFill)" />

        <g clipPath="url(#v-glass)">
          <g transform={`scale(${1 / PX})`}>{children}</g>

          {/* Shading and reflections lie over the picture; clicks must pass through them to its links. */}
          <rect x={n(G.l)} y={n(G.t)} width={n(-2 * G.l)} height={n(G.b - G.t)} fill="url(#v-vignette)" pointerEvents="none" />
          <rect x={n(G.l)} y={n(G.t)} width={n(-2 * G.l)} height="2.2" fill="url(#v-glassShade)" pointerEvents="none" />
          <g className={styles.reflection} pointerEvents="none">
            <g mask="url(#v-windowMask)" opacity=".4">
              <WindowReflection />
            </g>
            <rect x={n(G.l + 6)} y={n(G.t)} width="11" height={n(G.b - G.t)} fill="url(#v-sheen)" />
            <rect x={n(G.l)} y={n(G.b - 1.4)} width={n(-2 * G.l)} height="1.4" fill="url(#v-glassFoot)" />
          </g>
        </g>

        {/* Badge and controls along the chin. */}
        <g fill="#3d3a33">
          <Ink x={-15.52} y={CHIN} size={0.81} weight={800} italic>
            {badge}
          </Ink>
          <Ink x={-15.52 + 0.3 + badge.length * 0.6} y={CHIN + 0.13} size={0.34} weight={500} spacing={0.03}>
            COLOR&#160;&#160;14
          </Ink>
        </g>
        {[0, 1, 2, 3].map((i) => (
          <Button key={i} x={1.6 + i * 1.75} y={CHIN} w={1.15} h={0.56} />
        ))}
        <Lamp x={10.55} y={CHIN} r={0.2} color="green" />
        <Recess x={13} y={CHIN} w={2.9} h={1.55} />
        <Button x={13} y={CHIN} w={2.6} h={1.25} r={0.16} lift={0.8} />
      </g>
    </>
  );
}
