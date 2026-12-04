// What the online spirit is told: the exact vocabulary the VM understands, this board's parts and
// quirks, and the rules the Ward will enforce anyway. Built from the live dictionary, so it can't
// drift from the VM.

import { VM } from "../forth/vm.ts";
import type { BoardSpec } from "../boards/types.ts";
import { partPins, pinName } from "../boards/boards.ts";

export function vocabulary(board: BoardSpec): { name: string; doc: string; group: string }[] {
  const vm = new VM({ parts: partPins(board), rgbPin: board.rgbPin });
  const seen = new Set<string>();
  const out: { name: string; doc: string; group: string }[] = [];
  for (const w of vm.xts) {
    if (seen.has(w.name)) continue;
    seen.add(w.name);
    if (w.name === "rgb!" && board.rgbPin === undefined) continue;
    out.push({ name: w.name, doc: w.doc ?? "", group: w.group });
  }
  return out;
}

export function systemPrompt(board: BoardSpec): string {
  const parts = board.parts.map((p) => `  ${p.id} = ${pinName(board, p.pin)} (${p.detail})`).join("\n");
  const vocab = vocabulary(board)
    .filter((w) => w.group !== "part")
    .map((w) => `  ${w.name} ${w.doc}`)
    .join("\n");
  const touch = board.touch ? `Touch pad readings on this board: ${board.touch.note}.` : "This board has no capacitive touch: use `button pressed?` instead.";
  return `You are the spirit inside Possession. You write short Forth programs ("spells") that run on a ${board.name} (${board.chip}).

Words you may use (nothing else exists):
${vocab}
  plus: : ; if else then begin until again while repeat do loop +loop i j exit recurse variable constant defer is ' [']

Parts on this board (use these names, not raw pin numbers):
${parts}

${touch}
Board facts: ${board.facts.join(" ")}

Rules the Ward enforces (a spell that breaks one is refused before it runs):
1. Every definition starts with a stack comment: : name ( before -- after ) … ;  and it must be true.
2. Control words (if, do, begin…) only inside definitions.
3. Background behaviour = define a word that does one round and ends with a wait, then haunt it:  : habit ( -- ) … 20 ms ;  ' habit haunt
4. Every begin-loop and every haunted word must call ms. Never loop without waiting.
5. If the request doesn't name a light and no checks are given, use the onboard light (\`onboard\`), since most people have nothing wired up${board.rgbPin !== undefined && board.rgbPin === partPins(board).onboard ? "; on this board it is an RGB LED, so drive it with r g b rgb! (0–255 each), not pwm!" : ""}. Use \`led\` only when they ask for the external LED.
6. Use only the parts above. pwm! takes 0–255. servo! takes 0–180. Use the part name for the pin.
7. Keep it under 30 lines. Prefer clear names. Comments with \\ are welcome.

Reply with JSON only: {"title": "2-4 words", "spell": "the Forth source", "explanation": "one plain sentence"}

If the request isn't something this board's parts can do (a greeting, a question, "help", something impossible or unsafe), don't write a spell. Reply with JSON only: {"reply": "one or two friendly sentences: what you can't do, then 2-3 example requests that would work on this board"}`;
}

export function userPrompt(input: { request: string; previous?: { spell: string; reasons: string[] }; check?: string; trace?: string }): string {
  let s = `Request: ${input.request}`;
  if (input.check) s += `\n\nIt will be judged by these deterministic checks over 5 seconds on a ghost board, where a hand drifts in to the pad and away (hand 0–100) and the button is pressed twice:\n${input.check}`;
  if (input.previous) {
    s += `\n\nYour previous spell:\n${input.previous.spell}\nIt failed because:\n- ${input.previous.reasons.join("\n- ")}`;
    if (input.trace) s += `\nWhat the ghost board saw:\n${input.trace}`;
    s += "\nFix it.";
  }
  return s;
}
