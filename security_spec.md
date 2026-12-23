# Firestore Security Specification (`security_spec.md`)

**Project:** `employee-tracking-system-ff6aa` | **Database:** `(default)` | **Initial Admin:** `website.digitalbrahmans@gmail.com` (`DB001`)

---

## 1. Data Invariants

1. **No Public Registration:** Only an active verified Admin (or the verified bootstrapped owner `website.digitalbrahmans@gmail.com` before their profile exists) may create `users/{uid}` documents. Employees cannot create profiles, escalate `role`, edit `employeeId`, or re-activate an `inactive` account.
2. **Email Verification & Active Status Gate:**
   - All authenticated reads/writes require `request.auth != null && request.auth.token.email_verified == true`.
   - `isAdmin()` enforces that once a `users/{uid}` profile exists for `website.digitalbrahmans@gmail.com`, its `status` MUST be `'active'`. Deactivating any user (including the bootstrapped Admin) immediately revokes all Admin and active-user permissions in Firestore Rules.
3. **Hardened `DB001` Initial Admin Bootstrap:**
   - Only `website.digitalbrahmans@gmail.com` (`email_verified == true`) with `request.auth.uid == uid` can create a `users/{uid}` document with `role == 'admin'`, and the rule strictly enforces `employeeId == 'DB001'`, `status == 'active'`, and atomic creation of `employeeIds/DB001` (`uid == uid && active == true`) via `existsAfter` / `getAfter`.
4. **PII Isolation:** Because `users/{uid}` stores `email` and optional `phoneNumber`, `get` and `list` are restricted to the owning verified user (`request.auth.uid == uid`) or an active Admin.
5. **Counters & Permanent Employee ID Retirement:**
   - `counters/employeeId` and `employeeIds/{employeeId}` permit `get`/`create`/`update` strictly by active Admins; `list` and `delete` are completely denied.
   - `counters/employeeId` enforces monotonic `lastNumber >= existing().lastNumber`.
   - `employeeIds/{employeeId}` enforces immutable `employeeId`, `uid`, and `assignedAt`, and one-way retirement (`existing().active == true || incoming().active == false`) so a retired ID can never become active again.
   - `users/{uid}` `create` and `employeeId`-changing `update` require `existsAfter` + `getAfter` validation against `employeeIds/{incoming().employeeId}` (`data.uid == uid && data.active == true`).
6. **Immutable Daily Check-In (`Asia/Kolkata`) & Admin-Only Deletion:**
   - `attendance/{uid}_{YYYY-MM-DD}` requires `isActiveUser()`, deterministic ID `{uid}_{dateKey}`, `uid == request.auth.uid`, `employeeId == userData(request.auth.uid).employeeId`, `timezone == 'Asia/Kolkata'`, `checkedInAt == request.time`, and `dateKey` matching `request.time + duration.value(330, 'm')` (UTC+05:30 IST).
   - Updates are Admin-only (`isAdmin()`); deletes are restricted strictly to active verified Admins (`isAdmin() && isValidId(attendanceId)`). Employees can never update or delete attendance records.
   - **Rule-Language Limitation:** Firestore Rules do not expose IANA timezone names (`Asia/Kolkata`) natively; IST date matching uses the fixed UTC+05:30 offset (`duration.value(330, 'm')`, valid because India does not observe Daylight Saving Time). At the exact `23:59:59 -> 00:00:00 IST` midnight boundary, a client check-in calculated just before midnight that reaches Firestore after midnight is rejected and must retry with the new day's `dateKey`.
7. **Work Session Lifecycle, Website Status, Duplicate Prevention & 7-Day TTL (`expiresAt`):**
   - New `workSessions` must start with `status == 'active'`, `endedAt == null`, `durationSeconds == 0`, `expiresAt == null`, `startedAt == request.time`, `createdAt == request.time`, `updatedAt == request.time`, `employeeId == userData(request.auth.uid).employeeId` (for employees), reference an existing `websites/{websiteId}` whose `status` is `'active'` or `'maintenance'`, and atomically acquire `workSessionLocks/{uid}_{websiteId}` (`active == true`, `sessionId == sessionId`, `expiresAt == null`) via `existsAfter`/`getAfter` so an employee cannot start two simultaneous sessions on the same website while still permitting concurrent sessions across different websites.
   - Stopping (`active -> completed`) is permitted only for the session owner or an Admin, with `endedAt == request.time`, immutable `id`, `uid`, `employeeId`, `websiteId`, `startedAt`, `createdAt`, `affectedKeys().hasOnly(['status', 'endedAt', 'durationSeconds', 'updatedAt', 'expiresAt'])`, `isValidSevenDayRetentionTimestamp(incoming().expiresAt)` (`request.time + 6d .. request.time + 8d`), `durationSeconds * 1000 <= (request.time.toMillis() - existing().startedAt.toMillis()) + 5000`, and atomic release of `workSessionLocks/{uid}_{websiteId}` (`active == false`, `sessionId == ""`, `isValidSevenDayRetentionTimestamp(incoming().expiresAt)`). Client `delete` on `workSessions` and `workSessionLocks` remains `false` (TTL cleanup executes server-side via Firestore TTL policy when enabled).
