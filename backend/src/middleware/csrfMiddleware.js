import jwt from "jsonwebtoken";
import crypto from "node:crypto";

const CSRF_HEADER = "x-csrf-token";
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

// Subject is the customer id for customer sessions, or "admin:<id>" for
// admin sessions, so a CSRF token is bound to one authenticated identity.
export function issueCsrfToken(subject = null) {
  return jwt.sign(
    {
      purpose: "csrf",
      sub: subject != null ? String(subject) : null,
      nonce: crypto.randomBytes(16).toString("hex"),
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: "1h",
    }
  );
}

const isCustomerLoginOrRegister = (req) => {
  const url = (req.originalUrl || "").split("?")[0];
  return (
    url.startsWith("/api/customer/") &&
    (url.endsWith("/login") || url.endsWith("/register"))
  );
};

// Admin cookie auth needs CSRF only on admin mutation routes. Public routes
// (guest checkout, newsletter, reviews) must not break just because an admin
// cookie happens to be present in the same browser.
const isAdminMutationRoute = (req) => {
  const url = (req.originalUrl || "").split("?")[0];
  return (
    url.startsWith("/api/products") ||
    url.startsWith("/api/sales") ||
    url === "/api/admin/logout" ||
    /^\/api\/orders\/[^/]+\/status$/.test(url)
  );
};

function sessionSubject(cookieToken, role, prefix) {
  try {
    const session = jwt.verify(cookieToken, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (session?.role === role && session?.id) {
      return `${prefix}${session.id}`;
    }
  } catch {
    return undefined; // present but invalid/expired
  }
  return undefined;
}

const csrfMiddleware = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();

  const hasBearerAuth = Boolean(
    req.headers.authorization && req.headers.authorization.startsWith("Bearer ")
  );
  if (hasBearerAuth) return next();

  if (isCustomerLoginOrRegister(req)) {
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

  const subjects = [];
  if (req.cookies?.customer_token) {
    const subject = sessionSubject(req.cookies.customer_token, "customer", "");
    if (subject === undefined) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired customer session.",
      });
    }
    subjects.push(subject);
  }
  if (req.cookies?.admin_token && isAdminMutationRoute(req)) {
    const subject = sessionSubject(req.cookies.admin_token, "admin", "admin:");
    if (subject === undefined) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired admin session.",
      });
    }
    subjects.push(subject);
  }

  if (subjects.length === 0) return next();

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

    if (decoded.purpose !== "csrf" || !subjects.includes(decoded.sub)) {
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
