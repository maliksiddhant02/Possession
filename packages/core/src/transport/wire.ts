// Spell text → the lines actually sent to a chip: comments dropped, every `: … ;` definition on
// one line (so a firmware reports errors per definition), other statements one per source line.

import { tokenize } from "../forth/tokenize.ts";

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