8. **Website Registry Integrity & Historical Resilience:**
   - `websites/{websiteId}` allows `get` and `list` (with `status in ['active', 'maintenance', 'archived']`) for active verified users and Admins.
   - `create` and `update` are restricted to active Admins (`isAdmin()`), enforcing `id`, `name` (2–120 chars), `url` (`""` or valid `http://`/`https://` URL up to 500 chars), `clientName` (0–100 chars), `status` in `['active', 'maintenance', 'archived']`, immutable `id`, `createdBy`, `createdAt`, `updatedAt == request.time`, and `affectedKeys().hasOnly(['name', 'url', 'clientName', 'status', 'updatedAt'])` on update.
   - Deletes are denied (`allow delete: if false`) so archived websites and historical work session references remain intact.
9. **Admin Audit & Settings Integrity:**
   - `activityLogs` are strictly append-only by active Admins (covering `employee_*`, `website_*`, and `attendance_deleted` events) with `actorUid == request.auth.uid`, `actorEmail == request.auth.token.email`, and `createdAt == request.time`; updates and deletes are denied (`false`).
   - `settings` are readable by active users/Admins and writable only by active Admins.
10. **Team Presence Projection & PII Isolation (`teamPresence/{uid}`):**
    - `teamPresence/{uid}` exposes strictly non-PII fields (`uid`, `employeeId`, `name`, `designation`, optional `photoURL`, `status`, `todayDateKey`, `checkedInAt`, `updatedAt`) so active employees can subscribe to active teammates (`status == 'active'`) without gaining read/list access to `users` (`email`, `phoneNumber`) or historical `attendance` collections.
    - Admin creates/updates enforce `employeeId`, `name`, `designation`, `photoURL` (`matchesOptionalPhotoUrl`), and `status` consistency against `getAfter(/users/$(uid)).data`, and enforce that any non-null `checkedInAt` either preserves the existing unchanged check-in or matches `getAfter(/attendance/$(uid + '_' + todayDateKey)).data.checkedInAt`.
    - Employees can only create their own `teamPresence/{uid}` (cross-checked via `getAfter(/users/$(uid))` and `checkedInAt == null` or matching `attendance`), sync `['todayDateKey', 'checkedInAt', 'updatedAt']` backed by `attendance/{uid}_{todayDateKey}` (`getAfter`), or atomically sync either `['name', 'updatedAt']` or `['photoURL', 'updatedAt']` matching `getAfter(/users/$(uid)).data` while leaving `employeeId`, `designation`, `status`, `todayDateKey`, and `checkedInAt` immutable. Deletes are denied (`false`).
11. **Admin Reporting Isolation & CSV Formula Injection Protection:**
    - `/reports` is protected by `<RequireRole allowedRoles={['admin']} />` and `reportService.fetchAdminReportDataset()` validates `actor.role === 'admin' && actor.status === 'active'`. Under `firestore.rules`, non-admin employees attempting company-wide `attendance` or `workSessions` range queries receive `PERMISSION_DENIED`.
    - Reporting reads `teamPresence` (non-PII fields only) rather than `users`, ensuring employee `email` and `phoneNumber` never enter report tables or CSV exports.
    - `sanitizeCsvCell()` escapes spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`, including after leading whitespace) and applies RFC 4180 double-quoting.
12. **Employee Self-Service Profile Field-Level Isolation (`users/{uid}`):**
    - Active verified users updating their own `users/{uid}` document are restricted to two strict field-level branches: `affectedKeys().hasOnly(['name', 'updatedAt'])` (preserving `photoURL` unchanged) or `affectedKeys().hasOnly(['photoURL', 'updatedAt'])` (preserving `name` unchanged), alongside `isValidUserProfile(incoming())` (`name.trim().size() >= 2 && <= 100`), `incoming().updatedAt == request.time`, and explicit immutability checks for `uid`, `employeeId`, `email`, `designation`, `role`, `status`, `createdAt`, `createdBy`, and `phoneNumber`.
    - `photoURL` (`isValidPhotoUrl`) only accepts `""` (photo removal) or valid public `https://` domain URLs (`10–500` chars, no whitespace, rejecting `http://`, `localhost`, IPs, and `data:` Base64 URIs). Direct file uploads via Firebase Storage are disabled (Storage is not provisioned).

---

## 2. Adversarial Security Attack Matrix

