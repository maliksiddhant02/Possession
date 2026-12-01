// Vite dev-server plugin: serves /api/conjure locally with the same handler the Vercel function
// uses, reading ANTHROPIC_API_KEY from .env. The key stays on the server.

import type { Plugin } from "vite";
import { conjureStatus, handleConjure, type ConjureEnv } from "../core/src/spirits/server.ts";

export function conjurePlugin(env: ConjureEnv): Plugin {
  return {
    name: "possession-conjure",
    configureServer(server) {
      server.middlewares.use("/api/conjure", async (req, res) => {
        const send = (r: { status: number; body: unknown }) => {
          res.statusCode = r.status;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(r.body));
        };
        if (req.method === "GET") return send(conjureStatus(env));
        let raw = "";
        for await (const chunk of req) raw += chunk;
        let body: unknown = null;
        try {
          body = JSON.parse(raw);
        } catch {
          /* handled below */
        }
        send(await handleConjure(body, env, req.socket.remoteAddress ?? "local"));
      });
    },
  };
}
