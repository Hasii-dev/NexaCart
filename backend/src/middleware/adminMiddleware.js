import jwt from "jsonwebtoken";

function adminMiddleware(req, res, next) {
  try {
    // Primary: HttpOnly cookie set at OTP verification (not readable by JS,
    // so an XSS bug cannot steal the admin session token).
    let token = req.cookies?.admin_token;

    // Fallback: Bearer header for API clients / transition only. The login
    // endpoint no longer returns the token in JSON, so browsers never see it.
    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied. Admin session required.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      !decoded ||
      typeof decoded !== "object" ||
      decoded.role !== "admin" ||
      !decoded.id
    ) {
      return res.status(403).json({
        success: false,
        message: "Admin access only.",
      });
    }

    req.admin = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired admin session.",
    });
  }
}

export default adminMiddleware;
