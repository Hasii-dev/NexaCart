import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

export const productUploadDirectory = fileURLToPath(
  new URL("../../uploads/products/", import.meta.url)
);

const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 5 * 1024 * 1024;

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 1, fields: 20, fieldSize: 16 * 1024, parts: 21 },
  fileFilter(_req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error("Choose a JPG, JPEG, PNG, or WEBP image.");
      error.code = "UNSUPPORTED_IMAGE_TYPE";
      return callback(error);
    }
    return callback(null, true);
  },
});

export function receiveProductImage(req, res, next) {
  imageUpload.single("image")(req, res, (error) => {
    if (!error) return next();

    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Image must be 5 MB or smaller."
      : error.code === "LIMIT_UNEXPECTED_FILE"
        ? "Upload one image using the image field."
        : error.message || "Image upload failed.";

    return res.status(400).json({ success: false, message });
  });
}

function getImageExtension(file) {
  const bytes = file.buffer;

  if (file.mimetype === "image/jpeg" && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (file.mimetype === "image/png" && bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (file.mimetype === "image/webp" && bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";

  return null;
}

export async function saveProductImage(file) {
  if (!file) return null;

  const extension = getImageExtension(file);
  if (!extension) {
    const error = new Error("The uploaded file is not a valid JPG, PNG, or WEBP image.");
    error.statusCode = 400;
    throw error;
  }

  const filename = `${crypto.randomUUID()}.${extension}`;
  await fs.mkdir(productUploadDirectory, { recursive: true });
  await fs.writeFile(path.join(productUploadDirectory, filename), file.buffer, { flag: "wx", mode: 0o644 });
  return `/uploads/products/${filename}`;
}

export async function deleteProductImage(imagePath) {
  const match = /^\/uploads\/products\/([\da-f-]+\.(?:jpg|png|webp))$/i.exec(imagePath || "");
  if (!match) return;

  try {
    await fs.unlink(path.join(productUploadDirectory, match[1]));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
