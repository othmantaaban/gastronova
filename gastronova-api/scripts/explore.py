#!/usr/bin/env python3
"""Calls every GastroNova endpoint against a running server, records real responses and
generates docs/API.md, docs/gastronova.postman_collection.json and docs/curl-examples.sh.
Usage: python3 scripts/explore.py [base_url]"""
import json, sys, time, urllib.request, urllib.error, random

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:9000").rstrip("/")
PWD = "Passw0rd!Gastro"
calls = []   # recorded calls
tokens = {}
failures = []

def call(section, title, method, path, body=None, token=None, auth="public", expect=None, note=None, trunc=2):
    url = BASE + "/api" + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    tk = tokens.get(token) if token else None
    if tk: req.add_header("Authorization", "Bearer " + tk)
    try:
        r = urllib.request.urlopen(req); status = r.status; raw = r.read()
    except urllib.error.HTTPError as e:
        status = e.code; raw = e.read()
    parsed = json.loads(raw) if raw else None
    ok = (status == expect) if expect else 200 <= status < 300
    if not ok: failures.append(f"{method} {path} -> {status} {raw[:300]}")
    calls.append(dict(section=section, title=title, method=method, path=path, body=body, auth=auth,
                      status=status, response=parsed, note=note, trunc=trunc, token=token))
    print(("OK  " if ok else "FAIL"), status, method, path)
    return parsed

def login(key, email):
    r = call("Auth", f"Login ({key})", "POST", "/auth/login", {"email": email, "password": PWD}, auth="public")
    tokens[key] = r["data"]["tokens"]["access_token"]; tokens[key + "_refresh"] = r["data"]["tokens"]["refresh_token"]
    return r

tag = str(int(time.time()))[-6:]
# ───────── AUTH ─────────
call("Auth", "Health check", "GET", "/health")
email = f"new.client{tag}@example.com"
r = call("Auth", "Register client", "POST", "/auth/register", {
    "email": email, "password": PWD, "first_name": "Sara", "last_name": "Idrissi",
    "phone": "+212 600 11 22 33", "company_name": "Sara Sweets", "preferred_language": "fr", "preferred_currency": "mad"}, expect=201)
tokens["new"] = r["data"]["tokens"]["access_token"]; tokens["new_refresh"] = r["data"]["tokens"]["refresh_token"]
call("Auth", "Register (duplicate email)", "POST", "/auth/register", {
    "email": email, "password": PWD, "first_name": "Sara", "last_name": "Idrissi"}, expect=409)
login("admin", "admin@gastronova.test"); login("staff", "staff@gastronova.test"); login("client", "camille@boulangerie-laurent.test")
call("Auth", "Login (wrong password)", "POST", "/auth/login", {"email": "admin@gastronova.test", "password": "WrongPass123"}, expect=401)
call("Auth", "Current user (client)", "GET", "/auth/me", token="client", auth="any authenticated")
call("Auth", "Current user (admin)", "GET", "/auth/me", token="admin", auth="any authenticated")
call("Auth", "Refresh token", "POST", "/auth/refresh", {"refresh_token": tokens["new_refresh"]})
rr = json.loads(json.dumps(calls[-1]["response"]))
tokens["new"] = rr["data"]["access_token"]; tokens["new_refresh"] = rr["data"]["refresh_token"]
call("Auth", "Forgot password", "POST", "/auth/forgot-password", {"email": email})
dev = calls[-1]["response"]["data"].get("dev_token")
call("Auth", "Reset password", "POST", "/auth/reset-password", {"token": dev, "password": "NewPassw0rd!Gastro"})
call("Auth", "Create staff/admin account", "POST", "/auth/staff", {
    "email": f"ops{tag}@gastronova.test", "password": PWD, "first_name": "Omar", "last_name": "Ops", "role": "staff"},
    token="admin", auth="admin", expect=201)
