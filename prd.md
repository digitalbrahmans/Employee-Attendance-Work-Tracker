# Product Requirements Document (PRD)
## Digital Brahmans – Employee Attendance & Work Tracker

**Version:** 1.0  
**Status:** Finalized for Implementation  
**Timezone Standard:** `Asia/Kolkata` (IST, UTC+05:30)  

---

## 1. Product Overview

**Digital Brahmans – Employee Attendance & Work Tracker** is a private, internal web application built for **Digital Brahmans**, a web development agency with 3–4 employees and 1 Admin/Manager. The platform provides a single source of truth for daily employee attendance (check-in only) and real-time tracking of which team members are actively working on which client websites.

The application enables employees to check in once per day, start and stop multiple concurrent website work sessions independently, receive proactive conflict alerts when another teammate is already working on the same website, and view live team availability and active tasks. The Admin/Manager gets centralized oversight to provision employee accounts, manage Employee IDs (`DB001`, `DB002`, ...), maintain the client website registry, monitor live sessions, inspect attendance and work histories, and export CSV reports.

---

## 2. Problem Statement

In a small, fast-moving web development studio managing multiple client websites concurrently:
1. **Visibility Gaps:** Team members and the manager lack an instant view of who has checked in for the day, who is available, and who is actively working on which client website.
2. **Accidental Overlap & Code/Content Collisions:** Two developers or designers can unknowingly edit the same client website or CMS simultaneously without coordinating, causing overwritten changes or duplicated effort.
3. **Fragmented Tracking:** Relying on chat messages or spreadsheets makes it difficult to review historical work logs per website or per employee, or to generate clean operational reports.
4. **Controlled Access Needs:** Because this is an internal company tool, self-service public registration poses a security risk; accounts must be strictly provisioned and managed by the Admin.

---

## 3. Product Goals

| Goal ID | Goal | Measurable Outcome |
| :--- | :--- | :--- |
| **G-1** | Establish effortless daily attendance tracking | Employees complete daily check-in in 1 click, recorded with server-side `Asia/Kolkata` date and timestamp, with zero duplicate check-ins per day. |
| **G-2** | Provide real-time visibility into active website work | Authenticated team members see live attendance status, active websites, task descriptions, and available teammates within < 2 seconds of any state change. |
| **G-3** | Prevent uncoordinated edits on client websites | 100% of new work session starts check for active sessions on the target website and display a conflict warning naming the active employee(s) and task(s) before proceeding. |
| **G-4** | Support realistic multi-tasking workflows | Employees can run multiple independent website work sessions simultaneously and stop individual sessions without affecting others. |
| **G-5** | Centralize administration and reporting | Admin can create/manage accounts, assign/edit `DB`-prefixed Employee IDs, manage client websites, and export filtered attendance/work CSV reports. |

---

## 4. Target Users

1. **Admin / Manager (1 user):** Oversees Digital Brahmans operations, provisions employee accounts, manages client website records, monitors daily attendance and active work, and exports reports.
2. **Employees (3–4 users):** Web developers, designers, and agency staff who check in daily, track work across one or more client websites, coordinate via conflict warnings, and review their own attendance and session histories.

---

## 5. User Roles and Permissions

Only two roles exist in Version 1.0: **`admin`** and **`employee`**. Public registration is strictly disabled.

| Capability / Resource | Admin (`admin`) | Employee (`employee`) | Unauthenticated |
| :--- | :---: | :---: | :---: |
| Sign in to application | Yes | Yes | No (Login screen only) |
| Public self-registration / Sign up | **Disabled** | **Disabled** | **Disabled** |
| Create employee accounts | Yes | No | No |
| Edit employee profile (name, designation, status) | Yes | No | No |
| Edit Employee ID (`DB001` format) | Yes | No | No |
| Activate / Deactivate employee account | Yes | No | No |
| Create, edit, archive client websites | Yes | No | No |
| View active client websites list | Yes | Yes | No |
| Daily Check-In (once per IST day) | Yes (optional for admin) | Yes | No |
| View own attendance history | Yes | Yes | No |
| View all employees' attendance logs | Yes | Today's team status via Team Activity; full historical logs Admin-only | No |
| Manually delete attendance records (date range & employee filter) | Yes | No | No |
| Start / Stop own website work sessions | Yes | Yes | No |
| Stop another employee's work session | Admin override (optional) | No | No |
| View live Team Activity (all employees) | Yes | Yes | No |
| View own previous work sessions | Yes | Yes | No |
| View all employees' work history | Yes | No (live active tasks only; history is personal or Admin-wide) | No |
| Generate reports & Export CSV | Yes | No | No |

