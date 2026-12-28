"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { lerp, quarter, rectLoft, smoothstep, upright, type RectRing } from "./geometry";
import { COLS, FILLERS, KEYS, ROWS, U, type KeyDef } from "./keyboardLayout";
import { ledMaterial, type Live, type Materials } from "./materials";
import { CAP, makeKeyAtlas, makeLabel } from "./textures";

/** Case dimensions in centimetres. */
export const KB = {
  width: 47.6,
  depth: 17.4,
  /** Typing angle. */
  tilt: THREE.MathUtils.degToRad(6),
  /** Height of the case top above the plate the keys stand on. */
  rim: 0.8,
  /** Height of the front edge above the desk. */
  front: 1.9,
  /** How far forward of the case centre the key well sits. */
  wellZ: 1.06,
  travel: 0.36,
};

const WELL_W = COLS * U + 0.3;
const WELL_D = ROWS * U + 0.3;

/** Lift of the whole board so that its front edge sits at KB.front. */
export const KB_LIFT =
  KB.front - KB.rim * Math.cos(KB.tilt) + (KB.depth / 2) * Math.sin(KB.tilt);

/** Tilt and lift of each sculpted row, function row first. */
const SCULPT: [tilt: number, lift: number][] = [
  [9, 0.34],
  [7, 0.26],
  [3, 0.08],
  [-2, 0],
  [-7, 0.06],
  [-11, 0.16],
];

function makeKeycap(wu: number, hu: number) {
  const fw = wu * U - CAP.gap;
  const fd = hu * U - CAP.gap;
  const tw = fw - CAP.side * 2;
  const td = fd - CAP.back - CAP.front;
  const tcy = (CAP.front - CAP.back) / 2;
  const H = CAP.height;
  const f = 0.075;
  const wide = wu >= 3;
  // Letter keys are scooped side to side; the space bar is crowned instead.
  const surface = (x: number, y: number) =>
    wide
      ? H + 0.05 * (1 - ((y - tcy) / (td / 2)) ** 2)
      : H - 0.07 * (1 - (x / (tw / 2)) ** 2);

  const rings: RectRing[] = [
    { w: fw, h: fd, r: 0.12, z: 0 },
    { w: fw, h: fd, r: 0.12, z: 0.1 },
  ];
  const t1 = (H - f - 0.1) / (H - 0.1);
  rings.push({
    w: lerp(fw, tw, t1),
    h: lerp(fd, td, t1),
    r: lerp(0.12, 0.24, t1),
    cy: tcy * t1,
    z: H - f,
  });
  for (const { s, c } of quarter(3)) {
    rings.push({
      w: tw - 2 * f * c,
      h: td - 2 * f * c,
      r: 0.24 - f * c * 0.5,
      cy: tcy,
      z: 0,
      zf: (x, y) => lerp(H - f, surface(x, y), s),
    });
  }
  for (const k of [0.82, 0.6, 0.36, 0.14]) {
    rings.push({
      w: (tw - 2 * f) * k,
      h: (td - 2 * f) * k,
      r: 0.2 * k,
      cy: tcy,
      z: 0,
      zf: surface,
    });
  }
  const g = upright(rectLoft(rings, { seg: 3, edgeSeg: 3, capEnd: true, uvScale: 0.3 }));
  // Grain is laid on from above; the rings converge at the centre of the
  // cap, which would otherwise pinch it.
  const flat = g.getAttribute("position");
  const uv1 = new Float32Array(flat.count * 2);
  for (let i = 0; i < flat.count; i++) {
    uv1.set([flat.getX(i) * 0.3, (flat.getZ(i) + flat.getY(i)) * 0.3], i * 2);
  }
  g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));

  // Neighbouring keys block most of the light that would reach the skirt, so
  // shade each cap darker toward its base.
  const pos = g.getAttribute("position");
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = lerp(0.32, 1, smoothstep(0, H * 0.8, pos.getY(i)));
    shade.set([v, v, v], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return g;
}

