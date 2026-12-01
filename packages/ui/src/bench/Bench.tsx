// The bench: a séance table, a chalk circle of Forth words, a breadboard, the chosen board and its
// parts. It renders whatever its source says the pins are doing, every frame.

import { Suspense, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { partPins, capVerb, type BoardSpec, type PartId } from "@possession/core";
import { layout, BB_TOP, type PinPos, type Vec3 } from "./layout.ts";
import { Breadboard } from "./models/Breadboard.tsx";
import { Mcu } from "./models/Mcu.tsx";
import { Buzzer, Candle, GhostHand, JumperWire, Led, Pad, Resistor, Servo, SmdLed, TableButton, UsbCable } from "./models/Parts.tsx";
import { SourceContext, useSource, type BenchSource } from "./source.ts";
import { chalkCircle } from "./textures.ts";
import "./bench.css";

export interface PinMark {
  pin: number;
  granted: boolean;
}

export interface BenchProps {
  spec: BoardSpec;
  source: BenchSource;
  possessed?: boolean;
  showHand?: boolean;
  showReadout?: boolean;
  autoRotate?: boolean;
  marks?: PinMark[];
  className?: string;
  /** Lower the pixel ratio and skip bloom (phones, background heroes). */
  lite?: boolean;
}

const ONBOARD_COLOR: Record<BoardSpec["id"], string> = { "esp32-s3": "#ffffff", esp32: "#3d7dff", pico: "#3dff7a", uno: "#ffb02e" };

export function Bench(props: BenchProps) {
  const { spec, source } = props;
  const L = useMemo(() => layout(spec), [spec]);
  const center = (L.bounds.minX + L.bounds.maxX) / 2;
  return (
    <div className={`bench ${props.className ?? ""}`} data-possessed={props.possessed ? "" : undefined}>
      <Canvas
        dpr={props.lite ? [1, 1.25] : [1, 2]}
        camera={{ position: [center + 30, 215, 245], fov: 27, near: 5, far: 2000 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      >
        <FitCamera center={center} width={L.bounds.maxX - L.bounds.minX} />
        <color attach="background" args={["#0b0a09"]} />
        <fog attach="fog" args={["#0b0a09", 380, 900]} />
        <ambientLight intensity={0.35} color="#fff2df" />
        <hemisphereLight args={["#fff3dd", "#0b0a09", 0.55]} />
        <directionalLight position={[-140, 300, 160]} intensity={1.5} color="#ffe6c7" />
        <directionalLight position={[220, 120, -200]} intensity={0.35} color="#9fd8ff" />
        <SourceContext.Provider value={source}>
          <Suspense fallback={null}>
            <Scene {...props} L={L} />
          </Suspense>
        </SourceContext.Provider>
        <OrbitControls
          makeDefault
          target={[center, 4, 0]}
          enableDamping
          dampingFactor={0.08}
          minDistance={110}
          maxDistance={900}
          maxPolarAngle={1.32}
          autoRotate={props.autoRotate}
          autoRotateSpeed={0.35}
          enablePan={false}
        />
        {!props.lite && (
          <EffectComposer multisampling={4}>
            <Bloom intensity={1.15} luminanceThreshold={0.85} luminanceSmoothing={0.25} mipmapBlur radius={0.7} />
            <Vignette offset={0.22} darkness={0.78} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

function Scene({ spec, possessed, showHand, showReadout, marks, L }: BenchProps & { L: ReturnType<typeof layout> }) {
  const src = useSource();
  const parts = partPins(spec);
  const has = (p: PartId) => p in parts;
  const [hover, setHover] = useState<PinPos | null>(null);
  const servoLast = useRef(90);
  const servoAct = useRef(0);
  useFrame(() => {
    if (parts.servo === undefined) return;
    const a = src.angle(parts.servo);
    servoAct.current = Math.min(1, Math.abs(a - servoLast.current) / 2 + servoAct.current * 0.92);
    servoLast.current = a;
  });
  const activity: Record<string, () => number> = {
    led: () => src.brightness(parts.led) / 255,
    buzzer: () => (src.freq(parts.buzzer) > 0 ? 1 : 0),
    pad: () => src.hand(),
    button: () => (src.held(parts.button) ? 1 : 0),
    servo: () => servoAct.current,
    gnd: () => 0,
  };
  const markOf = new Map((marks ?? []).map((m) => [m.pin, m]));
  const partOfPin = new Map(spec.parts.map((p) => [p.pin, p]));

  return (
    <group>
      {/* Table + chalk circle */}
      <mesh rotation-x={-Math.PI / 2} position={[(L.bounds.minX + L.bounds.maxX) / 2, -0.05, 0]}>
        <planeGeometry args={[560, 560]} />
        <meshLambertMaterial map={chalkCircle()} />
      </mesh>
      <Candle at={[L.bounds.minX - 28, 0, -62]} height={40} seed={1} />
      <Candle at={[L.bounds.maxX + 14, 0, -78]} height={26} seed={3} />
      <Candle at={[L.bounds.minX - 52, 0, 64]} height={18} seed={2} />

      <Breadboard />
      <Mcu spec={spec} L={L} onBoot={(h) => parts.button !== undefined && src.setHeld(parts.button, h)} />

      {/* Parts */}
      {has("led") && L.parts.led && (
        <>
          <Led at={L.parts.led} pin={parts.led} />
          <Resistor from={[L.parts.led[0] + 3, BB_TOP, L.parts.led[2]]} to={[L.parts.led[0] + 13.2, BB_TOP, L.parts.led[2]]} />
        </>
      )}
      {has("pad") && L.parts.pad && <Pad at={L.parts.pad} pin={parts.pad} showValue={!!showReadout} />}
      {has("pad") && L.parts.pad && showHand && <GhostHand at={[L.parts.pad[0], L.parts.pad[1], L.parts.pad[2]]} />}
      {has("buzzer") && L.parts.buzzer && <Buzzer at={L.parts.buzzer} pin={parts.buzzer} />}
      {has("servo") && L.parts.servo && <Servo at={L.parts.servo} pin={parts.servo} />}
      {has("button") && L.parts.button && <TableButton at={L.parts.button} pin={parts.button} />}
      {has("onboard") && L.onboard.led && <SmdLed at={L.onboard.led} pin={parts.onboard} color={ONBOARD_COLOR[spec.id]} rgb={spec.rgbPin === parts.onboard} />}

      {L.wires.map((w, i) => (
        <JumperWire key={`${spec.id}-${i}`} wire={w} activity={activity[w.part] ?? (() => 0)} inbound={w.part === "pad" || w.part === "button"} />
      ))}
      <UsbCable from={L.mcu.usb} live={!!possessed} />

      {/* Pins a spell asked for: ectoplasm if granted, ember if not. */}
      {[...markOf.values()].map((m) => {
        const p = L.byGpio.get(m.pin);
        const at: Vec3 | undefined = p ? [p.x, p.y + 0.6, p.z] : m.pin === parts.onboard ? L.onboard.led : undefined;
        if (!at) return null;
        return (
          <mesh key={m.pin} position={at} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[1.25, 1.85, 24]} />
            <meshBasicMaterial color={m.granted ? "#b7f2dc" : "#ff5a26"} toneMapped={false} transparent opacity={0.95} />
          </mesh>
        );
      })}

      {/* Hover targets for every header pin */}
      {L.pins.map((p, i) => (
        <mesh
          key={i}
          position={[p.x, p.y + 0.5, p.z]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(p);
          }}
          onPointerOut={() => setHover((h) => (h === p ? null : h))}
        >
          <boxGeometry args={[2.3, 2, 2.3]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
      {hover && (
        <Html position={[hover.x, hover.y + 4, hover.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="pin-tip">
            <div className="pin-tip__name">{hover.label}</div>
            {hover.n !== null && (
              <div className="pin-tip__caps">{hover.caps.length ? hover.caps.map((c) => capVerb(c).replace(/ (on|from)$/, "")).join(" · ") : "no I/O"}</div>
            )}
            {hover.n !== null && partOfPin.get(hover.n) && <div className="pin-tip__part">→ {partOfPin.get(hover.n)!.detail}</div>}
            {hover.note && <div className="pin-tip__note">{hover.note}</div>}
            {hover.n !== null && markOf.has(hover.n) && (
              <div className={`pin-tip__perm ${markOf.get(hover.n)!.granted ? "is-granted" : "is-denied"}`}>
                {markOf.get(hover.n)!.granted ? "granted to this spell" : "asked for, not granted"}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

/** Frame the whole bench for the canvas's shape, once per board and resize; the person can orbit after. */
function FitCamera({ center, width }: { center: number; width: number }) {
  const { camera, size, controls } = useThree();
  useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / Math.max(1, size.height)));
    const span = width * 1.04;
    const d = Math.max(span / 2 / Math.tan(hfov / 2), 150 / 2 / Math.tan(vfov / 2));
    const dir = new THREE.Vector3(0.1, 0.66, 0.74).normalize();
    cam.position.set(center + dir.x * d, dir.y * d, dir.z * d);
    cam.lookAt(center, 2, 0);
    const c = controls as unknown as { target?: THREE.Vector3; update?: () => void } | null;
    c?.target?.set(center, 2, 0);
    c?.update?.();
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, center, width, controls]);
  return null;
}
