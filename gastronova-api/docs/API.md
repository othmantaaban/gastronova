# GastroNova API reference

Base URL: `http://localhost:9000/api` · Bodies are JSON unless marked `multipart/form-data` · Authenticated routes need `Authorization: Bearer <access_token>`.

Every example below is a **real response captured from the running server** against the seed data (`scripts/explore.py`). Long lists are trimmed to the first items and JWTs are shortened for readability.

## Conventions

- Success: `{ "data": … }`; lists add `"meta": { page, limit, total, total_pages }`; deletes/logout return `204` with no body.
- Errors: `{ "error": { "code", "message", "details?" } }` with status `400` validation · `401` unauthenticated · `403` wrong role · `404` · `409` conflict · `422` illegal state/transition · `429` rate limited.
- Roles: `admin` > `staff` > `client`. Clients can only ever see their own orders/profile.
- Prices are in **major units** of the requested `currency` (`eur`, `usd`, `mad`).
- Order lifecycle: `pending → confirmed → processing → shipped → delivered`; `cancelled` (from pending/confirmed/processing); `refunded` (from confirmed/processing/shipped/delivered).

## Endpoint index

| Method | Path | Access |
|---|---|---|
| `GET` | `/api/health` | Public |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Any authenticated role |
| `POST` | `/api/auth/refresh` | Public |
| `POST` | `/api/auth/forgot-password` | Public |
| `POST` | `/api/auth/reset-password` | Public |
| `POST` | `/api/auth/staff` | `admin` only |
| `POST` | `/api/auth/logout` | Public |
| `GET` | `/api/products/categories` | Public |
| `GET` | `/api/products` | Public (`staff`/`admin` also see drafts when authenticated) |
| `GET` | `/api/products/:product_id` | Public — accepts a product id **or handle** (drafts: staff/admin only) |
| `GET` | `/api/moulds` | Public (`staff`/`admin` also see drafts) |
| `GET` | `/api/moulds/:product_id` | Public — accepts id or handle |
| `POST` | `/api/products/categories` | `staff` or `admin` |
| `PATCH` | `/api/products/categories/:category_id` | `staff` or `admin` |
| `POST` | `/api/products` | `staff` or `admin` |
| `PATCH` | `/api/products/:product_id` | `staff` or `admin` |
| `POST` | `/api/products/:product_id/variants` | `staff` or `admin` |
| `PATCH` | `/api/products/:product_id/variants/:variant_id` | `staff` or `admin` |
| `POST` | `/api/products/:product_id/images` | `staff` or `admin` |
| `POST` | `/api/products/:product_id/images/upload` | `staff` or `admin` (`multipart/form-data`) |
| `PATCH` | `/api/products/:product_id/images/:image_id` | `staff` or `admin` |
| `PATCH` | `/api/products/:product_id/images/:image_id/primary` | `staff` or `admin` |
| `GET` | `/api/products/:product_id/inventory` | `staff` or `admin` |
| `POST` | `/api/products/inventory/adjust` | `staff` or `admin` |
| `POST` | `/api/products/variants/:variant_id/inventory-adjustments` | `staff` or `admin` |
| `PUT` | `/api/products/:product_id/compatibility` | `staff` or `admin` |
| `DELETE` | `/api/products/:product_id/images/:image_id` | `staff` or `admin` |
| `POST` | `/api/moulds` | `staff` or `admin` |
| `PUT` | `/api/moulds/:product_id/compatibility` | `staff` or `admin` |
| `DELETE` | `/api/products/:product_id/variants/:variant_id` | `admin` only |
| `DELETE` | `/api/products/:product_id` | `admin` only |
| `GET` | `/api/account/me` | Any authenticated role |
| `PATCH` | `/api/account/me` | Any authenticated role |
| `GET` | `/api/account/profile` | `client` |
| `PATCH` | `/api/account/profile` | `client` |
| `POST` | `/api/account/addresses` | `client` |
| `GET` | `/api/account/addresses` | `client` |
| `PATCH` | `/api/account/addresses/:address_id` | `client` |
| `PUT` | `/api/account/addresses/:address_id/default` | `client` |
| `GET` | `/api/account/preferences` | `client` |
| `PATCH` | `/api/account/preferences` | `client` |
| `PUT` | `/api/account/password` | Any authenticated role |
| `DELETE` | `/api/account/addresses/:address_id` | `client` |
| `POST` | `/api/orders` | `client` (for self) · `staff`/`admin` (on behalf of a client via `customer_id`) |
| `GET` | `/api/orders` | `client` (own orders only) · `staff`/`admin` (all orders, filterable) |
| `GET` | `/api/orders/:order_id` | `client` (own) · `staff`/`admin` (any) |
| `GET` | `/api/orders/:order_id/history` | `client` (own) · `staff`/`admin` (any; includes actor) |
| `PATCH` | `/api/orders/:order_id/status` | `staff` or `admin` |
| `PATCH` | `/api/orders/:order_id/payment` | `staff` or `admin` |
| `PATCH` | `/api/orders/:order_id` | `staff` or `admin` |
| `DELETE` | `/api/orders/:order_id` | `admin` only |
| `POST` | `/api/orders/:order_id/cancel` | `client` |
| `GET` | `/api/staff` | `admin` only |
| `POST` | `/api/staff` | `admin` only |
| `GET` | `/api/staff/:staff_id` | `admin` only |
| `PATCH` | `/api/staff/:staff_id` | `admin` only |
| `POST` | `/api/staff/:staff_id/deactivate` | `admin` only |
| `POST` | `/api/staff/:staff_id/reactivate` | `admin` only |
| `GET` | `/api/clients` | `staff` or `admin` |
| `POST` | `/api/clients` | `staff` or `admin` |
| `GET` | `/api/clients/:client_id` | `staff` or `admin` |
| `PATCH` | `/api/clients/:client_id` | `staff` or `admin` |
| `GET` | `/api/clients/:client_id/orders` | `staff` or `admin` |
| `POST` | `/api/clients/:client_id/deactivate` | `staff` or `admin` |
| `POST` | `/api/clients/:client_id/reactivate` | `staff` or `admin` |
| `GET` | `/api/dashboard/overview` | `staff` or `admin` |
| `GET` | `/api/dashboard/sales` | `staff` or `admin` |
| `GET` | `/api/dashboard/order-status` | `staff` or `admin` |
| `GET` | `/api/dashboard/top-products` | `staff` or `admin` |
| `GET` | `/api/dashboard/recent-orders` | `staff` or `admin` |
| `GET` | `/api/dashboard/low-stock` | `staff` or `admin` |


---

## Auth

### Health check

`GET /api/health` — access: Public

**Response `200`**

```json
{
  "data": {
    "status": "ok",
    "service": "gastronova-api",
    "time": "2026-12-08T09:52:34.208Z"
  }
}
```

### Register client

`POST /api/auth/register` — access: Public

**Request body**
```json
{
  "email": "new.client723554@example.com",
  "password": "Passw0rd!Gastro",
  "first_name": "Sara",
  "last_name": "Idrissi",
  "phone": "+212 600 11 22 33",
  "company_name": "Sara Sweets",
  "preferred_language": "fr",
  "preferred_currency": "mad"
}
```

**Response `201`**

```json
{
  "data": {
    "user": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "role": "client",
      "email": "new.client723554@example.com",
      "first_name": "Sara",
      "last_name": "Idrissi",
      "phone": "+212 600 11 22 33",
      "company_name": "Sara Sweets",
      "profile": {
        "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
        "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "tax_id": null,
        "preferred_language": "fr",
        "preferred_currency": "mad",
        "status": "active"
      }
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Register (duplicate email)

`POST /api/auth/register` — access: Public — _error example_

**Request body**
```json
{
  "email": "new.client723554@example.com",
  "password": "Passw0rd!Gastro",
  "first_name": "Sara",
  "last_name": "Idrissi"
}
```

**Response `409`**

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "An account with this email already exists"
  }
}
```

### Login (admin)

`POST /api/auth/login` — access: Public

**Request body**
```json
{
  "email": "admin@gastronova.test",
  "password": "Passw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "user_01M9AGNTSRVYRWJ1SARQ5C6F6N",
      "role": "admin",
      "email": "admin@gastronova.test",
      "first_name": "Admin",
      "last_name": "GastroNova"
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Login (staff)

`POST /api/auth/login` — access: Public

**Request body**
```json
{
  "email": "staff@gastronova.test",
  "password": "Passw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "user_01M9AGNTXFTWX5QK920R6XT1NN",
      "role": "staff",
      "email": "staff@gastronova.test",
      "first_name": "Staff",
      "last_name": "GastroNova"
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Login (client)

`POST /api/auth/login` — access: Public

**Request body**
```json
{
  "email": "camille@boulangerie-laurent.test",
  "password": "Passw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "cus_01M9AGNXRRAT1WRK1WEJGRPCMA",
      "role": "client",
      "email": "camille@boulangerie-laurent.test",
      "first_name": "Camille",
      "last_name": "Laurent",
      "phone": "+33 1 42 00 11 22",
      "company_name": "Boulangerie Laurent",
      "profile": {
        "id": "cprof_01M9AGNXRX1SCM308H0083T9KD",
        "customer_id": "cus_01M9AGNXRRAT1WRK1WEJGRPCMA",
        "tax_id": null,
        "preferred_language": "fr",
        "preferred_currency": "eur",
        "status": "active"
      }
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Login (wrong password)

`POST /api/auth/login` — access: Public — _error example_

**Request body**
```json
{
  "email": "admin@gastronova.test",
  "password": "WrongPass123"
}
```

**Response `401`**

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid email or password"
  }
}
```

### Current user (client)

`GET /api/auth/me` — access: Any authenticated role

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AGNXRRAT1WRK1WEJGRPCMA",
    "role": "client",
    "email": "camille@boulangerie-laurent.test",
    "first_name": "Camille",
    "last_name": "Laurent",
    "phone": "+33 1 42 00 11 22",
    "company_name": "Boulangerie Laurent",
    "profile": {
      "id": "cprof_01M9AGNXRX1SCM308H0083T9KD",
      "customer_id": "cus_01M9AGNXRRAT1WRK1WEJGRPCMA",
      "tax_id": null,
      "preferred_language": "fr",
      "preferred_currency": "eur",
      "status": "active"
    }
  }
}
```

### Current user (admin)

`GET /api/auth/me` — access: Any authenticated role

**Response `200`**

```json
{
  "data": {
    "id": "user_01M9AGNTSRVYRWJ1SARQ5C6F6N",
    "role": "admin",
    "email": "admin@gastronova.test",
    "first_name": "Admin",
    "last_name": "GastroNova"
  }
}
```

### Refresh token

`POST /api/auth/refresh` — access: Public

**Request body**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXAiOiJyZWZyZXNoIiwianRpIjoiMGYyOTA4ZGYtNGQyOC00MTZmLWJhYzQtMmM3ZDAxZTE2MWJhIiwiZmFtIjoiOWJhNzIwYjctZjhjYy00YjYyLWE2MzktYjU4Y2VkMWJjYjgwIiwiaWF0IjoxNzk2NzIzNTU0LCJleHAiOjE3OTczMjgzNTQsImlzcyI6Imdhc3Ryb25vdmEiLCJzdWIiOiJjdXNfMDFNOUFIM0UyOUtOOUtUWk04M1I1UTZDWDcifQ.Fu1ubCR1gYykd8sOEgoAhjdgLz2-BsgOI7DBcD0ET_M"
}
```

