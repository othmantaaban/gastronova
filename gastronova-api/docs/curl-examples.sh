#!/usr/bin/env bash
# Sample curl requests for every GastroNova endpoint. Requires: curl, jq. Server: npm run dev
# Usage: source this file's variables, then copy/paste the request you need (or run sections).
BASE=${BASE:-http://localhost:9000/api/health}
PW="Passw0rd!Gastro"
login() { curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" -d "{\"email\":\"$1\",\"password\":\"$PW\"}" | jq -r .data.tokens.access_token; }
ADMIN=$(login admin@gastronova.test); STAFF=$(login staff@gastronova.test); CLIENT=$(login camille@boulangerie-laurent.test)
# Ids used below — fetch real ones first:
PRODUCT_ID=$(curl -s "$BASE/products?limit=1" | jq -r ".data[0].id")
VARIANT_ID=$(curl -s "$BASE/products/$PRODUCT_ID" | jq -r ".data.variants[0].id")
ORDER_ID=$(curl -s "$BASE/orders?limit=1" -H "Authorization: Bearer $STAFF" | jq -r ".data[0].id")
CLIENT_ID=$(curl -s "$BASE/clients?limit=1" -H "Authorization: Bearer $STAFF" | jq -r ".data[0].id")
ADDRESS_ID=""; CATEGORY_ID=""; IMAGE_ID=""


# ───────── Auth ─────────

# Health check
curl -s -X GET "$BASE/health" | jq

# Register client
curl -s -X POST "$BASE/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email": "new.client723554@example.com", "password": "Passw0rd!Gastro", "first_name": "Sara", "last_name": "Idrissi", "phone": "+212 600 11 22 33", "company_name": "Sara Sweets", "preferred_language": "fr", "preferred_currency": "mad"}' | jq

# Current user (client)
curl -s -X GET "$BASE/auth/me" \
  -H "Authorization: Bearer $CLIENT" | jq

# Current user (admin)
curl -s -X GET "$BASE/auth/me" \
  -H "Authorization: Bearer $ADMIN" | jq

# Refresh token
curl -s -X POST "$BASE/auth/refresh" \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXAiOiJyZWZyZXNoIiwianRpIjoiMGYyOTA4ZGYtNGQyOC00MTZmLWJhYzQtMmM3ZDAxZTE2MWJhIiwiZmFtIjoiOWJhNzIwYjctZjhjYy00YjYyLWE2MzktYjU4Y2VkMWJjYjgwIiwiaWF0IjoxNzk2NzIzNTU0LCJleHAiOjE3OTczMjgzNTQsImlzcyI6Imdhc3Ryb25vdmEiLCJzdWIiOiJjdXNfMDFNOUFIM0UyOUtOOUtUWk04M1I1UTZDWDcifQ.Fu1ubCR1gYykd8sOEgoAhjdgLz2-BsgOI7DBcD0ET_M"}' | jq

# Forgot password
curl -s -X POST "$BASE/auth/forgot-password" \
  -H "Content-Type: application/json" \
  -d '{"email": "new.client723554@example.com"}' | jq

# Reset password
curl -s -X POST "$BASE/auth/reset-password" \
  -H "Content-Type: application/json" \
  -d '{"token": "kIK97j6EAWQMzhb5CCvfB0dziRPg7ugQJUgJcHutIoU", "password": "NewPassw0rd!Gastro"}' | jq

# Create staff/admin account
curl -s -X POST "$BASE/auth/staff" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"email": "ops723554@gastronova.test", "password": "Passw0rd!Gastro", "first_name": "Omar", "last_name": "Ops", "role": "staff"}' | jq

# Logout
curl -s -X POST "$BASE/auth/logout" \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXAiOiJyZWZyZXNoIiwianRpIjoiOThkZGEzNjctMTljZS00NWY2LWIzYzItN2RkYjllMDg1NDM0IiwiZmFtIjoiOWJhNzIwYjctZjhjYy00YjYyLWE2MzktYjU4Y2VkMWJjYjgwIiwiaWF0IjoxNzk2NzIzNTU0LCJleHAiOjE3OTczMjgzNTQsImlzcyI6Imdhc3Ryb25vdmEiLCJzdWIiOiJjdXNfMDFNOUFIM0UyOUtOOUtUWk04M1I1UTZDWDcifQ.HcL8LEZV9ooN4rzrDJy7KMB_j16jFjdgMrFB5H0tMxs"}' -w '%{http_code}\n'