call("Auth", "Create staff (as staff → forbidden)", "POST", "/auth/staff", {
    "email": f"x{tag}@gastronova.test", "password": PWD, "first_name": "X", "last_name": "Y"}, token="staff", auth="admin", expect=403)
call("Auth", "Me without token", "GET", "/auth/me", expect=401)
call("Auth", "Validation error example", "POST", "/auth/register", {"email": "not-an-email", "password": "short"}, expect=400)
call("Auth", "Logout", "POST", "/auth/logout", {"refresh_token": tokens["new_refresh"]}, expect=204)

# ───────── PRODUCTS ─────────
call("Products", "List categories", "GET", "/products/categories", trunc=3)
r = call("Products", "List products (filter + sort)", "GET", "/products?category=waffle-mould-machines&sort=title&order=asc&limit=2", trunc=1)
machine_id = r["data"][0]["id"]; wp = next(p for p in r["data"] if p["handle"].startswith("rotary"))
call("Products", "Search products", "GET", "/products?q=cake&in_stock=true&currency=usd", trunc=1)
call("Products", "Get product (by id)", "GET", f"/products/{wp['id']}", trunc=1)
call("Products", "Get product (by handle)", "GET", "/products/coating-pan-cp-50?currency=mad", trunc=1)
r = call("Moulds", "List moulds compatible with a machine", "GET", f"/moulds?compatible_with={wp['id']}&limit=2", trunc=1)
mould_id = r["data"][0]["id"]
call("Moulds", "List moulds (search)", "GET", "/moulds?q=waffle&sort=title&order=asc&limit=2", trunc=1)
call("Moulds", "Get mould (with compatible machines)", "GET", f"/moulds/{mould_id}", trunc=1)
cat = call("Products", "Create category", "POST", "/products/categories", {"name": f"Spare Parts {tag}", "handle": f"spare-parts-{tag}", "description": "Replacement parts"}, token="admin", auth="staff|admin", expect=201)
cid = cat["data"]["id"]
call("Products", "Update category", "PATCH", f"/products/categories/{cid}", {"description": "Plates, heating elements and belts"}, token="staff", auth="staff|admin")
newp = call("Products", "Create product (machine)", "POST", "/products", {
    "title": f"Spiral Mixer SM-30 {tag}", "handle": f"spiral-mixer-sm-30-{tag}", "status": "published", "category_ids": [cid],
    "description": "30 L spiral dough mixer.", "weight": 95000, "length": 700, "width": 420, "height": 800, "material": "Stainless steel",
    "specs": {"power_w": 1500, "voltage_v": 400, "capacity_kg": 12},
    "images": [{"url": "https://picsum.photos/seed/mixer/800/600", "alt": "Spiral mixer"}],
    "variants": [{"title": "Standard", "sku": f"SM-30-{tag}", "prices": [{"currency_code": "eur", "amount": 2490}, {"currency_code": "usd", "amount": 2690}, {"currency_code": "mad", "amount": 26900}], "initial_stock": 6}]}, token="admin", auth="staff|admin", expect=201, trunc=1)
