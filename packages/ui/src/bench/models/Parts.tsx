// Live parts. Each reads the bench source in useFrame and writes straight to its materials, so a
// breathing LED costs no React renders.

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Outlines, RoundedBox } from "@react-three/drei";
import { BB_TOP, type Vec3, type Wire } from "../layout.ts";
import { COLORS, INK, toon } from "../materials.ts";
import { glowTexture } from "../textures.ts";
import { useSource } from "../source.ts";

const ease = (cur: number, target: number, k: number) => cur + (target - cur) * k;

// ── LEDs ─────────────────────────────────────────────────────────────────────

export function Led({ at, pin, color = "#ff3b2a" }: { at: Vec3; pin: number; color?: string }) {
  const src = useSource();
  const level = useRef(0);
  const dome = useMemo(
    () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.35, transparent: true, opacity: 0.94, toneMapped: false }),
    [color],
  );
  const halo = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame(() => {
    level.current = ease(level.current, src.brightness(pin) / 255, 0.4);
    const l = level.current;
    dome.emissiveIntensity = 0.12 + l * 5;
    dome.color.set(color).multiplyScalar(0.45 + l * 0.55);
    if (halo.current) {
      halo.current.scale.setScalar(4 + l * 22);
      (halo.current.material as THREE.SpriteMaterial).opacity = l * 0.85;
    }
    if (light.current) light.current.intensity = l * 900;
  });
  return (
    <group position={at}>
      {/* legs */}
      <mesh position={[-1.27, 1.6, 0]} material={toon(COLORS.metal)}>
        <cylinderGeometry args={[0.22, 0.22, 3.2, 6]} />
      </mesh>
      <mesh position={[1.27, 1.6, 0]} material={toon(COLORS.metal)}>
        <cylinderGeometry args={[0.22, 0.22, 3.2, 6]} />
      </mesh>
      <mesh position={[0, 3.6, 0]} material={dome}>
        <cylinderGeometry args={[2.85, 2.85, 1, 24]} />
      </mesh>
      <mesh position={[0, 6.2, 0]} material={dome}>
        <cylinderGeometry args={[2.5, 2.5, 4.4, 24]} />
        <Outlines thickness={0.18} color={INK} />
      </mesh>
      <mesh position={[0, 8.4, 0]} material={dome}>
        <sphereGeometry args={[2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <sprite ref={halo} position={[0, 7.5, 0]}>
        <spriteMaterial map={glowTexture()} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <pointLight ref={light} position={[0, 9, 0]} color={color} intensity={0} distance={70} decay={2} />
    </group>
  );
}

/** A surface-mount LED on the board itself. `rgb` follows the addressable colour. */
export function SmdLed({ at, pin, color, rgb }: { at: Vec3; pin: number; color: string; rgb?: boolean }) {
  const src = useSource();
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f4f1ea", emissive: color, emissiveIntensity: 0, toneMapped: false }), [color]);
  const halo = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  const level = useRef(0);
  useFrame(() => {
    let l: number;
    if (rgb) {
      const [r, g, b] = src.rgb();
      l = Math.max(r, g, b) / 255;
      tmp.setRGB(r / 255, g / 255, b / 255);
      if (l > 0) mat.emissive.copy(tmp).multiplyScalar(1 / Math.max(l, 0.01));
    } else {
      l = src.brightness(pin) / 255;
    }
    level.current = ease(level.current, l, 0.45);
    mat.emissiveIntensity = level.current * 6;
    if (halo.current) {
      halo.current.scale.setScalar(2 + level.current * 14);
      const sm = halo.current.material as THREE.SpriteMaterial;
      sm.opacity = level.current * 0.9;
      sm.color.copy(rgb ? mat.emissive : new THREE.Color(color));
    }
    if (light.current) {
      light.current.intensity = level.current * 260;
      light.current.color.copy(rgb ? mat.emissive : new THREE.Color(color));
    }
  });
  return (
    <group position={at}>
      <mesh position={[0, 0.4, 0]} material={mat}>
        <boxGeometry args={[2.2, 0.8, 2.2]} />
        <Outlines thickness={0.12} color={INK} />
      </mesh>
      <sprite ref={halo} position={[0, 1.2, 0]}>
        <spriteMaterial map={glowTexture()} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <pointLight ref={light} position={[0, 4, 0]} intensity={0} distance={40} decay={2} />
    </group>
  );
}

export function Resistor({ from, to }: { from: Vec3; to: Vec3 }) {
  const mid: Vec3 = [(from[0] + to[0]) / 2, BB_TOP + 2.6, (from[2] + to[2]) / 2];
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const angle = Math.atan2(to[2] - from[2], to[0] - from[0]);
  const bands = ["#c22c1f", "#c22c1f", "#5a3b1c", "#c9a227"];
  return (
    <group position={mid} rotation-y={-angle}>
      <mesh rotation-z={Math.PI / 2} material={toon(COLORS.metal)}>
        <cylinderGeometry args={[0.22, 0.22, len, 6]} />
      </mesh>
      <mesh rotation-z={Math.PI / 2} material={toon(COLORS.resistor)}>
        <capsuleGeometry args={[1.05, 4.2, 6, 14]} />
        <Outlines thickness={0.16} color={INK} />
      </mesh>
      {bands.map((c, i) => (
        <mesh key={i} position={[-1.6 + i * 1.05, 0, 0]} rotation-z={Math.PI / 2} material={toon(c)}>
          <cylinderGeometry args={[1.12, 1.12, 0.42, 14]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * len) / 2, -1.3, 0]} material={toon(COLORS.metal)}>
          <cylinderGeometry args={[0.22, 0.22, 2.6, 6]} />
        </mesh>
      ))}
    </group>
  );
}