**Response `200`**

```json
{
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
    "token_type": "Bearer",
    "expires_in": 900
  }
}
```

### Forgot password

`POST /api/auth/forgot-password` — access: Public

**Request body**
```json
{
  "email": "new.client723554@example.com"
}
```

**Response `200`**

```json
{
  "data": {
    "message": "If an account exists for that email, a reset link has been sent.",
    "dev_token": "kIK97j6EAWQMzhb5CCvfB0dziRPg7ugQJUgJcHutIoU"
  }
}
```

### Reset password

`POST /api/auth/reset-password` — access: Public

**Request body**
```json
{
  "token": "kIK97j6EAWQMzhb5CCvfB0dziRPg7ugQJUgJcHutIoU",
  "password": "NewPassw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "message": "Password updated. Please log in with your new password."
  }
}
```

### Create staff/admin account

`POST /api/auth/staff` — access: `admin` only

**Request body**
```json
{
  "email": "ops723554@gastronova.test",
  "password": "Passw0rd!Gastro",
  "first_name": "Omar",
  "last_name": "Ops",
  "role": "staff"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "user_01M9AH3EWZSM2B66A3MYRM3ASB",
    "email": "ops723554@gastronova.test",
    "first_name": "Omar",
    "last_name": "Ops",
    "role": "staff"
  }
}
```

### Create staff (as staff → forbidden)

`POST /api/auth/staff` — access: `admin` only — _error example_

**Request body**
```json
{
  "email": "x723554@gastronova.test",
  "password": "Passw0rd!Gastro",
  "first_name": "X",
  "last_name": "Y"
}
```

**Response `403`**

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action"
  }
}
```

### Me without token

`GET /api/auth/me` — access: Public — _error example_

**Response `401`**

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required"
  }
}
```

### Validation error example

`POST /api/auth/register` — access: Public — _error example_

**Request body**
```json
{
  "email": "not-an-email",
  "password": "short"
}
```

**Response `400`**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "path": "email",
        "message": "Invalid email"
      },
      {
        "path": "password",
        "message": "Password must be at least 10 characters"
      }
    ]
  }
}
```

### Logout

`POST /api/auth/logout` — access: Public

**Request body**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXAiOiJyZWZyZXNoIiwianRpIjoiOThkZGEzNjctMTljZS00NWY2LWIzYzItN2RkYjllMDg1NDM0IiwiZmFtIjoiOWJhNzIwYjctZjhjYy00YjYyLWE2MzktYjU4Y2VkMWJjYjgwIiwiaWF0IjoxNzk2NzIzNTU0LCJleHAiOjE3OTczMjgzNTQsImlzcyI6Imdhc3Ryb25vdmEiLCJzdWIiOiJjdXNfMDFNOUFIM0UyOUtOOUtUWk04M1I1UTZDWDcifQ.HcL8LEZV9ooN4rzrDJy7KMB_j16jFjdgMrFB5H0tMxs"
}
```

**Response `204`**

_(empty body)_

### Login with reset password

`POST /api/auth/login` — access: Public

**Request body**
```json
{
  "email": "new.client723554@example.com",
  "password": "NewPassw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "role": "client",
      "email": "new.client723554@example.com",
      "first_name": "Sara",
      "last_name": "Idrissi",
      "phone": "+212 600 11 22 33",
      "company_name": "Sara Sweets",
      "profile": {
        "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
        "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "tax_id": null,
        "preferred_language": "fr",
        "preferred_currency": "mad",
        "status": "active"
      }
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Login with changed password

`POST /api/auth/login` — access: Public

**Request body**
```json
{
  "email": "new.client723554@example.com",
  "password": "AnotherPassw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "user": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "role": "client",
      "email": "new.client723554@example.com",
      "first_name": "Sara",
      "last_name": "Idrissi",
      "phone": "+212 611 22 33 44",
      "company_name": "Sara Sweets SARL",
      "profile": {
        "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
        "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "tax_id": "ICE001234567000089",
        "preferred_language": "en",
        "preferred_currency": "mad",
        "status": "active"
      }
    },
    "tokens": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5…",
      "token_type": "Bearer",
      "expires_in": 900
    }
  }
}
```

### Unknown route

`GET /api/does-not-exist` — access: Public — _error example_

**Response `404`**

```json
{
  "error": {
    "code": "ROUTE_NOT_FOUND",
    "message": "Route GET /api/does-not-exist not found"
  }
}
```


---

## Account

### Get current account (any role)

`GET /api/account/me` — access: `client`, `staff` or `admin`

**Response `200`** (client example)

```json
{
  "data": {
    "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "role": "client",
    "email": "new.client723554@example.com",
    "first_name": "Sara",
    "last_name": "Idrissi",
    "phone": "+212 600 11 22 33",
    "company_name": "Sara Sweets",
    "profile": {
      "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "tax_id": null,
      "preferred_language": "fr",
      "preferred_currency": "mad",
      "status": "active"
    }
  }
}
```

Staff/admin accounts return the same shape without `profile`, with `role` set to `staff` or `admin`.

### Update current account (any role)

`PATCH /api/account/me` — access: `client`, `staff` or `admin`

**Request body**

```json
{
  "first_name": "Sara",
  "last_name": "Idrissi",
  "phone": "+212 611 22 33 44",
  "company_name": "Sara Sweets SARL"
}
```

`phone` and `company_name` are stored for client accounts; staff/admin updates change `first_name` and `last_name` only. The response matches `GET /api/account/me`.

### Get profile

`GET /api/account/profile` — access: `client`

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "role": "client",
    "email": "new.client723554@example.com",
    "first_name": "Sara",
    "last_name": "Idrissi",
    "phone": "+212 600 11 22 33",
    "company_name": "Sara Sweets",
    "profile": {
      "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "tax_id": null,
      "preferred_language": "fr",
      "preferred_currency": "mad",
      "status": "active"
    }
  }
}
```

### Update profile

`PATCH /api/account/profile` — access: `client`

**Request body**
```json
{
  "phone": "+212 611 22 33 44",
  "company_name": "Sara Sweets SARL",
  "tax_id": "ICE001234567000089"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "role": "client",
    "email": "new.client723554@example.com",
    "first_name": "Sara",
    "last_name": "Idrissi",
    "phone": "+212 611 22 33 44",
    "company_name": "Sara Sweets SARL",
    "profile": {
      "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "tax_id": "ICE001234567000089",
      "preferred_language": "fr",
      "preferred_currency": "mad",
      "status": "active"
    }
  }
}
```

### Add address (first becomes default)

`POST /api/account/addresses` — access: `client`

**Request body**
```json
{
  "first_name": "Sara",
  "last_name": "Idrissi",
  "company": "Sara Sweets SARL",
  "phone": "+212 611 22 33 44",
  "address_1": "10 Rue Moulay Youssef",
  "city": "Rabat",
  "postal_code": "10000",
  "country_code": "ma",
  "address_name": "Shop"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "cuaddr_01M9AH3GRJ7MC0BYTGFZ1ZMKC8",
    "address_name": "Shop",
    "is_default_shipping": true,
    "is_default_billing": true,
    "company": "Sara Sweets SARL",
    "first_name": "Sara",
    "last_name": "Idrissi",
    "address_1": "10 Rue Moulay Youssef",
    "address_2": null,
    "city": "Rabat",
    "country_code": "ma",
    "province": null,
    "postal_code": "10000",
    "phone": "+212 611 22 33 44",
    "metadata": null,
    "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "created_at": "2026-12-08T09:52:37.139Z",
    "updated_at": "2026-12-08T09:52:37.139Z",
    "deleted_at": null
  }
}
```

### Add second address

`POST /api/account/addresses` — access: `client`

**Request body**
```json
{
  "first_name": "Sara",
  "last_name": "Idrissi",
  "address_1": "5 Avenue Hassan II",
  "city": "Casablanca",
  "postal_code": "20250",
  "country_code": "ma",
  "address_name": "Warehouse"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
    "address_name": "Warehouse",
    "is_default_shipping": false,
    "is_default_billing": false,
    "company": null,
    "first_name": "Sara",
    "last_name": "Idrissi",
    "address_1": "5 Avenue Hassan II",
    "address_2": null,
    "city": "Casablanca",
    "country_code": "ma",
    "province": null,
    "postal_code": "20250",
    "phone": null,
    "metadata": null,
    "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "created_at": "2026-12-08T09:52:37.148Z",
    "updated_at": "2026-12-08T09:52:37.148Z",
    "deleted_at": null
  }
}
```

### List addresses

`GET /api/account/addresses` — access: `client`

**Response `200`**

```json
{
  "data": [
    {
      "id": "cuaddr_01M9AH3GRJ7MC0BYTGFZ1ZMKC8",
      "address_name": "Shop",
      "is_default_shipping": true,
      "is_default_billing": true,
      "company": "Sara Sweets SARL",
      "first_name": "Sara",
      "last_name": "Idrissi",
      "address_1": "10 Rue Moulay Youssef",
      "address_2": null,
      "city": "Rabat",
      "country_code": "ma",
      "province": null,
      "postal_code": "10000",
      "phone": "+212 611 22 33 44",
      "metadata": null,
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "customer": {
        "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7"
      },
      "created_at": "2026-12-08T09:52:37.139Z",
      "updated_at": "2026-12-08T09:52:37.139Z",
      "deleted_at": null
    },
    {
      "id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
      "address_name": "Warehouse",
      "is_default_shipping": false,
      "is_default_billing": false,
      "company": null,
      "first_name": "Sara",
      "last_name": "Idrissi",
      "address_1": "5 Avenue Hassan II",
      "address_2": null,
      "city": "Casablanca",
      "country_code": "ma",
      "province": null,
      "postal_code": "20250",
      "phone": null,
      "metadata": null,
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "customer": {
        "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7"
      },
      "created_at": "2026-12-08T09:52:37.148Z",
      "updated_at": "2026-12-08T09:52:37.148Z",
      "deleted_at": null
    }
  ]
}
```

### Update address

`PATCH /api/account/addresses/:address_id` — access: `client`

