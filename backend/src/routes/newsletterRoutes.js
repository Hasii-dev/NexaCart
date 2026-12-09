import express from "express";
import rateLimit from "express-rate-limit";
import pool from "../config/db.js";

const router = express.Router();
const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Please try again later." },
});

const emailPattern = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

router.post("/subscribe", subscribeLimiter, async (req, res) => {
  const rawEmail = req.body?.email;
  if (typeof rawEmail !== "string") {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }

  const email = rawEmail.trim().toLowerCase();
  if (email.length > 254 || !emailPattern.test(email)) {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }

  try {
    const result = await pool.query(
      `INSERT INTO newsletter_subscribers (email)
       VALUES ($1)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [email],
    );

    if (result.rowCount === 0) {
      return res.status(200).json({
        success: true,
        status: "already_subscribed",
        message: "This email is already subscribed. No email was sent.",
      });
    }

    return res.status(201).json({
      success: true,
      status: "subscribed",
      message: "Thanks for subscribing. Your opt-in is saved; no email was sent.",
    });
  } catch (error) {
    console.error("Newsletter subscription error:", error.message);
    return res.status(500).json({ success: false, message: "We could not save your subscription. Please try again later." });
  }
});

export default router;
