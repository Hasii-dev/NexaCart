import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const { Pool } = pg;
const envPath = fileURLToPath(new URL("../../.env", import.meta.url));
dotenv.config({ path: envPath, quiet: true });

const requiredEnv = [
  "NEON_DB_HOST",
  "NEON_DB_PORT",
  "NEON_DB_NAME",
  "NEON_DB_USER",
  "NEON_DB_PASSWORD",
];
const missingEnv = requiredEnv.filter((name) => !process.env[name]?.trim());

if (missingEnv.length) {
  console.error(`Order status migration stopped: missing required environment variables: ${missingEnv.join(", ")}.`);
  process.exitCode = 1;
} else {
  const host = process.env.NEON_DB_HOST.trim();
  const database = process.env.NEON_DB_NAME.trim();
  const port = Number(process.env.NEON_DB_PORT);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("Order status migration stopped: NEON_DB_PORT must be a valid TCP port.");
    process.exitCode = 1;
  } else {
    const pool = new Pool({
      host,
      port,
      database,
      user: process.env.NEON_DB_USER.trim(),
      password: process.env.NEON_DB_PASSWORD,
      ssl: { rejectUnauthorized: true },
    });

    const migrationPath = fileURLToPath(new URL("../migrations/009_order_status_standardize.sql", import.meta.url));

    console.log(`Running order status standardization against Neon database "${database}" on host "${host}".`);

    try {
      const migration = await fs.readFile(migrationPath, "utf8");
      await pool.query(migration);
      console.log("Order status standardization migration completed.");
    } catch {
      console.error("Order status standardization migration failed. No connection credentials were logged.");
      process.exitCode = 1;
    } finally {
      await pool.end();
    }
  }
}
