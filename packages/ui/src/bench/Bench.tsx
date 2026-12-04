// The bench: the chosen board on a breadboard, the parts you added, and the wires between them.
// Parts can be dragged around the breadboard (wires follow) and clicked to select. The camera is
// driven by the toolbar through BenchApi, so nobody has to discover mouse gestures.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Outlines } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { partPins, type BoardSpec, type PartId } from "@possession/core";
import { arc, layout, BB, BB_TOP, PITCH, type Vec3 } from "./layout.ts";
import { Breadboard } from "./models/Breadboard.tsx";
import { Mcu } from "./models/Mcu.tsx";
import { Buzzer, GhostHand, JumperWire, Led, Pad, Resistor, Servo, SmdLed, TableButton, UsbCable } from "./models/Parts.tsx";
import { SourceContext, useSource, type BenchSource } from "./source.ts";
import { glyphAt, NO_AT, spiritBoard, TABLE_MM, YES_AT } from "./textures.ts";
import { INK, toon } from "./materials.ts";
import "./bench.css";

export interface BenchApi {
  reset(): void;
  top(): void;
  zoom(factor: number): void;
}

export interface BenchProps {
  spec: BoardSpec;
  source: BenchSource;
  /** External parts on the bench (onboard ones are always there). Defaults to all the board has. */
  parts?: PartId[];
  selected?: PartId | null;
  onSelect?: (id: PartId | null) => void;
  onReady?: (api: BenchApi) => void;
  /** The cursor is your hand: how close it is to the touch pad, 0 to 1. */
  onHand?: (near: number) => void;
  possessed?: boolean;
  showHand?: boolean;
  autoRotate?: boolean;
  /** Parts being dragged in from outside: shown see-through where they'd land. One on its own follows the cursor. */
  incoming?: PartId[];
  /** Parts can be dragged around. */
  editable?: boolean;
  /** Show the planchette: it glides to `char` on the spirit board, then to YES or NO. A function is
   *  read every frame (for scroll-driven pages); an object is read on render. */
  planchette?: PlanchetteState | (() => PlanchetteState) | null;
  /** false: no orbit controls or auto framing; the page drives the camera from `children`. */
  controls?: boolean;
  /** Extra things inside the canvas, e.g. a scroll-driven camera rig. */
  children?: ReactNode;
  className?: string;
}

export type PlanchetteState = { char: string; verdict: "yes" | "no" | null };

const ONBOARD_COLOR: Record<BoardSpec["id"], string> = { "esp32-s3": "#ffffff", esp32: "#3d7dff", pico: "#3dff7a", uno: "#ffb02e" };
const ACCENT = "#c72c41";

