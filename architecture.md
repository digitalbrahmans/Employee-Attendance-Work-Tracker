# Technical Architecture Document
## Digital Brahmans – Employee Attendance & Work Tracker

**Version:** 1.0  
**Target Stack:** React 19 + TypeScript + Tailwind CSS + Node.js/Express + Firebase Auth & Cloud Firestore  

---

## 1. System Overview

The **Digital Brahmans – Employee Attendance & Work Tracker** follows a hybrid **Real-Time Client + Privileged Server** architecture:

1. **Frontend (React SPA via Vite):** Connects directly to Firebase Auth for user sign-in and uses the Cloud Firestore Client SDK (`onSnapshot`, transactions, bounded queries, and `writeBatch`) for task-based work session tracking, Admin employee/website/attendance management, and real-time views governed by `firestore.rules`.
2. **Backend (Node.js + Express in `server.ts` + Netlify Function `netlify/functions/api.ts`):** Serves `/api/health` and stateless Firebase ID Token verification (`/api/auth/session`, `/api/admin/status`) without requiring `firebase-admin` project IAM permissions.

---

## 2. Architecture Decisions

| Decision | Choice | Rationale |
| :--- | :--- | :--- |
| **Privileged Account Creation** | Server-side Express API (`/api/admin/employees`) using Firebase Admin SDK | Prevents exposing admin credentials or allowing public signups; guarantees atomic Employee ID assignment and Auth Custom Claims creation in one workflow. |
| **RBAC Enforcement** | Dual-layer: Firebase Auth Custom Claims (`role`, `employeeId`) + Firestore `users/{uid}` document + `firestore.rules` | Custom claims enable fast, zero-read rule checks (`request.auth.token.role == 'admin'`), while `users/{uid}` supports rich UI profiles and instant active-status checks. |
| **Daily Attendance Uniqueness** | Deterministic document ID `{uid}_{YYYY-MM-DD}` (IST) created via `POST /api/attendance/check-in` | Guarantees at most 1 check-in per employee per `Asia/Kolkata` calendar day, eliminates client clock tampering, and prevents double-click race conditions. |
| **Work Session Lifecycle** | Firestore `workSessions` documents with `serverTimestamp()` (`startedAt`, `endedAt`) | Allows independent start/stop per session across multiple concurrent websites without coupling to attendance state. |
| **Real-Time Team Sync** | Firestore `onSnapshot` on non-PII `teamPresence` (`status == 'active'`) + `active` `workSessions` | Delivers sub-second live updates (`Working`, `Available`, `Not Checked In`) to active employees without exposing `users` PII or historical `attendance`. |
| **Timezone Standard** | Server & client date formatting locked to `Asia/Kolkata` via `Intl.DateTimeFormat` | Ensures consistent IST dates regardless of browser/container OS timezone (e.g., UTC in Cloud Run). |

---

## 3. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser (React + TypeScript + Tailwind CSS)"]
        UI["Dashboard & Views"]
        AuthCtx["AuthProvider (onAuthStateChanged)"]
        FSClient["Firestore Client SDK (onSnapshot / queries)"]
        APIClient["REST Client (Bearer Firebase ID Token)"]
    end

    subgraph Server["Node.js / Express (server.ts, Port 3000)"]
        ViteMW["Vite Middleware / Static Dist"]
        AuthMW["verifyFirebaseToken + requireAdmin Middleware"]
        AdminRoutes["/api/admin/* (Employees, IDs, Reports)"]
        AttendRoute["/api/attendance/check-in (IST Server Time)"]
        FBAdmin["Firebase Admin SDK (Auth + Firestore)"]
    end

    subgraph Firebase["Google Firebase"]
        FBAuth["Firebase Authentication"]
        Firestore["Cloud Firestore (firestore.rules)"]
    end

    UI --> AuthCtx
    AuthCtx --> FBAuth
    UI --> FSClient
    FSClient <-->|Real-time Listeners & Queries| Firestore
    UI --> APIClient
    APIClient -->|HTTPS + ID Token| AuthMW
    AuthMW --> AdminRoutes
    AuthMW --> AttendRoute
    AdminRoutes --> FBAdmin
    AttendRoute --> FBAdmin
    FBAdmin -->|Privileged R/W & User Creation| FBAuth
    FBAdmin -->|Transactions & Server Timestamps| Firestore
