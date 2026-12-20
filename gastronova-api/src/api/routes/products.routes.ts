import { Router } from "express"
import { productsController as c } from "../../controllers/products.controller"
import { authenticate, optionalAuthenticate } from "../../middlewares/authenticate"
import { adminOnly, staffOrAdmin } from "../../middlewares/authorize"
import { productImageUpload } from "../../middlewares/upload"
import { validate } from "../../middlewares/validate"
import { handler } from "../../utils/http"
import {
  addImageBody,
  adjustInventoryBody,
  adjustInventoryBySkuBody,
  categoryBody,
  createProductBody,
  createVariantBody,
  imageParams,
  listProductsQuery,
  productCompatibilityBody,
  productDetailQuery,
  productIdParam,
  updateCategoryBody,
  updateImageBody,
  updateProductBody,
  updateVariantBody,
  uploadImageBody,
  variantIdParam,
  variantParams,
} from "../../validators/products.validators"

export const productsRoutes = Router()

// ── Public catalogue (staff additionally see drafts when authenticated) ──
productsRoutes.get("/", optionalAuthenticate, validate({ query: listProductsQuery }), handler(c.list))
productsRoutes.get("/categories", optionalAuthenticate, handler(c.listCategories))

// ── Categories (staff/admin) — declared before "/:id" so "categories" isn't parsed as an id ──
productsRoutes.post("/categories", authenticate, staffOrAdmin, validate({ body: categoryBody }), handler(c.createCategory))
productsRoutes.patch(
  "/categories/:id",
  authenticate,
  staffOrAdmin,
  validate({ params: productIdParam, body: updateCategoryBody }),
  handler(c.updateCategory)
)
productsRoutes.delete("/categories/:id", authenticate, adminOnly, validate({ params: productIdParam }), handler(c.deleteCategory))

// ── Inventory ──
productsRoutes.post(
  "/inventory/adjust",
  authenticate,
  staffOrAdmin,
  validate({ body: adjustInventoryBySkuBody }),
  handler(c.adjustInventoryBySku)
)
productsRoutes.post(
  "/variants/:variantId/inventory-adjustments",
  authenticate,
  staffOrAdmin,
  validate({ params: variantIdParam, body: adjustInventoryBody }),
  handler(c.adjustInventory)
)

// Staff UI compatibility editor (works from either the machine or mould side).
productsRoutes.put(
  "/:id/compatibility",
  authenticate,
  staffOrAdmin,
  validate({ params: productIdParam, body: productCompatibilityBody }),
  handler(c.setProductCompatibility)
)

productsRoutes.get("/:id", optionalAuthenticate, validate({ params: productIdParam, query: productDetailQuery }), handler(c.get))
productsRoutes.get("/:id/inventory", authenticate, staffOrAdmin, validate({ params: productIdParam }), handler(c.getInventory))

// ── Product CRUD ──
productsRoutes.post("/", authenticate, staffOrAdmin, validate({ body: createProductBody }), handler(c.create))
productsRoutes.patch("/:id", authenticate, staffOrAdmin, validate({ params: productIdParam, body: updateProductBody }), handler(c.update))
productsRoutes.delete("/:id", authenticate, adminOnly, validate({ params: productIdParam }), handler(c.remove))

// ── Variants ──
productsRoutes.post(
  "/:id/variants",
  authenticate,
  staffOrAdmin,
  validate({ params: productIdParam, body: createVariantBody }),
  handler(c.addVariant)
)
productsRoutes.patch(
  "/:id/variants/:variantId",
  authenticate,
  staffOrAdmin,
  validate({ params: variantParams, body: updateVariantBody }),
  handler(c.updateVariant)
)
productsRoutes.delete("/:id/variants/:variantId", authenticate, adminOnly, validate({ params: variantParams }), handler(c.removeVariant))

// ── Media ──
productsRoutes.post(
  "/:id/images/upload",
  authenticate,
  staffOrAdmin,
  productImageUpload,
  validate({ params: productIdParam, body: uploadImageBody }),
  handler(c.uploadImage)
)
productsRoutes.post(
  "/:id/images",
  authenticate,
  staffOrAdmin,
  validate({ params: productIdParam, body: addImageBody }),
  handler(c.addImage)
)
productsRoutes.patch(
  "/:id/images/:imageId",
  authenticate,
  staffOrAdmin,
  validate({ params: imageParams, body: updateImageBody }),
  handler(c.updateImage)
)
productsRoutes.patch(
  "/:id/images/:imageId/primary",
  authenticate,
  staffOrAdmin,
  validate({ params: imageParams }),
  handler(c.setPrimaryImage)
)
productsRoutes.delete("/:id/images/:imageId", authenticate, staffOrAdmin, validate({ params: imageParams }), handler(c.removeImage))