**Request body**
```json
{
  "address_2": "Building B"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
    "address_name": "Warehouse",
    "is_default_shipping": false,
    "is_default_billing": false,
    "company": null,
    "first_name": "Sara",
    "last_name": "Idrissi",
    "address_1": "5 Avenue Hassan II",
    "address_2": "Building B",
    "city": "Casablanca",
    "country_code": "ma",
    "province": null,
    "postal_code": "20250",
    "phone": null,
    "metadata": null,
    "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7"
    },
    "created_at": "2026-12-08T09:52:37.148Z",
    "updated_at": "2026-12-08T09:52:37.165Z",
    "deleted_at": null
  }
}
```

### Set default address

`PUT /api/account/addresses/:address_id/default` — access: `client`

**Request body**
```json
{
  "type": "shipping"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
    "address_name": "Warehouse",
    "is_default_shipping": true,
    "is_default_billing": false,
    "company": null,
    "first_name": "Sara",
    "last_name": "Idrissi",
    "address_1": "5 Avenue Hassan II",
    "address_2": "Building B",
    "city": "Casablanca",
    "country_code": "ma",
    "province": null,
    "postal_code": "20250",
    "phone": null,
    "metadata": null,
    "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7"
    },
    "created_at": "2026-12-08T09:52:37.148Z",
    "updated_at": "2026-12-08T09:52:37.185Z",
    "deleted_at": null
  }
}
```

### Get preferences

`GET /api/account/preferences` — access: `client`

**Response `200`**

```json
{
  "data": {
    "preferred_language": "fr",
    "preferred_currency": "mad",
    "notifications": {
      "promotions": false,
      "product_news": false,
      "order_updates": true
    }
  }
}
```

### Update preferences / notifications

`PATCH /api/account/preferences` — access: `client`

**Request body**
```json
{
  "promotions": true,
  "preferred_language": "en"
}
```

**Response `200`**

```json
{
  "data": {
    "preferred_language": "en",
    "preferred_currency": "mad",
    "notifications": {
      "promotions": true,
      "product_news": false,
      "order_updates": true
    }
  }
}
```

### Change password

`PUT /api/account/password` — access: Any authenticated role

**Request body**
```json
{
  "current_password": "NewPassw0rd!Gastro",
  "new_password": "AnotherPassw0rd!Gastro"
}
```

**Response `200`**

```json
{
  "data": {
    "message": "Password changed. All other sessions have been signed out."
  }
}
```

### Delete address

`DELETE /api/account/addresses/:address_id` — access: `client`

**Response `204`**

_(empty body)_

### Profile as staff (forbidden)

`GET /api/account/profile` — access: `client` — _error example_

