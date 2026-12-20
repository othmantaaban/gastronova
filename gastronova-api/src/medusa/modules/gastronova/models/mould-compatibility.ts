import { model } from "@medusajs/framework/utils"

/** Which moulds (products) fit which machines (products). */
const MouldCompatibility = model
  .define("mould_compatibility", {
    id: model.id({ prefix: "mcomp" }).primaryKey(),
    mould_product_id: model.text(),
    machine_product_id: model.text(),
  })
  .indexes([
    {
      on: ["mould_product_id", "machine_product_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
    { on: ["machine_product_id"] },
  ])

export default MouldCompatibility
