// WebSerial link to a Forth REPL on a real chip (desktop Chrome/Edge). Lines go out one at a time;
// each waits for the firmware's `ok` (or an error) before the next. Everything is logged so the
// console can show the conversation.

export interface LinkEntry {
  dir: "tx" | "rx" | "sys";
  text: string;
  t: number;
}

export interface SendResult {
  ok: boolean;
  out: string;
  error?: string;
}

const OK = /(^|\s)ok\s*(-->\s*)?$/i;
const ERR = /\bERROR\b|NOT FOUND|STACK (UNDER|OVER)FLOW|undefined word/i;

/**
 * Read a Forth REPL's reply to one line. ESP32forth echoes the line, prints output, then " ok" and
 * a "--> " prompt, and it prints " ok" even after an error, so errors are checked first.
 * Returns undefined while the reply is still incomplete.
 */
export function parseReply(sent: string, raw: string): SendResult | undefined {
  const text = raw.replace(/\r/g, "");
  if (!OK.test(text.trim())) return undefined;
  const body = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && l !== sent.trim() && l !== "-->" && !/^ok(\s*-->)?$/i.test(l))
    .join("\n")
    .replace(/\s*ok\s*(-->\s*)?$/i, "")
    .trim();
  if (ERR.test(body)) {
    const msg = /ERROR:\s*(.+?)!?$/m.exec(body)?.[1] ?? /STACK (UNDER|OVER)FLOW/i.exec(body)?.[0] ?? "error";
    return { ok: false, out: body, error: msg.trim() };
  }
  return { ok: true, out: body };
}

/** USB vendors of microcontroller boards and their USB-serial chips, so the chooser lists boards only:
 *  Espressif, Silicon Labs (CP210x), WCH (CH34x), FTDI, Raspberry Pi, Arduino, Adafruit, Prolific. */
export const BOARD_USB_VENDORS = [0x303a, 0x10c4, 0x1a86, 0x0403, 0x2e8a, 0x2341, 0x239a, 0x067b];

/** The port opened but no Forth prompt came back: wrong firmware, or none. */
export class NoReplyError extends Error {}

export class SerialLink {
  private port?: SerialPort;
  private reader?: ReadableStreamDefaultReader<Uint8Array>;
  private writer?: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = "";
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<(e: LinkEntry) => void>();
  private closing = false;
  private lastSent = "";
  private partial = "";
  readonly log: LinkEntry[] = [];

  static supported(): boolean {
    return typeof navigator !== "undefined" && "serial" in navigator;
  }

  get open(): boolean {
    return !!this.port;
  }