**Response `403`**

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action"
  }
}
```


---

## Products

### List categories

`GET /api/products/categories` — access: Public

**Response `200`**

```json
{
  "data": [
    {
      "id": "pcat_01M9AGNTYZBQY1432KSE3WH1WC",
      "name": "Waffle Moulds",
      "description": "",
      "handle": "waffle-moulds",
      "rank": 0,
      "parent_category_id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
      "parent_category": {
        "id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
        "name": "Moulds",
        "description": "",
        "handle": "moulds",
        "rank": 3,
        "parent_category_id": null
      }
    },
    {
      "id": "pcat_01M9AGNTY31V1R58E99519R732",
      "name": "Waffle & Mould Machines",
      "description": "",
      "handle": "waffle-mould-machines",
      "rank": 0,
      "parent_category_id": null,
      "parent_category": null
    },
    {
      "id": "pcat_01M9AGNTZAMHTEE83K1H70XA4Q",
      "name": "Pastry & Chocolate Moulds",
      "description": "",
      "handle": "pastry-chocolate-moulds",
      "rank": 1,
      "parent_category_id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
      "parent_category": {
        "id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
        "name": "Moulds",
        "description": "",
        "handle": "moulds",
        "rank": 3,
        "parent_category_id": null
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 1000,
    "total": 0,
    "total_pages": 1
  }
}
```

### List products (filter + sort)

`GET /api/products?category=waffle-mould-machines&sort=title&order=asc&limit=2` — access: Public (`staff`/`admin` also see drafts when authenticated)

**Response `200`**

```json
{
  "data": [
    {
      "id": "prod_01M9AGNV9QHA9RP5MNQDY4AR19",
      "title": "Double Mould Press DMP-200",
      "subtitle": "Twin-plate press for waffles & pastry shells",
      "handle": "double-mould-press-dmp-200",
      "description": "Compact twin-head press with independent timers, quick-release mould carriers and cool-touch handles.",
      "status": "published",
      "kind": "machine",
      "thumbnail": "https://picsum.photos/seed/double-press-dmp200/800/600",
      "images": [
        {
          "id": "img_01M9AGNV9QPGJBK7K4Q5EB3BGR",
          "url": "https://picsum.photos/seed/double-press-dmp200/800/600",
          "alt": "double press dmp200"
        }
      ],
      "categories": [
        {
          "id": "pcat_01M9AGNTY31V1R58E99519R732",
          "name": "Waffle & Mould Machines",
          "handle": "waffle-mould-machines"
        }
      ],
      "specs": {
        "weight_g": 38000,
        "length_mm": 640,
        "width_mm": 460,
        "height_mm": 380,
        "material": "Stainless steel + cast iron plates",
        "plates": 2,
        "power_w": 2400,
        "voltage_v": 230,
        "frequency_hz": 50,
        "capacity_per_hour": 120,
        "temperature_range_c": "50-280"
      },
      "price_from": 2290,
      "in_stock": true,
      "variants": [
        {
          "id": "variant_01M9AGNVBACGP848S2JPQVFQS9",
          "title": "Standard",
          "sku": "DMP-200",
          "barcode": null,
          "options": {
            "Configuration": "Standard"
          },
          "price": {
            "amount": 2290,
            "currency_code": "eur"
          },
          "inventory": {
            "managed": true,
            "available_quantity": 12,
            "in_stock": true,
            "allow_backorder": false
          },
          "metadata": null
        }
      ],
      "created_at": "2026-12-08T09:45:09.176Z",
      "updated_at": "2026-12-08T09:45:09.176Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 2,
    "total_pages": 1,
    "currency_code": "eur"
  }
}
```

### Search products

`GET /api/products?q=cake&in_stock=true&currency=usd` — access: Public (`staff`/`admin` also see drafts when authenticated)

**Response `200`**

```json
{
  "data": [
    {
      "id": "prod_01M9AGNVQ6MKFEAV72WEDWS17H",
      "title": "Automatic Cake Smoothing Machine ACS-90",
      "subtitle": "Programmable side & top smoothing arm",
      "handle": "automatic-cake-smoothing-machine-acs-90",
      "description": "Automatic icing smoother with adjustable blade arm and programmable cycles for round cakes from 15 to 40 cm.",
      "status": "published",
      "kind": "machine",
      "thumbnail": "https://picsum.photos/seed/cake-smoother-acs90/800/600",
      "images": [
        {
          "id": "img_01M9AGNVQ7581HC3Y9M8Q2RASM",
          "url": "https://picsum.photos/seed/cake-smoother-acs90/800/600",
          "alt": "cake smoother acs90"
        }
      ],
      "categories": [
        {
          "id": "pcat_01M9AGNTYBHHM2F44PQNZB8B0Z",
          "name": "Cake Decorating & Smoothing",
          "handle": "cake-decorating-smoothing"
        }
      ],
      "specs": {
        "weight_g": 54000,
        "length_mm": 800,
        "width_mm": 700,
        "height_mm": 900,
        "material": "Stainless steel",
        "power_w": 750,
        "voltage_v": 230,
        "programmes": 12,
        "frequency_hz": 50,
        "cake_diameter_mm": "150-400"
      },
      "price_from": 7441.2,
      "in_stock": true,
      "variants": [
        {
          "id": "variant_01M9AGNVRKAE4ZR7T3V9EX0FJ7",
          "title": "Standard",
          "sku": "ACS-90",
          "barcode": null,
          "options": {
            "Configuration": "Standard"
          },
          "price": {
            "amount": 7441.2,
            "currency_code": "usd"
          },
          "inventory": {
            "managed": true,
            "available_quantity": 3,
            "in_stock": true,
            "allow_backorder": false
          },
          "metadata": null
        }
      ],
      "created_at": "2026-12-08T09:45:09.608Z",
      "updated_at": "2026-12-08T09:45:09.608Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "total_pages": 1,
    "currency_code": "usd"
  }
}
```

### Get product (by id)

`GET /api/products/:product_id` — access: Public — accepts a product id **or handle** (drafts: staff/admin only)

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
    "title": "Rotary Waffle Press WP-400",
    "subtitle": "Commercial 4-plate rotary waffle machine",
    "handle": "rotary-waffle-press-wp-400",
    "description": "Stainless-steel rotary waffle press with four interchangeable mould plates, digital thermostat and non-stick plate system. Built for continuous service in bakeries and cafés.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
    "images": [
      {
        "id": "img_01M9AGNV0BKMR86YXBKNJTD0MW",
        "url": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "alt": "waffle press wp400"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AGNTY31V1R58E99519R732",
        "name": "Waffle & Mould Machines",
        "handle": "waffle-mould-machines"
      }
    ],
    "specs": {
      "weight_g": 62000,
      "length_mm": 780,
      "width_mm": 520,
      "height_mm": 640,
      "material": "Stainless steel AISI 304",
      "plates": 4,
      "power_w": 3200,
      "voltage_v": 230,
      "frequency_hz": 50,
      "capacity_per_hour": 240,
      "temperature_range_c": "50-300"
    },
    "price_from": 3490,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "title": "230V Single-phase",
        "sku": "WP-400-230",
        "barcode": null,
        "options": {
          "Configuration": "230V Single-phase"
        },
        "price": {
          "amount": 3490,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 8,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:45:08.877Z",
    "updated_at": "2026-12-08T09:45:08.877Z",
    "compatible_moulds": [
      {
        "id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "title": "Heart Waffle Mould (6 cavities)",
        "handle": "heart-waffle-mould-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600"
      }
    ]
  }
}
```

### Get product (by handle)

`GET /api/products/:product_id?currency=mad` — access: Public — accepts a product id **or handle** (drafts: staff/admin only)

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AGNVXQDZZAQGDZE5VHSKXB",
    "title": "Coating Pan CP-50",
    "subtitle": "Tilting pan for chocolate, nuts & dragées",
    "handle": "coating-pan-cp-50",
    "description": "Tilting stainless-steel coating pan with hot-air blower, variable speed drive and removable pan for easy cleaning.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/coating-pan-cp50/800/600",
    "images": [
      {
        "id": "img_01M9AGNVXQY8RKK2JWA731J6H8",
        "url": "https://picsum.photos/seed/coating-pan-cp50/800/600",
        "alt": "coating pan cp50"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AGNTYG5BT44J8FQA4YE81T",
        "name": "Coating & Tempering",
        "handle": "coating-tempering"
      }
    ],
    "specs": {
      "weight_g": 72000,
      "length_mm": 900,
      "width_mm": 750,
      "height_mm": 1150,
      "material": "Stainless steel AISI 316",
      "power_w": 1100,
      "speed_rpm": "10-45",
      "voltage_v": 400,
      "capacity_kg": 8,
      "frequency_hz": 50,
      "pan_diameter_mm": 500
    },
    "price_from": 49572,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AGNVZ1S0H39VMCZK44ARRJ",
        "title": "With Hot-Air Unit",
        "sku": "CP-50-HA",
        "barcode": null,
        "options": {
          "Configuration": "With Hot-Air Unit"
        },
        "price": {
          "amount": 58212,
          "currency_code": "mad"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 1,
          "in_stock": true,
          "allow_backorder": true
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:45:09.816Z",
    "updated_at": "2026-12-08T09:45:09.816Z",
    "compatible_moulds": []
  }
}
```

### Create category

`POST /api/products/categories` — access: `staff` or `admin`

**Request body**
```json
{
  "name": "Spare Parts 723554",
  "handle": "spare-parts-723554",
  "description": "Replacement parts"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
    "name": "Spare Parts 723554",
    "description": "Replacement parts",
    "handle": "spare-parts-723554",
    "mpath": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
    "is_active": true,
    "is_internal": false,
    "rank": 6,
    "external_id": null,
    "metadata": null,
    "created_at": "2026-12-08T09:52:35.652Z",
    "updated_at": "2026-12-08T09:52:35.652Z",
    "deleted_at": null,
    "category_children": [],
    "products": []
  }
}
```

### Update category

`PATCH /api/products/categories/:category_id` — access: `staff` or `admin`

**Request body**
```json
{
  "description": "Plates, heating elements and belts"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
    "name": "Spare Parts 723554",
    "description": "Plates, heating elements and belts",
    "handle": "spare-parts-723554",
    "mpath": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
    "is_active": true,
    "is_internal": false,
    "rank": 6,
    "external_id": null,
    "metadata": null,
    "parent_category_id": null,
    "parent_category": null,
    "created_at": "2026-12-08T09:52:35.652Z",
    "updated_at": "2026-12-08T09:52:35.675Z",
    "deleted_at": null
  }
}
```

### Create product (machine)

`POST /api/products` — access: `staff` or `admin`

**Request body**
```json
{
  "title": "Spiral Mixer SM-30 723554",
  "handle": "spiral-mixer-sm-30-723554",
  "status": "published",
  "category_ids": [
    "pcat_01M9AH3FA43KZSBR9N8H2CXDFS"
  ],
  "description": "30 L spiral dough mixer.",
  "weight": 95000,
  "length": 700,
  "width": 420,
  "height": 800,
  "material": "Stainless steel",
  "specs": {
    "power_w": 1500,
    "voltage_v": 400,
    "capacity_kg": 12
  },
  "images": [
    {
      "url": "https://picsum.photos/seed/mixer/800/600",
      "alt": "Spiral mixer"
    }
  ],
  "variants": [
    {
      "title": "Standard",
      "sku": "SM-30-723554",
      "prices": [
        {
          "currency_code": "eur",
          "amount": 2490
        },
        {
          "currency_code": "usd",
          "amount": 2690
        },
        {
          "currency_code": "mad",
          "amount": 26900
        }
      ],
      "initial_stock": 6
    }
  ]
}
```

**Response `201`**

```json
{
  "data": {
    "id": "prod_01M9AH3FBMJQ2BG7DNRYECPTYF",
    "title": "Spiral Mixer SM-30 723554",
    "subtitle": null,
    "handle": "spiral-mixer-sm-30-723554",
    "description": "30 L spiral dough mixer.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/mixer/800/600",
    "images": [
      {
        "id": "img_01M9AH3FBR40BKH8B62038N0SM",
        "url": "https://picsum.photos/seed/mixer/800/600",
        "alt": "Spiral mixer"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
        "name": "Spare Parts 723554",
        "handle": "spare-parts-723554"
      }
    ],
    "specs": {
      "weight_g": 95000,
      "length_mm": 700,
      "width_mm": 420,
      "height_mm": 800,
      "material": "Stainless steel",
      "power_w": 1500,
      "voltage_v": 400,
      "capacity_kg": 12
    },
    "price_from": 2490,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
        "title": "Standard",
        "sku": "SM-30-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 2490,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 6,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:35.707Z",
    "updated_at": "2026-12-08T09:52:35.707Z",
    "compatible_moulds": []
  }
}
```

### Update product

`PATCH /api/products/:product_id` — access: `staff` or `admin`

**Request body**
```json
{
  "subtitle": "Heavy-duty dough mixer",
  "specs": {
    "speed_rpm": "110/220"
  }
}
```

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AH3FBMJQ2BG7DNRYECPTYF",
    "title": "Spiral Mixer SM-30 723554",
    "subtitle": "Heavy-duty dough mixer",
    "handle": "spiral-mixer-sm-30-723554",
    "description": "30 L spiral dough mixer.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/mixer/800/600",
    "images": [
      {
        "id": "img_01M9AH3FBR40BKH8B62038N0SM",
        "url": "https://picsum.photos/seed/mixer/800/600",
        "alt": "Spiral mixer"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
        "name": "Spare Parts 723554",
        "handle": "spare-parts-723554"
      }
    ],
    "specs": {
      "weight_g": 95000,
      "length_mm": 700,
      "width_mm": 420,
      "height_mm": 800,
      "material": "Stainless steel",
      "power_w": 1500,
      "speed_rpm": "110/220",
      "voltage_v": 400,
      "capacity_kg": 12
    },
    "price_from": 2490,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
        "title": "Standard",
        "sku": "SM-30-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 2490,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 6,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:35.707Z",
    "updated_at": "2026-12-08T09:52:35.966Z",
    "compatible_moulds": []
  }
}
```

### Add variant

`POST /api/products/:product_id/variants` — access: `staff` or `admin`

**Request body**
```json
{
  "title": "Single-phase",
  "sku": "SM-30-1P-723554",
  "prices": [
    {
      "currency_code": "eur",
      "amount": 2590
    }
  ],
  "initial_stock": 2
}
```

**Response `201`**

```json
{
  "data": {
    "id": "prod_01M9AH3FBMJQ2BG7DNRYECPTYF",
    "title": "Spiral Mixer SM-30 723554",
    "subtitle": "Heavy-duty dough mixer",
    "handle": "spiral-mixer-sm-30-723554",
    "description": "30 L spiral dough mixer.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/mixer/800/600",
    "images": [
      {
        "id": "img_01M9AH3FBR40BKH8B62038N0SM",
        "url": "https://picsum.photos/seed/mixer/800/600",
        "alt": "Spiral mixer"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
        "name": "Spare Parts 723554",
        "handle": "spare-parts-723554"
      }
    ],
    "specs": {
      "weight_g": 95000,
      "length_mm": 700,
      "width_mm": 420,
      "height_mm": 800,
      "material": "Stainless steel",
      "power_w": 1500,
      "speed_rpm": "110/220",
      "voltage_v": 400,
      "capacity_kg": 12
    },
    "price_from": 2490,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
        "title": "Standard",
        "sku": "SM-30-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 2490,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 6,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:35.707Z",
    "updated_at": "2026-12-08T09:52:35.966Z",
    "compatible_moulds": []
  }
}
```

### Update variant

`PATCH /api/products/:product_id/variants/:variant_id` — access: `staff` or `admin`

**Request body**
```json
{
  "prices": [
    {
      "currency_code": "eur",
      "amount": 2450
    },
    {
      "currency_code": "usd",
      "amount": 2650
    },
    {
      "currency_code": "mad",
      "amount": 26500
    }
  ]
}
```

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AH3FBMJQ2BG7DNRYECPTYF",
    "title": "Spiral Mixer SM-30 723554",
    "subtitle": "Heavy-duty dough mixer",
    "handle": "spiral-mixer-sm-30-723554",
    "description": "30 L spiral dough mixer.",
    "status": "published",
    "kind": "machine",
    "thumbnail": "https://picsum.photos/seed/mixer/800/600",
    "images": [
      {
        "id": "img_01M9AH3FBR40BKH8B62038N0SM",
        "url": "https://picsum.photos/seed/mixer/800/600",
        "alt": "Spiral mixer"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AH3FA43KZSBR9N8H2CXDFS",
        "name": "Spare Parts 723554",
        "handle": "spare-parts-723554"
      }
    ],
    "specs": {
      "weight_g": 95000,
      "length_mm": 700,
      "width_mm": 420,
      "height_mm": 800,
      "material": "Stainless steel",
      "power_w": 1500,
      "speed_rpm": "110/220",
      "voltage_v": 400,
      "capacity_kg": 12
    },
    "price_from": 2450,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
        "title": "Standard",
        "sku": "SM-30-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 2450,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 6,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:35.707Z",
    "updated_at": "2026-12-08T09:52:35.966Z",
    "compatible_moulds": []
  }
}
```

### Add image (media metadata)

`POST /api/products/:product_id/images` — access: `staff` or `admin`

**Request body**
```json
{
  "url": "https://picsum.photos/seed/mixer2/800/600",
  "alt": "Side view",
  "make_thumbnail": false
}
```

**Response `201`**

```json
{
  "data": [
    {
      "id": "img_01M9AH3FZTDEGGFBDSR55RZ958",
      "url": "https://picsum.photos/seed/mixer/800/600",
      "alt": "Spiral mixer",
      "caption": null,
      "primary": true,
      "file_id": null
    },
    {
      "id": "img_01M9AH3FZTMGW76YBHJXHGB1WD",
      "url": "https://picsum.photos/seed/mixer2/800/600",
      "alt": "Side view",
      "caption": null,
      "primary": false,
      "file_id": null
    }
  ]
}
```

### Upload image

`POST /api/products/:product_id/images/upload` — access: `staff` or `admin` — `multipart/form-data`

Stores the file with Medusa's local file provider and links it to the product. Accepted file types are JPEG, PNG, WebP and GIF; maximum size defaults to 10 MB (`UPLOAD_MAX_FILE_SIZE_MB`). `make_thumbnail` accepts `true`, `"true"`, `1` or `"1"`.

**Form fields**
- `file`: the image file (required, field name must be `file`)
- `alt`: alt text (required, max 200 characters)
- `make_thumbnail`: optional boolean, defaults to `false`

**Response `201`**

```json
{
  "data": [
    {
      "id": "img_01M9AH3FZTDEGGFBDSR55RZ958",
      "url": "http://localhost:9000/static/mixer-front_abc123.jpg",
      "alt": "Spiral mixer",
      "caption": null,
      "primary": true,
      "file_id": "file_01M9AH3FZTDEGGFBDSR55RZ959"
    }
  ]
}
```

### Update image metadata

`PATCH /api/products/:product_id/images/:image_id` — access: `staff` or `admin`

At least one field is required. `make_thumbnail: true` sets the product thumbnail to this image's URL.

**Request body**
```json
{
  "alt": "Front view of spiral mixer",
  "caption": "Stainless steel bowl",
  "make_thumbnail": true
}
```

**Response `200`** — same image array as [Add image](#add-image-media-metadata).

### Set primary image

`PATCH /api/products/:product_id/images/:image_id/primary` — access: `staff` or `admin`

**Response `200`** — same image array as [Add image](#add-image-media-metadata), with `primary: true` on the requested image.

### Get inventory

`GET /api/products/:product_id/inventory` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": [
    {
      "variant_id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
      "sku": "SM-30-723554",
      "title": "Standard",
      "manage_inventory": true,
      "inventory_item_id": "iitem_01M9AH3FEXS9K1A8YPP8YM1YXT",
      "levels": [
        {
          "location_id": "sloc_01M9AGNTNR0HX661XFHGGMVS5E",
          "stocked_quantity": 6,
          "reserved_quantity": 0,
          "available_quantity": 6
        }
      ]
    },
    {
      "variant_id": "variant_01M9AH3FRRNMXKX7PNX0MAXMWK",
      "sku": "SM-30-1P-723554",
      "title": "Single-phase",
      "manage_inventory": true,
      "inventory_item_id": "iitem_01M9AH3FS34ZPXZRJDBYVPDMGV",
      "levels": [
        {
          "location_id": "sloc_01M9AGNTNR0HX661XFHGGMVS5E",
          "stocked_quantity": 2,
          "reserved_quantity": 0,
          "available_quantity": 2
        }
      ]
    }
  ]
}
```

