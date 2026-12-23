# Persistent Project Context (`memory.md`)
## Digital Brahmans – Employee Attendance & Work Tracker

> **Purpose of this file:** Central source of persistent context for all future AI and human development sessions. Read this file **first** before modifying code or documentation.

---

## 1. Project Identity & Purpose

- **Project Name:** Digital Brahmans – Employee Attendance & Work Tracker
- **Company Context:** Digital Brahmans is a small web development agency (~3–4 employees and 1 Admin/Manager) managing multiple client websites concurrently.
- **Core Purpose:** Internal company application to record daily employee attendance (check-in only) and track real-time employee work across client websites, preventing uncoordinated edits via conflict warnings while supporting multi-user collaboration.

---

## 2. Current Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons, Vite 8
- **Backend:** Node.js + Express (`server.ts` serving Vite middleware in dev and `dist/` in production on port `3000`)
- **Database & Auth:** Firebase Authentication + Cloud Firestore + Firestore Real-Time Listeners (`onSnapshot`) + Firebase Security Rules (`firestore.rules`)
- **Server-Side Privileged Operations:** Firebase Admin SDK (`firebase-admin`) inside Express `/api/*` routes (protected by Firebase ID Token verification + role checks)

---

## 3. Finalized Business Requirements (Locked for v1.0)

### 3.1 User Roles & Access
- Exactly two roles: **`admin`** (Admin / Manager) and **`employee`**.
- **Only Admin can create employee accounts.**
- **Public registration / self-signup is completely disabled.**

### 3.2 Employee ID Format
- Automatically generated unique sequential ID starting with **`DB`**: `DB001`, `DB002`, `DB003`, ... (`^DB\d{3,}$`).
- Generated atomically on the server via Firestore transaction (`counters/employeeId`).
- **Only Admin can edit Employee IDs** (with uniqueness and format validation).

### 3.3 Attendance Rules
- **Check-In Only:** Employees can check in **once per calendar day** in **`Asia/Kolkata`** timezone.
- Recorded using **server timestamps** and server-computed `Asia/Kolkata` `dateKey` (`YYYY-MM-DD`).
- **No mandatory Check-out feature** in v1.0.
- **Admin Manual Attendance Deletion:** Only verified Admins can preview and permanently delete selected `attendance` records by IST date range and employee scope (one, multiple, or all employees) via `DeleteAttendanceModal.tsx` and `activityLogs` audit logging.
- **Attendance and website work sessions are strictly independent** (checking in does not start work; starting/stopping work does not affect attendance).

### 3.4 Website Work Tracking Rules (Task-Based UI + 7-Day Retention Prep)
- Employees can work on **multiple websites simultaneously** (concurrent active sessions across different websites).
- Work tracking UI is **task-based**: Employee Dashboard, My Work History, Conflict Warning Modal, Admin Work Session Monitor, and Employee Profile active tasks omit elapsed timers, start/end timestamps, and durations.
- Firestore documents internally preserve `startedAt`, `endedAt`, `durationSeconds`, `dateKey`, `status` (`active` | `completed`), plus `expiresAt` (`null` while active; `+7 days` once stopped/completed for Firestore TTL cleanup).
- Employees can start and stop individual work sessions independently; **stopping one session must never stop other sessions**.

### 3.5 Website Conflict Warning & Collaboration
- Before starting a work session on a website, the system checks if another employee already has an `active` session on that website.
- If yes, display a **Conflict Warning Dialog** showing the active employee's **name**, **`DB###` ID**, `Active` badge, and **current work description**.
- Employee can **Cancel** or **Continue Anyway** if collaboration is required (multiple employees may work on the same website simultaneously).

### 3.6 Real-Time Team Activity
- All authenticated active users can view live Team Activity via Firestore `onSnapshot` listeners:
  - Employee names & `DB###` IDs
  - Today's attendance status
  - Current active websites & active work descriptions
  - Available employees (checked in today, 0 active sessions)

