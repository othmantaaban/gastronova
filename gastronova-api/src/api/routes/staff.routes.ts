import { Router } from "express"
import { staffController as c } from "../../controllers/staff.controller"
import { authenticate } from "../../middlewares/authenticate"
import { adminOnly } from "../../middlewares/authorize"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import { createStaffBody } from "../../validators/auth.validators"
import { idParam } from "../../validators/common.validators"
import { listStaffQuery, updateStaffBody } from "../../validators/staff.validators"

export const staffRoutes = Router()

staffRoutes.use(authenticate, adminOnly)

staffRoutes.get("/", validate({ query: listStaffQuery }), handler(c.list))
staffRoutes.post("/", validate({ body: createStaffBody }), handler(c.create))
staffRoutes.get("/:id", validate({ params: idParam }), handler(c.get))
staffRoutes.patch("/:id", validate({ params: idParam, body: updateStaffBody }), handler(c.update))
staffRoutes.post("/:id/deactivate", validate({ params: idParam }), handler(c.deactivate))
staffRoutes.post("/:id/reactivate", validate({ params: idParam }), handler(c.reactivate))
