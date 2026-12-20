import { Router } from "express"
import { clientsController } from "../../controllers/clients.controller"
import { authenticate } from "../../middlewares/authenticate"
import { staffOrAdmin } from "../../middlewares/authorize"
import { validate } from "../../middlewares/validate"
import { idParam } from "../../validators/common.validators"
import { createClientBody, listClientsQuery, updateClientBody } from "../../validators/clients.validators"
import { listOrdersQuery } from "../../validators/orders.validators"
import { handler } from "../../utils/http"

export const clientsRoutes = Router()

clientsRoutes.use(authenticate, staffOrAdmin)

clientsRoutes.get("/", validate({ query: listClientsQuery }), handler(clientsController.list))
clientsRoutes.post("/", validate({ body: createClientBody }), handler(clientsController.create))
clientsRoutes.get("/:id", validate({ params: idParam }), handler(clientsController.get))
clientsRoutes.patch("/:id", validate({ params: idParam, body: updateClientBody }), handler(clientsController.update))
clientsRoutes.post("/:id/deactivate", validate({ params: idParam }), handler(clientsController.deactivate))
clientsRoutes.post("/:id/reactivate", validate({ params: idParam }), handler(clientsController.reactivate))
clientsRoutes.get(
  "/:id/orders",
  validate({ params: idParam, query: listOrdersQuery }),
  handler(clientsController.orders)
)
