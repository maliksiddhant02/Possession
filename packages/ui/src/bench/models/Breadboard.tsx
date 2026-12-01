import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Outlines } from "@react-three/drei";
import { BB, BB_TOP, PITCH } from "../layout.ts";
import { COLORS, INK, toon } from "../materials.ts";

/** A full-size 830-point breadboard: 63 columns of 2×5 terminals and four power rails. */
export function Breadboard() {
  const holes = useRef<THREE.InstancedMesh>(null);
  const positions = useMemo(() => {
    const out: [number, number][] = [];
    const x0 = -((BB.cols - 1) / 2) * PITCH;
    for (let c = 0; c < BB.cols; c++) {
      for (let k = 0; k < 5; k++) {
        out.push([x0 + c * PITCH, -(3.81 + k * PITCH)]);
        out.push([x0 + c * PITCH, 3.81 + k * PITCH]);
      }
    }
    // Rails: groups of five with a gap, like the real thing.
    for (let c = 0; c < 60; c++) {
      if (c % 6 === 5) continue;
      const x = x0 + 2 * PITCH + c * PITCH;
      for (const z of [-20.32, -22.86, 20.32, 22.86]) out.push([x, z]);
    }
    return out;
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    positions.forEach(([x, z], i) => {
      m.makeTranslation(x, BB_TOP - 0.15, z);
      holes.current!.setMatrixAt(i, m);
    });
    holes.current!.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <group>
      <mesh position={[0, BB.height / 2, 0]} material={toon(COLORS.breadboard)}>
        <boxGeometry args={[BB.length, BB.height, BB.width]} />
        <Outlines thickness={0.4} color={INK} />
      </mesh>
      {/* Centre channel */}
      <mesh position={[0, BB_TOP - 0.6, 0]} material={toon(COLORS.breadboardShade)}>
        <boxGeometry args={[BB.length - 2, 1.4, 2.4]} />
      </mesh>
      {/* Rail stripes */}
      {[-24.6, 18.6].map((z, i) => (
        <group key={i}>
          <mesh position={[2, BB_TOP + 0.01, z]} rotation-x={-Math.PI / 2} material={toon(COLORS.railRed)}>
            <planeGeometry args={[150, 0.45]} />
          </mesh>
          <mesh position={[2, BB_TOP + 0.01, z + 6]} rotation-x={-Math.PI / 2} material={toon(COLORS.railBlue)}>
            <planeGeometry args={[150, 0.45]} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={holes} args={[undefined, undefined, positions.length]} material={toon(COLORS.hole)}>
        <boxGeometry args={[1.05, 0.35, 1.05]} />
      </instancedMesh>
    </group>
  );
}
