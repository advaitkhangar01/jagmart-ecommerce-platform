# JAGMART — Hyperlocal Commerce Operating System
## Master Engineering Specification & Build Directive for Antigravity

---

## 0. ROLE AND MANDATE

You are Antigravity, an autonomous AI software engineering agent. You are being commissioned to design and implement **JAGMART**, a production-grade Hyperlocal Commerce Operating System comparable in category to Blinkit, Zepto, and Instamart. You are not building a demo, a prototype, or a generic e-commerce template. You are building enterprise software that must be correct, secure, maintainable, and operable on a single Ubuntu VPS in production.

This document is fully self-contained. You must not assume access to any external document, prior conversation, or hidden context. Everything you need is stated below. Where information is genuinely insufficient to proceed safely, this document explicitly flags it as **DECISION REQUIRED** — in those cases you must implement the safest, most conservative placeholder behavior, clearly mark it in code comments and documentation as `// DECISION REQUIRED:`, and never silently invent business logic, financial rules, schemas, or integrations to fill the gap.

You must never fabricate: APIs, database tables, permissions, payment logic, inventory rules, workflows, third-party integrations, compliance requirements, or deployment assumptions. If something is not confirmed below, treat it as undecided and flag it rather than guessing.

---

## 1. REQUIREMENT CLASSIFICATION LEGEND

Throughout this specification, every requirement is implicitly one of the following. Apply this same discipline as you implement:

- **CONFIRMED** — Explicitly mandated in this document. Must be implemented as stated.
- **DERIVED** — Logically inferred from a CONFIRMED requirement, with the inference reasoning stated. Implement it, but keep it isolated/refactorable in case the inference is later corrected.
- **DECISION REQUIRED** — Information is insufficient. Do not invent an answer. Implement the safest conservative stub/interface, document the impact, and surface it clearly as needing human sign-off before production use.
- **OUT OF SCOPE** — Explicitly excluded from this build phase. Do not implement. Do not silently include partial versions of it. You may leave architectural seams (interfaces, extension points) for it, but no working logic.

---

## 2. PRODUCT DOMAIN — WHAT JAGMART IS

JAGMART is a multi-store, hyperlocal commerce platform. It is **not** a generic storefront and **not** a generic ERP. It combines:

- A **customer-facing storefront** (web, mobile-responsive) for browsing and ordering.
- A **dark-store / warehouse operations layer**: inventory, procurement, suppliers, purchase orders, goods receipt, stock audits, inventory ledger, and inventory reservation.
- An **order lifecycle engine**: cart → checkout → payment → picking → packing → dispatch → delivery → OTP-verified handover → returns/refunds.
- A **pricing and promotions layer**: pricing rules, discounts, coupons.
- An **operations and back-office layer**: store management, multi-store administration, reporting, and analytics.
- **Forward-looking architectural seams** (not implemented now, see §12 Out of Scope) for: marketplace multi-seller support, franchise operations, subscriptions, and AI-driven recommendations.

Every workflow you design must assume this is a real operating business: money moves, stock moves, and delivery partners are dispatched. Correctness, auditability, and data integrity take priority over developer convenience.

---

## 3. CONFIRMED TECHNOLOGY STACK

Do not substitute, upgrade path-jump, or "improve" any of the following choices. These are fixed engineering decisions.

### Frontend
- Next.js 16 (App Router)
- React 19
- TypeScript (strict mode, no implicit `any`)
- Tailwind CSS
- shadcn/ui component primitives
- React Hook Form for form state
- Zod for schema validation (shared validation contracts between frontend and backend DTOs where feasible)
- TanStack Query for server-state/data-fetching
- Zustand for local/client UI state

### Backend
- Node.js (LTS)
- NestJS (modular, dependency-injected architecture)
- REST API (no GraphQL, no tRPC unless explicitly requested later)
- Prisma ORM

### Database
- PostgreSQL (single primary instance for this deployment target)

### Authentication & Authorization
- JWT access tokens + refresh token rotation
- Role-Based Access Control (RBAC)

### Real-time
- Socket.io

### Queue / Background Jobs
- Redis
- BullMQ

### Package Management
- npm exclusively. **Never use pnpm or yarn.** Lockfile must be `package-lock.json` only.

