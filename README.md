# hamap-group-kick

Group chat kick Cloudflare Worker project (TypeScript).

## Flow
1. Receive kick request (\	arget_char\ / \gm_note\ / \limit\ / connection settings)
2. Fetch and format recent Discord messages
3. Send to Dify with GM note
4. Post reply to Discord Webhook

## Connection modes
- \local\ (default fallback): \DEFAULT_DIFY_BASE_URL\
- \	unnel\ (Quick Tunnel): \inputs.tunnel_url\ (\https://\)
- \ps\ (future): \inputs.vps_base_url\ (\https://\)

## Commands
\\\powershell
npm install
npm run typecheck
npx wrangler secret put DIFY_API_KEY
npx wrangler secret put DISCORD_BOT_TOKEN
npx wrangler secret put DISCORD_WEBHOOK_URL
npx wrangler deploy
\\\
