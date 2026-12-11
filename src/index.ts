import { buildCorsHeaders } from "./config";
import { handleAiKick } from "./handlers/aiKick";
import { AiKickRequestBody, Env } from "./types";

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = buildCorsHeaders(env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST") {
      return jsonResponse({ ok: false, error: "Method Not Allowed" }, 405, cors);
    }

    try {
      const body = (await request.json()) as AiKickRequestBody;
      const mode = body.mode || "ai_kick";

      switch (mode) {
        case "ai_kick": {
          const result = await handleAiKick(body, env);
          return jsonResponse(result, 200, cors);
        }
        default: {
          return jsonResponse(
            { ok: false, error: `未対応のmodeです: ${String(mode)}` },
            400,
            cors
          );
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return jsonResponse({ ok: false, error: message }, 500, cors);
    }
  },
};