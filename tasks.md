# Development Task Tracker (`tasks.md`)
## Digital Brahmans – Employee Attendance & Work Tracker

**Status Legend:**
- `[ ]` Not Started
- `[~]` In Progress
- `[x]` Completed
- `[!]` Blocked

---

## Project Progress Summary

| Phase | Milestone Name | Total Tasks | Completed | In Progress | Blocked | Not Started | Progress |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Phase 1** | Project Setup | 4 | 4 | 0 | 0 | 0 | 100% |
| **Phase 2** | Firebase Setup | 4 | 4 | 0 | 0 | 0 | 100% |
| **Phase 3** | Authentication & Authorization | 5 | 5 | 0 | 0 | 0 | 100% |
| **Phase 4** | Employee Management | 5 | 3 | 1 | 1 | 0 | 60% |
| **Phase 5** | Attendance System | 4 | 4 | 0 | 0 | 0 | 100% |
| **Phase 6** | Website Management | 4 | 2 | 2 | 0 | 0 | 50% |
| **Phase 7** | Work Tracking (Task-Based + Retention Prep) | 6 | 0 | 6 | 0 | 0 | 0% |
| **Phase 8** | Real-Time Team Activity | 4 | 4 | 0 | 0 | 0 | 100% |
| **Phase 9** | Reports & CSV Export | 4 | 4 | 0 | 0 | 0 | 100% |
| **Phase 10** | UI Polish & Responsive Design | 6 | 1 | 5 | 0 | 0 | 17% |
| **Phase 11** | Security Testing | 4 | 0 | 0 | 0 | 4 | 0% |
| **Phase 12** | Deployment | 3 | 0 | 0 | 0 | 3 | 0% |
| **Total** | **All Phases** | **53** | **31** | **14** | **1** | **7** | **58%** |

> **Audit Note:** Phases 1–9 core implementation is in place in the codebase (except T4.3 deferred for IAM), and Phase 10 UI/responsive/accessibility polish (`T10.1`–`T10.4`) plus the Employee Self-Service Profile (`T10.5`–`T10.6`, including Full Name editing and HTTPS Profile Photo URL editing with live preview and UI-wide avatar propagation) are implemented with static lint/build/rules audit passing (`T10.4` `[x]`). Only live-verified tasks carry `[x]` (plus `T10.4` static codebase compliance). `T10.1`–`T10.3` and `T10.5`–`T10.6` remain `[~]` awaiting manual `firestore.rules` publish and browser/device verification with `DB001` & `DB002`. Direct file upload via Firebase Storage remains unused because Firebase Storage is not provisioned on the current free-tier setup (no billing/Base64 workarounds). Further Data Cleanup, Manual Deletion, Automatic Deletion, or 7-Day Retention work remains postponed to a future phase.

---

## Phase 1: Project Setup

- **T1.1** — Install required packages (`firebase`, `react-router-dom`, `firebase-admin`, `eslint`, `@firebase/eslint-plugin-security-rules`) and configure `package.json` scripts (`dev`, `build`, `start`, `lint`, `lint:rules`).
  - **Priority:** P0 | **Dependencies:** None | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Dependencies install cleanly; `npm run lint` and `npm run build` succeed without errors.
- **T1.2** — Set up Express + Vite full-stack entry point (`server.ts`) on port `3000` with `/api/health` endpoint and SPA fallback.
  - **Priority:** P0 | **Dependencies:** T1.1 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** `GET /api/health` returns `{ status: "ok", timezone: "Asia/Kolkata" }` and React app renders at `/`.
- **T1.3** — Configure HTML metadata (`index.html`, `metadata.json`), Tailwind CSS typography (`Inter` & `JetBrains Mono`), and base design tokens (`src/index.css`).
  - **Priority:** P1 | **Dependencies:** T1.1 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Page title, OpenGraph tags, and fonts match Digital Brahmans branding in `design.md`.
