import { Modules } from "@medusajs/framework/utils"
import { GASTRONOVA_MODULE } from "../medusa/modules/gastronova"
import type GastronovaModuleService from "../medusa/modules/gastronova/service"
import { registerClientWorkflow } from "../medusa/workflows/register-client"
import type { Container } from "../types"
import { db } from "../utils/db"
import { conflict, notFound } from "../utils/errors"
import { boundary } from "../utils/dates"
import { env } from "../config/env"
import { AuthService } from "./auth.service"
import type { CreateClientBody, ListClientsQuery, UpdateClientBody } from "../validators/clients.validators"

export interface ClientListRow {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  phone: string | null
  company_name: string | null
  created_at: string
  status: "active" | "archived"
  tags: string[]
  order_count: number
  total_spend: number
  last_order_at: string | null
}

export interface ProfileUpdate {
  first_name?: string
  last_name?: string
  phone?: string | null
  company_name?: string | null
  tax_id?: string | null
  preferred_language?: string
  preferred_currency?: string
  tags?: string[]
  notes?: string | null
}

export class ClientService {
  private readonly gn: GastronovaModuleService

  constructor(private readonly container: Container) {
    this.gn = container.resolve(GASTRONOVA_MODULE)
  }

  private get customers() {
    return this.container.resolve(Modules.CUSTOMER)
  }

  // ───────────────────────── list / search / filter ─────────────────────────

  async list(q: ListClientsQuery) {
    const currency = q.currency ?? env.DEFAULT_CURRENCY_CODE
    const where: string[] = ["c.deleted_at IS NULL"]
    const b: Record<string, unknown> = { currency, limit: q.limit, offset: (q.page - 1) * q.limit }

    if (q.q) {
      where.push(
        "(c.email ILIKE :q OR c.first_name ILIKE :q OR c.last_name ILIKE :q OR c.company_name ILIKE :q OR (COALESCE(c.first_name,'') || ' ' || COALESCE(c.last_name,'')) ILIKE :q)"
      )
      b.q = `%${q.q.replace(/[%_\\]/g, "\\$&")}%`
    }
    if (q.status) {
      where.push("COALESCE(p.status,'active') = :status")
      b.status = q.status
    }
    if (q.tag) {
      where.push(":tag = ANY(COALESCE(p.tags, ARRAY[]::text[]))")
      b.tag = q.tag
    }
    if (q.has_orders !== undefined) where.push(q.has_orders ? "COALESCE(o.order_count,0) > 0" : "COALESCE(o.order_count,0) = 0")
    if (q.created_from) {
      where.push("c.created_at >= :created_from")
      b.created_from = boundary(q.created_from, "start")
    }
    if (q.created_to) {
      where.push("c.created_at <= :created_to")
      b.created_to = boundary(q.created_to, "end")
    }

    const sortCol: Record<ListClientsQuery["sort"], string> = {
      created_at: "c.created_at",
      name: "LOWER(COALESCE(c.last_name,'') || ' ' || COALESCE(c.first_name,''))",
      email: "LOWER(c.email)",
      order_count: "order_count",
      total_spend: "total_spend",
      last_order_at: "last_order_at",
    }
    const dir = q.order === "asc" ? "ASC" : "DESC"

    const from = `
      FROM customer c
      LEFT JOIN client_profile p ON p.customer_id = c.id AND p.deleted_at IS NULL
      LEFT JOIN (
        SELECT customer_id,
               COUNT(*) AS order_count,
               SUM(total) FILTER (WHERE status NOT IN ('cancelled','refunded') AND currency_code = :currency) AS spend,
               MAX(placed_at) AS last_order_at
        FROM order_record WHERE deleted_at IS NULL GROUP BY customer_id
      ) o ON o.customer_id = c.id
      WHERE ${where.join(" AND ")}`

    const d = db(this.container)
    const [rows, count] = await Promise.all([
      d.rows<ClientListRow>(
        `SELECT c.id, c.email, c.first_name, c.last_name, c.phone, c.company_name, c.created_at,
                COALESCE(p.status,'active') AS status,
                COALESCE(p.tags, ARRAY[]::text[]) AS tags,
                CAST(COALESCE(o.order_count,0) AS integer) AS order_count,
                CAST(COALESCE(o.spend,0) AS float) AS total_spend,
                o.last_order_at AS last_order_at
         ${from}
         ORDER BY ${sortCol[q.sort]} ${dir} NULLS LAST, c.id ASC
         LIMIT :limit OFFSET :offset`,
        b
      ),
      d.one<{ total: string }>(`SELECT COUNT(*) AS total ${from}`, b),
    ])
    return { items: rows, total: Number(count?.total ?? 0), currency }
  }

  // ───────────────────────── detail ─────────────────────────

