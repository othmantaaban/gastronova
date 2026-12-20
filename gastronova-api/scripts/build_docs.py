#!/usr/bin/env python3
"""Builds docs/API.md, docs/gastronova.postman_collection.json, docs/curl-examples.sh from /tmp/explore.json
(produced by scripts/explore.py against a live server)."""
import json, re, copy
D = json.load(open("/tmp/explore.json"))["calls"]
PFX = [("prod_", "product_id"), ("variant_", "variant_id"), ("order_", "order_id"), ("cuaddr_", "address_id"),
       ("cus_", "client_id"), ("pcat_", "category_id"), ("img_", "image_id")]
def tmpl(path):
    def rep(m):
        seg = m.group(0)
        for p, n in PFX:
            if seg.startswith(p): return ":" + n
        return seg
    base, _, q = path.partition("?")
    base = re.sub(r"^/(products|moulds)/(?!categories$|variants$)([a-z0-9][a-z0-9-]*)$", lambda m: "/" + m.group(1) + "/prod_" + "X" * 20, base)
    base = re.sub(r"[A-Za-z]+_[0-9A-Z]{20,}", rep, base)
    return base + ("?" + q if q else "")
def short(o, n):
    if isinstance(o, dict): return {k: short(v, n) for k, v in o.items()}
    if isinstance(o, list): return [short(x, n) for x in o[:max(n, 1)]]
    if isinstance(o, str) and o.startswith("eyJ") and len(o) > 60: return o[:24] + "…"
    return o
TOKEN_VAR = {"admin": "admin_token", "staff": "staff_token", "client": "client_token", "new": "client2_token"}
ROLE_TXT = {"public": "Public", "any authenticated": "Any authenticated role", "client": "`client`",
            "staff|admin": "`staff` or `admin`", "admin": "`admin` only"}
OVERRIDE = {
    ("POST", "/orders"): "`client` (for self) · `staff`/`admin` (on behalf of a client via `customer_id`)",
    ("GET", "/orders"): "`client` (own orders only) · `staff`/`admin` (all orders, filterable)",
    ("GET", "/orders/:order_id"): "`client` (own) · `staff`/`admin` (any)",
    ("GET", "/orders/:order_id/history"): "`client` (own) · `staff`/`admin` (any; includes actor)",
    ("GET", "/products"): "Public (`staff`/`admin` also see drafts when authenticated)",
    ("GET", "/products/:product_id"): "Public — accepts a product id **or handle** (drafts: staff/admin only)",
    ("GET", "/moulds"): "Public (`staff`/`admin` also see drafts)",
    ("GET", "/moulds/:product_id"): "Public — accepts id or handle",
}
def access(c):
    return OVERRIDE.get((c["method"], tmpl(c["path"]).split("?")[0])) or ROLE_TXT.get(c["auth"], c["auth"])
SECTIONS = ["Auth", "Account", "Products", "Moulds", "Clients", "Orders", "Dashboard"]
out = ["# GastroNova API reference\n",
       "Base URL: `http://localhost:9000/api` · All bodies are JSON · Authenticated routes need `Authorization: Bearer <access_token>`.\n",
       "Every example below is a **real response captured from the running server** against the seed data "
       "(`scripts/explore.py`). Long lists are trimmed to the first items and JWTs are shortened for readability.\n",
       "## Conventions\n",
       "- Success: `{ \"data\": … }`; lists add `\"meta\": { page, limit, total, total_pages }`; deletes/logout return `204` with no body.",
       "- Errors: `{ \"error\": { \"code\", \"message\", \"details?\" } }` with status `400` validation · `401` unauthenticated · `403` wrong role · `404` · `409` conflict · `422` illegal state/transition · `429` rate limited.",
       "- Roles: `admin` > `staff` > `client`. Clients can only ever see their own orders/profile.",
       "- Prices are in **major units** of the requested `currency` (`eur`, `usd`, `mad`).",
       "- Order lifecycle: `pending → confirmed → processing → shipped → delivered`; `cancelled` (from pending/confirmed/processing); `refunded` (from confirmed/processing/shipped/delivered).\n",
       "## Endpoint index\n", "| Method | Path | Access |", "|---|---|---|"]
seen = set(); idx = []
for c in D:
    key = (c["method"], tmpl(c["path"]).split("?")[0])
    if key in seen or c["status"] >= 400: continue
    seen.add(key); idx.append((c, key))
for c, (m, p) in idx:
    out.append(f"| `{m}` | `/api{p}` | {access(c)} |")
out.append("")
total = len(idx)
for sec in SECTIONS:
    items = [c for c in D if c["section"] == sec]
    if not items: continue
    out.append(f"\n---\n\n## {sec}\n")
    for c in items:
        ok = c["status"] < 400
        out.append(f"### {c['title']}\n")
        out.append(f"`{c['method']} /api{tmpl(c['path'])}` — access: {access(c)}" + (" — _error example_" if not ok else "") + "\n")
        if c.get("note"): out.append(f"> {c['note']}\n")
        if c["body"] is not None:
            out.append("**Request body**\n```json\n" + json.dumps(c["body"], indent=2, ensure_ascii=False) + "\n```\n")
        out.append(f"**Response `{c['status']}`**\n")
        if c["response"] is None: out.append("_(empty body)_\n")
        else: out.append("```json\n" + json.dumps(short(c["response"], c["trunc"]), indent=2, ensure_ascii=False) + "\n```\n")