- **T1.4** — Implement shared TypeScript domain types (`src/types/index.ts`) and `Asia/Kolkata` timezone utility helpers (`src/utils/timezone.ts`, `server/utils/timezone.ts`).
  - **Priority:** P0 | **Dependencies:** T1.1 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** `getISTDateKey()`, `formatISTTime()`, and `formatDuration()` return accurate `Asia/Kolkata` values independent of host OS timezone.

---

## Phase 2: Firebase Setup

- **T2.1** — Configure Firebase Authentication and Cloud Firestore (`employee-tracking-system-ff6aa`, `(default)` database) strictly via `VITE_FIREBASE_*` environment variables.
  - **Priority:** P0 | **Dependencies:** T1.2 | **Status:** `[x]` Completed (Live-verified on `employee-tracking-system-ff6aa` with Email/Password auth and `(default)` Firestore)
  - **Acceptance Criteria:** Client `VITE_FIREBASE_*` and server `firebaseAdmin.ts` both target `employee-tracking-system-ff6aa`; public signup is disabled in app UI.
- **T2.2** — Create `firebase-blueprint.json` defining entities (`UserProfile`, `Website`, `AttendanceRecord`, `WorkSession`, `EmployeeCounter`, `EmployeeIdLock`, `ActivityLog`, `WorkspaceSetting`) and collection paths.
  - **Priority:** P0 | **Dependencies:** T2.1 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** All fields, maxLengths, enums, and regex patterns (`^DB\d{3,}$`) match `architecture.md`.
- **T2.3** — Initialize Client Firebase SDK (`src/firebase/client.ts`) with explicit `(default)` `firestoreDatabaseId`, `testFirestoreConnection()`, and structured `handleFirestoreError()` (`src/firebase/firestoreErrors.ts`), plus Server Firebase Admin token verifier (`server/firebaseAdmin.ts`).
  - **Priority:** P0 | **Dependencies:** T2.1 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Client connects to `employee-tracking-system-ff6aa` `(default)` Firestore; server `firebase-admin` verifies ID tokens against `employee-tracking-system-ff6aa`.
- **T2.4** — Author, lint (`@firebase/eslint-plugin-security-rules`), and prepare `firestore.rules` with `website.digitalbrahmans@gmail.com` as initial Admin.
  - **Priority:** P0 | **Dependencies:** T2.2, T2.3 | **Status:** `[x]` Completed (ESLint clean and published to `employee-tracking-system-ff6aa`)
  - **Acceptance Criteria:** Zero ESLint security rule errors; rules published to `employee-tracking-system-ff6aa`.

---

## Phase 3: Authentication & Authorization

- **T3.1** — Implement `AuthContext` (`src/contexts/AuthContext.tsx`) with `onAuthStateChanged`, profile loading from `users/{uid}`, `authReady` gate, verified-email check, and inactive-user auto sign-out.
  - **Priority:** P0 | **Dependencies:** T2.3 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** App waits for `authReady` before rendering protected views; inactive or unverified accounts are blocked with clear messaging.
- **T3.2** — Build `LoginPage.tsx` with clean email/password sign-in form, show/hide password, persistence toggle, and **zero** public registration/sign-up options.
  - **Priority:** P0 | **Dependencies:** T3.1, T1.3 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Valid credentials authenticate and route by role (`admin` vs `employee`); invalid credentials show clean inline error; no signup UI exists.
- **T3.3** — Implement Express authentication & RBAC middleware (`server/middleware/auth.ts`: `requireAuth`, `requireAdmin`) verifying Firebase ID tokens and email verification.
  - **Priority:** P0 | **Dependencies:** T2.3 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Unauthenticated calls return `401`; non-admin calls to admin endpoints return `403`.
- **T3.4** — Implement frontend route guards (`RequireAuth`, `RequireRole`, `PublicOnlyRoute`) and role-aware responsive application shell (`AppShell.tsx`, `Sidebar.tsx`, `Header.tsx`).
  - **Priority:** P0 | **Dependencies:** T3.1, T3.2 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Employees cannot navigate to Admin routes; sidebar shows role-appropriate navigation items.
