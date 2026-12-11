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
  meta?: Record<string, unknown>
): void {
  const now = Date.now();
  const entry: Record<string, unknown> = {
    ts: new Date(now).toISOString(),
    req_id: ctx.reqId,
    step,
    elapsed_ms: now - ctx.startedAt,
  };

  if (typeof stepStartedAt === "number") {
    entry.step_ms = now - stepStartedAt;
  }

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = meta;
  }

  console.log(JSON.stringify(entry));
}