```

---

## 4. Frontend Architecture

### 4.1 Directory Structure
- `src/firebase/` (`config.ts`, `client.ts`, `firestoreErrors.ts`) — Initializes Firebase App, `getAuth(app)`, and `getFirestore(app, firebaseConfig.firestoreDatabaseId)` strictly from `import.meta.env.VITE_FIREBASE_*` (`employee-tracking-system-ff6aa`, `(default)` database), plus startup `testConnection()`.
- `src/utils/timezone.ts` & `src/utils/csvExport.ts` — `Asia/Kolkata` (`IST`) date key (`YYYY-MM-DD`), IST range helpers (`shiftISTDateKey`, `getISTMonthStartDateKey`), and formula-safe RFC 4180 CSV export builder.
- `src/firebase/firestoreErrors.ts` — Structured `OperationType`, `FirestoreErrorInfo`, and `handleFirestoreError()` helper.
- `src/types/` — Shared TypeScript interfaces (`UserProfile`, `TeamPresence`, `Website`, `AttendanceRecord`, `WorkSession`, `WorkSessionLock`, `ConflictMatch`, `ActivityLog`).
- `src/contexts/AuthContext.tsx` — Tracks `firebaseUser`, `profile`, `role`, `authReady`, and sign-in/sign-out methods; blocks access if `profile.status !== 'active'`.
- `src/hooks/` — Custom hooks (`useTeamActivity`, `useMyWorkSessions`, `useAdminWorkMonitor`, `useAdminReports`, `useWebsites`, `useTodayAttendance`, `useIstClock`).
- `src/components/` — Reusable UI primitives (buttons, modals, conflict warning dialog, status badges, tables, skeletons) and layout shell (Sidebar, Header).
- `src/pages/` — Route views for Login, Employee Dashboard, Team Activity, My Attendance, My Work History, My Profile (`/profile`), Settings, and Admin pages (Overview, Employees, Websites, Attendance Logs, Live Monitor, Work History & Reports).

### 4.2 Auth Readiness Gate
No Firestore `onSnapshot` listener or authenticated API call runs until `AuthContext` resolves `authReady === true`, `firebaseUser !== null`, and `profile?.status === 'active'`.

---

## 5. Backend Architecture (`server.ts`)

### 5.1 Express + Vite Integration
- Runs on port `3000` (`0.0.0.0`) as required by the runtime environment.
- In development (`NODE_ENV !== 'production'`), mounts Vite via `vite.middlewares`.
- In production, serves the built `dist/` assets with SPA fallback to `index.html`.
- API routes are mounted under `/api/*` before the SPA fallback.

### 5.2 Firebase Admin SDK Initialization & Project Ownership Note
- Uses `firebase-admin/app` and `firebase-admin/auth` (`verifyIdToken`) with `projectId` resolved from `VITE_FIREBASE_PROJECT_ID` or `GOOGLE_CLOUD_PROJECT` (`employee-tracking-system-ff6aa`) and database ID `(default)`.
- **Important Infrastructure Constraint:** Server-side `firebase-admin` operations requiring IAM (`createUser`, `setCustomUserClaims`, server Firestore writes, `verifyIdToken(..., true)`) remain disabled unless runtime IAM permissions are explicitly verified. Stateless `verifyIdToken(token)` operates without IAM permissions.
- Never store or commit service account JSON key files.

### 5.3 Authentication & Authorization Middleware
1. `requireAuth`: Extracts `Authorization: Bearer <idToken>`, verifies via `adminAuth.verifyIdToken(token)`, verifies the user's Firestore `users/{uid}` status is `active`, and attaches `req.user = { uid, email, role, employeeId, name }`.
2. `requireAdmin`: Checks `req.user.role === 'admin'` (verified from Custom Claims and/or `users/{uid}` document). Returns `403 Forbidden` otherwise.

---

## 6. Authentication Flow

```mermaid
sequenceDiagram
    actor Admin
    actor Employee
    participant FE as React App
    participant API as Express Backend
    participant Auth as Firebase Auth
    participant DB as Cloud Firestore

    Note over Admin,DB: Admin Creates Employee Account (No Public Signup)
    Admin->>FE: Submit Create Employee Form (name, email, password, designation, role)
    FE->>API: POST /api/admin/employees (Bearer Admin ID Token)
    API->>API: Verify Admin Token & Role
    API->>DB: Transaction: Increment counters/employeeId -> "DB001"
    API->>Auth: createUser(email, password, displayName)
    API->>Auth: setCustomUserClaims(uid, { role, employeeId })
    API->>DB: Set users/{uid} document
    API-->>FE: 201 Created { uid, employeeId: "DB001", ... }

    Note over Employee,DB: Employee Sign-In
    Employee->>FE: Enter Email & Password (or Admin-provisioned Google account)
    FE->>Auth: signInWithEmailAndPassword()
    Auth-->>FE: ID Token + Claims (role, employeeId)
    FE->>DB: Fetch users/{uid} & verify status == "active"
    FE-->>Employee: Route to Employee Dashboard
```

---

## 7. Firestore Database Structure & Schemas

### 7.1 Collections Overview
1. `counters/employeeId` (singleton monotonic counter document, Admin-only in `firestore.rules`)
2. `employeeIds/{employeeId}` (atomic uniqueness & retired-ID lock documents, Admin-only in `firestore.rules`)
3. `users/{uid}` (canonical employee and admin profiles — Admin or self-read only to protect PII)
4. `teamPresence/{uid}` (minimal non-PII live presence projection: `uid`, `employeeId`, `name`, `designation`, optional `photoURL`, `status`, `todayDateKey`, `checkedInAt`, `updatedAt`)
5. `websites/{websiteId}` (client websites registry)
6. `attendance/{uid}_{YYYY-MM-DD}` (daily IST check-ins)
7. `workSessions/{sessionId}` (concurrent task-based website work sessions with `expiresAt` TTL support)
8. `workSessionLocks/{uid}_{websiteId}` (per-user/per-website duplicate active session guard with `expiresAt` TTL support)
9. `activityLogs/{logId}` (immutable Admin audit trail for employee, website, and attendance deletion events)
10. `settings/{settingId}` (workspace configuration)

> **Security Rules & Auth Note:** Client `firestore.rules` enforce verified-email checks (`request.auth.token.email_verified == true`) and verify roles directly against `users/{uid}` (plus the verified initial Admin email `website.digitalbrahmans@gmail.com`). Active project is `employee-tracking-system-ff6aa` using the `(default)` Firestore database. Employee Auth accounts are created in Firebase Console and registered via Admin-only Firestore `runTransaction` over `counters/employeeId`, `employeeIds/{employeeId}`, `users/{uid}`, and `activityLogs`. Server-side `verifyIdToken` operates statelessly without requiring project IAM.

### 7.2 Collection Schemas

#### `counters/employeeId`
| Field | Type | Description |
| :--- | :--- | :--- |
| `lastNumber` | `number` | Monotonically increasing integer (starts at `0`, increments to `1` -> `DB001`). |
| `updatedAt` | `Timestamp` | Last increment server timestamp. |

#### `users/{uid}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `uid` | `string` | Matches Firebase Auth `uid` and document ID. |
| `employeeId` | `string` | Unique, matches `^DB\d{3,}$` (e.g., `DB001`). Admin-editable only. |
| `name` | `string` | Full name (2–100 chars). |
| `email` | `string` | Lowercase company email, unique. |
| `phoneNumber` | `string` | Optional contact phone number (0–30 chars). |
| `photoURL` | `string` | Optional public `https://` profile photo URL (0–500 chars; empty `""` restores initials fallback; no Firebase Storage/Base64). |
| `role` | `'admin' \| 'employee'` | Authorization role. |
| `designation` | `string` | Optional job title (0–80 chars). |
| `status` | `'active' \| 'inactive'` | Inactive users cannot log in or read/write data. |
| `createdAt` | `Timestamp` | Server timestamp. |
| `updatedAt` | `Timestamp` | Server timestamp. |
| `createdBy` | `string` | Admin `uid` who created the account. |

#### `teamPresence/{uid}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `uid` | `string` | Matches `users/{uid}` and document ID. |
| `employeeId` | `string` | `DB###` Employee ID synced from `users/{uid}`. |
| `name` | `string` | Display name synced from `users/{uid}`. |
| `designation` | `string` | Optional studio role/title synced from `users/{uid}`. |
| `photoURL` | `string` | Optional public `https://` avatar URL synced from `users/{uid}` (0–500 chars). |
| `status` | `'active' \| 'inactive'` | Active accounts only are returned in active Team Activity queries (`status == 'active'`). |
| `todayDateKey` | `string` | `YYYY-MM-DD` (IST) of latest check-in, or `""` if not yet checked in. |
| `checkedInAt` | `Timestamp \| null` | Matches `attendance/{uid}_{todayDateKey}.checkedInAt`, or `null`. |
| `updatedAt` | `Timestamp` | Server timestamp (`request.time`). |

#### `websites/{websiteId}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `string` | Firestore auto-ID. |
| `name` | `string` | Client website display name (2–120 chars). |
| `url` | `string` | Valid `https://` or `http://` URL (or empty string if internal/staging). |
| `clientName` | `string` | Optional client/company name (0–100 chars). |
| `status` | `'active' \| 'maintenance' \| 'archived'` | Only `active` (and optionally `maintenance`) websites appear in session-start selector. |
| `createdAt` | `Timestamp` | Server timestamp. |
| `updatedAt` | `Timestamp` | Server timestamp. |
| `createdBy` | `string` | Admin `uid`. |

#### `attendance/{uid}_{YYYY-MM-DD}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `string` | Deterministic ID: `${uid}_${dateKey}` (prevents >1 check-in/day). |
| `uid` | `string` | Employee Auth UID. |
| `employeeId` | `string` | Snapshot of `DB001` at check-in time. |
| `employeeName` | `string` | Snapshot of employee name. |
| `dateKey` | `string` | `YYYY-MM-DD` strictly in `Asia/Kolkata` timezone. |
| `checkedInAt` | `Timestamp` | Server timestamp at check-in. |
| `timezone` | `string` | Literal `'Asia/Kolkata'`. |

#### `workSessions/{sessionId}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `string` | Firestore auto-ID. |
| `uid` | `string` | Employee Auth UID. |
| `employeeId` | `string` | Snapshot of `DB001`. |
| `employeeName` | `string` | Snapshot of employee name. |
| `websiteId` | `string` | Reference to `websites/{websiteId}`. |
| `websiteName` | `string` | Denormalized website name for resilient history display. |
| `description` | `string` | Task summary (3–500 chars). |
| `status` | `'active' \| 'completed'` | Session state. |
| `dateKey` | `string` | `YYYY-MM-DD` in `Asia/Kolkata` when session started. |
| `startedAt` | `Timestamp` | Server timestamp on creation (retained internally; not displayed in Work Tracking UI). |
| `endedAt` | `Timestamp \| null` | `null` while `active`; server timestamp when stopped (retained internally). |
| `durationSeconds` | `number` | `0` while `active`; server-bounded integer on stop (retained internally). |
| `createdAt` | `Timestamp` | Server timestamp. |
| `updatedAt` | `Timestamp` | Server timestamp. |
| `expiresAt` | `Timestamp \| null` | `null` while `active` (never expires); `+7 days` once `completed` for Firestore TTL cleanup. |

#### `workSessionLocks/{uid}_{websiteId}`
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `string` | Deterministic `${uid}_${websiteId}` lock ID. |
| `uid` | `string` | Employee Auth UID. |
| `websiteId` | `string` | Website ID. |
| `sessionId` | `string` | Active `workSessions` ID while `active == true`; `""` when released. |
| `active` | `boolean` | Prevents duplicate concurrent sessions by the same employee on the same website. |
| `updatedAt` | `Timestamp` | Server timestamp. |
| `expiresAt` | `Timestamp \| null` | `null` while `active == true`; `+7 days` once released (`active == false`) for Firestore TTL cleanup. |

### 7.2.1 7-Day Data Retention & Firestore TTL Architecture
- **Why Firestore TTL (`expiresAt`) vs Server/Client Cleanup:** Netlify Functions (`netlify/functions/api.ts`) are HTTP request handlers and `firebase-admin` lacks project IAM (`roles/datastore.user`) on `employee-tracking-system-ff6aa`, while client-side global deletion across all users would violate least-privilege boundaries. Cloud Firestore's native **Time-to-Live (TTL)** policy deletes expired documents server-side with zero IAM changes and zero paid scheduler infrastructure once configured in Firebase Console.
- **Retention Classification Matrix:**
  - **7-Day Auto-Cleanup Eligible (requires Firebase Console TTL policy on `expiresAt`):** `workSessions` where `status == 'completed'` (`expiresAt` set +7 days on stop) and `workSessionLocks` where `active == false` (`expiresAt` set +7 days on release).
  - **Protected Live Operational State:** `workSessions` with `status == 'active'` and `workSessionLocks` with `active == true` write `expiresAt: null`, which Firestore TTL ignores.
  - **Never Auto-Deleted:** `users`, Firebase Auth accounts, `counters/employeeId`, `employeeIds`, `websites`, `settings`, `attendance` (deleted only by explicit Admin action), and `activityLogs` (contains only Admin security/administrative audit events: `employee_*`, `website_*`, `attendance_deleted`).
- **Pre-TTL Legacy Limitation:** Historical `workSessions` / `workSessionLocks` written before `expiresAt` existed lack the field and are not removed by Firestore TTL automatically.
- **Manual Firebase Console Setup Required:** Enable Firestore TTL policies on collection group `workSessions` (field `expiresAt`) and `workSessionLocks` (field `expiresAt`), and publish the updated `firestore.rules`.

### 7.3 Required Composite Indexes
- `workSessions`: `(uid ASC, status ASC, startedAt DESC)` — employee active & completed sessions.
- `workSessions`: `(websiteId ASC, status ASC)` — pre-start conflict check.
- `workSessions`: `(status ASC, startedAt DESC)` — real-time Team Activity & Admin live monitor.
- `workSessions`: `(dateKey DESC, startedAt DESC)` — Admin history & reports.
- `attendance`: `(dateKey ASC, checkedInAt ASC)` — today's team attendance & Admin logs.
- `attendance`: `(uid ASC, dateKey DESC)` — employee personal attendance history.

---

## 8. API Design (Express `/api/*`)

All endpoints (except `/api/health`) require `Authorization: Bearer <Firebase ID Token>`.

| Method & Path | Auth | Purpose | Request Body / Params | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | Liveness check | — | `{ status: 'ok', timezone: 'Asia/Kolkata' }` |
| `POST /api/admin/employees` | Admin | Create Firebase Auth user + assign sequential `DB###` ID + create `users/{uid}` | `{ name, email, password, designation, role }` | `201` `{ user }` |
| `PATCH /api/admin/employees/:uid` | Admin | Edit employee profile, status, role, and/or Employee ID (with uniqueness check) | `{ name?, designation?, role?, status?, employeeId? }` | `200` `{ user }` |
| `POST /api/admin/employees/:uid/reset-password` | Admin | Set/reset employee password via Admin Auth | `{ newPassword }` | `200` `{ success: true }` |
| `POST /api/attendance/check-in` | Authenticated Active User | Server-authoritative daily check-in in `Asia/Kolkata` | `{}` (empty body; `uid` taken from verified token) | `201` `{ attendance }` or `409` if already checked in today |
| `POST /api/sessions/start` | Authenticated Active User | Optional server-timestamped start (or validated direct Firestore write) | `{ websiteId, description, acknowledgeConflict }` | `201` `{ session }` |
| `POST /api/sessions/:sessionId/stop` | Owner or Admin | Stop single active session, compute server duration | `{}` | `200` `{ session }` |
| `GET /api/admin/reports/export` | Admin | Export filtered Attendance or Work Sessions CSV | `?type=attendance\|sessions&from=YYYY-MM-DD&to=YYYY-MM-DD&uid=&websiteId=` | `200` `text/csv` attachment |

> **Note on Work Sessions Start/Stop:** Running session start/stop through `/api/sessions/start` and `/api/sessions/:sessionId/stop` (with Firestore `onSnapshot` reading `workSessions` in real time) guarantees 100% server-authoritative `startedAt`, `endedAt`, `durationSeconds`, and `dateKey` in `Asia/Kolkata`. Alternatively, if direct client Firestore writes are used for sessions, `firestore.rules` must enforce `startedAt == request.time`, `endedAt == request.time`, and `status` transitions. **Architecture Decision:** Use Express API endpoints for `check-in`, `sessions/start`, and `sessions/:id/stop` so `durationSeconds` and IST `dateKey` are always server-calculated, while Firestore `onSnapshot` powers all real-time reads!

---

## 9. Core Workflows

### 9.1 Employee ID Generation Strategy
1. Admin submits Create Employee request.
2. Backend validates email uniqueness and fields.
3. Inside a Firestore `runTransaction`:
   - Read `counters/employeeId` (initialize `{ lastNumber: 0 }` if absent).
   - Loop/increment `nextNum = lastNumber + 1` and format `candidate = "DB" + String(nextNum).padStart(3, "0")`.
   - Query `users` where `employeeId == candidate` to guarantee no collision with any manually edited Admin ID (e.g., if Admin previously manually assigned `DB005`). If a collision exists, keep incrementing until an unused `DB###` ID is found.
   - Persist updated `lastNumber` on `counters/employeeId`.
4. Create Auth user + custom claims (`role`, `employeeId`) + `users/{uid}` document. If Auth creation succeeds but Firestore user write fails, roll back Auth user so no orphaned accounts remain.

### 9.2 Attendance Flow (Check-In Only + Admin Manual Deletion)
1. User clicks **Check In Now** on the dashboard, Attendance page, or Header quick action.
2. Client `attendanceService.checkInToday()` validates active status (`status === 'active'`) and profile fields, computes `dateKey` in `Asia/Kolkata` (`YYYY-MM-DD`), and assigns deterministic `docId = "${uid}_${dateKey}"`.
3. Client writes `attendance/{docId}` with `serverTimestamp()` (`checkedInAt`) and exact 7-field schema (`id`, `uid`, `employeeId`, `employeeName`, `dateKey`, `checkedInAt`, `timezone`). `firestore.rules` verifies `isIstDateKeyForTimestamp(incoming().dateKey, request.time)`, `incoming().checkedInAt == request.time`, and blocks duplicate/non-admin updates (`allow update: if isAdmin()`).
4. Real-time `onSnapshot` listeners (`TodayAttendanceProvider` and Admin `subscribeToAdminAttendanceByDate`) immediately reflect Checked-In status and IST time, re-subscribing automatically on `00:00 Asia/Kolkata` rollover.
5. **Admin Manual Attendance Deletion:** Inside `AdminAttendanceDashboard`, Admin opens `DeleteAttendanceModal`, chooses `From Date` / `To Date` (IST) and `All Employees` or selected employees, runs a read-only preview (`previewAttendanceForDeletion`), confirms exact count, and deletes only the previewed `attendance` docs via bounded `writeBatch` (`<= 400` deletes/batch) + minimal-PII `activityLogs` audit write (`attendance_deleted`).

### 9.3 Work Session Lifecycle & Conflict Detection

```mermaid
flowchart TD
    A["Employee clicks 'Start Work Session'"] --> B["Select Active Website & Enter Description"]
    B --> C["Query active workSessions where websiteId == selected AND status == 'active'"]
    C --> D{"Any active sessions by OTHER employees?"}
    D -- No --> G["POST /api/sessions/start"]
    D -- Yes --> E["Show Conflict Warning Dialog (Employee Name, ID, Task Description, Elapsed Time)"]
    E --> F{"Employee Choice"}
    F -- Cancel --> H["Abort (No session created)"]
    F -- Continue Anyway --> G
    G --> I["Create workSessions doc (status: 'active', startedAt: serverTimestamp)"]
    I --> J["Real-time onSnapshot updates Employee & Team Activity"]
    J --> K["Employee clicks 'Stop' on specific session card"]
    K --> L["POST /api/sessions/:id/stop (status: 'completed', endedAt: serverTimestamp, durationSeconds)"]
    L --> M["Only that session stops; other active sessions continue"]
```

---

## 10. Real-Time Synchronization & Quota Efficiency

To stay well within Firestore read/update limits while delivering instant live updates without exposing PII:
- **Listener 1 (`teamPresence`):** Listen to `teamPresence` where `status == 'active'` (non-PII fields only; 3–5 documents typical, bounded `limit(200)`). Compare `presence.todayDateKey === useIstClock().dateKey` locally so IST midnight rollover resets `checkedInToday` across connected clients with zero extra writes.
- **Listener 2 (`workSessions` active):** Listen to `workSessions` where `status == 'active'` (bounded to currently running tasks). `AdminDashboardPage` passes `useAdminWorkMonitor().activeSessions` into `useTeamActivity` so no duplicate listener is opened.
- **Historical & Reporting Views (`ReportsPage.tsx`, Attendance History, Work History):** Use bounded one-time `getDocs` queries (`limit(501)` truncation check on reports; single-field `dateKey` range filters + `teamPresence`/`websites` lookup with zero `users` PII reads), **not** unbounded `onSnapshot` listeners.
- **CSV Export (`src/utils/csvExport.ts` & `src/services/reportService.ts`):** Because `firebase-admin` lacks runtime project IAM (`roles/datastore.user`), CSV exports are built client-side strictly inside the `<RequireRole allowedRoles={['admin']}>` workspace from Admin-only Firestore reads, using RFC 4180 quoting, UTF-8 BOM, and OWASP formula-injection escaping (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## 11. Security Architecture

1. **Zero Public Signup:** Firebase Console Email/Password self-registration is never exposed in UI; Firebase Security Rules block unauthenticated reads/writes completely (`allow read, write: if false` default deny).
2. **Firestore Security Rules (`firestore.rules`):**
   - Helper functions: `isSignedIn()`, `isActiveUser()`, `isAdmin()`, `isBootstrappedAdmin()`.
   - `users`: Strict self-get/list or Admin read (`email`/`phoneNumber` PII never exposed to other employees); Admin controls all employee lifecycle/identity edits, while active verified users may self-update strictly `['name', 'updatedAt']` or `['photoURL', 'updatedAt']` on their own document.
   - `teamPresence`: Active verified users can list `status == 'active'` docs (minimal non-PII fields only, including optional `photoURL`); Admin writes are cross-checked against `getAfter(/users/$(uid))` and `attendance`; employees may only self-initialize (`getAfter(/users/$(uid))`), sync `todayDateKey`/`checkedInAt` matching `getAfter(/attendance/$(uid + '_' + todayDateKey))`, or atomically sync `['name', 'updatedAt']` or `['photoURL', 'updatedAt']` matching `getAfter(/users/$(uid)).data`.
   - `websites`: Active authenticated users can read; only Admin can create/update; deletes denied.
   - `attendance`: Active employees can create their own daily check-in (`{uid}_{dateKey}` matching IST `request.time`) and read their own history; Admin can read/update/delete.
   - `workSessions` & `workSessionLocks`: Active authenticated users can read `active` sessions and their own sessions; creates/stops validated against non-archived websites, `workSessionLocks`, and `request.time`.
   - `counters` & `employeeIds`: Admin-only `get`/`create`/`update`, `list` and `delete` denied.
3. **Token Verification:** Every Express API route verifies the Firebase ID token statelessly and checks verified email.

---

## 12. Error Handling & Deployment Architecture

### 12.1 Error Handling
- **Frontend:** `handleFirestoreError(error, operationType, path)` logs structured JSON context and passes critical failures to an `ErrorBoundary`, while user-action errors show non-blocking toast notifications.
- **Backend:** Centralized Express error handler returning uniform `{ error: { code, message } }` JSON payloads without leaking stack traces in production.

### 12.2 Deployment & Environment Variables
- **Hosting:** Single Node.js service (`npm run build` -> `npm start` running `tsx server.ts` or compiled `node server.js` on port `3000`) serving both API and static Vite bundle, backed by Firebase Auth + Cloud Firestore.
- **Environment Variables (`.env.example`):**
  - `APP_URL`: Hosted application URL.
  - `PORT`: `3000` (default).
  - `VITE_FIREBASE_*` / `GOOGLE_CLOUD_PROJECT`: Firebase project (`employee-tracking-system-ff6aa`) and `(default)` Firestore database configuration via AI Studio Secrets (no hardcoded secrets).

---

## 13. Scalability Considerations

While Digital Brahmans currently has 3–4 employees and 1 Admin, the architecture scales cleanly to 50–100+ employees without structural changes:
- `attendance/{uid}_{dateKey}` scales `O(1)` per check-in with zero query overhead for duplicate detection.
- `status == 'active'` listeners scale linearly with concurrent active sessions, independent of total historical records.
- Historical tables use composite-indexed `limit()` + cursor pagination so years of session history never degrade dashboard load times.