/** Copy of a keycap whose main UVs look straight down onto the legend atlas. */
function keycapFor(base: THREE.BufferGeometry, k: KeyDef) {
  const g = base.clone();
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const cx = (k.x + k.w / 2) * U;
  const cz = (k.y + k.h / 2) * U;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (cx + pos.getX(i)) / (COLS * U), 1 - (cz + pos.getZ(i)) / (ROWS * U));
  }
  return g;
}

function makeCase() {
  const { width: W, depth: D, rim, tilt } = KB;
  const f = 0.5;
  const R = 1.15;
  // Height, in the board's own tilted frame, at which a point meets the desk.
  const desk = (_x: number, y: number) => (-y * Math.sin(tilt) - KB_LIFT) / Math.cos(tilt);
  const well = { w: WELL_W, h: WELL_D, r: 0.22, cy: -KB.wellZ };
  const seam = 1.15;

  const rings: RectRing[] = [
    { ...well, z: -0.05 },
    { ...well, z: rim - 0.06 },
    { w: well.w + 0.12, h: well.h + 0.12, r: 0.28, cy: well.cy, z: rim },
    { w: W - 2 * f, h: D - 2 * f, r: R - f, z: rim },
  ];
  for (const { s, c } of quarter(5)) {
    rings.push({ w: W - 2 * f * (1 - s), h: D - 2 * f * (1 - s), r: R - f * (1 - s), z: rim - f * c });
  }
  // The line where the top and bottom halves of the case meet.
  rings.push(
    { w: W, h: D, r: R, z: 0, zf: (x, y) => desk(x, y) + seam + 0.04 },
    { w: W - 0.14, h: D - 0.14, r: R - 0.07, z: 0, zf: (x, y) => desk(x, y) + seam + 0.04, sharp: true },
    { w: W - 0.14, h: D - 0.14, r: R - 0.07, z: 0, zf: (x, y) => desk(x, y) + seam - 0.04, sharp: true },
    { w: W, h: D, r: R, z: 0, zf: (x, y) => desk(x, y) + seam - 0.04 },
    { w: W, h: D, r: R, z: 0, zf: (x, y) => desk(x, y) + 0.22 },
    { w: W - 0.36, h: D - 0.36, r: R - 0.18, z: 0, zf: desk },
  );
  return upright(rectLoft(rings, { seg: 8, edgeSeg: 6, flip: true }));
}

interface Props {
  materials: Materials;
  live: Live;
}

