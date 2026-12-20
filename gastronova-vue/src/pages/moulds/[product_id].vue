<template>
  <div>
    <h1>Mould Detail Page</h1>
    <p>
      Mould detail/edit: same product editing as the product detail page
      (info, variants, images, inventory, delete admin-only) plus a
      compatible-machines section to set/replace compatibility, and a read-only
      list of compatible machines. Specs are a flexible key-value bag of extra
      fields beyond the core fields (weight, length, width, height, material).
      Variant prices are per currency (eur/usd/mad). Inventory adjustment accepts
      either a delta (adjustment) or an absolute value (set_to) plus a reason.
    </p>
    <ul>
      <li>GET /moulds/:product_id</li>
      <li>PUT /moulds/:product_id/compatibility</li>
      <li>PATCH /products/:product_id</li>
      <li>POST /products/:product_id/variants</li>
      <li>PATCH /products/:product_id/variants/:variant_id</li>
      <li>DELETE /products/:product_id/variants/:variant_id (admin only)</li>
      <li>POST /products/:product_id/images</li>
      <li>DELETE /products/:product_id/images/:image_id</li>
      <li>GET /products/:product_id/inventory</li>
      <li>POST /products/variants/:variant_id/inventory-adjustments (adjustment delta or set_to absolute, plus reason)</li>
      <li>DELETE /products/:product_id (admin only)</li>
    </ul>
  </div>
</template>
