// The film's set: the product's own 3D board (models from packages/ui), lit and animated from the frame number.
// Nothing here keeps state between frames, so any frame renders the same on its own. That's why the moving parts
// (LED, hand rings, servo, planchette) are redrawn here instead of reusing the app's, which ease over real time.
import { ThreeCanvas } from "@remotion/three";
import { Outlines } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, type ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BOARDS } from "../../packages/core/src/index.ts";
import { arc, BB_TOP, layout, type Vec3 } from "../../packages/ui/src/bench/layout.ts";
import { COLORS, INK, toon } from "../../packages/ui/src/bench/materials.ts";
import { Breadboard } from "../../packages/ui/src/bench/models/Breadboard.tsx";
import { Mcu } from "../../packages/ui/src/bench/models/Mcu.tsx";
import { Resistor } from "../../packages/ui/src/bench/models/Parts.tsx";
import { glowTexture, glyphAt, NO_AT, spiritBoard, TABLE_MM, YES_AT } from "../../packages/ui/src/bench/textures.ts";

const spec = BOARDS["esp32-s3"];
export const L = layout(spec);
export const CX = (L.bounds.minX + L.bounds.maxX) / 2; // the spirit board is centred here
const LED = L.parts.led!, PAD = L.parts.pad!, BUZ = L.parts.buzzer!, SERVO = L.parts.servo!;
export const AT = { led: LED, pad: PAD, buzzer: BUZ, servo: SERVO, chip: [L.mcu.cx, L.mcu.y, 0] as Vec3, usb: L.mcu.usb };
/** Where the planchette sits for a letter, "yes" or "no". */
export const spot = (ch: string): [number, number] => {
  const [x, z] = ch === "yes" ? YES_AT : ch === "no" ? NO_AT : glyphAt(ch);
  return [CX + x, z + 3];
};

export type CamPose = { pos: Vec3; look: Vec3; fov?: number; roll?: number };

export type StageProps = {
  cam: CamPose;
  bg?: string;
  /** The spirit board under everything (dark shots). Off: a seamless backdrop in `bg`. */
  table?: boolean;
  breadboard?: boolean;
  chip?: boolean;
  /** Key light, 0 (only the LED lights the room) to 1. */
  light?: number;
  keyColor?: string;
  led?: number;
  ledColor?: string;
  parts?: ("led" | "pad" | "buzzer" | "servo")[];
  servo?: number; // degrees
  siren?: number; // seconds of wailing, undefined = silent
  hand?: number; // 0 away, 1 touching
  planchette?: { x: number; z: number; y?: number; turn?: number; eye?: string };
  /** The bare dev board, lifted off its spot and turned (only without the breadboard). */
  lift?: number;
  slide?: number;
  turn?: [number, number, number];
  cable?: number; // 0-1: a charge running down the USB cable to the chip
  children?: ReactNode;
};

/** Aims the camera before the frame is drawn. */
const Rig = ({ pos, look, fov = 27, roll = 0 }: CamPose) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.fov = fov;
    camera.near = 1;
    camera.far = 2500;
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(...look);
    camera.updateProjectionMatrix();
  });
  return null;
};

// `through`: not cut off where it meets a surface
const Glow = ({ at, size, color, opacity, through = false }: { at: Vec3; size: number; color: string; opacity: number; through?: boolean }) => (
  <sprite position={at} scale={size}>
    <spriteMaterial map={glowTexture()} color={color} opacity={opacity} transparent depthWrite={false} depthTest={!through} blending={THREE.AdditiveBlending} toneMapped={false} />
  </sprite>
);

