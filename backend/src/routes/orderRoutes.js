import customerMiddleware from "../middleware/customerMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import express from "express";
import optionalCustomerMiddleware from "../middleware/optionalCustomerMiddleware.js";
import { saleDiscountAmountExpression, salePriceExpression } from "../config/salePricing.js";

const router = express.Router();

// POST /api/orders
router.post("/", optionalCustomerMiddleware, async (req, res) => {
  const {
    customer_name,
    phone,
    email,
    address,
    city,
    items,
  } = req.body || {};

  // Validate customer details
  if (
    typeof customer_name !== "string" || !customer_name.trim() || customer_name.trim().length > 120 ||
    typeof phone !== "string" || !phone.trim() || phone.trim().length > 40 ||
    typeof address !== "string" || !address.trim() || address.trim().length > 500 ||
    typeof city !== "string" || !city.trim() || city.trim().length > 120 ||
    !/^\+?\d[\d\s()-]{6,24}$/.test(typeof phone === "string" ? phone.trim() : "") ||
    (email !== undefined && email !== null && email !== "" && (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) ||
    !Array.isArray(items) || items.length > 100 ||
    items.length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide all required details and cart items.",
    });
  }

  // Validate cart items
  const validItems = items.every(
    (item) =>
      Number.isInteger(Number(item.product_id)) &&
      Number(item.product_id) > 0 &&
      Number.isInteger(Number(item.quantity)) &&
      Number(item.quantity) > 0 && Number(item.quantity) <= 1000 &&
      (item.expected_unit_price === undefined || (Number.isFinite(Number(item.expected_unit_price)) && Number(item.expected_unit_price) >= 0))
  );

  if (!validItems) {
    return res.status(400).json({
      success: false,
      message: "Invalid product or quantity in your cart.",
    });
  }

  // Prevent duplicate product entries
  const productIds = items.map((item) => Number(item.product_id));

  if (new Set(productIds).size !== productIds.length) {
    return res.status(400).json({
      success: false,
      message: "Duplicate products are not allowed in the order.",
    });
  }

  let client;
  let transactionStarted = false;

  try {
    client = await req.db.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    let totalAmount = 0;
    const orderProducts = [];
    const priceUpdates = [];

    // Verify products and lock their rows while processing the order
    for (const item of [...items].sort((a, b) => Number(a.product_id) - Number(b.product_id))) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);

      const result = await client.query(
        `SELECT p.id, p.name, p.price, p.stock,
                sale.id AS sale_id, sale.name AS sale_name,
                sale.discount_type, sale.discount_value, sale.ends_at AS sale_ends_at,
                ${salePriceExpression("p", "sale")} AS effective_price,
                ${saleDiscountAmountExpression("p", "sale")} AS sale_discount_amount
         FROM products p
         LEFT JOIN LATERAL (
           SELECT s.id, s.name, s.discount_type, s.discount_value, s.ends_at
           FROM sales s
           WHERE s.is_active = TRUE
             AND s.starts_at <= CURRENT_TIMESTAMP
             AND s.ends_at > CURRENT_TIMESTAMP
             AND (s.all_products = TRUE OR EXISTS (
               SELECT 1 FROM sale_products sp WHERE sp.sale_id = s.id AND sp.product_id = p.id
             ))
           ORDER BY s.is_featured DESC, s.ends_at ASC, s.id ASC
           LIMIT 1
           FOR SHARE OF s
         ) sale ON TRUE
         WHERE p.id = $1
         FOR UPDATE OF p`,
        [productId]
      );

      if (result.rows.length === 0) {
        const error = new Error(`Product ${productId} was not found.`);
        error.statusCode = 404;
        throw error;
      }

      const product = result.rows[0];

      if (product.stock < quantity) {
        const error = new Error(
          `${product.name} does not have enough stock.`
        );
        error.statusCode = 400;
        throw error;
      }

      const originalUnitPrice = Number(product.price);
      const unitPrice = product.sale_id ? Number(product.effective_price) : originalUnitPrice;
      const subtotal = Math.round(unitPrice * quantity * 100) / 100;
      const discountAmount = Math.round((originalUnitPrice - unitPrice) * quantity * 100) / 100;

      if (item.expected_unit_price !== undefined && Math.abs(Number(item.expected_unit_price) - unitPrice) >= 0.005) {
        priceUpdates.push({
          product_id: product.id,
          price: unitPrice,
          original_price: originalUnitPrice,
          sale_id: product.sale_id,
          sale_name: product.sale_name,
          sale_discount_type: product.discount_type,
          sale_discount_value: product.discount_value,
          sale_ends_at: product.sale_ends_at,
          sale_discount_amount: product.sale_id ? Number(product.sale_discount_amount) : 0,
        });
      }

      totalAmount = Math.round((totalAmount + subtotal) * 100) / 100;

      orderProducts.push({
        product_id: product.id,
        product_name: product.name,
        unit_price: unitPrice,
        original_unit_price: originalUnitPrice,
        discount_amount: discountAmount,
        sale_id: product.sale_id || null,
        quantity,
        subtotal,
      });
    }

    if (priceUpdates.length) {
      const error = new Error("A promotion or product price changed while your cart was open. We updated your cart; please review the new total and place your order again.");
      error.statusCode = 409;
      error.priceUpdates = priceUpdates;
      throw error;
    }

    // Create the main order
    const orderResult = await client.query(
      `INSERT INTO orders
 (customer_name, phone, email, address, city, total_amount, customer_id)
 VALUES ($1, $2, $3, $4, $5, $6, $7)
 RETURNING *`,
      [
  customer_name.trim(),
  phone.trim(),
  email ? email.trim() : null,
  address.trim(),
  city.trim(),
  totalAmount,
  req.customer ? req.customer.id : null,
]
    );

    const order = orderResult.rows[0];

    // Save order items and update product stock
    for (const item of orderProducts) {
      await client.query(
        `INSERT INTO order_items
         (order_id, product_id, product_name, unit_price, quantity, subtotal,
          original_unit_price, discount_amount, sale_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          order.id,
          item.product_id,
          item.product_name,
          item.unit_price,
          item.quantity,
          item.subtotal,
          item.original_unit_price,
          item.discount_amount,
          item.sale_id,
        ]
      );

      await client.query(
        `UPDATE products
         SET stock = stock - $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [item.quantity, item.product_id]
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      success: true,
      message: "Your order has been placed successfully!",
      order,
      items: orderProducts,
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Order creation error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to place your order. Please try again.",
      ...(error.priceUpdates ? { priceUpdates: error.priceUpdates } : {}),
    });
  } finally {
    client?.release();
  }
});


