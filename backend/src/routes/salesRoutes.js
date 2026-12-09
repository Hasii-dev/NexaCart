import express from "express";
import pool from "../config/db.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import { saleDiscountAmountExpression, salePriceExpression } from "../config/salePricing.js";

const router = express.Router();
const SALES_LOCK_KEY = 1312909907;

function parseSaleInput(body = {}) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const type = body.discount_type;
  const value = Number(body.discount_value);
  const allProducts = body.all_products;
  const isActive = body.is_active;
  const isFeatured = body.is_featured ?? false;
  const start = new Date(body.starts_at);
  const end = new Date(body.ends_at);
  const banner = typeof body.banner_image_url === "string" ? body.banner_image_url.trim() : "";
  const rawProductIds = body.product_ids;

  if (!name || name.length > 160) return { error: "Sale name is required and must be 160 characters or fewer." };
  if (description.length > 2000) return { error: "Description must be 2,000 characters or fewer." };
  if (type !== "percentage" && type !== "fixed") return { error: "Choose percentage or fixed amount discount." };
  if (!Number.isFinite(value) || value <= 0 || Math.round(value * 100) !== value * 100) return { error: "Discount value must be a positive amount with at most two decimal places." };
  if (type === "percentage" && value > 100) return { error: "Percentage discount cannot exceed 100%." };
  if (typeof allProducts !== "boolean" || typeof isActive !== "boolean" || typeof isFeatured !== "boolean") return { error: "Sale status and product scope must be selected." };
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) return { error: "Choose a valid end date and time after the start." };
  if (banner.length > 2048 || (banner && !banner.startsWith("/") && !/^https?:\/\//i.test(banner))) return { error: "Banner must be a valid HTTP(S) URL or a local image path." };

  if (!Array.isArray(rawProductIds)) return { error: "Select products for this sale." };
  const productIds = rawProductIds.map(Number);
  if (productIds.some((id) => !Number.isSafeInteger(id) || id < 1) || new Set(productIds).size !== productIds.length) {
    return { error: "Product selection contains an invalid or duplicate product." };
  }
  if (allProducts && productIds.length) return { error: "Choose all products or specific products, not both." };
  if (!allProducts && (productIds.length === 0 || productIds.length > 2000)) return { error: "Select between 1 and 2,000 products, or choose all products." };

  return {
    value: {
      name,
      description: description || null,
      discountType: type,
      discountValue: value,
      allProducts,
      productIds,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      isActive,
      isFeatured,
      bannerImageUrl: banner || null,
    },
  };
}

async function lockSales(client) {
  await client.query("SELECT pg_advisory_xact_lock($1)", [SALES_LOCK_KEY]);
}

async function assertProductsExist(client, productIds) {
  if (!productIds.length) return;
  const result = await client.query("SELECT COUNT(*)::int AS count FROM products WHERE id = ANY($1::int[])", [productIds]);
  if (result.rows[0].count !== productIds.length) {
    const error = new Error("One or more selected products no longer exist.");
    error.statusCode = 400;
    throw error;
  }
}

async function assertNoSaleConflict(client, sale, excludeId = null) {
  if (!sale.isActive) return;

  const conflict = await client.query(
    `SELECT s.id, s.name
     FROM sales s
     WHERE s.is_active = TRUE
       AND s.id <> COALESCE($5::int, 0)
       AND s.starts_at < $2::timestamptz
       AND s.ends_at > $1::timestamptz
       AND (
         $3::boolean = TRUE
         OR s.all_products = TRUE
         OR EXISTS (
           SELECT 1 FROM sale_products sp
           WHERE sp.sale_id = s.id AND sp.product_id = ANY($4::int[])
         )
       )
     LIMIT 1`,
    [sale.startsAt, sale.endsAt, sale.allProducts, sale.productIds, excludeId]
  );

  if (conflict.rows.length) {
    const error = new Error(`This schedule conflicts with “${conflict.rows[0].name}”. A product can only have one active sale at a time.`);
    error.statusCode = 409;
    throw error;
  }
}

async function replaceSaleProducts(client, saleId, sale) {
  await client.query("DELETE FROM sale_products WHERE sale_id = $1", [saleId]);
  if (!sale.allProducts && sale.productIds.length) {
    await client.query(
      "INSERT INTO sale_products (sale_id, product_id) SELECT $1, unnest($2::int[])",
      [saleId, sale.productIds]
    );
  }
}

async function fetchSale(client, id) {
  const result = await client.query(
    `SELECT s.*,
       CASE WHEN s.all_products
         THEN (SELECT COUNT(*)::int FROM products)
         ELSE (SELECT COUNT(*)::int FROM sale_products sp WHERE sp.sale_id = s.id)
       END AS product_count,
       CASE WHEN NOT s.is_active THEN 'inactive'
            WHEN s.starts_at > CURRENT_TIMESTAMP THEN 'upcoming'
            WHEN s.ends_at <= CURRENT_TIMESTAMP THEN 'expired'
            ELSE 'active' END AS status,
       COALESCE((SELECT array_agg(sp.product_id ORDER BY sp.product_id)
                 FROM sale_products sp WHERE sp.sale_id = s.id), ARRAY[]::int[]) AS product_ids
     FROM sales s WHERE s.id = $1`,
    [id]
  );
  return result.rows[0];
}

router.get("/active", async (_req, res) => {
  try {
    const salePrice = salePriceExpression("p", "s");
    const discountAmount = saleDiscountAmountExpression("p", "s");
    const result = await pool.query(
      `SELECT s.id, s.name, s.description, s.discount_type, s.discount_value,
              s.all_products, s.starts_at, s.ends_at, s.is_featured, s.banner_image_url,
              COUNT(p.id)::int AS product_count,
              COALESCE(json_agg(json_build_object(
                'id', p.id, 'name', p.name, 'brand', p.brand,
                'description', p.description, 'image_url', p.image_url,
                'category_id', p.category_id, 'category_name', c.name,
                'price', p.price, 'sale_price', ${salePrice},
                'discount_type', s.discount_type, 'discount_value', s.discount_value,
                'sale_discount_amount', ${discountAmount},
                'sale_discount_percent', CASE WHEN p.price > 0 THEN ROUND((${discountAmount}) / p.price * 100, 1) ELSE 0 END,
                'sale_id', s.id, 'sale_name', s.name, 'sale_ends_at', s.ends_at,
                'stock', p.stock, 'is_featured', p.is_featured
              ) ORDER BY p.is_featured DESC, p.name ASC) FILTER (WHERE p.id IS NOT NULL), '[]'::json) AS products
       FROM sales s
       JOIN products p ON s.all_products = TRUE OR EXISTS (
         SELECT 1 FROM sale_products sp WHERE sp.sale_id = s.id AND sp.product_id = p.id
       )
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE s.is_active = TRUE
         AND s.starts_at <= CURRENT_TIMESTAMP
         AND s.ends_at > CURRENT_TIMESTAMP
       GROUP BY s.id
       ORDER BY s.is_featured DESC, s.ends_at ASC, s.id ASC`
    );

    return res.json({ success: true, sales: result.rows });
  } catch (error) {
    console.error("Fetch active sales error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load current promotions." });
  }
});

