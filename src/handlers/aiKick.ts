import { DEFAULT_LOG_LIMIT, resolveDifyBaseUrl } from "../config";
import { callDifyChat } from "../dify";
import { fetchDiscordLogs, postToDiscordWebhook } from "../discord";
import { fetchCharacterSheetProfile } from "../gas";
import { createLogContext, logStep } from "../logger";
import { AiKickRequestBody, AiKickResponse, CharacterKickResult, Env } from "../types";

export async function handleAiKick(
  body: AiKickRequestBody,
  env: Env
): Promise<AiKickResponse> {
  const ctx = createLogContext();
  const targetCount = Array.isArray(body.targets) ? body.targets.length : 0;
  const connectionMode = body.inputs?.connection_mode || "local";

  logStep(
    ctx,
    "ai_kick_start",
    undefined,
    {
      channel_id: body.channel_id || "",
      thread_id: body.thread_id || "",
      target_count: targetCount,
      connection_mode: connectionMode,
    },
    `[${ctx.reqId}] START mode=ai_kick targets=${targetCount} conn=${connectionMode}`
  );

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

  const gasUrl = (body.gas_url || body.inputs?.gas_url || env.GAS_WEBAPP_URL || "").trim();

  const logFetchStart = Date.now();
  const logLines = await fetchDiscordLogs(
    targetChannelOrThreadId,
    body.limit ?? DEFAULT_LOG_LIMIT,
    env.DISCORD_BOT_TOKEN
  );
  logStep(
    ctx,
    "fetch_discord_logs",
    logFetchStart,
    { log_count: logLines.length },
    `[${ctx.reqId}] logs=${logLines.length}件 (${Date.now() - logFetchStart}ms)`
  );

  const partyMembers = Array.isArray(body.party_members) ? body.party_members : [];
  const commonGmNote = body.gm_note || "";
  const extraInputs = body.inputs || {};
  const results: CharacterKickResult[] = [];

  for (const target of body.targets) {
    const gasStart = Date.now();
    const characterProfile = gasUrl
      ? await fetchCharacterSheetProfile(gasUrl, target.char_id)
      : null;
    const found = Boolean(characterProfile);
    logStep(
      ctx,
      "fetch_gas_profile",
      gasStart,
      { char_id: target.char_id, found },
      `[${ctx.reqId}] gas:${target.char_id} found=${found} (${Date.now() - gasStart}ms)`
    );

    const resolvedCharName = (characterProfile?.char_name || target.char_name).trim();
    const resolvedAvatarUrl = (target.avatar_url || characterProfile?.avatar_url || "").trim();

    const difyStart = Date.now();
    const { answer, conversationId } = await callDifyChat({
      baseUrl: difyBaseUrl,
      apiKey: env.DIFY_API_KEY,
      target,
      characterProfile,
      partyMembers,
      chatLogs: logLines.join("\n"),
      commonGmNote,
      extraInputs,
    });
    logStep(
      ctx,
      "call_dify_chat",
      difyStart,
      {
        char_id: target.char_id,
        answer_len: answer.length,
        conversation_id: conversationId,
      },
      `[${ctx.reqId}] dify:${target.char_id} len=${answer.length} (${Date.now() - difyStart}ms)`
    );

    let posted = false;
    if (answer.length > 0) {
      const postStart = Date.now();
      await postToDiscordWebhook({
        webhookUrl: env.DISCORD_WEBHOOK_URL,
        threadId: body.thread_id,
        username: resolvedCharName,
        avatarUrl: resolvedAvatarUrl,
        content: answer,
      });
      posted = true;
      logStep(
        ctx,
        "post_discord_webhook",
        postStart,
        { char_id: target.char_id, posted },
        `[${ctx.reqId}] post:${target.char_id} posted=${posted} (${Date.now() - postStart}ms)`
      );

      logLines.push(`${resolvedCharName}: ${answer}`);
    }

    results.push({
      char_id: target.char_id,
      char_name: resolvedCharName,
      answer,
      conversation_id: conversationId,
      posted,
    });
  }

  logStep(
    ctx,
    "ai_kick_done",
    undefined,
    { result_count: results.length },
    `[${ctx.reqId}] DONE count=${results.length} total=${Date.now() - ctx.startedAt}ms`
  );

  return {
    ok: true,
    mode: "ai_kick",
    target_channel_or_thread_id: targetChannelOrThreadId,
    results,
  };
}