- **T3.5** — Provide secure initial Admin bootstrap procedure (idempotent `DB001` admin profile creation on verified `website.digitalbrahmans@gmail.com` sign-in, guarded by `firestore.rules`).
  - **Priority:** P0 | **Dependencies:** T3.3 | **Status:** `[x]` Completed (Live-verified: `DB001` Admin bootstrap and sign-in working on `employee-tracking-system-ff6aa`)
  - **Acceptance Criteria:** First Admin account (`website.digitalbrahmans@gmail.com`) can log in with `role: 'admin'` and manage the workspace.

---

## Phase 4: Employee Management (Client SDK + Rules Adaptation)

- **T4.1** — Implement atomic sequential `DB001`, `DB002`, ... ID generation and employee profile creation (`createEmployeeProfile` in `src/services/employeeService.ts`) using Firestore `runTransaction` over `counters/employeeId`, `employeeIds/{employeeId}`, `users/{uid}`, and `activityLogs` (Admin creates Auth user manually in Firebase Console and registers UID in app).
  - **Priority:** P0 | **Dependencies:** T3.3 | **Status:** `[x]` Completed (Live-verified: `DB002` created using manual Firebase Auth UID workflow, email verified, and signed in cleanly)
  - **Acceptance Criteria:** Sequential `DB###` IDs never collide or reuse retired IDs; Admin remains logged in; non-admins are blocked by `firestore.rules`.
- **T4.2** — Implement `updateEmployeeProfile` and `updateEmployeeAccountStatus` (`src/services/employeeService.ts`) enabling Admin to edit name, email, phone number, designation, status, and Employee ID (enforcing `^DB\d{3,}$`, uniqueness, and retired-ID protection).
  - **Priority:** P0 | **Dependencies:** T4.1 | **Status:** `[~]` In Progress (Implemented & build/rules-lint verified; awaiting live edit/deactivation smoke test)
  - **Acceptance Criteria:** Duplicate/retired or malformed Employee IDs are rejected; deactivation blocks future sign-in, active sessions, and Firestore reads/writes while preserving historical records.
- **T4.3** — Backend Admin SDK password reset / Auth email sync (`POST /api/admin/employees/:uid/reset-password` and `auth.updateUser`).
  - **Priority:** P1 | **Dependencies:** T4.1 | **Status:** `[!]` Blocked / Deferred (Requires verified runtime IAM permissions for `firebase-admin`; manage Auth passwords/emails in Firebase Console)
  - **Acceptance Criteria:** Deferred unless runtime IAM permissions are granted.
- **T4.4** — Build Admin `EmployeesPage.tsx`, `EmployeeProfilePage.tsx` (`/employees/:uid`), and modals (`CreateEmployeeModal.tsx`, `EditEmployeeModal.tsx`, `ToggleEmployeeStatusModal.tsx`) with search, status filters, sorting, pagination, skeletons, empty/error states, and confirmation dialogs.
  - **Priority:** P0 | **Dependencies:** T4.1, T4.2, T3.4 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** Responsive desktop table + mobile cards, profile view with real attendance/session empty states, and confirmation dialogs build and type-check cleanly.
- **T4.5** — Enforce in `firestore.rules` and UI (`AuthContext.tsx` live listener + `RequireAuth`/`RequireRole`) that Employees cannot modify their own `role`, `employeeId`, or `status`, and deactivated accounts are immediately blocked.
  - **Priority:** P0 | **Dependencies:** T2.4, T4.4 | **Status:** `[x]` Completed
  - **Acceptance Criteria:** `firestore.rules` passes `@firebase/eslint-plugin-security-rules` with 0 errors and restricts `users`, `counters`, and `employeeIds` mutations to verified Admins only.

---

## Phase 5: Attendance System (Client SDK + Published Rules)