export function Bench(props: BenchProps) {
  const { spec, source } = props;
  const L = useMemo(() => layout(spec), [spec]);
  const center = (L.bounds.minX + L.bounds.maxX) / 2;
  return (
    <div className={`bench ${props.className ?? ""}`}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [center + 30, 215, 245], fov: 27, near: 5, far: 3000 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        onPointerMissed={() => props.onSelect?.(null)}
      >
        {props.controls !== false && <CameraRig center={center} width={L.bounds.maxX - L.bounds.minX} onReady={props.onReady} />}
        <color attach="background" args={["#12040a"]} />
        <fog attach="fog" args={["#12040a", 420, 950]} />
        <ambientLight intensity={0.5} color="#fff6ea" />
        <hemisphereLight args={["#fff8ee", "#12040a", 0.7]} />
        <directionalLight position={[-140, 300, 160]} intensity={1.7} color="#fff0dc" />
        <directionalLight position={[220, 120, -200]} intensity={0.4} color="#cfe4ff" />
        <SourceContext.Provider value={source}>
          <Suspense fallback={null}>
            <Scene {...props} L={L} />
          </Suspense>
        </SourceContext.Provider>
        {props.children}
        {props.controls !== false && (
        <OrbitControls
          makeDefault
          target={[center, 2, 0]}
          enableDamping
          dampingFactor={0.08}
          minDistance={110}
          maxDistance={1600}
          maxPolarAngle={1.35}
          autoRotate={props.autoRotate}
          autoRotateSpeed={0.35}
          enablePan={false}
        />
        )}
        <EffectComposer multisampling={4}>
          <Bloom intensity={1.1} luminanceThreshold={0.85} luminanceSmoothing={0.25} mipmapBlur radius={0.7} />
          <Vignette offset={0.25} darkness={0.6} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}

const EXTERNAL: PartId[] = ["led", "pad", "buzzer", "servo", "button"];

/** One part you can put on the board. */
function PartModel({ id, at, pin }: { id: PartId; at: Vec3; pin: number }) {
  if (id === "pad") return <Pad at={at} pin={pin} showValue={false} />;
  if (id === "buzzer") return <Buzzer at={at} pin={pin} />;
  if (id === "servo") return <Servo at={at} pin={pin} />;
  if (id === "button") return <TableButton at={at} pin={pin} />;
  return (
    <>
      <Led at={at} pin={pin} />
      <Resistor from={[at[0] + 3, BB_TOP, at[2]]} to={[at[0] + 13.2, BB_TOP, at[2]]} />
    </>
  );
}

/** Draws what's inside it see-through, and lets the cursor pass through it. */
function SeeThrough({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!mesh.isMesh || mesh.userData.seeThrough) return;
      mesh.userData.seeThrough = true;
      mesh.raycast = () => {};
      // Ink outlines are solid shells, which would show through.
      if ((mesh.material as THREE.ShaderMaterial).isShaderMaterial) return void (mesh.visible = false);
      // Materials are shared with the real parts, so fade a copy.
      mesh.material = mesh.material.clone();
      mesh.material.transparent = true;
      mesh.material.opacity *= 0.55;
    });
  });
  return <group ref={group}>{children}</group>;
}

type Offsets = Partial<Record<PartId, [number, number]>>;

