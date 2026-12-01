// Grimoire share links: a spell and its board in the URL fragment, so sharing needs no server.

import type { BoardId } from "./boards/types.ts";

export interface SharedSpell {
  board: BoardId;
  title: string;
  spell: string;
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
    return typeof v.spell === "string" && typeof v.board === "string" ? v : undefined;
  } catch {
    return undefined;
  }
}
