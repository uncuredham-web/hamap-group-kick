import { DEFAULT_LOG_LIMIT, resolveDifyBaseUrl } from "../config";
import { callDifyChat } from "../dify";
import { fetchDiscordLogs, postToDiscordWebhook } from "../discord";
import { AiKickRequestBody, AiKickResponse, CharacterKickResult, Env } from "../types";

export async function handleAiKick(
  body: AiKickRequestBody,
  env: Env
): Promise<AiKickResponse> {
  const targetChannelOrThreadId = (body.thread_id || body.channel_id || "").trim();
  if (!targetChannelOrThreadId) {
    throw new Error("thread_id または channel_id を指定してください。");
  }

  if (!Array.isArray(body.targets) || body.targets.length === 0) {
    throw new Error("targets を1件以上指定してください。");
  }

  const difyBaseUrl = resolveDifyBaseUrl(env, body.inputs);
  if (!difyBaseUrl) {
    throw new Error("Difyの接続先URLが解決できませんでした。");
  }

  const logLines = await fetchDiscordLogs(
    targetChannelOrThreadId,
    body.limit ?? DEFAULT_LOG_LIMIT,
    env.DISCORD_BOT_TOKEN
  );

  const partyMembers = Array.isArray(body.party_members) ? body.party_members : [];
  const commonGmNote = body.gm_note || "";
  const extraInputs = body.inputs || {};
  const results: CharacterKickResult[] = [];

  for (const target of body.targets) {
    const { answer, conversationId } = await callDifyChat({
      baseUrl: difyBaseUrl,
      apiKey: env.DIFY_API_KEY,
      target,
      partyMembers,
      chatLogs: logLines.join("\n"),
      commonGmNote,
      extraInputs,
    });

    let posted = false;
    if (answer.length > 0) {
      await postToDiscordWebhook({
        webhookUrl: env.DISCORD_WEBHOOK_URL,
        threadId: body.thread_id,
        username: target.char_name,
        avatarUrl: target.avatar_url,
        content: answer,
      });
      posted = true;

      // 複数キャラ指定時に、直前の発言を次のキャラの会話文脈へ反映
      logLines.push(`${target.char_name}: ${answer}`);
    }

    results.push({
      char_id: target.char_id,
      char_name: target.char_name,
      answer,
      conversation_id: conversationId,
      posted,
    });
  }

  return {
    ok: true,
    mode: "ai_kick",
    target_channel_or_thread_id: targetChannelOrThreadId,
    results,
  };
}