---

## 6. Functional Requirements

### 6.1 Authentication & Access Control
- **FR-101:** The system must authenticate all users via Firebase Authentication before granting access to any dashboard or data.
- **FR-102:** Public account registration/sign-up UI and backend self-registration endpoints must be completely disabled.
- **FR-103:** Only an authenticated Admin can create new employee accounts via a privileged server-side endpoint.
- **FR-104:** Deactivated (`inactive`) employees must be blocked from signing in or accessing Firestore/API resources.
- **FR-105:** Route guards must redirect unauthenticated users to `/login` and prevent employees from accessing Admin-only views (`/admin/*`).

### 6.2 Employee Management & Employee ID
- **FR-201:** When Admin creates an employee account, the backend must automatically generate a unique, sequential Employee ID starting with `DB` and zero-padded to at least 3 digits: `DB001`, `DB002`, `DB003`, ..., `DB010`, ..., `DB100`, `DB1000`.
- **FR-202:** Employee ID generation must use an atomic server-side transaction so concurrent creations never produce duplicate IDs.
- **FR-203:** Only the Admin can edit an employee's Employee ID. Any edited Employee ID must match the pattern `^DB\d{3,}$` and remain unique across all user records.
- **FR-204:** Admin can edit employee details (Full Name, Designation/Role Title, Role `admin` | `employee`, Account Status `active` | `inactive`).
- **FR-205:** Admin can view the full employee directory with search and status filters.