### 3.7 Dashboards & Reporting
- **Admin Dashboard:** Manage employees, create accounts, edit employee info & IDs, manage websites, view attendance, monitor active sessions, view work history, generate reports, export CSV.
- **Employee Dashboard:** Check in, view personal attendance history, view live team activity, start multiple website sessions, stop individual sessions, add work descriptions, view personal work history.

---

## 4. Database & Architecture Decisions

| Area | Decision |
| :--- | :--- |
| **Firestore Collections** | `counters/employeeId`, `employeeIds/{employeeId}`, `users/{uid}`, `teamPresence/{uid}`, `websites/{websiteId}`, `attendance/{uid}_{YYYY-MM-DD}`, `workSessions/{sessionId}`, `workSessionLocks/{uid}_{websiteId}`, `activityLogs/{logId}`, `settings/{settingId}` |
| **Attendance Uniqueness & Deletion** | Deterministic doc ID `${uid}_${dateKey}` created via `Asia/Kolkata` server time / `request.time`. Admin manual deletion helper exists (`isAdmin() && isValidId(attendanceId)`), with any further Data Cleanup / Retention work postponed for a future phase. |
| **7-Day Data Retention** | Pre-existing `expiresAt` (`+7 days` on stop/release) preparation remains in `workSessionService.ts` / `firestore.rules`; any Data Cleanup, Manual Deletion, Automatic Deletion, or Retention feature expansion is **postponed** for a future phase. |
| **Firebase Project & Auth Model** | Active project is **`employee-tracking-system-ff6aa`** (owner & initial `DB001` Admin: `website.digitalbrahmans@gmail.com`, Firestore database: `(default)`), configured via `VITE_FIREBASE_*` Secrets. Because runtime IAM permissions for `firebase-admin` Auth/Firestore management are not granted, Employee Auth accounts are created manually in Firebase Console, and Admin-only Firestore `runTransaction` (`employeeService.ts`) + hardened `firestore.rules` manage `users`, `teamPresence`, `counters/employeeId`, `employeeIds`, and `activityLogs`. Server `firebase-admin` performs stateless `verifyIdToken()` only. |
| **Real-Time Listeners** | Bounded `onSnapshot` listeners on non-PII `teamPresence` (`status == 'active'`, excluding `email`/`phoneNumber` PII and historical `attendance`) and `active` `workSessions` (`status == 'active'`), plus live `users/{uid}` listener in `AuthContext` to enforce immediate client sign-out upon deactivation. |
| **Client SDK Config** | Explicit `getFirestore(app, firebaseConfig.firestoreDatabaseId)` loaded strictly from `import.meta.env.VITE_FIREBASE_*` (`(default)`). |
| **Timezone Standard** | All dates, `dateKey` strings, report filters, and UI clocks locked to `Asia/Kolkata`. |

---

## 5. Important Constraints & Out-of-Scope Boundaries

- **Strictly Out of Scope for v1.0:** Salary/payroll, biometric attendance, GPS/IP tracking, mandatory check-out, leave/PTO management, public registration.
- **Never** put `firebase-admin` or privileged logic in `src/` frontend code.
- **Never** use `localStorage` as the primary database.
- **Never** use hardcoded mock employee data or fake production records.
- **Design Aesthetic:** Clean, minimal SaaS dashboard (white/slate-50 surfaces, dark navy `#0F172A` text, blue `#2563EB` primary accent, subtle borders). Avoid excessive gradients, clutter, or oversized graphics.

---

## 6. Project Progress State

### Completed Work
- Initial starter repository migrated for AI Studio (`bun.lock` removed, `vite.config.ts` and `package.json` configured for port `3000`).
- All 6 foundational project documentation files present in project root (`prd.md`, `architecture.md`, `rules.md`, `design.md`, `tasks.md`, `memory.md`).
- **Phase 1 (Project Setup) Completed & Verified:**
  - Installed `react-router-dom`, `firebase`, `firebase-admin`, `eslint`, `@firebase/eslint-plugin-security-rules`.
  - Set up `server.ts` (Express + Vite middleware on `0.0.0.0:3000` with `/api/health`, `/api/auth/session`, `/api/admin/status`, and SPA fallback).
  - Modular `src/` layout established (`assets/`, `components/`, `constants/`, `contexts/`, `firebase/`, `hooks/`, `layouts/`, `pages/`, `services/`, `types/`, `utils/`).
