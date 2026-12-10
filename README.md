# RentalHub

RentalHub is a Supabase-backed rental workspace for property owners and tenants.

## Project layout

- `frontend/` — React sign-in plus multi-page RentalHub interface
- `supabase/migrations/` — PostgreSQL schema and row-level security policies
- `backend/` — reserved for optional Supabase Edge Functions
- `docs/` — project and integration notes

## Run locally

Requirements: Node.js 20 or later.

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open the local URL Vite prints. Supabase credentials belong in `frontend/.env.local`, which is ignored by Git. Use only the project URL and publishable/anon key in the frontend. Never use a service-role key there.

## Supabase database

Apply every SQL file in `supabase/migrations/` in timestamp order using Supabase SQL Editor. The second migration lets owners read profiles for tenants linked to their properties and prevents users from changing their own role. Apply new migrations whenever the app adds one.

## Current functionality and next work

- Supabase email/password sign-up and sign-in for owner and tenant roles.
- Owner dashboard reads live property, tenant, and agreement data.
- Owners can create properties and manage agreements on existing tenancies.
- Tenants can view their linked agreements.
- Next: tenant invite/link workflow, property editing/archive, and rent tracking.
