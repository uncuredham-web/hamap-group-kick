export type ConnectionMode = "local" | "tunnel" | "vps";

export interface ConnectionInputs {
  connection_mode?: ConnectionMode;
  tunnel_url?: string;
  vps_base_url?: string;
  gas_url?: string;
  [key: string]: unknown;
}

export interface Env {
  DISCORD_BOT_TOKEN: string;
  DISCORD_WEBHOOK_URL: string;
  DIFY_API_KEY: string;
  DIFY_LOCAL_BASE_URL?: string;
  DIFY_TUNNEL_BASE_URL?: string;
  DIFY_VPS_BASE_URL?: string;
  GAS_WEBAPP_URL?: string;
  CORS_ORIGIN?: string;
}

export interface TargetCharacter {
  char_id: string;
  char_name: string;
  avatar_url?: string;
  gm_note?: string;
  conversation_id?: string;
}

export interface AiKickRequestBody {
  mode?: "ai_kick";
  channel_id?: string;
  thread_id?: string;
  party_members?: string[];
  targets: TargetCharacter[];
  gm_note?: string;
  limit?: number;
  gas_url?: string;
  inputs?: ConnectionInputs;
}

export interface DiscordMessage {
  id: string;
  content: string;
  timestamp: string;
  author: {
    id: string;
    username: string;
    global_name?: string | null;
    bot?: boolean;
  };
}

export interface CharacterKickResult {
  char_id: string;
  char_name: string;
  answer: string;
  conversation_id: string;
  posted: boolean;
}

export interface AiKickResponse {
  ok: true;
  mode: "ai_kick";
  target_channel_or_thread_id: string;
  results: CharacterKickResult[];
}