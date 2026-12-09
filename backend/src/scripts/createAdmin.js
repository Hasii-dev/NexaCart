
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import pool from "../config/db.js";

const rl = readline.createInterface({
  input: stdin,
  output: stdout,
});

async function createAdmin() {
  try {
    const name = await rl.question("Admin name: ");
    const email = (
      await rl.question("Admin email: ")
    ).trim().toLowerCase();
    const password = await rl.question("Admin password: ");

    if (!name.trim() || !email || password.length < 8) {
      console.log("Enter a name, valid email and password of at least 8 characters.");
      return;
    }

    const existing = await pool.query(
      "SELECT id FROM admin_users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      console.log("An admin with this email already exists.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await pool.query(
      `INSERT INTO admin_users (name, email, password_hash)
       VALUES ($1, $2, $3)`,
      [name.trim(), email, passwordHash]
    );

    console.log("Admin account created successfully!");
  } catch (error) {
    console.error("Error creating admin:", error.message);
  } finally {
    rl.close();
    await pool.end();
  }
}

createAdmin();
