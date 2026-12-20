import type { Response } from "express"
import { env } from "../config/env"
import { ProductService } from "../services/product.service"
import type { AppRequest } from "../types"
import { badRequest } from "../utils/errors"
import {
  pageMeta,
  requireAuth,
  sendData,
  sendList,
  sendNoContent,
  validatedBody,
  validatedParams,
  validatedQuery,
} from "../utils/http"
import type {
  AddImageBody,
  AdjustInventoryBody,
  AdjustInventoryBySkuBody,
  CategoryBody,
  CreateProductBody,
  CreateVariantBody,
  ListProductsQuery,
  ProductCompatibilityBody,
  ProductDetailQuery,
  UpdateCategoryBody,
  UpdateImageBody,
  UpdateProductBody,
  UpdateVariantBody,
  UploadImageBody,
} from "../validators/products.validators"

const svc = (req: AppRequest) => new ProductService(req.scope)
const params = (req: AppRequest) => validatedParams<{ id: string; variantId: string; imageId: string }>(req)

export const productsController = {
  async list(req: AppRequest, res: Response) {
    const q = validatedQuery<ListProductsQuery>(req)
    const { items, total, currency } = await svc(req).list(q, req.auth)
    res.status(200).json({ data: items, meta: { ...pageMeta(q.page, q.limit, total), currency_code: currency } })
  },

  async get(req: AppRequest, res: Response) {
    const { currency } = validatedQuery<ProductDetailQuery>(req)
    sendData(res, await svc(req).get(params(req).id, req.auth, currency ?? env.DEFAULT_CURRENCY_CODE))
  },

  async create(req: AppRequest, res: Response) {
    sendData(res, await svc(req).create(validatedBody<CreateProductBody>(req)), 201)
  },

  async update(req: AppRequest, res: Response) {
    sendData(res, await svc(req).update(params(req).id, validatedBody<UpdateProductBody>(req)))
  },

  async remove(req: AppRequest, res: Response) {
    await svc(req).remove(params(req).id)
    sendNoContent(res)
  },

  async addVariant(req: AppRequest, res: Response) {
    sendData(res, await svc(req).addVariant(params(req).id, validatedBody<CreateVariantBody>(req)), 201)
  },

  async updateVariant(req: AppRequest, res: Response) {
    const p = params(req)
    sendData(res, await svc(req).updateVariant(p.id, p.variantId, validatedBody<UpdateVariantBody>(req)))
  },

  async removeVariant(req: AppRequest, res: Response) {
    const p = params(req)
    await svc(req).removeVariant(p.id, p.variantId)
    sendNoContent(res)
  },

  async addImage(req: AppRequest, res: Response) {
    sendData(res, await svc(req).addImage(params(req).id, validatedBody<AddImageBody>(req)), 201)
  },

  async uploadImage(req: AppRequest, res: Response) {
    if (!req.file) throw badRequest("Image file is required")
    sendData(
      res,
      await svc(req).uploadImage(params(req).id, req.file, validatedBody<UploadImageBody>(req)),
      201
    )
  },

  async updateImage(req: AppRequest, res: Response) {
    const p = params(req)
    sendData(res, await svc(req).updateImage(p.id, p.imageId, validatedBody<UpdateImageBody>(req)))
  },

  async setPrimaryImage(req: AppRequest, res: Response) {
    const p = params(req)
    sendData(res, await svc(req).setPrimaryImage(p.id, p.imageId))
  },

  async removeImage(req: AppRequest, res: Response) {
    const p = params(req)
    await svc(req).removeImage(p.id, p.imageId)
    sendNoContent(res)
  },

  async getInventory(req: AppRequest, res: Response) {
    sendData(res, await svc(req).getInventory(params(req).id))
  },

  async adjustInventory(req: AppRequest, res: Response) {
    sendData(res, await svc(req).adjustStock(params(req).variantId, validatedBody<AdjustInventoryBody>(req), requireAuth(req)))
  },

  async adjustInventoryBySku(req: AppRequest, res: Response) {
    sendData(res, await svc(req).adjustStockBySku(validatedBody<AdjustInventoryBySkuBody>(req), requireAuth(req)))
  },

  async setProductCompatibility(req: AppRequest, res: Response) {
    sendData(
      res,
      await svc(req).setProductCompatibility(params(req).id, validatedBody<ProductCompatibilityBody>(req).product_ids)
    )
  },

  // categories
  async listCategories(req: AppRequest, res: Response) {
    const categories = await svc(req).listCategories(req.auth)
    sendList(res, categories, pageMeta(1, 1000, categories.length))
  },
  async createCategory(req: AppRequest, res: Response) {
    sendData(res, await svc(req).createCategory(validatedBody<CategoryBody>(req)), 201)
  },
  async updateCategory(req: AppRequest, res: Response) {
    sendData(res, await svc(req).updateCategory(params(req).id, validatedBody<UpdateCategoryBody>(req)))
  },
  async deleteCategory(req: AppRequest, res: Response) {
    await svc(req).deleteCategory(params(req).id)
    sendNoContent(res)
  },
}
