import { z } from "zod"
import { boolString, currencyCode, email, isoDate, pagination, password, phone, sortOrder } from "./common.validators"

export const listClientsQuery = z.object({
  ...pagination,
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "archived"]).optional(),
  tag: z.string().trim().max(50).optional(),
  has_orders: boolString.optional(),
  created_from: isoDate.optional(),
  created_to: isoDate.optional(),
  currency: currencyCode.optional(),
  sort: z.enum(["created_at", "name", "email", "order_count", "total_spend", "last_order_at"]).default("created_at"),
  order: sortOrder,
})
export type ListClientsQuery = z.infer<typeof listClientsQuery>

const tags = z.array(z.string().trim().min(1).max(50)).max(25)

export const createClientBody = z.object({
  email,
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  phone: phone.optional(),
  company_name: z.string().trim().max(150).optional(),
  tax_id: z.string().trim().max(50).optional(),
  preferred_language: z.enum(["en", "fr", "ar", "es"]).optional(),
  preferred_currency: currencyCode.optional(),
  tags: tags.optional(),
  notes: z.string().max(5000).optional(),
  /** When provided the client gets a login. Otherwise a record-only (no login) client is created. */
  password: password.optional(),
})
export type CreateClientBody = z.infer<typeof createClientBody>

export const updateClientBody = z
  .object({
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    phone: phone.nullable(),
    company_name: z.string().trim().max(150).nullable(),
    tax_id: z.string().trim().max(50).nullable(),
    preferred_language: z.enum(["en", "fr", "ar", "es"]),
    preferred_currency: currencyCode,
    tags,
    notes: z.string().max(5000).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateClientBody = z.infer<typeof updateClientBody>
