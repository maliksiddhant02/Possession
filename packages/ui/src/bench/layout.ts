// Where everything sits on the bench, in millimetres. Y is up; the breadboard's top is at BB_TOP;
// each board's USB end points to −X so the cable leaves the table on the left.

import { partPins, type BoardSpec, type Cap, type PartId } from "@possession/core";
import { WIRE } from "./materials.ts";

export type Vec3 = [number, number, number];

export const PITCH = 2.54;
export const BB = { length: 166, width: 56, height: 8.5, cols: 63 };
export const BB_TOP = BB.height;

export interface PinPos {
  label: string;
  n: number | null;
  caps: Cap[];
  note?: string;
  x: number;
  y: number;
  z: number;
  header: string;
  /** Where a jumper meets this pin (a breadboard hole beside it, or the top of a female header). */
  wire: Vec3;
}

export interface Wire {
  part: PartId | "gnd";
  pin?: number;
  points: Vec3[];
  color: string;
}

export interface Layout {
  /** For each external part: where its jumper starts (at the chip) and ends (at the part, before any move). */
  partWire: Partial<Record<PartId, { from: Vec3; to: Vec3; color: string }>>;
  mcu: { cx: number; cz: number; y: number; length: number; width: number; mount: "breadboard" | "beside"; usb: Vec3 };
  pins: PinPos[];
  byGpio: Map<number, PinPos>;
  parts: Partial<Record<PartId, Vec3>>;
  wires: Wire[];
  onboard: { led?: Vec3; button?: Vec3 };
  bounds: { minX: number; maxX: number };
}

/** Which end the USB port is on, as the maker's pinout draws it. */
const USB_AT: Record<BoardSpec["id"], "top" | "bottom"> = { "esp32-s3": "bottom", esp32: "bottom", pico: "top", uno: "bottom" };

