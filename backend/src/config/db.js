
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.NODE_ENV === "production"
    ? { sslmode: "require" }
    : false,
});

pool.on("connect", () => {
  console.log("Connected to NexaCart PostgreSQL database!");
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL error:", err.message);
});

export default pool;
