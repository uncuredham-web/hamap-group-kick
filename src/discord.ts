import { MAX_LOG_LIMIT } from "./config";
import { DiscordMessage } from "./types";

export async function fetchDiscordLogs(
  targetId: string,
  limit: number,
  botToken: string
): Promise<string[]> {
  const clampedLimit = Math.min(Math.max(Math.floor(limit), 1), MAX_LOG_LIMIT);
  const url = `https://discord.com/api/v10/channels/${targetId}/messages?limit=${clampedLimit}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bot ${botToken}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Discordログ取得失敗 (${res.status}): ${errText}`);
  }

  const messages = (await res.json()) as DiscordMessage[];

  // Discord APIは新しい順で返すため、古い順（時系列）に並べ替えて整形
  return messages
    .reverse()
    .filter((msg) => typeof msg.content === "string" && msg.content.trim().length > 0)
    .map((msg) => {
      const speaker = msg.author.global_name || msg.author.username;
      return `${speaker}: ${msg.content.trim()}`;
    });
}

export async function postToDiscordWebhook(params: {
  webhookUrl: string;
  threadId?: string;
  username: string;
  avatarUrl?: string;
  content: string;
}): Promise<void> {
  const url = new URL(params.webhookUrl);
  if (params.threadId) {
    url.searchParams.set("thread_id", params.threadId);
  }

  const payload: Record<string, string> = {
    content: params.content,
    username: params.username,
  };

  if (params.avatarUrl && params.avatarUrl.trim().length > 0) {
    payload.avatar_url = params.avatarUrl.trim();
  }

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Discord Webhook投稿失敗 (${res.status}): ${errText}`);
  }
}