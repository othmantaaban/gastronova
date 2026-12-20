import { z } from "zod"

export const idParam = z.object({ id: z.string().min(1).max(100) })

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}

export const sortOrder = z.enum(["asc", "desc"]).default("desc")

export const boolString = z
  .enum(["true", "false"])
  .transform((v) => v === "true")

/** ISO date (YYYY-MM-DD) or full ISO datetime. */
export const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), { message: "Must be an ISO-8601 date or datetime" })

export const currencyCode = z
  .string()
  .length(3)
  .transform((v) => v.toLowerCase())

export const countryCode = z
  .string()
  .length(2)
  .transform((v) => v.toLowerCase())

export const password = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128)
  .regex(/[a-z]/, "Password needs a lowercase letter")
  .regex(/[A-Z]/, "Password needs an uppercase letter")
  .regex(/[0-9]/, "Password needs a digit")

export const email = z.string().trim().toLowerCase().email().max(254)

export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()\-.]{6,20}$/, "Invalid phone number")

export const addressInput = z.object({
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  company: z.string().trim().max(150).optional(),
  phone: phone.optional(),
  address_1: z.string().trim().min(1).max(200),
  address_2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  province: z.string().trim().max(100).optional(),
  postal_code: z.string().trim().min(1).max(20),
  country_code: countryCode,
})

export type AddressInput = z.infer<typeof addressInput>
