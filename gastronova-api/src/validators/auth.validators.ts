import { z } from "zod"
import { currencyCode, email, password, phone } from "./common.validators"

export const registerBody = z.object({
  email,
  password,
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  phone: phone.optional(),
  company_name: z.string().trim().max(150).optional(),
  tax_id: z.string().trim().max(50).optional(),
  preferred_language: z.enum(["en", "fr", "ar", "es"]).optional(),
  preferred_currency: currencyCode.optional(),
})
export type RegisterBody = z.infer<typeof registerBody>

export const loginBody = z.object({ email, password: z.string().min(1).max(128) })
export type LoginBody = z.infer<typeof loginBody>

export const refreshBody = z.object({ refresh_token: z.string().min(20) })
export type RefreshBody = z.infer<typeof refreshBody>

export const forgotPasswordBody = z.object({ email })
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBody>

export const resetPasswordBody = z.object({ token: z.string().min(20), password })
export type ResetPasswordBody = z.infer<typeof resetPasswordBody>

export const createStaffBody = z.object({
  email,
  password,
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  role: z.enum(["admin", "staff"]).default("staff"),
})
export type CreateStaffBody = z.infer<typeof createStaffBody>
