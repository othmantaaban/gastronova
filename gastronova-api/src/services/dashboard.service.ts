import { env } from "../config/env"
import { REVENUE_STATUSES } from "../medusa/modules/gastronova/order-status"
import type { Container } from "../types"
import { addDays, boundary } from "../utils/dates"
import { db } from "../utils/db"
import { round2 } from "../utils/money"
import { MOULDS_CATEGORY_HANDLE } from "./product.service"
import type {
  DashboardRangeQuery,
  RecentOrdersQuery,
  SalesQuery,
  TopProductsQuery,
} from "../validators/dashboard.validators"

const REVENUE = REVENUE_STATUSES.map((s) => `'${s}'`).join(",") // constants only, never user input

interface Range {
  from: Date
  to: Date
  currency: string
}

/** Defaults to the last 30 days. Revenue is reported in a single currency (no FX mixing). */
function resolve(q: { date_from?: string; date_to?: string; currency?: string }): Range {
  const to = q.date_to ? boundary(q.date_to, "end") : new Date()
  const from = q.date_from ? boundary(q.date_from, "start") : addDays(to, -30)
  return { from, to, currency: q.currency ?? env.DEFAULT_CURRENCY_CODE }
}

export class DashboardService {
  constructor(private readonly container: Container) {}

  private get d() {
    return db(this.container)
  }

  async overview(q: DashboardRangeQuery) {
    const r = resolve(q)

    const kpi = await this.d.one<{ revenue: number; orders: string; revenue_orders: string }>(
      `SELECT CAST(COALESCE(SUM(total) FILTER (WHERE status IN (${REVENUE})),0) AS float) AS revenue,
              COUNT(*) AS orders,
              COUNT(*) FILTER (WHERE status IN (${REVENUE})) AS revenue_orders
         FROM order_record
        WHERE deleted_at IS NULL AND currency_code = :currency AND placed_at BETWEEN :from AND :to`,
      { from: r.from, to: r.to, currency: r.currency }
    )
    const newClients = await this.d.one<{ n: string }>(
      `SELECT COUNT(*) AS n FROM customer c
        WHERE c.deleted_at IS NULL AND c.created_at BETWEEN :from AND :to`,
      { from: r.from, to: r.to }
    )
    const low = await this.lowStock(env.LOW_STOCK_THRESHOLD)

    const revenue = round2(Number(kpi?.revenue ?? 0))
    const revenueOrders = Number(kpi?.revenue_orders ?? 0)
    return {
      range: { from: r.from.toISOString(), to: r.to.toISOString(), currency: r.currency },
      total_revenue: revenue,
      order_count: Number(kpi?.orders ?? 0),
      average_order_value: revenueOrders ? round2(revenue / revenueOrders) : 0,
      new_clients: Number(newClients?.n ?? 0),
      low_stock_items: low.length,
      low_stock_threshold: env.LOW_STOCK_THRESHOLD,
    }
  }

  async salesOverTime(q: SalesQuery) {
    const r = resolve(q)
    // `interval` is a validated enum, safe to inline as a date_trunc unit.
    const rows = await this.d.rows<{ bucket: Date; revenue: number; orders: string }>(
      `SELECT date_trunc('${q.interval}', placed_at AT TIME ZONE 'UTC') AS bucket,
              CAST(COALESCE(SUM(total) FILTER (WHERE status IN (${REVENUE})),0) AS float) AS revenue,
              COUNT(*) AS orders
         FROM order_record
        WHERE deleted_at IS NULL AND currency_code = :currency AND placed_at BETWEEN :from AND :to
        GROUP BY 1 ORDER BY 1`,
      { from: r.from, to: r.to, currency: r.currency }
    )
    return {
      interval: q.interval,
      currency: r.currency,
      series: rows.map((x) => ({
        period: new Date(x.bucket).toISOString().slice(0, 10),
        revenue: round2(Number(x.revenue)),
        orders: Number(x.orders),
      })),
    }
  }

  async statusBreakdown(q: DashboardRangeQuery) {
    const r = resolve(q)
    const rows = await this.d.rows<{ status: string; count: string; total: number }>(
      `SELECT status, COUNT(*) AS count, CAST(COALESCE(SUM(total),0) AS float) AS total
         FROM order_record
        WHERE deleted_at IS NULL AND currency_code = :currency AND placed_at BETWEEN :from AND :to
        GROUP BY status`,
      { from: r.from, to: r.to, currency: r.currency }
    )
    return {
      currency: r.currency,
      breakdown: rows.map((x) => ({ status: x.status, count: Number(x.count), total: round2(Number(x.total)) })),
    }
  }

