# SmartWorld — English Learning Management Platform

**SmartWorld** is an English Learning Management Platform with a **C# ASP.NET Core Web API (.NET 10)** backend built on **Clean Architecture** (PostgreSQL + Entity Framework Core) and a **React + TypeScript + Vite + Tailwind CSS** frontend.

## Project Structure

```text
SmartWorld/
├── backend/
│   ├── SmartWorld.sln
│   ├── src/
│   │   ├── SmartWorld.Domain/          # Entities, enums, base abstractions, domain exceptions
│   │   ├── SmartWorld.Application/     # DTOs, service interfaces, validators, ApiResponse/Pagination
│   │   ├── SmartWorld.Infrastructure/  # AppDbContext, EF Core configurations, Migrations/, Identity, JWT,
│   │   │                               # services, IdentitySeeder
│   │   └── SmartWorld.WebAPI/          # Controllers, middleware, Program.cs, appsettings*.json (startup project)
│   ├── Dockerfile
│   └── .dockerignore
├── frontend/
│   ├── src/
│   │   ├── components/                 # UI design system, layout (AppShell, ProtectedRoute), record tables
│   │   ├── context/                    # Auth (JWT + refresh), Theme, Language (EN/RU/TJ), Toast, ExerciseGuard
│   │   ├── lib/                        # Axios client + typed API, i18n, formatters, useApi hook
│   │   ├── pages/                      # Auth, Student, Teacher, Admin, SuperAdmin, shared Profile pages
│   │   └── types/                      # TypeScript API types
│   ├── index.html
│   ├── package.json, package-lock.json
│   ├── vite.config.ts                  # HTTPS dev server on :5173, proxies /api to the backend
│   ├── tsconfig.json, tsconfig.app.json, tsconfig.node.json
│   └── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

- .NET SDK 10
- Node.js 20+ and npm
- PostgreSQL (local default: `localhost:5432`, database `smartworld_db`)
- Optional, for migrations by hand: `dotnet tool install --global dotnet-ef`

## Running Locally

All commands below are run from the repository root unless a `cd` is shown.

The app runs over **HTTPS** locally. Both the API and the Vite dev server use the ASP.NET Core development
certificate. Trust it once per machine (Windows asks you to confirm):

```bash
dotnet dev-certs https --trust
```

### 1. Backend (ASP.NET Core Web API)

1. Set your PostgreSQL connection in `backend/src/SmartWorld.WebAPI/appsettings.json`
   (`ConnectionStrings:DefaultConnection`) or override it with an environment variable (see below).
2. Start the API:
   ```bash
   dotnet run --project backend/src/SmartWorld.WebAPI
   ```
   - API: `https://localhost:7067` · Swagger UI: `https://localhost:7067/swagger` · health check: `GET /api/health`
   - Plain `http://localhost:5008` still listens and redirects to HTTPS. To run HTTP only, add `--launch-profile http`.
   - On startup the API creates the database if needed, applies pending EF Core migrations, and creates
     **one** SuperAdmin account and nothing else (no demo data). If a SuperAdmin already exists, nothing is created.
3. Build the whole solution:
   ```bash
   cd backend
   dotnet build
   ```

#### EF Core migrations

Migrations live in `backend/src/SmartWorld.Infrastructure/Migrations/`; the startup project is `SmartWorld.WebAPI`.
Run from `backend/`:

```bash
cd backend
dotnet ef migrations add <Name> --project src/SmartWorld.Infrastructure --startup-project src/SmartWorld.WebAPI
dotnet ef database update      --project src/SmartWorld.Infrastructure --startup-project src/SmartWorld.WebAPI
```

#### Backend configuration

Backend settings live in `appsettings.json` / `appsettings.Development.json` under
`backend/src/SmartWorld.WebAPI/`. Any setting can be overridden with an environment variable
(use `__` for nesting), which is how secrets should be provided outside development:

| Setting | Environment variable |
|---|---|
| PostgreSQL connection string | `ConnectionStrings__DefaultConnection` |
| JWT signing key (min. 32 chars) | `Jwt__Key` |
| SuperAdmin email | `Seed__SuperAdmin__Email` |
| SuperAdmin password | `Seed__SuperAdmin__Password` |
| Allowed CORS origins | `Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1`, … |

#### Docker (backend)

```bash
docker build -t smartworld-api ./backend
docker run -p 8080:8080 -e ConnectionStrings__DefaultConnection="Host=...;Database=smartworld_db;Username=...;Password=..." \
  -e Seed__SuperAdmin__Password="..." smartworld-api
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev        # https://localhost:5173, proxies /api/* to https://localhost:7067
                   # (first run exports the dev certificate to frontend/.cert/, which is git-ignored)
npm run build      # type-check + production build into frontend/dist/
```

#### Frontend configuration

Copy `frontend/.env.example` to `frontend/.env` to change the defaults (`.env` files are git-ignored):

| Variable | Default | Used for |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Base URL the browser app calls |
| `VITE_BACKEND_URL` | `https://localhost:7067` | Target of the Vite dev-server `/api` proxy |

## Roles

- **SuperAdmin** (exactly one, seeded): creates, edits and deletes Admins; branches; system overview.
- **Admin**: manages Students, Teachers, Courses (with lessons) and Groups.
- **Teacher**: adds/removes students in own groups, views their profiles, creates exercises per CEFR level
  (questions in Russian/Tajik, the student types the English answer).
- **Student**: sees only own courses, lessons, exercises and real progress.

All permissions are enforced by the API, not only by the UI.

## Status

- [x] Authentication & authorization (Identity + JWT + refresh-token rotation, four roles)
- [x] Users, groups, courses, lessons, exercises and progress with real data only
- [ ] Write workflows for schedules, attendance, homework, exams, payments, expenses and messages
      (currently read-only lists, empty until data exists)
