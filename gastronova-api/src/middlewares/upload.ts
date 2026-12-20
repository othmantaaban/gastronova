import type { RequestHandler } from "express"
import multer from "multer"
import { env } from "../config/env"
import { badRequest } from "../utils/errors"

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.UPLOAD_MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      callback(badRequest("Only JPEG, PNG, WebP and GIF images are allowed"), false)
      return
    }
    callback(null, true)
  },
})

/** Multipart parser for product image uploads. The parsed file lands on `req.file`. */
export const productImageUpload: RequestHandler = (req, res, next) => {
  upload.single("file")(req, res, (error: unknown) => {
    if (!error) return next()
    const code = error instanceof Error ? (error as Error & { code?: unknown }).code : undefined
    if (typeof code === "string" && code.startsWith("LIMIT_")) {
      return next(badRequest(error instanceof Error ? error.message : "Invalid image upload"))
    }
    next(error instanceof Error ? error : new Error("Invalid image upload"))
  })
}
