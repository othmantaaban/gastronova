import { z } from "zod"
import { currencyCode, isoDate } from "./common.validators"

const range = {
  date_from: isoDate.optional(),
  date_to: isoDate.optional(),
  currency: currencyCode.optional(),
}

export const dashboardRangeQuery = z.object(range).refine(
  (v) => !v.date_from || !v.date_to || Date.parse(v.date_from) <= Date.parse(v.date_to),
  { message: "`date_from` must be before `date_to`", path: ["date_from"] }
)
export type DashboardRangeQuery = z.infer<typeof dashboardRangeQuery>

export const salesQuery = z
  .object({ ...range, interval: z.enum(["day", "week", "month"]).default("day") })
  .refine((v) => !v.date_from || !v.date_to || Date.parse(v.date_from) <= Date.parse(v.date_to), {
    message: "`date_from` must be before `date_to`",
    path: ["date_from"],
  })
export type SalesQuery = z.infer<typeof salesQuery>

export const topProductsQuery = z.object({
  ...range,
  limit: z.coerce.number().int().min(1).max(50).default(10),
  kind: z.enum(["machine", "mould"]).optional(),
})
export type TopProductsQuery = z.infer<typeof topProductsQuery>

export const recentOrdersQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) })
export type RecentOrdersQuery = z.infer<typeof recentOrdersQuery>
