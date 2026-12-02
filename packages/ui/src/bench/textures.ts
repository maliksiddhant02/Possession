// Canvas-drawn textures: silkscreen for each board, and the spirit board the bench sits on. Drawn once per board and cached.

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
  ctx.font = `600 ${Math.round(1.25 * PX)}px "Martian Mono Variable", monospace`;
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
  ctx.font = `700 ${Math.round(2.1 * PX)}px "Mona Sans Variable", sans-serif`;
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

let board: THREE.CanvasTexture | undefined;

/** Table size in mm; the spirit board texture covers it edge to edge. */
export const TABLE_MM = 600;

// Where things are printed on the spirit board, in mm from the table centre (+z toward the viewer).
const ARC_CZ = 78;
const ARCS = [
  { letters: "ABCDEFGHIJKLM", radius: 178, spread: 1.95 },
  { letters: "NOPQRSTUVWXYZ", radius: 148, spread: 1.75 },
];
const DIGITS = "1234567890";
export const YES_AT: [number, number] = [-78, -142];
export const NO_AT: [number, number] = [78, -142];
export const GOODBYE_AT: [number, number] = [0, 92];

function arcPos(radius: number, spread: number, i: number, n: number) {
  const a = -spread / 2 + (spread * i) / (n - 1);
  return { x: radius * Math.sin(a), z: ARC_CZ - radius * Math.cos(a), a };
}

/** Where the planchette goes for a character: its letter or digit, or rest below GOOD BYE. */
export function glyphAt(ch: string): [number, number] {
  const c = ch.toUpperCase();
  for (const { letters, radius, spread } of ARCS) {
    const i = letters.indexOf(c);
    if (i >= 0) {
      const p = arcPos(radius, spread, i, letters.length);
      return [p.x, p.z];
    }
  }
  const d = DIGITS.indexOf(c);
  if (d >= 0) return [-99 + d * 22, 58];
  return [GOODBYE_AT[0], GOODBYE_AT[1] - 4];
}

/**
 * The table is a spirit board fabricated as a circuit board: purple soldermask, copper traces
 * under the mask, the alphabet arcs and YES / NO printed in silkscreen, gold pads and fiducials.
 * The breadboard sits in the middle of it. Redrawn once the board's serif has loaded.
 */
export function spiritBoard(): THREE.CanvasTexture {
  if (board) return board;
  const size = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  drawSpiritBoard(c.getContext("2d")!, size);
  board = new THREE.CanvasTexture(c);
  board.colorSpace = THREE.SRGBColorSpace;
  board.anisotropy = 8;
  const tex = board;
  document.fonts?.load(`400 40px "IM Fell English"`).then(() => {
    drawSpiritBoard(c.getContext("2d")!, size);
    tex.needsUpdate = true;
  });
  return board;
}

function drawSpiritBoard(ctx: CanvasRenderingContext2D, size: number) {
  const k = size / TABLE_MM; // px per mm
  const X = (mm: number) => size / 2 + mm * k; // board-centred mm to px
  // A velvet-black spirit board printed in pale bone, on an even darker table.
  const INK = "#f4e3e3";
  const BONE = "#1e0a13";
  const edge = 240;

  ctx.fillStyle = "#0b0206";
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(X(-edge), X(-edge), 2 * edge * k, 2 * edge * k, 14 * k);
  ctx.clip();
  const pool = ctx.createRadialGradient(X(0), X(-40), 0, X(0), X(0), 320 * k);
  pool.addColorStop(0, "#2c111d");
  pool.addColorStop(0.6, BONE);
  pool.addColorStop(1, "#160710");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, size, size);

  // Faint traces printed into the board, the one hint that it's a circuit: Manhattan runs with 45
  // degree corners, seeded so every load matches.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.strokeStyle = "rgba(244, 227, 227, 0.07)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 46; i++) {
    const vertical = rnd() > 0.5;
    let x = -280 + rnd() * 560;
    let z = -280 + rnd() * 560;
    ctx.lineWidth = (rnd() > 0.7 ? 2.2 : 1.1) * k;
    ctx.beginPath();
    ctx.moveTo(X(x), X(z));
    for (let seg = 0; seg < 3; seg++) {
      const run = 30 + rnd() * 110;
      const dir = rnd() > 0.5 ? 1 : -1;
      if ((seg % 2 === 0) === vertical) z += run * dir;
      else x += run * dir;
      const bend = 6 * (rnd() > 0.5 ? 1 : -1);
      ctx.lineTo(X(x), X(z));
      x += bend;
      z += bend;
      ctx.lineTo(X(x), X(z));
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(x), X(z), 1.6 * k, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(199, 44, 65, 0.35)";
    ctx.fill();
  }
  ctx.restore();

  // Board edge and mounting holes.
  ctx.strokeStyle = "rgba(244, 227, 227, 0.22)";
  ctx.lineWidth = 0.8 * k;
  ctx.beginPath();
  ctx.roundRect(X(-edge + 10), X(-edge + 10), 2 * (edge - 10) * k, 2 * (edge - 10) * k, 9 * k);
  ctx.stroke();
  for (const [hx, hz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(X(hx * (edge - 16)), X(hz * (edge - 16)), 4 * k, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  // The alphabet, in two arcs over the far side of the breadboard.
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 ${Math.round(22 * k)}px "IM Fell English", Georgia, serif`;
  for (const { letters, radius, spread } of ARCS) {
    [...letters].forEach((ch, i) => {
      const p = arcPos(radius, spread, i, letters.length);
      ctx.save();
      ctx.translate(X(p.x), X(p.z));
      ctx.rotate(p.a);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
  }

  // Numbers in a straight row in front, GOOD BYE below.
  ctx.font = `400 ${Math.round(15 * k)}px "IM Fell English", Georgia, serif`;
  [...DIGITS].forEach((n) => {
    const [x, z] = glyphAt(n);
    ctx.fillText(n, X(x), X(z));
  });
  ctx.font = `400 ${Math.round(17 * k)}px "IM Fell English", Georgia, serif`;
  ctx.fillText("G O O D   B Y E", X(GOODBYE_AT[0]), X(GOODBYE_AT[1]));

  // YES and NO are printed plaques in the far corners.
  const pad = (label: string, [cx, cz]: [number, number]) => {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(X(cx - 22), X(cz - 11), 44 * k, 22 * k, 3 * k);
    ctx.fill();
    ctx.fillStyle = BONE;
    ctx.font = `400 ${Math.round(17 * k)}px "IM Fell English", Georgia, serif`;
    ctx.fillText(label, X(cx), X(cz + 0.5));
    ctx.fillStyle = INK;
  };
  pad("YES", YES_AT);
  pad("NO", NO_AT);

  // Fabrication notes, as on any board.
  ctx.fillStyle = "rgba(244, 227, 227, 0.45)";
  ctx.font = `600 ${Math.round(4.2 * k)}px "Martian Mono Variable", monospace`;
  ctx.textAlign = "left";
  ctx.fillText("POSSESSION  REV C  ·  SPIRIT BOARD", X(-edge + 26), X(edge - 14));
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
