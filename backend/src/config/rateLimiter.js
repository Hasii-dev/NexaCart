
import { DurableObject } from "cloudflare:workers";

export class RateLimiter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);

    this.sql = ctx.storage.sql;

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS rate_limits (
        rate_key TEXT PRIMARY KEY,
        window_start INTEGER NOT NULL,
        request_count INTEGER NOT NULL
      )
    `);
  }

  async fetch(request) {
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    let data;

    try {
      data = await request.json();
    } catch {
      return Response.json({ error: "Invalid request" }, { status: 400 });
    }

    const { key, limit, windowMs } = data;

    if (
      typeof key !== "string" ||
      key.length > 512 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      !Number.isInteger(windowMs) ||
      windowMs < 1
    ) {
      return Response.json({ error: "Invalid rate limit settings" }, { status: 400 });
    }

    const now = Date.now();
    const row = this.sql.exec(
      "SELECT window_start, request_count FROM rate_limits WHERE rate_key = ?",
      key
    ).toArray()[0];

    let windowStart = row?.window_start ?? now;
    let requestCount = row?.request_count ?? 0;

    if (now - windowStart >= windowMs || now < windowStart) {
      windowStart = now;
      requestCount = 0;
    }

    const allowed = requestCount < limit;

    if (allowed) {
      requestCount += 1;
    }

    this.sql.exec(
      `INSERT INTO rate_limits (rate_key, window_start, request_count)
       VALUES (?, ?, ?)
       ON CONFLICT(rate_key) DO UPDATE SET
         window_start = excluded.window_start,
         request_count = excluded.request_count`,
      key,
      windowStart,
      requestCount
    );

    return Response.json({
      allowed,
      remaining: Math.max(0, limit - requestCount),
      resetAt: windowStart + windowMs
    });
  }
}