### Adjust inventory (delta)

`POST /api/products/variants/:variant_id/inventory-adjustments` — access: `staff` or `admin`

**Request body**
```json
{
  "adjustment": 4,
  "reason": "Delivery from supplier"
}
```

**Response `200`**

```json
{
  "data": {
    "variant_id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
    "location_id": "sloc_01M9AGNTNR0HX661XFHGGMVS5E",
    "stocked_quantity": 10,
    "reserved_quantity": 0,
    "available_quantity": 10
  }
}
```

### Adjust inventory (absolute)

`POST /api/products/variants/:variant_id/inventory-adjustments` — access: `staff` or `admin`

**Request body**
```json
{
  "set_to": 10,
  "reason": "Stock count"
}
```

**Response `200`**

```json
{
  "data": {
    "variant_id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
    "location_id": "sloc_01M9AGNTNR0HX661XFHGGMVS5E",
    "stocked_quantity": 10,
    "reserved_quantity": 0,
    "available_quantity": 10
  }
}
```

### Adjust inventory by SKU

`POST /api/products/inventory/adjust` — access: `staff` or `admin`

Staff UI wrapper around the variant adjustment workflow. `mode: "delta"` sends `adjustment`, while `mode: "set"` sends `set_to`. The response comes from the inventory workflow, so the UI should use its quantities rather than recalculating locally.

**Request body**
```json
{
  "sku": "SM-30-723554",
  "mode": "delta",
  "value": 4,
  "reason": "Delivery from supplier"
}
```

**Response `200`**

```json
{
  "data": {
    "variant_id": "variant_01M9AH3FEF0YCGSVZW8EE1AGYQ",
    "sku": "SM-30-723554",
    "product_id": "prod_01M9AH3FEF0YCGSVZW8EE1AGYQ",
    "location_id": "sloc_01M9AGNTNR0HX661XFHGGMVS5E",
    "stocked_quantity": 10,
    "reserved_quantity": 0,
    "available_quantity": 10
  }
}
```

### Set product compatibility

`PUT /api/products/:product_id/compatibility` — access: `staff` or `admin`

Works from either side of the relation: when the product is a mould, `product_ids` are machine ids; otherwise they are mould ids. The response is the updated product detail.

**Request body**
```json
{
  "product_ids": [
    "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
    "prod_01M9AGNV9QHA9RP5MNQDY4AR19"
  ]
}
```

**Response `200`** — same shape as [Get product (by id)](#get-product-by-id).

### Remove image

`DELETE /api/products/:product_id/images/:image_id` — access: `staff` or `admin`

**Response `204`**

_(empty body)_

### Delete variant

`DELETE /api/products/:product_id/variants/:variant_id` — access: `admin` only

**Response `204`**

_(empty body)_

### Delete product

`DELETE /api/products/:product_id` — access: `admin` only

**Response `204`**

_(empty body)_

### Delete category

`DELETE /api/products/categories/:category_id` — access: `admin` only — _error example_

> Category still contains a product, so deletion is refused.

**Response `409`**

```json
{
  "error": {
    "code": "CONFLICT",
    "message": "Category still contains products; re-assign them first"
  }
}
```


---

## Moulds

### List moulds compatible with a machine

`GET /api/moulds?compatible_with=prod_01M9AGNV09ZGE926Y8EF6XQ4Z3&limit=2` — access: Public (`staff`/`admin` also see drafts)

**Response `200`**

```json
{
  "data": [
    {
      "id": "prod_01M9AGNWZCRSBWPG2VPJEM8K6S",
      "title": "Stick Waffle Mould (8 cavities)",
      "subtitle": null,
      "handle": "stick-waffle-mould-8",
      "description": "Stick Waffle Mould (8 cavities). Interchangeable mould plate with non-stick finish.",
      "status": "published",
      "kind": "mould",
      "thumbnail": "https://picsum.photos/seed/stick-waffle-mould-8/800/600",
      "images": [
        {
          "id": "img_01M9AGNWZDM4PX070555KZJWNQ",
          "url": "https://picsum.photos/seed/stick-waffle-mould-8/800/600",
          "alt": "stick waffle mould 8"
        }
      ],
      "categories": [
        {
          "id": "pcat_01M9AGNTYZBQY1432KSE3WH1WC",
          "name": "Waffle Moulds",
          "handle": "waffle-moulds"
        }
      ],
      "specs": {
        "weight_g": 3100,
        "length_mm": 240,
        "width_mm": 240,
        "height_mm": 30,
        "material": "Cast aluminium, PTFE coated",
        "cavity_count": 8,
        "cavity_shape": "stick",
        "plate_size_mm": "240x240"
      },
      "price_from": 179,
      "in_stock": true,
      "variants": [
        {
          "id": "variant_01M9AGNX12QXKQKDQW21Z9NVQF",
          "title": "Standard",
          "sku": "MLD-STICK-8",
          "barcode": null,
          "options": {
            "Configuration": "Standard"
          },
          "price": {
            "amount": 179,
            "currency_code": "eur"
          },
          "inventory": {
            "managed": true,
            "available_quantity": 19,
            "in_stock": true,
            "allow_backorder": false
          },
          "metadata": null
        }
      ],
      "created_at": "2026-12-08T09:45:10.894Z",
      "updated_at": "2026-12-08T09:45:10.894Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 3,
    "total_pages": 2,
    "currency_code": "eur"
  }
}
```

### List moulds (search)

`GET /api/moulds?q=waffle&sort=title&order=asc&limit=2` — access: Public (`staff`/`admin` also see drafts)

**Response `200`**

```json
{
  "data": [
    {
      "id": "prod_01M9AGNWRKPAVBTWR5SGBPPYKW",
      "title": "Belgian Waffle Mould (2 cavities)",
      "subtitle": null,
      "handle": "belgian-waffle-mould-2",
      "description": "Belgian Waffle Mould (2 cavities). Interchangeable mould plate with non-stick finish.",
      "status": "published",
      "kind": "mould",
      "thumbnail": "https://picsum.photos/seed/belgian-waffle-mould-2/800/600",
      "images": [
        {
          "id": "img_01M9AGNWRKWGE977XJ3BCCF5D9",
          "url": "https://picsum.photos/seed/belgian-waffle-mould-2/800/600",
          "alt": "belgian waffle mould 2"
        }
      ],
      "categories": [
        {
          "id": "pcat_01M9AGNTYZBQY1432KSE3WH1WC",
          "name": "Waffle Moulds",
          "handle": "waffle-moulds"
        }
      ],
      "specs": {
        "weight_g": 4800,
        "length_mm": 240,
        "width_mm": 240,
        "height_mm": 35,
        "material": "Cast iron",
        "cavity_count": 2,
        "cavity_shape": "rectangular",
        "plate_size_mm": "240x240"
      },
      "price_from": 149,
      "in_stock": true,
      "variants": [
        {
          "id": "variant_01M9AGNWSTC8G2E67GWQ0JF6P0",
          "title": "Standard",
          "sku": "MLD-BEL-2",
          "barcode": null,
          "options": {
            "Configuration": "Standard"
          },
          "price": {
            "amount": 149,
            "currency_code": "eur"
          },
          "inventory": {
            "managed": true,
            "available_quantity": 2,
            "in_stock": true,
            "allow_backorder": false
          },
          "metadata": null
        }
      ],
      "created_at": "2026-12-08T09:45:10.676Z",
      "updated_at": "2026-12-08T09:45:10.676Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 4,
    "total_pages": 2,
    "currency_code": "eur"
  }
}
```

### Get mould (with compatible machines)

`GET /api/moulds/:product_id` — access: Public — accepts id or handle

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AGNWZCRSBWPG2VPJEM8K6S",
    "title": "Stick Waffle Mould (8 cavities)",
    "subtitle": null,
    "handle": "stick-waffle-mould-8",
    "description": "Stick Waffle Mould (8 cavities). Interchangeable mould plate with non-stick finish.",
    "status": "published",
    "kind": "mould",
    "thumbnail": "https://picsum.photos/seed/stick-waffle-mould-8/800/600",
    "images": [
      {
        "id": "img_01M9AGNWZDM4PX070555KZJWNQ",
        "url": "https://picsum.photos/seed/stick-waffle-mould-8/800/600",
        "alt": "stick waffle mould 8"
      }
    ],
    "categories": [
      {
        "id": "pcat_01M9AGNTYZBQY1432KSE3WH1WC",
        "name": "Waffle Moulds",
        "handle": "waffle-moulds"
      }
    ],
    "specs": {
      "weight_g": 3100,
      "length_mm": 240,
      "width_mm": 240,
      "height_mm": 30,
      "material": "Cast aluminium, PTFE coated",
      "cavity_count": 8,
      "cavity_shape": "stick",
      "plate_size_mm": "240x240"
    },
    "price_from": 179,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AGNX12QXKQKDQW21Z9NVQF",
        "title": "Standard",
        "sku": "MLD-STICK-8",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 179,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 19,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:45:10.894Z",
    "updated_at": "2026-12-08T09:45:10.894Z",
    "compatible_machines": [
      {
        "id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "title": "Rotary Waffle Press WP-400",
        "handle": "rotary-waffle-press-wp-400",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600"
      }
    ]
  }
}
```

### Create mould (with compatibility)

`POST /api/moulds` — access: `staff` or `admin`

**Request body**
```json
{
  "title": "Mini Waffle Mould 723554",
  "handle": "mini-waffle-mould-723554",
  "status": "published",
  "category_ids": [],
  "specs": {
    "cavity_count": 16,
    "material": "Cast aluminium"
  },
  "compatible_machine_ids": [
    "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3"
  ],
  "variants": [
    {
      "title": "Standard",
      "sku": "MLD-MINI-723554",
      "prices": [
        {
          "currency_code": "eur",
          "amount": 119
        },
        {
          "currency_code": "usd",
          "amount": 129
        },
        {
          "currency_code": "mad",
          "amount": 1290
        }
      ],
      "initial_stock": 15
    }
  ]
}
```

**Response `201`**

```json
{
  "data": {
    "id": "prod_01M9AH3G61D28FKKWSZ5CAZJVF",
    "title": "Mini Waffle Mould 723554",
    "subtitle": null,
    "handle": "mini-waffle-mould-723554",
    "description": null,
    "status": "published",
    "kind": "mould",
    "thumbnail": null,
    "images": [],
    "categories": [
      {
        "id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
        "name": "Moulds",
        "handle": "moulds"
      }
    ],
    "specs": {
      "weight_g": null,
      "length_mm": null,
      "width_mm": null,
      "height_mm": null,
      "material": "Cast aluminium",
      "cavity_count": 16
    },
    "price_from": 119,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3G7GZ5BTKN5D76ZMB1SP",
        "title": "Standard",
        "sku": "MLD-MINI-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 119,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 15,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:36.546Z",
    "updated_at": "2026-12-08T09:52:36.546Z",
    "compatible_machines": [
      {
        "id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "title": "Rotary Waffle Press WP-400",
        "handle": "rotary-waffle-press-wp-400",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600"
      }
    ]
  }
}
```

### Set mould compatibility

`PUT /api/moulds/:product_id/compatibility` — access: `staff` or `admin`

**Request body**
```json
{
  "machine_ids": [
    "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
    "prod_01M9AGNV9QHA9RP5MNQDY4AR19"
  ]
}
```

**Response `200`**

```json
{
  "data": {
    "id": "prod_01M9AH3G61D28FKKWSZ5CAZJVF",
    "title": "Mini Waffle Mould 723554",
    "subtitle": null,
    "handle": "mini-waffle-mould-723554",
    "description": null,
    "status": "published",
    "kind": "mould",
    "thumbnail": null,
    "images": [],
    "categories": [
      {
        "id": "pcat_01M9AGNTYQTVS83RYB6YHWQ6W5",
        "name": "Moulds",
        "handle": "moulds"
      }
    ],
    "specs": {
      "weight_g": null,
      "length_mm": null,
      "width_mm": null,
      "height_mm": null,
      "material": "Cast aluminium",
      "cavity_count": 16
    },
    "price_from": 119,
    "in_stock": true,
    "variants": [
      {
        "id": "variant_01M9AH3G7GZ5BTKN5D76ZMB1SP",
        "title": "Standard",
        "sku": "MLD-MINI-723554",
        "barcode": null,
        "options": {
          "Configuration": "Standard"
        },
        "price": {
          "amount": 119,
          "currency_code": "eur"
        },
        "inventory": {
          "managed": true,
          "available_quantity": 15,
          "in_stock": true,
          "allow_backorder": false
        },
        "metadata": null
      }
    ],
    "created_at": "2026-12-08T09:52:36.546Z",
    "updated_at": "2026-12-08T09:52:36.546Z",
    "compatible_machines": [
      {
        "id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "title": "Rotary Waffle Press WP-400",
        "handle": "rotary-waffle-press-wp-400",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600"
      }
    ]
  }
}
```


---

## Clients

### List clients (search/filter/sort)

`GET /api/clients?q=laurent&status=active&sort=total_spend&order=desc&limit=2` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": [
    {
      "id": "cus_01M9AGNXRRAT1WRK1WEJGRPCMA",
      "email": "camille@boulangerie-laurent.test",
      "first_name": "Camille",
      "last_name": "Laurent",
      "phone": "+33 1 42 00 11 22",
      "company_name": "Boulangerie Laurent",
      "created_at": "2026-12-08T09:45:11.704Z",
      "status": "active",
      "tags": [
        "vip"
      ],
      "order_count": 4,
      "total_spend": 13787,
      "last_order_at": "2026-12-07T04:03:43.588Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 1,
    "total_pages": 1,
    "spend_currency": "eur"
  }
}
```