open("docs/API.md", "w").write("\n".join(out))

# ── Postman ──
def pm_item(c):
    p, _, q = tmpl(c["path"]).partition("?")
    segs = [("{{" + s[1:] + "}}" if s.startswith(":") else s) for s in p.strip("/").split("/")]
    url = {"raw": "{{base_url}}/api/" + "/".join(segs) + ("?" + q if q else ""), "host": ["{{base_url}}"], "path": ["api"] + segs}
    if q: url["query"] = [dict(key=k.split("=")[0], value=k.split("=", 1)[1]) for k in q.split("&")]
    hdr = [{"key": "Content-Type", "value": "application/json"}]
    if c["token"] in TOKEN_VAR: hdr.append({"key": "Authorization", "value": "Bearer {{" + TOKEN_VAR[c["token"]] + "}}"})
    req = {"method": c["method"], "header": hdr, "url": url}
    if c["body"] is not None: req["body"] = {"mode": "raw", "raw": json.dumps(c["body"], indent=2, ensure_ascii=False)}
    item = {"name": c["title"] + (f" [{c['status']}]" if c["status"] >= 400 else ""), "request": req}
    m = re.match(r"Login \((admin|staff|client)\)", c["title"])
    if m:
        var = TOKEN_VAR[m.group(1)]
        item["event"] = [{"listen": "test", "script": {"type": "text/javascript", "exec": [
            f"const j = pm.response.json(); pm.collectionVariables.set('{var}', j.data.tokens.access_token); pm.collectionVariables.set('{var.replace('_token','_refresh')}', j.data.tokens.refresh_token);"]}}]
    return item
coll = {"info": {"name": "GastroNova API", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        "description": "Run the three 'Login' requests first (they store admin_token / staff_token / client_token). Seed accounts: admin@gastronova.test, staff@gastronova.test, camille@boulangerie-laurent.test — password Passw0rd!Gastro. Replace :id style variables ({{product_id}}, {{order_id}}…) with ids from list responses."},
        "variable": [{"key": "base_url", "value": "http://localhost:9000"}] + [{"key": v, "value": ""} for v in
        ["admin_token", "staff_token", "client_token", "client2_token", "product_id", "variant_id", "order_id", "client_id", "address_id", "category_id", "image_id"]],
        "item": [{"name": s, "item": [pm_item(c) for c in D if c["section"] == s]} for s in SECTIONS if any(c["section"] == s for c in D)]}
json.dump(coll, open("docs/gastronova.postman_collection.json", "w"), indent=2, ensure_ascii=False)

# ── curl ──
L = ["#!/usr/bin/env bash", "# Sample curl requests for every GastroNova endpoint. Requires: curl, jq. Server: npm run dev",
     "# Usage: source this file's variables, then copy/paste the request you need (or run sections).",
     'BASE=${BASE:-http://localhost:9000/api}', 'PW="Passw0rd!Gastro"',
     'login() { curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" -d "{\\"email\\":\\"$1\\",\\"password\\":\\"$PW\\"}" | jq -r .data.tokens.access_token; }',
     'ADMIN=$(login admin@gastronova.test); STAFF=$(login staff@gastronova.test); CLIENT=$(login camille@boulangerie-laurent.test)',
     "# Ids used below — fetch real ones first:",
     'PRODUCT_ID=$(curl -s "$BASE/products?limit=1" | jq -r ".data[0].id")',
     'VARIANT_ID=$(curl -s "$BASE/products/$PRODUCT_ID" | jq -r ".data.variants[0].id")',
     'ORDER_ID=$(curl -s "$BASE/orders?limit=1" -H "Authorization: Bearer $STAFF" | jq -r ".data[0].id")',
     'CLIENT_ID=$(curl -s "$BASE/clients?limit=1" -H "Authorization: Bearer $STAFF" | jq -r ".data[0].id")',
     'ADDRESS_ID=""; CATEGORY_ID=""; IMAGE_ID=""', ""]
for sec in SECTIONS:
    items = [c for c in D if c["section"] == sec and c["status"] < 400]
    if not items: continue
    L.append(f"\n# ───────── {sec} ─────────")
    for c in items:
        if c["title"].startswith("Login ("): continue
        p, _, q = tmpl(c["path"]).partition("?")
        p = re.sub(r":(\w+)", lambda m: "$" + m.group(1).upper(), p)
        tok = {"admin": "$ADMIN", "staff": "$STAFF", "client": "$CLIENT", "new": "$CLIENT"}.get(c["token"])
        cmd = f'curl -s -X {c["method"]} "$BASE{p}{"?" + q if q else ""}"'
        if tok: cmd += f' \\\n  -H "Authorization: Bearer {tok}"'
        if c["body"] is not None:
            cmd += ' \\\n  -H "Content-Type: application/json" \\\n  -d \'' + json.dumps(c["body"], ensure_ascii=False).replace("'", "'\\''") + "'"
        L.append(f"\n# {c['title']}\n{cmd} | jq" if c["status"] != 204 else f"\n# {c['title']}\n{cmd} -w '%{{http_code}}\\n'")
open("docs/curl-examples.sh", "w").write("\n".join(L) + "\n")
print("endpoints:", total, "| API.md bytes:", len(open("docs/API.md").read()))
