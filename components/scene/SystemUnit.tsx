"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { ledMaterial, type Live, type Materials } from "./materials";
import { makeLabel, makeSevenSegment } from "./textures";

/** A desktop case that lies flat under the monitor, in centimetres. */
export const UNIT = {
  width: 41.5,
  /** Height of the lid above the desk, which is where the monitor stands. */
  top: 12.1,
  depth: 39.5,
};

const FEET = 0.6;
const FACE_H = 11.9;
const FACE_Y0 = 0.4;

interface Props {
  materials: Materials;
  live: Live;
  badge: string;
}

export function SystemUnit({ materials, live, badge }: Props) {
  const m = useMemo(() => {
    const ink = (texture: THREE.Texture) =>
      new THREE.MeshStandardMaterial({
        map: texture,
        transparent: true,
        roughness: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      });
    const readout = makeSevenSegment("66");
    return {
      badge: ink(
        makeLabel(
          [
            { text: badge, size: 0.66, x: 0.02, y: 0.48, weight: 800, italic: true },
            { text: "486", size: 0.5, x: 0.05 + badge.length * 0.1, y: 0.52, weight: 400 },
            { text: "DX2", size: 0.24, x: 0.24 + badge.length * 0.1, y: 0.62, weight: 500 },
          ],
          5,
        ),
      ),
      lamps: ink(
        makeLabel(
          ["POWER", "TURBO", "H.D.D"].map((text, i) => ({
            text,
            size: 0.5,
            x: 0.17 + i * 0.33,
            y: 0.5,
            weight: 500,
            align: "center" as const,
          })),
          9,
          128,
        ),
      ),
      switches: ink(
        makeLabel(
          ["TURBO", "RESET"].map((text, i) => ({
            text,
            size: 0.5,
            x: 0.25 + i * 0.5,
            y: 0.5,
            weight: 500,
            align: "center" as const,
          })),
          9,
          128,
        ),
      ),
      readout: new THREE.MeshStandardMaterial({
        color: "#050505",
        emissive: "#48ff3a",
        emissiveMap: readout,
        emissiveIntensity: 0,
        roughness: 0.2,
      }),
      power: ledMaterial("#59ff4f"),
      turbo: ledMaterial("#ffd23a"),
      disk: ledMaterial("#ff5a2a"),
      floppy: ledMaterial("#59ff4f"),
      disc: ledMaterial("#ffb02e"),
    };
  }, [badge]);

  useEffect(
    () => () => {
      for (const mat of Object.values(m)) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        (mat as THREE.MeshStandardMaterial).emissiveMap?.dispose();
        mat.dispose();
      }
    },
    [m],
  );

  useFrame(({ clock }) => {
    const on = live.power > 0.02;
    const t = clock.elapsedTime;
    m.power.emissiveIntensity = on ? 2.6 : 0;
    m.turbo.emissiveIntensity = on ? 2 : 0;
    m.readout.emissiveIntensity = on ? 1.5 : 0;
    // The drive lamps chatter while the machine is reading from disk.
    const chatter = Math.sin(t * 61) + Math.sin(t * 23.7) > 0.15;
    m.disk.emissiveIntensity = on && live.busy && chatter ? 3 : 0;
    m.floppy.emissiveIntensity = on && live.busy && live.power < 0.9 ? 2.4 : 0;
  });

  /** Position on the front panel: x from its centre, y up from its lower edge. */
  const at = (x: number, y: number, z = 0): [number, number, number] => [x, FACE_Y0 + y, z];

  const disc = { x: 11.4, y: 8.5 };
  const floppy = { x: 13.7, y: 3.6 };

  return (
    <group>
      {[
        [-17, -4],
        [17, -4],
        [-17, -35],
        [17, -35],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, FEET / 2, z]} material={materials.rubber}>
          <cylinderGeometry args={[1.1, 1.1, FEET, 24]} />
        </mesh>
      ))}

      <RoundedBox
        args={[41, UNIT.top - FEET, UNIT.depth - 1.9]}
        radius={0.28}
        smoothness={4}
        position={[0, FEET + (UNIT.top - FEET) / 2, -1.9 - (UNIT.depth - 1.9) / 2]}
        material={materials.lid}
      />
      <RoundedBox
        args={[UNIT.width, FACE_H, 2]}
        radius={0.5}
        smoothness={5}
        position={at(0, FACE_H / 2, -1)}
        material={materials.shell}
      />

      {/* Air intake */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={at(-10.8, 1.9 + i * 0.47, -0.03)} material={materials.slot}>
          <boxGeometry args={[15.4, 0.2, 0.12]} />
        </mesh>
      ))}

      {/* Badge */}
      <mesh position={at(-15.2, 9.75, 0.012)} material={m.badge} userData={{ noShadow: true }}>
        <planeGeometry args={[7.5, 1.5]} />
      </mesh>

      {/* Speed readout */}
      <mesh position={at(-7.9, 9.7, -0.03)} material={materials.dark}>
        <boxGeometry args={[3.7, 2.1, 0.12]} />
      </mesh>
      <mesh position={at(-7.9, 9.7, 0.035)} material={m.readout} userData={{ noShadow: true }}>
        <planeGeometry args={[3.2, 1.8]} />
      </mesh>

      {/* Lamps */}
      {[m.power, m.turbo, m.disk].map((mat, i) => (
        <mesh key={i} position={at(-4.35 + i * 1.5, 10.25, 0.03)} rotation-x={Math.PI / 2} material={mat}>
          <cylinderGeometry args={[0.17, 0.17, 0.14, 18]} />
        </mesh>
      ))}
      <mesh position={at(-2.85, 9.72, 0.012)} material={m.lamps} userData={{ noShadow: true }}>
        <planeGeometry args={[4.5, 0.5]} />
      </mesh>

      {/* Turbo and reset */}
      {[0, 1].map((i) => (
        <RoundedBox
          key={i}
          args={[1.35, 0.72, 0.5]}
          radius={0.12}
          smoothness={3}
          position={at(-3.6 + i * 1.75, 8.45, 0.02)}
          material={materials.button}
        />
      ))}
      <mesh position={at(-2.72, 7.82, 0.012)} material={m.switches} userData={{ noShadow: true }}>
        <planeGeometry args={[3.5, 0.39]} />
      </mesh>

      {/* Key lock */}
      <mesh position={at(1.45, 9.35, 0.05)} rotation-x={Math.PI / 2} material={materials.metal}>
        <cylinderGeometry args={[0.72, 0.72, 0.3, 32]} />
      </mesh>
      <mesh position={at(1.45, 9.35, 0.2)} material={materials.slot}>
        <boxGeometry args={[0.13, 0.82, 0.04]} />
      </mesh>

      {/* Power switch */}
      <mesh position={at(5.6, floppy.y, -0.03)} material={materials.recess}>
        <boxGeometry args={[2.75, 2.75, 0.12]} />
      </mesh>
      <RoundedBox
        args={[2.4, 2.4, 0.8]}
        radius={0.22}
        smoothness={4}
        position={at(5.6, floppy.y, 0.02)}
        material={materials.button}
      />

      {/* CD-ROM drive */}
      <mesh position={at(disc.x, disc.y, -0.03)} material={materials.recess}>
        <boxGeometry args={[15.05, 4.45, 0.12]} />
      </mesh>
      <RoundedBox
        args={[14.7, 4.1, 0.7]}
        radius={0.14}
        smoothness={3}
        position={at(disc.x, disc.y, 0)}
        material={materials.drive}
      />
      <mesh position={at(disc.x, disc.y + 0.85, 0.3)} material={materials.slot}>
        <boxGeometry args={[13.5, 1.72, 0.14]} />
      </mesh>
      <RoundedBox
        args={[13.3, 1.52, 0.3]}
        radius={0.08}
        smoothness={3}
        position={at(disc.x, disc.y + 0.85, 0.3)}
        material={materials.drive}
      />
      <mesh position={at(disc.x - 5.9, disc.y - 1.15, 0.34)} rotation-x={Math.PI / 2} material={materials.slot}>
        <cylinderGeometry args={[0.19, 0.19, 0.06, 16]} />
      </mesh>
      <mesh position={at(disc.x - 4.5, disc.y - 1.15, 0.34)} material={materials.dark}>
        <boxGeometry args={[1, 0.34, 0.14]} />
      </mesh>
      <mesh position={at(disc.x + 3.1, disc.y - 1.15, 0.35)} material={m.disc}>
        <boxGeometry args={[0.42, 0.2, 0.08]} />
      </mesh>
      <RoundedBox
        args={[1.6, 0.58, 0.36]}
        radius={0.1}
        smoothness={3}
        position={at(disc.x + 5.4, disc.y - 1.15, 0.3)}
        material={materials.button}
      />

      {/* 3.5-inch floppy drive */}
      <mesh position={at(floppy.x, floppy.y, -0.03)} material={materials.recess}>
        <boxGeometry args={[10.45, 2.85, 0.12]} />
      </mesh>
      <RoundedBox
        args={[10.1, 2.5, 0.6]}
        radius={0.12}
        smoothness={3}
        position={at(floppy.x, floppy.y, 0)}
        material={materials.drive}
      />
      <mesh position={at(floppy.x, floppy.y + 0.48, 0.25)} material={materials.slot}>
        <boxGeometry args={[9.1, 0.44, 0.14]} />
      </mesh>
      <mesh position={at(floppy.x, floppy.y + 0.3, 0.25)} material={materials.slot}>
        <boxGeometry args={[2.3, 0.8, 0.14]} />
      </mesh>
      <RoundedBox
        args={[1.5, 0.74, 0.7]}
        radius={0.12}
        smoothness={3}
        position={at(floppy.x + 3.3, floppy.y - 0.62, 0.28)}
        material={materials.button}
      />
      <mesh position={at(floppy.x - 3.7, floppy.y - 0.7, 0.3)} material={m.floppy}>
        <boxGeometry args={[0.55, 0.22, 0.08]} />
      </mesh>
    </group>
  );
}
