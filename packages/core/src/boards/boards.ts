// Four boards, pin for pin. Header orders follow the makers' pinout documents (Espressif
// ESP32-S3-DevKitC-1 user guide, the DOIT ESP32 DevKit V1 30-pin layout, Raspberry Pi Pico
// datasheet, Arduino Uno R3 pinout). Caps are what the Ward enforces.

import type { BoardId, BoardSpec, Cap, PinSpec } from "./types.ts";

const P = (n: number | null, label: string, caps: Cap[], note?: string): PinSpec => ({ n, label, caps, note });
const PWR = (label: string): PinSpec => P(null, label, []);

// ── ESP32-S3-DevKitC-1 ──────────────────────────────────────────────────────

const s3 = (n: number, note?: string): PinSpec => {
  const caps: Cap[] = ["out", "in", "pwm"];
  if (n >= 1 && n <= 14) caps.push("touch");
  if (n >= 1 && n <= 20) caps.push("adc");
  return P(n, `GPIO${n}`, caps, note);
};

const ESP32_S3: BoardSpec = {
  id: "esp32-s3",
  name: "ESP32-S3-DevKitC-1",
  short: "ESP32-S3",
  chip: "ESP32-S3 · dual Xtensa LX7 @ 240 MHz · Wi-Fi + BLE 5",
  maker: "Espressif",
  headers: [
    {
      id: "J1",
      side: "left",
      pins: [
        PWR("3V3"), PWR("3V3"), PWR("RST"),
        s3(4), s3(5), s3(6), s3(7), s3(15), s3(16), s3(17), s3(18), s3(8),
        s3(3, "strapping pin"), s3(46, "strapping pin"),
        s3(9), s3(10), s3(11), s3(12), s3(13), s3(14),
        PWR("5V"), PWR("GND"),
      ],
    },
    {
      id: "J3",
      side: "right",
      pins: [
        PWR("GND"), s3(43, "UART0 TX"), s3(44, "UART0 RX"),
        s3(1), s3(2), s3(42), s3(41), s3(40), s3(39), s3(38, "RGB LED on v1.1 boards"),
        s3(37, "octal PSRAM on N8R8/N16R8"), s3(36, "octal PSRAM on N8R8/N16R8"), s3(35, "octal PSRAM on N8R8/N16R8"),
        s3(0, "BOOT button · strapping pin"), s3(45, "strapping pin"), s3(48, "RGB LED on v1.0 boards"),
        s3(47), s3(21), s3(20, "USB D+"), s3(19, "USB D−"),
        PWR("GND"), PWR("GND"),
      ],
    },
  ],
  parts: [
    { id: "led", pin: 5, label: "LED", onboard: false, detail: "red LED + 220 Ω on GPIO5" },
    { id: "onboard", pin: 48, label: "RGB", onboard: true, detail: "addressable RGB LED (WS2812) on GPIO48 (GPIO38 on v1.1)" },
    { id: "pad", pin: 4, label: "Pad", onboard: false, detail: "copper touch pad on GPIO4 (T4)" },
    { id: "button", pin: 0, label: "BOOT", onboard: true, detail: "the BOOT button, GPIO0" },
    { id: "buzzer", pin: 6, label: "Buzzer", onboard: false, detail: "passive buzzer on GPIO6" },
    { id: "servo", pin: 7, label: "Servo", onboard: false, detail: "SG90 micro servo, signal on GPIO7" },
  ],
  rgbPin: 48,
  touch: { idle: 31000, touched: 96000, noise: 700, note: "S3 touch readings rise when touched (≈31k idle → 90k+)" },
  firmware: {
    name: "ESP32forth",
    url: "https://esp32forth.appspot.com/ESP32forth.html",
    status: "possessable",
    note: "Build ESP32forth with Arduino-ESP32 core 2.0.x (it has the S3 and the ledc words the prelude uses). `touch@` needs a one-line touchRead binding: see docs/hardware.md.",
  },
  dims: { w: 25.4, h: 62.5, rowSpacing: 22.86, pcb: "#151a1f", silk: "#eae6dc", mount: "breadboard" },
  facts: [
    "Touch readings rise when you touch (the classic ESP32's fall).",
    "GPIO35–37 belong to the octal PSRAM on N8R8 and N16R8 boards: leave them alone.",
    "The RGB LED is GPIO48 on v1.0 boards and most clones, GPIO38 on v1.1.",
    "GPIO19/20 are the native USB data lines.",
  ],
};

