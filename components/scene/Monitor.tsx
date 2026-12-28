"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { lerp, quarter, rectLoft, type RectRing } from "./geometry";
import { ledMaterial, type Live, type Materials } from "./materials";
import { makeLabel } from "./textures";

/** A 14-inch tube monitor, in centimetres. The origin is the centre of its face. */
export const MONITOR = {
  width: 37,
  height: 32.5,
  /** Opening in the bezel that the glass shows through. */
  screenW: 29.2,
  screenH: 22.2,
  /** The screen sits above centre, leaving a tall chin for the controls. */
  screenY: 1.75,
  /** Backward lean on the swivel. */
  tilt: THREE.MathUtils.degToRad(5),
  /** Swivel point, relative to the centre of the face. */
  pivot: new THREE.Vector3(0, -17.05, -17),
};

const { width: BW, height: BH, screenW: SW, screenH: SH, screenY: SY } = MONITOR;
const BR = 1.7;
const SR = 1.5;
const TUBE_RADIUS = 70;
const TUBE_Z = -1.35;

/** Depth of the glass, which bulges toward the viewer like a slice of a sphere. */
const glassZ = (x: number, y: number) =>
  TUBE_Z - (x * x + (y - SY) * (y - SY)) / (2 * TUBE_RADIUS);

function makeBezel() {
  const outer = (inset: number, z: number, extra: Partial<RectRing> = {}): RectRing => ({
    w: BW - 2 * inset,
    h: BH - 2 * inset,
    r: Math.max(0.05, BR - inset),
    z,
    ...extra,
  });
  const opening = (grow: number, extra: Partial<RectRing> = {}): RectRing => ({
    w: SW + 2 * grow,
    h: SH + 2 * grow,
    r: SR + grow * 0.7,
    cy: SY,
    z: 0,
    ...extra,
  });
  const edge = 0.8;
  const lip = (x: number, y: number) => glassZ(x, y) + 0.5;

  const rings: RectRing[] = [
    outer(1.2, -5.6),
    outer(0, -5.6, { sharp: true }),
    outer(0, -edge),
    ...quarter(6).map(({ s, c }) => outer(edge * c, -edge + edge * s)),
    // Flat front, then a long scoop that follows the curve of the tube.
    opening(2.05),
    opening(1.9, { z: -0.05 }),
    opening(1.05, { zf: (x, y) => lerp(-0.05, lip(x, y), 0.5) - 0.06 }),
    opening(0.24, { zf: lip }),
    opening(0.05, { zf: (x, y) => lip(x, y) - 0.1 }),
    opening(-0.02, { zf: (x, y) => glassZ(x, y) - 0.7 }),
  ];
  return rectLoft(rings, { seg: 8, edgeSeg: 12 });
}

function makeHousing() {
  // Box-like for the first hand's width behind the bezel, then drawn in
  // around the neck of the tube. The underside stays nearly level.
  return rectLoft(
    [
      { w: 18, h: 15, r: 3, cy: -4.2, z: -39.6 },
      { w: 21.6, h: 18.4, r: 3.8, cy: -4, z: -39.1 },
      { w: 23.6, h: 20.2, r: 4.2, cy: -3.8, z: -37.8 },
      { w: 27.6, h: 23.6, r: 4, cy: -2.9, z: -31 },
      { w: 32, h: 27.6, r: 3.2, cy: -1.5, z: -24 },
      { w: 34.6, h: 30, r: 2.4, cy: -0.45, z: -19 },
      { w: 35.3, h: 30.8, r: 2, cy: -0.05, z: -15.5 },
      { w: 35.4, h: 31, r: 1.9, cy: 0, z: -5.5 },
    ],
    { seg: 8, edgeSeg: 4, capStart: true },
  );
}

function makeGlass() {
  const rings: RectRing[] = [1, 0.94, 0.86, 0.75, 0.62, 0.48, 0.34, 0.2, 0.07].map((k) => ({
    w: (SW + 0.5) * k,
    h: (SH + 0.5) * k,
    r: (SR + 0.25) * k,
    cy: SY,
    z: 0,
    zf: glassZ,
  }));
  const g = rectLoft(rings, { seg: 8, edgeSeg: 14, capEnd: true });
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / SW + 0.5, (y - SY) / SH + 0.5);
    // Exact sphere normals, so reflections slide across without faceting.
    n.set(x / TUBE_RADIUS, (y - SY) / TUBE_RADIUS, 1).normalize();
    nrm.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

function makeStand() {
  const profile: [number, number][] = [
    [0, 0],
    [11.6, 0],
    [11.9, 0.25],
    [11.9, 0.9],
    [11.4, 1.35],
    [8.2, 1.75],
    [6.6, 2.3],
    [6.2, 3.4],
    [0, 3.4],
  ];
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    64,
  );
}

interface Props {
  materials: Materials;
  live: Live;
  tube: THREE.Material;
  position: [number, number, number];
  badge: string;
  /** Brightness of the light the lit screen casts on its surroundings. */
  glowStrength: number;
  /** Pointer over the glass: where it is on the picture, as fractions from the top left, or null once it leaves. */
  onScreenPoint?: (at: [number, number] | null) => void;
  /** A click on the glass, at the same kind of position. Return true if the click was used. */
  onScreenClick?: (at: [number, number]) => boolean;
}