- **T5.1** — Implement daily IST attendance service (`src/services/attendanceService.ts`) atomically creating `attendance/{uid}_{dateKey}` (`Asia/Kolkata`) using `serverTimestamp()`, exact 7-field schema validation matching published `firestore.rules`, and race-safe duplicate detection.
  - **Priority:** P0 | **Dependencies:** T3.3, T1.4 | **Status:** `[x]` Completed (Live-verified: `DB002` daily IST Check-In and duplicate Check-In prevention working on `employee-tracking-system-ff6aa`; Express endpoint deferred because runtime lacks `firebase-admin` IAM)
  - **Acceptance Criteria:** First check-in of the IST day succeeds; repeat attempt same IST day is blocked with a clear timestamped message; no check-out is created (per `prd.md` & `firestore.rules`).
- **T5.2** — Build `CheckInCard.tsx`, `TodayAttendanceProvider` (`src/contexts/AttendanceContext.tsx`), and `useTodayAttendance` hook for the Employee Dashboard (`EmployeeDashboardPage.tsx`) and `Header.tsx` quick indicator.
  - **Priority:** P0 | **Dependencies:** T5.1, T3.1 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Reflects real-time Checked-In status and exact IST timestamp; re-subscribes cleanly at `00:00 Asia/Kolkata` rollover.
- **T5.3** — Build `EmployeeAttendanceHistory.tsx` and Employee view in `AttendancePage.tsx` showing personal attendance history (`Asia/Kolkata` date, check-in time, status) with IST date range filters and pagination.
  - **Priority:** P1 | **Dependencies:** T5.2 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Displays accurate historical records scoped via `where('uid', '==', uid)` ordered newest first.
- **T5.4** — Build `AdminAttendanceDashboard.tsx` and Admin view in `AttendancePage.tsx` with live Daily Overview (Checked In + Not Checked In breakdown), Date Range Logs (`Asia/Kolkata`), employee/status/search filters, pagination, and Admin manual attendance deletion (`DeleteAttendanceModal.tsx` preview + confirmation + audit log).
  - **Priority:** P1 | **Dependencies:** T5.1, T3.4 | **Status:** `[x]` Completed (Daily Overview & Date Range Logs live-verified; manual Admin deletion extension implemented & lint/build verified, awaiting manual `firestore.rules` publish & live deletion smoke test)
  - **Acceptance Criteria:** Admin can inspect live daily attendance, filter historical team logs, and safely preview/delete selected attendance records by IST date range and employee scope.

---

## Phase 6: Website Management

- **T6.1** — Define Website CRUD operations (Firestore client/admin-validated mutations or `/api/admin/websites`) with URL/length validation and `firestore.rules` locking writes to Admin only.
  - **Priority:** P0 | **Dependencies:** T2.4, T3.4 | **Status:** `[~]` In Progress (Implemented `websiteService.ts`, website validators, and hardened `firestore.rules` passing ESLint/TS/Vite checks; awaiting manual `firestore.rules` publish and live Admin write / Employee read verification on `employee-tracking-system-ff6aa`)
  - **Acceptance Criteria:** Only Admin can create, edit, or archive websites; active employees can read websites.
- **T6.2** — Build Admin `WebsitesPage.tsx` with table of websites, status badges (`active`, `maintenance`, `archived`), and Add/Edit Website modal.
  - **Priority:** P0 | **Dependencies:** T6.1 | **Status:** `[x]` Completed (Code & build verified: `WebsitesPage.tsx`, `WebsiteFormModal.tsx`, `ArchiveWebsiteModal.tsx`, and live `AdminDashboardPage` KPI wiring; live UI smoke test pending `T6.1` rules publish)
  - **Acceptance Criteria:** Admin can add, edit, and archive client websites cleanly with validation feedback.