### 6.3 Attendance Management (Check-In Only)
- **FR-301:** Attendance uses **Check-in only**. There is **no mandatory Check-out** feature in Version 1.0.
- **FR-302:** Each active user can check in **at most once per calendar day** in the **`Asia/Kolkata`** (`IST`) timezone.
- **FR-303:** The check-in timestamp and `dateKey` (`YYYY-MM-DD` in `Asia/Kolkata`) must be determined by the **server** (never trusted from the client's local clock).
- **FR-304:** Attempting to check in a second time on the same `Asia/Kolkata` date must be prevented and return a clear informational message (and the UI button must reflect "Checked In" state with the recorded IST time).
- **FR-305:** Attendance and website work sessions are **completely independent**:
  - An employee can check in without starting a website work session.
  - An employee can start or stop a website work session regardless of whether they have checked in yet (though UI may display a non-blocking reminder if not checked in).
- **FR-306:** Employees can view their own attendance history (date, check-in time in IST, status).
- **FR-307:** Admin can view attendance logs for all employees filtered by date range and employee.
- **FR-308:** Admin can manually delete `attendance` records by IST date range (`From Date` to `To Date`) and employee scope (one, multiple, or all employees), with mandatory record preview + exact count, confirmation dialog, and an immutable Admin audit entry in `activityLogs`.

### 6.4 Website Management
- **FR-401:** Admin can add new client websites with: Website Name (required), Website URL (optional or validated URL), Client Name (optional), and Status (`active` | `maintenance` | `archived`).
- **FR-402:** Admin can edit website metadata and change website status.
- **FR-403:** Archived websites cannot be selected when starting new work sessions, while historical work sessions referencing them remain intact and readable.

### 6.5 Website Work Tracking (Task-Based UI)
- **FR-501:** An employee can work on **multiple websites simultaneously** (e.g., an active session on Website A and an active session on Website B at the same time).
- **FR-502:** Each work session record stores internally in Firestore:
  - `employee` (`uid`, `employeeId`, `employeeName`)
  - `website` (`websiteId`, `websiteName`)
  - `description` (work description / task summary, required, 3–500 characters)
  - `dateKey` (`YYYY-MM-DD` in `Asia/Kolkata`)
  - `startedAt`, `endedAt`, `durationSeconds` (retained in Firestore schema for compatibility)
  - `status` (`active` | `completed`)
  - `expiresAt` (`null` while active; server-validated `+7 days` TTL timestamp once completed)
- **FR-503:** Employees can start a new work session by selecting an active website and entering a work description.
- **FR-504:** Employees can stop any individual active work session. Stopping one session **must not** affect or stop any other active sessions owned by that employee.
- **FR-505:** Upon stopping a session, `status` transitions to `completed` and `expiresAt` is set for 7-day retention cleanup.
- **FR-506:** Work tracking UI operates as a **task-based system** (without live elapsed timers, start/end timestamps, or duration displays on Employee Dashboard, My Work History, or Admin Work Session Monitor).

### 6.6 Website Conflict Warning & Collaboration
- **FR-601:** Before starting a work session on a selected website, the system must query all currently `active` work sessions for that `websiteId`.
- **FR-602:** If one or more other employees have an active session on that website, the UI must present a **Conflict Warning Dialog** displaying:
  - Website name
  - Each active teammate's **Name** and **Employee ID**
  - Each teammate's **Current Work Description** and **Active** status
- **FR-603:** The dialog must provide two clear actions:
  1. **Cancel:** Abort starting the session.
  2. **Continue Anyway (Collaborate):** Proceed with starting the new concurrent work session on that website.
- **FR-604:** Multiple employees are explicitly allowed to collaborate on the same website simultaneously once the employee confirms continuation.

### 6.7 Real-Time Team Activity
- **FR-701:** All authenticated users (both Admin and Employees) can view the **Real-Time Team Activity** panel/page powered by Firestore `onSnapshot` listeners.
- **FR-702:** The Team Activity view must display for every active employee:
  - Employee Name
  - Employee ID (`DB001`, etc.)
  - Today's Attendance Status (`Checked In` with IST time, or `Not Checked In`)
  - Current Active Website(s) (list of websites currently being worked on, or `None`)
  - Active Work Description(s) for each active website
  - Availability Status derived in real time:
    - **Working:** Has 1 or more `active` work sessions.
    - **Available:** Checked in today and has 0 `active` work sessions.
    - **Not Checked In:** Has not checked in today (and 0 active sessions, or shows `Working (Not Checked In)` edge badge if working prior to check-in).
- **FR-703:** Changes (new check-in, session started, session stopped) must reflect across all connected clients in real time without manual page refresh.

### 6.8 Admin Dashboard & Reporting
- **FR-801:** Admin Dashboard must display operational KPIs: Total Active Employees, Checked In Today, Currently Active Work Sessions, Available Employees, and Active Client Websites.
- **FR-802:** Admin can monitor all currently active work sessions in real time across the company.
- **FR-803:** Admin can inspect full historical attendance logs and full historical work sessions with filters: Date Range (IST), Employee, Website, and Session Status.
- **FR-804:** Admin can generate summary reports (e.g., total hours per website, total hours per employee, attendance count per employee over a date range).
- **FR-805:** Admin can export **CSV** files for:
  - Attendance Report (Date, Employee ID, Employee Name, Check-in Time IST)
  - Work Sessions Report (Session ID, Date, Employee ID, Employee Name, Website Name, Work Description, Status)

### 6.9 Data Retention Policy (7-Day Operational Work Cleanup)
- **FR-901:** Completed daily work sessions (`workSessions` with `status == 'completed'`) and released lock shells (`workSessionLocks` with `active == false`) retain today + days 1–6 and carry an `expiresAt` timestamp (`+7 days` from stop/completion) for automatic server-side cleanup via Firestore Time-to-Live (TTL) once enabled in Firebase Console.
- **FR-902:** Active work sessions (`status == 'active'`), active locks (`active == true`), employee profiles (`users`), Firebase Auth accounts, `employeeIds`, `counters`, `websites`, `settings`, `attendance` records (except explicit Admin deletion under `FR-308`), and Admin `activityLogs` are never automatically deleted.

---

## 7. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | Initial dashboard load < 2.5s on standard broadband; real-time Firestore updates propagate in < 2s. |
| **Timezone Consistency** | All date keys, daily check-in boundaries, report filters, and UI timestamps default to `Asia/Kolkata` (IST), independent of user OS/browser timezone. |
| **Security** | Zero privileged credentials (`firebase-admin` or service accounts) in frontend bundle; strict Firestore Security Rules + verified Firebase ID tokens on all backend APIs. |
| **Data Integrity** | Atomic transactions for Employee ID generation and deterministic document IDs (`{uid}_{YYYY-MM-DD}`) for daily attendance to prevent race conditions. |
| **Reliability** | Graceful handling of offline/network states, clear error notifications, and React Error Boundaries around Firestore listeners. |
| **Usability & Responsiveness** | Fully responsive across desktop (`>= 1024px`), tablet (`768px–1023px`), and mobile (`< 768px`) viewports. |
| **Auditability** | Server timestamps (`createdAt`, `updatedAt`, `checkedInAt`, `startedAt`, `endedAt`) cannot be forged by client payloads. |

---

## 8. Business Rules

- **BR-01:** Public registration is prohibited; only Admin creates accounts.
- **BR-02:** Every employee receives a unique ID starting with `DB` (e.g., `DB001`). Only Admin may modify it.
- **BR-03:** Attendance is Check-In only; maximum 1 check-in per user per IST calendar day (`00:00:00` to `23:59:59 Asia/Kolkata`).
- **BR-04:** Attendance does not block or terminate website work sessions, and starting/stopping work sessions does not create or alter attendance records.
- **BR-05:** An employee may hold 0, 1, or N concurrent `active` work sessions across different websites (or even multiple tasks if needed, though conflict check still runs).
- **BR-06:** Stopping a specific work session affects only that `sessionId`.
- **BR-07:** Conflict warning is advisory, not blocking—collaborative concurrent work by multiple employees on the same website is permitted after confirmation.
- **BR-08:** Real-time Team Activity is visible to all authenticated active users; historical company-wide reports and CSV exports are restricted to Admin.
- **BR-09:** Deleted/archived websites must not break historical session displays (denormalized `websiteName` stored on sessions).

---

## 9. Acceptance Criteria (Testable)

1. **AC-1 (No Public Signup):** Visiting `/login` shows only a Sign-In form. Calling any account creation endpoint without a valid Admin token returns `401 Unauthorized` or `403 Forbidden`.
2. **AC-2 (Sequential Employee ID):** Creating the first 3 employees sequentially generates `DB001`, `DB002`, and `DB003`. Attempting to set a duplicate ID or invalid format (e.g., `EMP001`) as Admin returns a `400`/`409` validation error.
3. **AC-3 (Check-In Once Per Day IST):** Clicking "Check In" records a timestamp in `Asia/Kolkata` and disables repeat check-ins for that IST date. Refreshing the page preserves "Checked In" state. At `00:00:01 IST` the next day, check-in is available again.
4. **AC-4 (Independent Multi-Session Tracking):** Employee starts Session 1 on `Client Site A` and Session 2 on `Client Site B`. Both active task cards run concurrently without elapsed timers or start/end time clutter. Stopping Session 1 marks only Session 1 `completed` (setting `expiresAt` +7 days), while Session 2 remains `active` (`expiresAt: null`).
5. **AC-5 (Conflict Warning & Collaboration):** While Employee A (`DB001`) has an active session on `Client Site A` with description `"Fixing header CSS"`, Employee B (`DB002`) selects `Client Site A` and clicks Start. A warning modal appears naming `Employee A` and `"Fixing header CSS"`. Clicking "Cancel" creates no session; clicking "Continue Anyway" starts Employee B's concurrent session.
6. **AC-6 (Real-Time Team Sync):** When Employee A checks in or starts/stops a session, Employee B's and Admin's Team Activity views update automatically within 2 seconds without refreshing.
7. **AC-7 (CSV Export & Admin Attendance Deletion):** Admin filters work sessions by date range and exports CSV, and can manually preview & delete matching attendance records by IST date range and employee selection with confirmation and audit logging.

---

## 10. Version 1.0 Scope

### In Scope (v1.0)
- Firebase Authentication login + Admin-only employee account creation
- Automatic `DB001` Employee ID generation + Admin-only editing
- Daily Check-In (IST `Asia/Kolkata`) + personal and Admin attendance views
- Client website CRUD (Admin)
- Multi-website concurrent work session tracking (Start / Stop / Description / Duration)
- Pre-start Website Conflict Detection modal with collaboration override
- Real-time Team Activity dashboard (Firestore `onSnapshot`)
- Admin Dashboard with live monitor, history, summary reports, and CSV export
- Employee Dashboard with check-in, active sessions, personal histories, and team activity

### Out of Scope (v1.0)
- Salary calculation, payroll, invoicing, or billing rates
- Biometric, QR, or IP/GPS geofenced attendance
- Mandatory daily Check-Out or shift scheduling
- Leave management, holiday calendars, or PTO approval workflows
- Public self-registration or passwordless guest access
- Client-facing portals or external client logins
- Native iOS/Android mobile apps (responsive web app only)

---

## 11. Future Enhancements (Post-v1.0)
- Optional shift/break tagging or daily standup summary notes
- Task/ticket integration (GitHub Issues, Jira, Linear, Trello links)
- Weekly automated email/Slack digest reports for the Admin
- Website-level time budgets and utilization alerts
- Dark mode theme toggle and keyboard shortcut command palette
