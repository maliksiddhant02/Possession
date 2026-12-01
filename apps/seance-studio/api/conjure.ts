// Vercel function: the online spirit. The API key lives in the project's environment variables.
import { conjureStatus, handleConjure } from "../../../packages/core/src/spirits/server.ts";

export function GET(): Response {
  const r = conjureStatus(process.env);
  return Response.json(r.body, { status: r.status });
}

export async function POST(req: Request): Promise<Response> {
  const body = await req.json().catch(() => null);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  const r = await handleConjure(body, process.env, ip);
  return Response.json(r.body, { status: r.status });
}