  async topProducts(q: TopProductsQuery) {
    const r = resolve(q)
    const kindFilter =
      q.kind === "mould" ? "AND is_mould" : q.kind === "machine" ? "AND NOT is_mould" : ""
    const rows = await this.d.rows<{
      product_id: string
      title: string
      thumbnail: string | null
      units: string
      revenue: number
      is_mould: boolean
    }>(
      `WITH mould_cats AS (
         SELECT c.id FROM product_category c WHERE c.deleted_at IS NULL AND (c.handle = :root OR c.parent_category_id IN (
           SELECT id FROM product_category WHERE handle = :root))
       ),
       lines AS (
         SELECT i->>'product_id' AS product_id,
                i->>'product_title' AS title,
                i->>'thumbnail' AS thumbnail,
                (i->>'quantity')::int AS qty,
                (i->>'total')::float AS total
           FROM order_record o, jsonb_array_elements(o.items) i
          WHERE o.deleted_at IS NULL AND o.currency_code = :currency
            AND o.status IN (${REVENUE}) AND o.placed_at BETWEEN :from AND :to
       ),
       agg AS (
         SELECT l.product_id, MAX(l.title) AS title, MAX(l.thumbnail) AS thumbnail,
                SUM(l.qty) AS units, SUM(l.total) AS revenue,
                EXISTS (SELECT 1 FROM product_category_product pcp
                          WHERE pcp.product_id = l.product_id AND pcp.product_category_id IN (SELECT id FROM mould_cats)) AS is_mould
           FROM lines l GROUP BY l.product_id
       )
       SELECT * FROM agg WHERE TRUE ${kindFilter}
       ORDER BY units DESC, revenue DESC LIMIT :limit`,
      { from: r.from, to: r.to, currency: r.currency, root: MOULDS_CATEGORY_HANDLE, limit: q.limit }
    )
    return {
      currency: r.currency,
      items: rows.map((x) => ({
        product_id: x.product_id,
        title: x.title,
        thumbnail: x.thumbnail,
        kind: x.is_mould ? "mould" : "machine",
        units_sold: Number(x.units),
        revenue: round2(Number(x.revenue)),
      })),
    }
  }

  async recentOrders(q: RecentOrdersQuery) {
    const rows = await this.d.rows<{
      order_id: string
      display_id: number | null
      email: string
      status: string
      total: number
      currency_code: string
      placed_at: Date
    }>(
      `SELECT order_id, display_id, email, status, total, currency_code, placed_at
         FROM order_record WHERE deleted_at IS NULL ORDER BY placed_at DESC LIMIT :limit`,
      { limit: q.limit }
    )
    return rows.map((x) => ({
      id: x.order_id,
      display_id: x.display_id,
      email: x.email,
      status: x.status,
      total: x.total,
      currency_code: x.currency_code,
      placed_at: x.placed_at,
    }))
  }

  async lowStock(threshold: number) {
    return this.d.rows<{
      variant_id: string
      sku: string | null
      product_id: string
      product_title: string
      variant_title: string
      available_quantity: number
    }>(
      `SELECT v.id AS variant_id, v.sku, p.id AS product_id, p.title AS product_title, v.title AS variant_title,
              CAST(COALESCE(SUM(il.stocked_quantity - il.reserved_quantity),0) AS integer) AS available_quantity
         FROM product_variant v
         JOIN product p ON p.id = v.product_id AND p.deleted_at IS NULL
         LEFT JOIN product_variant_inventory_item l ON l.variant_id = v.id AND l.deleted_at IS NULL
         LEFT JOIN inventory_level il ON il.inventory_item_id = l.inventory_item_id AND il.deleted_at IS NULL
        WHERE v.deleted_at IS NULL AND v.manage_inventory = true AND p.status = 'published'
        GROUP BY v.id, v.sku, p.id, p.title, v.title
       HAVING COALESCE(SUM(il.stocked_quantity - il.reserved_quantity),0) <= :threshold
        ORDER BY available_quantity ASC, p.title ASC
        LIMIT 100`,
      { threshold }
    )
  }
}
