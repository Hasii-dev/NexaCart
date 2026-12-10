
import express from "express";
import pool from "../config/db.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import {
  deleteProductImage,
  receiveProductImage,
  saveProductImage,
} from "../middleware/productImageUpload.js";
import { activeSaleJoin, saleDiscountAmountExpression, salePriceExpression } from "../config/salePricing.js";

const router = express.Router();
const fragranceConcentrations = [
  "Parfum",
  "Eau de Parfum (EDP)",
  "Eau de Toilette (EDT)",
  "Eau de Cologne (EDC)",
  "Attar",
  "Body Mist",
];
const scentFamilies = [
  "Floral",
  "Woody",
  "Fresh",
  "Oriental",
  "Citrus",
  "Fruity",
  "Aquatic",
  "Gourmand",
];
const saleProductColumns = `
  sale.id AS sale_id,
  sale.name AS sale_name,
  sale.description AS sale_description,
  sale.discount_type,
  sale.discount_value,
  sale.ends_at AS sale_ends_at,
  sale.banner_image_url AS sale_banner_image_url,
  sale.is_featured AS sale_is_featured,
  ${salePriceExpression("p", "sale")} AS sale_price,
  ${saleDiscountAmountExpression("p", "sale")} AS sale_discount_amount,
  CASE WHEN sale.id IS NULL THEN NULL
       WHEN p.price > 0 THEN ROUND((${saleDiscountAmountExpression("p", "sale")}) / p.price * 100, 1)
       ELSE 0 END AS sale_discount_percent
`;

function parseFeatured(value) {
  if (value === undefined || value === false || value === "false") return false;
  if (value === true || value === "true") return true;
  return null;
}

function normalizeOptionalClassification(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized ? normalized : null;
}

function validateClassification(value, field, allowedValues) {
  if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) return null;
  if (typeof value !== "string" || !allowedValues.includes(value.trim())) {
    return `${field} must be one of the approved values or empty.`;
  }
  return null;
}

// Validate product data
function validateProduct(data) {
  const { name, brand, price, stock, category_id } = data;

  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 160 ||
    typeof brand !== "string" || !brand.trim() || brand.trim().length > 120 ||
    price === undefined ||
    stock === undefined
  ) {
    return "Name, brand, price and stock are required.";
  }

  if ((typeof price !== "number" && (typeof price !== "string" || !price.trim())) || !Number.isFinite(Number(price)) || Number(price) < 0) {
    return "Price must be a valid non-negative number.";
  }

  if ((typeof stock !== "number" && (typeof stock !== "string" || !stock.trim())) || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
    return "Stock must be a non-negative whole number.";
  }

  if (
    category_id !== undefined &&
    category_id !== null &&
    (!Number.isInteger(Number(category_id)) || Number(category_id) < 1)
  ) {
    return "Category ID must be a positive integer or null.";
  }

  if (data.description != null && (typeof data.description !== "string" || data.description.length > 5000)) {
    return "Description must be text no longer than 5,000 characters.";
  }

  if (data.image_url != null && data.image_url !== "" && (typeof data.image_url !== "string" || data.image_url.length > 2048)) {
    return "Image URL must be text no longer than 2,048 characters.";
  }

  const concentrationError = validateClassification(
    data.fragrance_concentration,
    "Fragrance concentration",
    fragranceConcentrations
  );
  if (concentrationError) return concentrationError;

  const scentFamilyError = validateClassification(data.scent_family, "Scent family", scentFamilies);
  if (scentFamilyError) return scentFamilyError;

  return null;
}

// PUBLIC: Get all products
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, c.name AS category_name, ${saleProductColumns},
        COALESCE(sales_stats.quantity_sold, 0)::int AS quantity_sold
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN (
        SELECT oi.product_id, COALESCE(SUM(oi.quantity), 0)::int AS quantity_sold
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status <> 'Cancelled'
        GROUP BY oi.product_id
      ) sales_stats ON sales_stats.product_id = p.id
      ${activeSaleJoin}
      ORDER BY p.created_at DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      products: result.rows,
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch products",
    });
  }
});

// PUBLIC: Get product by ID
router.get("/pricing", async (req, res) => {
  const rawIds = typeof req.query.ids === "string" ? req.query.ids.split(",") : [];
  const ids = rawIds.map(Number);
  if (!ids.length || ids.length > 100 || ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    return res.status(400).json({ success: false, message: "Provide up to 100 valid product IDs." });
  }

  try {
    const result = await pool.query(
      `SELECT p.*, c.name AS category_name, ${saleProductColumns}
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${activeSaleJoin}
       WHERE p.id = ANY($1::int[])`,
      [ids]
    );
    return res.json({ success: true, products: result.rows });
  } catch (error) {
    console.error("Cart price refresh error:", error.message);
    return res.status(500).json({ success: false, message: "Could not refresh product prices." });
  }
});

