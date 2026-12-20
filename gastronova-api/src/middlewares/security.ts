import cors from "cors"
import type { RequestHandler } from "express"
import rateLimit from "express-rate-limit"
import helmet from "helmet"
import { env } from "../config/env"

const tooMany = {
  error: { code: "RATE_LIMITED", message: "Too many requests, please slow down and retry shortly" },
}

export const securityHeaders: RequestHandler = helmet()

const allowed = new Set(env.CORS_ORIGINS)

export const corsPolicy: RequestHandler = cors({
  origin(origin, cb) {
    // Non-browser clients (curl, server-to-server) send no Origin header.
    if (!origin) return cb(null, true)
    if (allowed.has(origin)) return cb(null, true)
    // In development with no allow-list configured, be permissive.
    if (!env.isProd && allowed.size === 0) return cb(null, true)
    return cb(null, false)
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  maxAge: 600,
})

export const globalRateLimit: RequestHandler = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
})

/** Brute-force protection for credential endpoints. */
export const authRateLimit: RequestHandler = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany,
})
