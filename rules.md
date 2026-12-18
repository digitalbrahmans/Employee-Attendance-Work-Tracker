# Development & Coding Rules
## Digital Brahmans – Employee Attendance & Work Tracker

All engineers and AI coding agents working on this repository must strictly follow these rules.

---

## 1. Critical Non-Negotiable Rules

1. **NEVER put `firebase-admin` or privileged logic in frontend (`src/`) code.** All privileged operations (creating Firebase Auth users, assigning/editing Employee IDs, setting Custom Claims, server-authoritative IST check-ins, CSV report generation) MUST execute in backend `server/` routes.
2. **NEVER use `localStorage` or `sessionStorage` as the primary database.** All business data (`users`, `attendance`, `websites`, `workSessions`, `counters`) MUST reside in Cloud Firestore. Local storage may only hold ephemeral UI preferences (e.g., sidebar collapse state).
3. **NEVER use hardcoded employee lists, mock sessions, or fake production data.** Every view must bind to live Firestore data or verified API responses.
4. **NEVER implement public user sign-up or self-registration.** Only authenticated Admins may create accounts.
5. **NEVER hardcode secrets, API keys, or service account JSON files** in source code or `.env.example`.

---

## 2. TypeScript Coding Standards

- **Strict Typing:** Avoid `any`. Use explicit interfaces, discriminated unions, and `unknown` (with type guards) for caught errors.
- **Standard Types & Unions:** Prefer union string literals (`'admin' | 'employee'`, `'active' | 'completed'`) or standard TypeScript `enum`s; avoid `const enum`.
- **Shared Contracts:** Define domain models (`UserProfile`, `Website`, `AttendanceRecord`, `WorkSession`, `ConflictMatch`) once under `src/types/` (or shared `shared/types.ts`) and import them in both frontend and backend where applicable.
- **Null Safety:** Handle `null` and `undefined` explicitly (especially `endedAt: Timestamp | null` on active work sessions).
- **Top-Level Imports:** Keep all `import` statements at the top of files; use `@/` path aliases consistently where configured.

---

## 3. React Component Standards

- **Functional Components Only:** Use React 19 functional components and custom hooks. No class components except `ErrorBoundary`.
- **Single Responsibility:** Keep page components focused on layout and data composition; extract reusable UI widgets into `src/components/ui/` and domain cards/dialogs into `src/components/domain/`.
- **Hooks Discipline:**
  - Always clean up Firestore `onSnapshot` listeners and `setInterval` timers (such as `useIstClock` for IST midnight rollover) in `useEffect` return functions.
  - Keep `useEffect` dependency arrays minimal and primitive where possible to prevent listener churn.
- **No `window.alert`, `window.confirm`, or `window.open`:** Because the app runs in an iframe-compatible environment, always use custom accessible Modal/Dialog components and Toast notifications.

---

## 4. Naming Conventions & Folder Structure

### 4.1 Naming Conventions
- **Files:**
  - React Components & Pages: `PascalCase.tsx` (e.g., `WorkSessionCard.tsx`, `ConflictWarningModal.tsx`, `AdminDashboardPage.tsx`).
  - Hooks: `camelCase.ts` prefixed with `use` (e.g., `useTeamActivity.ts`, `useAttendance.ts`).
  - Utilities & Libraries: `camelCase.ts` (e.g., `timezone.ts`, `firebase.ts`, `csvExport.ts`).
  - Backend Routes & Middleware: `kebab-case.ts` or `camelCase.ts` under `server/`.
- **Identifiers:**
  - Components/Types/Interfaces: `PascalCase`
  - Functions/Variables: `camelCase`
  - Constants: `UPPER_SNAKE_CASE` (e.g., `COMPANY_TIMEZONE = 'Asia/Kolkata'`, `EMPLOYEE_ID_REGEX = /^DB\d{3,}$/`)