### List clients (has orders, by tag)

`GET /api/clients?has_orders=true&tag=morocco` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": [
    {
      "id": "cus_01M9AGNXXKG0736XR185BR6YH6",
      "email": "youssef@patisserie-atlas.test",
      "first_name": "Youssef",
      "last_name": "Benali",
      "phone": "+212 522 00 11 22",
      "company_name": "Patisserie Atlas",
      "created_at": "2026-12-08T09:45:11.859Z",
      "status": "active",
      "tags": [
        "morocco"
      ],
      "order_count": 3,
      "total_spend": 0,
      "last_order_at": "2026-12-06T04:13:10.319Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "total_pages": 1,
    "spend_currency": "eur"
  }
}
```

### Create client (record only, no login)

`POST /api/clients` — access: `staff` or `admin`

**Request body**
```json
{
  "email": "walkin723554@example.com",
  "first_name": "Karim",
  "last_name": "Alaoui",
  "company_name": "Alaoui Traiteur",
  "phone": "+212 655 00 11 22",
  "tags": [
    "walk-in"
  ],
  "notes": "Met at trade fair"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
    "email": "walkin723554@example.com",
    "first_name": "Karim",
    "last_name": "Alaoui",
    "phone": "+212 655 00 11 22",
    "company_name": "Alaoui Traiteur",
    "has_login": false,
    "created_at": "2026-12-08T09:52:38.693Z",
    "addresses": [],
    "profile": {
      "id": "cprof_01M9AH3J98QX7YVCY2CD2RSQSV",
      "customer_id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
      "auth_identity_id": null,
      "tax_id": null,
      "preferred_language": "en",
      "preferred_currency": "eur",
      "status": "active",
      "tags": [
        "walk-in"
      ],
      "notes": "Met at trade fair",
      "notification_preferences": {
        "promotions": false,
        "product_news": false,
        "order_updates": true
      },
      "created_at": "2026-12-08T09:52:38.696Z",
      "updated_at": "2026-12-08T09:52:38.696Z",
      "deleted_at": null
    },
    "stats": {
      "order_count": 0,
      "total_spend_by_currency": {},
      "average_order_value_by_currency": {}
    },
    "recent_orders": []
  }
}
```

### Get client detail (history, spend)

`GET /api/clients/:client_id` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
    "email": "new.client723554@example.com",
    "first_name": "Sara",
    "last_name": "Idrissi",
    "phone": "+212 611 22 33 44",
    "company_name": "Sara Sweets SARL",
    "has_login": true,
    "created_at": "2026-12-08T09:52:34.378Z",
    "addresses": [
      {
        "id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
        "address_name": "Warehouse",
        "is_default_shipping": true,
        "is_default_billing": false,
        "company": null,
        "first_name": "Sara",
        "last_name": "Idrissi",
        "address_1": "5 Avenue Hassan II",
        "address_2": "Building B",
        "city": "Casablanca",
        "country_code": "ma",
        "province": null,
        "postal_code": "20250",
        "phone": null,
        "metadata": null,
        "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "created_at": "2026-12-08T09:52:37.148Z",
        "updated_at": "2026-12-08T09:52:37.185Z",
        "deleted_at": null
      }
    ],
    "profile": {
      "id": "cprof_01M9AH3E2G5H8B84646TC9GAKT",
      "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "auth_identity_id": "authid_01M9AH3E1NE0TA3R1373QZFMP9",
      "tax_id": "ICE001234567000089",
      "preferred_language": "en",
      "preferred_currency": "mad",
      "status": "active",
      "tags": [],
      "notes": null,
      "notification_preferences": {
        "promotions": true,
        "product_news": false,
        "order_updates": true
      },
      "created_at": "2026-12-08T09:52:34.384Z",
      "updated_at": "2026-12-08T09:52:37.205Z",
      "deleted_at": null
    },
    "stats": {
      "order_count": 2,
      "total_spend_by_currency": {
        "mad": 41774.3984375
      },
      "average_order_value_by_currency": {
        "mad": 41774.3984375
      }
    },
    "recent_orders": [
      {
        "id": "order_01M9AH3HW6GS2FCBT40G8HJBG3",
        "display_id": 19,
        "status": "cancelled",
        "total": 2570.4,
        "currency_code": "mad",
        "placed_at": "2026-12-08T09:52:38.412Z"
      },
      {
        "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
        "display_id": 18,
        "status": "delivered",
        "total": 41774.4,
        "currency_code": "mad",
        "placed_at": "2026-12-08T09:52:37.956Z"
      }
    ]
  }
}
```

### Update client

`PATCH /api/clients/:client_id` — access: `staff` or `admin`

**Request body**
```json
{
  "tags": [
    "walk-in",
    "vip"
  ],
  "notes": "Interested in waffle line"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
    "email": "walkin723554@example.com",
    "first_name": "Karim",
    "last_name": "Alaoui",
    "phone": "+212 655 00 11 22",
    "company_name": "Alaoui Traiteur",
    "has_login": false,
    "created_at": "2026-12-08T09:52:38.693Z",
    "addresses": [],
    "profile": {
      "id": "cprof_01M9AH3J98QX7YVCY2CD2RSQSV",
      "customer_id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
      "auth_identity_id": null,
      "tax_id": null,
      "preferred_language": "en",
      "preferred_currency": "eur",
      "status": "active",
      "tags": [
        "walk-in"
      ],
      "notes": "Interested in waffle line",
      "notification_preferences": {
        "promotions": false,
        "product_news": false,
        "order_updates": true
      },
      "created_at": "2026-12-08T09:52:38.696Z",
      "updated_at": "2026-12-08T09:52:38.723Z",
      "deleted_at": null
    },
    "stats": {
      "order_count": 0,
      "total_spend_by_currency": {},
      "average_order_value_by_currency": {}
    },
    "recent_orders": []
  }
}
```

