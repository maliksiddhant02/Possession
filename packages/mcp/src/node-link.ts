// A Node serial link (serialport) with the same line protocol as the browser's WebSerial link.

import { SerialPort } from "serialport";
import type { LineSender } from "../../core/src/transport/possess.ts";
import type { SendResult } from "../../core/src/transport/serial.ts";

const OK = /(^|\s)ok\s*(-->\s*)?$/i;
const ERR = /(ERROR|not found|unknown|undefined word|\?\s*$)/i;

export class NodeLink implements LineSender {
  readonly port: SerialPort;
  private buffer = "";
  private log: string[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(port: SerialPort) {
    this.port = port;
    port.on("data", (d: Buffer) => {
      const text = d.toString("utf8");
      this.buffer += text;
      this.log.push(text);
      if (this.log.length > 500) this.log.splice(0, 100);
    });
  }

  static async open(path: string, baudRate = 115200): Promise<NodeLink> {
    const port = await new Promise<SerialPort>((resolve, reject) => {
      const p = new SerialPort({ path, baudRate }, (err) => (err ? reject(err) : resolve(p)));
    });
    return new NodeLink(port);
  }

  static async list() {
    return SerialPort.list();
  }

  /** Everything the chip has said since the last call. */
  drain(): string {
    const out = this.log.join("");
    this.log = [];
    return out;
  }

  /** Pulse EN through RTS, the way esptool resets a dev board. */
  async reset(): Promise<void> {
    await new Promise<void>((r) => this.port.set({ dtr: false, rts: true }, () => r()));
    await new Promise((r) => setTimeout(r, 120));
    await new Promise<void>((r) => this.port.set({ dtr: false, rts: false }, () => r()));
    await new Promise((r) => setTimeout(r, 1500));
  }

  send(line: string, timeoutMs = 2500): Promise<SendResult> {
    const job = this.queue.then(() => this.sendNow(line, timeoutMs));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async sendNow(line: string, timeoutMs: number): Promise<SendResult> {
    this.buffer = "";
    await new Promise<void>((resolve, reject) => this.port.write(line + "\n", (e) => (e ? reject(e) : resolve())));
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 15));
      const text = this.buffer.replace(/\r/g, "");
      const body = text
        .split("\n")
        .filter((l) => l.trim() && l.trim() !== line.trim())
        .join("\n")
        .trim();
      if (OK.test(text.trim())) return { ok: true, out: body.replace(OK, "").trim() };
      if (ERR.test(body)) return { ok: false, out: body, error: body.split("\n").pop() };
    }
    return { ok: false, out: this.buffer.trim(), error: `no answer within ${timeoutMs} ms` };
  }

  async close() {
    await new Promise<void>((r) => this.port.close(() => r()));
  }
}