# Login with reset password
curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email": "new.client723554@example.com", "password": "NewPassw0rd!Gastro"}' | jq

# Login with changed password
curl -s -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email": "new.client723554@example.com", "password": "AnotherPassw0rd!Gastro"}' | jq

# ───────── Account ─────────

# Get profile
curl -s -X GET "$BASE/account/profile" \
  -H "Authorization: Bearer $CLIENT" | jq

# Update profile
curl -s -X PATCH "$BASE/account/profile" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"phone": "+212 611 22 33 44", "company_name": "Sara Sweets SARL", "tax_id": "ICE001234567000089"}' | jq

# Add address (first becomes default)
curl -s -X POST "$BASE/account/addresses" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"first_name": "Sara", "last_name": "Idrissi", "company": "Sara Sweets SARL", "phone": "+212 611 22 33 44", "address_1": "10 Rue Moulay Youssef", "city": "Rabat", "postal_code": "10000", "country_code": "ma", "address_name": "Shop"}' | jq

# Add second address
curl -s -X POST "$BASE/account/addresses" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"first_name": "Sara", "last_name": "Idrissi", "address_1": "5 Avenue Hassan II", "city": "Casablanca", "postal_code": "20250", "country_code": "ma", "address_name": "Warehouse"}' | jq

# List addresses
curl -s -X GET "$BASE/account/addresses" \
  -H "Authorization: Bearer $CLIENT" | jq

# Update address
curl -s -X PATCH "$BASE/account/addresses/$ADDRESS_ID" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"address_2": "Building B"}' | jq

# Set default address
curl -s -X PUT "$BASE/account/addresses/$ADDRESS_ID/default" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"type": "shipping"}' | jq

# Get preferences
curl -s -X GET "$BASE/account/preferences" \
  -H "Authorization: Bearer $CLIENT" | jq

# Update preferences / notifications
curl -s -X PATCH "$BASE/account/preferences" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"promotions": true, "preferred_language": "en"}' | jq

# Change password
curl -s -X PUT "$BASE/account/password" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"current_password": "NewPassw0rd!Gastro", "new_password": "AnotherPassw0rd!Gastro"}' | jq

# Delete address
curl -s -X DELETE "$BASE/account/addresses/$ADDRESS_ID" \
  -H "Authorization: Bearer $CLIENT" -w '%{http_code}\n'

# ───────── Products ─────────

# List categories
curl -s -X GET "$BASE/products/categories" | jq

# List products (filter + sort)
curl -s -X GET "$BASE/products?category=waffle-mould-machines&sort=title&order=asc&limit=2" | jq

# Search products
curl -s -X GET "$BASE/products?q=cake&in_stock=true&currency=usd" | jq

# Get product (by id)
curl -s -X GET "$BASE/products/$PRODUCT_ID" | jq

# Get product (by handle)
curl -s -X GET "$BASE/products/$PRODUCT_ID?currency=mad" | jq

# Create category
curl -s -X POST "$BASE/products/categories" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Spare Parts 723554", "handle": "spare-parts-723554", "description": "Replacement parts"}' | jq

# Update category
curl -s -X PATCH "$BASE/products/categories/$CATEGORY_ID" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"description": "Plates, heating elements and belts"}' | jq

# Create product (machine)
curl -s -X POST "$BASE/products" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Spiral Mixer SM-30 723554", "handle": "spiral-mixer-sm-30-723554", "status": "published", "category_ids": ["pcat_01M9AH3FA43KZSBR9N8H2CXDFS"], "description": "30 L spiral dough mixer.", "weight": 95000, "length": 700, "width": 420, "height": 800, "material": "Stainless steel", "specs": {"power_w": 1500, "voltage_v": 400, "capacity_kg": 12}, "images": [{"url": "https://picsum.photos/seed/mixer/800/600", "alt": "Spiral mixer"}], "variants": [{"title": "Standard", "sku": "SM-30-723554", "prices": [{"currency_code": "eur", "amount": 2490}, {"currency_code": "usd", "amount": 2690}, {"currency_code": "mad", "amount": 26900}], "initial_stock": 6}]}' | jq

# Update product
curl -s -X PATCH "$BASE/products/$PRODUCT_ID" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"subtitle": "Heavy-duty dough mixer", "specs": {"speed_rpm": "110/220"}}' | jq

