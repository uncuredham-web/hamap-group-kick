import { buildCorsHeaders } from "./config";
import { handleAiKick } from "./handlers/aiKick";
import { AiKickRequestBody, Env } from "./types";

function logEvent(
  level: "info" | "warn" | "error",
  step: string,
  meta?: Record<string, unknown>
): void {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    step,
  };

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = meta;
  }

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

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
    const startedAt = Date.now();
    const cors = buildCorsHeaders(env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST") {
      logEvent("warn", "method_not_allowed", {
        method: request.method,
        path: url.pathname,
        elapsed_ms: Date.now() - startedAt,
      });
      return jsonResponse({ ok: false, error: "Method Not Allowed" }, 405, cors);
    }

    try {
      const body = (await request.json()) as AiKickRequestBody;
      const mode = body.mode || "ai_kick";

      logEvent("info", "request_received", {
        mode,
        path: url.pathname,
        has_thread_id: Boolean(body.thread_id),
        has_channel_id: Boolean(body.channel_id),
        target_count: Array.isArray(body.targets) ? body.targets.length : 0,
      });

      switch (mode) {
        case "ai_kick": {
          const result = await handleAiKick(body, env);
          logEvent("info", "request_completed", {
            mode,
            elapsed_ms: Date.now() - startedAt,
            result_count: result.results.length,
          });
          return jsonResponse(result, 200, cors);
        }
        default: {
          logEvent("warn", "unsupported_mode", {
            mode: String(mode),
            elapsed_ms: Date.now() - startedAt,
          });
          return jsonResponse(
            { ok: false, error: `未対応のmodeです: ${String(mode)}` },
            400,
            cors
          );
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logEvent("error", "request_error", {
        path: url.pathname,
        elapsed_ms: Date.now() - startedAt,
        error: message,
      });
      return jsonResponse({ ok: false, error: message }, 500, cors);
    }
  },
};