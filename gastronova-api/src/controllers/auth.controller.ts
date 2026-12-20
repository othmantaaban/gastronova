import { AuthService } from "../services/auth.service"
import type { AppRequest } from "../types"
import { requireAuth, sendData, sendNoContent, validatedBody } from "../utils/http"
import type {
  CreateStaffBody,
  ForgotPasswordBody,
  LoginBody,
  RefreshBody,
  RegisterBody,
  ResetPasswordBody,
} from "../validators/auth.validators"
import type { Response } from "express"

const meta = (req: AppRequest) => ({ ip: req.ip, userAgent: req.get("user-agent") })
const svc = (req: AppRequest) => new AuthService(req.scope)

export const authController = {
  async register(req: AppRequest, res: Response) {
    sendData(res, await svc(req).registerClient(validatedBody<RegisterBody>(req), meta(req)), 201)
  },

  async login(req: AppRequest, res: Response) {
    const { email, password } = validatedBody<LoginBody>(req)
    sendData(res, await svc(req).login(email, password, meta(req)))
  },

  async refresh(req: AppRequest, res: Response) {
    const { refresh_token } = validatedBody<RefreshBody>(req)
    sendData(res, await svc(req).refresh(refresh_token, meta(req)))
  },

  async logout(req: AppRequest, res: Response) {
    const { refresh_token } = validatedBody<RefreshBody>(req)
    await svc(req).logout(refresh_token)
    sendNoContent(res)
  },

  async forgotPassword(req: AppRequest, res: Response) {
    const { email } = validatedBody<ForgotPasswordBody>(req)
    const result = await svc(req).forgotPassword(email)
    sendData(res, {
      message: "If an account exists for that email, a reset link has been sent.",
      ...result,
    })
  },

  async resetPassword(req: AppRequest, res: Response) {
    const { token, password } = validatedBody<ResetPasswordBody>(req)
    await svc(req).resetPassword(token, password)
    sendData(res, { message: "Password updated. Please log in with your new password." })
  },

  async me(req: AppRequest, res: Response) {
    sendData(res, await svc(req).me(requireAuth(req)))
  },

  async createStaff(req: AppRequest, res: Response) {
    sendData(res, await svc(req).createStaff(validatedBody<CreateStaffBody>(req)), 201)
  },
}
