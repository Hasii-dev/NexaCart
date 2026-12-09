import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/001_sales_discounts.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Sales and discounts migration completed.");
} catch (error) {
  console.error("Sales and discounts migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