### Client's orders

`GET /api/clients/:client_id/orders` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": [
    {
      "id": "order_01M9AH3HW6GS2FCBT40G8HJBG3",
      "display_id": 19,
      "status": "cancelled",
      "customer": {
        "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "email": "new.client723554@example.com"
      },
      "currency_code": "mad",
      "total": 2570.4,
      "item_count": 1,
      "tracking_number": null,
      "placed_at": "2026-12-08T09:52:38.412Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "total_pages": 1
  }
}
```

### Deactivate (archive) client

`POST /api/clients/:client_id/deactivate` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
    "email": "walkin723554@example.com",
    "first_name": "Karim",
    "last_name": "Alaoui",
    "phone": "+212 655 00 11 22",
    "company_name": "Alaoui Traiteur",
    "has_login": false,
    "created_at": "2026-12-08T09:52:38.693Z",
    "addresses": [],
    "profile": {
      "id": "cprof_01M9AH3J98QX7YVCY2CD2RSQSV",
      "customer_id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
      "auth_identity_id": null,
      "tax_id": null,
      "preferred_language": "en",
      "preferred_currency": "eur",
      "status": "archived",
      "tags": [
        "walk-in"
      ],
      "notes": "Interested in waffle line",
      "notification_preferences": {
        "promotions": false,
        "product_news": false,
        "order_updates": true
      },
      "created_at": "2026-12-08T09:52:38.696Z",
      "updated_at": "2026-12-08T09:52:38.752Z",
      "deleted_at": null
    },
    "stats": {
      "order_count": 0,
      "total_spend_by_currency": {},
      "average_order_value_by_currency": {}
    },
    "recent_orders": []
  }
}
```

### Reactivate client

`POST /api/clients/:client_id/reactivate` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
    "email": "walkin723554@example.com",
    "first_name": "Karim",
    "last_name": "Alaoui",
    "phone": "+212 655 00 11 22",
    "company_name": "Alaoui Traiteur",
    "has_login": false,
    "created_at": "2026-12-08T09:52:38.693Z",
    "addresses": [],
    "profile": {
      "id": "cprof_01M9AH3J98QX7YVCY2CD2RSQSV",
      "customer_id": "cus_01M9AH3J95WGQT2HKQD7MFESW4",
      "auth_identity_id": null,
      "tax_id": null,
      "preferred_language": "en",
      "preferred_currency": "eur",
      "status": "active",
      "tags": [
        "walk-in"
      ],
      "notes": "Interested in waffle line",
      "notification_preferences": {
        "promotions": false,
        "product_news": false,
        "order_updates": true
      },
      "created_at": "2026-12-08T09:52:38.696Z",
      "updated_at": "2026-12-08T09:52:38.768Z",
      "deleted_at": null
    },
    "stats": {
      "order_count": 0,
      "total_spend_by_currency": {},
      "average_order_value_by_currency": {}
    },
    "recent_orders": []
  }
}
```

### List clients as client (forbidden)

`GET /api/clients` — access: `staff` or `admin` — _error example_

**Response `403`**

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action"
  }
}
```


---

## Orders

Order responses include `payment_status` (`unpaid` or `paid`) and `paid_at` (`string | null`). Staff/admin list calls can filter with `payment_status`, `status` (comma separated), `date_from`, `date_to`, `customer_id` and `q`.

### Create order (client, saved address)

`POST /api/orders` — access: `client` (for self) · `staff`/`admin` (on behalf of a client via `customer_id`)

**Request body**
```json
{
  "items": [
    {
      "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
      "quantity": 1
    },
    {
      "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
      "quantity": 2
    }
  ],
  "shipping_address_id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
  "currency": "mad",
  "customer_note": "Please deliver before Friday"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "pending",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      },
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 2,
        "unit_price": 2041.2,
        "total": 4082.4
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z"
      }
    ]
  }
}
```

### Create order (insufficient stock)

`POST /api/orders` — access: `client` (for self) · `staff`/`admin` (on behalf of a client via `customer_id`) — _error example_

**Request body**
```json
{
  "items": [
    {
      "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
      "quantity": 500
    }
  ],
  "shipping_address_id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8"
}
```

**Response `400`**

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Insufficient stock for Rotary Waffle Press WP-400 (WP-400-230): requested 500"
  }
}
```

### List my orders (client)

`GET /api/orders?limit=2` — access: `client` (own orders only) · `staff`/`admin` (all orders, filterable)

**Response `200`**

```json
{
  "data": [
    {
      "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
      "display_id": 18,
      "status": "pending",
      "payment_status": "unpaid",
      "paid_at": null,
      "customer": {
        "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "email": "new.client723554@example.com"
      },
      "currency_code": "mad",
      "total": 41774.4,
      "item_count": 3,
      "tracking_number": null,
      "placed_at": "2026-12-08T09:52:37.956Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 1,
    "total_pages": 1
  }
}
```

### Get order (client)

`GET /api/orders/:order_id` — access: `client` (own) · `staff`/`admin` (any)

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "pending",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      },
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 2,
        "unit_price": 2041.2,
        "total": 4082.4
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z"
      }
    ]
  }
}
```

### Order status history

`GET /api/orders/:order_id/history` — access: `client` (own) · `staff`/`admin` (any; includes actor)

**Response `200`**

```json
{
  "data": [
    {
      "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
      "from_status": null,
      "to_status": "pending",
      "note": "Order placed",
      "at": "2026-12-08T09:52:37.964Z",
      "actor_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "actor_role": "client"
    }
  ]
}
```

### List all orders (staff, filtered)

`GET /api/orders?status=pending,confirmed&date_from=2026-11-01&sort=total&order=desc&limit=2` — access: `client` (own orders only) · `staff`/`admin` (all orders, filterable)

**Response `200`**

```json
{
  "data": [
    {
      "id": "order_01M9AGPT19QVANGZRDSKN9H52Z",
      "display_id": 11,
      "status": "pending",
      "payment_status": "unpaid",
      "paid_at": null,
      "customer": {
        "id": "cus_01M9AGNXXKG0736XR185BR6YH6",
        "email": "youssef@patisserie-atlas.test"
      },
      "currency_code": "mad",
      "total": 58212,
      "item_count": 1,
      "tracking_number": null,
      "placed_at": "2026-12-06T04:13:10.319Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 2,
    "total": 6,
    "total_pages": 3
  }
}
```

### Invalid transition (pending → shipped)

`PATCH /api/orders/:order_id/status` — access: `staff` or `admin` — _error example_

**Request body**
```json
{
  "status": "shipped",
  "tracking_number": "ABC123"
}
```

**Response `422`**

```json
{
  "error": {
    "code": "NOT_ALLOWED",
    "message": "Cannot move order from \"pending\" to \"shipped\". Allowed next statuses: confirmed, cancelled"
  }
}
```

### Confirm order

`PATCH /api/orders/:order_id/status` — access: `staff` or `admin`

**Request body**
```json
{
  "status": "confirmed",
  "note": "Payment received"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "confirmed",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      },
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 2,
        "unit_price": 2041.2,
        "total": 4082.4
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z",
        "actor_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "actor_role": "client"
      },
      {
        "id": "ordevt_01M9AH3HNSGM4JDEK13F2YBCHK",
        "from_status": "pending",
        "to_status": "confirmed",
        "note": "Payment received",
        "at": "2026-12-08T09:52:38.073Z",
        "actor_id": "user_01M9AGNTXFTWX5QK920R6XT1NN",
        "actor_role": "staff"
      }
    ]
  }
}
```

### Processing

`PATCH /api/orders/:order_id/status` — access: `staff` or `admin`

**Request body**
```json
{
  "status": "processing"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "processing",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z",
        "actor_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "actor_role": "client"
      }
    ]
  }
}
```

### Ship order (tracking required)

`PATCH /api/orders/:order_id/status` — access: `staff` or `admin`

**Request body**
```json
{
  "status": "shipped",
  "tracking_number": "GN445566MA",
  "carrier": "DHL Freight",
  "note": "Handed to carrier"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "shipped",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": "GN445566MA",
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      },
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 2,
        "unit_price": 2041.2,
        "total": 4082.4
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": "GN445566MA",
      "carrier": "DHL Freight"
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z",
        "actor_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "actor_role": "client"
      },
      {
        "id": "ordevt_01M9AH3HNSGM4JDEK13F2YBCHK",
        "from_status": "pending",
        "to_status": "confirmed",
        "note": "Payment received",
        "at": "2026-12-08T09:52:38.073Z",
        "actor_id": "user_01M9AGNTXFTWX5QK920R6XT1NN",
        "actor_role": "staff"
      }
    ]
  }
}
```

### Deliver order

`PATCH /api/orders/:order_id/status` — access: `staff` or `admin`

**Request body**
```json
{
  "status": "delivered"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "display_id": 18,
    "status": "delivered",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 41774.4,
    "item_count": 3,
    "tracking_number": "GN445566MA",
    "placed_at": "2026-12-08T09:52:37.956Z",
    "subtotal": 41774.4,
    "shipping_total": 0,
    "items": [
      {
        "variant_id": "variant_01M9AGNV2TDZEFJE5C5AQJY6CY",
        "product_id": "prod_01M9AGNV09ZGE926Y8EF6XQ4Z3",
        "product_title": "Rotary Waffle Press WP-400",
        "variant_title": "230V Single-phase",
        "sku": "WP-400-230",
        "thumbnail": "https://picsum.photos/seed/waffle-press-wp400/800/600",
        "quantity": 1,
        "unit_price": 37692,
        "total": 37692
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": "Please deliver before Friday",
    "tracking": {
      "number": "GN445566MA",
      "carrier": "DHL Freight"
    },
    "history": [
      {
        "id": "ordevt_01M9AH3HJBGWNBH840NK8K04TN",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:37.964Z",
        "actor_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
        "actor_role": "client"
      }
    ]
  }
}
```

### Create order (staff on behalf of client)

`POST /api/orders` — access: `client` (for self) · `staff`/`admin` (on behalf of a client via `customer_id`)

**Request body**
```json
{
  "customer_id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
  "items": [
    {
      "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
      "quantity": 1
    }
  ],
  "shipping_address_id": "cuaddr_01M9AH3GRWERAPMV3R8DNV4NV8",
  "currency": "mad"
}
```

**Response `201`**

```json
{
  "data": {
    "id": "order_01M9AH3HW6GS2FCBT40G8HJBG3",
    "display_id": 19,
    "status": "pending",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 2570.4,
    "item_count": 1,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:38.412Z",
    "subtotal": 2041.2,
    "shipping_total": 529.2,
    "items": [
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 1,
        "unit_price": 2041.2,
        "total": 2041.2
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": null,
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3J0KPX3726B1V5K1JMQH",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:38.419Z",
        "actor_id": "user_01M9AGNTXFTWX5QK920R6XT1NN",
        "actor_role": "staff"
      }
    ]
  }
}
```

### Cancel own pending order (client)

`POST /api/orders/:order_id/cancel` — access: `client`

**Request body**
```json
{
  "reason": "Ordered by mistake"
}
```

**Response `200`**

```json
{
  "data": {
    "id": "order_01M9AH3HW6GS2FCBT40G8HJBG3",
    "display_id": 19,
    "status": "cancelled",
    "payment_status": "unpaid",
    "paid_at": null,
    "customer": {
      "id": "cus_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "new.client723554@example.com"
    },
    "currency_code": "mad",
    "total": 2570.4,
    "item_count": 1,
    "tracking_number": null,
    "placed_at": "2026-12-08T09:52:38.412Z",
    "subtotal": 2041.2,
    "shipping_total": 529.2,
    "items": [
      {
        "variant_id": "variant_01M9AGNWC52W1R4FFC1GV4P35A",
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "product_title": "Heart Waffle Mould (6 cavities)",
        "variant_title": "Standard",
        "sku": "MLD-HEART-6",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "quantity": 1,
        "unit_price": 2041.2,
        "total": 2041.2
      }
    ],
    "shipping_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "billing_address": {
      "city": "Casablanca",
      "address_1": "5 Avenue Hassan II",
      "address_2": "Building B",
      "last_name": "Idrissi",
      "first_name": "Sara",
      "postal_code": "20250",
      "country_code": "ma"
    },
    "customer_note": null,
    "tracking": {
      "number": null,
      "carrier": null
    },
    "history": [
      {
        "id": "ordevt_01M9AH3J0KPX3726B1V5K1JMQH",
        "from_status": null,
        "to_status": "pending",
        "note": "Order placed",
        "at": "2026-12-08T09:52:38.419Z"
      },
      {
        "id": "ordevt_01M9AH3J1F1PANTCMBVZMBNAS2",
        "from_status": "pending",
        "to_status": "cancelled",
        "note": "Ordered by mistake",
        "at": "2026-12-08T09:52:38.448Z"
      }
    ]
  }
}
```

### Cancel after confirmation (client → rejected)

`POST /api/orders/:order_id/cancel` — access: `client` — _error example_

**Request body**
```json
{}
```

**Response `400`**

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Only pending orders can be cancelled by the client (this order is \"delivered\"). Contact support."
  }
}
```

### Client reads another client's order (404)

`GET /api/orders/order_does_not_belong` — access: `client` — _error example_

**Response `404`**

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Order not found"
  }
}
```

