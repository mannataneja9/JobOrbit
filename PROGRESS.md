> Note: this log describes the earlier frontend-only version. The app now uses the Spring Boot backend in `backend/`; see README.md.

# Progress summary

## 1. What already existed (kept, not rebuilt)

The core architecture was already implemented and good — it just wasn't wired up:

- `src/utils/storage.js` — full localStorage CRUD for users, jobs, applications, saved jobs, profiles, alerts; seeds once from `mockData.js` and never overwrites user changes on refresh.
- `src/utils/filterJobs.js` — `filterJobs()`, `paginate()`, `recommendJobs()`.
- `src/utils/statusTransitions.js` — `STATUS_TRANSITIONS`, `canTransitionStatus()`, `getAvailableTransitions()`.
- `src/utils/validation.js` — field validation, resume file validation, profile completion %.
- `src/context/AuthContext.jsx` — login / registerApplicant / logout against seeded users.
- `src/data/mockData.js` — 24 jobs, 8 companies, 6 recruiters, 5 applicants, 12 applications with mixed statuses.
- `src/components/*` — `JobCard`, `Filters`, `Modal`, `Pagination`, `ProtectedRoute`, `RoleRoute`, `StatCard`, `StatusBadge`, `ApplicationTracker`, `ProfileCompletion`, `EmptyState`.
- `src/styles.css` — landing page, job card, job detail, filter sidebar, modal, and pipeline styling (~1,100 lines).

## 2. What was missing

- No `App.jsx` / routing tree using the real components above.
- `main.jsx` was a self-contained legacy prototype with its own duplicate inline job data, inline `JobCard`/`Empty`/`NotFound`, no auth, no role protection, no recruiter-owned jobs, and only 4 of the required ~19 routes.
- No pages at all: Login, Register, Companies, About, both dashboards, applications tracker page, saved jobs page, profile page, recruiter job list/form/applicants pages.
- No navbar (the prototype had a static topbar with no logic).
- No shared data context — nothing connected the utils to the UI.
- No CSS for auth forms, mobile nav drawer, dashboards/stat cards, companies/about grids, recruiter tables, or applicant management.

## 3. What was added

- `src/context/DataContext.jsx` — new. Wraps all of `storage.js` in React state so every page reads/writes through one place, with `setApplicationStatus()` enforcing `canTransitionStatus()` before any recruiter status change is applied.
- `src/components/Navbar.jsx` — new. Role-aware links, avatar/initials, logout, and a mobile hamburger drawer.
- `src/App.jsx` — new. Full route tree per the spec, with `ProtectedRoute` + `RoleRoute` guarding every applicant/recruiter route (direct URL access is blocked, not just hidden nav links).
- `src/main.jsx` — rewritten as a thin entry point (`AuthProvider` → `DataProvider` → `BrowserRouter` → `App`).
- New pages:
  - `pages/Home.jsx`, `Login.jsx`, `Register.jsx`, `Jobs.jsx`, `JobDetails.jsx`, `Companies.jsx`, `About.jsx`, `NotFound.jsx`
  - `pages/applicant/ApplicantDashboard.jsx`, `ApplicantApplications.jsx`, `SavedJobs.jsx`, `ApplicantProfile.jsx`
  - `pages/recruiter/RecruiterDashboard.jsx`, `RecruiterJobs.jsx`, `RecruiterJobForm.jsx` (shared create/edit), `RecruiterApplicants.jsx`
- CSS: ~450 new lines appended to `styles.css` for auth pages, the mobile nav drawer, stat cards/dashboards, companies/about grids, recruiter job & applicant tables, and matching responsive breakpoints at 900px and 560px.
- Small addition to the existing `Filters.jsx`: a free-text **Role** field (the component had location/experience/type/company/skill/minCtc but no explicit role filter).

## 4. Key architecture decisions

- **URL as source of truth for job filters**: `Jobs.jsx` reads every filter (`q`, `role`, `location`, `experience`, `type`, `company`, `skill`, `minCtc`, `maxCtc`, `sort`, `page`) from `useSearchParams()` and calls the single `filterJobs()` util — no filtering logic is duplicated anywhere else. Changing a filter clears the page param; Clear Filters resets the whole query string.
- **Status transitions**: recruiters can only move an application through `setApplicationStatus()`, which calls `canTransitionStatus()`. Invalid moves (e.g. Offer → Applied) are rejected with a message instead of silently applying.
- **Route protection**: every applicant/recruiter page is wrapped in `ProtectedRoute` (redirects unauthenticated users to `/login`) and `RoleRoute` (redirects the wrong role to their own dashboard). Typing a recruiter URL as an applicant redirects rather than rendering.
- **Withdraw**: allowed while an application is `Applied` or `Shortlisted`; not offered once it reaches `Interview`, `Offer`, or `Rejected`.
- **Resume handling**: frontend-only — file type/size are validated client-side (`.pdf/.doc/.docx`, 2MB max) and only the filename + size are persisted as metadata, never the file contents.

## 5. Demo credentials

