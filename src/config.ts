import { ConnectionInputs, Env } from "./types";

export const DEFAULT_LOG_LIMIT = 30;
export const MAX_LOG_LIMIT = 100;
export const DEFAULT_LOCAL_DIFY_BASE_URL = "http://localhost/v1";

export function resolveDifyBaseUrl(env: Env, inputs?: ConnectionInputs): string {
  const mode = inputs?.connection_mode || "local";

  if (mode === "tunnel") {
    return (inputs?.tunnel_url || env.DIFY_TUNNEL_BASE_URL || "").trim().replace(/\/+$/, "");
  }

  if (mode === "vps") {
    return (inputs?.vps_base_url || env.DIFY_VPS_BASE_URL || "").trim().replace(/\/+$/, "");
  }

  return (env.DIFY_LOCAL_BASE_URL || DEFAULT_LOCAL_DIFY_BASE_URL).trim().replace(/\/+$/, "");
}

export function buildCorsHeaders(env: Env): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": env.CORS_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}