- **Phase 2 & Phase 3 (Firebase Alignment + Authentication & Authorization) Implemented:**
  - Migrated active configuration from the historical AI Studio Starter Tier sandbox (`yielding-elf-rcb1c`, preserved only as historical migration context) to the owner's Firebase project **`employee-tracking-system-ff6aa`** (`(default)` Firestore database) via `VITE_FIREBASE_*` environment variables.
  - Wired client Firebase SDK (`src/firebase/config.ts`, `src/firebase/client.ts` with `testFirestoreConnection()`), structured `handleFirestoreError` (`src/firebase/firestoreErrors.ts`), and `ErrorBoundary`.
  - Authored `firebase-blueprint.json`, `security_spec.md`, `eslint.config.js`, and hardened `firestore.rules` covering `users`, `counters`, `employeeIds`, `websites`, `attendance`, `workSessions`, `activityLogs`, and `settings` with `website.digitalbrahmans@gmail.com` as initial Admin; linted cleanly with `@firebase/eslint-plugin-security-rules`.
  - Implemented stateless server Firebase ID Token verification (`server/firebaseAdmin.ts` reading `VITE_FIREBASE_PROJECT_ID` / `GOOGLE_CLOUD_PROJECT`) and Express RBAC middleware (`requireAuth`, `requireAdmin` in `server/middleware/auth.ts`).
  - Implemented `AuthContext` (`onAuthStateChanged`, `browserLocalPersistence` / `browserSessionPersistence`, verified email check, active profile verification, idempotent `DB001` bootstrap for verified `website.digitalbrahmans@gmail.com`), `LoginPage`, `RequireAuth`, `RequireRole`, `PublicOnlyRoute`, and role-aware `Sidebar`/`Header`.
- **Phase 4 (Employee Management) Implemented:**
  - Extended `UserProfile` (`phoneNumber`, optional `designation`) and added `employeeIds/{employeeId}` uniqueness/retirement lock collection in `firebase-blueprint.json`, `security_spec.md`, and `firestore.rules`.
  - Implemented `src/services/employeeService.ts` with atomic `runTransaction` for `DB001`, `DB002`, ... generation, retired-ID protection, Admin-only edits, activation/deactivation, and `activityLogs` audit entries.
  - Built Admin-only `EmployeesPage.tsx` (responsive desktop table + mobile cards, search, status filter, sorting, pagination, skeletons, empty/error states), `CreateEmployeeModal.tsx`, `EditEmployeeModal.tsx`, `ToggleEmployeeStatusModal.tsx`, and `EmployeeProfilePage.tsx` (`/employees/:uid`).
  - Hardened `AuthContext.tsx` with a live `onSnapshot` listener on `users/{uid}` for immediate client sign-out when deactivated and automatic `sendEmailVerification` delivery on first unverified manual login attempt.

- **Phase 5 (Attendance Management Module) Completed & Live-Verified (`employee-tracking-system-ff6aa`):**
  - Implemented `src/services/attendanceService.ts` (`AttendanceServiceError`, `getUserAttendanceForDate`, `checkInToday`, `subscribeToTodayAttendance`, `fetchMyAttendanceHistory`, `subscribeToAdminAttendanceByDate`, `fetchAdminAttendanceByRange`) strictly aligned with published `firestore.rules` (7-field whitelist, `${uid}_${dateKey}` ID, `serverTimestamp()`, `Asia/Kolkata` `dateKey`).
  - Implemented `TodayAttendanceProvider` (`src/contexts/AttendanceContext.tsx`) and `useTodayAttendance` hook (`src/hooks/useTodayAttendance.ts`), mounted in `AppShell.tsx`, with automatic listener re-subscription on `00:00 Asia/Kolkata` date rollover.
  - Built `CheckInCard.tsx`, wired live Check-In into `EmployeeDashboardPage.tsx`, and added the Header quick Check-In indicator/action in `Header.tsx`.
  - Built `EmployeeAttendanceHistory.tsx` (personal attendance query scoped via `where('uid', '==', uid)`, IST `From`/`To` date filters, responsive desktop table + mobile cards, pagination).
  - Built `AdminAttendanceDashboard.tsx` (live Daily Overview showing both Checked In and Not Checked In active employees + Date Range Logs with employee, status, and search filters + pagination) and wired both Admin (`Team Attendance` / `My Attendance` tabs) and Employee views into `AttendancePage.tsx`.
  - **Live Manual Verification Passed:** Verified `DB001` Admin bootstrap and sign-in, `DB002` employee creation via manual Firebase Auth UID workflow, employee email verification & login, employee daily IST Check-In, duplicate Check-In prevention, and real-time visibility of `DB002` attendance in the Admin Team Attendance Dashboard.