export function layout(spec: BoardSpec): Layout {
  const pins: PinPos[] = [];
  const length = spec.dims.h;
  const width = spec.dims.w;
  const mount = spec.dims.mount;
  let cx: number;
  let cz = 0;
  let y: number;

  if (mount === "breadboard") {
    cx = -BB.length / 2 + 5 + length / 2;
    y = BB_TOP + 2.5 + 0.8;
    for (const h of spec.headers) {
      const n = h.pins.length;
      const z = (h.side === "left" ? -1 : 1) * (spec.dims.rowSpacing / 2);
      const span = (n - 1) * PITCH;
      const center = cx + Math.max(0, (length - span) / 2 - 3.2) * (USB_AT[spec.id] === "bottom" ? 1 : -1);
      h.pins.forEach((p, i) => {
        const x = USB_AT[spec.id] === "bottom" ? center + span / 2 - i * PITCH : center - span / 2 + i * PITCH;
        const out = Math.sign(z) * PITCH;
        pins.push({ label: p.label, n: p.n, caps: p.caps, note: p.note, x, y: y + 0.8, z, header: h.id, wire: [x, BB_TOP, z + out] });
      });
    }
  } else {
    // Uno: on standoffs to the left of the breadboard; female headers along both long edges.
    cx = -BB.length / 2 - 18 - length / 2;
    y = 3.8;
    const left = cx - length / 2;
    const top = y + 0.8 + 8.5;
    for (const h of spec.headers) {
      const z = h.side === "top" ? cz - width / 2 + 2.6 : cz + width / 2 - 2.6;
      const groupBreak = h.side === "top" ? 10 : 8;
      const start = left + (h.side === "top" ? 24.5 : 30.5);
      h.pins.forEach((p, i) => {
        // The Uno's famous off-grid gap: 0.16" between pins 8 and 7, one empty pitch between VIN and A0.
        const x = start + i * PITCH + (i >= groupBreak ? (h.side === "top" ? 1.52 : PITCH) : 0);
        pins.push({ label: p.label, n: p.n, caps: p.caps, note: p.note, x, y: top, z, header: h.id, wire: [x, top, z] });
      });
    }
  }

  const byGpio = new Map<number, PinPos>();
  for (const p of pins) if (p.n !== null && !byGpio.has(p.n)) byGpio.set(p.n, p);

  // Parts on the breadboard's right half (the servo sits on the table past the end).
  const parts: Partial<Record<PartId, Vec3>> = {};
  const ids = new Set(Object.keys(partPins(spec)) as PartId[]);
  const onboardIds = new Set(spec.parts.filter((p) => p.onboard).map((p) => p.id));
  const PART_POS: Record<Exclude<PartId, "onboard">, { at: Vec3; wire: Vec3 }> = {
    led: { at: [14, BB_TOP, -6.35], wire: [11.43, BB_TOP, -8.89] },
    button: { at: [26, BB_TOP, 0], wire: [24.13, BB_TOP, -6.35] },
    pad: { at: [44, BB_TOP, -8.5], wire: [41.9, BB_TOP, -13.97] },
    buzzer: { at: [44, BB_TOP, 8.89], wire: [40.64, BB_TOP, 11.43] },
    servo: { at: [104, 0, -4], wire: [91.5, 9.5, -4] },
  };

  const wires: Wire[] = [];
  const partWire: Layout["partWire"] = {};
  const pinFor = (id: PartId) => spec.parts.find((p) => p.id === id)!.pin;
  for (const id of ids) {
    if (id === "onboard") continue;
    if (onboardIds.has(id)) continue; // BOOT button lives on the board itself
    const placed = PART_POS[id as Exclude<PartId, "onboard">];
    parts[id] = placed.at;
    const pin = byGpio.get(pinFor(id));
    if (!pin) continue;
    wires.push({ part: id, pin: pinFor(id), points: arc(pin.wire, placed.wire), color: WIRE[id] });
    partWire[id] = { from: pin.wire, to: placed.wire, color: WIRE[id] };
  }
  // One ground wire to the blue rail, because real benches have one.
  const gnd = pins.find((p) => p.label === "GND");
  if (gnd) {
    const rail: Vec3 = [gnd.x + (mount === "beside" ? 70 : 2), BB_TOP, BB.width / 2 - 5];
    wires.push({ part: "gnd", points: arc(gnd.wire, rail, 0.6), color: WIRE.gnd });
  }

  const usbX = cx - length / 2;
  const usb: Vec3 = mount === "beside" ? [usbX + 6, y + 5, cz - 10] : [usbX, y + 1.6, 0];
  const onboard: Layout["onboard"] = {};
  if (ids.has("onboard")) {
    onboard.led =
      spec.id === "esp32-s3"
        ? [usbX + 9.5, y + 1.6, 5.5]
        : spec.id === "esp32"
          ? [usbX + 8.5, y + 1.6, 7.6]
          : spec.id === "pico"
            ? [usbX + 6, y + 1.4, -4.6]
            : [(byGpio.get(13)?.x ?? cx) + 1.5, y + 1.2, cz - width / 2 + 10];
  }
  if (onboardIds.has("button")) onboard.button = spec.id === "esp32-s3" ? [usbX + 5.5, y + 1.6, -8.5] : [usbX + 5, y + 1.6, 9.2];

  const xs = [cx - length / 2, BB.length / 2, parts.servo ? parts.servo[0] + 14 : 0];
  return {
    partWire,
    mcu: { cx, cz, y, length, width, mount, usb },
    pins,
    byGpio,
    parts,
    wires,
    onboard,
    bounds: { minX: Math.min(...xs) - 25, maxX: Math.max(...xs) },
  };
}

/** A jumper wire: up out of the hole, over in a soft arc, down into the next. */
export function arc(a: Vec3, b: Vec3, lift = 1): Vec3[] {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const dist = Math.hypot(dx, dz);
  const h = Math.max(a[1], b[1]) + (8 + dist * 0.16) * lift;
  return [
    a,
    [a[0], a[1] + 4, a[2]],
    [a[0] + dx * 0.25, h * 0.92, a[2] + dz * 0.25],
    [a[0] + dx * 0.5, h, a[2] + dz * 0.5],
    [a[0] + dx * 0.75, h * 0.92, a[2] + dz * 0.75],
    [b[0], b[1] + 4, b[2]],
    b,
  ];
}