export function Keyboard({ materials, live }: Props) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  const { caseGeo, caps, capMaterial, labelMaterial, leds } = useMemo(() => {
    const atlas = makeKeyAtlas(Math.min(8, gl.capabilities.getMaxAnisotropy()));
    const capMaterial = new THREE.MeshStandardMaterial({
      map: atlas,
      roughness: 0.52,
      vertexColors: true,
      bumpMap: materials.grainUv1,
      bumpScale: 0.35,
    });
    const bases = new Map<string, THREE.BufferGeometry>();
    const caps = KEYS.map((k) => {
      const id = `${k.w}x${k.h}`;
      if (!bases.has(id)) bases.set(id, makeKeycap(k.w, k.h));
      return keycapFor(bases.get(id)!, k);
    });
    bases.forEach((g) => g.dispose());

    const names = ["Num Lock", "Caps Lock", "Scroll Lock"];
    const label = makeLabel(
      names.map((text, i) => ({
        text,
        size: 0.2,
        x: 0.19 + i * 0.31,
        y: 0.72,
        weight: 500,
        align: "center" as const,
      })),
      7 / 1.5,
    );
    const labelMaterial = new THREE.MeshStandardMaterial({
      map: label,
      transparent: true,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    return {
      caseGeo: makeCase(),
      caps,
      capMaterial,
      labelMaterial,
      leds: names.map(() => ledMaterial("#63ff5a")),
    };
  }, [gl, materials]);

  useEffect(
    () => () => {
      caseGeo.dispose();
      caps.forEach((g) => g.dispose());
      capMaterial.map?.dispose();
      capMaterial.dispose();
      labelMaterial.map?.dispose();
      labelMaterial.dispose();
      leds.forEach((m) => m.dispose());
    },
    [caseGeo, caps, capMaterial, labelMaterial, leds],
  );

  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const depth = useRef<Float32Array>(new Float32Array(KEYS.length));

  useFrame((_, elapsed) => {
    const dt = Math.min(elapsed, 0.05);
    let moving = false;
    for (let i = 0; i < KEYS.length; i++) {
      const target = live.pressed.has(KEYS[i].code) ? 1 : 0;
      const cur = depth.current[i];
      if (cur === target) continue;
      // Keys go down faster than the spring brings them back.
      const rate = target > cur ? 55 : 26;
      let next = THREE.MathUtils.damp(cur, target, rate, dt);
      if (Math.abs(next - target) < 0.004) next = target;
      depth.current[i] = next;
      moving = true;
      const m = meshes.current[i];
      if (m) m.position.y = -next * KB.travel;
    }
    // A moving key changes the shadows around it, and needs another frame.
    if (moving) {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
    // Num Lock comes on with the machine, as it did after the BIOS check.
    leds[0].emissiveIntensity = live.power > 0.6 ? 2.2 : 0;
  });

  const ox = -(COLS * U) / 2;
  const oz = -(ROWS * U) / 2 + KB.wellZ;
  const panel = FILLERS[8];
  const panelX = ox + (panel[0] + panel[2] / 2) * U;
  const panelZ = oz + (panel[1] + panel[3] / 2) * U;

  return (
    <group position={[0, KB_LIFT, 0]} rotation-x={KB.tilt}>
      <mesh geometry={caseGeo} material={materials.keyboard} />

      {/* The plate the switches are mounted in, seen between the keys. */}
      <mesh position={[0, -0.2, KB.wellZ]} material={materials.plate}>
        <boxGeometry args={[WELL_W + 0.4, 0.4, WELL_D + 0.4]} />
      </mesh>

      {FILLERS.map(([x, y, w, h], i) => (
        <mesh
          key={i}
          material={materials.keyboard}
          position={[ox + (x + w / 2) * U, KB.rim / 2 - 0.1, oz + (y + h / 2) * U]}
        >
          <boxGeometry args={[w * U + 0.06, KB.rim + 0.2, h * U + 0.06]} />
        </mesh>
      ))}

      {/* Lock lights above the number pad. */}
      <mesh
        position={[panelX, KB.rim + 0.012, panelZ]}
        rotation-x={-Math.PI / 2}
        material={labelMaterial}
        userData={{ noShadow: true }}
      >
        <planeGeometry args={[7, 1.5]} />
      </mesh>
      {leds.map((m, i) => (
        <mesh
          key={i}
          material={m}
          position={[panelX + (i - 1) * 2.17 - 0.17, KB.rim + 0.02, panelZ - 0.32]}
        >
          <boxGeometry args={[0.5, 0.06, 0.2]} />
        </mesh>
      ))}

      {KEYS.map((k, i) => {
        const [tilt, lift] =
          k.h > 1
            ? [
                (SCULPT[k.row][0] + SCULPT[k.row + 1][0]) / 2,
                (SCULPT[k.row][1] + SCULPT[k.row + 1][1]) / 2,
              ]
            : SCULPT[k.row];
        return (
          <group
            key={k.code}
            position={[ox + (k.x + k.w / 2) * U, 0.42 + lift, oz + (k.y + k.h / 2) * U]}
            rotation-x={THREE.MathUtils.degToRad(tilt)}
          >
            <mesh
              ref={(m) => {
                meshes.current[i] = m;
              }}
              geometry={caps[i]}
              material={capMaterial}
            />
          </group>
        );
      })}
    </group>
  );
}