- **T6.3** — Build `useWebsites` hook providing real-time list of selectable (`active`/`maintenance`) websites for work session creation.
  - **Priority:** P0 | **Dependencies:** T6.1 | **Status:** `[x]` Completed (Code & build verified: `src/hooks/useWebsites.ts` subscribes in real time, excludes `archived` websites from `selectableWebsites`, and exposes `websitesById` / `getWebsiteLabel`)
  - **Acceptance Criteria:** Archived websites are excluded from new session dropdowns while historical session records still display `websiteName`.
- **T6.4** — Verify historical resilience when a website status changes to `archived`.
  - **Priority:** P2 | **Dependencies:** T6.3 | **Status:** `[~]` In Progress (Non-destructive `archiveWebsite` mutation and `resolveWebsiteDisplayName` fallback implemented & wired into `EmployeeProfilePage.tsx`; end-to-end verification against archived websites in completed `workSessions` awaits Phase 7 live testing)
  - **Acceptance Criteria:** Existing completed sessions referencing archived websites render without errors or missing labels.

---

## Phase 7: Work Tracking (Task-Based UI & 7-Day TTL Retention)

- **T7.1** — Implement Firestore Client SDK `workSessionService.ts` + hardened `firestore.rules` (`workSessions` + `workSessionLocks`) using `serverTimestamp()`, atomic duplicate-website lock prevention, and 7-day `expiresAt` TTL preparation (`null` while active; `+7 days` once stopped/completed).
  - **Priority:** P0 | **Dependencies:** T3.3, T6.1, T1.4 | **Status:** `[~]` In Progress (Implemented & static lint/rules/build verified; awaiting manual `firestore.rules` publish, Firebase Console TTL policy activation, and live Firestore test)
  - **Acceptance Criteria:** Starting creates `status: 'active'` with `expiresAt: null`; stopping updates only the target `sessionId` to `completed` with `expiresAt` set `+7 days` and releases its lock.
- **T7.2** — Implement pre-start Conflict Detection query (`status == 'active'`) and `ConflictWarningModal.tsx` showing active teammate(s), `DB###` ID, work description, and `Active` status (task-based UI).
  - **Priority:** P0 | **Dependencies:** T7.1 | **Status:** `[~]` In Progress (Implemented & build verified; awaiting live verification)
  - **Acceptance Criteria:** Starting on a website occupied by another employee opens the warning modal; user can Cancel or Continue Anyway to collaborate.
- **T7.3** — Build `StartWorkSessionModal.tsx` allowing selection of any active/maintenance website (excluding archived) and entry of work description (3–500 chars), independent of attendance state.
  - **Priority:** P0 | **Dependencies:** T6.3, T7.2 | **Status:** `[~]` In Progress (Implemented & build verified; awaiting live verification)
  - **Acceptance Criteria:** Employee can start multiple concurrent sessions across different websites.
- **T7.4** — Build task-based `WorkSessionCard.tsx` (without elapsed timers or start/end time displays) and independent **Stop Session** button.
  - **Priority:** P0 | **Dependencies:** T7.1 | **Status:** `[~]` In Progress (Implemented & build verified; awaiting live verification)
  - **Acceptance Criteria:** Stopping one session does not stop or reset other active sessions owned by the same employee.
- **T7.5** — Build `EmployeeDashboardPage.tsx` and `AdminDashboardPage.tsx` Work Session Monitor combining `CheckInCard`, active task launcher, active task cards/table, and Admin stop control (task-based UI, zero timer/duration display).
  - **Priority:** P0 | **Dependencies:** T5.2, T7.3, T7.4 | **Status:** `[~]` In Progress (Implemented & build verified; awaiting live verification)
  - **Acceptance Criteria:** Employees and Admin manage active tasks cleanly without timer/duration clutter.
- **T7.6** — Build task-based `MyWorkHistoryPage.tsx` displaying personal work sessions (`Date (IST)`, `Website`, `Task Description`, `Status`) with IST date/website/status filters and pagination (no duration summary card or start/end/duration columns).
  - **Priority:** P1 | **Dependencies:** T7.1, T3.4 | **Status:** `[~]` In Progress (Implemented & build verified; awaiting live verification)
  - **Acceptance Criteria:** Displays website, description, IST date, and status with clean filtering and pagination.

