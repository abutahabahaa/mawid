# Mawid (موعد) — Framework-based Cloud Appointment Management

Mawid is a cloud web application that lets clinics and small service centers in Gaza manage
appointments online instead of by phone and paper. Clients book free time slots, providers
manage their working hours and confirm visits, and the system issues invoices automatically.

- **Course:** Software Development Frameworks (SDEV 3308 / MOBC 4314), IUG, 2026/2027
- **Backend framework:** NestJS 12 (Node.js 24, TypeScript)
- **Frontend framework:** Next.js 16 (App Router, React 19)
- **SQL:** PostgreSQL (TypeORM) · **NoSQL:** MongoDB (Mongoose)
- **Cloud services:** Resend (e-mail, *send*) · Aladhan API (Hijri calendar, *retrieve*)

| Live app | API health | Demo video |
|---|---|---|
| `https://<your-app>.vercel.app` | `https://<your-api>.onrender.com/api/health` | `<video link>` |

## Demo accounts

All passwords: `Password123`

| Role | E-mail |
|---|---|
| Administrator | `admin@mawid.ps` |
| Provider (doctor) | `sara@mawid.ps`, `omar@mawid.ps`, `lina@mawid.ps` |
| Client | `ahmad@example.com`, `mona@example.com`, … |

Demo data (services, people) is in Arabic. Notifications, e-mails and the invoice PDF are Arabic-first; the UI switches between Arabic and English.

## Repository structure

```
mawid/
├── backend/                 NestJS API
│   ├── src/
│   │   ├── main.ts          bootstrap (listen, optional demo seed)
│   │   ├── setup-app.ts     global prefix /api, CORS, ValidationPipe
│   │   ├── app.module.ts    composition root: modules + global guards/interceptors/filter + middleware
│   │   ├── config/          typed configuration + env validation
│   │   ├── database/        SQL module, MongoDB module, seed script
│   │   ├── common/          cross-cutting code: decorators, guards, middleware, filters, interceptors, utils
│   │   └── modules/         feature modules (auth, users, catalog, schedules, appointments, invoices,
│   │                        dashboard, notifications, preferences, audit, integrations)
│   └── test/                e2e tests, in-memory MongoDB fake for tests
├── frontend/                Next.js client
│   └── src/
│       ├── proxy.ts         Next.js Proxy (formerly middleware): redirects visitors without a session
│       ├── app/             routes (App Router). (app)/ = signed-in pages sharing the AppShell layout
│       ├── components/      reusable UI: AppShell, DataTable, Pagination, Modal, ConfirmDialog, Toast, …
│       ├── context/         shared state: AuthContext, PreferencesContext
│       ├── hooks/           custom hooks: useApi, useListQuery, useDebounce
│       └── lib/             API client, i18n dictionaries, validation schemas, formatters, types
├── samples/                 CSV files to try the bulk-import features
└── render.yaml              Render blueprint for the API
```

## Where each requirement is implemented

### Functional requirements

| # | Requirement | Implementation |
|---|---|---|
| 1 | Domain, problem, users | Appointment management for clinics; roles admin / provider / client |
| 2 | Authentication + 3 roles enforced on the server | `modules/auth/*`, `common/guards/jwt-auth.guard.ts`, `common/guards/roles.guard.ts`, `@Roles()` on controllers |
| 3 | 7+ navigation modules | Dashboard, Appointments, Book, Services, Working hours, Invoices, Users, Notifications, Activity log, Profile (`frontend/src/components/AppShell.tsx`) |
| 4 | CRUD | Services, Users, Appointments, Invoices, Schedules, Preferences; quick-add client from the booking screen (`POST /api/users/clients`, temporary password e-mailed) |
| 5 | SQL + NoSQL | PostgreSQL: users, services, provider_services, availabilities, appointments, invoices. MongoDB: audit_logs, notifications, user_preferences |
| 6 | Advanced / bulk operations | CSV import of services and appointments with dry-run preview + confirm (`catalog.service.ts → bulkImport`, `appointments.service.ts → bulkImport`); bulk cancel (`bulkCancel`) |
| 7 | Business process | Free-slot calculation (`appointments/domain/slot-calculator.ts`) + Eid closure rule (`domain/holidays.ts`); completing an appointment creates and stores an invoice (`invoices.service.ts`) |
| 8 | Search, filter, sort, pagination | `common/dto/pagination-query.dto.ts`, every `findAll`, frontend `useListQuery` + `DataTable` + `Pagination` |
| 9 | 2 cloud integrations | Send: `integrations/email/resend-email.sender.ts`. Retrieve: `integrations/calendar/aladhan-calendar.provider.ts` (Hijri date in booking, booking closed on Eid days) |
| 10 | Mobile layout | `globals.css` media queries (tables → cards, drawer navigation, bottom-sheet dialogs), `AppShell.module.css` |
| 11 | Dashboard | `modules/dashboard/dashboard.service.ts`, `app/(app)/dashboard/page.tsx` (Recharts) |
| 12 | Client + server validation | zod schemas `lib/validation.ts` + class-validator DTOs + global `ValidationPipe`; toasts for success/error |
| 13 | Profile + 3+ customizations | Theme, language/direction, text size, rows per page, e-mail notifications (`PreferencesContext.tsx`, `modules/preferences`) |
| 14 | Account recovery & security | Forgot / reset password with one-time e-mailed link (`/auth/forgot-password`, `/auth/reset-password`, token stored as SHA-256 hash); forced change of staff-issued temporary passwords (`PasswordChangeGuard`); login rate limiting |
| 15 | Scheduled task | 24-hour appointment reminder e-mails every 30 minutes (`appointments/reminders.service.ts`, `@nestjs/schedule` `@Cron`) |
| 16 | Installable app (PWA) | `app/manifest.ts`, `public/sw.js` (offline page, never caches API data), PNG icons, "Install the app" card in Profile (`useInstallPrompt`) |

