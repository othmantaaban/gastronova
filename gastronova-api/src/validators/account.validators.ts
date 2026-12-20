import { z } from "zod"
import { addressInput, currencyCode, password, phone } from "./common.validators"

export const updateProfileBody = z
  .object({
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    phone: phone.nullable(),
    company_name: z.string().trim().max(150).nullable(),
    tax_id: z.string().trim().max(50).nullable(),
    preferred_language: z.enum(["en", "fr", "ar", "es"]),
    preferred_currency: currencyCode,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateProfileBody = z.infer<typeof updateProfileBody>

/** Self-service profile fields supported by both client and staff/admin accounts. */
export const updateMeBody = z
  .object({
    first_name: z.string().trim().min(1).max(100),
    last_name: z.string().trim().min(1).max(100),
    phone: phone.nullable(),
    company_name: z.string().trim().max(150).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateMeBody = z.infer<typeof updateMeBody>

const addressExtras = z.object({
  address_name: z.string().trim().max(100).optional(),
  is_default_shipping: z.boolean().optional(),
  is_default_billing: z.boolean().optional(),
})

export const createAddressBody = addressInput.merge(addressExtras)
export type CreateAddressBody = z.infer<typeof createAddressBody>

export const updateAddressBody = addressInput
  .merge(addressExtras)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one field to update" })
export type UpdateAddressBody = z.infer<typeof updateAddressBody>

export const setDefaultAddressBody = z.object({
  type: z.enum(["shipping", "billing", "both"]).default("both"),
})
export type SetDefaultAddressBody = z.infer<typeof setDefaultAddressBody>

export const changePasswordBody = z.object({
  current_password: z.string().min(1).max(128),
  new_password: password,
})
export type ChangePasswordBody = z.infer<typeof changePasswordBody>

export const updatePreferencesBody = z
  .object({
    order_updates: z.boolean(),
    promotions: z.boolean(),
    product_news: z.boolean(),
    preferred_language: z.enum(["en", "fr", "ar", "es"]),
    preferred_currency: currencyCode,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Provide at least one preference to update" })
export type UpdatePreferencesBody = z.infer<typeof updatePreferencesBody>

export const addressIdParam = z.object({ id: z.string().min(1).max(100) })
