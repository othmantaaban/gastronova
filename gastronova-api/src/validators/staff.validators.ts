import { z } from "zod"
import { pagination, sortOrder } from "./common.validators"

export const listStaffQuery = z.object({
  ...pagination,
  q: z.string().trim().max(100).optional(),
  role: z.enum(["admin", "staff"]).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sort: z.enum(["created_at", "email", "name"]).default("created_at"),
  order: sortOrder,
})
export type ListStaffQuery = z.infer<typeof listStaffQuery>

export const updateStaffBody = z
  .object({
    first_name: z.string().trim().min(1).max(100).optional(),
    last_name: z.string().trim().min(1).max(100).optional(),
    role: z.enum(["admin", "staff"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Provide at least one field to update" })
export type UpdateStaffBody = z.infer<typeof updateStaffBody>
