<template>
  <div>
    <h1>Moulds Page</h1>
    <p>
      Moulds list: search/sort/pagination, filter “compatible with machine”,
      currency; staff/admin also see drafts. Columns: title, handle, cavity
      count/shape (specs), price-from, stock, categories. “New mould” button;
      row opens the mould detail.
    </p>
    <ul>
      <li>GET /moulds (incl. ?compatible_with=&lt;machine_id&gt;)</li>
    </ul>
  </div>
</template>
