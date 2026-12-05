# Setup & Deployment Guide — DineFlow QR SaaS

## Prerequisites
- **Node.js** v20+ (verified on v24.21.0) & **npm**
- **MySQL 8.0+** or **MariaDB 10.4+** (XAMPP MySQL supported)
- **Angular CLI** (`npm install -g @angular/cli`)

## 1. Configure Environment
Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials & strong `JWT_SECRET`:
```env
PORT=5000
CLIENT_URL=http://localhost:4200
PUBLIC_MENU_BASE_URL=http://localhost:4200
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=dineflow_saas
JWT_SECRET=replace_with_a_long_random_secret
```

## 2. Install Dependencies & Initialize Database
```bash
# Backend
cd backend
npm install
npm run db:reset   # Runs database/schema.sql + database/seed.sql

# Frontend
cd ../frontend
npm install --legacy-peer-deps
```

## 3. Start Development Servers
Terminal 1 (Backend API + Socket.IO on port 5000):
```bash
cd backend
npm run dev
```

Terminal 2 (Angular Frontend on port 4200):
```bash
cd frontend
npm start
```

## 4. Seeded Demo Accounts (Password: `Password@123`)
- **Super Admin**: `superadmin@dineflow.saas` (`/super-admin`)
- **Restaurant A Owner (Saffron & Sage)**: `owner@saffronsage.in` (`/admin/dashboard`)
- **Restaurant A Manager**: `manager@saffronsage.in`
- **Restaurant A Waiter**: `waiter@saffronsage.in`
- **Restaurant A Kitchen Staff**: `kitchen@saffronsage.in` (`/kds`)
- **Restaurant B Owner (Velvet Olive)**: `owner@velvetolive.in` (`/admin/dashboard`)

## 5. Sample Customer QR URLs
- Saffron & Sage Table T-01: `http://localhost:4200/menu/saffron-sage/saffron-t01-token`
- Saffron & Sage Table T-02: `http://localhost:4200/menu/saffron-sage/saffron-t02-token`
- Velvet Olive Table T-01: `http://localhost:4200/menu/velvet-olive/velvet-t01-token`

## 6. Running Tests
```bash
# Backend Integration Tests (Jest + Supertest + Socket.IO)
cd backend && npm test

# Frontend Unit Tests & Production Build
cd frontend && npx ng test --watch=false && npm run build
```

---

## 7. Free Cloud Deployment (Aiven/TiDB + Render + Vercel)

1. **Managed MySQL (Aiven Free Tier or TiDB Cloud Serverless)**:
   - Provision a MySQL database and copy `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`.
   - Set `DB_SSL=true` in `backend/.env` (and `DB_SSL_REJECT_UNAUTHORIZED=false` if using Aiven's default certificate, or provide `DB_SSL_CA`) and run `npm run db:reset` once from `backend/` to create tables and seed data.
2. **Backend + Socket.IO (Render Free Web Service via `render.yaml`)**:
   - Connect your GitHub repository on Render (uses root `render.yaml` with `rootDir: backend`).
   - Fill in `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `CLIENT_URL`, and `PUBLIC_MENU_BASE_URL`.
3. **Frontend (Vercel Free Tier via `frontend/vercel.json`)**:
   - Import the repository on Vercel with **Root Directory** = `frontend`.
   - Add Vercel Environment Variable `BACKEND_URL` = `https://<your-render-service>.onrender.com` (no trailing slash). `frontend/scripts/configure-prod.js` injects it into `environment.prod.ts` automatically during build, and `vercel.json` handles Angular SPA routing.
