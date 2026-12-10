import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/008_order_status_packed.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Packed order status migration completed.");
} catch (error) {
  console.error("Packed order status migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
