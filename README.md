# JobOrbit — Job Board & Placement Portal

A Job Board & Placement Portal with a React frontend and a Spring Boot + MySQL backend.

Stack: **React 18 · React Router 6 · Vite · CSS** · **Java 17+ · Spring Boot 4.1 · Maven · MySQL 8 · Flyway** · tested with Vitest + React Testing Library and JUnit.

## Run

Requirements: JDK 17+, Maven 3.9+, MySQL 8, Node.js 18+.

```bash
# Terminal 1: backend on http://localhost:8080
cd backend
export DB_USERNAME=root DB_PASSWORD=your-mysql-password   # PowerShell: $env:DB_PASSWORD="..."
mvn spring-boot:run

# Terminal 2: frontend on http://localhost:5173 (proxies /api to the backend)
npm install
npm run dev
```

The backend creates the `joborbit` database, its tables and the demo data on first start.

```bash
npm test                  # frontend tests (use a fake API, no backend needed)
cd backend && mvn test    # backend tests (in-memory H2, no MySQL needed)
```

| Backend variable | Default | Purpose |
| --- | --- | --- |
| `DB_URL` | local `joborbit` database | JDBC URL |
| `DB_USERNAME` / `DB_PASSWORD` | `root` / empty | MySQL login |
| `UPLOAD_DIR` | `./uploads` | where resume files are stored (back this up) |
| `COOKIE_SECURE` | `false` | set `true` behind HTTPS |
| `FLYWAY_LOCATIONS` | schema + demo data | set `classpath:db/migration` to skip demo data (only on an empty database) |
| `APP_ZONE` | `Asia/Kolkata` | time zone for application deadlines |

## Demo accounts

- Applicant: `applicant@example.com` / `applicant123`
- Recruiter: `recruiter@example.com` / `recruiter123`

## Architecture

- `src/api/client.js`: the only place the frontend calls the backend (session cookie + CSRF header)
- `src/context/`: `AuthContext` (session) and `DataContext` (server data and mutations)
- `src/utils/`, `src/hooks/`, `src/components/`, `src/pages/`: logic, hooks, UI and routes
- `src/test/`: fixtures, fake API and render helper
- `backend/src/main/java/com/joborbit/`: `web` (REST), `service` (rules, resume files), `domain`, `repo`, `config` (security)
- `backend/src/main/resources/db/`: schema (`migration`) and demo data (`demo`)

---

## Testing (Lectures 73–78, 79–84)

Tests use **Vitest**, which has a Jest-compatible API (`describe`, `it`, `expect`, `vi.fn()` ≈ `jest.fn()`) and shares Vite's config, so no Babel/Jest setup is needed. Component tests use **React Testing Library** + `user-event`, which query the page the way a user perceives it (by role, label, text) rather than by implementation details.

Frontend tests are in three layers:

| Layer | Files | What is covered |
| --- | --- | --- |
| **Unit** | `utils/__tests__/*`, `hooks/__tests__/*` | filtering/sorting/pagination/recommendations, status-transition rules, every validator, API client (CSRF, errors), CTC/date formatting, `useDebounce` with fake timers |
| **Component (UI)** | `components/__tests__/*` | StatCard, StatusBadge, EmptyState, ProfileCompletion, ApplicationTracker, JobCard, Pagination, Modal (Esc / backdrop / ×), Filters (incl. debounced input), ErrorBoundary, ProtectedRoute, RoleRoute |
| **Integration** | `pages/__tests__/*` | **Dashboard component set** (Applicant + Recruiter dashboards, with stats derived from the seed data), full `<App />` routing & guards, login flow incl. "return to the page you wanted", job board URL filters + pagination + save-job, recruiter status pipeline, Register form, Apply-for-job form with resume validation |

Tests never call a real backend: `src/test/setup.js` gives every test a fresh in-memory fake API.

## Performance optimisation (Lectures 73–78)

| Technique | Where |
| --- | --- |
| **Code splitting / lazy loading** — `React.lazy` + `Suspense` | `App.jsx`: 16 pages load on demand; Home + 404 stay eager so first paint never waits on a second request |
| **Vendor chunking** for long-term caching | `vite.config.js` → `react-vendor`, `router`, app code are separate files |
| **`React.memo`** on pure components | JobCard, StatCard, StatusBadge, Pagination, ApplicationTracker, ProfileCompletion, EmptyState, Filters |
| **`useMemo`** for derived data | dashboards, Jobs (filter + paginate), Filters option lists, JobCard CTC label |
| **`useCallback`** for stable handler identities | Jobs (`updateParam`, `setPage`, `clearFilters`), AuthContext (`login`, `logout`, …), DataContext |
| **Debounced input** | Role filter waits `VITE_SEARCH_DEBOUNCE_MS` (400ms) after typing stops before updating the URL/results |
| **Image optimisation** | hero image 1.8 MB PNG → 167 KB WebP via `<picture>` (PNG fallback); below-the-fold image `loading="lazy"`; explicit `width`/`height` prevent layout shift |

