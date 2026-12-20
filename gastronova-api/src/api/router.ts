import express, { Router } from "express"
import { apiErrorHandler, apiNotFound } from "../middlewares/error-handler"
import { corsPolicy, globalRateLimit, securityHeaders } from "../middlewares/security"
import { accountRoutes } from "./routes/account.routes"
import { authRoutes } from "./routes/auth.routes"
import { clientsRoutes } from "./routes/clients.routes"
import { dashboardRoutes } from "./routes/dashboard.routes"
import { mouldsRoutes } from "./routes/moulds.routes"
import { ordersRoutes } from "./routes/orders.routes"
import { productsRoutes } from "./routes/products.routes"
import { staffRoutes } from "./routes/staff.routes"

/**
 * The GastroNova Express application layer. Mounted by Medusa at `/api`
 * (see `src/api/middlewares.ts`), so paths below are relative to `/api`.
 *
 *   route → validate (zod) → authenticate → authorize (RBAC) → controller → service → Medusa modules/workflows
 */
export const apiRouter = Router()

apiRouter.use(securityHeaders)
apiRouter.use(corsPolicy)
apiRouter.use(globalRateLimit)
apiRouter.use(express.json({ limit: "1mb" })) // no-op when Medusa's parser already ran

apiRouter.get("/health", (_req, res) => {
  res.json({ data: { status: "ok", service: "gastronova-api", time: new Date().toISOString() } })
})

apiRouter.use("/auth", authRoutes)
apiRouter.use("/account", accountRoutes)
apiRouter.use("/products", productsRoutes)
apiRouter.use("/moulds", mouldsRoutes)
apiRouter.use("/clients", clientsRoutes)
apiRouter.use("/orders", ordersRoutes)
apiRouter.use("/staff", staffRoutes)
apiRouter.use("/dashboard", dashboardRoutes)

apiRouter.use(apiNotFound)
apiRouter.use(apiErrorHandler)
