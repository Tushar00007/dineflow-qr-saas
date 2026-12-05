# DineFlow — Multi-Restaurant QR-Based Restaurant Management SaaS

A full-stack, production-oriented multi-tenant QR restaurant ordering, Kitchen Display System (KDS), table service management, and SaaS analytics platform built with **Angular 22**, **Node.js / Express.js**, **Socket.IO**, and **MySQL**.

## Key Capabilities

- **Multi-Tenant SaaS Architecture**: Strict tenant isolation enforced on every API endpoint and Socket.IO room via JWT-derived `restaurantId`. Includes a **Super Admin Control Plane** to provision restaurants, manage subscription plans, trials, and tenant activation.
- **Mobile-First Customer QR Menu** (`/menu/:restaurantSlug/:tableToken`): No app install or login required. Supports **English, Marathi, and Hindi**, search, veg filter, featured/popular dishes, slide-over cart with server-verified tax & price calculations, idempotent order submission, live Socket.IO order tracking, and cooldown-protected table service requests (Water Bottle, Table Cleaning, Call Waiter, Request Bill).
- **Restaurant Admin Dashboard** (`/admin/*`): Dark navy & indigo SaaS shell with real-time KPIs, Chart.js sales & category analytics, Kanban Live Order board with printable receipts, Table & QR code management (PNG & PDF download), Menu & Category CRUD with Multer image uploads, Staff RBAC, Customer insights, and CSV/printable reports.
- **Kitchen Display System (KDS)** (`/kds`): High-contrast dark display with live wait-time indicators, priority badges, Web Audio new-order chimes, and one-tap Accept / Start Preparing / Mark Ready actions.

## Monorepo Structure

```
restaurant-management-saas/
├── frontend/     # Angular 22 standalone application
├── backend/      # Express.js REST API + Socket.IO + Jest tests
├── database/     # Normalized 19+ table MySQL schema, migrations & seed
└── docs/         # API, Database, Setup & Progress documentation
```

## Quick Start

See [docs/SETUP_GUIDE.md](./docs/SETUP_GUIDE.md) for complete setup, migration, seeding, and verification commands.
