import type { Response } from "express"
import { AccountService } from "../services/account.service"
import type { AppRequest } from "../types"
import { requireAuth, sendData, sendNoContent, validatedBody, validatedParams } from "../utils/http"
import type {
  ChangePasswordBody,
  CreateAddressBody,
  SetDefaultAddressBody,
  UpdateAddressBody,
  UpdateMeBody,
  UpdatePreferencesBody,
  UpdateProfileBody,
} from "../validators/account.validators"

const svc = (req: AppRequest) => new AccountService(req.scope)
const addrId = (req: AppRequest) => validatedParams<{ id: string }>(req).id

export const accountController = {
  async getProfile(req: AppRequest, res: Response) {
    sendData(res, await svc(req).getProfile(requireAuth(req)))
  },
  async updateProfile(req: AppRequest, res: Response) {
    sendData(res, await svc(req).updateProfile(requireAuth(req), validatedBody<UpdateProfileBody>(req)))
  },

  async getMe(req: AppRequest, res: Response) {
    sendData(res, await svc(req).getProfile(requireAuth(req)))
  },
  async updateMe(req: AppRequest, res: Response) {
    sendData(res, await svc(req).updateMe(requireAuth(req), validatedBody<UpdateMeBody>(req)))
  },

  async listAddresses(req: AppRequest, res: Response) {
    sendData(res, await svc(req).listAddresses(requireAuth(req)))
  },
  async createAddress(req: AppRequest, res: Response) {
    sendData(res, await svc(req).createAddress(requireAuth(req), validatedBody<CreateAddressBody>(req)), 201)
  },
  async updateAddress(req: AppRequest, res: Response) {
    sendData(res, await svc(req).updateAddress(requireAuth(req), addrId(req), validatedBody<UpdateAddressBody>(req)))
  },
  async deleteAddress(req: AppRequest, res: Response) {
    await svc(req).deleteAddress(requireAuth(req), addrId(req))
    sendNoContent(res)
  },
  async setDefaultAddress(req: AppRequest, res: Response) {
    sendData(
      res,
      await svc(req).setDefaultAddress(requireAuth(req), addrId(req), validatedBody<SetDefaultAddressBody>(req))
    )
  },

  async changePassword(req: AppRequest, res: Response) {
    const { current_password, new_password } = validatedBody<ChangePasswordBody>(req)
    await svc(req).changePassword(requireAuth(req), current_password, new_password)
    sendData(res, { message: "Password changed. All other sessions have been signed out." })
  },

  async getPreferences(req: AppRequest, res: Response) {
    sendData(res, await svc(req).getPreferences(requireAuth(req)))
  },
  async updatePreferences(req: AppRequest, res: Response) {
    sendData(res, await svc(req).updatePreferences(requireAuth(req), validatedBody<UpdatePreferencesBody>(req)))
  },
}