pid = newp["data"]["id"]; vid = newp["data"]["variants"][0]["id"]
call("Products", "Update product", "PATCH", f"/products/{pid}", {"subtitle": "Heavy-duty dough mixer", "specs": {"speed_rpm": "110/220"}}, token="staff", auth="staff|admin", trunc=1)
call("Products", "Add variant", "POST", f"/products/{pid}/variants", {"title": "Single-phase", "sku": f"SM-30-1P-{tag}", "prices": [{"currency_code": "eur", "amount": 2590}], "initial_stock": 2}, token="admin", auth="staff|admin", expect=201, trunc=1)
call("Products", "Update variant", "PATCH", f"/products/{pid}/variants/{vid}", {"prices": [{"currency_code": "eur", "amount": 2450}, {"currency_code": "usd", "amount": 2650}, {"currency_code": "mad", "amount": 26500}]}, token="admin", auth="staff|admin", trunc=1)
imgs = call("Products", "Add image (media metadata)", "POST", f"/products/{pid}/images", {"url": "https://picsum.photos/seed/mixer2/800/600", "alt": "Side view", "make_thumbnail": False}, token="admin", auth="staff|admin", expect=201)
call("Products", "Get inventory", "GET", f"/products/{pid}/inventory", token="staff", auth="staff|admin")
call("Products", "Adjust inventory (delta)", "POST", f"/products/variants/{vid}/inventory-adjustments", {"adjustment": 4, "reason": "Delivery from supplier"}, token="staff", auth="staff|admin")
call("Products", "Adjust inventory (absolute)", "POST", f"/products/variants/{vid}/inventory-adjustments", {"set_to": 10, "reason": "Stock count"}, token="staff", auth="staff|admin")
call("Products", "Remove image", "DELETE", f"/products/{pid}/images/{imgs['data'][-1]['id']}", token="admin", auth="staff|admin", expect=204)
mcreated = call("Moulds", "Create mould (with compatibility)", "POST", "/moulds", {
    "title": f"Mini Waffle Mould {tag}", "handle": f"mini-waffle-mould-{tag}", "status": "published", "category_ids": [],
    "specs": {"cavity_count": 16, "material": "Cast aluminium"}, "compatible_machine_ids": [wp["id"]],
    "variants": [{"title": "Standard", "sku": f"MLD-MINI-{tag}", "prices": [{"currency_code": "eur", "amount": 119}, {"currency_code": "usd", "amount": 129}, {"currency_code": "mad", "amount": 1290}], "initial_stock": 15}]}, token="admin", auth="staff|admin", expect=201, trunc=1)
mid2 = mcreated["data"]["id"]
call("Moulds", "Set mould compatibility", "PUT", f"/moulds/{mid2}/compatibility", {"machine_ids": [wp["id"], machine_id]}, token="staff", auth="staff|admin", trunc=1)
call("Products", "Delete variant", "DELETE", f"/products/{pid}/variants/{newp['data']['variants'][0]['id']}", token="admin", auth="admin", expect=204)
call("Products", "Delete product", "DELETE", f"/products/{mid2}", token="admin", auth="admin", expect=204)
call("Products", "Delete category", "DELETE", f"/products/categories/{cid}", token="admin", auth="admin", expect=409, note="Category still contains a product, so deletion is refused.")

# ───────── ACCOUNT ─────────
call("Account", "Get profile", "GET", "/account/profile", token="new_login", auth="client") if False else None
login("new", email.replace("", "")) if False else None
r = call("Auth", "Login with reset password", "POST", "/auth/login", {"email": email, "password": "NewPassw0rd!Gastro"})
tokens["new"] = r["data"]["tokens"]["access_token"]
call("Account", "Get profile", "GET", "/account/profile", token="new", auth="client")
call("Account", "Update profile", "PATCH", "/account/profile", {"phone": "+212 611 22 33 44", "company_name": "Sara Sweets SARL", "tax_id": "ICE001234567000089"}, token="new", auth="client")
a1 = call("Account", "Add address (first becomes default)", "POST", "/account/addresses", {
    "first_name": "Sara", "last_name": "Idrissi", "company": "Sara Sweets SARL", "phone": "+212 611 22 33 44",
    "address_1": "10 Rue Moulay Youssef", "city": "Rabat", "postal_code": "10000", "country_code": "ma", "address_name": "Shop"}, token="new", auth="client", expect=201)
a2 = call("Account", "Add second address", "POST", "/account/addresses", {
    "first_name": "Sara", "last_name": "Idrissi", "address_1": "5 Avenue Hassan II", "city": "Casablanca", "postal_code": "20250", "country_code": "ma", "address_name": "Warehouse"}, token="new", auth="client", expect=201)
