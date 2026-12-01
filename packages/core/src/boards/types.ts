/** What a pin can do. The Ward checks every board word against these before a spell may run. */
export type Cap = "out" | "in" | "pwm" | "touch" | "adc" | "rgb";

export type PartId = "led" | "onboard" | "pad" | "button" | "buzzer" | "servo";

export type BoardId = "esp32-s3" | "esp32" | "pico" | "uno";

export interface PinSpec {
  /** The number a spell uses (GPIO, GP or D number). Null for power and ground. */
  n: number | null;
  /** Silkscreen label. */
  label: string;
  caps: Cap[];
  note?: string;
}

export interface Header {
  id: string;
  /** Which edge of the board, seen from above with the USB port at the bottom (Uno: at the left). */
  side: "left" | "right" | "top" | "bottom";
  /** First pin is nearest the top (left/right headers) or the left (top/bottom headers). */
  pins: PinSpec[];
}

export interface PartSpec {
  id: PartId;
  pin: number;
  label: string;
  onboard: boolean;
  detail: string;
}

/** How a capacitive pad reads, so the ghost board behaves like the real silicon. */
export interface TouchModel {
  idle: number;
  touched: number;
  noise: number;
  note: string;
}

export interface FirmwareInfo {
  name: string;
  url: string;
  /** "possessable": a prelude exists and the board can be driven over WebSerial. */
  status: "possessable" | "ghost-only";
  note: string;
}

export interface BoardSpec {
  id: BoardId;
  name: string;
  short: string;
  chip: string;
  maker: string;
  headers: Header[];
  parts: PartSpec[];
  rgbPin?: number;
  touch?: TouchModel;
  firmware: FirmwareInfo;
  /** Physical size in mm (long side is `h`), colour, and whether it straddles a breadboard. */
  dims: { w: number; h: number; rowSpacing: number; pcb: string; silk: string; mount: "breadboard" | "beside" };
  facts: string[];
}