- **Phase 6 (Website Management — Code & Rules Hardened, Pending Live Test):**
  - Tightened `firestore.rules` (`isValidWebsite` URL validation for `""` or HTTP/HTTPS URLs up to 500 chars; `affectedKeys().hasOnly(['name', 'url', 'clientName', 'status', 'updatedAt'])` on `websites` updates; `allow delete: if false` preserved) and updated `security_spec.md` — **pending manual publish to `employee-tracking-system-ff6aa`**.
  - Added website validators in `src/utils/validators.ts` (`isValidWebsiteName`, `isValidClientName`, `isValidHttpUrl`, `isValidWebsiteStatus`) and `websiteUrlMax` in `src/constants/app.ts`.
  - Implemented `src/services/websiteService.ts` (`subscribeToWebsites`, `createWebsite`, `updateWebsite`, `archiveWebsite`, `isWebsiteSelectable`, `resolveWebsiteDisplayName`) with atomic `activityLogs` audit writes and non-destructive archiving.
  - Implemented `src/hooks/useWebsites.ts` gated on active auth state, providing real-time `selectableWebsites` (`active` and `maintenance` only, excluding `archived`), status breakdowns, `websitesById`, and `getWebsiteLabel`.
  - Built Admin `WebsitesPage.tsx`, `WebsiteFormModal.tsx`, and `ArchiveWebsiteModal.tsx`, wired live `Active Client Websites` KPI count into `AdminDashboardPage.tsx`, and wired `resolveWebsiteDisplayName` into `EmployeeProfilePage.tsx`.
  - Passed `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), and `npm run lint:rules` (`eslint firestore.rules`).

- **Phase 7 (Task-Based Work Tracking + 7-Day TTL Prep) & Admin Attendance Deletion (Implemented, Pending Rules Publish & Live Verification):**
  - Implemented `src/services/workSessionService.ts`, `useMyWorkSessions`, `useAdminWorkMonitor`, `StartWorkSessionModal`, `ConflictWarningModal`, `WorkSessionCard`, `EmployeeDashboardPage`, `MyWorkHistoryPage`, and `AdminDashboardPage` work session monitor (`workSessions` + `workSessionLocks`).
  - Converted Work Tracking UI to a **task-based system**: removed all elapsed timers, `useLiveWorkTicker.ts`, `computeElapsedSeconds`, `formatDuration` (from `src/utils/timezone.ts`), `Started`/`Ended` timestamps, and `Total Tracked Duration` card from Employee Dashboard, Conflict Warning Modal, My Work History, Admin Work Session Monitor, and Employee Profile active work cards while keeping internal Firestore schema (`startedAt`, `endedAt`, `durationSeconds`, `dateKey`) intact.
  - Added 7-day retention `expiresAt` support (`null` on active sessions/locks, `+7 days` on stop/release) in `src/types/index.ts`, `firebase-blueprint.json`, `firestore.rules`, and `workSessionService.ts` (automatic deletion becomes active only after manual Firestore TTL policy configuration in Firebase Console).
  - Implemented Admin-only manual attendance deletion (`allow delete: if isAdmin() && isValidId(attendanceId)` in `firestore.rules`, `previewAttendanceForDeletion` & `deleteAttendanceRecords` bounded `writeBatch` in `attendanceService.ts`, `DeleteAttendanceModal.tsx`, and trigger inside `AdminAttendanceDashboard.tsx`) with `activityLogs` (`attendance_deleted`) audit logging.

- **Phase 8 (Real-Time Team Activity — Completed & Live-Verified):**
  - Added non-PII `teamPresence/{uid}` projection schema (`firebase-blueprint.json`, `TeamPresence` in `src/types/index.ts`, `FIRESTORE_COLLECTIONS.teamPresence`) and hardened `firestore.rules` (`isValidTeamPresence` + strict Admin & self-sync read/write rules) without loosening `users` PII or historical `attendance` isolation.
  - Added `src/services/teamPresenceService.ts` (`subscribeToActiveTeamPresence`, `syncOwnTeamPresence`, bounded `reconcileTeamPresenceForAdmin`) and atomic `teamPresence/{uid}` synchronization in `firebaseService.ensureBootstrappedAdminProfile`, `employeeService` (`createEmployeeProfile`, `updateEmployeeProfile`, `updateEmployeeAccountStatus`), `attendanceService.checkInToday`, and `AttendanceContext.tsx`.
  - Created `src/hooks/useTeamActivity.ts` combining `teamPresence`, `active` `workSessions` (with optional external sessions support to avoid duplicate listeners on `AdminDashboardPage`), `websites` lookup, and `useIstClock().dateKey` for automatic IST midnight rollover.
  - Implemented `src/pages/TeamActivityPage.tsx` (live KPI cards, `All Team` / `Working` / `Available` / `Checked In` / `Not Checked In` availability filters, search, multi-website task cards, zero session timers/start-end timestamps) and wired live `Checked In Today` and `Available Employees` KPIs in `src/pages/admin/AdminDashboardPage.tsx`.

- **Phase 9 (Admin Reports & CSV Export — Completed & Live-Verified):**
  - Added pure IST date-range helpers (`shiftISTDateKey`, `getISTMonthStartDateKey`, `enumerateISTDateKeys`) in `src/utils/timezone.ts`.
  - Added `src/utils/csvExport.ts` (`sanitizeCsvCell`, `buildCsvContent`, `downloadCsvFile`) implementing RFC 4180 quoting, UTF-8 BOM, iframe-safe anchor downloads, and spreadsheet formula injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - Added `src/services/reportService.ts` (`fetchAdminReportDataset`, `buildAttendanceReportRows`, `buildWorkSessionReportRows`, `buildReportSummaries`, `buildAttendanceReportCsv`, `buildWorkSessionsReportCsv`) using bounded one-time `getDocs` queries (`limit(501)`, `teamPresence`, `websites`, `attendance`, `workSessions` by IST `dateKey`) with zero `users` PII reads, zero `firebase-admin` IAM dependencies, and zero session timer/duration/timestamp UI exposure.
  - Added `src/hooks/useAdminReports.ts` and replaced `src/pages/admin/ReportsPage.tsx` with responsive desktop/mobile Attendance, Work Tasks, and Summary Breakdown views, IST presets, filters, pagination, and one-click filtered CSV exports.
  - **Live Manual Verification Passed:** Verified both Attendance CSV and Work Sessions CSV downloads in Microsoft Excel (IST dates, employee IDs/names, statuses, websites, task descriptions) and confirmed Employee `DB002` redirects cleanly away from `/reports`.

- **Phase 10 (UI Polish, Responsive & Accessibility Audit — Implemented & Static Audit Passed, Pending Browser Verification):**
  - Hardened shared UI primitives (`Button`, `ButtonLink`, `Input`, `Select`, `Textarea`, `Modal`, `EmptyState`, `ToastContext`) and layout navigation (`AppShell` skip link, `Sidebar` drawer focus restoration & `aria-expanded`) with full keyboard focus trapping, `aria-describedby` error/helper wiring, body scroll locking, and `prefers-reduced-motion` support.
  - Eliminated nested `<Link><Button>` interactive elements using semantic `ButtonLink`, standardized `role="tablist"`/`role="tab"`/`aria-selected` with `focus-visible` outlines, aligned `xs` filter labels and `rightIcon` pagination across all employee and admin views, fixed narrow `375px` layout wrapping (`SettingsPage`, `DeleteAttendanceModal`, `ReportsPage`, `TeamActivityPage`), and verified `T10.4` codebase compliance with `rules.md`.

- **Employee Self-Service Profile (`My Profile`, Implemented, Pending Rules Publish & Live Verification):**
  - Added `My Profile` (`/profile`) under the `Account` navigation section (`src/constants/routes.ts`, `src/constants/navigation.ts`, `NavIcon.tsx`, `src/App.tsx`, `src/pages/MyProfilePage.tsx`), accessible to authenticated active employees and Admin.
  - Added optional `photoURL` (public `https://` URLs up to 500 chars, or `""` to remove; no `http://`, localhost/IP, or Base64 `data:` URIs) to `UserProfile` and `TeamPresence` (`src/types/index.ts`, `firebase-blueprint.json`), `isValidPhotoUrl` (`src/utils/validators.ts`), `VALIDATION_LIMITS.photoUrlMax` (`src/constants/app.ts`), and `EmployeeAvatar.tsx` (circular `shape="circle"`, `referrerPolicy="no-referrer"`, live preview status reporting, and automatic fallback to initials when blank, invalid, or broken).
  - Implemented **Edit Photo** flow on `MyProfilePage.tsx` (`Edit Photo` trigger near avatar, `Profile Photo URL` input, live circular preview before saving, `Save Photo`, `Cancel`, and `Remove Photo` actions) backed by `updateOwnProfilePhoto` in `src/services/employeeService.ts` (atomic `runTransaction` updating `users/{uid}.photoURL` + `updatedAt` and syncing `teamPresence/{uid}.photoURL` + `updatedAt`), alongside preserved Full Name editing (`updateOwnProfile`) and `photoURL` sync in `teamPresenceService.ts` and `useTeamActivity.ts`.
  - Propagated live `photoURL` avatars across `MyProfilePage.tsx`, `Sidebar.tsx`, `Header.tsx`, `TeamActivityPage.tsx`, `EmployeesPage.tsx`, `EmployeeProfilePage.tsx`, and `AdminAttendanceDashboard.tsx`.
  - Hardened `firestore.rules` so active employees can update ONLY `['name', 'updatedAt']` or `['photoURL', 'updatedAt']` on their own `users/{uid}` document and atomically sync `teamPresence/{uid}` verified against `getAfter(/users/$(uid)).data` (`matchesOptionalPhotoUrl`).
  - **No Firebase Storage / Billing / Base64:** Firebase Storage remains unprovisioned (`no storage.rules`, `no firebase.json`), and direct file upload is not enabled; profile photos use externally hosted public HTTPS URLs only.