# Add variant
curl -s -X POST "$BASE/products/$PRODUCT_ID/variants" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Single-phase", "sku": "SM-30-1P-723554", "prices": [{"currency_code": "eur", "amount": 2590}], "initial_stock": 2}' | jq

# Update variant
curl -s -X PATCH "$BASE/products/$PRODUCT_ID/variants/$VARIANT_ID" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"prices": [{"currency_code": "eur", "amount": 2450}, {"currency_code": "usd", "amount": 2650}, {"currency_code": "mad", "amount": 26500}]}' | jq

# Add image (media metadata)
curl -s -X POST "$BASE/products/$PRODUCT_ID/images" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://picsum.photos/seed/mixer2/800/600", "alt": "Side view", "make_thumbnail": false}' | jq

# Get inventory
curl -s -X GET "$BASE/products/$PRODUCT_ID/inventory" \
  -H "Authorization: Bearer $STAFF" | jq

# Adjust inventory (delta)
curl -s -X POST "$BASE/products/variants/$VARIANT_ID/inventory-adjustments" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"adjustment": 4, "reason": "Delivery from supplier"}' | jq

# Adjust inventory (absolute)
curl -s -X POST "$BASE/products/variants/$VARIANT_ID/inventory-adjustments" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"set_to": 10, "reason": "Stock count"}' | jq

# Remove image
curl -s -X DELETE "$BASE/products/$PRODUCT_ID/images/$IMAGE_ID" \
  -H "Authorization: Bearer $ADMIN" -w '%{http_code}\n'

# Delete variant
curl -s -X DELETE "$BASE/products/$PRODUCT_ID/variants/$VARIANT_ID" \
  -H "Authorization: Bearer $ADMIN" -w '%{http_code}\n'

# Delete product
curl -s -X DELETE "$BASE/products/$PRODUCT_ID" \
  -H "Authorization: Bearer $ADMIN" -w '%{http_code}\n'

# ───────── Moulds ─────────

# List moulds compatible with a machine
curl -s -X GET "$BASE/moulds?compatible_with=prod_01M9AGNV09ZGE926Y8EF6XQ4Z3&limit=2" | jq

# List moulds (search)
curl -s -X GET "$BASE/moulds?q=waffle&sort=title&order=asc&limit=2" | jq

# Get mould (with compatible machines)
curl -s -X GET "$BASE/moulds/$PRODUCT_ID" | jq

# Create mould (with compatibility)
curl -s -X POST "$BASE/moulds" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"title": "Mini Waffle Mould 723554", "handle": "mini-waffle-mould-723554", "status": "published", "category_ids": [], "specs": {"cavity_count": 16, "material": "Cast aluminium"}, "compatible_machine_ids": ["prod_01M9AGNV09ZGE926Y8EF6XQ4Z3"], "variants": [{"title": "Standard", "sku": "MLD-MINI-723554", "prices": [{"currency_code": "eur", "amount": 119}, {"currency_code": "usd", "amount": 129}, {"currency_code": "mad", "amount": 1290}], "initial_stock": 15}]}' | jq

# Set mould compatibility
curl -s -X PUT "$BASE/moulds/$PRODUCT_ID/compatibility" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"machine_ids": ["prod_01M9AGNV09ZGE926Y8EF6XQ4Z3", "prod_01M9AGNV9QHA9RP5MNQDY4AR19"]}' | jq

# ───────── Clients ─────────

# List clients (search/filter/sort)
curl -s -X GET "$BASE/clients?q=laurent&status=active&sort=total_spend&order=desc&limit=2" \
  -H "Authorization: Bearer $STAFF" | jq

# List clients (has orders, by tag)
curl -s -X GET "$BASE/clients?has_orders=true&tag=morocco" \
  -H "Authorization: Bearer $ADMIN" | jq

# Create client (record only, no login)
curl -s -X POST "$BASE/clients" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"email": "walkin723554@example.com", "first_name": "Karim", "last_name": "Alaoui", "company_name": "Alaoui Traiteur", "phone": "+212 655 00 11 22", "tags": ["walk-in"], "notes": "Met at trade fair"}' | jq

# Get client detail (history, spend)
curl -s -X GET "$BASE/clients/$CLIENT_ID" \
  -H "Authorization: Bearer $STAFF" | jq

