export interface LogContext {
  reqId: string;
  startedAt: number;
}

export function createLogContext(): LogContext {
  return {
    reqId: crypto.randomUUID().slice(0, 8),
    startedAt: Date.now(),
  };
}

export function logStep(
  ctx: LogContext,
  step: string,
  stepStartedAt?: number,
  meta?: Record<string, unknown>,
  summary?: string
): void {
  const now = Date.now();
  const elapsedMs = now - ctx.startedAt;
  const stepMs = typeof stepStartedAt === "number" ? now - stepStartedAt : undefined;

  const entry: Record<string, unknown> = {
    ts: new Date(now).toISOString(),
    req_id: ctx.reqId,
    step,
    elapsed_ms: elapsedMs,
  };

  if (typeof stepMs === "number") {
    entry.step_ms = stepMs;
  }

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = meta;
  }

  const timingText = typeof stepMs === "number" ? ` (${stepMs}ms / total ${elapsedMs}ms)` : ` (total ${elapsedMs}ms)`;
  const headText = summary || `[${ctx.reqId}] ${step}${timingText}`;

  console.log(headText, JSON.stringify(entry));
}