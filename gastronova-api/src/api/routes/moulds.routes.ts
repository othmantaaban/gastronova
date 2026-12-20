import { Router } from "express"
import { mouldsController as c } from "../../controllers/moulds.controller"
import { authenticate, optionalAuthenticate } from "../../middlewares/authenticate"
import { staffOrAdmin } from "../../middlewares/authorize"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import {
  compatibilityBody,
  createProductBody,
  listMouldsQuery,
  productDetailQuery,
  productIdParam,
} from "../../validators/products.validators"

export const mouldsRoutes = Router()

mouldsRoutes.get("/", optionalAuthenticate, validate({ query: listMouldsQuery }), handler(c.list))
mouldsRoutes.get("/:id", optionalAuthenticate, validate({ params: productIdParam, query: productDetailQuery }), handler(c.get))
mouldsRoutes.post("/", authenticate, staffOrAdmin, validate({ body: createProductBody }), handler(c.create))
mouldsRoutes.put(
  "/:id/compatibility",
  authenticate,
  staffOrAdmin,
  validate({ params: productIdParam, body: compatibilityBody }),
  handler(c.setCompatibility)
)
// Updating / deleting a mould itself uses PATCH|DELETE /api/products/:id (moulds are products).