// ── ESP32 DevKit V1 (30-pin, ESP-WROOM-32) ─────────────────────────────────

const TOUCH_CLASSIC: Record<number, string> = { 4: "T0", 0: "T1", 2: "T2", 15: "T3", 13: "T4", 12: "T5", 14: "T6", 27: "T7", 33: "T8", 32: "T9" };
const ADC_CLASSIC = new Set([0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39]);

const ec = (n: number, label = `D${n}`, note?: string): PinSpec => {
  const inputOnly = n >= 34 && n <= 39;
  const caps: Cap[] = inputOnly ? ["in"] : ["out", "in", "pwm"];
  if (TOUCH_CLASSIC[n]) caps.push("touch");
  if (ADC_CLASSIC.has(n)) caps.push("adc");
  return P(n, label, caps, note ?? (inputOnly ? "input only" : TOUCH_CLASSIC[n] ? `touch ${TOUCH_CLASSIC[n]}` : undefined));
};

const ESP32_CLASSIC: BoardSpec = {
  id: "esp32",
  name: "ESP32 DevKit V1",
  short: "ESP32",
  chip: "ESP32 (ESP-WROOM-32) · dual Xtensa LX6 @ 240 MHz · Wi-Fi + BT",
  maker: "Espressif / DOIT",
  headers: [
    {
      id: "L",
      side: "left",
      pins: [
        PWR("EN"), ec(36, "VP", "input only"), ec(39, "VN", "input only"), ec(34), ec(35),
        ec(32), ec(33), ec(25), ec(26), ec(27), ec(14), ec(12, "D12", "strapping pin · touch T5"), ec(13),
        PWR("GND"), PWR("VIN"),
      ],
    },
    {
      id: "R",
      side: "right",
      pins: [
        ec(23), ec(22), ec(1, "TX0", "UART0 TX"), ec(3, "RX0", "UART0 RX"), ec(21), ec(19), ec(18), ec(5, "D5", "strapping pin"),
        ec(17, "TX2"), ec(16, "RX2"), ec(4), ec(2, "D2", "onboard blue LED · touch T2"), ec(15, "D15", "strapping pin · touch T3"),
        PWR("GND"), PWR("3V3"),
      ],
    },
  ],
  parts: [
    { id: "led", pin: 25, label: "LED", onboard: false, detail: "red LED + 220 Ω on GPIO25" },
    { id: "onboard", pin: 2, label: "LED·2", onboard: true, detail: "the blue onboard LED, GPIO2" },
    { id: "pad", pin: 4, label: "Pad", onboard: false, detail: "copper touch pad on GPIO4 (T0)" },
    { id: "button", pin: 0, label: "BOOT", onboard: true, detail: "the BOOT button, GPIO0" },
    { id: "buzzer", pin: 18, label: "Buzzer", onboard: false, detail: "passive buzzer on GPIO18" },
    { id: "servo", pin: 13, label: "Servo", onboard: false, detail: "SG90 micro servo, signal on GPIO13" },
  ],
  touch: { idle: 72, touched: 14, noise: 2, note: "classic ESP32 touch readings fall when touched (≈72 idle → 10–20)" },
  firmware: {
    name: "ESP32forth",
    url: "https://esp32forth.appspot.com/ESP32forth.html",
    status: "possessable",
    note: "The board ESP32forth recommends. `touch@` needs a one-line touchRead binding: see docs/hardware.md.",
  },
  dims: { w: 28, h: 51.5, rowSpacing: 25.4, pcb: "#16181c", silk: "#e8e4da", mount: "breadboard" },
  facts: [
    "GPIO34–39 are input only: no LEDs there.",
    "Touch readings fall when you touch (the S3's rise).",
    "GPIO0, 2, 5, 12 and 15 are strapping pins: they set boot mode at reset.",
    "The blue onboard LED is GPIO2.",
  ],
};