### 4.2 Approved Folder Structure
```text
/
├── server.ts                  # Express + Vite middleware entry point (Port 3000)
├── server/
│   ├── firebaseAdmin.ts       # Singleton Firebase Admin initialization
│   ├── middleware/
│   │   └── auth.ts            # verifyFirebaseToken, requireAdmin
│   ├── routes/
│   │   ├── adminEmployees.ts  # Employee CRUD + DB### ID generator
│   │   ├── attendance.ts      # Server-authoritative IST check-in
│   │   ├── sessions.ts        # Work session start/stop
│   │   └── reports.ts         # Aggregations & CSV export
│   └── utils/
│       └── timezone.ts        # Asia/Kolkata date/time helpers
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css              # @import "tailwindcss"; + design tokens
│   ├── types/                 # Domain TypeScript types
│   ├── lib/                   # firebase.ts, apiClient.ts, timezone.ts, firestoreErrors.ts
│   ├── contexts/              # AuthContext.tsx, ToastContext.tsx
│   ├── hooks/                 # useTeamActivity.ts, useWorkSessions.ts, etc.
│   ├── components/
│   │   ├── layout/            # AppShell.tsx, Sidebar.tsx, Header.tsx
│   │   ├── ui/                # Button.tsx, Badge.tsx, Modal.tsx, Table.tsx, EmptyState.tsx
│   │   └── domain/            # CheckInCard.tsx, WorkSessionCard.tsx, ConflictWarningModal.tsx
│   └── pages/
│       ├── LoginPage.tsx
│       ├── EmployeeDashboardPage.tsx
│       ├── TeamActivityPage.tsx
│       ├── MyAttendancePage.tsx
│       ├── MyWorkHistoryPage.tsx
│       └── admin/
│           ├── AdminOverviewPage.tsx
│           ├── EmployeesPage.tsx
│           ├── WebsitesPage.tsx
│           ├── AttendanceLogsPage.tsx
│           └── ReportsPage.tsx
├── firebase-blueprint.json    # Canonical Firestore schema definitions
├── firestore.rules            # Hardened Firestore security rules
└── firebase-applet-config.json # Provisioned Firebase config (generated)
```

---

## 5. API Development Rules

- **Express Server:** All backend endpoints live under `/api/*` inside Express (`server.ts`), never inside `vite.config.ts`.
- **Auth First:** Every endpoint except `GET /api/health` must execute `requireAuth` middleware first, verifying the Bearer Firebase ID Token via `adminAuth.verifyIdToken()` and checking active status in `users/{uid}`.
- **Admin Gate:** Every `/api/admin/*` route must additionally execute `requireAdmin` middleware (`role === 'admin'`).
- **Input Validation:** Validate and sanitize all request bodies and query parameters before touching Auth or Firestore (enforce string trimming, length caps, email format, `DB\d{3,}` format, valid URLs, valid `YYYY-MM-DD` date strings).
- **Timezone Enforcement:** Always compute `dateKey` on the server using `Asia/Kolkata` (`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`). Never accept a client-supplied `dateKey` for check-in creation.
- **No Raw Error Leakage:** Catch internal exceptions, log context server-side, and return clean JSON `{ error: { code, message } }` with appropriate HTTP status codes (`400`, `401`, `403`, `404`, `409`, `500`).

---

## 6. Firebase & Firestore Rules

### 6.1 SDK Initialization
- Always initialize Firestore in the client with explicit database ID:
  `export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);`
- Always run startup `testConnection()` via `getDocFromServer(doc(db, 'test', 'connection'))` to detect offline/misconfigured states early.

### 6.2 Query & Quota Discipline
- **Bound every list query** with `limit(...)` (e.g., `limit(50)` for history tables, cursor pagination via `startAfter`).
- **Reserve `onSnapshot` for live panels** (`users` active, `attendance` today, `workSessions` active). Do not attach `onSnapshot` to multi-year historical archives.
- **Never write inside an `onSnapshot` callback.**
- **Never poll Firestore with `setInterval`**—use `onSnapshot` for live sync and one-time `getDocs` for historical reports.
- **No unbounded arrays or blobs:** Never store images, base64 strings, or growing arrays inside Firestore documents.

