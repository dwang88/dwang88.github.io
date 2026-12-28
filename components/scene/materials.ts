import * as THREE from "three";
import { makeGrainTexture } from "./textures";

/** Shared between the frame loop, the keyboard and the screen. Never triggers a render. */
export interface Live {
  /** KeyboardEvent.code of every key held down right now. */
  pressed: Set<string>;
  /** 0 when the machine is off, 1 when the tube is fully lit. */
  power: number;
  /** True while the boot text is still printing. */
  busy: boolean;
}

export function createMaterials() {
  const grain = makeGrainTexture();
  const grainUv1 = grain.clone();
  grainUv1.channel = 1;
  grainUv1.repeat.set(1.6, 1.6);

  const plastic = (color: string, roughness = 0.6, bump = 0.5) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness: 0,
      bumpMap: grain,
      bumpScale: bump,
    });

  return {
    grain,
    grainUv1,
    /** Monitor and case: the putty beige everything was moulded in. */
    shell: plastic("#c9c1aa"),
    /** Painted steel lid of the case, a touch flatter than the plastic. */
    lid: plastic("#c4bca6", 0.5, 0.15),
    /** Drive fronts, a shade lighter because they aged differently. */
    drive: plastic("#d1cab5", 0.55),
    button: plastic("#d6d0bd", 0.48, 0.3),
    keyboard: plastic("#c6beaa", 0.62),
    plate: plastic("#4a463c", 0.9, 0.1),
    recess: plastic("#8f8978", 0.85, 0.1),
    cable: plastic("#bfb9a8", 0.5, 0),
    dark: new THREE.MeshStandardMaterial({ color: "#1b1b1d", roughness: 0.55 }),
    slot: new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.95 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#2a2927", roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: "#d9d9d6", roughness: 0.42, metalness: 0.85 }),
  };
}

export type Materials = ReturnType<typeof createMaterials>;

/** A lamp behind a tinted lens: dull when off, lit from within when on. */
export function ledMaterial(color: string) {
  const c = new THREE.Color(color);
  return new THREE.MeshStandardMaterial({
    color: c.clone().lerp(new THREE.Color("#3a3a36"), 0.6).multiplyScalar(0.35),
    emissive: c,
    emissiveIntensity: 0,
    roughness: 0.25,
  });
}