1. **Self-Role Escalation (`users/{uid}` create):** Employee submits `{ uid, employeeId: "DB002", role: "admin", ... }` -> **Expected: `PERMISSION_DENIED`**.
2. **Shadow Field Injection (`users/{uid}` update):** Employee or Admin adds ghost field `{ isSuperAdmin: true }` -> **Expected: `PERMISSION_DENIED`**.
3. **Unverified Admin Email Spoof (`users/{uid}` write):** Caller has `token.email == "website.digitalbrahmans@gmail.com"` with `email_verified: false` -> **Expected: `PERMISSION_DENIED`**.
4. **Non-`DB001` Admin Bootstrap (`users/{uid}` create):** Bootstrapped email attempts `create` with `role: "admin"` and `employeeId: "DB009"` or `status: "inactive"` -> **Expected: `PERMISSION_DENIED`**.
5. **Deactivated Admin Privilege Escalation (`users` / `counters` / `activityLogs`):** `website.digitalbrahmans@gmail.com` has `users/{uid}.status == "inactive"` and attempts Admin read/write -> **Expected: `PERMISSION_DENIED`**.
6. **Cross-User PII Read (`users/{otherUid}` get):** Non-admin employee attempts `getDoc(doc(db, 'users', otherUid))` -> **Expected: `PERMISSION_DENIED`**.
7. **Retired Employee ID Reuse (`employeeIds/DB002` update or `users/{uid}` update):** Attempt to flip `employeeIds/DB002.active` from `false` to `true` or assign `DB002` to another UID -> **Expected: `PERMISSION_DENIED`**.
8. **Duplicate Employee ID Assignment (`users/{uid2}` create without matching lock):** Attempt to assign `DB002` locked to `uid1` onto `uid2` -> **Expected: `PERMISSION_DENIED`**.
9. **Deactivated Employee Check-In / Session (`attendance` / `workSessions` create):** Employee with `users/{uid}.status == 'inactive'` attempts check-in or session start -> **Expected: `PERMISSION_DENIED`**.
10. **Check-In Forgery (`attendance` create):** Wrong `dateKey` (not today's IST date), spoofed `employeeId`, backdated `checkedInAt`, or `{otherUid}_{dateKey}` -> **Expected: `PERMISSION_DENIED`**.
11. **Archived Website / Cross-User / Retention Spoofing (`workSessions` & `workSessionLocks`):** Session on `archived` website, stopping another employee's session, reopening `completed -> active`, creating an active session with non-null `expiresAt`, or stopping a session with `expiresAt` outside `[request.time + 6d, request.time + 8d]` -> **Expected: `PERMISSION_DENIED`**.
12. **Employee Attendance Delete Attempt (`attendance/{id}` delete):** Non-admin employee attempts `deleteDoc(...)` on any `attendance` doc (including their own) -> **Expected: `PERMISSION_DENIED`**.
13. **Unauthorized Audit Log Tampering (`activityLogs`):** Non-admin creates a log, Admin spoofs `actorEmail`, or Admin updates/deletes a log -> **Expected: `PERMISSION_DENIED`**.
14. **Team Presence Identity / Check-In Spoofing (`teamPresence/{uid}`):** Employee writes another UID's `teamPresence`, injects extra fields (e.g. `role: 'admin'`), alters `name`/`employeeId`/`status` via self-update, or sets `checkedInAt != null` without a matching `attendance/{uid}_{todayDateKey}` document -> **Expected: `PERMISSION_DENIED`**.
15. **Deactivated / Inactive Team Presence Listing (`teamPresence`):** Active employee queries `teamPresence` without `where('status', '==', 'active')` -> **Expected: `PERMISSION_DENIED`**; deactivated user reads/lists `teamPresence` -> **Expected: `PERMISSION_DENIED`**.
16. **Employee Report Route / Cross-User Report Query & CSV Formula Payload:** Employee (`DB002`) navigates to `/reports` -> redirected to `/unauthorized`; Employee runs company-wide `attendance` or completed `workSessions` range query -> **Expected: `PERMISSION_DENIED`**; task description starting with `=CMD(...)` or `  +1+1` exported to CSV -> neutralized with leading `'`.
17. **Self-Service Profile Tampering (`users/{uid}` & `teamPresence/{uid}`):** Employee (`DB002`) attempts to update `employeeId`, `email`, `designation`, `role`, `status`, `phoneNumber`, an invalid `photoURL` (`http://`, `https://localhost/...`, `data:image/...` Base64, or >500 chars), another user's `users/{otherUid}`, or a whitespace-only `name`, or attempts to spoof `teamPresence/{uid}.name` or `teamPresence/{uid}.photoURL` independently of `users/{uid}` -> **Expected: `PERMISSION_DENIED`**.