**Measured (production build):**

| | Before | After |
| --- | --- | --- |
| JS shipped for first page | 1 file, 269 kB (78 kB gzip) | app 45 kB + react-vendor 143 kB + router 23 kB; every other page 1–7 kB, fetched on demand |
| Hero image | 1,839 KB | 167 KB (−91%) |

Be precise when presenting this: React itself is ~143 kB of the JS, so splitting pages doesn't make the *first* load dramatically smaller — the big win there is the image. What splitting buys is that page code is only downloaded when visited, and the vendor chunks stay cached across redeploys.

## Understanding re-renders (Lectures 79–84)

A component re-renders when **its state changes, its parent re-renders, or a context it reads changes**. Notes on how that's handled here:

- **Context value identity.** `AuthProvider`/`DataProvider` wrap their value in `useMemo`; for that to be useful, every function in it must be stable. The auth functions are now `useCallback`s — previously the memo was keyed only on `user`, so it silently captured stale functions.
- **`useMemo` is only useful if its dependencies are stable.** Both dashboards had memos depending on arrays rebuilt on every render (`myJobIds`, `appliedJobIds`), so they recomputed every time. Fixed by deriving them inside the memo.
- **`React.memo` only helps if props are stable.** That's why `Jobs.jsx` passes `useCallback` handlers into the memoized `Filters`/`Pagination`.
- **Derive, don't duplicate.** Job filters live in the URL (`useSearchParams`), not in extra state, so there's nothing to keep in sync.

## Production best practices (Lectures 79–84)

- **`ErrorBoundary`** around all routes — a crash (or a failed chunk download) shows a recovery screen instead of a blank page; navigating away resets it.
- **Accessibility:** skip-to-content link, visible `:focus-visible` outlines, `aria-current` on pagination, labelled search/status controls, keyboard-operable candidate rows, per-route `document.title`, `prefers-reduced-motion` support.
- **Declarative redirects** (`<Navigate>`) instead of calling `navigate()` during render.
- **No dev tooling in `dependencies`** — Vite and its plugin moved to `devDependencies`.
- **Route-guard single helper** — 11 copy-pasted `ProtectedRoute > RoleRoute` blocks became one `guard(role, page)` function.

## Environment variables & production config

Only variables prefixed `VITE_` reach the browser, and **everything in a Vite bundle is public — never put secrets in them.**

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_APP_NAME` | `JobOrbit` | Brand name (navbar, footer, tab title) |
| `VITE_APP_ENV` | mode | `development` / `production` label |
| `VITE_SUPPORT_EMAIL` | `support@joborbit.example` | Footer contact link |
| `VITE_SEARCH_DEBOUNCE_MS` | `400` | Debounce delay for text filters |

Files: `.env.example` (committed template) → copy to `.env.local` for personal overrides (git-ignored). `.env.development` / `.env.production` hold per-mode values and are loaded automatically by Vite. Read them via `src/config/env.js`, never `import.meta.env` directly.

## Build & deployment (Lectures 79–84)

The app is a single-page app using `BrowserRouter`, so the host **must** serve `index.html` for every unknown path (otherwise refreshing `/jobs/j3` gives a 404). Both config files already do this.

Vercel and Netlify host **only the frontend**. Run the backend (a long-running Java process with a persistent disk) and MySQL elsewhere, then add an `/api/*` rewrite to the backend **above** the SPA catch-all in `vercel.json` or `netlify.toml`, so the browser still sees one origin. For production set `COOKIE_SECURE=true`, do not load the demo data (its passwords are public), and add rate limiting on login.

**Vercel**

1. Push the project to GitHub.
2. vercel.com → *Add New → Project* → import the repo. Framework is auto-detected (Vite); `vercel.json` sets build command, output dir (`dist`), SPA rewrite, immutable caching for `/assets/*` and basic security headers.
3. *Settings → Environment Variables*: add any `VITE_*` values you want to override. Deploy.

**Netlify**

1. Push to GitHub → app.netlify.com → *Add new site → Import an existing project*.
2. `netlify.toml` supplies `npm run build`, publish dir `dist`, the SPA redirect (`/* → /index.html`, status 200) and caching headers.
3. *Site settings → Environment variables* for any `VITE_*` overrides. Deploy.

**CI:** `.github/workflows/ci.yml` runs `npm ci → npm test → npm run build` on every push and pull request, so a broken change can't reach `main` unnoticed.

Before deploying: `npm run build && npm run preview` and click through the app against the real production bundle.

## Not included yet

Email verification, password reset, login rate limiting, and verification that a new recruiter really belongs to the company name they enter.