/** One LED. `lamp`: whether it lights the room too (a ring of them shares one light). */
export const Led = ({ v, color, at = LED, lamp = true }: { v: number; color: string; at?: Vec3; lamp?: boolean }) => {
  const c = new THREE.Color(color).multiplyScalar(0.4 + v * 0.6);
  const mat = <meshStandardMaterial color={c} emissive={color} emissiveIntensity={0.1 + v * 4.5} roughness={0.35} transparent opacity={0.95} toneMapped={false} />;
  return (
    <group position={at}>
      {[-1.27, 1.27].map((x) => (
        <mesh key={x} position={[x, 1.6, 0]} material={toon(COLORS.metal)}><cylinderGeometry args={[0.22, 0.22, 3.2, 8]} /></mesh>
      ))}
      <mesh position={[0, 3.6, 0]}><cylinderGeometry args={[2.85, 2.85, 1, 40]} />{mat}</mesh>
      <mesh position={[0, 6.2, 0]}><cylinderGeometry args={[2.5, 2.5, 4.4, 40]} />{mat}<Outlines thickness={0.18} color={INK} /></mesh>
      <mesh position={[0, 8.4, 0]}><sphereGeometry args={[2.5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />{mat}</mesh>
      <Glow at={[0, 7.5, 0]} size={6 + v * 34} color={color} opacity={v * 0.8} through={!lamp} />
      <Glow at={[0, 7.5, 0]} size={4 + v * 110} color={color} opacity={v * (lamp ? 0.22 : 0.1)} through={!lamp} />
      {lamp && <pointLight position={[0, 13, 2]} color={color} intensity={v * 5200} distance={420} decay={1.85} />}
    </group>
  );
};

// Your hand, as a chunky pixel cursor pointing down at the pad. x: outline, o: white, c: cuff. The fingertip is the first row.
export const PIXELS = [
  "......xx........", ".....xoox.......", ".....xoox.......", ".....xoox.......", ".....xooxxx.....", ".....xooxooxxx..", ".....xooxooxooxx", ".xx..xooxooxooxo",
  "xoox.xoooooooxoo", "xooooxoooooooooo", ".xoooooooooooooo", "..xooooooooooooo", "...xoooooooooooo", "...xooooooooooox", "....xoooooooooox", ".....xxxxxxxxxx.", ".....xccccccccx.", ".....xccccccccx.", ".....xxxxxxxxxx.",
].map((row) => (row + (row.endsWith("o") ? "x" : ".")).padEnd(17, "."));
const HAND = (() => {
  const px = 2.2, part = (ch: string, depth: number) => mergeGeometries(PIXELS.flatMap((row, y) => [...row].flatMap((c, x) => (c === ch ? [new THREE.BoxGeometry(px, px, depth).translate((x - 6.5) * px, (y + 0.5) * px, 0)] : []))));
  return { ink: part("x", 5), fill: part("o", 5.6), cuff: part("c", 5.6) };
})();

const Pad = ({ hand }: { hand: number }) => (
  <group position={PAD}>
    <mesh position={[0, 5, 0]} material={toon("#2b2a27")}><cylinderGeometry args={[0.5, 0.5, 10, 8]} /></mesh>
    <mesh position={[0, 10.4, 0]}>
      <cylinderGeometry args={[7.2, 7.2, 0.9, 48]} />
      <meshToonMaterial color={COLORS.copper} emissive="#ff7a3c" emissiveIntensity={hand * hand * 0.9} />
      <Outlines thickness={0.22} color={INK} />
    </mesh>
    <mesh position={[0, 10.9, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[4.6, 5.1, 48]} /><meshBasicMaterial color="#8f4f24" /></mesh>
    {hand > 0.01 && (
      <group position={[0, 12.5 + (1 - hand) * 62, 0]} rotation={[-0.06, 0.16, 0.1]}>
        <mesh geometry={HAND.ink}><meshBasicMaterial color={INK} /></mesh>
        <mesh geometry={HAND.fill}><meshToonMaterial color="#f4e3e3" emissive="#f4e3e3" emissiveIntensity={0.3} /></mesh>
        <mesh geometry={HAND.cuff}><meshToonMaterial color="#c72c41" emissive="#c72c41" emissiveIntensity={0.35} /></mesh>
      </group>
    )}
    {hand > 0.01 && [0, 1, 2, 3].map((i) => (
      <mesh key={i} position={[0, 12 + (1 - hand) * 46 * (0.35 + i / 3) + i * 4, 0]} rotation-x={-Math.PI / 2} scale={1 + (1 - hand) * 1.3 * (0.5 + i / 2) + i * 0.12}>
        <ringGeometry args={[7.4, 8.2, 80]} />
        <meshBasicMaterial color="#f4e3e3" transparent opacity={Math.min(1, hand * 3) * (0.95 - i * 0.2)} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
      </mesh>
    ))}
  </group>
);

const Buzzer = ({ t }: { t?: number }) => (
  <group position={BUZ}>
    <group position-x={t === undefined ? 0 : Math.sin(t * 190) * 0.25}>
      <mesh position={[0, 4.5, 0]} material={toon("#161513")}><cylinderGeometry args={[6, 6, 9, 40]} /><Outlines thickness={0.22} color={INK} /></mesh>
      <mesh position={[0, 9.05, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.1, 20]} /><meshBasicMaterial color="#000" /></mesh>
    </group>
    {t !== undefined && [0, 1, 2, 3, 4].map((i) => {
      const u = (t * 1.5 + i / 5) % 1;
      return (
        <mesh key={i} position={[0, 10 + u * 8, 0]} rotation-x={-Math.PI / 2} scale={1 + u * 9}>
          <ringGeometry args={[6, 6.5, 80]} />
          <meshBasicMaterial color="#f4e3e3" transparent opacity={(1 - u) * 0.9} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
        </mesh>
      );
    })}
  </group>
);

const Servo = ({ deg }: { deg: number }) => (
  <group position={SERVO}>
    <mesh position={[0, 11.25, 0]} material={toon(COLORS.servo)}><boxGeometry args={[22.8, 22.5, 12.2]} /><Outlines thickness={0.3} color={INK} /></mesh>
    <mesh position={[0, 16, 0]} material={toon(COLORS.servo)}><boxGeometry args={[32.2, 2.5, 12.2]} /><Outlines thickness={0.25} color={INK} /></mesh>
    <mesh position={[5.4, 24.2, 0]} material={toon(COLORS.servo)}><cylinderGeometry args={[5.9, 5.9, 3.6, 36]} /><Outlines thickness={0.22} color={INK} /></mesh>
    <group position={[5.4, 26.6, 0]} rotation-y={THREE.MathUtils.degToRad(deg - 90)}>
      <mesh material={toon("#efe9dc")}><cylinderGeometry args={[3.4, 3.4, 1.6, 28]} /><Outlines thickness={0.2} color={INK} /></mesh>
      <mesh position={[9, 0, 0]} material={toon("#efe9dc")}><boxGeometry args={[18, 1.5, 4.4]} /><Outlines thickness={0.2} color={INK} /></mesh>
    </group>
  </group>
);

const Wire = ({ points, color }: { points: Vec3[]; color: string }) => {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.4), 80, 0.62, 10, false), [points]);
  return <mesh geometry={geo} material={toon(color)}><Outlines thickness={0.18} color={INK} /></mesh>;
};
const WIRES = Object.fromEntries(Object.entries(L.partWire).map(([id, w]) => [id, { points: arc(w!.from, w!.to), color: w!.color }]));

