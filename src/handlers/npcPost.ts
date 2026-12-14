import { postToDiscordWebhook } from "../discord";
import { updateCharacterSheetState } from "../gas";
import { createLogContext, logStep } from "../logger";
import { Env, NpcPostRequestBody, NpcPostResponse } from "../types";

function formatSystemContent(raw: string, asQuote: boolean): string {
  const trimmed = raw.trim();
  if (!asQuote) return trimmed;
  return trimmed
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `> ${line}` : ">"))
    .join("\n");
}

export async function handleNpcPost(
  body: NpcPostRequestBody,
  env: Env
): Promise<NpcPostResponse> {
  const ctx = createLogContext();
  const speakerType = body.speaker_type || "npc";

  logStep(
    ctx,
    "npc_post_start",
    undefined,
    {
      speaker_type: speakerType,
      channel_id: body.channel_id || "",
      thread_id: body.thread_id || "",
      has_sheet_update: Boolean(body.sheet_update?.enabled),
    },
    `[${ctx.reqId}] START mode=npc_post type=${speakerType}`
  );

  const targetId = (body.thread_id || body.channel_id || "").trim();
  if (!targetId) {
    throw new Error("thread_id または channel_id を指定してください。");
  }

  const username = (body.username || "").trim();
  if (!username) {
    throw new Error("表示名（username）を指定してください。");
  }

  const rawContent = (body.content || "").trim();
  if (!rawContent) {
    throw new Error("発言内容（content）を入力してください。");
  }

  const finalContent =
    speakerType === "system"
      ? formatSystemContent(rawContent, body.format_as_quote !== false)
      : rawContent;

  // 1. Discord Webhook 投稿
  const postStart = Date.now();
  await postToDiscordWebhook({
    webhookUrl: env.DISCORD_WEBHOOK_URL,
    threadId: body.thread_id,
    username,
    avatarUrl: body.avatar_url,
    content: finalContent,
  });
  logStep(
    ctx,
    "post_discord_webhook",
    postStart,
    { speaker_type: speakerType, username },
    `[${ctx.reqId}] post:${username} (${Date.now() - postStart}ms)`
  );

  // 2. 必要に応じてスプレッドシートの状態を同時更新
  let sheetUpdated = false;
  let updatedCharIds: string[] = [];
  let updatedFields: string[] = [];

  const su = body.sheet_update;
  if (su?.enabled) {
    const hasPayload = Boolean(
      (su.current_scene && su.current_scene.trim()) ||
      (su.party_members && su.party_members.trim()) ||
      (su.new_memory_log && su.new_memory_log.trim()) ||
      (su.new_public_summary && su.new_public_summary.trim())
    );

    if (hasPayload) {
      const gasUrl = (body.gas_url || env.GAS_WEBAPP_URL || "").trim();
      const gasStart = Date.now();
      const gasRes = await updateCharacterSheetState(gasUrl, {
        target_all: su.target_all === true,
        char_ids: su.char_ids,
        current_scene: su.current_scene,
        party_members: su.party_members,
        new_memory_log: su.new_memory_log,
        new_public_summary: su.new_public_summary,
        append_mode: true,
      });
      sheetUpdated = true;
      updatedCharIds = gasRes.updated_char_ids || [];
      updatedFields = gasRes.updated_fields || [];

      logStep(
        ctx,
        "update_gas_sheet",
        gasStart,
        {
          updated_char_ids: updatedCharIds,
          updated_fields: updatedFields,
        },
        `[${ctx.reqId}] gas_update chars=${updatedCharIds.join(",")} (${Date.now() - gasStart}ms)`
      );
    }
  }

  logStep(
    ctx,
    "npc_post_done",
    undefined,
    { sheet_updated: sheetUpdated },
    `[${ctx.reqId}] DONE mode=npc_post total=${Date.now() - ctx.startedAt}ms`
  );

  return {
    ok: true,
    mode: "npc_post",
    target_channel_or_thread_id: targetId,
    posted: true,
    sheet_updated: sheetUpdated,
    updated_char_ids: updatedCharIds,
    updated_fields: updatedFields,
  };
}