### Pending Work
- Publish updated `firestore.rules` (`matchesOptionalPhotoUrl`, `isValidTeamPresence` optional `photoURL`, `users/{uid}` `photoURL` branch, and `teamPresence/{uid}` `photoURL` sync rules) to `employee-tracking-system-ff6aa` and perform live verification of Employee Self-Service Profile (`My Profile` Name & Profile Photo URL) with both `DB001` and `DB002`.
- Phase 10 manual browser & device verification (`T10.1`–`T10.3` at `375px`/`768px`/`1280px+` and keyboard walkthrough).
- Remaining live verification items (`T4.2` / `T6.1` / `T6.4` / `T7.1`–`T7.6` / `T10.5`–`T10.6`).
- Data Cleanup / Manual Deletion / Automatic Deletion / 7-day Retention work remains **postponed** for a future phase.
- Phases 11 through 12 (`T11.1` through `T12.3` in `tasks.md`) remain `[ ] Not Started`.

---

## 7. Known Issues, Assumptions & Implementation Notes

1. **Confirmed Firebase Project & Account Separation:**
   - **Firebase Project ID:** `employee-tracking-system-ff6aa`
   - **Firestore Database:** `(default)`
   - **Firebase Owner & Initial Admin Email:** `website.digitalbrahmans@gmail.com` (`DB001`)
   - **Google AI Studio Account:** `sagarsaini95416@gmail.com`
   - **Historical Note:** Prior to configuration migration, the workspace used an AI Studio-provisioned Starter Tier project (`yielding-elf-rcb1c` via `firebase-applet-config.json`). Runtime fallbacks to that project have been removed from client and server code.