### Mark order paid / unpaid

`PATCH /api/orders/:order_id/payment` — access: `staff` or `admin`

**Request body**

```json
{
  "payment_status": "paid"
}
```

**Response `200`** (abbreviated)

```json
{
  "data": {
    "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
    "status": "pending",
    "payment_status": "paid",
    "paid_at": "2026-12-18T10:12:00.000Z",
    "history": [
      {
        "from_status": "pending",
        "to_status": "pending",
        "note": "Payment marked paid",
        "actor_role": "admin"
      }
    ]
  }
}
```

Setting `payment_status` to `unpaid` clears `paid_at`. Both changes are recorded in order history.

### Edit safe order fields

`PATCH /api/orders/:order_id` — access: `staff` or `admin`

**Request body**

```json
{
  "customer_note": "Deliver after 14:00",
  "tracking_number": "TRK-998877",
  "carrier": "DHL"
}
```

Only `customer_note`, `tracking_number`, `carrier`, `shipping_address` and `billing_address` may change. Address edits are rejected once an order is `shipped` or `delivered`; line items and totals are immutable. Cancelled/refunded orders cannot be edited.

### Delete a closed order (soft delete)

`DELETE /api/orders/:order_id` — access: `admin` only

**Response `204`** — no body. History rows are retained for audit but the order is hidden from list/detail endpoints.

**Response `400`** when the order is still open

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Only cancelled or refunded orders can be deleted"
  }
}
```

---

## Staff

Staff/admin accounts are Medusa users with `metadata.role` and `metadata.status`. Deactivated accounts cannot log in, refresh tokens, call `/auth/me`, or use authenticated endpoints. Their active sessions are revoked on deactivation. An admin cannot deactivate themselves or demote the last active admin.

### List staff

`GET /api/staff?q=sara&role=staff&status=active&sort=name&order=asc` — access: `admin` only

**Response `200`**

```json
{
  "data": [
    {
      "id": "usr_01M9AH3E29KN9KTZM83R5Q6CX7",
      "email": "sara.staff@example.com",
      "first_name": "Sara",
      "last_name": "Idrissi",
      "role": "staff",
      "status": "active",
      "created_at": "2026-12-01T08:00:00.000Z",
      "updated_at": "2026-12-18T09:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "total_pages": 1
  }
}
```

### Create staff

`POST /api/staff` — access: `admin` only

**Request body**

```json
{
  "email": "sara.staff@example.com",
  "password": "TempPass1234",
  "first_name": "Sara",
  "last_name": "Idrissi",
  "role": "staff"
}
```

**Response `201`** — same shape as a list item with `status: "active"`.

### Get / update staff

`GET /api/staff/:staff_id` — access: `admin` only. `PATCH /api/staff/:staff_id` accepts `first_name`, `last_name` and/or `role` (`admin` | `staff`).

**Request body**

```json
{
  "first_name": "Sara",
  "role": "admin"
}
```

### Deactivate / reactivate staff

`POST /api/staff/:staff_id/deactivate` — access: `admin` only. `POST /api/staff/:staff_id/reactivate` restores access. Both return the updated staff object.

**Response `403`** when an admin tries to deactivate or demote themselves.

---

## Dashboard

### Overview KPIs

`GET /api/dashboard/overview?date_from=2026-11-01&date_to=2026-12-08&currency=eur` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "range": {
      "from": "2026-11-01T00:00:00.000Z",
      "to": "2026-12-08T23:59:59.999Z",
      "currency": "eur"
    },
    "total_revenue": 19205,
    "order_count": 8,
    "average_order_value": 3841,
    "new_clients": 12,
    "low_stock_items": 5,
    "low_stock_threshold": 5
  }
}
```

### Sales over time

`GET /api/dashboard/sales?interval=week&date_from=2026-11-01&date_to=2026-12-08&currency=eur` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "interval": "week",
    "currency": "eur",
    "series": [
      {
        "period": "2026-11-09",
        "revenue": 7736,
        "orders": 1
      },
      {
        "period": "2026-11-16",
        "revenue": 2628,
        "orders": 1
      },
      {
        "period": "2026-11-23",
        "revenue": 3883,
        "orders": 2
      }
    ]
  }
}
```

### Order status breakdown

`GET /api/dashboard/order-status?date_from=2026-11-01&date_to=2026-12-08&currency=eur` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "currency": "eur",
    "breakdown": [
      {
        "status": "confirmed",
        "count": 2,
        "total": 7748
      },
      {
        "status": "pending",
        "count": 2,
        "total": 5755
      }
    ]
  }
}
```

### Top-selling products

`GET /api/dashboard/top-products?limit=3&currency=eur&date_from=2026-11-01` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "currency": "eur",
    "items": [
      {
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "title": "Heart Waffle Mould (6 cavities)",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "kind": "mould",
        "units_sold": 6,
        "revenue": 1134
      },
      {
        "product_id": "prod_01M9AGNWHN2D95T4RMJBSVM4RF",
        "title": "Square Waffle Mould (4 cavities)",
        "thumbnail": "https://picsum.photos/seed/square-waffle-mould-4/800/600",
        "kind": "mould",
        "units_sold": 5,
        "revenue": 845
      }
    ]
  }
}
```

### Top-selling moulds

`GET /api/dashboard/top-products?kind=mould&limit=3&currency=eur&date_from=2026-11-01` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "currency": "eur",
    "items": [
      {
        "product_id": "prod_01M9AGNWAKF7Y7Q9KDWPBRKA2A",
        "title": "Heart Waffle Mould (6 cavities)",
        "thumbnail": "https://picsum.photos/seed/heart-waffle-mould-6/800/600",
        "kind": "mould",
        "units_sold": 6,
        "revenue": 1134
      },
      {
        "product_id": "prod_01M9AGNWHN2D95T4RMJBSVM4RF",
        "title": "Square Waffle Mould (4 cavities)",
        "thumbnail": "https://picsum.photos/seed/square-waffle-mould-4/800/600",
        "kind": "mould",
        "units_sold": 5,
        "revenue": 845
      }
    ]
  }
}
```

### Recent orders

`GET /api/dashboard/recent-orders?limit=3` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": [
    {
      "id": "order_01M9AH3HW6GS2FCBT40G8HJBG3",
      "display_id": 19,
      "email": "new.client723554@example.com",
      "status": "cancelled",
      "total": 2570.4,
      "currency_code": "mad",
      "placed_at": "2026-12-08T09:52:38.412Z"
    },
    {
      "id": "order_01M9AH3HC5VYYNYNMR59DQV2P3",
      "display_id": 18,
      "email": "new.client723554@example.com",
      "status": "delivered",
      "total": 41774.4,
      "currency_code": "mad",
      "placed_at": "2026-12-08T09:52:37.956Z"
    }
  ]
}
```

### Low-stock items

`GET /api/dashboard/low-stock` — access: `staff` or `admin`

**Response `200`**

```json
{
  "data": {
    "threshold": 5,
    "items": [
      {
        "variant_id": "variant_01M9AGNVZ1S0H39VMCZK44ARRJ",
        "sku": "CP-50-HA",
        "product_id": "prod_01M9AGNVXQDZZAQGDZE5VHSKXB",
        "product_title": "Coating Pan CP-50",
        "variant_title": "With Hot-Air Unit",
        "available_quantity": 1
      },
      {
        "variant_id": "variant_01M9AGNWSTC8G2E67GWQ0JF6P0",
        "sku": "MLD-BEL-2",
        "product_id": "prod_01M9AGNWRKPAVBTWR5SGBPPYKW",
        "product_title": "Belgian Waffle Mould (2 cavities)",
        "variant_title": "Standard",
        "available_quantity": 2
      },
      {
        "variant_id": "variant_01M9AH3FRRNMXKX7PNX0MAXMWK",
        "sku": "SM-30-1P-723554",
        "product_id": "prod_01M9AH3FBMJQ2BG7DNRYECPTYF",
        "product_title": "Spiral Mixer SM-30 723554",
        "variant_title": "Single-phase",
        "available_quantity": 2
      }
    ]
  }
}
```

### Dashboard as client (forbidden)

`GET /api/dashboard/overview` — access: `staff` or `admin` — _error example_

**Response `403`**

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action"
  }
}
```