router.get("/summary", adminMiddleware, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE is_active AND starts_at <= CURRENT_TIMESTAMP AND ends_at > CURRENT_TIMESTAMP)::int AS active_sales,
        COUNT(*) FILTER (WHERE is_active AND starts_at > CURRENT_TIMESTAMP AND ends_at > CURRENT_TIMESTAMP)::int AS upcoming_sales,
        COUNT(*) FILTER (WHERE ends_at <= CURRENT_TIMESTAMP)::int AS expired_sales,
        (SELECT COUNT(DISTINCT p.id)::int
         FROM products p
         JOIN sales s ON s.is_active AND s.starts_at <= CURRENT_TIMESTAMP AND s.ends_at > CURRENT_TIMESTAMP
         WHERE s.all_products OR EXISTS (SELECT 1 FROM sale_products sp WHERE sp.sale_id = s.id AND sp.product_id = p.id)) AS products_on_sale,
        (SELECT COUNT(DISTINCT order_id)::int FROM order_items WHERE discount_amount > 0) AS discounted_orders,
        (SELECT COALESCE(ROUND(SUM(discount_amount), 2), 0) FROM order_items WHERE discount_amount > 0) AS total_discount_amount
      FROM sales
    `);
    return res.json({ success: true, summary: result.rows[0] });
  } catch (error) {
    console.error("Sales summary error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load sales statistics." });
  }
});

router.get("/", adminMiddleware, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*,
        CASE WHEN s.all_products THEN (SELECT COUNT(*)::int FROM products)
             ELSE COUNT(sp.product_id)::int END AS product_count,
        CASE WHEN NOT s.is_active THEN 'inactive'
             WHEN s.starts_at > CURRENT_TIMESTAMP THEN 'upcoming'
             WHEN s.ends_at <= CURRENT_TIMESTAMP THEN 'expired'
             ELSE 'active' END AS status
      FROM sales s
      LEFT JOIN sale_products sp ON sp.sale_id = s.id
      GROUP BY s.id
      ORDER BY s.created_at DESC
    `);
    return res.json({ success: true, sales: result.rows });
  } catch (error) {
    console.error("Admin sales fetch error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load sales." });
  }
});