function Scene({ spec, possessed, showHand, editable, selected, onSelect, onHand, incoming, parts: shownParts, planchette, L }: BenchProps & { L: ReturnType<typeof layout> }) {
  const src = useSource();
  const pins = partPins(spec);
  const visible = new Set<PartId>(shownParts ?? (Object.keys(pins) as PartId[]));
  const has = (p: PartId) => p in pins && visible.has(p);
  const [offsets, setOffsets] = useState<Offsets>({});
  const offsetsRef = useRef(offsets);
  offsetsRef.current = offsets;
  const { camera, gl, controls } = useThree();
  const [hover, setHover] = useState<PartId | null>(null);

  useEffect(() => setOffsets({}), [spec]);

  const servoLast = useRef(90);
  const servoAct = useRef(0);
  useFrame(() => {
    if (pins.servo === undefined) return;
    const a = src.angle(pins.servo);
    servoAct.current = Math.min(1, Math.abs(a - servoLast.current) / 2 + servoAct.current * 0.92);
    servoLast.current = a;
  });
  const activity: Partial<Record<PartId, () => number>> = {
    led: () => src.brightness(pins.led) / 255,
    buzzer: () => (src.freq(pins.buzzer) > 0 ? 1 : 0),
    pad: () => src.hand(),
    button: () => (src.held(pins.button) ? 1 : 0),
    servo: () => servoAct.current,
  };

  const at = (id: PartId): Vec3 | undefined => {
    const base = L.parts[id];
    if (!base) return undefined;
    const o = offsets[id] ?? [0, 0];
    return [base[0] + o[0], base[1], base[2] + o[1]];
  };

  /** Where the cursor is on a level plane at this height. */
  const under = (e: MouseEvent, y: number) => {
    const r = gl.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  };
  /** Put a part at x, z: kept on the breadboard (the servo sits on the table around it), in line with the holes. */
  const place = (id: PartId, x: number, z: number) => {
    const base = L.parts[id]!;
    let cx = clamp(x, -BB.length / 2 + 6, BB.length / 2 - 6);
    let cz = clamp(z, -BB.width / 2 + 6, BB.width / 2 - 6);
    if (id === "servo") {
      // In front, behind or past the right end; the USB cable has the left. Over the board, it goes to the nearest edge.
      const end = BB.length / 2 + 22;
      const side = BB.width / 2 + 14;
      cx = clamp(x, Math.min(L.mcu.cx - L.mcu.length / 2, -BB.length / 2), end + 58);
      cz = clamp(z, -70, 70);
      if (cx < end && Math.abs(cz) < side) {
        if (end - cx < side - Math.abs(cz)) cx = end;
        else cz = cz < 0 ? -side : side;
      }
    }
    const o: [number, number] = [Math.round((cx - base[0]) / PITCH) * PITCH, Math.round((cz - base[2]) / PITCH) * PITCH];
    setOffsets((prev) => (prev[id]?.[0] === o[0] && prev[id]?.[1] === o[1] ? prev : { ...prev, [id]: o }));
  };

  // A part being dragged in follows the cursor, and stays where it's dropped.
  const arriving = (incoming ?? []).filter((id) => id in pins && L.parts[id] && !visible.has(id));
  const follows = arriving.length === 1 ? arriving[0] : undefined;
  useEffect(() => {
    if (!follows) return;
    const el = gl.domElement;
    let dropped = false;
    const home = () => setOffsets(({ [follows]: _, ...rest }) => rest);
    const over = (e: DragEvent) => {
      const hit = under(e, L.parts[follows]![1]);
      if (hit) place(follows, hit.x, hit.z);
    };
    const drop = () => void (dropped = true);
    home();
    el.addEventListener("dragover", over);
    el.addEventListener("dragleave", home);
    el.addEventListener("drop", drop);
    return () => {
      el.removeEventListener("dragover", over);
      el.removeEventListener("dragleave", home);
      el.removeEventListener("drop", drop);
      if (!dropped) home();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follows, L, gl, camera]);

  // The cursor as a hand: fully there on the pad, gone 35 mm away from it.
  const padAt = has("pad") ? at("pad") : undefined;
  const [px, py, pz] = padAt ?? [0, 0, 0];
  useEffect(() => {
    if (!onHand || !padAt) return;
    const el = gl.domElement;
    const move = (e: PointerEvent) => {
      const hit = under(e, py);
      onHand(hit ? clamp((35 - Math.hypot(hit.x - px, hit.z - pz)) / 27, 0, 1) : 0);
    };
    const leave = () => onHand(0);
    el.addEventListener("pointerdown", move);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      leave();
      el.removeEventListener("pointerdown", move);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [onHand, !padAt, px, py, pz, gl, camera]);

  // Dragging: intersect the pointer ray with the part's own floor plane, snap to the 2.54 mm grid.
  const startDrag = (id: PartId) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect?.(id);
    if (!editable) return;
    const base = L.parts[id]!;
    const hit = under(e.nativeEvent, base[1]);
    if (!hit) return;
    const o = offsetsRef.current[id] ?? [0, 0];
    const grab = [hit.x - (base[0] + o[0]), hit.z - (base[2] + o[1])];
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    gl.domElement.style.cursor = "grabbing";
    const move = (ev: PointerEvent) => {
      const h = under(ev, base[1]);
      if (h) place(id, h.x - grab[0], h.z - grab[1]);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      if (ctl) ctl.enabled = true;
      gl.domElement.style.cursor = "";
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };

  const handlers = (id: PartId) => ({
    onPointerDown: startDrag(id),
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHover(id);
      gl.domElement.style.cursor = editable ? "grab" : "pointer";
    },
    onPointerOut: () => {
      setHover((h) => (h === id ? null : h));
      gl.domElement.style.cursor = "";
    },
  });

  const ring = (id: PartId) => {
    const p = at(id);
    if (!p || (selected !== id && hover !== id)) return null;
    const r = id === "servo" ? 20 : id === "pad" || id === "buzzer" ? 9.5 : 7.5;
    return (
      <mesh position={[p[0] + (id === "led" ? 4 : id === "servo" ? 3 : 0), p[1] + 0.15, p[2]]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[r, r + 1.1, 48]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={selected === id ? 1 : 0.55} toneMapped={false} />
      </mesh>
    );
  };

  const wire = (id: PartId) => {
    const w = L.partWire[id];
    if (!w) return null;
    const o = offsets[id] ?? [0, 0];
    const to: Vec3 = [w.to[0] + o[0], w.to[1], w.to[2] + o[1]];
    return (
      <JumperWire
        key={`${spec.id}-${id}-${o[0]}-${o[1]}`}
        wire={{ part: id, points: arc(w.from, to), color: w.color }}
        activity={activity[id] ?? (() => 0)}
        inbound={id === "pad" || id === "button"}
      />
    );
  };

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(L.bounds.minX + L.bounds.maxX) / 2, -0.05, 0]}>
        <planeGeometry args={[TABLE_MM, TABLE_MM]} />
        <meshLambertMaterial map={spiritBoard()} />
      </mesh>

      {planchette && <Planchette origin={(L.bounds.minX + L.bounds.maxX) / 2} state={planchette} />}

      <Breadboard />
      <Mcu spec={spec} L={L} onBoot={(h) => pins.button !== undefined && src.setHeld(pins.button, h)} />

      {EXTERNAL.filter((id) => has(id) && at(id)).map((id) => (
        <group key={id} {...handlers(id)}>
          <PartModel id={id} at={at(id)!} pin={pins[id]} />
        </group>
      ))}
      {has("pad") && at("pad") && showHand && <GhostHand at={at("pad")!} />}
      {arriving.map((id) => (
        <SeeThrough key={`in-${id}`}>
          <PartModel id={id} at={at(id)!} pin={pins[id]} />
          {wire(id)}
        </SeeThrough>
      ))}
      {"onboard" in pins && L.onboard.led && <SmdLed at={L.onboard.led} pin={pins.onboard} color={ONBOARD_COLOR[spec.id]} rgb={spec.rgbPin === pins.onboard} />}

      {(Object.keys(L.partWire) as PartId[]).filter(has).map(wire)}
      {L.wires
        .filter((w) => w.part === "gnd")
        .map((w, i) => (
          <JumperWire key={`gnd-${spec.id}-${i}`} wire={w} activity={() => 0} />
        ))}
      <UsbCable from={L.mcu.usb} live={!!possessed} />

      {EXTERNAL.filter(has).map((id) => (
        <group key={`ring-${id}`}>{ring(id)}</group>
      ))}
    </group>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Frames the bench for the canvas shape, and moves the camera smoothly when the toolbar asks. */
function CameraRig({ center, width, onReady }: { center: number; width: number; onReady?: (api: BenchApi) => void }) {
  const { camera, size, controls, scene } = useThree();
  const goal = useRef<THREE.Vector3 | null>(null);
  const home = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / Math.max(1, size.height)));
    const d = Math.max((width * 1.04) / 2 / Math.tan(hfov / 2), 150 / 2 / Math.tan(vfov / 2));
    const dir = new THREE.Vector3(0.1, 0.66, 0.74).normalize();
    return { pos: new THREE.Vector3(center + dir.x * d, dir.y * d, dir.z * d), d };
  }, [camera, size.width, size.height, center, width]);
  const ctl = controls as unknown as { target: THREE.Vector3; update: () => void } | null;

  useEffect(() => {
    camera.position.copy(home.pos);
    ctl?.target.set(center, 2, 0);
    ctl?.update();
    // A tall, narrow panel puts the camera far back: keep the fog behind the board, not over it.
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.near = Math.max(420, home.d);
      fog.far = fog.near + 530;
    }
  }, [home, camera, ctl, center, scene]);

  useEffect(() => {
    onReady?.({
      reset: () => {
        ctl?.target.set(center, 2, 0);
        goal.current = home.pos.clone();
      },
      top: () => {
        ctl?.target.set(center, 2, 0);
        goal.current = new THREE.Vector3(center, home.d * 0.95, 1);
      },
      zoom: (f) => {
        const t = ctl?.target ?? new THREE.Vector3(center, 2, 0);
        const dir = camera.position.clone().sub(t);
        const len = clamp(dir.length() * f, 110, 1600);
        goal.current = t.clone().add(dir.setLength(len));
      },
    });
  }, [onReady, ctl, camera, home, center]);

  useFrame(() => {
    if (!goal.current) return;
    camera.position.lerp(goal.current, 0.16);
    ctl?.update();
    if (camera.position.distanceTo(goal.current) < 0.5) goal.current = null;
  });
  return null;
}

