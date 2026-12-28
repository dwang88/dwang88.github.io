import { COLS, FILLERS, KEYS, ROWS, U, type KeyDef } from "../scene/keyboardLayout";
import { Ink, Lamp } from "./bits";
import { CAP, KB, fit, hull, kb, kbDesk, line, num, project, rad, roundRect, type V2 } from "./project";

const WELL_W = COLS * U + 0.3;
const WELL_D = ROWS * U + 0.3;
const OX = -(COLS * U) / 2;
const OZ = -(ROWS * U) / 2 + KB.wellZ;

/** Tilt and lift of each sculpted row, function row first. */
const SCULPT: [tilt: number, lift: number][] = [
  [9, 0.34],
  [7, 0.26],
  [3, 0.08],
  [-2, 0],
  [-7, 0.06],
  [-11, 0.16],
];

const TONES = {
  pearl: { side: "#b7b3a3", front: "url(#v-capFront0)", top: "url(#v-capTop0)" },
  pebble: { side: "#737166", front: "url(#v-capFront1)", top: "url(#v-capTop1)" },
};

/** A point of the keyboard on the drawing. */
const kp = (x: number, y: number, z: number) => project(kb(x, y, z));

function outline(hw: number, hd: number, r: number, height: (z: number) => number, cz = 0) {
  return roundRect(hw, hd, r, 6).map(([x, z]) => kp(x, height(z + cz), z + cz));
}

interface Legend {
  x: number;
  y: number;
  size: number;
  weight: number;
  text: string;
}

/** Legends as the 3D version prints them, in hundredths of a centimetre from the cap's back-left corner. */
function legends(k: KeyDef): Legend[] {
  const u = U * 100;
  const set = (size: number, weight: number, x: number, rows: number[]) =>
    k.legend.slice(0, rows.length).map((text, i) => ({
      text,
      size: Math.round(size * u),
      weight,
      x: Math.round(x * u),
      y: Math.round((rows[i] + size * 0.92) * u),
    }));
  if (k.kind === "alpha") return set(0.37, 600, 0.05, [0.07]);
  if (k.kind === "pair") return set(0.27, 500, 0.06, [0.04, 0.34]);
  if (k.kind === "word") return set(0.168, 500, 0.04, [0.07, 0.26]);
  return [];
}

function cap(k: KeyDef) {
  const [tilt, lift] =
    k.h > 1
      ? [(SCULPT[k.row][0] + SCULPT[k.row + 1][0]) / 2, (SCULPT[k.row][1] + SCULPT[k.row + 1][1]) / 2]
      : SCULPT[k.row];
  const s = Math.sin(rad(tilt));
  const c = Math.cos(rad(tilt));
  const cx = OX + (k.x + k.w / 2) * U;
  const cz = OZ + (k.y + k.h / 2) * U;
  const cy = 0.42 + lift;
  /** A point of this cap: x across, y up from its base, z toward the typist. */
  const at = (x: number, y: number, z: number): V2 => kp(cx + x, cy + y * c - z * s, cz + y * s + z * c);

  const fw = k.w * U - CAP.gap;
  const fd = k.h * U - CAP.gap;
  const hw = fw / 2 - CAP.side;
  const zb = -fd / 2 + CAP.back;
  const zf = fd / 2 - CAP.front;
  const H = CAP.height;
  const r = 0.22;

  const base = [
    at(-fw / 2, 0.04, -fd / 2),
    at(fw / 2, 0.04, -fd / 2),
    at(fw / 2, 0.04, fd / 2),
    at(-fw / 2, 0.04, fd / 2),
  ];
  const crown = [at(-hw, H, zb), at(hw, H, zb), at(hw, H, zf), at(-hw, H, zf)];
  const p = (v: V2) => `${num(v[0])} ${num(v[1])}`;
  const top =
    `M${p(at(-hw, H, zb + r))}Q${p(crown[0])} ${p(at(-hw + r, H, zb))}` +
    `L${p(at(hw - r, H, zb))}Q${p(crown[1])} ${p(at(hw, H, zb + r))}` +
    `L${p(at(hw, H, zf - r))}Q${p(crown[2])} ${p(at(hw - r, H, zf))}` +
    `L${p(at(-hw + r, H, zf))}Q${p(crown[3])} ${p(at(-hw, H, zf - r))}Z`;

  return {
    key: k,
    body: line(hull([...base, ...crown])),
    front: line([base[3], base[2], crown[2], crown[3]]),
    top,
    print: fit(crown[0], crown[1], crown[3], hw * 2, zf - zb, 0.01),
    legends: legends(k),
    // Far rows first; within a row from the ends inward, since each key hides a sliver of its outer neighbour.
    order: cz * 1000 - Math.abs(cx),
  };
}

const CAPS = KEYS.map(cap).sort((a, b) => a.order - b.order);

