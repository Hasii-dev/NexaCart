
import express from "express";
import pool from "../config/db.js";
import rateLimit from "express-rate-limit";
import customerMiddleware from "../middleware/customerMiddleware.js";

const router = express.Router();
const reviewLimiter = rateLimit({ windowMs: 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { success: false, message: "Please wait before submitting another review." } });

// GET reviews for a specific product
router.get("/:productId", async (req, res) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId < 1) return res.status(400).json({ success: false, message: "Invalid product ID." });

    const result = await pool.query(
      `SELECT * FROM reviews
       WHERE product_id = $1
       ORDER BY created_at DESC`,
      [productId]
    );

    const averageResult = await pool.query(
      `SELECT ROUND(AVG(rating), 1) AS average_rating,
              COUNT(*) AS total_reviews
       FROM reviews
       WHERE product_id = $1`,
      [productId]
    );

    res.json({
      success: true,
      reviews: result.rows,
      averageRating: averageResult.rows[0].average_rating || 0,
      totalReviews: Number(averageResult.rows[0].total_reviews),
    });
  } catch (error) {
    console.error("Fetch reviews error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch reviews.",
    });
  }
});

// POST a new product review
router.post("/", reviewLimiter, customerMiddleware, async (req, res) => {
  try {
    const { product_id, rating, comment } = req.body || {};

    if (
      !Number.isInteger(Number(product_id)) || Number(product_id) < 1 ||
      !Number.isInteger(Number(rating)) ||
      Number(rating) < 1 ||
      Number(rating) > 5 ||
      typeof comment !== "string" || !comment.trim() || comment.trim().length > 3000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid rating and review.",
      });
    }

    const customerResult = await pool.query(
      "SELECT id, name FROM customers WHERE id = $1",
      [req.customer.id]
    );

    if (!customerResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found.",
      });
    }

    const customer = customerResult.rows[0];

    const result = await pool.query(
      `INSERT INTO reviews
       (product_id, customer_id, customer_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        Number(product_id),
        customer.id,
        customer.name,
        Number(rating),
        comment.trim(),
      ]
    );

    res.status(201).json({
      success: true,
      message: "Review submitted successfully!",
      review: result.rows[0],
    });
  } catch (error) {
    console.error("Create review error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to submit review.",
    });
  }
});


// GET average ratings for all products
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id AS product_id,
        COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0) AS average_rating,
        COUNT(r.id)::int AS total_reviews
      FROM products p
      LEFT JOIN reviews r ON p.id = r.product_id
      GROUP BY p.id
      ORDER BY p.id
    `);

    res.json({
      success: true,
      ratings: result.rows,
    });
  } catch (error) {
    console.error("Fetch product ratings error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch product ratings.",
    });
  }
});


export default router;
