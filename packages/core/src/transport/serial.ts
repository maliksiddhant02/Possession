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
const ERR = /(ERROR|not found|unknown|undefined word|\?\s*$)/i;

export class SerialLink {
  private port?: SerialPort;
  private reader?: ReadableStreamDefaultReader<Uint8Array>;
  private writer?: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = "";
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<(e: LinkEntry) => void>();
  private closing = false;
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

  async connect(baudRate = 115200): Promise<void> {
    if (!SerialLink.supported()) throw new Error("WebSerial needs desktop Chrome or Edge");
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate });
    this.port = port;
    this.writer = port.writable!.getWriter();
    this.closing = false;
    this.emit("sys", `port open at ${baudRate} baud`);
    void this.readLoop();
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
          for (const line of text.split(/\r?\n/)) if (line.trim()) this.emit("rx", line);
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
    try {
      await this.reader?.cancel();
      this.writer?.releaseLock();
      await this.port?.close();
    } finally {
      this.port = undefined;
      this.emit("sys", "the spirit has left (port closed)");
    }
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
    this.emit("tx", line);
    await this.writer.write(new TextEncoder().encode(line + "\n"));
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 15));
      const text = this.buffer.replace(/\r/g, "");
      const body = text.split("\n").filter((l) => l.trim() && l.trim() !== line.trim()).join("\n").trim();
      if (OK.test(text.trim())) return { ok: true, out: body.replace(OK, "").trim() };
      if (ERR.test(body)) return { ok: false, out: body, error: body.split("\n").pop() };
    }
    return { ok: false, out: this.buffer.trim(), error: `no answer within ${timeoutMs} ms` };
  }
}