// ADMIN: Get all customer orders
// ADMIN: Get all customer orders
router.get("/", adminMiddleware, async (req, res) => {
  try {
    const result = await req.db.query(`
      SELECT
        o.*,
        COALESCE(
          json_agg(
            json_build_object(
              'product_name', oi.product_name,
              'unit_price', oi.unit_price,
              'quantity', oi.quantity,
              'subtotal', oi.subtotal
            )
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `);

    res.json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Fetch orders error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch orders.",
    });
  }
});


// CUSTOMER: Get logged-in customer's orders
router.get("/my-orders", customerMiddleware, async (req, res) => {
  try {
    const result = await req.db.query(
      `SELECT
         o.*,
         COALESCE(
           json_agg(
             json_build_object(
               'product_name', oi.product_name,
               'unit_price', oi.unit_price,
               'quantity', oi.quantity,
               'subtotal', oi.subtotal
             )
           ) FILTER (WHERE oi.id IS NOT NULL),
           '[]'
         ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.customer_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.customer.id]
    );

    res.json({
      success: true,
      orders: result.rows,
    });
  } catch (error) {
    console.error("Customer order history error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch your orders.",
    });
  }
});

// CUSTOMER: Read a single order's tracking details. Ownership is enforced in SQL.
router.get("/:id/track", customerMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(404).json({ success: false, message: "Order not found." });
  }
  try {
    const result = await req.db.query(
      `SELECT o.id, o.created_at, o.status, o.total_amount, o.address, o.city,
        COALESCE(
          json_agg(json_build_object(
            'product_id', oi.product_id,
            'product_name', oi.product_name,
            'image_url', p.image_url,
            'unit_price', oi.unit_price,
            'quantity', oi.quantity,
            'subtotal', oi.subtotal
          ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE o.id = $1 AND o.customer_id = $2
       GROUP BY o.id`,
      [id, req.customer.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    return res.json({ success: true, order: result.rows[0] });
  } catch (error) {
    console.error("Customer order tracking error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load order tracking." });
  }
});

// ADMIN: Update customer order status
router.put("/:id/status", adminMiddleware, async (req, res) => {
  let client;
  let transactionStarted = false;
  try {
    const { status } = req.body || {};
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: "Invalid order ID." });
    }

    const allowedStatuses = ["Pending", "Processing", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    const transitions = {
      Pending: ["Processing", "Confirmed", "Cancelled"],
      Processing: ["Confirmed", "Cancelled"],
      Confirmed: ["Packed", "Cancelled"],
      Packed: ["Shipped", "Cancelled"],
      Shipped: ["Delivered", "Cancelled"],
      Delivered: [],
      Cancelled: [],
    };
    client = await req.db.connect();
    await client.query("BEGIN");
    transactionStarted = true;
    const current = await client.query("SELECT status FROM orders WHERE id = $1 FOR UPDATE", [id]);
    if (!current.rows.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    const currentStatus = current.rows[0].status;
    if (currentStatus !== status && !(transitions[currentStatus] || []).includes(status)) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({ success: false, message: `Order cannot move from ${currentStatus} to ${status}.` });
    }

    // Cancelled is terminal, so only a first transition into it restores stock.
    // Repeated requests for the same status remain idempotent and do not restock twice.
    if (status === "Cancelled" && currentStatus !== "Cancelled") {
      const productIds = await client.query(
        `SELECT DISTINCT product_id
         FROM order_items
         WHERE order_id = $1 AND product_id IS NOT NULL
         ORDER BY product_id`,
        [id]
      );
      const ids = productIds.rows.map((row) => row.product_id);

      if (ids.length) {
        // Use the same deterministic product lock order as checkout to avoid
        // concurrent stock updates racing or acquiring locks in conflicting order.
        await client.query(
          `SELECT id
           FROM products
           WHERE id = ANY($1::int[])
           ORDER BY id
           FOR UPDATE`,
          [ids]
        );

        await client.query(
          `UPDATE products AS p
           SET stock = p.stock + item_totals.quantity,
               updated_at = CURRENT_TIMESTAMP
           FROM (
             SELECT product_id, SUM(quantity)::int AS quantity
             FROM order_items
             WHERE order_id = $1 AND product_id IS NOT NULL
             GROUP BY product_id
           ) AS item_totals
           WHERE p.id = item_totals.product_id`,
          [id]
        );
      }
    }

    const result = await client.query(
      `UPDATE orders SET status = $1 WHERE id = $2 RETURNING *`, [status, id]
    );
    await client.query("COMMIT");
    transactionStarted = false;

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    res.json({
      success: true,
      message: "Order status updated successfully!",
      order: result.rows[0],
    });
  } catch (error) {
    if (transactionStarted) await client.query("ROLLBACK").catch(() => {});
    console.error("Update order status error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update order status.",
    });
  } finally {
    client?.release();
  }
});

export default router;