2. **Backend IAM / Admin SDK Limitations:**
   - The AI Studio runtime service account does not have verified IAM permissions (`roles/datastore.user`, `roles/firebaseauth.admin`) on `employee-tracking-system-ff6aa`.
   - Server-side `firebase-admin` operations requiring IAM (`createUser`, `updateUser`, `setCustomUserClaims`, `revokeRefreshTokens`, `verifyIdToken(token, true)`, and server-side Firestore R/W) remain disabled; only stateless `verifyIdToken(token)` is active.
   - Deactivation enforcement relies on Firestore Security Rules (`isActiveUser()`) and the live `onSnapshot` listener in `AuthContext.tsx` (and does not revoke Firebase Auth refresh tokens server-side).
3. **Firebase Auth Email Verification:**
   - Manually added users in Firebase Console start with `email_verified: false`. On first valid password login, `AuthContext` triggers `sendEmailVerification(user)` and requires verification before granting Firestore/app access, keeping `firestore.rules` strict (`email_verified == true`).
4. **Initial Admin Bootstrap:**
   - First sign-in by verified `website.digitalbrahmans@gmail.com` idempotently provisions `DB001` (`users/{uid}`), `counters/employeeId` (`lastNumber: 1`), and `employeeIds/DB001` atomically without overwriting existing records.