call("Account", "List addresses", "GET", "/account/addresses", token="new", auth="client")
call("Account", "Update address", "PATCH", f"/account/addresses/{a2['data']['id']}", {"address_2": "Building B"}, token="new", auth="client")
call("Account", "Set default address", "PUT", f"/account/addresses/{a2['data']['id']}/default", {"type": "shipping"}, token="new", auth="client")
call("Account", "Get preferences", "GET", "/account/preferences", token="new", auth="client")
call("Account", "Update preferences / notifications", "PATCH", "/account/preferences", {"promotions": True, "preferred_language": "en"}, token="new", auth="client")
call("Account", "Change password", "PUT", "/account/password", {"current_password": "NewPassw0rd!Gastro", "new_password": "AnotherPassw0rd!Gastro"}, token="new", auth="any authenticated")
call("Account", "Delete address", "DELETE", f"/account/addresses/{a1['data']['id']}", token="new", auth="client", expect=204)
call("Account", "Profile as staff (forbidden)", "GET", "/account/profile", token="staff", auth="client", expect=403)
r = call("Auth", "Login with changed password", "POST", "/auth/login", {"email": email, "password": "AnotherPassw0rd!Gastro"})
tokens["new"] = r["data"]["tokens"]["access_token"]

# ───────── ORDERS ─────────
wv = next(v for v in wp["variants"] if v["sku"] == "WP-400-230")["id"]
mv = call("Products", "(lookup) heart mould", "GET", "/moulds?q=heart", expect=200)["data"][0]["variants"][0]["id"]; calls.pop()
saved_addr = call("Account", "(lookup) addresses", "GET", "/account/addresses", token="new", expect=200)["data"][0]["id"]; calls.pop()
order = call("Orders", "Create order (client, saved address)", "POST", "/orders", {
    "items": [{"variant_id": wv, "quantity": 1}, {"variant_id": mv, "quantity": 2}], "shipping_address_id": saved_addr,
    "currency": "mad", "customer_note": "Please deliver before Friday"}, token="new", auth="client", expect=201)
oid = order["data"]["id"]
call("Orders", "Create order (insufficient stock)", "POST", "/orders", {"items": [{"variant_id": wv, "quantity": 500}], "shipping_address_id": saved_addr}, token="new", auth="client", expect=400)
call("Orders", "List my orders (client)", "GET", "/orders?limit=2", token="new", auth="client", trunc=1)
call("Orders", "Get order (client)", "GET", f"/orders/{oid}", token="new", auth="client")
call("Orders", "Order status history", "GET", f"/orders/{oid}/history", token="new", auth="client")
call("Orders", "List all orders (staff, filtered)", "GET", "/orders?status=pending,confirmed&date_from=2026-11-01&sort=total&order=desc&limit=2", token="staff", auth="staff|admin", trunc=1)
call("Orders", "Invalid transition (pending → shipped)", "PATCH", f"/orders/{oid}/status", {"status": "shipped", "tracking_number": "ABC123"}, token="staff", auth="staff|admin", expect=422)
call("Orders", "Confirm order", "PATCH", f"/orders/{oid}/status", {"status": "confirmed", "note": "Payment received"}, token="staff", auth="staff|admin")
call("Orders", "Processing", "PATCH", f"/orders/{oid}/status", {"status": "processing"}, token="staff", auth="staff|admin", trunc=0)
call("Orders", "Ship order (tracking required)", "PATCH", f"/orders/{oid}/status", {"status": "shipped", "tracking_number": "GN445566MA", "carrier": "DHL Freight", "note": "Handed to carrier"}, token="staff", auth="staff|admin")
call("Orders", "Deliver order", "PATCH", f"/orders/{oid}/status", {"status": "delivered"}, token="admin", auth="staff|admin", trunc=0)
o2 = call("Orders", "Create order (staff on behalf of client)", "POST", "/orders", {
    "customer_id": json.loads(json.dumps(calls[0]))["response"]["data"]["status"] and next(c for c in calls if c["title"] == "Register client")["response"]["data"]["user"]["id"],
    "items": [{"variant_id": mv, "quantity": 1}], "shipping_address_id": saved_addr, "currency": "mad"}, token="staff", auth="staff|admin", expect=201, trunc=0)
