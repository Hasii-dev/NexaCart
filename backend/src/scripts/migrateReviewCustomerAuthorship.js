import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/005_review_customer_authorship.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Review customer authorship migration completed.");
} catch (error) {
  console.error("Review customer authorship migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
