// Grimoire share links: a spell and its board in the URL fragment, so sharing needs no server.

import type { BoardId } from "./boards/types.ts";

export interface SharedSpell {
  board: BoardId;
  title: string;
  spell: string;
  /** The touch readings the program was tuned to, if it was. */
  pad?: { idle: number; touched: number };
}

function toB64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(s: string): string {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeShare(s: SharedSpell): string {
  return toB64Url(JSON.stringify(s));
}

export function decodeShare(code: string): SharedSpell | undefined {
  try {
    const v = JSON.parse(fromB64Url(code)) as SharedSpell;
    if (typeof v.spell !== "string" || typeof v.board !== "string") return undefined;
    const pad = Number.isFinite(v.pad?.idle) && Number.isFinite(v.pad?.touched) ? { idle: v.pad!.idle, touched: v.pad!.touched } : undefined;
    return { board: v.board, title: v.title, spell: v.spell, ...(pad && { pad }) };
  } catch {
    return undefined;
  }
}