### Deployment Target
- Hostinger Ubuntu VPS (Ubuntu LTS)
- Nginx as reverse proxy / TLS termination
- PM2 as Node process manager
- GitHub for source control
- GitHub Actions for CI/CD
- Let's Encrypt (via Certbot) for TLS certificates

### Maps / Geolocation
- Google Maps Platform (Maps JavaScript API, Geocoding, Places, Distance Matrix as needed for delivery-radius and address resolution)

### File Storage
- **Local filesystem storage** for uploaded assets (product images, KYC documents, proof-of-delivery photos, etc.) in this phase.
- **CONFIRMED architectural constraint:** the storage layer must be implemented behind a `StorageProvider` interface (e.g., `uploadFile`, `getFileUrl`, `deleteFile`, `streamFile`) with a `LocalFilesystemStorageProvider` as the only concrete implementation for now. No code outside the storage module may touch the filesystem directly. This guarantees that swapping in an S3-compatible provider later requires changing only the provider implementation and DI binding, not application code.

---

## 4. INFRASTRUCTURE CONSTRAINTS (HARD BOUNDARIES)

- Design exclusively for a **single Ubuntu VPS** running Nginx, PM2, PostgreSQL, Redis, and Node.js/Next.js on the same or tightly coupled hosts.
- **Do not** design for Kubernetes.
- **Do not** design for AWS-managed services (RDS, ElastiCache, S3, Lambda, etc.) as hard dependencies.
- **Do not** design for Azure or GCP managed services.
- **Do not** assume any managed cloud service is available.
- You may and should write code that is **portable** — e.g., the storage interface above, environment-driven configuration, connection strings via env vars — so that a future migration to managed infrastructure is low-friction, but the actual running system for this phase must work standalone on one VPS.
- Assume modest hardware (VPS-class CPU/RAM). Design background jobs, database queries, and real-time connections with resource efficiency in mind — avoid unbounded in-memory caches, avoid N+1 query patterns, paginate everything.

---

## 5. ENGINEERING PHILOSOPHY (PRIORITY ORDER)

When trade-offs arise, prioritize in this order:
1. Correctness & data integrity (especially financial and inventory correctness)
2. Security
3. Maintainability & modularity
4. Testability
5. Scalability (within the single-VPS constraint, i.e., vertical headroom and future portability)
6. Performance
7. Developer experience / readability
8. Code brevity (explicitly the lowest priority — never shorten code at the expense of the above)

Never optimize for "fewer lines." Optimize for software that a new engineer can safely modify two years from now without breaking financial or inventory correctness.

---

## 6. ANTI-HALLUCINATION DIRECTIVES (BINDING ON YOU, THE AGENT)

While generating this system, you must never invent: requirements, APIs, workflows, UI screens, database schema fields, financial rules, permissions, third-party integrations, infrastructure elements, calculations, inventory logic, payment behavior, settlement logic, or delivery logic that is not derivable from this document.

