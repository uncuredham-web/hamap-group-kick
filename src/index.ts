import { buildCorsHeaders } from "./config";
import { handleAiKick } from "./handlers/aiKick";
import { handleNpcPost } from "./handlers/npcPost";
import { AiKickRequestBody, Env, NpcPostRequestBody, WorkerRequestBody } from "./types";

function logEvent(
  level: "info" | "warn" | "error",
  step: string,
  meta?: Record<string, unknown>,
  summary?: string
): void {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    step,
  };

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = meta;
  }

  const msg = summary || step;
  const detail = JSON.stringify(entry);

  if (level === "error") {
    console.error(msg, detail);
  } else if (level === "warn") {
    console.warn(msg, detail);
  } else {
    console.log(msg, detail);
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
      const elapsedMs = Date.now() - startedAt;
      logEvent(
        "warn",
        "method_not_allowed",
        {
          method: request.method,
          path: url.pathname,
          elapsed_ms: elapsedMs,
        },
        `405 Method Not Allowed (${request.method} ${url.pathname}, ${elapsedMs}ms)`
      );
      return jsonResponse({ ok: false, error: "Method Not Allowed" }, 405, cors);
    }

    try {
      const body = (await request.json()) as WorkerRequestBody;
      const mode = body.mode || "ai_kick";
      const targetCount =
        mode === "ai_kick" && Array.isArray((body as AiKickRequestBody).targets)
          ? (body as AiKickRequestBody).targets.length
          : 0;

      logEvent(
        "info",
        "request_received",
        {
          mode,
          path: url.pathname,
          has_thread_id: Boolean(body.thread_id),
          has_channel_id: Boolean(body.channel_id),
          target_count: targetCount,
        },
        `REQ mode=${mode} targets=${targetCount} path=${url.pathname}`
      );

      switch (mode) {
        case "ai_kick": {
          const result = await handleAiKick(body as AiKickRequestBody, env);
          const elapsedMs = Date.now() - startedAt;
          logEvent(
            "info",
            "request_completed",
            {
              mode,
              elapsed_ms: elapsedMs,
              result_count: result.results.length,
            },
            `RES 200 mode=${mode} results=${result.results.length} (${elapsedMs}ms)`
          );
          return jsonResponse(result, 200, cors);
        }
        case "npc_post": {
          const result = await handleNpcPost(body as NpcPostRequestBody, env);
          const elapsedMs = Date.now() - startedAt;
          logEvent(
            "info",
            "request_completed",
            {
              mode,
              elapsed_ms: elapsedMs,
              sheet_updated: result.sheet_updated,
            },
            `RES 200 mode=${mode} sheet_updated=${result.sheet_updated} (${elapsedMs}ms)`
          );
          return jsonResponse(result, 200, cors);
        }
        default: {
          const elapsedMs = Date.now() - startedAt;
          logEvent(
            "warn",
            "unsupported_mode",
            {
              mode: String(mode),
              elapsed_ms: elapsedMs,
            },
            `RES 400 unsupported mode=${String(mode)} (${elapsedMs}ms)`
          );
          return jsonResponse(
            { ok: false, error: `未対応のmodeです: ${String(mode)}` },
            400,
            cors
          );
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const elapsedMs = Date.now() - startedAt;
      logEvent(
        "error",
        "request_error",
        {
          path: url.pathname,
          elapsed_ms: elapsedMs,
          error: message,
        },
        `ERR 500 ${message} (${elapsedMs}ms)`
      );
      return jsonResponse({ ok: false, error: message }, 500, cors);
    }
  },
};