/**
 * The planchette. It glides from letter to letter as the code is spelled (lifting over the
 * breadboard on the way), then settles on YES, or jolts onto NO when the Ward blocks the spell.
 */
function Planchette({ origin, state }: { origin: number; state: PlanchetteState | (() => PlanchetteState) }) {
  const group = useRef<THREE.Group>(null);
  const latest = useRef(state);
  latest.current = state;
  const target = useRef(new THREE.Vector3(origin, 3, 90));
  const lastStep = useRef(0);
  const blockedAt = useRef<number | null>(null);
  const body = toon("#efe4cc");
  const lens = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ea4a60", toneMapped: false }), []);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 21);
    s.bezierCurveTo(9, 12, 15, 2, 15, -6);
    s.bezierCurveTo(15, -15, 8, -19, 0, -19);
    s.bezierCurveTo(-8, -19, -15, -15, -15, -6);
    s.bezierCurveTo(-15, 2, -9, 12, 0, 21);
    const hole = new THREE.Path();
    hole.absarc(0, 4, 5.5, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);


  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const now = performance.now();
    const raw = latest.current;
    const st = typeof raw === "function" ? raw() : raw;
    // Settle on a new letter a few times a second, so each move reads as a glide, not a blur.
    if (st.verdict || now - lastStep.current > 130) {
      lastStep.current = now;
      const [x, z] = st.verdict === "yes" ? YES_AT : st.verdict === "no" ? NO_AT : glyphAt(st.char || " ");
      target.current.set(origin + x, 3, z + 4); // +4: the lens sits 4 mm behind the shape's centre
    }
    const k = 1 - Math.pow(0.0008, dt);
    g.position.x += (target.current.x - g.position.x) * k;
    g.position.z += (target.current.z - g.position.z) * k;
    const far = Math.hypot(target.current.x - g.position.x, target.current.z - g.position.z);
    g.position.y += (3 + Math.min(far / 30, 1) * 16 - g.position.y) * k;
    g.rotation.y += ((g.position.x - origin) / -420 - g.rotation.y) * k;
    // The recoil: a sharp shake as it lands on NO.
    const since = blockedAt.current === null ? Infinity : (now - blockedAt.current) / 1000;
    const shake = since < 0.6 ? Math.sin(since * 55) * (0.6 - since) * 9 : 0;
    g.position.x += shake * dt * 10;
    lens.color.set(st.verdict === "no" ? "#ff8a5b" : "#ea4a60");
    if (st.verdict === "no" && blockedAt.current === null) blockedAt.current = now;
    if (st.verdict !== "no") blockedAt.current = null;
  });

  return (
    <group ref={group} position={[origin, 3, 90]} scale={0.8}>
      <mesh geometry={geo} material={body}>
        <Outlines thickness={0.35} color={INK} />
      </mesh>
      <mesh position={[0, 3.6, -4]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[5.5, 6.6, 40]} />
        <primitive object={lens} attach="material" />
      </mesh>
    </group>
  );
}
