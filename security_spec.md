# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **No Public Registration:** Only an authenticated active Admin (or verified bootstrapped Admin `website.digitalbrahmans@gmail.com`) may create or update `users/{uid}` documents. Employees cannot escalate their `role`, edit their `employeeId`, or re-activate an `inactive` account.
2. **Email Verification Gate:** All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation:** Because `users/{uid}` stores `email`, reads (`get` and `list`) are strictly restricted to the owning user (`request.auth.uid == uid`) or an active Admin.
4. **Immutable Daily Check-In:** `attendance/{uid}_{YYYY-MM-DD}` documents must enforce deterministic ID `{uid}_{dateKey}`, matching `uid == request.auth.uid`, `timezone == 'Asia/Kolkata'`, and `checkedInAt == request.time`. Updates and deletes are denied.
5. **Work Session Lifecycle & Terminal Locking:** New `workSessions` must start with `status == 'active'`, `endedAt == null`, `durationSeconds == 0`, `startedAt == request.time`, and reference an existing `websites/{websiteId}` document. Employees can only transition their own `active` session to `completed` (terminal lock) with `endedAt == request.time`.
6. **Counters & Employee ID Locks Admin-Only:** `counters/employeeId` and `employeeIds/{employeeId}` permit transactional reads/writes strictly by verified Admins (`isAdmin()`) with monotonic `lastNumber` enforcement (`>= existing().lastNumber`); employees and unauthenticated callers are denied (`PERMISSION_DENIED`), and `delete` is forbidden so assigned IDs are never reused.
7. **Admin Audit & Settings Integrity:** `activityLogs` are append-only by verified Admins; `settings` are readable by active users and writable only by verified Admins.

## 2. Adversarial "Dirty Dozen" Attack Payloads

1. **Self-Role Escalation (`users/{uid}` create):** Employee submits `{ uid, employeeId: "DB002", name: "Test", email: "e@db.com", role: "admin", ... }` -> **Expected: `PERMISSION_DENIED`**.
2. **Shadow Field Injection (`users/{uid}` update):** Employee adds ghost field `{ isSuperAdmin: true }` -> **Expected: `PERMISSION_DENIED`**.
3. **Unverified Admin Email Spoof (`users/{uid}` write):** Caller has `token.email == "website.digitalbrahmans@gmail.com"` with `email_verified: false` -> **Expected: `PERMISSION_DENIED`**.
4. **Cross-User PII Read (`users/{otherUid}` get):** Non-admin employee attempts `getDoc(doc(db, 'users', otherUid))` -> **Expected: `PERMISSION_DENIED`**.
5. **Deactivated Employee Check-In (`attendance` create):** Employee with `users/{uid}.status == 'inactive'` attempts check-in -> **Expected: `PERMISSION_DENIED`**.
6. **Check-In Timestamp Forgery (`attendance` create):** Employee sets `checkedInAt` to yesterday's timestamp instead of `request.time` -> **Expected: `PERMISSION_DENIED`**.
7. **Duplicate / Cross-User Check-In ID (`attendance/{otherUid}_{dateKey}` create):** Employee attempts to create attendance doc for another UID -> **Expected: `PERMISSION_DENIED`**.
8. **Orphan Work Session (`workSessions` create):** Employee creates session referencing nonexistent `websiteId: "nonexistent-site"` -> **Expected: `PERMISSION_DENIED`**.
9. **Terminal State Re-open (`workSessions` update):** Employee attempts to change a `completed` session back to `active` -> **Expected: `PERMISSION_DENIED`**.
10. **Cross-User Session Stop (`workSessions` update):** Employee A attempts to stop Employee B's active session -> **Expected: `PERMISSION_DENIED`**.
11. **Non-Admin Counter / ID Lock Tampering (`counters/employeeId` or `employeeIds/DB002` write):** Non-admin employee attempts client SDK write to `counters/employeeId` or `employeeIds/*` -> **Expected: `PERMISSION_DENIED`**.
12. **Resource Poisoning (`websites/{id}` create):** Oversized `1.5KB` document ID or `name` > 120 chars -> **Expected: `PERMISSION_DENIED`**.