// PUBLIC: Database-driven product recommendations
router.get("/:id/recommendations", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }

  try {
    const sourceResult = await pool.query(
      "SELECT id, category_id, brand FROM products WHERE id = $1",
      [id]
    );
    if (!sourceResult.rows.length) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const source = sourceResult.rows[0];
    const [relatedResult, togetherResult] = await Promise.all([
      pool.query(
        `WITH ranked AS (
           SELECT p.id,
             CASE
               WHEN p.category_id = $2
                 AND NULLIF(BTRIM($3::text), '') IS NOT NULL
                 AND LOWER(BTRIM(p.brand)) = LOWER(BTRIM($3::text)) THEN 1
               WHEN p.category_id = $2 THEN 2
               ELSE 3
             END AS match_rank
           FROM products p
           WHERE p.id <> $1
             AND (
               ($2::integer IS NOT NULL AND p.category_id = $2)
               OR (NULLIF(BTRIM($3::text), '') IS NOT NULL
                   AND LOWER(BTRIM(p.brand)) = LOWER(BTRIM($3::text)))
             )
           ORDER BY match_rank,
                    COALESCE(p.is_featured, FALSE) DESC,
                    p.created_at DESC NULLS LAST,
                    p.id ASC
           LIMIT 8
         )
         SELECT p.*, c.name AS category_name, ${saleProductColumns},
                ranked.match_rank
         FROM ranked
         JOIN products p ON p.id = ranked.id
         LEFT JOIN categories c ON c.id = p.category_id
         ${activeSaleJoin}
         ORDER BY ranked.match_rank,
                  COALESCE(p.is_featured, FALSE) DESC,
                  p.created_at DESC NULLS LAST,
                  p.id ASC`,
        [id, source.category_id, source.brand]
      ),
      pool.query(
        `WITH source_orders AS (
           SELECT DISTINCT o.id AS order_id
           FROM orders o
           JOIN order_items source_item ON source_item.order_id = o.id
           WHERE source_item.product_id = $1
             AND o.status <> 'Cancelled'
         ), ranked AS (
           SELECT item.product_id,
                  COUNT(DISTINCT item.order_id)::int AS copurchase_order_count,
                  SUM(item.quantity)::int AS copurchase_quantity
           FROM source_orders
           JOIN order_items item ON item.order_id = source_orders.order_id
           WHERE item.product_id <> $1
           GROUP BY item.product_id
           ORDER BY COUNT(DISTINCT item.order_id) DESC,
                    SUM(item.quantity) DESC,
                    item.product_id ASC
           LIMIT 8
         )
         SELECT p.*, c.name AS category_name, ${saleProductColumns},
                ranked.copurchase_order_count, ranked.copurchase_quantity
         FROM ranked
         JOIN products p ON p.id = ranked.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         ${activeSaleJoin}
         ORDER BY ranked.copurchase_order_count DESC,
                  ranked.copurchase_quantity DESC,
                  p.id ASC`,
        [id]
      ),
    ]);

    return res.json({
      success: true,
      you_may_also_like: relatedResult.rows,
      frequently_bought_together: togetherResult.rows,
    });
  } catch (error) {
    console.error("Product recommendations error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch product recommendations." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const result = await pool.query(
      `SELECT p.*, c.name AS category_name, ${saleProductColumns}
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${activeSaleJoin}
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      product: result.rows[0],
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch product",
    });
  }
});

// ADMIN ONLY: Add product
router.post("/", adminMiddleware, receiveProductImage, async (req, res) => {
  let uploadedImagePath = null;
  try {
    const body = req.body || {};
    const isFeatured = parseFeatured(body.is_featured);
    const validationError = validateProduct(body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (isFeatured === null) {
      return res.status(400).json({ success: false, message: "is_featured must be true or false." });
    }

    const {
      name,
      brand,
      description = null,
      price,
      stock,
      image_url = null,
      category_id = null,
      fragrance_concentration,
      scent_family,
    } = body;

    uploadedImagePath = await saveProductImage(req.file);

    const result = await pool.query(
      `INSERT INTO products
       (name, brand, description, price, stock, image_url,
        category_id, is_featured, fragrance_concentration, scent_family)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        name.trim(),
        brand.trim(),
        description,
        price,
        stock,
        uploadedImagePath || image_url || null,
        category_id,
        isFeatured,
        normalizeOptionalClassification(fragrance_concentration),
        normalizeOptionalClassification(scent_family),
      ]
    );

    res.status(201).json({
      success: true,
      message: "Product added successfully!",
      product: result.rows[0],
    });
  } catch (error) {
    if (uploadedImagePath) await deleteProductImage(uploadedImagePath).catch(() => {});
    console.error(error.message);

    res.status(error.statusCode || (error.code === "23503" ? 400 : 500)).json({
      success: false,
      message: error.statusCode
        ? error.message
        : error.code === "23503"
          ? "The selected category does not exist."
          : "Failed to add product",
    });
  }
});

