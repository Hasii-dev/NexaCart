import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/007_order_status_check.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Order status check migration completed.");
} catch (error) {
  console.error("Order status check migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