export function Keyboard() {
  const { width: W, depth: D, rim, corner: R } = KB;
  const shoulder = rim - 0.5;
  const skirt = hull([
    ...outline(W / 2, D / 2, R, () => shoulder),
    ...outline(W / 2 - 0.18, D / 2 - 0.18, R - 0.18, kbDesk),
  ]);
  const seam = outline(W / 2 + 0.02, D / 2 + 0.02, R, (z) => kbDesk(z) + 1.15);
  const frontTop = kp(0, shoulder, D / 2)[1];
  const frontFoot = kp(0, kbDesk(D / 2), D / 2)[1];
  const backTop = kp(0, rim, -D / 2)[1];

  const ww = WELL_W / 2 + 0.06;
  const wb = KB.wellZ - WELL_D / 2 - 0.06;
  const wf = KB.wellZ + WELL_D / 2 + 0.06;
  const wall = (points: [number, number, number][]) => line(points.map(([x, y, z]) => kp(x, y, z)));

  const panel = FILLERS[8];
  const panelX = OX + (panel[0] + panel[2] / 2) * U;
  const panelZ = OZ + (panel[1] + panel[3] / 2) * U;
  const panelFrame = fit(
    kp(panelX - 3.5, rim, panelZ - 0.75),
    kp(panelX + 3.5, rim, panelZ - 0.75),
    kp(panelX - 3.5, rim, panelZ + 0.75),
    7,
    1.5,
  );

  return (
    <g>
      <defs>
        <linearGradient id="v-kbFront" gradientUnits="userSpaceOnUse" x1="0" y1={num(frontTop)} x2="0" y2={num(frontFoot)}>
          <stop offset="0" stopColor="#d2cbb5" />
          <stop offset=".3" stopColor="#bbb39d" />
          <stop offset="1" stopColor="#a29a85" />
        </linearGradient>
        <linearGradient id="v-kbTop" gradientUnits="userSpaceOnUse" x1="0" y1={num(backTop)} x2="0" y2={num(frontTop)}>
          <stop offset="0" stopColor="#e0dac6" />
          <stop offset="1" stopColor="#e9e3d0" />
        </linearGradient>
        <linearGradient id="v-kbShoulder" gradientUnits="userSpaceOnUse" x1="0" y1={num(frontTop - 6)} x2="0" y2={num(frontTop)}>
          <stop offset="0" stopColor="#efeadb" />
          <stop offset="1" stopColor="#d6cfba" />
        </linearGradient>
        <linearGradient id="v-capTop0" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#e7e3d5" />
          <stop offset="1" stopColor="#f3f0e6" />
        </linearGradient>
        <linearGradient id="v-capTop1" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#9f9c8d" />
          <stop offset="1" stopColor="#aeab9c" />
        </linearGradient>
        <linearGradient id="v-capFront0" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6d2c2" />
          <stop offset="1" stopColor="#9d9989" />
        </linearGradient>
        <linearGradient id="v-capFront1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#908d7f" />
          <stop offset="1" stopColor="#5d5b51" />
        </linearGradient>
      </defs>

      {/* Case: sides down to the desk, the seam between its two halves, then the top. */}
      <path d={line(skirt)} fill="url(#v-kbFront)" />
      <path d={line(seam)} fill="none" stroke="#4a4433" strokeOpacity=".5" strokeWidth=".7" />
      <path d={line(seam)} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth=".5" transform="translate(0 .8)" />
      <path d={line(outline(W / 2, D / 2, R, () => shoulder))} fill="url(#v-kbShoulder)" />
      <path d={line(outline(W / 2 - 0.5, D / 2 - 0.5, R - 0.5, () => rim))} fill="url(#v-kbTop)" />
      <path d={line(outline(W / 2 - 0.5, D / 2 - 0.5, R - 0.5, () => rim))} fill="url(#v-grain)" />

      {/* Key well, down to the dark plate the switches are mounted in. */}
      <path d={line(outline(ww, WELL_D / 2 + 0.06, 0.28, () => rim, KB.wellZ))} fill="#35322a" stroke="#3a3528" strokeOpacity=".5" strokeWidth=".8" />
      <path d={wall([[-ww, rim, wb], [ww, rim, wb], [ww, 0, wb], [-ww, 0, wb]])} fill="#7d7663" />
      <path d={wall([[-ww, rim, wb], [-ww, rim, wf], [-ww, 0, wf], [-ww, 0, wb]])} fill="#9a927d" />
      <path d={wall([[ww, rim, wb], [ww, rim, wf], [ww, 0, wf], [ww, 0, wb]])} fill="#8d8571" />

      {/* Blocks that fill the parts of the well with no key in them. Only their tops ever show. */}
      {FILLERS.map(([fx, fy, fw, fh], i) => {
        const x0 = OX + fx * U - 0.03;
        const x1 = OX + (fx + fw) * U + 0.03;
        const z0 = OZ + fy * U - 0.03;
        const z1 = OZ + (fy + fh) * U + 0.03;
        return <path key={i} d={wall([[x0, rim, z0], [x1, rim, z0], [x1, rim, z1], [x0, rim, z1]])} fill="url(#v-kbTop)" stroke="#e6e0cc" strokeWidth=".3" />;
      })}

      {/* Lock lights above the number pad. */}
      <g transform={panelFrame} fill="#3d3a33">
        {["Num Lock", "Caps Lock", "Scroll Lock"].map((text, i) => (
          <g key={text}>
            <Ink x={(0.19 + i * 0.31) * 7} y={1.08} size={0.3} weight={500} anchor="middle">
              {text}
            </Ink>
            <Lamp x={3.5 + (i - 1) * 2.17 - 0.17} y={0.43} w={0.5} h={0.2} color="green" when={i === 0 ? "locks" : "never"} />
          </g>
        ))}
      </g>

      {/* Keys, far row first. */}
      <g stroke="#fff" strokeOpacity=".4" strokeWidth=".4" strokeLinejoin="round">
        {CAPS.map(({ key, body, front, top, print, legends: lines }) => {
          const tone = TONES[key.tone];
          return (
            <g key={key.code} data-code={key.code}>
              <path d={body} fill={tone.side} />
              <path d={front} fill={tone.front} />
              <path d={top} fill={tone.top} />
              {lines.length > 0 && (
                <g transform={print} stroke="none" fill="#34322c">
                  {lines.map((l) => (
                    <text key={l.y} x={l.x} y={l.y} fontSize={l.size} fontWeight={l.weight}>
                      {l.text}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}
      </g>
    </g>
  );
}