// ── touch pad + ghost hand ───────────────────────────────────────────────────

export function Pad({ at, pin, showValue }: { at: Vec3; pin: number; showValue: boolean }) {
  const src = useSource();
  const mat = useMemo(() => new THREE.MeshToonMaterial({ color: COLORS.copper, emissive: "#ff7a3c", emissiveIntensity: 0 }), []);
  const label = useRef<HTMLSpanElement>(null);
  useFrame(() => {
    const h = src.hand();
    mat.emissiveIntensity = h * h * 0.9;
    if (label.current) label.current.textContent = src.touch(pin).toLocaleString("en");
  });
  return (
    <group position={at}>
      <mesh position={[0, 5, 0]} material={toon("#2b2a27")}>
        <cylinderGeometry args={[0.5, 0.5, 10, 8]} />
      </mesh>
      <mesh position={[0, 10.4, 0]} material={mat}>
        <cylinderGeometry args={[7.2, 7.2, 0.9, 40]} />
        <Outlines thickness={0.22} color={INK} />
      </mesh>
      <mesh position={[0, 10.9, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[4.6, 5.1, 40]} />
        <meshBasicMaterial color="#8f4f24" />
      </mesh>
      {showValue && (
        <Html position={[0, 15, -8]} center zIndexRange={[10, 0]}>
          <div className="bench-readout">
            <span className="bench-readout__k">touch@</span>
            <span ref={label} className="bench-readout__v">0</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** A translucent ectoplasm hand that drifts down to the pad as `hand` goes 0 → 1. */
export function GhostHand({ at }: { at: Vec3 }) {
  const src = useSource();
  const g = useRef<THREE.Group>(null);
  const mat = useMemo(
    () => new THREE.MeshToonMaterial({ color: "#b7f2dc", transparent: true, opacity: 0.34, emissive: "#7fd8bb", emissiveIntensity: 0.35, depthWrite: false }),
    [],
  );
  const pos = useRef(0);
  useFrame(({ clock }) => {
    const h = src.hand();
    pos.current = ease(pos.current, h, 0.2);
    if (!g.current) return;
    g.current.visible = h > 0.01 || pos.current > 0.02;
    g.current.position.set(at[0] + 1, at[1] + 13 + (1 - pos.current) * 46 + Math.sin(clock.elapsedTime * 1.7) * 0.8, at[2] + 2);
    mat.opacity = 0.18 + pos.current * 0.22;
  });
  const fingers: [number, number, number, number][] = [
    [-5.2, 0, 7, 0.35],
    [-1.8, 0, 9.5, 0.1],
    [1.6, 0, 10, 0],
    [4.8, 0, 9, -0.1],
  ];
  return (
    <group ref={g} rotation={[0.25, 0.4, 0]}>
      <mesh material={mat} position={[0, 0, -2]}>
        <capsuleGeometry args={[5.4, 6, 8, 16]} />
        <Outlines thickness={0.35} color="#7fd8bb" transparent opacity={0.45} />
      </mesh>
      {fingers.map(([x, y, len, rot], i) => (
        <mesh key={i} material={mat} position={[x, y - 1, 5 + len / 2]} rotation={[Math.PI / 2 - 0.25, 0, rot]}>
          <capsuleGeometry args={[1.25, len, 6, 10]} />
        </mesh>
      ))}
      <mesh material={mat} position={[-8, -1, 1]} rotation={[Math.PI / 2, 0, 1.1]}>
        <capsuleGeometry args={[1.4, 6, 6, 10]} />
      </mesh>
      <mesh material={mat} position={[0, 0, -12]} rotation-x={Math.PI / 2}>
        <capsuleGeometry args={[3.2, 14, 6, 12]} />
      </mesh>
    </group>
  );
}

// ── buzzer, servo, button ────────────────────────────────────────────────────

export function Buzzer({ at, pin }: { at: Vec3; pin: number }) {
  const src = useSource();
  const body = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Mesh[]>([]);
  const ringMat = useMemo(
    () => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: "#7aa8ff", transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })),
    [],
  );
  useFrame(({ clock }) => {
    const f = src.freq(pin);
    const on = f > 0;
    if (body.current) body.current.position.x = on ? Math.sin(clock.elapsedTime * 90) * 0.12 : 0;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const t = (clock.elapsedTime * (0.6 + f / 1500) + i / 3) % 1;
      r.scale.setScalar(1 + t * 3.2);
      ringMat[i].opacity = on ? (1 - t) * 0.55 : 0;
    });
  });
  return (
    <group position={at}>
      <group ref={body}>
        <mesh position={[0, 4.5, 0]} material={toon("#161513")}>
          <cylinderGeometry args={[6, 6, 9, 32]} />
          <Outlines thickness={0.22} color={INK} />
        </mesh>
        <mesh position={[0, 9.05, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[1.1, 20]} />
          <meshBasicMaterial color="#000" />
        </mesh>
      </group>
      {ringMat.map((m, i) => (
        <mesh key={i} ref={(el) => void (rings.current[i] = el!)} position={[0, 9.4, 0]} rotation-x={-Math.PI / 2} material={m}>
          <ringGeometry args={[6.2, 6.7, 48]} />
        </mesh>
      ))}
    </group>
  );
}

export function Servo({ at, pin }: { at: Vec3; pin: number }) {
  const src = useSource();
  const horn = useRef<THREE.Group>(null);
  const ang = useRef(90);
  useFrame(() => {
    // An SG90 slews about 0.1 s per 60°.
    const target = src.angle(pin);
    const step = 600 / 60;
    ang.current += Math.max(-step, Math.min(step, target - ang.current));
    if (horn.current) horn.current.rotation.y = THREE.MathUtils.degToRad(ang.current - 90);
  });
  return (
    <group position={at}>
      <RoundedBox args={[22.8, 22.5, 12.2]} radius={0.8} smoothness={2} position={[0, 11.25, 0]} material={toon(COLORS.servo)}>
        <Outlines thickness={0.3} color={INK} />
      </RoundedBox>
      <mesh position={[0, 16, 0]} material={toon(COLORS.servo)}>
        <boxGeometry args={[32.2, 2.5, 12.2]} />
        <Outlines thickness={0.25} color={INK} />
      </mesh>
      <mesh position={[5.4, 24.2, 0]} material={toon(COLORS.servo)}>
        <cylinderGeometry args={[5.9, 5.9, 3.6, 28]} />
        <Outlines thickness={0.22} color={INK} />
      </mesh>
      <group ref={horn} position={[5.4, 26.6, 0]}>
        <mesh material={toon("#efe9dc")}>
          <cylinderGeometry args={[3.4, 3.4, 1.6, 24]} />
          <Outlines thickness={0.2} color={INK} />
        </mesh>
        <mesh position={[9, 0, 0]} material={toon("#efe9dc")}>
          <boxGeometry args={[18, 1.5, 4.4]} />
          <Outlines thickness={0.2} color={INK} />
        </mesh>
      </group>
    </group>
  );
}

export function TableButton({ at, pin }: { at: Vec3; pin: number }) {
  const src = useSource();
  const cap = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (cap.current) cap.current.position.y = src.held(pin) ? 3.6 : 4.4;
  });
  const press = (h: boolean) => src.setHeld(pin, h);
  return (
    <group position={at}>
      <mesh position={[0, 1.75, 0]} material={toon("#1b1a18")}>
        <boxGeometry args={[6, 3.5, 6]} />
        <Outlines thickness={0.2} color={INK} />
      </mesh>
      <mesh
        ref={cap}
        position={[0, 4.4, 0]}
        material={toon("#c63f2c")}
        onPointerDown={(e) => {
          e.stopPropagation();
          press(true);
        }}
        onPointerUp={() => press(false)}
        onPointerLeave={() => press(false)}
      >
        <cylinderGeometry args={[1.75, 1.75, 1.8, 20]} />
        <Outlines thickness={0.18} color={INK} />
      </mesh>
    </group>
  );
}