- Applicant: `applicant@example.com` / `applicant123`
- Recruiter: `recruiter@example.com` / `recruiter123`
- Registering a new account always creates a **applicant**; recruiters are only available via the seeded demo account (per the original spec, which doesn't ask for open recruiter sign-up).

## 6. How this was verified so far

The sandbox this was built in has no network access, so `npm install` / `vite build` could not be run end-to-end here (the platform-specific `rollup`/`esbuild` binaries bundled in the original zip's `node_modules` are for a different OS/architecture than this container). Instead, every file was verified with `@babel/parser` (pure JS, no native binary):

- **Syntax check** — every `.js`/`.jsx` file under `src/` parses with the JSX plugin with no errors.
- **Import/export resolution check** — every local `import` resolves to an existing file, and every named/default import matches an actual export in that file.

**You should still run `npm install && npm run dev` yourself** on your machine and click through the flows before treating this as final — a static parse/import check catches typos and broken wiring, but not logic bugs, CSS layout issues on a real screen, or browser-only behavior (localStorage, file inputs, etc.).

## 7. Known gaps / things worth double-checking next

- I have **not** visually verified the app in a browser — CSS grid column counts were reasoned through carefully (e.g. `candidate-row`, `recruiter-job-row`) but a live check is worthwhile, especially at the 900px/560px breakpoints.
- `RecruiterJobForm` assumes a recruiter's `companyId`/company name from the seeded user; if you add more recruiters later, make sure `companyId` is set on the user record.
- No automated tests were added — verification was static analysis only, not a run through your Section 20 checklist by hand.
- The "Role" filter I added to `Filters.jsx` is a free-text partial match against job titles, not a dropdown — job titles are too varied (23 distinct titles across 24 jobs) for a clean dropdown, so text search made more sense here.


---

# Final evaluation update (Lectures 73–90)

This section supersedes "How this was verified so far" above: the project **has now been installed, built and tested** (`npm ci`, `npm test`, `npm run build` all pass from a clean checkout).

## 8. Syllabus coverage

| Lectures | Topic | Where it is in the project |
| --- | --- | --- |
| 73–78 | Testing basics (Jest/RTL) | Vitest (Jest-compatible API) + React Testing Library — `src/**/__tests__/` |
| 73–78 | Unit, integration, UI tests | 111 tests: utils/hooks (unit), components (UI), `<App />` flows (integration) |
| 73–78 | Memoization | `React.memo`, `useMemo`, `useCallback` — see README "Performance optimisation" |
| 73–78 | Lazy loading, code splitting | `React.lazy` + `Suspense` in `App.jsx`; vendor chunking in `vite.config.js` |
| 79–84 | Component re-render understanding | README "Understanding re-renders"; fixed ineffective memos in both dashboards and `AuthContext` |
| 79–84 | Best practices for production-ready React | `ErrorBoundary`, accessibility pass, declarative redirects, deps cleanup |
| 79–84 | Mini project: tested dashboard component set | `pages/__tests__/dashboards.test.jsx` + `components/__tests__/*` |
| 79–84 | Build & deployment workflow | `npm run build/preview`, `.github/workflows/ci.yml` |
| 79–84 | Environment variables & production config | `.env.*`, `src/config/env.js`, `vite.config.js` |
| 79–84 | Deployment on Vercel/Netlify | `vercel.json`, `netlify.toml`, README steps |
| 85–90 | Capstone: code review, debugging, polishing | see 9 below |

## 9. Code-review findings fixed (capstone polish)

1. **Skill filter dropdown was always empty** — `Filters.jsx` had `uniq(...).flat ? [] : [...]`, and `.flat` always exists on arrays, so the real list was never built. Fixed; regression tests added.
2. **`navigate()` called during render** in `Login` and `Register` (React "update during render" warning). Replaced with `<Navigate>`.
3. **Login redirect race** exposed by React Router's `v7_startTransition` flag: after login, the "already logged in" redirect could override the page the user originally wanted. `Login` now honours `location.state.from`; covered by an integration test.
4. **Controlled `<select>`s received `undefined`** (uncontrolled→controlled warning risk) — now default to `""`.
5. **`useMemo`s that never cached** (dashboards) and an **`AuthContext` memo with stale functions** — fixed.
6. **Accessibility gaps:** candidate row was a click-only `div`; status `<select>` and search input had no accessible name; pagination lacked `aria-current`.
7. **React Router v7 future-flag warnings** in the console — opted in.
8. **Hero image was 1.8 MB** — converted to WebP.
9. `vite`/`@vitejs/plugin-react` were in `dependencies`; there was no `vite.config.js`, `.gitignore`, favicon or SPA-fallback config — all added.

## 10. Honest limitations

- No browser was available in the build environment, so the UI was **not visually checked** here. Tests run in jsdom, which doesn't load CSS or lay anything out. Click through the app once with `npm run dev` and `npm run preview` — especially the new loading spinner, skip link, and the 900px/560px breakpoints.
- Coverage is ~68% overall: strong on logic, dashboards, guards, auth, job board, apply and register flows; **not** covered: `ApplicantProfile`, `ApplicantApplications`, `RecruiterJobForm`, `RecruiterProfile`, `Companies`, `About`. Run `npm run coverage` to see exact numbers.
- Vitest is used instead of Jest because it shares Vite's config (no Babel setup). The test API is the same; if your faculty specifically requires Jest, only `vi.` → `jest.` and the runner config would change.
- Data is still localStorage-only; passwords are stored in plain text in the browser. That is acceptable for a frontend-only demo but must not be reused with a real backend.
