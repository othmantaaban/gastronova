import type { Response } from "express"
import { env } from "../config/env"
import { DashboardService } from "../services/dashboard.service"
import type { AppRequest } from "../types"
import { sendData, validatedQuery } from "../utils/http"
import type {
  DashboardRangeQuery,
  RecentOrdersQuery,
  SalesQuery,
  TopProductsQuery,
} from "../validators/dashboard.validators"

const svc = (req: AppRequest) => new DashboardService(req.scope)

export const dashboardController = {
  async overview(req: AppRequest, res: Response) {
    sendData(res, await svc(req).overview(validatedQuery<DashboardRangeQuery>(req)))
  },
  async sales(req: AppRequest, res: Response) {
    sendData(res, await svc(req).salesOverTime(validatedQuery<SalesQuery>(req)))
  },
  async orderStatus(req: AppRequest, res: Response) {
    sendData(res, await svc(req).statusBreakdown(validatedQuery<DashboardRangeQuery>(req)))
  },
  async topProducts(req: AppRequest, res: Response) {
    sendData(res, await svc(req).topProducts(validatedQuery<TopProductsQuery>(req)))
  },
  async recentOrders(req: AppRequest, res: Response) {
    sendData(res, await svc(req).recentOrders(validatedQuery<RecentOrdersQuery>(req)))
  },
  async lowStock(req: AppRequest, res: Response) {
    const items = await svc(req).lowStock(env.LOW_STOCK_THRESHOLD)
    sendData(res, { threshold: env.LOW_STOCK_THRESHOLD, items })
  },
}
