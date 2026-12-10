
import express from "express";

const router = express.Router();

// Get all product categories
router.get("/", async (req, res) => {
  try {
    const result = await req.db.query(
      "SELECT * FROM categories ORDER BY name ASC"
    );

    res.json({
      success: true,
      categories: result.rows,
    });
  } catch (error) {
    console.error("Category error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch categories.",
    });
  }
});

export default router;
