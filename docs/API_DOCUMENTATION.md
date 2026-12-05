# API Documentation — DineFlow QR Restaurant Management SaaS

Base URL: `http://localhost:5000/api`

All authenticated endpoints require `Authorization: Bearer <jwt_token>`. Tenant-scoped `/api/admin/*` and `/api/kds/*` endpoints derive `restaurant_id` strictly from the verified JWT and reject cross-tenant parameters with `403 TENANT_ISOLATION_VIOLATION`.

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Authenticate staff, owner, or super admin; returns `{ token, user }` |
| `GET` | `/auth/me` | JWT | Return current authenticated user profile & permissions |
| `PUT` | `/auth/profile` | JWT | Update `fullName` and `phone` |
| `PUT` | `/auth/change-password` | JWT | Verify `currentPassword` and update `newPassword` |

---

## 2. Public Customer QR Endpoints (`/api/public`)

Every endpoint validates `restaurantSlug` + `tableToken` against active `table_qr_tokens`, `restaurant_tables`, `restaurants`, and `subscriptions`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/public/menu/:restaurantSlug/:tableToken` | Fetch restaurant branding, settings, categories, food items, active orders, and service cooldowns |
| `POST` | `/public/orders` | Place order inside MySQL transaction (`idempotencyKey` prevents duplicates; prices/taxes computed server-side; unavailable/out-of-stock items rejected) |
| `GET` | `/public/orders/:restaurantSlug/:tableToken` | List recent/active orders for that table |
| `GET` | `/public/orders/:restaurantSlug/:tableToken/:orderNumber` | Live order summary & `statusHistory` |
| `POST` | `/public/service-requests` | Submit `water_bottle`, `table_cleaning`, `call_waiter`, or `request_bill` (returns `429` during cooldown) |
| `GET` | `/public/service-requests/:restaurantSlug/:tableToken` | List recent table service requests and remaining cooldowns |

---

## 3. SaaS Super Admin (`/api/super-admin`) — Role: `super_admin`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/super-admin/analytics` | Platform-wide restaurant counts, trials, GMV, order trends |
| `GET` | `/super-admin/restaurants` | List all restaurant tenants with subscription & usage metrics |
| `POST` | `/super-admin/restaurants` | Provision new restaurant, settings, owner user, subscription, and Table 01 QR |
| `PATCH` | `/super-admin/restaurants/:id/status` | Activate/deactivate restaurant `{ isActive }` |
| `GET` | `/super-admin/plans` | List subscription plans |
| `POST` | `/super-admin/plans` | Create new subscription plan |
| `PUT` | `/super-admin/subscriptions/:restaurantId` | Update plan, status (`trial`/`active`/`suspended`/etc.), billing cycle, or trial days |

---

## 4. Restaurant Admin & Operations (`/api/admin` & `/api/kds`)

### Dashboard, Reports, Customers & Settings
- `GET /api/admin/dashboard` (`dashboard:view`) — KPIs + daily/weekly/monthly sales + popular items + category performance
- `GET /api/admin/dashboard/assignable-staff` (`service_requests:manage`) — Staff list for service assignment
- `GET /api/admin/reports?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` (`reports:view`)
- `GET /api/admin/reports/export-csv?dateFrom=...&dateTo=...` (`reports:view`)
- `GET /api/admin/customers` (`customers:view`)
- `GET /api/admin/settings` & `PUT /api/admin/settings` (`settings:manage`)

### Orders & Kitchen Display System
- `GET /api/admin/orders` (`orders:read`) — Filters: `status`, `search`, `dateFrom`, `dateTo`, `activeOnly`
- `GET /api/admin/orders/:id` (`orders:read`)
- `PATCH /api/admin/orders/:id/status` (`orders:manage`) — Body: `{ status, rejectionReason?, note? }`
- `GET /api/kds/orders` (`kds:view`) — Active kitchen queue
- `PATCH /api/kds/orders/:id/status` (`kds:update`) — Allowed transitions: `accepted`, `preparing`, `ready`

### Tables & QR Management (`tables:manage`)
- `GET /api/admin/tables`, `POST /api/admin/tables`, `PUT /api/admin/tables/:id`, `DELETE /api/admin/tables/:id`
- `PATCH /api/admin/tables/:id/status` (`orders:read`)
- `POST /api/admin/tables/:id/qr/regenerate` — Revokes active token & generates new cryptographically random token
- `GET /api/admin/tables/:id/qr/png` — Downloads PNG QR image
- `GET /api/admin/tables/:id/qr/pdf` — Downloads printable A5 table tent PDF

### Menu Management (`menu:manage`)
- `GET/POST/PUT/DELETE /api/admin/menu/categories`
- `GET/POST/PUT/DELETE /api/admin/menu/food-items`
- `POST /api/admin/menu/upload/:folder` (`foods` | `categories` | `restaurants`) — Multipart `image` upload (JPG/PNG/WEBP, max 5MB)

### Service Requests & Staff
- `GET /api/admin/service-requests` (`service_requests:view`)
- `PATCH /api/admin/service-requests/:id/status` (`service_requests:manage`)
- `GET /api/admin/staff/roles`, `GET/POST/PUT /api/admin/staff`, `PATCH /api/admin/staff/:id/reset-password` (`staff:manage`)

---

## 5. Socket.IO Real-Time Events

- **Staff Connection**: `io(url, { auth: { token } })` automatically joins `restaurant:<id>:admin`, `restaurant:<id>:kds`, and `restaurant:<id>:staff:<userId>` based on role.
- **Customer Connection**: Emit `join:table` `{ restaurantSlug, tableToken }` and `join:order` `{ restaurantSlug, tableToken, orderNumber }` (validated against MySQL before joining).
- **Emitted Events**: `order:created`, `order:updated`, `service_request:created`, `service_request:updated`, `table:updated`.
