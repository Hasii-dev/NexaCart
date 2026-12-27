import rateLimit from "express-rate-limit";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import pool from "../config/db.js";
import { sendOtpEmail } from "../config/mailer.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import { issueCsrfToken } from "../middleware/csrfMiddleware.js";

const router = express.Router();

const adminCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };
};

const adminCsrfCookieOptions = () => ({
  ...adminCookieOptions(),
  httpOnly: false,
  maxAge: 60 * 60 * 1000,
});

// Current admin session (cookie-based; used by the frontend route guard)
router.get("/me", adminMiddleware, async (req, res) => {
  try {
    const db = pool;
    const result = await db.query(
      "SELECT id, name, email FROM admin_users WHERE id = $1",
      [req.admin.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found.",
      });
    }
    return res.json({ success: true, admin: result.rows[0] });
  } catch (error) {
    console.error("Admin profile error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error while loading admin profile.",
    });
  }
});

// CSRF token bound to the admin session, for state-changing admin requests
router.get("/csrf-token", adminMiddleware, (req, res) => {
  const token = issueCsrfToken(`admin:${req.admin.id}`);
  res.cookie("admin_csrf_token", token, adminCsrfCookieOptions());
  return res.json({ success: true, csrfToken: token });
});

router.post("/logout", (req, res) => {
  res.clearCookie("admin_token", adminCookieOptions());
  res.clearCookie("admin_csrf_token", adminCsrfCookieOptions());
  return res.json({ success: true, message: "Logged out successfully." });
});


const clientIpKey = (req) =>
  (req.get("x-forwarded-for") || "").split(",")[0].trim() || req.ip;

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: clientIpKey,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// STEP 1: Verify admin password and send OTP
router.post("/login", adminLoginLimiter, async (req, res) => {
  let challengeId;

  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash
       FROM admin_users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const admin = result.rows[0];

    const passwordMatch = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service is unavailable.",
      });
    }

    // Prevent repeatedly requesting OTPs within 60 seconds
    const recentOtp = await pool.query(
      `SELECT created_at
       FROM email_otps
       WHERE email = $1
         AND account_type = 'admin'
         AND purpose = 'login'
       ORDER BY created_at DESC
       LIMIT 1`,
      [normalizedEmail]
    );

    if (recentOtp.rows.length > 0) {
      const elapsed =
        Date.now() - new Date(recentOtp.rows[0].created_at).getTime();

      if (elapsed < 60000) {
        return res.status(429).json({
          success: false,
          message: "Please wait 60 seconds before requesting another OTP.",
        });
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

    challengeId = crypto.randomUUID();

    await pool.query(
      `INSERT INTO email_otps
       (challenge_id, email, account_type, purpose, otp_hash, expires_at)
       VALUES ($1, $2, 'admin', 'login', $3, NOW() + INTERVAL '5 minutes')`,
      [challengeId, normalizedEmail, otpHash]
    );

    try {
      await sendOtpEmail(normalizedEmail, otp, "Admin");
    } catch (emailError) {
      await pool.query(
        "DELETE FROM email_otps WHERE challenge_id = $1",
        [challengeId]
      );

      const diag = emailError.otpEmailDiagnostics || {};
      console.error("Admin OTP email error:", JSON.stringify(diag));

      // Names/reason only (never values) so the admin can fix config.
      const detail = diag.missingEnv?.length
        ? ` Missing in Cloudflare: ${diag.missingEnv.join(", ")}.`
        : diag.reason
          ? ` Provider: ${diag.provider || "email"} ${diag.status || ""} ${diag.reason}.`
          : "";

      return res.status(500).json({
        success: false,
        message: `Could not send verification email.${detail}`,
      });
    }

    return res.status(200).json({
      success: true,
      otpRequired: true,
      challengeId,
      message: "Verification code sent to your admin email.",
    });
  } catch (error) {
    console.error("Admin login error:", error.message);

    if (challengeId) {
      await pool.query(
        "DELETE FROM email_otps WHERE challenge_id = $1",
        [challengeId]
      ).catch(() => {});
    }

    return res.status(500).json({
      success: false,
      message: "Server error during admin login.",
    });
  }
});

// STEP 2: Verify OTP and issue admin JWT
const adminOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: clientIpKey,
  message: {
    success: false,
    message: "Too many verification attempts. Please try again after 15 minutes.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/verify-otp", adminOtpLimiter, async (req, res) => {
  try {
    const { challengeId, otp } = req.body || {};

    if (
      typeof challengeId !== "string" ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid challenge ID and six-digit OTP are required.",
      });
    }

    const result = await pool.query(
      `SELECT id, email, otp_hash, attempts
       FROM email_otps
       WHERE challenge_id = $1
         AND account_type = 'admin'
         AND purpose = 'login'
         AND consumed_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [challengeId]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP is invalid or expired. Please log in again.",
      });
    }

    const otpRecord = result.rows[0];

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect OTP attempts. Please log in again.",
      });
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    const storedBuffer = Buffer.from(otpRecord.otp_hash, "hex");
    const submittedBuffer = Buffer.from(submittedHash, "hex");

    const isValid =
      storedBuffer.length === submittedBuffer.length &&
      crypto.timingSafeEqual(storedBuffer, submittedBuffer);

    if (!isValid) {
      await pool.query(
        "UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1 AND attempts < 5",
        [otpRecord.id]
      );

      return res.status(401).json({
        success: false,
        message: "Incorrect OTP. Please try again.",
      });
    }

    // Consume OTP so it cannot be reused
    const consumed = await pool.query(
      `UPDATE email_otps
       SET consumed_at = NOW()
       WHERE id = $1
         AND consumed_at IS NULL
         AND expires_at > NOW()
         AND attempts < 5
       RETURNING id`,
      [otpRecord.id]
    );

    if (consumed.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP is invalid or expired. Please log in again.",
      });
    }

    const adminResult = await pool.query(
      `SELECT id, name, email
       FROM admin_users
       WHERE email = $1`,
      [otpRecord.email]
    );

    if (adminResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Admin account not found.",
      });
    }

    const admin = adminResult.rows[0];

    const token = jwt.sign(
      {
        id: admin.id,
        email: admin.email,
        role: "admin",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
        algorithm: "HS256",
      }
    );

    // HttpOnly cookie: JS cannot read the admin token, so XSS cannot steal it.
    res.cookie("admin_token", token, {
      ...adminCookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    });
    const csrfToken = issueCsrfToken(`admin:${admin.id}`);
    res.cookie("admin_csrf_token", csrfToken, adminCsrfCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Admin login successful!",
      csrfToken,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error("Admin OTP verification error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error during OTP verification.",
    });
  }
});

export default router;
