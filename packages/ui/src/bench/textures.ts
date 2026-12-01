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

/** The table: dark cloth, and a chalk circle whose runes are the Forth vocabulary. */
export function chalkCircle(): THREE.CanvasTexture {
  if (circle) return circle;
  const size = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const cx = size / 2;
  // Cloth with a soft pool of light in the middle.
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, size * 0.55);
  g.addColorStop(0, "#1c1a16");
  g.addColorStop(0.55, "#121110");
  g.addColorStop(1, "#090807");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Weave.
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = i % 8 ? "#000" : "#fff";
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }
  ctx.globalAlpha = 1;

  const chalk = (alpha: number) => `rgba(224, 216, 200, ${alpha})`;
  const ring = (r: number, w: number, a: number, dash?: number[]) => {
    ctx.beginPath();
    ctx.setLineDash(dash ?? []);
    ctx.lineWidth = w;
    ctx.strokeStyle = chalk(a);
    // A hand-drawn wobble.
    for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.01) {
      const rr = r + Math.sin(t * 7) * 1.5 + Math.sin(t * 23) * 0.8;
      const x = cx + Math.cos(t) * rr;
      const y = cx + Math.sin(t) * rr;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  ring(880, 5, 0.28);
  ring(840, 2, 0.2);
  ring(640, 3, 0.18, [18, 14]);
  // Runes: the vocabulary, around the band.
  const words = ": DUP DROP SWAP OVER ROT ; BEGIN AGAIN DO LOOP IF THEN MS HAUNT BANISH PWM! TOUCH@ TONE SERVO! ON OFF : POSSESS ;".split(" ");
  ctx.font = `600 34px "JetBrains Mono", monospace`;
  ctx.fillStyle = chalk(0.3);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const n = words.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 860, cx + Math.sin(a) * 860);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(words[i], 0, 0);
    ctx.restore();
  }
  // A five-point star, drawn faintly.
  ctx.beginPath();
  ctx.lineWidth = 2;
  ctx.strokeStyle = chalk(0.1);
  for (let i = 0; i <= 5; i++) {
    const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
    const x = cx + Math.cos(a) * 640;
    const y = cx + Math.sin(a) * 640;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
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