// ── wires, USB cable, candles, table ─────────────────────────────────────────

/** A jumper wire. When its signal is live it brightens, and sparks run along it: outputs flow
 *  from the chip to the part; inputs (pad, button) flow back to the chip. */
export function JumperWire({ wire, activity, inbound }: { wire: Wire; activity: () => number; inbound?: boolean }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(wire.points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.4), [wire]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 80, 0.62, 8, false), [curve]);
  const glowGeo = useMemo(() => new THREE.TubeGeometry(curve, 80, 1.05, 8, false), [curve]);
  const glowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: wire.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    [wire.color],
  );
  const sparks = useRef<THREE.Sprite[]>([]);
  const phase = useRef(Math.random());
  const level = useRef(0);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    level.current = ease(level.current, activity(), 0.2);
    const a = level.current;
    glowMat.opacity = a * 0.35;
    phase.current = (phase.current + dt * (0.25 + a * 0.6)) % 1;
    sparks.current.forEach((s, i) => {
      if (!s) return;
      let t = (phase.current + i / sparks.current.length) % 1;
      if (inbound) t = 1 - t;
      curve.getPointAt(t, tmp);
      s.position.copy(tmp);
      s.scale.setScalar(2.4 + a * 2);
      (s.material as THREE.SpriteMaterial).opacity = a > 0.03 ? Math.min(1, a * 1.4) * Math.sin(Math.PI * t) : 0;
    });
  });
  return (
    <group>
      <mesh geometry={geo} material={toon(wire.color)}>
        <Outlines thickness={0.18} color={INK} />
      </mesh>
      <mesh geometry={glowGeo} material={glowMat} />
      {[0, 1, 2].map((i) => (
        <sprite key={i} ref={(el) => void (sparks.current[i] = el!)}>
          <spriteMaterial map={glowTexture()} color={wire.color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

export function UsbCable({ from, live }: { from: Vec3; live: boolean }) {
  const curve = useMemo(() => {
    const [x, y, z] = from;
    return new THREE.CatmullRomCurve3(
      [new THREE.Vector3(x, y, z), new THREE.Vector3(x - 12, y, z), new THREE.Vector3(x - 30, 2, z + 6), new THREE.Vector3(x - 70, 1.5, z + 30), new THREE.Vector3(x - 140, 1.5, z + 50)],
      false,
      "catmullrom",
      0.5,
    );
  }, [from]);
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 100, 1.7, 10, false), [curve]);
  const pulses = useRef<THREE.Sprite[]>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    pulses.current.forEach((s, i) => {
      if (!s) return;
      const t = (clock.elapsedTime * 0.35 + i / 4) % 1;
      curve.getPointAt(1 - t, tmp);
      s.position.copy(tmp);
      (s.material as THREE.SpriteMaterial).opacity = live ? Math.sin(Math.PI * t) : 0;
    });
  });
  return (
    <group>
      <mesh geometry={geo} material={toon("#24231f")}>
        <Outlines thickness={0.2} color={INK} />
      </mesh>
      <mesh position={[from[0] - 8, from[1], from[2]]} rotation-z={Math.PI / 2} material={toon("#2e2d29")}>
        <boxGeometry args={[6, 10, 8]} />
        <Outlines thickness={0.2} color={INK} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <sprite key={i} ref={(el) => void (pulses.current[i] = el!)} scale={6}>
          <spriteMaterial map={glowTexture()} color="#ff5a26" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

export function Candle({ at, height = 34, seed = 1 }: { at: Vec3; height?: number; seed?: number }) {
  const flame = useRef<THREE.Sprite>(null);
  const core = useRef<THREE.Sprite>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 10;
    const f = 0.82 + Math.sin(t * 11.3) * 0.05 + Math.sin(t * 23.7) * 0.04 + Math.sin(t * 3.1) * 0.07;
    if (flame.current) {
      flame.current.scale.set(7 * f, 13 * f, 1);
      flame.current.position.x = Math.sin(t * 2.3) * 0.4;
    }
    if (core.current) core.current.scale.set(2.6 * f, 5.4 * f, 1);
    if (light.current) light.current.intensity = 5200 * f;
  });
  return (
    <group position={at}>
      <mesh position={[0, height / 2, 0]} material={toon(COLORS.wax)}>
        <cylinderGeometry args={[6.5, 7, height, 28]} />
        <Outlines thickness={0.35} color={INK} />
      </mesh>
      <mesh position={[2.5, height - 2, 5.5]} material={toon(COLORS.wax)}>
        <capsuleGeometry args={[1.1, 5, 4, 8]} />
      </mesh>
      <mesh position={[0, height + 1.5, 0]} material={toon("#1a1816")}>
        <cylinderGeometry args={[0.35, 0.35, 3, 6]} />
      </mesh>
      <sprite ref={flame} position={[0, height + 7, 0]}>
        <spriteMaterial map={glowTexture()} color="#ff9a3c" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={core} position={[0, height + 5.4, 0]}>
        <spriteMaterial map={glowTexture()} color="#fff1c2" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <pointLight ref={light} position={[0, height + 9, 0]} color="#ff9147" intensity={4000} distance={420} decay={2} />
    </group>
  );
}