const usb = new THREE.CatmullRomCurve3(
  ([[0, 0, 0], [-12, 0, 0], [-30, -9, 6], [-70, -9.5, 30], [-160, -9.5, 50], [-300, -9.5, 60]] as Vec3[]).map(([x, y, z]) => new THREE.Vector3(L.mcu.usb[0] + x, L.mcu.usb[1] + y, L.mcu.usb[2] + z)), false, "catmullrom", 0.5);
const usbGeo = new THREE.TubeGeometry(usb, 160, 1.7, 12, false);
const Cable = ({ charge }: { charge: number }) => (
  <group>
    <mesh geometry={usbGeo} material={toon("#2c2430")}><Outlines thickness={0.2} color={INK} /></mesh>
    <mesh position={[L.mcu.usb[0] - 8, L.mcu.usb[1], L.mcu.usb[2]]} material={toon("#2e2d29")}><boxGeometry args={[10, 6, 9]} /><Outlines thickness={0.2} color={INK} /></mesh>
    {charge > 0 && Array.from({ length: 22 }, (_, i) => {
      const u = 1 - charge + i * 0.011;
      if (u > 1 || u < 0) return null;
      const p = usb.getPointAt(u);
      return <Glow key={i} at={[p.x, p.y + 1, p.z]} size={16 - i * 0.5} color="#ea4a60" opacity={0.9 - i * 0.038} />;
    })}
  </group>
);

const planchetteGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 21);
  s.bezierCurveTo(9, 12, 15, 2, 15, -6);
  s.bezierCurveTo(15, -15, 8, -19, 0, -19);
  s.bezierCurveTo(-8, -19, -15, -15, -15, -6);
  s.bezierCurveTo(-15, 2, -9, 12, 0, 21);
  const hole = new THREE.Path();
  hole.absarc(0, 4, 5.5, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 3, curveSegments: 40 });
  g.rotateX(-Math.PI / 2);
  return g;
})();
const Planchette = ({ x, z, y = 3, turn = 0, eye = "#ea4a60" }: NonNullable<StageProps["planchette"]>) => (
  <group position={[x, y, z]} rotation-y={turn} scale={1.15}>
    <mesh geometry={planchetteGeo} material={toon("#efe4cc")}><Outlines thickness={0.35} color={INK} /></mesh>
    <mesh position={[0, 3.6, -4]} rotation-x={-Math.PI / 2}><ringGeometry args={[5.3, 6.8, 60]} /><meshBasicMaterial color={eye} toneMapped={false} /></mesh>
    <Glow at={[0, 6, -4]} size={46} color={eye} opacity={0.28} through />
  </group>
);

/** A soft shadow so things sit on a seamless backdrop instead of floating. */
const Shadow = ({ at, size, opacity }: { at: Vec3; size: [number, number]; opacity: number }) => (
  <mesh position={at} rotation-x={-Math.PI / 2}>
    <planeGeometry args={size} />
    <meshBasicMaterial map={glowTexture()} color="#1a0409" transparent opacity={opacity} depthWrite={false} toneMapped={false} />
  </mesh>
);

const Canvas = ({ cam, bg = "#12040a", table = true, breadboard = true, chip = true, light = 1, keyColor = "#fff0dc", led = 0, ledColor = "#ff3b2a", parts = ["led"], servo = 90, siren, hand = 0, planchette, cable, lift = 0, slide = 0, turn = [0, 0, 0], children }: StageProps) => (
  <ThreeCanvas width={1920} height={1080} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}>
    <Rig {...cam} />
    {bg !== "transparent" && <color attach="background" args={[bg]} />}
    {table && <fog attach="fog" args={[bg, 380, 900]} />}
    <ambientLight intensity={0.5 * light + 0.03} color="#fff6ea" />
    <hemisphereLight args={["#fff8ee", table ? "#12040a" : "#8a5560", 0.7 * light]} />
    <directionalLight position={[-140, 300, 160]} intensity={1.7 * light} color={keyColor} />
    <directionalLight position={[220, 120, -200]} intensity={0.45 * light} color="#cfe4ff" />
    {table && (
      <mesh rotation-x={-Math.PI / 2} position={[CX, -0.05, 0]}><planeGeometry args={[TABLE_MM, TABLE_MM]} /><meshLambertMaterial map={spiritBoard()} /></mesh>
    )}
    {breadboard && <Breadboard />}
    {breadboard && !table && <Shadow at={[8, -0.2, 16]} size={[330, 170]} opacity={0.6} />}
    {chip && (
      <group position={[L.mcu.cx + slide, L.mcu.y + lift, 0]} rotation={turn}>
        <group position={[-L.mcu.cx, -L.mcu.y, 0]}><Mcu spec={spec} L={L} /></group>
      </group>
    )}
    {!breadboard && chip && !table && bg !== "transparent" && <Shadow at={[L.mcu.cx + slide, 6, 5]} size={[120 + lift, 64 + lift]} opacity={0.6 / (1 + lift / 30)} />}
    {parts.includes("led") && breadboard && (
      <>
        <Led v={led} color={ledColor} />
        <Resistor from={[LED[0] + 3, BB_TOP, LED[2]]} to={[LED[0] + 13.2, BB_TOP, LED[2]]} />
      </>
    )}
    {parts.includes("pad") && <Pad hand={hand} />}
    {parts.includes("buzzer") && <Buzzer t={siren} />}
    {parts.includes("servo") && <Servo deg={servo} />}
    {breadboard && parts.filter((p) => WIRES[p]).map((p) => <Wire key={p} points={WIRES[p].points} color={WIRES[p].color} />)}
    {cable !== undefined && <Cable charge={cable} />}
    {planchette && <Planchette {...planchette} />}
    {children}
  </ThreeCanvas>
);

export const VIGNETTE = "radial-gradient(90% 100% at 50% 42%, transparent 45%, rgba(50,4,16,0.3))";

/** The set, with the corners falling off a little on the flat colours. */
export const Stage = (p: StageProps) => (
  <AbsoluteFill>
    <Canvas {...p} />
    {p.table === false && <AbsoluteFill style={{ background: VIGNETTE }} />}
  </AbsoluteFill>
);
