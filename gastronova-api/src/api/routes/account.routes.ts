import { Router } from "express"
import { accountController } from "../../controllers/account.controller"
import { authenticate } from "../../middlewares/authenticate"
import { clientOnly } from "../../middlewares/authorize"
import { authRateLimit } from "../../middlewares/security"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import {
  addressIdParam,
  changePasswordBody,
  createAddressBody,
  setDefaultAddressBody,
  updateAddressBody,
  updateMeBody,
  updatePreferencesBody,
  updateProfileBody,
} from "../../validators/account.validators"

export const accountRoutes = Router()

accountRoutes.use(authenticate)

// Any authenticated actor may read/update basic self-service profile fields.
accountRoutes.get("/me", handler(accountController.getMe))
accountRoutes.patch("/me", validate({ body: updateMeBody }), handler(accountController.updateMe))

// Any authenticated actor (client, staff, admin) may change their own password.
accountRoutes.put(
  "/password",
  authRateLimit,
  validate({ body: changePasswordBody }),
  handler(accountController.changePassword)
)

// Everything below is client self-service.
accountRoutes.use(clientOnly)

accountRoutes.get("/profile", handler(accountController.getProfile))
accountRoutes.patch("/profile", validate({ body: updateProfileBody }), handler(accountController.updateProfile))

accountRoutes.get("/addresses", handler(accountController.listAddresses))
accountRoutes.post("/addresses", validate({ body: createAddressBody }), handler(accountController.createAddress))
accountRoutes.patch(
  "/addresses/:id",
  validate({ params: addressIdParam, body: updateAddressBody }),
  handler(accountController.updateAddress)
)
accountRoutes.delete("/addresses/:id", validate({ params: addressIdParam }), handler(accountController.deleteAddress))
accountRoutes.put(
  "/addresses/:id/default",
  validate({ params: addressIdParam, body: setDefaultAddressBody }),
  handler(accountController.setDefaultAddress)
)

accountRoutes.get("/preferences", handler(accountController.getPreferences))
accountRoutes.patch("/preferences", validate({ body: updatePreferencesBody }), handler(accountController.updatePreferences))
