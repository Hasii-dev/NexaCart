import express from "express";
import pool from "../config/db.js";
import customerMiddleware from "../middleware/customerMiddleware.js";
import { activeSaleJoin, saleDiscountAmountExpression, salePriceExpression } from "../config/salePricing.js";

const router = express.Router();
const maxRecentlyViewed = 8;

router.post("/", customerMiddleware, async (req, res) => {
  const productId = Number(req.body?.product_id);
  if (!Number.isSafeInteger(productId) || productId < 1) {
    return res.status(400).json({ success: false, message: "A valid product_id is required." });
  }

  try {
    const result = await pool.query(
      `INSERT INTO customer_recently_viewed_products (customer_id, product_id)
       SELECT $1, p.id FROM products p WHERE p.id = $2
       ON CONFLICT (customer_id, product_id)
       DO UPDATE SET viewed_at = CURRENT_TIMESTAMP
       RETURNING product_id, viewed_at`,
      [req.customer.id, productId]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }
    return res.status(200).json({ success: true, viewed: result.rows[0] });
  } catch (error) {
    console.error("Record recently viewed product error:", error.message);
    return res.status(500).json({ success: false, message: "Could not record this product view." });
  }
});

router.get("/", customerMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, c.name AS category_name,
              sale.id AS sale_id, sale.name AS sale_name,
              sale.discount_type, sale.discount_value,
              sale.ends_at AS sale_ends_at,
              ${salePriceExpression("p", "sale")} AS sale_price,
              ${saleDiscountAmountExpression("p", "sale")} AS sale_discount_amount,
              CASE WHEN sale.id IS NULL THEN NULL
                   WHEN p.price > 0 THEN ROUND((${saleDiscountAmountExpression("p", "sale")}) / p.price * 100, 1)
                   ELSE 0 END AS sale_discount_percent,
              COALESCE(sales_stats.quantity_sold, 0)::int AS quantity_sold,
              viewed.viewed_at
       FROM customer_recently_viewed_products viewed
       JOIN products p ON p.id = viewed.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       ${activeSaleJoin}
       LEFT JOIN (
         SELECT oi.product_id, SUM(oi.quantity)::int AS quantity_sold
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.status <> 'Cancelled'
         GROUP BY oi.product_id
       ) sales_stats ON sales_stats.product_id = p.id
       WHERE viewed.customer_id = $1
       ORDER BY viewed.viewed_at DESC, viewed.id DESC
       LIMIT $2`,
      [req.customer.id, maxRecentlyViewed]
    );
    return res.json({ success: true, products: result.rows });
  } catch (error) {
    console.error("Fetch recently viewed products error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load recently viewed products." });
  }
});

router.delete("/", customerMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM customer_recently_viewed_products WHERE customer_id = $1",
      [req.customer.id]
    );
    return res.json({ success: true, deleted: result.rowCount });
  } catch (error) {
    console.error("Clear recently viewed products error:", error.message);
    return res.status(500).json({ success: false, message: "Could not clear recently viewed products." });
  }
});

export default router;
