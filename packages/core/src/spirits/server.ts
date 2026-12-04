// Server side of the online spirit. Runs in a Vercel function or the Vite dev server; the API key
// never reaches the browser. Best-effort limits: 20 requests per IP per hour and a daily cap.

import { BOARDS } from "../boards/boards.ts";
import type { BoardId } from "../boards/types.ts";
import { systemPrompt, userPrompt } from "./prompt.ts";

export interface ConjureBody {
  request: string;
  board: BoardId;
  previous?: { spell: string; reasons: string[] };
  check?: string;
  trace?: string;
}

export interface ConjureEnv {
  ANTHROPIC_API_KEY?: string;
  POSSESSION_MODEL?: string;
  POSSESSION_DAILY_CAP?: string;
}

export interface ConjureResponse {
  status: number;
  body: unknown;
}

const DEFAULT_MODEL = "claude-sonnet-5";
const hits = new Map<string, number[]>();
let day = "";
let today = 0;

export function conjureStatus(env: ConjureEnv): ConjureResponse {
  return { status: 200, body: { online: !!env.ANTHROPIC_API_KEY, model: env.POSSESSION_MODEL ?? DEFAULT_MODEL } };
}

export async function handleConjure(raw: unknown, env: ConjureEnv, ip = "local"): Promise<ConjureResponse> {
  if (!env.ANTHROPIC_API_KEY) return { status: 503, body: { error: "The online spirit sleeps (no ANTHROPIC_API_KEY). The offline spirit still works." } };
  const body = raw as ConjureBody;
  if (!body || typeof body.request !== "string" || !body.request.trim() || body.request.length > 500) {
    return { status: 400, body: { error: "Say what you want in under 500 characters." } };
  }
  const board = BOARDS[body.board];
  if (!board) return { status: 400, body: { error: `Unknown board ${String(body.board)}` } };

  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= 20) return { status: 429, body: { error: "The spirit is tired: 20 conjurings an hour. Try the offline spirit." } };
  recent.push(now);
  hits.set(ip, recent);
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) {
    day = d;
    today = 0;
  }
  if (++today > Number(env.POSSESSION_DAILY_CAP ?? 500)) return { status: 429, body: { error: "Today's conjurings are spent. The offline spirit still works." } };

  const model = env.POSSESSION_MODEL ?? DEFAULT_MODEL;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      // Short spells don't need deep thought; low effort cuts replies from ~15 s to a few. Haiku 4.5 has no effort setting.
      ...(model.startsWith("claude-haiku") ? {} : { output_config: { effort: "low" } }),
      system: systemPrompt(board),
      messages: [{ role: "user", content: userPrompt(body) }],
    }),
  });
  if (!res.ok) return { status: 502, body: { error: `The spirit didn't answer (${res.status}).` } };
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = data.content?.find((c) => c.type === "text")?.text ?? "";
  const json = /\{[\s\S]*\}/.exec(text)?.[0];
  try {
    const parsed = JSON.parse(json ?? "") as { title?: string; spell?: string; explanation?: string; reply?: string };
    if (!parsed.spell && parsed.reply) return { status: 200, body: { reply: parsed.reply } };
    if (!parsed.spell) throw new Error("no spell");
    return { status: 200, body: { title: parsed.title ?? "Conjured", spell: parsed.spell, explanation: parsed.explanation ?? "" } };
  } catch {
    return { status: 502, body: { error: "The spirit mumbled (its answer wasn't a spell)." } };
  }
}