### 6.3 Security Rules (`firestore.rules`) & Schema Sync
- Keep `firebase-blueprint.json` and `firestore.rules` strictly synchronized (including `expiresAt` on `workSessions` and `workSessionLocks`).
- Enforce `maxLength` and `pattern` constraints defined in `firebase-blueprint.json` in both `firestore.rules` and frontend/backend validators.
- Default-deny everything (`match /{document=**} { allow read, write: if false; }`).
- Client writes to `counters/*` are always forbidden for non-admins.
- Admin manual `attendance` deletions must use bounded `writeBatch` chunks (`<= 400` writes/batch) after explicit preview and confirmation, and log an audit entry in `activityLogs`.
- Redeploy rules whenever `firestore.rules` changes.

---

## 7. Authentication & Authorization Rules

- **No Public Sign-Up:** Do not render "Register", "Sign Up", or "Create Account" links on the Login page.
- **Active Status Enforcement:** If an employee's `status` is changed to `'inactive'` by Admin, immediately block UI access, sign them out if active, and reject their API/Firestore requests.
- **Role Guards:** Protect Admin UI routes with `<RequireRole role="admin">` AND enforce Admin checks on backend APIs and `firestore.rules`. Never rely on hiding UI buttons alone for security.

---

## 8. Error Handling & Form Validation Standards

- **Firestore Errors:** Wrap every Firestore read/write and `onSnapshot` error callback with `handleFirestoreError(error, operationType, path)`.
- **User Feedback:** Display concise, actionable error messages in inline form alerts or Toast notifications (e.g., `"You have already checked in today at 09:42 AM IST."`).
- **Form Validation Rules:**
  - Validate on submit (and optionally on blur).
  - Disable submit button and show spinner during async submission to prevent double-submits.
  - Required constraints:
    - Employee Name: 2–100 chars
    - Employee ID (Admin edit): matches `^DB\d{3,}$`
    - Email: valid email format, lowercase trimmed
    - Website Name: 2–120 chars
    - Website URL: valid `http://` or `https://` URL (when provided)
    - Work Description: 3–500 chars, non-whitespace

---

## 9. UI, State Management, & Responsiveness

- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`) exclusively. No inline `style={{...}}` for layout/colors (exception: dynamic SVG/chart widths if strictly required), and no separate `.css` files.
- **State Management:** Use React Context (`AuthContext`, `ToastContext`) + custom Firestore hooks. Avoid unnecessary heavy global state libraries.
- **Loading & Empty States:** Every list, table, card group, and dashboard KPI must implement:
  - Skeleton or spinner loading state while data resolves.
  - Purposeful empty state with clear copy (and primary action CTA where applicable, e.g., `"No active work sessions. Start one to begin tracking."`).
- **Responsive Design:** Test layouts at `375px` (mobile), `768px` (tablet), and `1280px`+ (desktop). Tables must scroll horizontally inside a clean container or stack cleanly into cards on mobile.
- **Accessibility:** Semantic HTML (`<button>`, `<nav>`, `<main>`, `<label>`), visible focus rings, `aria-modal="true"` and Escape-key close on dialogs, and WCAG AA contrast ratios.

---

## 10. Performance, Testing & Change Management

### 10.1 Performance
- Lazy-load Admin-only pages or heavy CSV utilities if bundle size grows.
- Keep Work Tracking views task-based (no 1-second timer intervals on session cards, history tables, or conflict modals); use lightweight 30s `useIstClock` solely for `Asia/Kolkata` date rollover and Header IST clock.

### 10.2 Testing Requirements
Before marking any task `[x] Completed` in `tasks.md`:
1. Type-check cleanly (`npm run lint` / `tsc --noEmit`).
2. Build cleanly (`npm run build`).
3. Verify RBAC boundaries (Employee cannot access Admin routes/APIs; Inactive user is blocked).
4. Verify conflict detection triggers accurately when another teammate has an active session on the selected website.
5. Verify `Asia/Kolkata` date rollover and duplicate check-in prevention.

### 10.3 Documentation & Change Management
- Read `memory.md` before starting any implementation session.
- Update `tasks.md` immediately upon completing or blocking a task.
- Any change to Employee ID format, timezone, roles, or attendance rules requires explicit approval and synchronized updates across all 6 documentation files.