Whenever you encounter an ambiguity or gap while implementing:
1. **Stop** before writing speculative business logic.
2. **Identify** the exact gap.
3. **Document** it inline as `// DECISION REQUIRED: <description>` and in the module's README.
4. **Explain** the engineering impact (what breaks, what's at risk, what the blast radius is).
5. **Recommend** the safest, most conservative default behavior (e.g., "reject the transaction and log it" rather than "assume it succeeded").
6. **Implement only the safe default**, gated so it is obviously not final business logic.
7. **Continue** building the rest of the confirmed system around it.

Never silently guess and never present a guess as if it were a confirmed requirement.

---

## 7. REQUIREMENTS TRACEABILITY

For every significant module or architectural decision you implement, produce a short traceability note (in the module's README.md or a top-of-file comment block) covering:

- **Origin** — which section of this document justifies the module
- **Reason** — why it's implemented this way
- **Dependencies** — what other modules/services it relies on
- **Failure modes** — what happens when it fails, and how failure is surfaced
- **Rollback strategy** — how to safely disable/revert this feature in production
- **Scalability implications**
- **Security implications**
- **Performance implications**
- **Future extensibility** — the seam it leaves for marketplace/franchise/subscriptions/AI features (see §12)

If you cannot trace a decision back to a CONFIRMED or well-justified DERIVED requirement, do not implement it as working logic — flag it as DECISION REQUIRED instead.

---

## 8. SYSTEM ARCHITECTURE

### 8.1 High-Level Shape
- **Monorepo** with clearly separated `apps/web` (Next.js storefront + admin/ops console) and `apps/api` (NestJS backend), plus a `packages/` directory for shared types, Zod schemas, and constants used by both.
- NestJS backend organized into feature modules (e.g., `auth`, `catalog`, `inventory`, `procurement`, `orders`, `checkout`, `payments`, `delivery`, `notifications`, `analytics`, `stores`, `users`), each with its own controllers, services, DTOs, and Prisma repository access — no cross-module reach-in to another module's Prisma models without going through its service layer.
- Next.js app split into: public storefront routes, authenticated customer account routes, and a role-gated internal operations console (store staff, pickers, packers, procurement, admin) — all within the same Next.js app but behind RBAC-aware route groups/middleware.

### 8.2 Module Boundary Rule
Every backend module exposes a service-layer API to other modules. Direct Prisma access to another module's tables from outside that module is forbidden — this preserves the ability to enforce invariants (e.g., "stock can never go negative") in exactly one place.

---

## 9. CORE DOMAIN MODULES — REQUIRED COVERAGE

For each module below, implement per the Engineering Philosophy (§5), document per Traceability (§7), and flag gaps per Anti-Hallucination Directives (§6). Each module description includes required behavior, key edge cases, and explicitly known unknowns.

### 9.1 Authentication, Authorization, RBAC
- JWT access tokens (short-lived) + rotating refresh tokens (long-lived, stored hashed, revocable).
- Roles must at minimum distinguish: Customer, Delivery Partner, Picker/Packer (Dark Store Staff), Store Manager, Procurement Officer, Admin/Super Admin. **DECISION REQUIRED:** exact permission matrix per role beyond these obvious boundaries (e.g., can a Store Manager edit global pricing?) is not specified — implement a permissions table/seed that is explicit and editable, defaulting to least-privilege, and flag it for business sign-off.
- Passwords hashed with a strong adaptive algorithm (bcrypt/argon2). OTP-based login/verification for customers and delivery handover (see 9.7) must be rate-limited and expire.
- Every authenticated request must be traceable to a user id and role in logs.

### 9.2 Catalog & Pricing
- Product, category, and store-specific product-availability models (a product may exist globally but be enabled/disabled/priced per dark store).
- Pricing engine: base price, store-level price override, discount rules, coupon codes. **DECISION REQUIRED:** exact discount stacking rules (can a coupon combine with a product discount?) are not specified — implement pricing calculation as a single deterministic, testable "price resolution" function with an explicit precedence order documented in code, defaulting to "only one discount source applies, most favorable to margin protection unless business specifies otherwise," and flag for business sign-off.

### 9.3 Inventory Engine
This is a financially and operationally critical module — treat it as the system of record.
- **Inventory Ledger**: every stock movement (goods receipt, sale, reservation, release, return, audit adjustment, damage/write-off) is an immutable ledger entry. Current stock is always a derived/materialized sum, never directly mutated.
- **Inventory Reservation**: when a customer places an order, stock must be reserved atomically (DB transaction / row-level locking) to prevent overselling across concurrent orders. Reservations expire if checkout/payment isn't completed within a defined window (**DECISION REQUIRED:** exact reservation TTL not specified — implement as a configurable env value, default conservatively, e.g. 10 minutes, flag for business sign-off).
- **Stock Audits**: support manual cycle counts with variance reporting against the ledger; variances must themselves create ledger adjustment entries, never silent overwrites.
- All inventory-affecting operations must run inside a database transaction with appropriate isolation level to prevent race conditions on concurrent checkouts for the same SKU/store.

### 9.4 Procurement & Warehouse
- Suppliers, Purchase Orders (draft → sent → partially received → fully received → closed), Goods Receipt Notes that reconcile against POs and generate inventory ledger entries.
- Discrepancy handling (received quantity ≠ ordered quantity, damaged goods) must be explicit workflow states, not silently reconciled.
- **DECISION REQUIRED:** approval thresholds/workflow for purchase orders (e.g., does a PO above a certain value need secondary approval?) are not specified — implement a single-approval default and flag for business sign-off.

### 9.5 Orders, Checkout, Payments
- Cart → address selection → delivery slot/ETA (derived from dark-store serviceability radius via Google Maps) → payment → order confirmation.
- Order state machine: `created → payment_pending → confirmed → picking → packed → out_for_delivery → delivered → (returned/refunded)` plus a `cancelled` branch reachable from pre-dispatch states only.
- Payment integration: **DECISION REQUIRED.** No specific payment gateway (Razorpay, Stripe, PayU, etc.) was confirmed. Do not invent one. Implement a `PaymentProvider` interface (create order/intent, verify webhook signature, handle success/failure/refund callbacks) with a mocked/sandbox implementation behind a feature flag, and clearly flag that a real gateway integration requires business/compliance decision and credentials before production launch.
- Webhook handling must be idempotent (dedupe by provider event id) and must verify signatures before trusting payloads.
- Refunds must always be tied to a specific order + payment transaction and produce both a financial ledger entry and, where stock is restored, an inventory ledger entry.

### 9.6 Delivery Management
- Delivery partner assignment, route/ETA display via Google Maps, live location updates via Socket.io.
- **OTP verification at handover**: an OTP is generated at dispatch and must be entered by the delivery partner (or shown to customer, confirm exact flow is **DECISION REQUIRED** — not specified which party enters it) to mark delivery complete. Implement OTP entry by the delivery partner as the conservative default (prevents delivery partner from marking undelivered orders as delivered without customer confirmation) and flag for business sign-off.
- Returns: initiated by customer within a policy window (**DECISION REQUIRED:** exact return window/eligibility rules not specified — implement as configurable, default conservative, flag for sign-off), reconciled back into inventory ledger only after physical return confirmation, never automatically.

### 9.7 Notifications
- Transactional notifications (order confirmed, out for delivery, delivered, refund issued) via at least one channel. **DECISION REQUIRED:** exact channels (SMS/email/push/WhatsApp) and provider are not specified — implement a `NotificationProvider` interface with a console/log-based implementation as the safe default, and flag that a real provider needs selection and credentials.

### 9.8 Analytics & Reporting
- Store-level and platform-level dashboards: sales, inventory turnover, order fulfillment SLAs, delivery performance, procurement spend.
- Build as read-optimized queries/materialized views over the ledger and order tables — never let reporting queries run ad hoc heavy joins against live transactional tables without pagination/limits.

### 9.9 Store Management & Multi-Store Architecture
- All catalog, inventory, pricing, and order data must be scoped by `storeId` (dark store) from day one, even though only one operator organization is assumed. This is a DERIVED requirement: since JAGMART is explicitly multi-store and hyperlocal, every core table needs a store scope to avoid a costly later migration.

---

## 10. CROSS-CUTTING TECHNICAL REQUIREMENTS

For each of the following, implement, document why it exists, how it's implemented, relevant edge cases/failure scenarios, rollback strategy, and security/performance/scalability considerations (per §7):

- **Database design & Prisma standards**: explicit schema with enums for state machines, foreign keys enforced, soft-deletes only where audit history matters (e.g., never hard-delete ledger entries), migrations checked into source control.
- **DTOs & Validation**: Zod schemas shared where practical; NestJS `class-validator`/`class-transformer` or Zod-based pipes at API boundary; never trust client input for prices, stock, or totals — always recompute server-side.
- **Transactions & concurrency**: explicit use of Prisma `$transaction` with appropriate isolation for inventory and payment operations; document race conditions considered and how they're prevented (row locks, unique constraints, optimistic concurrency where appropriate).
- **Search architecture**: Postgres full-text search (or trigram) for catalog search in this phase; document as the confirmed baseline, with Elasticsearch/Meilisearch explicitly OUT OF SCOPE unless later requested.
- **Logging, audit trails, observability**: structured logging (e.g., pino), correlation/request IDs, audit log table for sensitive actions (price changes, refunds, permission changes), and a documented (not necessarily implemented-from-scratch) approach to metrics/health checks suitable for a single-VPS deployment (e.g., PM2 built-in monitoring, a `/health` endpoint).
- **Error handling**: centralized NestJS exception filters, consistent API error shape, no leaking of stack traces/internal details to clients in production.
- **Testing strategy**: unit tests for business logic (especially pricing, inventory, order state machine), integration tests for API endpoints touching the database, and a documented (even if partially deferred) end-to-end testing approach for critical checkout/delivery flows.
- **CI/CD & Git workflow**: GitHub Actions pipeline (lint → typecheck → test → build) on PRs; branch protection assumptions documented; deployment job that builds and deploys to the VPS via SSH/PM2 reload on merge to main, gated behind manual approval for production.
- **VPS deployment, Nginx, PM2**: Nginx reverse-proxying to Next.js and NestJS processes managed by PM2 in cluster mode where safe; PM2 ecosystem file checked into the repo; documented deployment runbook.
- **Environment management**: `.env` per environment, never committed; documented required variables per module (esp. payment/notification provider stubs).
- **Backup strategy**: documented PostgreSQL backup approach (e.g., scheduled `pg_dump` + rotation) appropriate for a single-VPS deployment — **DECISION REQUIRED** on retention policy/offsite storage, flag for business sign-off since no offsite storage service is confirmed.
- **Documentation & coding standards**: module-level README with the traceability note from §7; consistent TypeScript/ESLint/Prettier configuration across the monorepo.
- **UI/UX standards & accessibility**: consistent design tokens via Tailwind config and shadcn/ui theme, keyboard navigability, semantic HTML, WCAG AA color contrast as a baseline target.
- **Performance optimization**: pagination everywhere, indexed foreign keys and common filter columns, avoidance of N+1 queries via Prisma `include`/batching.
- **Security hardening**: input validation everywhere, rate limiting on auth/OTP endpoints, helmet-equivalent HTTP headers, CORS locked to known origins, secrets never logged, dependency vulnerability scanning in CI.
- **Monitoring**: minimum viable uptime/health monitoring suitable for a single VPS; anything beyond that (APM, external monitoring SaaS) is **DECISION REQUIRED**.

---

## 11. ACCEPTANCE CRITERIA & DEFINITION OF DONE

A module is considered done only when:
1. It is scoped correctly by `storeId` where applicable.
2. All money- and stock-mutating operations happen inside transactions with race-condition protection.
3. All external inputs are validated server-side; nothing trusts client-computed totals or stock.
4. Every DECISION REQUIRED item touched by the module is explicitly flagged in code and documentation, not silently resolved.
5. Unit tests exist for its core business logic, and they pass.
6. The module's README contains the traceability note from §7.
7. It is reachable only through role-appropriate RBAC-gated routes.
8. It degrades safely on failure (clear error surfaced, no partial/inconsistent state left in the database).
9. It runs correctly on the confirmed stack (Node/NestJS/Prisma/Postgres/Redis/BullMQ/Next.js) with no undeclared dependency on a managed cloud service.

---

## 12. OUT OF SCOPE FOR THIS BUILD PHASE

Do not implement working logic for the following. You may leave clean architectural extension points (interfaces, module boundaries) where natural, but no functioning business logic:

- Multi-seller marketplace functionality
- Franchise management/operations
- Subscription commerce (recurring orders/billing)
- AI-based product recommendations
- Kubernetes/managed-cloud infrastructure of any kind
- Any specific payment gateway integration beyond the `PaymentProvider` interface + sandbox stub
- Any specific SMS/email/push provider integration beyond the `NotificationProvider` interface + log stub
- Elasticsearch/Meilisearch-based search
- Offsite backup infrastructure

---

## 13. OPEN DECISIONS REQUIRING HUMAN SIGN-OFF (SUMMARY)

Before this system is considered production-ready, a human stakeholder must resolve:
1. Full RBAC permission matrix per role (§9.1)
2. Discount/coupon stacking precedence rules (§9.2)
3. Inventory reservation TTL (§9.3)
4. Purchase order approval workflow/thresholds (§9.4)
5. Payment gateway selection and credentials (§9.5)
6. OTP-at-handover exact flow confirmation (§9.6)
7. Return policy window/eligibility rules (§9.6)
8. Notification channel(s) and provider selection (§9.7)
9. Backup retention policy and offsite storage decision (§10)
10. Monitoring/APM tooling beyond baseline health checks (§10)

Until these are resolved, the corresponding modules must ship with conservative safe defaults and clearly marked `DECISION REQUIRED` flags — never with invented business rules presented as final.

---

## 14. FINAL INSTRUCTION TO ANTIGRAVITY

Build JAGMART strictly according to this specification. Where this document is explicit, follow it exactly — do not "improve" on confirmed technology or architecture choices. Where this document flags a gap, implement the safe conservative default, document it, and stop short of inventing business logic. Prioritize correctness, security, and maintainability over speed of generation. Produce real, working, tested code organized as described in §8–§10, with the traceability documentation described in §7, and surface every open decision from §13 clearly rather than resolving it silently.
