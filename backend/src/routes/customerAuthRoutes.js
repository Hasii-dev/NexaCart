import customerMiddleware from "../middleware/customerMiddleware.js";
import { issueCsrfToken } from "../middleware/csrfMiddleware.js";
import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { sendOtpEmail, logOtpEmailError } from "../config/mailer.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

router.post("/logout", (req, res) => {
  const isProduction = process.env.NODE_ENV === "production";
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  };

  res.clearCookie("customer_token", cookieOptions);
  res.clearCookie("csrf_token", {
    httpOnly: false,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  });

  return res.json({ success: true, message: "Logged out successfully." });
});

router.get("/csrf-token", (req, res) => {
  let customerId = null;
  if (req.cookies?.customer_token) {
    try {
      const decoded = jwt.verify(req.cookies.customer_token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      if (decoded?.role === "customer" && decoded?.id) customerId = decoded.id;
    } catch {
      customerId = null;
    }
  }
  const token = issueCsrfToken(customerId);
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie("csrf_token", token, {
    httpOnly: false,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
    maxAge: 60 * 60 * 1000,
  });
  return res.json({ success: true, csrfToken: token });
});
const customerAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many verification attempts. Please try again later." },
});

router.get("/me", customerMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, is_verified FROM customers WHERE id = $1",
      [req.customer.id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: "Customer account not found." });
    return res.json({ success: true, customer: result.rows[0] });
  } catch (error) {
    console.error("Customer profile error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load your profile." });
  }
});

router.put("/me", customerMiddleware, async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 100) return res.status(400).json({ success: false, message: "Name must be between 1 and 100 characters." });
  try {
    const result = await pool.query(
      "UPDATE customers SET name = $1 WHERE id = $2 RETURNING id, name, email, is_verified",
      [name, req.customer.id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: "Customer account not found." });
    return res.json({ success: true, customer: result.rows[0] });
  } catch (error) {
    console.error("Customer profile update error:", error.message);
    return res.status(500).json({ success: false, message: "Could not update your profile." });
  }
});

// CUSTOMER REGISTRATION
router.post("/register", customerAuthLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() || name.trim().length > 100 ||
      !email.trim() ||
      password.length < 8 || password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, valid email and password (at least 8 characters) are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const existing = await pool.query(
      "SELECT id, is_verified FROM customers WHERE email = $1",
      [normalizedEmail]
    );

    if (existing.rows.length > 0 && existing.rows[0].is_verified) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists. Please log in.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const customerResult = await pool.query(
      `INSERT INTO customers (name, email, password_hash, is_verified)
       VALUES ($1, $2, $3, FALSE)
       ON CONFLICT (email)
       DO UPDATE SET name = EXCLUDED.name,
                     password_hash = EXCLUDED.password_hash
       WHERE customers.is_verified = FALSE
       RETURNING id`,
      [name.trim(), normalizedEmail, passwordHash]
    );

    if (customerResult.rows.length === 0) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered.",
      });
    }

    // Enforce 60-second OTP resend cooldown
    const recentOtp = await pool.query(
      `SELECT created_at FROM email_otps
       WHERE email = $1
         AND account_type = 'customer'
         AND purpose = 'register'
       ORDER BY created_at DESC LIMIT 1`,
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
    const challengeId = crypto.randomUUID();

    await pool.query(
      `INSERT INTO email_otps
       (challenge_id, email, account_type, purpose, otp_hash, expires_at)
       VALUES ($1, $2, 'customer', 'register', $3, NOW() + INTERVAL '5 minutes')`,
      [challengeId, normalizedEmail, otpHash]
    );

    try {
      await sendOtpEmail(normalizedEmail, otp, name.trim());
    } catch (emailError) {
      await pool.query(
        "DELETE FROM email_otps WHERE challenge_id = $1",
        [challengeId]
      );

      logOtpEmailError("Customer registration OTP email error", emailError);

      return res.status(500).json({
        success: false,
        message: "Could not send verification email. Please try again.",
      });
    }

    return res.status(201).json({
      success: true,
      otpRequired: true,
      challengeId,
      message: "Verification code sent to your email.",
    });
  } catch (error) {
    logOtpEmailError("Customer registration error", error);

    return res.status(500).json({
      success: false,
      message: "Server error during registration.",
    });
  }
});

// CUSTOMER LOGIN
router.post("/login", customerAuthLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password || password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, name, email, password_hash, is_verified
       FROM customers WHERE email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const customer = result.rows[0];

    const passwordMatch = await bcrypt.compare(
      password,
      customer.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!customer.is_verified) {
      return res.status(403).json({
        success: false,
        message: "Please complete email verification by registering again.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service is unavailable.",
      });
    }

    const recentOtp = await pool.query(
      `SELECT created_at FROM email_otps
       WHERE email = $1
         AND account_type = 'customer'
         AND purpose = 'login'
       ORDER BY created_at DESC LIMIT 1`,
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
    const challengeId = crypto.randomUUID();

    await pool.query(
      `INSERT INTO email_otps
       (challenge_id, email, account_type, purpose, otp_hash, expires_at)
       VALUES ($1, $2, 'customer', 'login', $3, NOW() + INTERVAL '5 minutes')`,
      [challengeId, normalizedEmail, otpHash]
    );

    try {
      await sendOtpEmail(normalizedEmail, otp, customer.name);
    } catch (emailError) {
      await pool.query(
        "DELETE FROM email_otps WHERE challenge_id = $1",
        [challengeId]
      );

      logOtpEmailError("Customer login OTP email error", emailError);

      return res.status(500).json({
        success: false,
        message: "Could not send verification email. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      otpRequired: true,
      challengeId,
      message: "Verification code sent to your email.",
    });
  } catch (error) {
    logOtpEmailError("Customer login error", error);

    return res.status(500).json({
      success: false,
      message: "Server error during login.",
    });
  }
});

// VERIFY CUSTOMER OTP
router.post("/verify-otp", customerAuthLimiter, async (req, res) => {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ success: false, message: "Authentication service is unavailable." });
    }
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
      `SELECT id, email, purpose, otp_hash, attempts
       FROM email_otps
       WHERE challenge_id = $1
         AND account_type = 'customer'
         AND consumed_at IS NULL
         AND expires_at > NOW()
       LIMIT 1`,
      [challengeId]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP is invalid or expired. Please try again.",
      });
    }

    const otpRecord = result.rows[0];

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new OTP.",
      });
    }

    const submittedHash = crypto.createHash("sha256").update(otp).digest("hex");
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
        message: "OTP is invalid or expired.",
      });
    }

    const customerResult = await pool.query(
      `SELECT id, name, email
       FROM customers WHERE email = $1`,
      [otpRecord.email]
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found.",
      });
    }

    const customer = customerResult.rows[0];

    if (otpRecord.purpose === "register") {
      await pool.query(
        "UPDATE customers SET is_verified = TRUE WHERE id = $1",
        [customer.id]
      );
    }

    const token = jwt.sign(
      {
        id: customer.id,
        email: customer.email,
        role: "customer",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
        algorithm: "HS256",
      }
    );

    const isProduction = process.env.NODE_ENV === "production";
    res.cookie("customer_token", token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      path: "/",
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Customer verification successful!",
      token,
      customer,
    });
  } catch (error) {
    console.error("Customer OTP verification error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error during OTP verification.",
    });
  }
});

export default router;
