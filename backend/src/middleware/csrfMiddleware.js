import jwt from "jsonwebtoken";
import crypto from "node:crypto";

const CSRF_HEADER = "x-csrf-token";
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function issueCsrfToken(customerId = null) {
  return jwt.sign(
    {
      purpose: "csrf",
      sub: customerId != null ? String(customerId) : null,
      nonce: crypto.randomBytes(16).toString("hex"),
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: "1h",
    }
  );
}

const isLoginOrRegister = (req) =>
  req.path === "/login" || req.path === "/register" || req.path.endsWith("/login") || req.path.endsWith("/register");

const csrfMiddleware = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();

  const hasBearerAuth = Boolean(
    req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
  );
  if (hasBearerAuth) return next();

  if (isLoginOrRegister(req)) {
    const cookieToken = req.cookies?.csrf_token;
    const headerToken = req.headers[CSRF_HEADER];

    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      !cookieToken.trim() ||
      cookieToken !== headerToken
    ) {
      return res.status(403).json({
        success: false,
        message: "CSRF token required.",
      });
    }

    try {
      const decoded = jwt.verify(headerToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      if (decoded.purpose !== "csrf" || decoded.sub != null) {
        return res.status(403).json({
          success: false,
          message: "Invalid CSRF token.",
        });
      }
      return next();
    } catch {
      return res.status(403).json({
        success: false,
        message: "Invalid or expired CSRF token.",
      });
    }
  }

  const hasCookieAuth = Boolean(req.cookies?.customer_token);
  if (!hasCookieAuth) return next();

  const token = req.headers[CSRF_HEADER];
  if (typeof token !== "string" || !token.trim()) {
    return res.status(403).json({
      success: false,
      message: "CSRF token required.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (decoded.purpose !== "csrf") {
      return res.status(403).json({
        success: false,
        message: "Invalid CSRF token.",
      });
    }

    let customerId = null;
    if (req.cookies?.customer_token) {
      try {
        const session = jwt.verify(req.cookies.customer_token, process.env.JWT_SECRET, {
          algorithms: ["HS256"],
        });
        if (session?.role === "customer" && session?.id) {
          customerId = String(session.id);
        }
      } catch {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired customer session.",
        });
      }
    }

    if (customerId !== null && decoded.sub !== customerId) {
      return res.status(403).json({
        success: false,
        message: "Invalid CSRF token.",
      });
    }

    next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired CSRF token.",
    });
  }
};

export default csrfMiddleware;
export { CSRF_HEADER };