// ADMIN ONLY: Update product
router.patch("/:id/stock", adminMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  const stock = req.body?.stock;
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }
  if (!Number.isSafeInteger(stock) || stock < 0) {
    return res.status(400).json({ success: false, message: "Stock must be a non-negative whole number." });
  }
  try {
    const result = await pool.query(
      `UPDATE products SET stock = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2
       RETURNING id, name, stock`, [stock, id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: "Product not found." });
    return res.json({ success: true, product: result.rows[0] });
  } catch (error) {
    console.error("Stock update error:", error.message);
    return res.status(500).json({ success: false, message: "Could not update product stock." });
  }
});

router.put("/:id", adminMiddleware, receiveProductImage, async (req, res) => {
  let uploadedImagePath = null;
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const body = req.body || {};
    const isFeatured = parseFeatured(body.is_featured);
    const validationError = validateProduct(body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (isFeatured === null) {
      return res.status(400).json({ success: false, message: "is_featured must be true or false." });
    }

    const {
      name,
      brand,
      description = null,
      price,
      stock,
      image_url = null,
      category_id = null,
      fragrance_concentration,
      scent_family,
    } = body;

    const existingProduct = await pool.query(
      "SELECT image_url FROM products WHERE id = $1",
      [id]
    );

    if (existingProduct.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const previousImagePath = existingProduct.rows[0].image_url;
    uploadedImagePath = await saveProductImage(req.file);

    const result = await pool.query(
      `UPDATE products
       SET name = $1,
           brand = $2,
           description = $3,
           price = $4,
           stock = $5,
           image_url = $6,
           category_id = $7,
           is_featured = $8,
           fragrance_concentration = CASE WHEN $9::boolean THEN $10::varchar ELSE fragrance_concentration END,
           scent_family = CASE WHEN $11::boolean THEN $12::varchar ELSE scent_family END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $13
       RETURNING *`,
      [
        name.trim(),
        brand.trim(),
        description,
        price,
        stock,
        uploadedImagePath || image_url || null,
        category_id,
        isFeatured,
        fragrance_concentration !== undefined,
        normalizeOptionalClassification(fragrance_concentration),
        scent_family !== undefined,
        normalizeOptionalClassification(scent_family),
        id,
      ]
    );

    if (result.rows.length === 0) {
      if (uploadedImagePath) await deleteProductImage(uploadedImagePath).catch(() => {});
      uploadedImagePath = null;
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const replacementImagePath = uploadedImagePath;
    uploadedImagePath = null;
    if (replacementImagePath && replacementImagePath !== previousImagePath) {
      await deleteProductImage(previousImagePath).catch((error) => {
        console.error("Failed to delete previous product image:", error.message);
      });
    }

    res.json({
      success: true,
      message: "Product updated successfully!",
      product: result.rows[0],
    });
  } catch (error) {
    if (uploadedImagePath) await deleteProductImage(uploadedImagePath).catch(() => {});
    console.error(error.message);

    res.status(error.statusCode || (error.code === "23503" ? 400 : 500)).json({
      success: false,
      message: error.statusCode
        ? error.message
        : error.code === "23503"
          ? "The selected category does not exist."
          : "Failed to update product",
    });
  }
});

// ADMIN ONLY: Delete product
router.delete("/:id", adminMiddleware, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const result = await pool.query(
      "DELETE FROM products WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      message: "Product deleted successfully!",
    });
  } catch (error) {
    console.error(error.message);
    res.status(error.code === "23503" ? 409 : 500).json({
      success: false,
      message: error.code === "23503" ? "This product is used in existing records and cannot be deleted." : "Failed to delete product",
    });
  }
});

export default router;