5. **IST Midnight Rollover:**
   - Real-time `attendance` listeners filter on `dateKey == todayIST`. `TodayAttendanceProvider` and `AdminAttendanceDashboard` bind to `useIstClock().dateKey` (updated every 30s) so listeners re-subscribe automatically at `00:00 Asia/Kolkata`.
6. **Phase 5 Security Rules & Check-Out Compatibility Findings:**
   - **Check-In Only Boundary:** Published `firestore.rules` (`isValidAttendanceRecord` `hasOnly(['id', 'uid', 'employeeId', 'employeeName', 'dateKey', 'checkedInAt', 'timezone'])` and `allow update: if isAdmin()`) matches `prd.md` (`FR-301`, `BR-03`) and prohibits employee Check-Out or working-duration fields on `attendance`.
   - **`allow get` vs `allow list` on `attendance`:** Published `allow get` checks `existing().uid == request.auth.uid`, which fails with `PERMISSION_DENIED` on non-existent docs for non-admin employees. Client reads (`getUserAttendanceForDate`, `subscribeToTodayAttendance`) use `allow list` queries (`where('uid', '==', uid)` + `where('dateKey', '==', dateKey)` + `limit(1)`), and non-admin check-ins use direct `setDoc` (`create`) with race re-querying instead of `transaction.get()`.

---

## 8. Decisions That Must Not Be Changed Without Approval

1. **Two roles only (`admin`, `employee`)** and **no public registration**.
2. **Employee ID format `DB001`, `DB002`, ...** (`^DB\d{3,}$`) editable by Admin only.
3. **Attendance is Check-In only** (once per `Asia/Kolkata` day, no mandatory check-out).
4. **Attendance and website work sessions are independent.**
5. **Concurrent multi-website work sessions** with independent start/stop per session.
6. **Pre-start Conflict Warning Dialog** allowing collaborative continuation.
7. **`Asia/Kolkata` timezone** across all dates, timestamps, and reports.
8. **Real Firebase Auth + Firestore** (never replaced with `localStorage` or mock data).

---

## 9. AI DEVELOPMENT CONTINUITY RULES

1. Always read `memory.md` before making project changes.
2. Read relevant sections of `prd.md`, `architecture.md`, `rules.md`, and `design.md` before implementing features.
3. Always update `tasks.md` after completing a development task.
4. Update `memory.md` when an important architecture or business decision changes.
5. Never contradict finalized product requirements.
6. Never remove working features when implementing new features.
7. Never replace real Firebase integration with mock data.
8. Ask before making major architectural changes.
9. Maintain consistency across all six documentation files.
10. If documentation conflicts, identify the conflict and ask for clarification instead of silently choosing a different requirement.
