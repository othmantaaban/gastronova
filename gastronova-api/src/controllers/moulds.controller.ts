import type { Response } from "express"
import { env } from "../config/env"
import { ProductService } from "../services/product.service"
import type { AppRequest } from "../types"
import { pageMeta, sendData, validatedBody, validatedParams, validatedQuery } from "../utils/http"
import type {
  CompatibilityBody,
  CreateProductBody,
  ListMouldsQuery,
  ProductDetailQuery,
} from "../validators/products.validators"

const svc = (req: AppRequest) => new ProductService(req.scope)
const idOf = (req: AppRequest) => validatedParams<{ id: string }>(req).id

export const mouldsController = {
  async list(req: AppRequest, res: Response) {
    const q = validatedQuery<ListMouldsQuery>(req)
    const { items, total, currency } = await svc(req).list({ ...q }, req.auth, "mould")
    res.status(200).json({ data: items, meta: { ...pageMeta(q.page, q.limit, total), currency_code: currency } })
  },

  async get(req: AppRequest, res: Response) {
    const { currency } = validatedQuery<ProductDetailQuery>(req)
    sendData(res, await svc(req).get(idOf(req), req.auth, currency ?? env.DEFAULT_CURRENCY_CODE, "mould"))
  },

  /** Creates a product that is always filed under the Moulds category tree. */
  async create(req: AppRequest, res: Response) {
    const service = svc(req)
    const body = validatedBody<CreateProductBody>(req)
    const mouldsRoot = await service.mouldsCategoryId()
    const category_ids = body.category_ids.length ? body.category_ids : [mouldsRoot]
    sendData(res, await service.create({ ...body, category_ids }), 201)
  },

  async setCompatibility(req: AppRequest, res: Response) {
    sendData(res, await svc(req).setMouldCompatibility(idOf(req), validatedBody<CompatibilityBody>(req).machine_ids))
  },
}
