<template>
  <div>
    <h1>New Mould Page</h1>
    <p>
      Create mould: title, handle, status, categories, specs (material,
      cavity_count, cavity_shape, plate_size_mm, dimensions), compatible
      machine(s) picker, variants with per-currency prices (eur/usd/mad) and
      initial stock. Specs are a flexible key-value bag of extra fields beyond
      the core fields (weight, length, width, height, material).
    </p>
    <ul>
      <li>POST /moulds (with compatible_machine_ids)</li>
    </ul>
  </div>
</template>
