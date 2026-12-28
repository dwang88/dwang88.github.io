"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { linkTarget, type Content } from "@/lib/content";
import { createCrtMaterial } from "./crt";
import { CoilCurve } from "./geometry";
import { Keyboard, KB } from "./Keyboard";
import { createMaterials, type Live } from "./materials";
import { Monitor, MONITOR, monitorToWorld } from "./Monitor";
import { SystemUnit, UNIT } from "./SystemUnit";
import { Terminal } from "./terminal";

export interface SceneProps {
  content: Content;
  open: boolean;
  dark: boolean;
  reducedMotion: boolean;
  /** CSS font-family for the text on the tube. */
  screenFont: string;
  onOpenChange: (open: boolean) => void;
  onReady: () => void;
}

const FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const UP = new THREE.Vector3(0, 1, 0);

/** Where things stand on the desk, in centimetres. Z points at the viewer. */
const MONITOR_AT: [number, number, number] = [0, UNIT.top + 4.2 + MONITOR.height / 2, -2.5];
const KEYBOARD_Z = 6.4 + KB.depth / 2;

/** Points the idle view has to keep in frame. */
const HERO_POINTS = [
  new THREE.Vector3(-KB.width / 2, 0, KEYBOARD_Z + KB.depth / 2),
  new THREE.Vector3(KB.width / 2, 0, KEYBOARD_Z + KB.depth / 2),
  new THREE.Vector3(-KB.width / 2, 3.8, KEYBOARD_Z - KB.depth / 2),
  new THREE.Vector3(KB.width / 2, 3.8, KEYBOARD_Z - KB.depth / 2),
  monitorToWorld(MONITOR_AT, new THREE.Vector3(-MONITOR.width / 2, MONITOR.height / 2, 0)),
  monitorToWorld(MONITOR_AT, new THREE.Vector3(MONITOR.width / 2, MONITOR.height / 2, 0)),
];
/** The face of the monitor, which the close view frames edge to edge. */
const FACE_POINTS = [-1, 1].flatMap((sx) =>
  [-1, 1].map((sy) =>
    monitorToWorld(
      MONITOR_AT,
      new THREE.Vector3((sx * MONITOR.width) / 2, (sy * MONITOR.height) / 2, 0),
    ),
  ),
);
const FACE_CENTRE = monitorToWorld(MONITOR_AT, new THREE.Vector3(0, 0, 0));

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Distance along `dir` from `target` at which every point fits the given share of the view. */
function fitDistance(
  points: THREE.Vector3[],
  target: THREE.Vector3,
  dir: THREE.Vector3,
  aspect: number,
  fillX: number,
  fillY: number,
) {
  const right = new THREE.Vector3().crossVectors(UP, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const q = new THREE.Vector3();
  let d = 0;
  for (const p of points) {
    q.subVectors(p, target);
    const along = q.dot(dir);
    d = Math.max(
      d,
      along + Math.abs(q.dot(up)) / (TAN * fillY),
      along + Math.abs(q.dot(right)) / (TAN * aspect * fillX),
    );
  }
  return { d, up };
}

function direction(azimuth: number, elevation: number, out: THREE.Vector3) {
  return out.set(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  );
}

/** Flies the camera between the idle view and the close view of the screen. */
function Rig({ open, reducedMotion }: { open: boolean; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const anim = useRef({ p: 0, from: 0, to: 0, t0: 0, x: 0, y: 0 });
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [invalidate]);

  useEffect(() => {
    const a = anim.current;
    a.from = a.p;
    a.to = open ? 1 : 0;
    a.t0 = performance.now();
    invalidate();
  }, [open, invalidate]);

  const v = useMemo(
    () => ({
      dir: new THREE.Vector3(),
      heroPos: new THREE.Vector3(),
      heroAim: new THREE.Vector3(),
      zoomPos: new THREE.Vector3(),
      zoomAim: new THREE.Vector3(),
      aim: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((_, elapsed) => {
    // After a pause the first frame reports the whole pause as its step.
    const dt = Math.min(elapsed, 0.05);
    const a = anim.current;
    const seconds = reducedMotion ? 0.001 : a.to === 1 ? 1 : 0.9;
    const t = Math.min(1, (performance.now() - a.t0) / 1000 / seconds);
    a.p = a.from + (a.to - a.from) * ease(t);

    const sway = reducedMotion ? 0 : 1;
    const dx = pointer.current.x * sway - a.x;
    const dy = pointer.current.y * sway - a.y;
    a.x = THREE.MathUtils.damp(a.x, pointer.current.x * sway, 3.5, dt);
    a.y = THREE.MathUtils.damp(a.y, pointer.current.y * sway, 3.5, dt);
    // Keep drawing only while the camera still has somewhere to go.
    if (t < 1 || Math.abs(dx) > 5e-4 || Math.abs(dy) > 5e-4) invalidate();
    const aspect = size.width / size.height;
    const rad = THREE.MathUtils.degToRad;

    // Idle: the whole machine, seen from a little above.
    direction(rad(a.x * 4.2), rad(22 - a.y * 1.75), v.dir);
    v.heroAim.set(0, 20.5, 6);
    const fillX = aspect < 1 ? 0.94 : 0.86;
    const hero = fitDistance(HERO_POINTS, v.heroAim, v.dir, aspect, fillX, 0.73);
    // Sit the machine a little below centre, lower still on tall screens.
    v.heroAim.addScaledVector(hero.up, (aspect < 1 ? 0.06 : 0.035) * 2 * hero.d * TAN);
    v.heroPos.copy(v.heroAim).addScaledVector(v.dir, hero.d);

    // Close: square on to the face of the monitor, bezel and all.
    direction(rad(a.x * 1), MONITOR.tilt - rad(a.y * 0.65), v.dir);
    const zoom = fitDistance(FACE_POINTS, FACE_CENTRE, v.dir, aspect, 0.96, 0.95);
    v.zoomAim.copy(FACE_CENTRE);
    v.zoomPos.copy(FACE_CENTRE).addScaledVector(v.dir, zoom.d);

    camera.position.lerpVectors(v.heroPos, v.zoomPos, a.p);
    v.aim.lerpVectors(v.heroAim, v.zoomAim, a.p);
    camera.lookAt(v.aim);
  });

  return null;
}

/** A sash window, for the glass of the tube to reflect. */
function makeWindowTexture() {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 288;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  const sky = ctx.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, "#ffffff");
  sky.addColorStop(1, "#b9c4d6");
  ctx.fillStyle = sky;
  ctx.filter = "blur(2px)";
  const cols = 2;
  const rows = 3;
  const bar = 12;
  const w = (c.width - bar * (cols + 1)) / cols;
  const h = (c.height - bar * (rows + 1)) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) ctx.fillRect(bar + i * (w + bar), bar + j * (h + bar), w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Lighting({ dark }: { dark: boolean }) {
  const windowMap = useMemo(() => makeWindowTexture(), []);
  useEffect(() => () => windowMap.dispose(), [windowMap]);
  const k = dark ? 0.7 : 1;

  return (
    <>
      <Environment key={dark ? "dark" : "light"} resolution={512} frames={1}>
        <color attach="background" args={[dark ? "#060607" : "#2e2e2e"]} />
        {/* Overhead softbox */}
        <Lightformer form="rect" intensity={1.5 * k} position={[0, 110, 10]} scale={[170, 150, 1]} target={[0, 0, 0]} />
        {/* Key, high on the left */}
        <Lightformer form="rect" intensity={4 * k} position={[-100, 75, 70]} scale={[80, 90, 1]} target={[0, 20, 0]} />
        {/* Front fill, kept high so the glass does not mirror it */}
        <Lightformer form="rect" intensity={1.5 * k} position={[10, 125, 140]} scale={[150, 80, 1]} target={[0, 20, 0]} />
        {/* Fill, low on the right */}
        <Lightformer form="rect" intensity={0.8 * k} position={[120, 30, 40]} scale={[60, 90, 1]} target={[0, 20, 0]} />
        {/* Rim, from behind */}
        <Lightformer form="rect" intensity={1.4 * k} position={[0, 50, -120]} scale={[200, 50, 1]} target={[0, 20, 0]} />
        {/* A window across the room, which shows up in the glass */}
        <Lightformer form="rect" map={windowMap} intensity={dark ? 2 : 3.2} position={[-58, 26, 150]} scale={[40, 60, 1]} target={[0, 28, 0]} />
      </Environment>
      <directionalLight
        position={[-34, 104, 48]}
        intensity={dark ? 2.2 : 1.75}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={9}
        shadow-blurSamples={18}
      >
        <orthographicCamera attach="shadow-camera" args={[-50, 50, 62, -36, 1, 340]} />
      </directionalLight>
    </>
  );
}

/**
 * A soft pool of light on the desk. On a dark page there is nothing for a
 * shadow to darken, so the desk needs to be lit a little first. The falloff
 * is dithered, because so faint a gradient would otherwise show as rings.
 */
function makePoolMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color("#fff1dc") }, uOpacity: { value: 0.1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uOpacity;
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
      void main() {
        float d = clamp( 1.0 - length( vUv - 0.5 ) * 2.0, 0.0, 1.0 );
        float a = d * d * ( 3.0 - 2.0 * d ) * d * uOpacity;
        a += ( hash( gl_FragCoord.xy ) - 0.5 ) * 1.6 / 255.0;
        gl_FragColor = vec4( uColor, max( a, 0.0 ) );
      }`,
  });
}

function Ground({ dark }: { dark: boolean }) {
  const pool = useMemo(() => makePoolMaterial(), []);
  useEffect(() => () => pool.dispose(), [pool]);

  return (
    <group>
      {dark && (
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, 6]} renderOrder={-2} material={pool} userData={{ noShadow: true }}>
          <planeGeometry args={[260, 210]} />
        </mesh>
      )}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, 0]} renderOrder={-1} receiveShadow userData={{ noShadow: true }}>
        <planeGeometry args={[700, 700]} />
        <shadowMaterial transparent opacity={dark ? 0.55 : 0.13} depthWrite={false} />
      </mesh>
      <ContactShadows
        position={[0, 0.02, 4]}
        scale={130}
        resolution={1024}
        far={13}
        blur={2}
        opacity={dark ? 0.8 : 0.5}
        frames={1}
      />
    </group>
  );
}

/** Marks on the browser's performance timeline, for measuring how long the scene takes to appear. */
const mark = (name: string) => {
  if (typeof performance !== "undefined" && !performance.getEntriesByName(name).length) performance.mark(name);
};
mark("scene-code");

function World({ content, open, dark, reducedMotion, screenFont, onOpenChange, onReady }: SceneProps) {
  mark("scene-build");
  // The page shows the scene once its first frame is on the canvas. A frame is
  // drawn straight after these callbacks, so a microtask lands just behind it.
  const drawn = useRef(false);
  useFrame(() => {
    if (drawn.current) return;
    drawn.current = true;
    void Promise.resolve().then(() => {
      mark("scene-drawn");
      onReady();
    });
  });
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<THREE.Group>(null);
  /** Frames still owed after a change, so reflections and shadows can settle. */
  const settle = useRef(0);

  const live = useMemo<Live>(() => ({ pressed: new Set(), power: 0, busy: false }), []);
  const materials = useMemo(() => createMaterials(), []);
  const { terminal, picture, crt } = useMemo(() => {
    const terminal = new Terminal(content);
    const picture = new THREE.CanvasTexture(terminal.canvas);
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    terminal.onDraw = () => {
      picture.needsUpdate = true;
    };
    return { terminal, picture, crt: createCrtMaterial(picture) };
  }, [content, gl]);

  const cable = useMemo(() => {
    const y = 0.74;
    const path = new THREE.CatmullRomCurve3(
      [
        [-9, 2.9, KEYBOARD_Z - KB.depth / 2 + 0.5],
        [-10.5, 1.1, 5],
        [-15, y, 3.4],
        [-22, y, 2.2],
        [-25.6, y, -4],
        [-25.2, y, -18],
        [-23.6, y, -31],
        [-20, 2.6, -39],
      ].map(([x, yy, z]) => new THREE.Vector3(x, yy, z)),
      false,
      "centripetal",
    );
    return new THREE.TubeGeometry(new CoilCurve(path, 95, 0.52, 0.12), 1500, 0.17, 6);
  }, []);

  useEffect(
    () => () => {
      for (const m of Object.values(materials)) m.dispose();
      picture.dispose();
      crt.material.dispose();
      cable.dispose();
    },
    [materials, picture, crt, cable],
  );

  // Everything solid both casts and receives shadow; labels and glass opt out.
  useLayoutEffect(() => {
    root.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.noShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, []);

  // The pixel font arrives after first paint; re-lay the text once it has.
  useEffect(() => {
    let alive = true;
    document.fonts.load(`40px ${screenFont}`).then(() => {
      if (alive) terminal.setFont(screenFont);
    });
    return () => {
      alive = false;
    };
  }, [terminal, screenFont]);

  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    terminal.setMode(size.width / size.height < 0.85, touch);
  }, [terminal, size]);

  useEffect(() => {
    if (open) terminal.start(performance.now());
    else {
      terminal.stop();
      document.body.style.cursor = "";
    }
    invalidate();
  }, [open, terminal, invalidate]);

  // The environment and the soft shadows are captured once, then reused.
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    settle.current = 30;
    invalidate();
  }, [gl, dark, invalidate]);

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      live.pressed.add(e.code);
      invalidate();
      if (!openRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      if (terminal.key(e.code)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      live.pressed.delete(e.code);
      // macOS swallows the key-up of anything released while Command is held.
      if (e.key === "Meta") live.pressed.clear();
      invalidate();
    };
    const clear = () => {
      live.pressed.clear();
      invalidate();
    };

    let wheel = 0;
    const onWheel = (e: WheelEvent) => {
      if (!openRef.current) return;
      wheel += e.deltaY;
      const lines = Math.trunc(wheel / 36);
      if (lines) {
        terminal.scrollBy(lines);
        wheel -= lines * 36;
      }
    };

    let lastY: number | null = null;
    let drag = 0;
    const touchStart = (e: TouchEvent) => {
      lastY = e.touches[0]?.clientY ?? null;
      drag = 0;
    };
    const touchMove = (e: TouchEvent) => {
      if (!openRef.current || lastY === null) return;
      const y = e.touches[0].clientY;
      drag += lastY - y;
      lastY = y;
      const lines = Math.trunc(drag / 22);
      if (lines) {
        terminal.scrollBy(lines);
        drag -= lines * 22;
      }
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: true });
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove);
    };
  }, [live, terminal, invalidate]);

  useFrame(({ clock, scene }, elapsed) => {
    const dt = Math.min(elapsed, 0.05);
    const target = open ? 1 : 0;
    const step = dt / (open ? 0.38 : 0.3);
    const before = live.power;
    live.power =
      reducedMotion ? target : THREE.MathUtils.clamp(live.power + Math.sign(target - live.power) * step, 0, 1);
    // A lit tube shimmers, so it needs every frame; a dark one needs none.
    if (live.power > 0 || live.power !== before) invalidate();
    if (settle.current > 0) {
      settle.current--;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
    live.busy = terminal.busy;
    crt.uniforms.uPower.value = live.power;
    crt.uniforms.uTime.value = clock.elapsedTime;
    crt.uniforms.uShimmer.value = reducedMotion ? 0 : 1;
    // A lit screen drowns out most of what the glass reflects. The strength
    // of a reflection can only be set per material when the material holds
    // the environment itself, so hand the scene's over once it exists.
    if (crt.material.envMap !== scene.environment) {
      crt.material.envMap = scene.environment;
      crt.material.needsUpdate = true;
    }
    crt.material.envMapIntensity = THREE.MathUtils.lerp(1.5, 0.1, THREE.MathUtils.smoothstep(live.power, 0.15, 1));
    terminal.tick(performance.now());
  });

  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const hover = (over: boolean) => {
    document.body.style.cursor = over && !open ? "pointer" : "";
  };
  const press = (e: ThreeEvent<MouseEvent>) => {
    // Once the machine is on, a click may be meant for a link on the screen behind this block.
    if (open) return;
    e.stopPropagation();
    document.body.style.cursor = "";
    onOpenChange(true);
  };

  /** Links on the screen: underlined under the pointer, followed on a click. */
  const screenPoint = (at: [number, number] | null) => {
    if (!open) return;
    document.body.style.cursor = terminal.point(at) ? "pointer" : "";
    invalidate();
  };
  const screenClick = (at: [number, number]) => {
    const href = open ? terminal.point(at) : null;
    if (!href) return false;
    const target = linkTarget(href);
    if (target.startsWith("http")) window.open(target, "_blank", "noopener,noreferrer");
    else window.location.href = target;
    return true;
  };

  const badge = content.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <>
      <Rig open={open} reducedMotion={reducedMotion} />
      <Lighting dark={dark} />
      <Ground dark={dark} />

      <group ref={root}>
        <SystemUnit materials={materials} live={live} badge={badge} />
        <Monitor
          materials={materials}
          live={live}
          tube={crt.material}
          position={MONITOR_AT}
          badge={badge}
          glowStrength={dark ? 190 : 95}
          onScreenPoint={screenPoint}
          onScreenClick={screenClick}
        />
        <group position={[0, 0, KEYBOARD_Z]}>
          <Keyboard materials={materials} live={live} />
        </group>
        <mesh geometry={cable} material={materials.cable} />
      </group>

      {/* Invisible blocks that make the whole machine clickable. */}
      <group onClick={press} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)}>
        {(
          [
            [[0, MONITOR_AT[1], -8], [MONITOR.width, MONITOR.height, 12]],
            [[0, UNIT.top / 2, -6], [UNIT.width, UNIT.top, 12]],
            [[0, 2.5, KEYBOARD_Z], [KB.width, 5, KB.depth]],
          ] as [THREE.Vector3Tuple, THREE.Vector3Tuple][]
        ).map(([position, box], i) => (
          <mesh key={i} position={position} userData={{ noShadow: true }}>
            <boxGeometry args={box} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function Scene({ onReady, ...props }: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      shadows="variance"
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 2, far: 1500, position: [0, 60, 190] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1;
        mark("scene-created");
      }}
      onPointerMissed={() => {
        if (props.open) props.onOpenChange(false);
      }}
    >
      <World {...props} onReady={onReady} />
    </Canvas>
  );
}
