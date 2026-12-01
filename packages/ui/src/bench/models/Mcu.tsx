// The four boards, built from boxes and cylinders with ink outlines. Each has its real landmarks
// (module can, USB ports, buttons, the onboard LED) so the bench reads as that board at a glance.

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Outlines, RoundedBox } from "@react-three/drei";
import type { BoardSpec } from "@possession/core";
import type { Layout } from "../layout.ts";
import { COLORS, INK, toon } from "../materials.ts";
import { silkTexture } from "../textures.ts";

function Box({ size, at, color, outline = true, rounded = 0 }: { size: [number, number, number]; at: [number, number, number]; color: string; outline?: boolean; rounded?: number }) {
  if (rounded) {
    return (
      <RoundedBox args={size} radius={rounded} smoothness={2} position={at} material={toon(color)}>
        {outline ? <Outlines thickness={0.25} color={INK} /> : null}
      </RoundedBox>
    );
  }
  return (
    <mesh position={at} material={toon(color)}>
      <boxGeometry args={size} />
      {outline ? <Outlines thickness={0.25} color={INK} /> : null}
    </mesh>
  );
}

/** Gold pin tips poking through the PCB at every header position. */
function PinTips({ L }: { L: Layout }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    L.pins.forEach((p, i) => {
      m.makeTranslation(p.x, p.y + (L.mcu.mount === "beside" ? -0.2 : 0.15), p.z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [L]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, L.pins.length]} material={toon(L.mcu.mount === "beside" ? COLORS.plastic : COLORS.gold)}>
      {L.mcu.mount === "beside" ? <boxGeometry args={[1.0, 0.3, 1.0]} /> : <cylinderGeometry args={[0.75, 0.75, 0.5, 10]} />}
    </instancedMesh>
  );
}

export function Mcu({ spec, L, onBoot }: { spec: BoardSpec; L: Layout; onBoot?: (held: boolean) => void }) {
  const { cx, cz, y, length, width, mount } = L.mcu;
  const top = y + 0.8;
  const left = cx - length / 2;
  const silk = useMemo(
    () => silkTexture(spec, L.pins.map((p) => ({ label: p.label, x: p.x - cx, z: p.z - cz })), length, width),
    [spec, L, cx, cz, length, width],
  );

  return (
    <group>
      {/* PCB */}
      <RoundedBox args={[length, 1.6, width]} radius={0.7} smoothness={2} position={[cx, y, cz]} material={toon(spec.dims.pcb)}>
        <Outlines thickness={0.35} color={INK} />
      </RoundedBox>
      <mesh position={[cx, top + 0.02, cz]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[length, width]} />
        <meshBasicMaterial map={silk} transparent toneMapped={false} />
      </mesh>
      <PinTips L={L} />

      {/* Header strips under the board (straddle) or female headers on top (Uno) */}
      {mount === "breadboard"
        ? [-1, 1].map((s) => {
            const zs = L.pins.filter((p) => Math.sign(p.z) === s);
            if (!zs.length) return null;
            const xs = zs.map((p) => p.x);
            const x0 = Math.min(...xs);
            const x1 = Math.max(...xs);
            return <Box key={s} size={[x1 - x0 + 2.54, 2.5, 2.54]} at={[(x0 + x1) / 2, y - 2.05, zs[0].z]} color={COLORS.plastic} outline={false} />;
          })
        : (["DIGITAL", "POWER/ANALOG"] as const).map((h) => {
            const ps = L.pins.filter((p) => p.header === h);
            const x0 = Math.min(...ps.map((p) => p.x));
            const x1 = Math.max(...ps.map((p) => p.x));
            return <Box key={h} size={[x1 - x0 + 2.6, 8.5, 2.6]} at={[(x0 + x1) / 2, top + 4.25, ps[0].z]} color={COLORS.plastic} />;
          })}

      {spec.id === "esp32-s3" && <S3Details left={left} top={top} cx={cx} length={length} onBoot={onBoot} />}
      {spec.id === "esp32" && <ClassicDetails left={left} top={top} cx={cx} length={length} onBoot={onBoot} />}
      {spec.id === "pico" && <PicoDetails left={left} top={top} cx={cx} />}
      {spec.id === "uno" && <UnoDetails left={left} top={top} cx={cx} cz={cz} width={width} />}
    </group>
  );
}

function Button({ at, onBoot, label }: { at: [number, number, number]; onBoot?: (held: boolean) => void; label: string }) {
  const cap = useRef<THREE.Mesh>(null);
  const press = (held: boolean) => {
    onBoot?.(held);
    if (cap.current) cap.current.position.y = held ? 0.35 : 0.9;
  };
  return (
    <group position={at}>
      <Box size={[3.4, 1.4, 3.4]} at={[0, 0.2, 0]} color={COLORS.metal} />
      <mesh
        ref={cap}
        position={[0, 0.9, 0]}
        material={toon("#2a2723")}
        onPointerDown={(e) => {
          e.stopPropagation();
          press(true);
        }}
        onPointerUp={() => press(false)}
        onPointerLeave={() => press(false)}
      >
        <cylinderGeometry args={[1.05, 1.05, 0.9, 16]} />
        <Outlines thickness={0.2} color={INK} />
      </mesh>
      <mesh visible={false} userData={{ label }} />
    </group>
  );
}

