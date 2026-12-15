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
- **Attendance and website work sessions are strictly independent** (checking in does not start work; starting/stopping work does not affect attendance).

### 3.4 Website Work Tracking Rules
- Employees can work on **multiple websites simultaneously** (concurrent active sessions).
- Each work session stores: `employee` (`uid`, `employeeId`, `employeeName`), `website` (`websiteId`, `websiteName`), `description`, `startedAt`, `endedAt`, `durationSeconds`, `status` (`active` | `completed`).
- Employees can start and stop individual work sessions independently; **stopping one session must never stop other sessions**.

### 3.5 Website Conflict Warning & Collaboration
- Before starting a work session on a website, the system checks if another employee already has an `active` session on that website.
- If yes, display a **Conflict Warning Dialog** showing the active employee's **name**, **`DB###` ID**, and **current work description**.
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
| **Firestore Collections** | `counters/employeeId`, `users/{uid}`, `websites/{websiteId}`, `attendance/{uid}_{YYYY-MM-DD}`, `workSessions/{sessionId}` |
| **Attendance Uniqueness** | Deterministic doc ID `${uid}_${dateKey}` created server-side via `POST /api/attendance/check-in` using `FieldValue.serverTimestamp()`. |
| **Privileged Operations** | Express `/api/*` endpoints with `firebase-admin` handle account creation, `DB###` ID generation/editing, Custom Claims, IST check-in, session start/stop timestamps, and CSV export. |
| **Real-Time Listeners** | Bounded `onSnapshot` listeners only for active `users`, today's IST `attendance`, and `active` `workSessions`. Historical views use paginated `getDocs` (`limit()` + `startAfter()`). |
| **Client SDK Config** | Explicit `getFirestore(app, firebaseConfig.firestoreDatabaseId)` loaded from `firebase-applet-config.json`. |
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
- Initial starter repository inspected (`package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `metadata.json`, `src/`).
- All 6 foundational project documentation files created and cross-checked in project root:
  - `prd.md`
  - `architecture.md`
  - `rules.md`
  - `design.md`
  - `tasks.md`
  - `memory.md`

### Pending Work
- All implementation tasks (`T1.1` through `T12.3` in `tasks.md`) are currently `[ ] Not Started`.

---

## 7. Known Issues, Assumptions & Implementation Notes

1. **Firebase Project Ownership & Admin SDK IAM Requirement (CRITICAL):**
   - Because this application uses server-side `firebase-admin` (for creating employee accounts, setting Custom Claims, and server-side Firestore transactions), it requires a **user-owned Firebase / Google Cloud project** with billing enabled so the runtime service account can be granted `roles/datastore.user` and `roles/firebaseauth.admin`.
   - Google-hosted Starter Tier projects created automatically without user billing/IAM ownership do **not** permit server-side Admin SDK Firestore/Auth management. Verify project ownership before Phase 2 implementation.
2. **Firebase Auth Provider Requirement:**
   - Default AI Studio Firebase provisioning enables Google Sign-In only; because Admin creates employee accounts with email/password credentials (or Google-linked emails), **Email/Password Sign-In** must be enabled in Firebase Console (with self-signup disabled in app UI and blocked by rules) if email/password login is used. Confirm preferred login method (Email/Password vs Admin-allowlisted Google Sign-In) during Phase 2/3 setup.
3. **Initial Admin Bootstrap:**
   - Since public registration is disabled, the very first Admin account must be bootstrapped via a one-time server CLI script or controlled initial admin setup (e.g., seeded/bootstrapped by project owner email) before the Admin can log in and create `DB001`+ employees.
4. **IST Midnight Rollover:**
   - Real-time `attendance` listeners filter on `dateKey == todayIST`. Frontend hooks must check periodically (e.g., every 60 seconds) whether `getISTDateKey()` has rolled over at `00:00 Asia/Kolkata` and re-subscribe automatically.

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