### Framework capabilities

| Capability | Where |
|---|---|
| Architecture & structure | Nest feature modules (controller → service → repository/model), `common/` for cross-cutting code; Next App Router route groups |
| Routing & request lifecycle | Controllers with decorators; dynamic routes `GET /api/appointments/:id` + `ParseIntPipe`; frontend `/appointments/[id]`, `/invoices/[id]` |
| Reusable components & layouts | `AppShell`, `DataTable`, `Pagination`, `Modal`, `ConfirmDialog`, `CsvImportDialog`, `FormField`, `StatusBadge`, `(app)/layout.tsx` |
| State management | Local: `useState` in pages, `useListQuery`. Shared: `AuthContext`, `PreferencesContext`, `ToastProvider` |
| Forms & validation | react-hook-form + zod (client), class-validator DTOs (server) |
| Data access abstraction | TypeORM repositories (`@InjectRepository`), Mongoose models (`@InjectModel`) — no SQL in controllers |
| API development | REST endpoints with proper verbs and status codes (201, 400, 401, 403, 404, 409), envelope `{ success, data, meta }` |
| Scheduling | `ScheduleModule.forRoot()` + `@Cron(EVERY_30_MINUTES)` reminder job |
| Middleware / pipeline | `RequestLoggerMiddleware`, `ThrottlerGuard` (rate limit), `JwtAuthGuard`, `RolesGuard`, `PasswordChangeGuard`, `AuditInterceptor`, `TransformResponseInterceptor`, `AllExceptionsFilter`; Next.js `proxy.ts` |
| Dependencies & configuration | `package.json` + `package-lock.json`; `.env.example`; `@nestjs/config` with validation |
| IoC & DI | Constructor injection everywhere; interfaces `EmailSender` and `CalendarProvider` bound with tokens in `integrations.module.ts` (`useFactory`) |
| Error handling & logging | `AllExceptionsFilter`, Nest `Logger`, request ids, fallbacks for external services, UI toasts |
| Testing | Unit: `*.spec.ts` (slot calculator, invoice calculator, roles guard, notifications with mocked e-mail). E2E: `test/app.e2e-spec.ts` (real PostgreSQL) |
| Extension without modifying core | Custom decorators (`@Roles`, `@Public`, `@CurrentUser`, `@Audit`), custom guards, interceptors, exception filter, middleware, adapters (ports & adapters), custom React hooks, CSS-variable themes |

## Run locally

Requirements: **Node.js 24**, PostgreSQL, MongoDB (local or free MongoDB Atlas cluster).

```bash
# 1) API
cd backend
cp .env.example .env          # edit DATABASE_URL, MONGO_URI, JWT_SECRET
npm install
npm run seed                  # demo data (once)
# npm run seed:reset          # ⚠ deletes ALL data, then inserts the demo data again
npm run start:dev             # http://localhost:4000/api/health

# 2) Web client (new terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3000
```

## Tests

```bash
cd backend
npm test                      # 20 unit tests
npm run test:e2e              # 22 API tests (needs an empty PostgreSQL test database in DATABASE_URL)
```

## Deployment

| Part | Service |
|---|---|
| API | Render (Web Service, `render.yaml`) |
| Web client | Vercel (root directory `frontend`) |
| PostgreSQL | Neon (free) |
| MongoDB | MongoDB Atlas M0 (free) |
| E-mail | Resend (free tier) |

Step-by-step instructions (Arabic): [`docs/GUIDE-AR.md`](docs/GUIDE-AR.md).
