import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pool from "../config/db.js";

const migrationPath = fileURLToPath(new URL("../migrations/002_newsletter_subscribers.sql", import.meta.url));

try {
  const migration = await fs.readFile(migrationPath, "utf8");
  await pool.query(migration);
  console.log("Newsletter subscribers migration completed.");
} catch (error) {
  console.error("Newsletter subscribers migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
