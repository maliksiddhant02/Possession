// The bench: the chosen board on a breadboard, the parts you added, and the wires between them.
// Parts can be dragged around the breadboard (wires follow) and clicked to select. The camera is
// driven by the toolbar through BenchApi, so nobody has to discover mouse gestures.

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { partPins, type BoardSpec, type PartId } from "@possession/core";
import { arc, layout, BB, BB_TOP, PITCH, type Vec3 } from "./layout.ts";
import { Breadboard } from "./models/Breadboard.tsx";
import { Mcu } from "./models/Mcu.tsx";
import { Buzzer, GhostHand, JumperWire, Led, Pad, Resistor, Servo, SmdLed, TableButton, UsbCable } from "./models/Parts.tsx";
import { SourceContext, useSource, type BenchSource } from "./source.ts";
import { chalkCircle } from "./textures.ts";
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
  possessed?: boolean;
  showHand?: boolean;
  autoRotate?: boolean;
  /** Parts can be dragged around. */
  editable?: boolean;
  className?: string;
}

const ONBOARD_COLOR: Record<BoardSpec["id"], string> = { "esp32-s3": "#ffffff", esp32: "#3d7dff", pico: "#3dff7a", uno: "#ffb02e" };
const ACCENT = "#116dff";

export function Bench(props: BenchProps) {
  const { spec, source } = props;
  const L = useMemo(() => layout(spec), [spec]);
  const center = (L.bounds.minX + L.bounds.maxX) / 2;
  return (
    <div className={`bench ${props.className ?? ""}`}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [center + 30, 215, 245], fov: 27, near: 5, far: 2000 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
        onPointerMissed={() => props.onSelect?.(null)}
      >
        <CameraRig center={center} width={L.bounds.maxX - L.bounds.minX} onReady={props.onReady} />
        <color attach="background" args={["#121212"]} />
        <fog attach="fog" args={["#121212", 420, 950]} />
        <ambientLight intensity={0.5} color="#fff6ea" />
        <hemisphereLight args={["#fff8ee", "#121212", 0.7]} />
        <directionalLight position={[-140, 300, 160]} intensity={1.7} color="#fff0dc" />
        <directionalLight position={[220, 120, -200]} intensity={0.4} color="#cfe4ff" />
        <SourceContext.Provider value={source}>
          <Suspense fallback={null}>
            <Scene {...props} L={L} />
          </Suspense>
        </SourceContext.Provider>
        <OrbitControls
          makeDefault
          target={[center, 2, 0]}
          enableDamping
          dampingFactor={0.08}
          minDistance={110}
          maxDistance={900}
          maxPolarAngle={1.35}
          autoRotate={props.autoRotate}
          autoRotateSpeed={0.35}
          enablePan={false}
        />
        <EffectComposer multisampling={4}>
          <Bloom intensity={1.1} luminanceThreshold={0.85} luminanceSmoothing={0.25} mipmapBlur radius={0.7} />
          <Vignette offset={0.25} darkness={0.6} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}

type Offsets = Partial<Record<PartId, [number, number]>>;

function Scene({ spec, possessed, showHand, editable, selected, onSelect, parts: shownParts, L }: BenchProps & { L: ReturnType<typeof layout> }) {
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

  // Dragging: intersect the pointer ray with the part's own floor plane, snap to the 2.54 mm grid.
  const startDrag = (id: PartId) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect?.(id);
    if (!editable) return;
    const base = L.parts[id]!;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -base[1]);
    const hit = new THREE.Vector3();
    if (!e.ray.intersectPlane(plane, hit)) return;
    const o = offsetsRef.current[id] ?? [0, 0];
    const grab = [hit.x - (base[0] + o[0]), hit.z - (base[2] + o[1])];
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    gl.domElement.style.cursor = "grabbing";
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const move = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(plane, hit)) return;
      let x = hit.x - grab[0];
      let z = hit.z - grab[1];
      if (id === "servo") {
        x = clamp(x, BB.length / 2 + 22, BB.length / 2 + 80);
        z = clamp(z, -70, 70);
      } else {
        x = clamp(x, -BB.length / 2 + 6, BB.length / 2 - 6);
        z = clamp(z, -BB.width / 2 + 6, BB.width / 2 - 6);
      }
      const snap = (v: number) => Math.round(v / PITCH) * PITCH;
      setOffsets((prev) => ({ ...prev, [id]: [snap(x - base[0]), snap(z - base[2])] }));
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

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(L.bounds.minX + L.bounds.maxX) / 2, -0.05, 0]}>
        <planeGeometry args={[600, 600]} />
        <meshLambertMaterial map={chalkCircle()} />
      </mesh>

      <Breadboard />
      <Mcu spec={spec} L={L} onBoot={(h) => pins.button !== undefined && src.setHeld(pins.button, h)} />

      {has("led") && at("led") && (
        <group {...handlers("led")}>
          <Led at={at("led")!} pin={pins.led} />
          <Resistor from={[at("led")![0] + 3, BB_TOP, at("led")![2]]} to={[at("led")![0] + 13.2, BB_TOP, at("led")![2]]} />
        </group>
      )}
      {has("pad") && at("pad") && (
        <group {...handlers("pad")}>
          <Pad at={at("pad")!} pin={pins.pad} showValue={false} />
        </group>
      )}
      {has("pad") && at("pad") && showHand && <GhostHand at={at("pad")!} />}
      {has("buzzer") && at("buzzer") && (
        <group {...handlers("buzzer")}>
          <Buzzer at={at("buzzer")!} pin={pins.buzzer} />
        </group>
      )}
      {has("servo") && at("servo") && (
        <group {...handlers("servo")}>
          <Servo at={at("servo")!} pin={pins.servo} />
        </group>
      )}
      {has("button") && at("button") && (
        <group {...handlers("button")}>
          <TableButton at={at("button")!} pin={pins.button} />
        </group>
      )}
      {"onboard" in pins && L.onboard.led && <SmdLed at={L.onboard.led} pin={pins.onboard} color={ONBOARD_COLOR[spec.id]} rgb={spec.rgbPin === pins.onboard} />}

      {(Object.keys(L.partWire) as PartId[])
        .filter((id) => has(id))
        .map((id) => {
          const w = L.partWire[id]!;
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
        })}
      {L.wires
        .filter((w) => w.part === "gnd")
        .map((w, i) => (
          <JumperWire key={`gnd-${spec.id}-${i}`} wire={w} activity={() => 0} />
        ))}
      <UsbCable from={L.mcu.usb} live={!!possessed} />

      {(["led", "pad", "buzzer", "servo", "button"] as PartId[]).filter(has).map((id) => (
        <group key={`ring-${id}`}>{ring(id)}</group>
      ))}
    </group>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Frames the bench for the canvas shape, and moves the camera smoothly when the toolbar asks. */
function CameraRig({ center, width, onReady }: { center: number; width: number; onReady?: (api: BenchApi) => void }) {
  const { camera, size, controls } = useThree();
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
  }, [home, camera, ctl, center]);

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
        const len = clamp(dir.length() * f, 110, 900);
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