call("Orders", "Cancel own pending order (client)", "POST", f"/orders/{o2['data']['id']}/cancel", {"reason": "Ordered by mistake"}, token="new", auth="client")
call("Orders", "Cancel after confirmation (client → rejected)", "POST", f"/orders/{oid}/cancel", {}, token="new", auth="client", expect=400)
call("Orders", "Client reads another client's order (404)", "GET", "/orders/order_does_not_belong", token="client", auth="client", expect=404)

# ───────── CLIENTS ─────────
call("Clients", "List clients (search/filter/sort)", "GET", "/clients?q=laurent&status=active&sort=total_spend&order=desc&limit=2", token="staff", auth="staff|admin", trunc=1)
call("Clients", "List clients (has orders, by tag)", "GET", "/clients?has_orders=true&tag=morocco", token="admin", auth="staff|admin", trunc=1)
cl = call("Clients", "Create client (record only, no login)", "POST", "/clients", {
    "email": f"walkin{tag}@example.com", "first_name": "Karim", "last_name": "Alaoui", "company_name": "Alaoui Traiteur", "phone": "+212 655 00 11 22",
    "tags": ["walk-in"], "notes": "Met at trade fair"}, token="staff", auth="staff|admin", expect=201, trunc=1)
clid = cl["data"]["id"]
call("Clients", "Get client detail (history, spend)", "GET", f"/clients/{next(c for c in calls if c['title']=='Register client')['response']['data']['user']['id']}", token="staff", auth="staff|admin")
call("Clients", "Update client", "PATCH", f"/clients/{clid}", {"tags": ["walk-in", "vip"], "notes": "Interested in waffle line"}, token="staff", auth="staff|admin", trunc=1)
call("Clients", "Client's orders", "GET", f"/clients/{next(c for c in calls if c['title']=='Register client')['response']['data']['user']['id']}/orders", token="staff", auth="staff|admin", trunc=1)
call("Clients", "Deactivate (archive) client", "POST", f"/clients/{clid}/deactivate", token="admin", auth="staff|admin", trunc=1)
call("Clients", "Reactivate client", "POST", f"/clients/{clid}/reactivate", token="admin", auth="staff|admin", trunc=1)
call("Clients", "List clients as client (forbidden)", "GET", "/clients", token="client", auth="staff|admin", expect=403)

# ───────── DASHBOARD ─────────
call("Dashboard", "Overview KPIs", "GET", "/dashboard/overview?date_from=2026-11-01&date_to=2026-12-08&currency=eur", token="staff", auth="staff|admin")
call("Dashboard", "Sales over time", "GET", "/dashboard/sales?interval=week&date_from=2026-11-01&date_to=2026-12-08&currency=eur", token="staff", auth="staff|admin", trunc=3)
call("Dashboard", "Order status breakdown", "GET", "/dashboard/order-status?date_from=2026-11-01&date_to=2026-12-08&currency=eur", token="admin", auth="staff|admin")
call("Dashboard", "Top-selling products", "GET", "/dashboard/top-products?limit=3&currency=eur&date_from=2026-11-01", token="staff", auth="staff|admin")
call("Dashboard", "Top-selling moulds", "GET", "/dashboard/top-products?kind=mould&limit=3&currency=eur&date_from=2026-11-01", token="staff", auth="staff|admin")
call("Dashboard", "Recent orders", "GET", "/dashboard/recent-orders?limit=3", token="staff", auth="staff|admin")
call("Dashboard", "Low-stock items", "GET", "/dashboard/low-stock", token="staff", auth="staff|admin", trunc=3)
call("Dashboard", "Dashboard as client (forbidden)", "GET", "/dashboard/overview", token="client", auth="staff|admin", expect=403)
call("Auth", "Unknown route", "GET", "/does-not-exist", expect=404)

json.dump(dict(calls=calls, failures=failures), open("/tmp/explore.json", "w"), default=str)
print("\nFAILURES:", len(failures)); [print(" ", f) for f in failures]
