// Install Possession's firmware (ESP32forth + Possession's C words) from the browser, with Espressif's
// esptool-js over WebSerial. The image is picked from the chip that answers: the ESP32-S3 image talks
// on both of the board's USB ports, so it doesn't matter which one the cable is in.

import { ESPLoader, Transport } from "esptool-js";
import { BOARD_USB_VENDORS } from "@possession/core";

export type FlashStage = "choose" | "connecting" | "writing" | "restarting" | "done";

export interface FlashProgress {
  stage: FlashStage;
  percent?: number;
  chip?: string;
}

export class NeedsBootMode extends Error {}

const ESPRESSIF = 0x303a;

/** ESP32-S3 RTC watchdog, as esptool does it: the only reset that reliably leaves download mode on
 *  the S3's built-in USB (an RTS reset can drop straight back into the bootloader). */
async function watchdogResetS3(loader: ESPLoader) {
  const BASE = 0x60008000;
  await loader.writeReg(BASE + 0xb0, 0x50d83aa1); // unlock
  await loader.writeReg(BASE + 0x9c, 2000); // timeout
  await loader.writeReg(BASE + 0x98, (1 << 31) | (5 << 28) | (1 << 8) | 2); // enable, reset system
  await loader.writeReg(BASE + 0xb0, 0); // lock
}

export async function installFirmware(onProgress: (p: FlashProgress) => void): Promise<string> {
  onProgress({ stage: "choose" });
  const known = await navigator.serial.getPorts();
  const port = known.length === 1 ? known[0] : await navigator.serial.requestPort({ filters: BOARD_USB_VENDORS.map((usbVendorId) => ({ usbVendorId })) });
  const vid = port.getInfo().usbVendorId;
  const transport = new Transport(port, false);
  const loader = new ESPLoader({ transport, baudrate: 460800, terminal: { clean() {}, writeLine() {}, write() {} } });
  try {
    onProgress({ stage: "connecting" });
    let chip: string;
    try {
      chip = await loader.main();
    } catch {
      throw new NeedsBootMode("The board didn't enter flashing mode by itself.");
    }
    onProgress({ stage: "connecting", chip });
    const s3 = /ESP32-S3/i.test(chip);
    const classic = /^ESP32(?!-)/i.test(chip.trim());
    if (!s3 && !classic) throw new Error(`${chip} isn't supported yet (ESP32 and ESP32-S3 are).`);
    // One S3 image answers on both the native USB port and the USB-UART ("COM") port.
    const file = s3 ? "esp32s3" : "esp32";
    const res = await fetch(`${import.meta.env.BASE_URL}firmware/possession-${file}.bin`);
    if (!res.ok) throw new Error(`Couldn't download the firmware (${res.status}).`);
    const data = new Uint8Array(await res.arrayBuffer());
    await loader.writeFlash({
      fileArray: [{ data, address: 0 }],
      flashMode: "keep",
      flashFreq: "keep",
      flashSize: "keep",
      eraseAll: false,
      compress: true,
      reportProgress: (_i, written, total) => onProgress({ stage: "writing", percent: Math.round((written / total) * 100), chip }),
    });
    onProgress({ stage: "restarting", chip });
    if (s3 && vid === ESPRESSIF) await watchdogResetS3(loader).catch(() => loader.after("hard_reset"));
    else await loader.after("hard_reset");
    onProgress({ stage: "done", chip });
    return chip;
  } finally {
    await transport.disconnect().catch(() => undefined);
  }
}
