# Ace Gear Store (V2.2.2)

Bilingual (`AR / EN`) Padel, Tennis & Court Shoes e-commerce platform built on **Next.js 16**, **Payload CMS 3.88**, **PostgreSQL 16**, and **Tailwind CSS v4**.

## Assembly from the 8 Modular ZIP Archives
Extract all 8 archives into the **same** project folder (`ace-gear-store/`):
1. `ace-01-root-docs-scripts-public.zip` — Root configs, dotfiles, CI, scripts, docs, public assets (23 files)
2. `ace-02-src-cms.zip` — `src/payload.config.ts` & `src/cms/` (38 files)
3. `ace-03-src-lib.zip` — `src/lib/` (49 files)
4. `ace-04-src-app-apis.zip` — `src/middleware.ts`, Payload routes, SEO routes, & all API routes (37 files)
5. `ace-05-src-app-pages.zip` — `src/app/(app)/[locale]/` storefront pages (27 files)
6. `ace-06-src-components-catalog.zip` — `src/components/`, `src/features/home/`, `src/features/catalog/` (42 files)
7. `ace-07-src-features-ops.zip` — `src/features/{checkout,auth,sell,account,admin}/` (22 files)
8. `ace-08-tests.zip` — `tests/` (unit, security, integration, e2e) (23 files)

## Quick Start (Local Development)
```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm payload migrate:create base_payload_tables
# Import the generated base migration BEFORE 0001_initial_schema in src/cms/migrations/index.ts
pnpm db:migrate
pnpm generate:types
pnpm generate:importmap
pnpm seed
pnpm check && pnpm test:unit && pnpm test:integration && pnpm build
pnpm dev
```