// ── Raspberry Pi Pico (RP2040) ─────────────────────────────────────────────

const gp = (n: number, note?: string): PinSpec => {
  const caps: Cap[] = ["out", "in", "pwm"];
  if (n >= 26 && n <= 28) caps.push("adc");
  return P(n, `GP${n}`, caps, note);
};

const PICO: BoardSpec = {
  id: "pico",
  name: "Raspberry Pi Pico",
  short: "Pico",
  chip: "RP2040 · dual Cortex-M0+ @ 133 MHz",
  maker: "Raspberry Pi",
  headers: [
    {
      id: "L",
      side: "left",
      pins: [
        gp(0), gp(1), PWR("GND"), gp(2), gp(3), gp(4), gp(5), PWR("GND"), gp(6), gp(7), gp(8), gp(9), PWR("GND"),
        gp(10), gp(11), gp(12), gp(13), PWR("GND"), gp(14), gp(15),
      ],
    },
    {
      id: "R",
      side: "right",
      pins: [
        PWR("VBUS"), PWR("VSYS"), PWR("GND"), PWR("3V3_EN"), PWR("3V3"), PWR("ADC_VREF"), gp(28), PWR("AGND"), gp(27), gp(26),
        PWR("RUN"), gp(22), PWR("GND"), gp(21), gp(20), gp(19), gp(18), PWR("GND"), gp(17), gp(16),
      ],
    },
  ],
  parts: [
    { id: "led", pin: 16, label: "LED", onboard: false, detail: "red LED + 220 Ω on GP16" },
    { id: "onboard", pin: 25, label: "LED·25", onboard: true, detail: "the green onboard LED, GP25" },
    { id: "button", pin: 14, label: "Button", onboard: false, detail: "push button on GP14 (to ground)" },
    { id: "buzzer", pin: 15, label: "Buzzer", onboard: false, detail: "passive buzzer on GP15" },
    { id: "servo", pin: 22, label: "Servo", onboard: false, detail: "SG90 micro servo, signal on GP22" },
  ],
  firmware: {
    name: "zeptoforth",
    url: "https://github.com/tabemann/zeptoforth",
    status: "ghost-only",
    note: "Rehearse here today. A zeptoforth prelude would make it possessable: the same spells, different firmware words.",
  },
  dims: { w: 21, h: 51, rowSpacing: 17.78, pcb: "#1d5a3c", silk: "#f2efe6", mount: "breadboard" },
  facts: [
    "No capacitive touch: the Ward will tell a spell that asks for `pad` to use the button.",
    "Every GP pin can do PWM; GP26–28 also read analog.",
    "The onboard LED is GP25 and is not on the header.",
  ],
};

// ── Arduino Uno R3 (ATmega328P) ────────────────────────────────────────────

const UNO_PWM = new Set([3, 5, 6, 9, 10, 11]);
const d = (n: number, note?: string): PinSpec => {
  const caps: Cap[] = ["out", "in"];
  if (UNO_PWM.has(n)) caps.push("pwm");
  return P(n, UNO_PWM.has(n) ? `~${n}` : `${n}`, caps, note);
};
const a = (i: number): PinSpec => P(14 + i, `A${i}`, ["out", "in", "adc"], `digital ${14 + i}`);