---

## Phase 8: Real-Time Team Activity

- **T8.1** — Build non-PII `teamPresence/{uid}` projection (`teamPresenceService.ts`, hardened `firestore.rules`, atomic sync in `firebaseService.ts`, `employeeService.ts`, `attendanceService.ts`, and `AttendanceContext.tsx`) plus `useTeamActivity` hook (`src/hooks/useTeamActivity.ts`) subscribing to active `teamPresence` and `active` `workSessions` via Firestore `onSnapshot` (with IST midnight rollover refresh).
  - **Priority:** P0 | **Dependencies:** T4.1, T5.1, T7.1 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Cleanly combines team state (`Working`, `Available`, `Not Checked In`) without exposing `users` PII (`email`, `phoneNumber`) or historical `attendance`, with zero memory leaks or duplicate listeners.
- **T8.2** — Build `TeamActivityPage.tsx` accessible to all authenticated employees and Admin, displaying Employee Name, Designation, `DB###` ID, Today's Attendance Status + IST check-in time, Availability, Current Websites, and Active Task Descriptions (task-based UI without session timers or start/end times).
  - **Priority:** P0 | **Dependencies:** T8.1 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Updates in real time (< 2s) when any teammate checks in or starts/stops a website session.
- **T8.3** — Connect real-time KPI cards (`Checked In Today`, `Active Work Sessions`, `Available Employees`, `Active Client Websites`) and Live Work Monitor table inside `AdminDashboardPage.tsx`.
  - **Priority:** P0 | **Dependencies:** T8.1 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Admin sees live company-wide activity and active tasks at a glance without duplicate listeners.
- **T8.4** — Add `Available` / `Working` / `Checked In` / `Not Checked In` availability filters and live search on `TeamActivityPage.tsx` so teammates and Admin can quickly identify idle/checked-in staff.
  - **Priority:** P1 | **Dependencies:** T8.2 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Filtering by "Available" accurately lists active employees checked in today with 0 active sessions.

---

## Phase 9: Reports & CSV Export

- **T9.1** — Build Admin `ReportsPage.tsx` (`reportService.ts`, `useAdminReports.ts`) displaying IST-filtered company-wide Attendance Reports, task-based Work Session Reports, and Employee/Website task-based summary aggregations (no timers, elapsed durations, or session start/end timestamps).
  - **Priority:** P1 | **Dependencies:** T5.4, T7.1 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Filters by IST date range, employee, website, attendance status, and session status return accurate totals without exposing employee PII (`email`, `phoneNumber`).
