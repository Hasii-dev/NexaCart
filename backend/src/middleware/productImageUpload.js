
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";

dotenv.config();

export const productUploadDirectory = fileURLToPath(
  new URL("../../uploads/products", import.meta.url)
);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 4 * 1024 * 1024;

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxImageSize,
    files: 1,
    fields: 20,
    fieldSize: 16 * 1024,
    parts: 21,
  },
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
      ? "Image must be 4 MB or smaller."
      : error.code === "LIMIT_UNEXPECTED_FILE"
        ? "Upload one image using the image field."
        : error.message || "Image upload failed.";

    return res.status(400).json({ success: false, message });
  });
}

function validateImage(file) {
  const bytes = file.buffer;

  if (
    file.mimetype === "image/jpeg" &&
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) return true;

  if (
    file.mimetype === "image/png" &&
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )
  ) return true;

  if (
    file.mimetype === "image/webp" &&
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) return true;

  return false;
}

function uploadToCloudinary(buffer, publicId) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "nexacart/products",
        public_id: publicId,
        resource_type: "image",
        overwrite: false,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    uploadStream.end(buffer);
  });
}

export async function saveProductImage(file) {
  if (!file) return null;

  if (!validateImage(file)) {
    const error = new Error(
      "The uploaded file is not a valid JPG, PNG, or WEBP image."
    );
    error.statusCode = 400;
    throw error;
  }

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new Error("Cloudinary image storage is not configured.");
  }

  const publicId = crypto.randomUUID();
  const result = await uploadToCloudinary(file.buffer, publicId);

  if (!result?.secure_url) {
    throw new Error("Cloudinary did not return a secure image URL.");
  }

  return result.secure_url;
}

export async function deleteProductImage(imageUrl) {
  if (!imageUrl || typeof imageUrl !== "string") return;

  let parsedUrl;

  try {
    parsedUrl = new URL(imageUrl);
  } catch {
    // Preserve legacy local image paths and invalid URLs.
    return;
  }

  if (parsedUrl.hostname !== "res.cloudinary.com") return;

  const segments = parsedUrl.pathname.split("/").filter(Boolean);
  const uploadIndex = segments.indexOf("upload");

  if (uploadIndex === -1) return;

  let publicIdSegments = segments.slice(uploadIndex + 1);

  if (publicIdSegments[0]?.startsWith("v") && /^v\d+$/.test(publicIdSegments[0])) {
    publicIdSegments = publicIdSegments.slice(1);
  }

  const publicIdWithExtension = publicIdSegments.join("/");
  const publicId = publicIdWithExtension.replace(/\.[^.]+$/, "");

  if (!publicId.startsWith("nexacart/products/")) return;

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });

  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error(`Cloudinary image deletion failed: ${result.result}`);
  }
}
