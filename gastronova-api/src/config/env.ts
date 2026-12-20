import { z } from "zod"

const csv = z
  .string()
  .default("")
  .transform((v) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  )

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  JWT_ACCESS_SECRET: z.string().min(16).default("dev-access-secret-change-me-please-0001"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-refresh-secret-change-me-please-0002"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(60),

  CORS_ORIGINS: csv,
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  DEFAULT_CURRENCY_CODE: z.string().length(3).default("eur"),
  LOW_STOCK_THRESHOLD: z.coerce.number().int().nonnegative().default(5),
  SHIPPING_FLAT_RATE: z.coerce.number().nonnegative().default(49),
  FREE_SHIPPING_THRESHOLD: z.coerce.number().nonnegative().default(1500),

  UPLOAD_BACKEND_URL: z.string().url().default("http://localhost:9000/static"),
  UPLOAD_MAX_FILE_SIZE_MB: z.coerce.number().int().positive().max(50).default(10),
})

const parsed = schema.parse(process.env)

if (parsed.NODE_ENV === "production") {
  const weak = (s: string) => s.length < 32 || s.startsWith("dev-")
  if (weak(parsed.JWT_ACCESS_SECRET) || weak(parsed.JWT_REFRESH_SECRET)) {
    throw new Error(
      "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set to strong (>= 32 chars) values in production"
    )
  }
  if (parsed.JWT_ACCESS_SECRET === parsed.JWT_REFRESH_SECRET) {
    throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ")
  }
}

export const env = {
  ...parsed,
  isProd: parsed.NODE_ENV === "production",
  DEFAULT_CURRENCY_CODE: parsed.DEFAULT_CURRENCY_CODE.toLowerCase(),
} as const

export type Env = typeof env
