// Conjuring: English → spell → Ward, with the Ward's reasons fed back to the online spirit up to
// twice. The offline spirit is deterministic and always passes the Ward, so it gets one try.

import type { BoardSpec } from "../boards/types.ts";
import { ward, type Manifest, type WardReport } from "../ward/ward.ts";
import { offlineConjure, detectIntent, type SpellDraft } from "./offline.ts";
import type { ConjureBody } from "./server.ts";

export type SpiritMode = "offline" | "online";

export interface ConjureTry {
  draft: SpellDraft;
  report: WardReport;
}

export interface ConjureOutcome {
  draft: SpellDraft;
  report: WardReport;
  tries: ConjureTry[];
}

export interface RemoteSpirit {
  status(): Promise<{ online: boolean; model?: string }>;
  ask(body: ConjureBody): Promise<{ title: string; spell: string; explanation: string }>;
}

/** The spirit answered in words instead of a spell (e.g. "help me"): show it, don't fall back. */
export class SpiritReply extends Error {}

/** The browser's client for /api/conjure. */
export function httpSpirit(base = ""): RemoteSpirit {
  return {
    async status() {
      try {
        const r = await fetch(`${base}/api/conjure`);
        if (!r.ok) return { online: false };
        return (await r.json()) as { online: boolean; model?: string };
      } catch {
        return { online: false };
      }
    },
    async ask(body) {
      const r = await fetch(`${base}/api/conjure`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await r.json()) as { error?: string; reply?: string; title: string; spell: string; explanation: string };
      if (!r.ok) throw new Error(data.error ?? `spirit error ${r.status}`);
      if (data.reply) throw new SpiritReply(data.reply);
      return data;
    },
  };
}

export async function conjure(
  request: string,
  board: BoardSpec,
  opts: { mode: SpiritMode; remote?: RemoteSpirit; manifest?: Manifest; onTry?: (t: ConjureTry) => void } = { mode: "offline" },
): Promise<ConjureOutcome> {
  const tries: ConjureTry[] = [];
  if (opts.mode === "offline" || !opts.remote) {
    const draft = offlineConjure(request, { board });
    const report = ward(draft.spell, board, { manifest: opts.manifest, requireEffects: true });
    const t = { draft, report };
    tries.push(t);
    opts.onTry?.(t);
    return { ...t, tries };
  }
  let previous: ConjureBody["previous"];
  for (let i = 0; i < 3; i++) {
    const res = await opts.remote.ask({ request, board: board.id, previous });
    const draft: SpellDraft = { title: res.title, intent: detectIntent(request).id, spell: res.spell.trim() + "\n", explanation: res.explanation, source: "llm", notes: [], params: {} };
    const report = ward(draft.spell, board, { manifest: opts.manifest, requireEffects: true });
    const t = { draft, report };
    tries.push(t);
    opts.onTry?.(t);
    if (report.ok) return { ...t, tries };
    previous = { spell: draft.spell, reasons: report.reasons };
  }
  const last = tries[tries.length - 1];
  return { ...last, tries };
}
