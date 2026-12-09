import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/004_product_fragrance_attributes.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Product fragrance attributes migration completed.");
} catch (error) {
  console.error("Product fragrance attributes migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
