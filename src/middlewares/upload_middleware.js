import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { HttpError } from "../utils/http_error.js";

const current_file = fileURLToPath(import.meta.url);
const current_dir = path.dirname(current_file);
const upload_dir = path.join(current_dir, "..", "uploads");

mkdirSync(upload_dir, { recursive: true });

const extensions_by_mime = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["application/pdf", ".pdf"],
]);

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, upload_dir),
  filename: (req, file, callback) => {
    const extension = extensions_by_mime.get(file.mimetype);
    callback(null, `${file.fieldname}-${randomUUID()}${extension}`);
  },
});

const file_filter = (req, file, callback) => {
  if (!extensions_by_mime.has(file.mimetype)) {
    return callback(
      new HttpError(415, "Only JPEG, PNG, WebP, and PDF files are allowed"),
    );
  }

  callback(null, true);
};

export const upload = multer({
  storage,
  fileFilter: file_filter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
});
