# SmartWorld — English Learning Management Platform

**SmartWorld** is an original, modern English Learning Management Platform built with **Clean Architecture** on **C# ASP.NET Core Web API (.NET 10)**, **PostgreSQL**, **Entity Framework Core**, and a **React + TypeScript + Vite + Tailwind CSS** frontend located in the root solution directory.

## Project Structure

```text
SmartWorld/
├── SmartWorld.sln
├── SmartWorld.Domain/           # Pure entities, enums, base abstractions, domain exceptions
├── SmartWorld.Application/      # DTOs, independent interfaces, validators, common ApiResponse/Pagination
├── SmartWorld.Infrastructure/   # AppDbContext, EF Core Fluent API configurations, Identity, JWT, IdentitySeeder
├── SmartWorld.WebAPI/           # Controllers (Auth, Health), GlobalExceptionMiddleware, Swagger ("SmartWorld API")
├── src/                         # React + TypeScript + Vite + Tailwind CSS frontend
│   ├── components/              # Reusable UI design system & AppShell/ProtectedRoute
│   ├── context/                 # AuthContext (JWT + Refresh), ThemeContext (Light/Dark), LanguageContext (EN/RU/TJ), ToastContext
│   ├── lib/                     # Axios JWT interceptor, i18n dictionary, formatters
│   ├── pages/                   # Auth, Student, Teacher, Admin, SuperAdmin, Shared Profile pages
│   └── types/                   # TypeScript domain & API interfaces
├── package.json
├── vite.config.ts               # Proxies /api to SmartWorld.WebAPI
└── README.md
```

## Phase Progress

- [x] **Phase 1 — Project Setup & Database Design**: Solution structure, 30 Domain entities, 11 enums, domain exceptions, `AppDbContext`, 32 EF Core configurations, PostgreSQL connection, Global Exception Middleware, Swagger (`SmartWorld API`), and `InitialCreate` migration.
- [x] **Phase 2 — Authentication & Authorization**: ASP.NET Core Identity + JWT Bearer + Refresh Token rotation (`AuthController`, `AuthService`, `TokenService`, `RefreshTokenRepository`), Role policies (`SuperAdmin`, `Admin`, `Teacher`, `Student`), and `IdentitySeeder`.
- [x] **SmartWorld Frontend (Role-Based SaaS Workspace)**: Complete React + TypeScript + Vite + Tailwind CSS application integrated with `SmartWorld.WebAPI` (`/api/auth/*`, `/api/health`) and full role-based dashboards & workflows for Student, Teacher, Admin, and SuperAdmin (including Light/Dark theme and EN/RU/TJ localization).
- [x] **Users, Groups, Courses, Lessons, Exercises & Progress**: role-scoped controllers (SuperAdmin, Admin, Teacher, Student) with real data only.
- [ ] **Write workflows for schedules, attendance, homework, exams, payments, expenses, messages**: currently read-only lists (empty until data exists).

## Running Locally

### 1. Backend (ASP.NET Core Web API + PostgreSQL)

1. Update `ConnectionStrings:DefaultConnection` in `SmartWorld.WebAPI/appsettings.json` (or via `dotnet user-secrets`) with your local PostgreSQL credentials.
2. Apply EF Core migrations:
   ```bash
   dotnet ef database update --project SmartWorld.Infrastructure --startup-project SmartWorld.WebAPI
   ```
3. Start the API:
   ```bash
   dotnet run --project SmartWorld.WebAPI
   ```
   - API runs on `http://localhost:5008` (and `https://localhost:7067`).
   - Swagger UI is available at `http://localhost:5008/swagger` (**SmartWorld API Documentation**).
   - On startup the API applies migrations and creates **one** SuperAdmin account and nothing else (no demo data).
     Credentials come from configuration: `Seed:SuperAdmin:Email` (appsettings.json) and `Seed:SuperAdmin:Password`
     (appsettings.Development.json in development; use the environment variables `Seed__SuperAdmin__Email` /
     `Seed__SuperAdmin__Password` elsewhere). If a SuperAdmin already exists, nothing is created.
   - Roles: SuperAdmin manages Admins; Admin manages Students, Teachers, Courses (with lessons) and Groups;
     Teacher manages students in own groups and creates exercises per CEFR level (RU/TJ prompts, typed English answers);
     Student sees only own courses, lessons, exercises and progress. All checks are enforced by the API.

### 2. Frontend (React + TypeScript + Vite + Tailwind CSS)

```bash
npm install
npm run dev
```
- Frontend runs on `http://localhost:5173` and proxies `/api/*` to `http://localhost:5008`.
- Production build check:
  ```bash
  npm run build
  ```
