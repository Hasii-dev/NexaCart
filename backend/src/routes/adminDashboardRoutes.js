import express from "express";
import pool from "../config/db.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

router.get("/", adminMiddleware, async (req, res) => {
  const grain = ["day", "week", "month"].includes(req.query.grain) ? req.query.grain : "day";
  const count = grain === "day" ? 14 : 12;
  const interval = grain === "day" ? "day" : grain === "week" ? "week" : "month";
  try {
    const [stats, trend, bestsellers, inventory, customers, recentOrders] = await Promise.all([
      pool.query(`SELECT
        COALESCE((SELECT SUM(total_amount) FROM orders WHERE status <> 'Cancelled'), 0) AS revenue,
        (SELECT COUNT(*) FROM orders) AS orders,
        (SELECT COUNT(*) FROM customers WHERE is_verified = TRUE) AS customers,
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM products WHERE stock > 0 AND stock <= 5) AS low_stock,
        (SELECT COUNT(*) FROM products WHERE stock = 0) AS out_of_stock`),
      pool.query(`WITH buckets AS (
        SELECT generate_series(date_trunc('${interval}', CURRENT_TIMESTAMP) - (($1::int - 1) * INTERVAL '1 ${interval}'), date_trunc('${interval}', CURRENT_TIMESTAMP), INTERVAL '1 ${interval}') AS bucket
      ), totals AS (
        SELECT date_trunc('${interval}', created_at) AS bucket, COUNT(*) AS orders,
          COALESCE(SUM(total_amount), 0) AS revenue
        FROM orders WHERE status <> 'Cancelled'
          AND created_at >= date_trunc('${interval}', CURRENT_TIMESTAMP) - (($1::int - 1) * INTERVAL '1 ${interval}')
        GROUP BY 1
      ) SELECT buckets.bucket, COALESCE(totals.orders, 0) AS orders,
          COALESCE(totals.revenue, 0) AS revenue
        FROM buckets LEFT JOIN totals USING (bucket) ORDER BY buckets.bucket`, [count]),
      pool.query(`SELECT p.id, p.name, p.image_url, COALESCE(SUM(oi.quantity), 0)::int AS quantity_sold,
          COALESCE(SUM(oi.subtotal), 0) AS revenue
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        JOIN products p ON p.id = oi.product_id
        WHERE o.status <> 'Cancelled'
        GROUP BY p.id ORDER BY quantity_sold DESC, revenue DESC, p.name ASC LIMIT 5`),
      pool.query(`SELECT id, name, brand, stock, image_url FROM products
        WHERE stock <= 5 ORDER BY stock ASC, name ASC`),
      pool.query(`SELECT id, name, created_at FROM customers WHERE is_verified = TRUE
        ORDER BY created_at DESC LIMIT 6`),
      pool.query(`SELECT id, customer_name, total_amount, status, created_at FROM orders
        ORDER BY created_at DESC LIMIT 6`),
    ]);
    res.json({ success: true, stats: stats.rows[0], trend: trend.rows,
      bestsellers: bestsellers.rows, inventory: inventory.rows,
      recentCustomers: customers.rows, recentOrders: recentOrders.rows, grain });
  } catch (error) {
    console.error("Admin dashboard query error:", error.message);
    res.status(500).json({ success: false, message: "Could not load dashboard analytics." });
  }
});

export default router;
