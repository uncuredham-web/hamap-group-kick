export interface CharacterSheetProfile {
  char_id: string;
  char_name: string;
  role_type: string;
  personality: string;
  partner_pc: string;
  current_scene: string;
  party_members: string;
  memory_log: string;
  public_summary: string;
  chat_palette: string;
  avatar_url: string;
}

export interface UpdateCharacterSheetParams {
  char_id?: string;
  char_ids?: string[];
  target_all?: boolean;
  current_scene?: string;
  party_members?: string;
  new_memory_log?: string;
  new_public_summary?: string;
  last_check_result?: string;
  append_mode?: boolean;
}

export interface UpdateCharacterSheetResult {
  ok: boolean;
  updated_char_ids?: string[];
  updated_fields?: string[];
  error?: string;
}

const profileCache = new Map<string, { expiresAt: number; data: CharacterSheetProfile }>();
const CACHE_TTL_MS = 60 * 1000;

export function invalidateProfileCache(gasUrl?: string, charIds?: string[]): void {
  if (!gasUrl || !charIds || charIds.length === 0) {
    profileCache.clear();
    return;
  }
  const base = gasUrl.trim();
  for (const id of charIds) {
    profileCache.delete(`${base}::${id.trim()}`);
  }
}

export async function fetchCharacterSheetProfile(
  gasUrl: string,
  charId: string
): Promise<CharacterSheetProfile | null> {
  const base = (gasUrl || "").trim();
  const id = (charId || "").trim();
  if (!base || !id) return null;

  const cacheKey = `${base}::${id}`;
  const now = Date.now();
  const cached = profileCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const sep = base.includes("?") ? "&" : "?";
  const url = `${base}${sep}char_id=${encodeURIComponent(id)}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    throw new Error(`GASキャラ取得失敗 (${res.status}): ${await res.text()}`);
  }

  const json = (await res.json()) as {
    ok?: boolean;
    data?: Record<string, unknown>;
  };
  if (!json.ok || !json.data) {
    return null;
  }

  const d = json.data;
  const profile: CharacterSheetProfile = {
    char_id: String(d.char_id || id).trim(),
    char_name: String(d.char_name || d.name || id).trim(),
    role_type: String(d.role_type || "").trim(),
    personality: String(d.personality || "").trim(),
    partner_pc: String(d.partner_pc || "").trim(),
    current_scene: String(d.current_scene || "").trim(),
    party_members: String(d.party_members || "").trim(),
    memory_log: String(d.memory_log || "").trim(),
    public_summary: String(d.public_summary || "").trim(),
    chat_palette: String(d.chat_palette || "").trim(),
    avatar_url: String(d.avatar_url || "").trim(),
  };

  profileCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, data: profile });
  return profile;
}

export async function updateCharacterSheetState(
  gasUrl: string,
  params: UpdateCharacterSheetParams
): Promise<UpdateCharacterSheetResult> {
  const base = (gasUrl || "").trim();
  if (!base) {
    throw new Error("GAS_WEBAPP_URL が設定されていません。");
  }

  const res = await fetch(base, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      append_mode: true,
      ...params,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GASシート更新失敗 (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as UpdateCharacterSheetResult;
  if (!json.ok) {
    throw new Error(`GASシート更新エラー: ${json.error || "unknown error"}`);
  }

  if (params.target_all) {
    invalidateProfileCache();
  } else {
    invalidateProfileCache(base, json.updated_char_ids || params.char_ids || (params.char_id ? [params.char_id] : []));
  }

  return json;
}
