import { Router } from "express"
import { dashboardController as c } from "../../controllers/dashboard.controller"
import { authenticate } from "../../middlewares/authenticate"
import { staffOrAdmin } from "../../middlewares/authorize"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import {
  dashboardRangeQuery,
  recentOrdersQuery,
  salesQuery,
  topProductsQuery,
} from "../../validators/dashboard.validators"

export const dashboardRoutes = Router()

dashboardRoutes.use(authenticate, staffOrAdmin)

dashboardRoutes.get("/overview", validate({ query: dashboardRangeQuery }), handler(c.overview))
dashboardRoutes.get("/sales", validate({ query: salesQuery }), handler(c.sales))
dashboardRoutes.get("/order-status", validate({ query: dashboardRangeQuery }), handler(c.orderStatus))
dashboardRoutes.get("/top-products", validate({ query: topProductsQuery }), handler(c.topProducts))
dashboardRoutes.get("/recent-orders", validate({ query: recentOrdersQuery }), handler(c.recentOrders))
dashboardRoutes.get("/low-stock", handler(c.lowStock))