  async detail(customerId: string) {
    const customer = await this.customers.retrieveCustomer(customerId, { relations: ["addresses"] }).catch(() => null)
    if (!customer) throw notFound("Client")
    const [profile] = await this.gn.listClientProfiles({ customer_id: customerId })

    const d = db(this.container)
    const spend = await d.rows<{ currency_code: string; orders: string; spend: number; avg: number }>(
      `SELECT currency_code,
              COUNT(*) AS orders,
              CAST(COALESCE(SUM(total) FILTER (WHERE status NOT IN ('cancelled','refunded')),0) AS float) AS spend,
              CAST(COALESCE(AVG(total) FILTER (WHERE status NOT IN ('cancelled','refunded')),0) AS float) AS avg
       FROM order_record WHERE customer_id = :id AND deleted_at IS NULL GROUP BY currency_code`,
      { id: customerId }
    )
    const recent = await this.gn.listOrderRecords(
      { customer_id: customerId },
      { order: { placed_at: "DESC" }, take: 10 }
    )

    return {
      id: customer.id,
      email: customer.email,
      first_name: customer.first_name,
      last_name: customer.last_name,
      phone: customer.phone,
      company_name: customer.company_name,
      has_login: customer.has_account,
      created_at: customer.created_at,
      addresses: customer.addresses,
      profile: profile ?? null,
      stats: {
        order_count: spend.reduce((n, r) => n + Number(r.orders), 0),
        total_spend_by_currency: Object.fromEntries(spend.map((r) => [r.currency_code, r.spend])),
        average_order_value_by_currency: Object.fromEntries(spend.map((r) => [r.currency_code, r.avg])),
      },
      recent_orders: recent.map((o) => ({
        id: o.order_id,
        display_id: o.display_id,
        status: o.status,
        total: o.total,
        currency_code: o.currency_code,
        placed_at: o.placed_at,
      })),
    }
  }

  // ───────────────────────── create / update ─────────────────────────

  async create(input: CreateClientBody) {
    if (input.password) {
      const { result } = await registerClientWorkflow(this.container).run({
        // @ts-ignore
        input: { ...input, password: input.password },
      })
      if (input.tags || input.notes) {
        await this.gn.updateClientProfiles({ id: result.profile.id, tags: input.tags, notes: input.notes })
      }
      return this.detail(result.customer.id)
    }

    const existing = await this.customers.listCustomers({ email: input.email })
    if (existing.length) throw conflict("A client with this email already exists")
    const customer = await this.customers.createCustomers({
      email: input.email,
      first_name: input.first_name,
      last_name: input.last_name,
      phone: input.phone,
      company_name: input.company_name,
      has_account: false,
    })
    try {
      await this.gn.createClientProfiles({
        customer_id: customer.id,
        tax_id: input.tax_id ?? null,
        preferred_language: input.preferred_language ?? "en",
        preferred_currency: input.preferred_currency ?? env.DEFAULT_CURRENCY_CODE,
        tags: input.tags ?? [],
        notes: input.notes ?? null,
      })
    } catch (err) {
      await this.customers.deleteCustomers(customer.id).catch(() => undefined)
      throw err
    }
    return this.detail(customer.id)
  }

  /** Shared by admin client updates and the client's own account update. */
  async updateProfile(customerId: string, patch: ProfileUpdate) {
    const customer = await this.customers.retrieveCustomer(customerId).catch(() => null)
    if (!customer) throw notFound("Client")

    const customerPatch: Record<string, unknown> = {}
    for (const k of ["first_name", "last_name", "phone", "company_name"] as const) {
      if (patch[k] !== undefined) customerPatch[k] = patch[k]
    }
    if (Object.keys(customerPatch).length) await this.customers.updateCustomers(customerId, customerPatch)

    const profilePatch: Record<string, unknown> = {}
    for (const k of ["tax_id", "preferred_language", "preferred_currency", "tags", "notes"] as const) {
      if (patch[k] !== undefined) profilePatch[k] = patch[k]
    }
    if (Object.keys(profilePatch).length) {
      const [profile] = await this.gn.listClientProfiles({ customer_id: customerId })
      if (profile) await this.gn.updateClientProfiles({ id: profile.id, ...profilePatch })
      else await this.gn.createClientProfiles({ customer_id: customerId, ...profilePatch })
    }
    return this.detail(customerId)
  }

  async update(customerId: string, patch: UpdateClientBody) {
    return this.updateProfile(customerId, patch)
  }

  // ───────────────────────── deactivate / reactivate ─────────────────────────

  async setStatus(customerId: string, status: "active" | "archived") {
    const customer = await this.customers.retrieveCustomer(customerId).catch(() => null)
    if (!customer) throw notFound("Client")
    let [profile] = await this.gn.listClientProfiles({ customer_id: customerId })
    if (!profile) profile = await this.gn.createClientProfiles({ customer_id: customerId, status })
    else if (profile.status !== status) await this.gn.updateClientProfiles({ id: profile.id, status })

    // Lock the client out immediately: kill every refresh token (access tokens expire within minutes).
    if (status === "archived" && profile.auth_identity_id) {
      await new AuthService(this.container).revokeAllSessionsFor(profile.auth_identity_id)
    }
    return this.detail(customerId)
  }
}
