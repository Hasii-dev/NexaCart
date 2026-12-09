import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/003_customer_recently_viewed.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Recently viewed products migration completed.");
} catch (error) {
  console.error("Recently viewed products migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
