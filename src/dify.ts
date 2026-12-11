import { ConnectionInputs, TargetCharacter } from "./types";

export interface CallDifyChatParams {
  baseUrl: string;
  apiKey: string;
  target: TargetCharacter;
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
    partyMembers,
    chatLogs,
    commonGmNote,
    extraInputs,
  } = params;

  const combinedGmNote = [commonGmNote, target.gm_note]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join("\n");

  const payload = {
    inputs: {
      ...extraInputs,
      target_char: target.char_id,
      target_char_name: target.char_name,
      party_members: partyMembers.join("、"),
      gm_note: combinedGmNote,
      chat_logs: chatLogs,
    },
    query:
      combinedGmNote ||
      `${target.char_name}として、直近の会話の流れを踏まえて自然に発言してください。`,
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