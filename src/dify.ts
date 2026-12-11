import { CharacterSheetProfile } from "./gas";
import { ConnectionInputs, TargetCharacter } from "./types";

export interface CallDifyChatParams {
  baseUrl: string;
  apiKey: string;
  target: TargetCharacter;
  characterProfile?: CharacterSheetProfile | null;
  partyMembers: string[];
  chatLogs: string;
  commonGmNote: string;
  extraInputs: ConnectionInputs;
}

export interface CallDifyChatResult {
  answer: string;
  conversationId: string;
}

export async function callDifyChat(params: CallDifyChatParams): Promise<CallDifyChatResult> {
  const {
    baseUrl,
    apiKey,
    target,
    characterProfile,
    partyMembers,
    chatLogs,
    commonGmNote,
    extraInputs,
  } = params;

  const combinedGmNote = [commonGmNote, target.gm_note]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join("\n");

  const resolvedCharName = (characterProfile?.char_name || target.char_name || "").trim();
  const resolvedPartyMembers = (
    characterProfile?.party_members || partyMembers.join("、")
  ).trim();
  const resolvedChatPalette = (
    characterProfile?.chat_palette ||
    (typeof extraInputs.chat_palette === "string" ? extraInputs.chat_palette : "") ||
    ""
  ).trim();

  const payload = {
    inputs: {
      ...extraInputs,
      target_char: target.char_id,
      target_char_name: resolvedCharName,
      role_type: characterProfile?.role_type || "",
      personality: characterProfile?.personality || "",
      partner_pc: characterProfile?.partner_pc || "",
      current_scene: characterProfile?.current_scene || "",
      party_members: resolvedPartyMembers,
      party_member_names: partyMembers.join("、"),
      public_summary: characterProfile?.public_summary || "",
      memory_log: characterProfile?.memory_log || "",
      chat_palette: resolvedChatPalette,
      gm_note: combinedGmNote,
      chat_logs: chatLogs,
    },
    query:
      combinedGmNote ||
      `${resolvedCharName}として、直近の会話の流れを踏まえて自然に発言してください。`,
    response_mode: "blocking",
    conversation_id: target.conversation_id || "",
    user: `trpg-group-${target.char_id}`,
  };

  const endpoint = `${baseUrl}/chat-messages`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Dify呼び出し失敗 (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    answer?: string;
    conversation_id?: string;
  };

  return {
    answer: (data.answer || "").trim(),
    conversationId: data.conversation_id || "",
  };
}