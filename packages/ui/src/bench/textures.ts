// Canvas-drawn textures: silkscreen for each board, and the chalk summoning circle on the table,
// whose runes are Forth words. Drawn once per board and cached.

import * as THREE from "three";
import type { BoardSpec } from "@possession/core";

const PX = 14; // pixels per mm

function canvas(wMm: number, hMm: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(wMm * PX);
  c.height = Math.round(hMm * PX);
  const ctx = c.getContext("2d")!;
  return { c, ctx };
}

const silkCache = new Map<string, THREE.CanvasTexture>();

/** Silkscreen for a board, drawn in board space: x along the long side (USB at the left). */
export function silkTexture(spec: BoardSpec, pins: { label: string; x: number; z: number }[], length: number, width: number): THREE.CanvasTexture {
  const key = spec.id;
  const hit = silkCache.get(key);
  if (hit) return hit;
  const { c, ctx } = canvas(length, width);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = spec.dims.silk;
  ctx.strokeStyle = spec.dims.silk;
  ctx.textBaseline = "middle";
  const toPx = (x: number, z: number) => [(x + length / 2) * PX, (z + width / 2) * PX] as const;

  // Pin labels, rotated to read along the header.
  ctx.font = `600 ${Math.round(1.25 * PX)}px "JetBrains Mono", monospace`;
  for (const p of pins) {
    const [px, py] = toPx(p.x, p.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = p.z < 0 ? "right" : "left";
    const off = (p.z < 0 ? -1 : 1) * 1.6 * PX;
    ctx.fillText(p.label, -off, 0);
    ctx.restore();
    ctx.beginPath();
    ctx.lineWidth = 0.18 * PX;
    ctx.arc(px, py, 0.95 * PX, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Board name along the middle.
  ctx.font = `700 ${Math.round(2.1 * PX)}px "Bricolage Grotesque Variable", sans-serif`;
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.9;
  const [nx, ny] = toPx(spec.dims.mount === "beside" ? 6 : 2, spec.dims.mount === "beside" ? 8 : 0);
  ctx.fillText(spec.name.toUpperCase(), nx, ny);
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  silkCache.set(key, tex);
  return tex;
}

let circle: THREE.CanvasTexture | undefined;

/** The table: a dark surface with a soft pool of light under the board. */
export function chalkCircle(): THREE.CanvasTexture {
  if (circle) return circle;
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.55);
  g.addColorStop(0, "#2a2a2a");
  g.addColorStop(0.5, "#1a1a1a");
  g.addColorStop(1, "#121212");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // A faint 10 mm grid, like a cutting mat.
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += size / 60) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  circle = new THREE.CanvasTexture(c);
  circle.colorSpace = THREE.SRGBColorSpace;
  circle.anisotropy = 8;
  return circle;
}

let glow: THREE.CanvasTexture | undefined;

/** A soft round glow sprite (LED halos, flames, sparks). */
export function glowTexture(): THREE.CanvasTexture {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glow = new THREE.CanvasTexture(c);
  return glow;
}