/** The picture stops a little short of the edge of the glass; this matches the tube's shader. */
const onPicture = (uv: THREE.Vector2): [number, number] => [(uv.x - 0.5) / 0.95 + 0.5, 0.5 - (uv.y - 0.5) / 0.94];

export function Monitor({ materials, live, tube, position, badge, glowStrength, onScreenPoint, onScreenClick }: Props) {
  const { bezel, housing, glass, stand, label, power } = useMemo(() => {
    const labelTexture = makeLabel(
      [
        { text: badge, size: 0.62, x: 0.02, y: 0.5, weight: 800, italic: true },
        { text: "COLOR  14", size: 0.26, x: 0.02 + badge.length * 0.115, y: 0.6, weight: 500, spacing: 0.02 },
      ],
      5,
    );
    return {
      bezel: makeBezel(),
      housing: makeHousing(),
      glass: makeGlass(),
      stand: makeStand(),
      label: new THREE.MeshStandardMaterial({
        map: labelTexture,
        transparent: true,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      power: ledMaterial("#59ff4f"),
    };
  }, [badge]);

  useEffect(
    () => () => {
      [bezel, housing, glass, stand].forEach((g) => g.dispose());
      label.map?.dispose();
      label.dispose();
      power.dispose();
    },
    [bezel, housing, glass, stand, label, power],
  );

  const glow = useRef<THREE.PointLight>(null);

  useFrame(() => {
    power.emissiveIntensity = live.power > 0.02 ? 2.6 : 0;
    if (glow.current) glow.current.intensity = glowStrength * THREE.MathUtils.smoothstep(live.power, 0.5, 1);
  });

  const chinY = -13.45;
  const { pivot, tilt } = MONITOR;
  const swivel: [number, number, number] = [
    position[0] + pivot.x,
    position[1] + pivot.y,
    position[2] + pivot.z,
  ];

  return (
    <>
      <mesh geometry={stand} material={materials.shell} position={[swivel[0], swivel[1] - 3.4, swivel[2]]} />

      <group position={swivel} rotation-x={-tilt}>
        <group position={[-pivot.x, -pivot.y, -pivot.z]}>
          <mesh geometry={bezel} material={materials.shell} />
          <mesh geometry={housing} material={materials.shell} />
          <mesh
            geometry={glass}
            material={tube}
            userData={{ noShadow: true }}
            onPointerMove={(e) => e.uv && onScreenPoint?.(onPicture(e.uv))}
            onPointerOut={() => onScreenPoint?.(null)}
            onClick={(e) => {
              if (e.uv && onScreenClick?.(onPicture(e.uv))) e.stopPropagation();
            }}
          />

          {/* Cooling slots along the top. */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[0, 15.47 - i * 0.0138, -7.4 - i * 0.92]} material={materials.slot}>
              <boxGeometry args={[23, 0.07, 0.34]} />
            </mesh>
          ))}

          {/* Collar that rides on the swivel. */}
          <mesh position={[0, -15.6, -17]} material={materials.shell}>
            <cylinderGeometry args={[7, 6.4, 2.6, 48]} />
          </mesh>

          {/* Power switch and its lamp. */}
          <mesh position={[13, chinY, -0.04]} material={materials.recess}>
            <boxGeometry args={[2.9, 1.55, 0.12]} />
          </mesh>
          <RoundedBox
            args={[2.6, 1.25, 0.7]}
            radius={0.16}
            smoothness={4}
            position={[13, chinY, 0.02]}
            material={materials.button}
          />
          <mesh position={[10.55, chinY, 0.03]} rotation-x={Math.PI / 2} material={power}>
            <cylinderGeometry args={[0.2, 0.2, 0.12, 20]} />
          </mesh>

          {/* Picture controls. */}
          {[0, 1, 2, 3].map((i) => (
            <RoundedBox
              key={i}
              args={[1.15, 0.56, 0.5]}
              radius={0.12}
              smoothness={3}
              position={[1.6 + i * 1.75, chinY, 0.02]}
              material={materials.button}
            />
          ))}

          <mesh position={[-12.4, chinY, 0.015]} material={label} userData={{ noShadow: true }}>
            <planeGeometry args={[6.5, 1.3]} />
          </mesh>

          {/* Light the lit tube throws onto the bezel, the desk and the keys.
              It sits just behind the glass so the glass itself shows no hotspot. */}
          <pointLight
            ref={glow}
            position={[0, SY, TUBE_Z - 2.6]}
            color="#dfe7ff"
            intensity={0}
            distance={110}
            decay={2}
          />
        </group>
      </group>
    </>
  );
}

/** Where a point on the monitor ends up in the scene, lean included. */
export function monitorToWorld(position: [number, number, number], local: THREE.Vector3) {
  const { pivot, tilt } = MONITOR;
  return local
    .clone()
    .sub(pivot)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), -tilt)
    .add(pivot)
    .add(new THREE.Vector3(...position));
}