router.get("/:id", adminMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid sale ID." });
  try {
    const sale = await fetchSale(pool, id);
    if (!sale) return res.status(404).json({ success: false, message: "Sale not found." });
    return res.json({ success: true, sale });
  } catch (error) {
    console.error("Sale detail error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load this sale." });
  }
});

router.post("/", adminMiddleware, async (req, res) => {
  const parsed = parseSaleInput(req.body);
  if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });
  const sale = parsed.value;
  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await lockSales(client);
    await assertProductsExist(client, sale.productIds);
    await assertNoSaleConflict(client, sale);
    const inserted = await client.query(
      `INSERT INTO sales (name, description, discount_type, discount_value, all_products,
                          starts_at, ends_at, is_active, is_featured, banner_image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [sale.name, sale.description, sale.discountType, sale.discountValue, sale.allProducts,
       sale.startsAt, sale.endsAt, sale.isActive, sale.isFeatured, sale.bannerImageUrl]
    );
    const id = inserted.rows[0].id;
    await replaceSaleProducts(client, id, sale);
    await client.query("COMMIT");
    return res.status(201).json({ success: true, message: "Sale created.", sale: await fetchSale(client, id) });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Create sale error:", error.message);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Could not create sale." });
  } finally {
    client?.release();
  }
});

router.put("/:id", adminMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid sale ID." });
  const parsed = parseSaleInput(req.body);
  if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });
  const sale = parsed.value;
  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await lockSales(client);
    const existing = await client.query("SELECT id FROM sales WHERE id = $1 FOR UPDATE", [id]);
    if (!existing.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Sale not found." });
    }
    await assertProductsExist(client, sale.productIds);
    await assertNoSaleConflict(client, sale, id);
    await client.query(
      `UPDATE sales SET name=$1, description=$2, discount_type=$3, discount_value=$4,
         all_products=$5, starts_at=$6, ends_at=$7, is_active=$8, is_featured=$9,
         banner_image_url=$10, updated_at=CURRENT_TIMESTAMP WHERE id=$11`,
      [sale.name, sale.description, sale.discountType, sale.discountValue, sale.allProducts,
       sale.startsAt, sale.endsAt, sale.isActive, sale.isFeatured, sale.bannerImageUrl, id]
    );
    await replaceSaleProducts(client, id, sale);
    await client.query("COMMIT");
    return res.json({ success: true, message: "Sale updated.", sale: await fetchSale(client, id) });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Update sale error:", error.message);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Could not update sale." });
  } finally {
    client?.release();
  }
});

router.patch("/:id/status", adminMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  const isActive = req.body?.is_active;
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid sale ID." });
  if (typeof isActive !== "boolean") return res.status(400).json({ success: false, message: "is_active must be true or false." });
  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await lockSales(client);
    const result = await client.query("SELECT * FROM sales WHERE id=$1 FOR UPDATE", [id]);
    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Sale not found." });
    }
    const current = result.rows[0];
    if (isActive) {
      const products = await client.query("SELECT product_id FROM sale_products WHERE sale_id=$1", [id]);
      await assertNoSaleConflict(client, {
        isActive,
        startsAt: current.starts_at,
        endsAt: current.ends_at,
        allProducts: current.all_products,
        productIds: products.rows.map((row) => row.product_id),
      }, id);
    }
    await client.query("UPDATE sales SET is_active=$1, updated_at=CURRENT_TIMESTAMP WHERE id=$2", [isActive, id]);
    await client.query("COMMIT");
    return res.json({ success: true, message: isActive ? "Sale activated." : "Sale deactivated.", sale: await fetchSale(client, id) });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Toggle sale error:", error.message);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Could not update sale status." });
  } finally {
    client?.release();
  }
});

router.delete("/:id", adminMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid sale ID." });
  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    await lockSales(client);
    const result = await client.query("DELETE FROM sales WHERE id=$1 RETURNING id", [id]);
    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Sale not found." });
    }
    await client.query("COMMIT");
    return res.json({ success: true, message: "Sale deleted." });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Delete sale error:", error.message);
    return res.status(500).json({ success: false, message: "Could not delete sale." });
  } finally {
    client?.release();
  }
});

export default router;