function UsbC({ at }: { at: [number, number, number] }) {
  return (
    <RoundedBox args={[7.4, 3.2, 8.9]} radius={1.2} smoothness={3} position={at} material={toon(COLORS.metal)}>
      <Outlines thickness={0.25} color={INK} />
    </RoundedBox>
  );
}

function S3Details({ left, top, cx, length, onBoot }: { left: number; top: number; cx: number; length: number; onBoot?: (held: boolean) => void }) {
  const can = cx + length / 2 - 3 - 9.6;
  return (
    <group>
      {/* ESP32-S3-WROOM-1: metal can + antenna */}
      <Box size={[18, 0.9, 18]} at={[can, top + 0.45, 0]} color="#1f2a26" />
      <Box size={[13.5, 2.4, 15.6]} at={[can - 2, top + 2.1, 0]} color={COLORS.metal} rounded={0.4} />
      <Box size={[5.8, 0.25, 15.6]} at={[can + 7.4, top + 1, 0]} color="#2b4a3a" outline={false} />
      {/* Two USB-C ports */}
      <UsbC at={[left + 2.6, top + 1.6, -5.5]} />
      <UsbC at={[left + 2.6, top + 1.6, 5.5]} />
      {/* USB-UART bridge and LDO */}
      <Box size={[4, 0.9, 4]} at={[left + 14, top + 0.45, 4]} color={COLORS.chip} />
      <Box size={[3, 1.1, 3.5]} at={[left + 14, top + 0.55, -5]} color={COLORS.chip} />
      <Button at={[left + 5.5, top, -8.5]} onBoot={onBoot} label="BOOT" />
      <Button at={[left + 5.5, top, 8.5]} label="RST" />
    </group>
  );
}

function ClassicDetails({ left, top, cx, length, onBoot }: { left: number; top: number; cx: number; length: number; onBoot?: (held: boolean) => void }) {
  const can = cx + length / 2 - 2 - 9;
  return (
    <group>
      <Box size={[18, 0.9, 18]} at={[can, top + 0.45, 0]} color="#1f2a26" />
      <Box size={[12.5, 2.3, 15.8]} at={[can - 2.5, top + 2.05, 0]} color={COLORS.metal} rounded={0.4} />
      <Box size={[5.5, 0.25, 15.8]} at={[can + 6.6, top + 1, 0]} color="#2b4a3a" outline={false} />
      <RoundedBox args={[5.8, 2.8, 7.8]} radius={0.8} smoothness={2} position={[left + 2.4, top + 1.4, 0]} material={toon(COLORS.metal)}>
        <Outlines thickness={0.25} color={INK} />
      </RoundedBox>
      <Box size={[6.5, 1.6, 3.6]} at={[left + 13, top + 0.8, -4]} color={COLORS.chip} />
      <Box size={[4.2, 0.9, 4.2]} at={[left + 13, top + 0.45, 4.5]} color={COLORS.chip} />
      <Button at={[left + 5, top, 9.2]} onBoot={onBoot} label="BOOT" />
      <Button at={[left + 5, top, -9.2]} label="EN" />
    </group>
  );
}

function PicoDetails({ left, top, cx }: { left: number; top: number; cx: number }) {
  return (
    <group>
      <RoundedBox args={[5.6, 2.6, 7.6]} radius={0.8} smoothness={2} position={[left + 2.2, top + 1.3, 0]} material={toon(COLORS.metal)}>
        <Outlines thickness={0.25} color={INK} />
      </RoundedBox>
      <Box size={[7, 0.9, 7]} at={[cx + 2, top + 0.45, 0]} color={COLORS.chip} />
      <Box size={[5, 1.2, 4.5]} at={[cx - 8, top + 0.6, 3]} color={COLORS.chip} />
      <Box size={[3.2, 0.6, 2.2]} at={[left + 12, top + 0.3, 4.5]} color="#e9e4d8" />
      <Box size={[4, 1.6, 3]} at={[left + 11, top + 0.8, -4]} color="#e9e4d8" rounded={0.3} />
    </group>
  );
}

function UnoDetails({ left, top, cx, cz, width }: { left: number; top: number; cx: number; cz: number; width: number }) {
  return (
    <group>
      {/* USB-B and barrel jack hanging off the left edge */}
      <Box size={[16, 11, 12]} at={[left + 4, top + 5.5, cz - 10]} color={COLORS.metal} rounded={0.6} />
      <Box size={[14, 11, 9]} at={[left + 3.5, top + 5.5, cz + 15]} color="#151515" rounded={0.8} />
      {/* ATmega328P in its DIP-28 socket */}
      <Box size={[35.5, 3.2, 7.6]} at={[cx + 12, top + 1.6, cz + 8]} color={COLORS.chip} rounded={0.4} />
      <Box size={[36.5, 1, 10]} at={[cx + 12, top + 0.5, cz + 8]} color="#2a2826" outline={false} />
      {/* crystal, regulator, reset */}
      <Box size={[11, 3.2, 4.3]} at={[cx - 8, top + 1.6, cz - 4]} color={COLORS.metal} rounded={1.6} />
      <Box size={[6.5, 2, 6.5]} at={[left + 22, top + 1, cz + 16]} color={COLORS.chip} />
      <Box size={[6, 3.5, 6]} at={[left + 11, top + 1.75, cz - width / 2 + 8]} color={COLORS.metal} />
      <Box size={[3.2, 3, 3.2]} at={[left + 11, top + 3.6, cz - width / 2 + 8]} color="#c1392b" />
    </group>
  );
}
