// Spell text → the lines actually sent to a chip: comments dropped, every `: … ;` definition on
// one line (so a firmware reports errors per definition), other statements one per source line.

import { tokenize } from "../forth/tokenize.ts";

export const CHIP_LINE_BYTES = 200;

/** Reasons this source would not reach the chip as the program the Ward checked. */
export function wireSafetyReasons(spell: string): string[] {
  const reasons: string[] = [];
  const control = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.exec(spell)?.[0];
  if (control) {
    const code = control.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");
    reasons.push(`Control character U+${code} is not allowed because the chip treats control bytes as terminal commands rather than program text.`);
  }
  if (tokenize(spell).some((t) => t.kind === "string" && /[\r\n]/.test(t.text))) {
    reasons.push('A `."` string cannot contain a line break because the chip executes the following physical line as a new command.');
  }
  for (const line of toWire(spell)) {
    const bytes = new TextEncoder().encode(line).length;
    if (bytes > CHIP_LINE_BYTES) reasons.push(`A wire line is ${bytes} bytes, but the chip drops everything after 200 bytes and would run only part of it.`);
  }
  return reasons;
}

export function toWire(spell: string): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  let inDef = false;
  let lastLine = -1;
  const flush = () => {
    if (cur.length) out.push(cur.join(" "));
    cur = [];
  };
  for (const t of tokenize(spell)) {
    if (t.kind === "comment" || t.kind === "linecomment") continue;
    if (!inDef && lastLine !== -1 && t.line !== lastLine) flush();
    lastLine = t.line;
    const text = t.kind === "string" ? `." ${t.text}"` : t.text;
    if (text === ":" && !inDef) {
      flush();
      inDef = true;
    }
    cur.push(text);
    if (text === ";" && inDef) {
      inDef = false;
      flush();
    }
  }
  flush();
  return out;
}