  onEntry(cb: (e: LinkEntry) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(dir: LinkEntry["dir"], text: string) {
    const e = { dir, text, t: Date.now() };
    this.log.push(e);
    if (this.log.length > 2000) this.log.splice(0, 500);
    for (const l of this.listeners) l(e);
  }

  /**
   * Open the board. Reuses a port this site was already allowed to use (no chooser), unless
   * `choose` is set. Keeps RTS and DTR low: on the ESP32-S3's USB serial, RTS is wired to reset.
   * Resolves once the REPL answers, so the first command never races the boot banner.
   */
  async connect(opts: { baudRate?: number; choose?: boolean; handshake?: boolean } = {}): Promise<void> {
    if (!SerialLink.supported()) throw new Error("WebSerial needs desktop Chrome or Edge");
    const baudRate = opts.baudRate ?? 115200;
    const known = opts.choose ? [] : await navigator.serial.getPorts();
    const port = known.length === 1 ? known[0] : await navigator.serial.requestPort({ filters: BOARD_USB_VENDORS.map((usbVendorId) => ({ usbVendorId })) });
    await port.open({ baudRate });
    await port.setSignals({ dataTerminalReady: false, requestToSend: false }).catch(() => undefined);
    this.port = port;
    this.writer = port.writable!.getWriter();
    this.closing = false;
    this.emit("sys", `port open at ${baudRate} baud`);
    navigator.serial.addEventListener("disconnect", this.onUnplug);
    void this.readLoop();
    if (opts.handshake === false) return;
    // Wake the REPL and wait for its prompt (a board that just reset prints its banner first).
    for (let i = 0; i < 6; i++) {
      const r = await this.send("", 800);
      if (r.ok) return;
    }
    this.emit("sys", "the board didn't answer: it probably needs Possession's firmware");
    await this.disconnect();
    throw new NoReplyError("The board didn't answer. It probably needs Possession's firmware: use Set up board.");
  }

  private onUnplug = (e: Event) => {
    if ((e as Event & { target: SerialPort }).target !== this.port) return;
    this.emit("sys", "the board was unplugged");
    this.port = undefined;
    this.writer = undefined;
    for (const l of this.unplugListeners) l();
  };

  private unplugListeners = new Set<() => void>();

  onUnplugged(cb: () => void): () => void {
    this.unplugListeners.add(cb);
    return () => this.unplugListeners.delete(cb);
  }

  private async readLoop() {
    const decoder = new TextDecoder();
    while (this.port?.readable && !this.closing) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          this.buffer += text;
          // Assemble whole lines first: USB delivers the echo in pieces.
          this.partial += text;
          const lines = this.partial.split(/\r?\n/);
          this.partial = lines.pop() ?? "";
          for (const line of lines) {
            const l = line.trim().replace(/^(-->\s*)+/, "");
            // Skip the REPL's echo of what we sent, its prompt and its bare "ok": show only what the board says.
            if (!l || l === "-->" || /^ok(\s*-->)?$/i.test(l) || l === this.lastSent) continue;
            this.emit("rx", l.replace(/\s*ok\s*(-->)?$/i, ""));
          }
        }
      } catch (e) {
        if (!this.closing) this.emit("sys", `read error: ${(e as Error).message}`);
      } finally {
        this.reader.releaseLock();
      }
    }
  }

  async disconnect(): Promise<void> {
    this.closing = true;
    navigator.serial.removeEventListener("disconnect", this.onUnplug);
    try {
      await this.reader?.cancel();
      this.writer?.releaseLock();
      await this.port?.close();
    } finally {
      this.port = undefined;
      this.emit("sys", "the spirit has left (port closed)");
    }
  }

  /** Reset the board (RTS) and keep sending Enter through ESP32forth's "skip autoexec" window. */
  async interruptBoot(): Promise<void> {
    if (!this.port || !this.writer) throw new Error("not connected");
    await this.port.setSignals({ requestToSend: true, dataTerminalReady: false });
    await new Promise((r) => setTimeout(r, 100));
    await this.port.setSignals({ requestToSend: false, dataTerminalReady: false });
    const enter = new TextEncoder().encode("\n");
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      await this.writer.write(enter).catch(() => undefined);
      await new Promise((r) => setTimeout(r, 20));
    }
    await new Promise((r) => setTimeout(r, 300));
    this.buffer = "";
    this.emit("sys", "board reset; its saved program was skipped");
  }

  /** Send one line and wait for `ok` or an error. Calls are queued. */
  send(line: string, timeoutMs = 2500): Promise<SendResult> {
    const job = this.queue.then(() => this.sendNow(line, timeoutMs));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async sendNow(line: string, timeoutMs: number): Promise<SendResult> {
    if (!this.writer) return { ok: false, out: "", error: "not connected" };
    this.buffer = "";
    this.lastSent = line.trim();
    if (line) this.emit("tx", line);
    await this.writer.write(new TextEncoder().encode(line + "\n"));
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 15));
      const reply = parseReply(line, this.buffer);
      if (reply) return reply;
    }
    return { ok: false, out: this.buffer.trim(), error: `no answer within ${timeoutMs} ms` };
  }
}
