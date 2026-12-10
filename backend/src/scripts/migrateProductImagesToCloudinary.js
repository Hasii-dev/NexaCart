
import dotenv from "dotenv";
import pg from "pg";
import { v2 as cloudinary } from "cloudinary";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(scriptDirectory, "../../.env") });

const { Pool } = pg;

const requiredVariables = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing environment variable: ${variable}`);
  }
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: false,
});

const imageDirectory = path.resolve(scriptDirectory, "../../uploads/products");

function uploadImage(buffer, publicId) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "nexacart/products",
        public_id: publicId,
        resource_type: "image",
        overwrite: true,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    uploadStream.end(buffer);
  });
}

async function migrate() {
  try {
    const result = await pool.query(
      `SELECT id, image_url
       FROM products
       WHERE image_url LIKE '/uploads/products/%'
       ORDER BY id`
    );

    console.log(`Found ${result.rows.length} product images to migrate.`);

    let migrated = 0;

    for (const product of result.rows) {
      const match = /^\/uploads\/products\/([a-f0-9-]+\.(?:jpg|jpeg|png|webp))$/i.exec(
        product.image_url
      );

      if (!match) {
        throw new Error(`Unexpected image path for product ${product.id}`);
      }

      const filename = match[1];
      const localPath = path.join(imageDirectory, filename);
      const buffer = await fs.readFile(localPath);
      const publicId = path.parse(filename).name;

      const uploaded = await uploadImage(buffer, publicId);

      if (!uploaded.secure_url) {
        throw new Error(`Cloudinary did not return a secure URL for product ${product.id}`);
      }

      const updated = await pool.query(
        `UPDATE products
         SET image_url = $1
         WHERE id = $2 AND image_url = $3
         RETURNING id`,
        [uploaded.secure_url, product.id, product.image_url]
      );

      if (!updated.rows.length) {
        throw new Error(
          `Product ${product.id} changed during migration. Its uploaded image was kept in Cloudinary.`
        );
      }

      migrated++;
      console.log(`Migrated product ${product.id}: ${filename}`);
    }

    console.log(`Migration completed. Successfully migrated ${migrated} images.`);
    console.log("Original local image files were preserved.");
  } finally {
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error("Image migration failed:", error.message);
  process.exitCode = 1;
});