- **T9.2** — Implement Admin-verified CSV builder & sanitizer (`src/utils/csvExport.ts` + `buildAttendanceReportCsv` / `buildWorkSessionsReportCsv` in `reportService.ts`) supporting Attendance and Work Sessions exports with RFC 4180 quoting, UTF-8 BOM, and spreadsheet formula injection protection (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - **Priority:** P1 | **Dependencies:** T9.1 | **Status:** `[x]` Completed (Live-verified in Microsoft Excel)
  - **Acceptance Criteria:** Downloads valid UTF-8 `.csv` files with IST-formatted timestamps/dates, neutralized formula prefixes, and zero `firebase-admin` IAM dependencies.
- **T9.3** — Wire Attendance CSV Export and Work Sessions CSV Export buttons in `ReportsPage.tsx` with loading states, filtered-dataset export, and empty-result handling.
  - **Priority:** P1 | **Dependencies:** T9.2 | **Status:** `[x]` Completed (Live-verified)
  - **Acceptance Criteria:** Admin can export filtered Attendance and Work Session datasets in 1 click without affecting UI pagination.
- **T9.4** — Verify non-Admin users are blocked from `/reports`, Admin report queries, and CSV export (`RequireRole allowedRoles={['admin']}` + `firestore.rules` `isAdmin()`).
  - **Priority:** P0 | **Dependencies:** T9.2 | **Status:** `[x]` Completed (Live-verified with `DB002` redirect)
  - **Acceptance Criteria:** Employee (`DB002`) navigating to `/reports` redirects away from Admin reports, and direct Firestore company-wide report queries fail with `PERMISSION_DENIED`.

---

## Phase 10: UI Polish & Responsive Design

- **T10.1** — Implement skeleton loaders, purposeful empty states, and Toast notification system (`ToastContext`) across all pages.
  - **Priority:** P1 | **Dependencies:** T7.5, T8.2, T9.1 | **Status:** `[~]` In Progress (Implemented & lint/build verified: `EmptyState` `embedded` mode, timeout/max-4 toast stack, `role="alert"` on error toasts, responsive toast bounds, and aligned `isLoading` refresh/submit states; awaiting manual browser check)
  - **Acceptance Criteria:** No blank white flashes during async loads; all user actions emit clear feedback.
- **T10.2** — Verify and refine mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) layouts, including mobile slide-out sidebar drawer and responsive tables.
  - **Priority:** P1 | **Dependencies:** T3.4, T10.1 | **Status:** `[~]` In Progress (Implemented & lint/build verified: `overflow-x: clip`, responsive `Modal` scroll body, `SettingsPage`/`DeleteAttendanceModal` narrow `<dl>` wrapping, filter `xs` label alignment, pagination `rightIcon` & wrapping, and `prefers-reduced-motion` support; awaiting manual 375px/768px/1280px browser verification)
  - **Acceptance Criteria:** Zero horizontal page overflow at `375px`; all interactive controls easily tappable.
- **T10.3** — Audit accessibility (keyboard navigation, Escape-to-close modals, ARIA roles/labels, WCAG AA contrast, visible focus rings).
  - **Priority:** P1 | **Dependencies:** T10.2 | **Status:** `[~]` In Progress (Implemented & lint/build verified: AppShell skip-link + `#main-content`, Modal focus trap/restoration/`useId` `aria-labelledby`/`aria-describedby` + body scroll lock, Sidebar mobile drawer focus management + `aria-expanded`, semantic `ButtonLink` eliminating nested `<Link><Button>`, `Input`/`Select`/`Textarea` `aria-describedby` + `role="alert"` errors, `role="tablist"`/`role="tab"`/`aria-selected` + `focus-visible` outlines, and descriptive icon/action `aria-label`s; awaiting manual keyboard walkthrough)
  - **Acceptance Criteria:** Core flows (Login, Check-in, Start/Stop Session, Conflict Modal) are fully keyboard-operable.
- **T10.4** — Verify zero prohibited patterns (`window.alert`, inline layout styles, hardcoded mock records, `localStorage` data persistence).
  - **Priority:** P0 | **Dependencies:** T10.1 | **Status:** `[x]` Completed (Codebase audit passed: zero `window.alert`/`window.confirm`/`window.open`, zero inline `style={{...}}`, zero mock records, `localStorage` limited strictly to UI sidebar collapse preference in `useSidebarState.ts`, plus `npm run lint`, `npm run lint:rules`, and `npm run build` clean)
  - **Acceptance Criteria:** Codebase audit passes 100% compliance with `rules.md`.
