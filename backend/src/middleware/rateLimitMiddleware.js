
import rateLimit from "express-rate-limit";

export function createRateLimiter({
  name,
  windowMs,
  limit,
  message,
}) {
  let nodeLimiter;

  return async (req, res, next) => {
    // Preserve the existing Node.js rate limiter.
    if (req.app.locals.isCloudflareWorker !== true) {
      nodeLimiter ??= rateLimit({
        windowMs,
        limit,
        message: {
          success: false,
          message,
        },
        standardHeaders: "draft-8",
        legacyHeaders: false,
      });

      return nodeLimiter(req, res, next);
    }

    // Cloudflare Worker: use the persistent Durable Object.
    try {
      const namespace = req.app.locals.rateLimiterNamespace;

      if (!namespace) {
        throw new Error("Rate limiter binding is unavailable");
      }

      // Requests arrive via the Vercel rewrite, so CF-Connecting-IP is a
      // shared Vercel egress IP. X-Forwarded-For carries the real client.
      const clientIp =
        (req.get("x-forwarded-for") || "").split(",")[0].trim() ||
        req.get("CF-Connecting-IP") ||
        req.ip ||
        req.socket?.remoteAddress ||
        "unknown";

      const id = namespace.idFromName(`client:${clientIp}`);
      const stub = namespace.get(id);

      const response = await stub.fetch(
        "https://rate-limiter.internal/check",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            key: name,
            limit,
            windowMs,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Rate limiter service failed");
      }

      const result = await response.json();

      res.setHeader("RateLimit-Limit", String(limit));
      res.setHeader("RateLimit-Remaining", String(result.remaining));
      res.setHeader(
        "RateLimit-Reset",
        String(Math.ceil(result.resetAt / 1000))
      );

      if (!result.allowed) {
        res.setHeader(
          "Retry-After",
          String(Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)))
        );

        return res.status(429).json({
          success: false,
          message,
        });
      }

      return next();
    } catch (error) {
      console.error("Rate limiter error:", error);

      // Fail closed: never bypass protection if the service fails.
      return res.status(503).json({
        success: false,
        message: "Security service temporarily unavailable. Please try again.",
      });
    }
  };
}
