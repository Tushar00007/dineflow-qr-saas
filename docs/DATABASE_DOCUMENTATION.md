# Database Documentation — DineFlow QR SaaS (`dineflow_saas`)

Engine: **InnoDB** | Charset: **`utf8mb4_unicode_ci`** | Compatibility: **MySQL 8.0+ / MariaDB 10.4+**

## Core Normalized Tables

1. **`restaurants`** — Tenant master record (`id`, `slug` unique, branding, address, currency, timezone, `is_active`, `deleted_at`).
2. **`users`** — Platform & tenant users (`restaurant_id` NULL for `super_admin`, `role_id` FK, unique `email`, bcrypt `password_hash`, `deleted_at`).
3. **`roles`** — System roles (`super_admin`, `restaurant_owner`, `restaurant_manager`, `waiter`, `kitchen_staff`).
4. **`permissions`** & **`role_permissions`** — Fine-grained RBAC capability codes (`orders:manage`, `kds:update`, `reports:view`, etc.).
5. **`restaurant_tables`** — Tenant-scoped tables (`table_number`, `table_name`, `seating_capacity`, `floor_section`, `status`, `deleted_at`).
6. **`table_qr_tokens`** — Cryptographic QR tokens (`token` unique, `qr_url`, `is_active`, `revoked_at`, `last_scanned_at`).
7. **`categories`** — Menu categories with English/Hindi/Marathi names (`name`, `name_hi`, `name_mr`), `display_order`, `deleted_at`.
8. **`food_items`** — Dishes with localized names/descriptions, `price`, `is_veg`, `is_available`, `is_featured`, `is_popular`, `prep_time_minutes`, optional `stock_quantity`, `deleted_at`.
9. **`food_images`** — Gallery / primary image references per `food_item_id`.
10. **`orders`** — Tenant-scoped order headers with `order_number`, `idempotency_key` (`UNIQUE (restaurant_id, idempotency_key)`), server-calculated `subtotal`, `tax_amount`, `service_charge_amount`, `total_amount`, `status`, and lifecycle timestamps.
11. **`order_items`** — Immutable line-item snapshots (`item_name_snapshot`, `item_price_snapshot`, `is_veg_snapshot`, `quantity`, `line_total`).
12. **`order_status_history`** — Full audit trail of every status transition (`from_status`, `to_status`, `changed_by_user_id`, `note`).
13. **`service_requests`** — Table service alerts (`water_bottle`, `table_cleaning`, `call_waiter`, `request_bill`) with `cooldown_until` anti-spam enforcement and `assigned_staff_id`.
14. **`staff_assignments`** — Tracks waiter/manager assignments to tables, sections, or service requests.
15. **`customers`** — Repeat diner aggregation (`visit_count`, `total_orders`, `total_spent`, `last_order_at`).
16. **`restaurant_settings`** — Welcome messages (`en`/`hi`/`mr`), tax & service charge rates, currency symbol, `enabled_languages` JSON, `service_request_cooldown_seconds`, `opening_hours`, `auto_accept_orders`.
17. **`subscription_plans`** — SaaS tiers (`Starter`, `Growth`, `Enterprise`) with limits and pricing metadata.
18. **`subscriptions`** — Per-restaurant plan, status (`trial`, `active`, `past_due`, `suspended`, `cancelled`, `expired`), trial & billing dates.
19. **`audit_logs`** — Security & administrative audit trail across tenants and platform operations.
