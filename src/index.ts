export interface Env {
  DEFAULT_CONNECTION_MODE?: string;
  DEFAULT_DIFY_BASE_URL?: string;
  DEFAULT_LOG_LIMIT?: string;
  DIFY_API_KEY?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_WEBHOOK_URL?: string;
}

interface ConnectionInputs {
  connection_mode?: string;
  tunnel_url?: string;
  vps_base_url?: string;
  [key: string]: unknown;
}

interface KickRequestBody {
  target_char?: string;
  gm_note?: string;
  limit?: number;
  inputs?: ConnectionInputs;
  [key: string]: unknown;
}

function jsonResponse(data: unknown, status = 200, corsHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders,
    },
  });
}

function resolveDifyBaseUrl(inputs: ConnectionInputs | undefined, env: Env): string {
  const defaultBase = (env.DEFAULT_DIFY_BASE_URL || "http://localhost/v1")
    .trim()
    .replace(/\/+$/, "");
  const mode = typeof inputs?.connection_mode === "string" ? inputs.connection_mode.trim() : "";
  const tunnelUrl = typeof inputs?.tunnel_url === "string" ? inputs.tunnel_url.trim().replace(/\/+$/, "") : "";
  const vpsUrl = typeof inputs?.vps_base_url === "string" ? inputs.vps_base_url.trim().replace(/\/+$/, "") : "";

  if (mode === "tunnel" && tunnelUrl) {
    const parsed = new URL(tunnelUrl);
    if (parsed.protocol !== "https:") {
      throw new Error("tunnel_url must use https:");
    }
    return ${parsed.origin};
  }

  if (mode === "vps" && vpsUrl) {
    const parsed = new URL(vpsUrl);
    if (parsed.protocol !== "https:") {
      throw new Error("vps_base_url must use https:");
    }
    return ${parsed.origin};
  }

  return defaultBase;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders: Record<string, string> = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === "GET") {
      return jsonResponse({ ok: true, service: "hamap-group-kick" }, 200, corsHeaders);
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method Not Allowed" }, 405, corsHeaders);
    }

    let body: KickRequestBody;
    try {
      body = (await request.json()) as KickRequestBody;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400, corsHeaders);
    }

    try {
      const inputs = body?.inputs && typeof body.inputs === "object" ? body.inputs : undefined;
      const difyBaseUrl = resolveDifyBaseUrl(inputs, env);

      // TODO:
      // 1. Fetch recent logs from Discord REST API and format them
      // 2. Send gm_note / target_char / recent logs to Dify
      // 3. Post Dify response to Discord Webhook

      return jsonResponse(
        {
          ok: true,
          status: "scaffold_ready",
          resolved_dify_base_url: difyBaseUrl,
          target_char: typeof body.target_char === "string" ? body.target_char : "",
          has_gm_note: Boolean(body.gm_note),
          limit: Number(body.limit) || Number(env.DEFAULT_LOG_LIMIT) || 15,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        {
          error: "Kick processing failed",
          detail: err instanceof Error ? err.message : String(err),
        },
        400,
        corsHeaders
      );
    }
  },
};
