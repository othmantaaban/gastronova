import { defineConfig, loadEnv } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const isProd = process.env.NODE_ENV === "production"
const jwtSecret = process.env.JWT_SECRET || (isProd ? "" : "dev-medusa-jwt-secret-change-me")
const cookieSecret = process.env.COOKIE_SECRET || (isProd ? "" : "dev-medusa-cookie-secret-change-me")

if (isProd && (!jwtSecret || !cookieSecret)) {
  throw new Error("JWT_SECRET and COOKIE_SECRET must be set in production")
}

/**
 * Medusa (commerce core) configuration.
 *
 * - The Medusa Admin dashboard is disabled: GastroNova ships its own admin/staff API
 *   under `/api/*` (Express layer, see `src/api`).
 * - Custom commerce data lives in the `gastronova` module (`src/medusa/modules/gastronova`).
 */
module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Plain Postgres (local / docker-compose) needs SSL off; set DATABASE_SSL=true for hosted DBs (Neon, RDS, ...).
    databaseDriverOptions: {
      connection: { ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false },
    },
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:8000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:7001",
      authCors: process.env.AUTH_CORS || "http://localhost:8000",
      jwtSecret,
      cookieSecret,
    },
  },
  admin: {
    disable: true,
  },
  modules: [
    {
      resolve: "./src/medusa/modules/gastronova",
    },
    {
      // Local file storage for product images. Override UPLOAD_BACKEND_URL when
      // the API is not served from http://localhost:9000.
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              backend_url: process.env.UPLOAD_BACKEND_URL || "http://localhost:9000/static",
            },
          },
        ],
      },
    },
  ],
})
