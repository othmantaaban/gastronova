import { Router } from "express"
import { ordersController as c } from "../../controllers/orders.controller"
import { authenticate } from "../../middlewares/authenticate"
import { adminOnly, clientOnly, staffOrAdmin } from "../../middlewares/authorize"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import {
  cancelOrderBody,
  createOrderBody,
  listOrdersQuery,
  orderIdParam,
  transitionStatusBody,
  updateOrderBody,
  updatePaymentBody,
} from "../../validators/orders.validators"

export const ordersRoutes = Router()

ordersRoutes.use(authenticate)

// Checkout: clients for themselves; staff on behalf of a client (`customer_id`).
ordersRoutes.post("/", validate({ body: createOrderBody }), handler(c.create))
ordersRoutes.get("/", validate({ query: listOrdersQuery }), handler(c.list))
ordersRoutes.get("/:id", validate({ params: orderIdParam }), handler(c.get))
ordersRoutes.get("/:id/history", validate({ params: orderIdParam }), handler(c.history))

ordersRoutes.post(
  "/:id/cancel",
  clientOnly,
  validate({ params: orderIdParam, body: cancelOrderBody }),
  handler(c.cancel)
)
ordersRoutes.patch(
  "/:id/status",
  staffOrAdmin,
  validate({ params: orderIdParam, body: transitionStatusBody }),
  handler(c.transition)
)
ordersRoutes.patch(
  "/:id/payment",
  staffOrAdmin,
  validate({ params: orderIdParam, body: updatePaymentBody }),
  handler(c.setPayment)
)
ordersRoutes.patch(
  "/:id",
  staffOrAdmin,
  validate({ params: orderIdParam, body: updateOrderBody }),
  handler(c.update)
)
ordersRoutes.delete("/:id", adminOnly, validate({ params: orderIdParam }), handler(c.remove))
