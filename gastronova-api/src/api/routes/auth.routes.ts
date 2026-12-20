import { Router } from "express"
import { authController } from "../../controllers/auth.controller"
import { adminOnly } from "../../middlewares/authorize"
import { authenticate } from "../../middlewares/authenticate"
import { authRateLimit } from "../../middlewares/security"
import { validate } from "../../middlewares/validate"
import {
  createStaffBody,
  forgotPasswordBody,
  loginBody,
  refreshBody,
  registerBody,
  resetPasswordBody,
} from "../../validators/auth.validators"
import { handler } from "../../utils/http"

export const authRoutes = Router()

authRoutes.post("/register", authRateLimit, validate({ body: registerBody }), handler(authController.register))
authRoutes.post("/login", authRateLimit, validate({ body: loginBody }), handler(authController.login))
authRoutes.post("/refresh", validate({ body: refreshBody }), handler(authController.refresh))
authRoutes.post("/logout", validate({ body: refreshBody }), handler(authController.logout))
authRoutes.post(
  "/forgot-password",
  authRateLimit,
  validate({ body: forgotPasswordBody }),
  handler(authController.forgotPassword)
)
authRoutes.post(
  "/reset-password",
  authRateLimit,
  validate({ body: resetPasswordBody }),
  handler(authController.resetPassword)
)
authRoutes.get("/me", authenticate, handler(authController.me))

// Admin-only provisioning of back-office accounts.
authRoutes.post(
  "/staff",
  authenticate,
  adminOnly,
  validate({ body: createStaffBody }),
  handler(authController.createStaff)
)