const UNO: BoardSpec = {
  id: "uno",
  name: "Arduino Uno R3",
  short: "Uno",
  chip: "ATmega328P · 8-bit AVR @ 16 MHz · 2 KB RAM",
  maker: "Arduino",
  headers: [
    {
      id: "DIGITAL",
      side: "top",
      pins: [
        PWR("SCL"), PWR("SDA"), PWR("AREF"), PWR("GND"),
        d(13, "onboard LED 'L'"), d(12), d(11), d(10), d(9), d(8),
        d(7), d(6), d(5), d(4), d(3), d(2), d(1, "TX"), d(0, "RX"),
      ],
    },
    {
      id: "POWER/ANALOG",
      side: "bottom",
      pins: [PWR("NC"), PWR("IOREF"), PWR("RESET"), PWR("3.3V"), PWR("5V"), PWR("GND"), PWR("GND"), PWR("VIN"), a(0), a(1), a(2), a(3), a(4), a(5)],
    },
  ],
  parts: [
    { id: "led", pin: 10, label: "LED", onboard: false, detail: "red LED + 220 Ω on ~10" },
    { id: "onboard", pin: 13, label: "L", onboard: true, detail: "the onboard 'L' LED, D13 (no PWM)" },
    { id: "button", pin: 2, label: "Button", onboard: false, detail: "push button on D2 (to ground)" },
    { id: "buzzer", pin: 8, label: "Buzzer", onboard: false, detail: "passive buzzer on D8" },
    { id: "servo", pin: 9, label: "Servo", onboard: false, detail: "SG90 micro servo, signal on ~9" },
  ],
  firmware: {
    name: "FlashForth",
    url: "https://flashforth.com",
    status: "ghost-only",
    note: "Rehearse here today. A FlashForth prelude would make it possessable.",
  },
  dims: { w: 53.4, h: 68.6, rowSpacing: 48.26, pcb: "#0f6e8c", silk: "#f4f1ea", mount: "beside" },
  facts: [
    "PWM (dimming) only on ~3, ~5, ~6, ~9, ~10 and ~11.",
    "The onboard 'L' LED on D13 can blink but not dim.",
    "No capacitive touch, and only 2 KB of RAM.",
  ],
};

export const BOARDS: Record<BoardId, BoardSpec> = {
  "esp32-s3": ESP32_S3,
  esp32: ESP32_CLASSIC,
  pico: PICO,
  uno: UNO,
};

export const BOARD_ORDER: BoardId[] = ["esp32-s3", "esp32", "pico", "uno"];

export function boardPins(b: BoardSpec): PinSpec[] {
  return b.headers.flatMap((h) => h.pins);
}

/** Every pin a spell may name on this board (header pins plus onboard-only ones like GP25). */
export function pinTable(b: BoardSpec): Map<number, PinSpec> {
  const m = new Map<number, PinSpec>();
  for (const p of boardPins(b)) if (p.n !== null && !m.has(p.n)) m.set(p.n, p);
  for (const part of b.parts) {
    if (!m.has(part.pin)) m.set(part.pin, P(part.pin, `GP${part.pin}`, ["out", "in", "pwm"], part.detail));
  }
  if (b.rgbPin !== undefined) {
    const p = m.get(b.rgbPin);
    if (p && !p.caps.includes("rgb")) m.set(b.rgbPin, { ...p, caps: [...p.caps, "rgb"] });
  }
  return m;
}

export function partPins(b: BoardSpec): Record<string, number> {
  return Object.fromEntries(b.parts.map((p) => [p.id, p.pin]));
}

export function pinName(b: BoardSpec, pin: number): string {
  const p = pinTable(b).get(pin);
  if (!p) return `pin ${pin}`;
  if (b.id === "uno") return p.label.startsWith("A") ? p.label : `D${pin}`;
  return b.id === "pico" ? `GP${pin}` : `GPIO${pin}`;
}

/** "GPIO34 can't …" */
export function capWords(cap: Cap): string {
  return {
    out: "be switched on and off",
    in: "be read",
    pwm: "be dimmed (no PWM there)",
    touch: "sense touch",
    adc: "read analog",
    rgb: "drive an RGB LED",
  }[cap];
}

/** "`on` wants to … GPIO5" */
export function capVerb(cap: Cap): string {
  return { out: "switch", in: "read", pwm: "dim", touch: "sense touch on", adc: "read analog from", rgb: "colour the RGB LED on" }[cap];
}