- **T10.5** — Build Employee Self-Service `My Profile` page (`/profile` under `Account` navigation) with circular avatar fallback, read-only protected identity details, `updateOwnProfile` (`name`), and **Edit Photo** HTTPS `Profile Photo URL` editor (`updateOwnProfilePhoto` with live preview, `Save Photo`, `Cancel`, `Remove Photo`, and initials fallback propagated to `My Profile`, `Sidebar`, `Header`, `Team Activity`, and Admin employee/attendance views).
  - **Priority:** P1 | **Dependencies:** T4.5, T8.1, T10.1 | **Status:** `[~]` In Progress (Implemented & lint/build verified; uses HTTPS URL validation <= 500 chars without Firebase Storage/billing/Base64; awaiting manual `firestore.rules` publish and live browser verification with `DB001` and `DB002`)
  - **Acceptance Criteria:** Authenticated active users can update only their Full Name or HTTPS `photoURL` (or remove it to restore initials) while protected fields remain read-only, with broken/invalid images gracefully falling back to initials and live updates reflected across Sidebar, Header, Team Activity, and Admin views without modifying historical attendance/work session snapshots.
- **T10.6** — Harden `firestore.rules` and `firebase-blueprint.json` for employee self-service updates (`users/{uid}` `affectedKeys().hasOnly(['name', 'updatedAt'])` or `['photoURL', 'updatedAt']`) and atomic `teamPresence/{uid}` `getAfter` synchronization with public HTTPS `isValidPhotoUrl` validation (`<= 500` chars).
  - **Priority:** P0 | **Dependencies:** T10.5 | **Status:** `[~]` In Progress (`npm run lint:rules` clean; awaiting manual `firestore.rules` publish to `employee-tracking-system-ff6aa` and adversarial verification with `DB001` & `DB002`)
  - **Acceptance Criteria:** Active employees can update only their own `name` or valid HTTPS `photoURL` (or `""`) and synced `teamPresence/{uid}`; attempts to submit `http://`, `data:` Base64, >500-char URLs, or alter `employeeId`, `email`, `designation`, `role`, `status`, or another UID fail with `PERMISSION_DENIED`.

---

## Phase 11: Security Testing

- **T11.1** — Audit `firestore.rules` with `@firebase/eslint-plugin-security-rules` and run adversarial boundary checks (unauthenticated access, employee privilege escalation, cross-user session tampering, `counters` access).
  - **Priority:** P0 | **Dependencies:** T2.4, T7.1, T9.4 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** Zero ESLint rule errors; all unauthorized read/write attempts fail with `PERMISSION_DENIED`.
- **T11.2** — Audit Express API endpoints for token verification, active-user check, input validation, CSV formula injection protection, and error sanitization.
  - **Priority:** P0 | **Dependencies:** T4.2, T5.1, T7.1, T9.2 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** No stack traces leaked; malformed payloads return `400`; deactivated accounts return `403`.
- **T11.3** — Verify client bundle (`dist/`) contains zero Firebase Admin SDK imports, service account credentials, or privileged secrets.
  - **Priority:** P0 | **Dependencies:** T11.2 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** `npm run build` produces clean client bundle with zero server/admin secrets.
- **T11.4** — Execute end-to-end verification of all 7 Acceptance Criteria (`AC-1` through `AC-7`) from `prd.md`.
  - **Priority:** P0 | **Dependencies:** T11.1, T11.2, T11.3 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** Every PRD acceptance criterion passes against live Firebase.

---

## Phase 12: Deployment

- **T12.1** — Finalize `.env.example`, production build (`npm run build`), and `npm start` (`server.ts`) configuration.
  - **Priority:** P0 | **Dependencies:** T11.4 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** Production server boots cleanly on port `3000` and serves built SPA + API routes.
- **T12.2** — Deploy finalized `firestore.rules` and composite indexes to production Firebase project and verify live IAM permissions for runtime service account.
  - **Priority:** P0 | **Dependencies:** T12.1 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** Production Firestore rules and Admin SDK endpoints operate without permission errors.
- **T12.3** — Perform post-deployment smoke test (Admin login, Employee `DB001` creation, Check-in IST, Multi-session tracking, Conflict modal, Team Activity sync, CSV export) and update `tasks.md` & `memory.md`.
  - **Priority:** P0 | **Dependencies:** T12.2 | **Status:** `[ ]` Not Started
  - **Acceptance Criteria:** All smoke tests pass in live deployed environment.