# Update client
curl -s -X PATCH "$BASE/clients/$CLIENT_ID" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"tags": ["walk-in", "vip"], "notes": "Interested in waffle line"}' | jq

# Client's orders
curl -s -X GET "$BASE/clients/$CLIENT_ID/orders" \
  -H "Authorization: Bearer $STAFF" | jq

# Deactivate (archive) client
curl -s -X POST "$BASE/clients/$CLIENT_ID/deactivate" \
  -H "Authorization: Bearer $ADMIN" | jq

# Reactivate client
curl -s -X POST "$BASE/clients/$CLIENT_ID/reactivate" \
  -H "Authorization: Bearer $ADMIN" | jq

# ───────── Orders ─────────

# Create order (client, saved address)
curl -s -X POST "$BASE/orders" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"items": [{"variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY", "quantity": 1}, {"variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A", "quantity": 2}], "shipping_address_id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8", "currency": "mad", "customer_note": "Please deliver before Friday"}' | jq

# List my orders (client)
curl -s -X GET "$BASE/orders?limit=2" \
  -H "Authorization: Bearer $CLIENT" | jq

# Get order (client)
curl -s -X GET "$BASE/orders/$ORDER_ID" \
  -H "Authorization: Bearer $CLIENT" | jq

# Order status history
curl -s -X GET "$BASE/orders/$ORDER_ID/history" \
  -H "Authorization: Bearer $CLIENT" | jq

# List all orders (staff, filtered)
curl -s -X GET "$BASE/orders?status=pending,confirmed&date_from=2026-11-01&sort=total&order=desc&limit=2" \
  -H "Authorization: Bearer $STAFF" | jq

# Confirm order
curl -s -X PATCH "$BASE/orders/$ORDER_ID/status" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"status": "confirmed", "note": "Payment received"}' | jq

# Processing
curl -s -X PATCH "$BASE/orders/$ORDER_ID/status" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"status": "processing"}' | jq

# Ship order (tracking required)
curl -s -X PATCH "$BASE/orders/$ORDER_ID/status" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"status": "shipped", "tracking_number": "GN445566MA", "carrier": "DHL Freight", "note": "Handed to carrier"}' | jq

# Deliver order
curl -s -X PATCH "$BASE/orders/$ORDER_ID/status" \
  -H "Authorization: Bearer $ADMIN" \
  -H "Content-Type: application/json" \
  -d '{"status": "delivered"}' | jq

# Create order (staff on behalf of client)
curl -s -X POST "$BASE/orders" \
  -H "Authorization: Bearer $STAFF" \
  -H "Content-Type: application/json" \
  -d '{"customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7", "items": [{"variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A", "quantity": 1}], "shipping_address_id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8", "currency": "mad"}' | jq

# Cancel own pending order (client)
curl -s -X POST "$BASE/orders/$ORDER_ID/cancel" \
  -H "Authorization: Bearer $CLIENT" \
  -H "Content-Type: application/json" \
  -d '{"reason": "Ordered by mistake"}' | jq

# ───────── Dashboard ─────────

# Overview KPIs
curl -s -X GET "$BASE/dashboard/overview?date_from=2026-11-01&date_to=2026-12-08&currency=eur" \
  -H "Authorization: Bearer $STAFF" | jq

# Sales over time
curl -s -X GET "$BASE/dashboard/sales?interval=week&date_from=2026-11-01&date_to=2026-12-08&currency=eur" \
  -H "Authorization: Bearer $STAFF" | jq

# Order status breakdown
curl -s -X GET "$BASE/dashboard/order-status?date_from=2026-11-01&date_to=2026-12-08&currency=eur" \
  -H "Authorization: Bearer $ADMIN" | jq

# Top-selling products
curl -s -X GET "$BASE/dashboard/top-products?limit=3&currency=eur&date_from=2026-11-01" \
  -H "Authorization: Bearer $STAFF" | jq

# Top-selling moulds
curl -s -X GET "$BASE/dashboard/top-products?kind=mould&limit=3&currency=eur&date_from=2026-11-01" \
  -H "Authorization: Bearer $STAFF" | jq

# Recent orders
curl -s -X GET "$BASE/dashboard/recent-orders?limit=3" \
  -H "Authorization: Bearer $STAFF" | jq

# Low-stock items
curl -s -X GET "$BASE/dashboard/low-stock" \
  -H "Authorization: Bearer $STAFF" | jq
