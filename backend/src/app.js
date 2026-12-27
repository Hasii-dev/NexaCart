import reviewRoutes from "./routes/reviewRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import customerAuthRoutes from "./routes/customerAuthRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import salesRoutes from "./routes/salesRoutes.js";
import newsletterRoutes from "./routes/newsletterRoutes.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import recentlyViewedRoutes from "./routes/recentlyViewedRoutes.js";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import csrfMiddleware from "./middleware/csrfMiddleware.js";
import helmet from "helmet";
import { productUploadDirectory } from "./middleware/productImageUpload.js";

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "64kb" }));

if (app.locals.isCloudflareWorker !== true) {
  app.use("/uploads/products", express.static(productUploadDirectory, {
    dotfiles: "deny",
    index: false,
    immutable: true,
    maxAge: "1y",
    setHeaders(res) {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }));
}

app.use((req, res, next) => {
  req.db = app.locals.databaseProvider();
  next();
});

app.use("/api/products", csrfMiddleware, productRoutes);
app.use("/api/sales", csrfMiddleware, salesRoutes);
app.use("/api/orders", csrfMiddleware, orderRoutes);
app.use("/api/admin", csrfMiddleware, adminAuthRoutes);
app.use("/api/admin/dashboard", csrfMiddleware, adminDashboardRoutes);
app.use("/api/customer", csrfMiddleware, customerAuthRoutes);
app.use("/api/customer/recently-viewed", csrfMiddleware, recentlyViewedRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/reviews", csrfMiddleware, reviewRoutes);
app.use("/api/newsletter", newsletterRoutes);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to NexaCart API!",
    project: "Premium Perfume Store",
  });
});

app.get("/api/health/db", async (req, res) => {
  try {
    const result = await req.db.query("SELECT NOW()");

    res.status(200).json({
      success: true,
      message: "NexaCart database connected successfully!",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error("Database error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

export default app;
