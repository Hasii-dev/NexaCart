import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/006_order_lookup_indexes.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Order lookup indexes migration completed.");
} catch (error) {
  console.error("Order lookup indexes migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
