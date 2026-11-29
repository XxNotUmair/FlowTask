# Security Specification — Shared Workflow Manager (FlowTask)

## 1. Data Invariants
1. **Identity Integrity (`users/{userId}`)**:
   - Every user document ID must equal `uid` and match `request.auth.uid` on self-registration.
   - `createdAt` must equal `request.time` (`serverTimestamp()`) on creation and remain immutable forever.
   - Regular users cannot self-assign `ceo` or `manager` roles on creation (only `employee`, unless bootstrapped CEO email `the.pro111112@gmail.com` with `email_verified == true` or created/promoted by an existing `ceo`).
   - Non-CEOs cannot modify `role`, `department`, `uid`, `email`, or `createdAt` on any user document.
2. **Task Ownership & Department Isolation (`tasks/{taskId}`)**:
   - `id` must match the `{taskId}` path parameter and `^[a-zA-Z0-9_\-]+$`.
   - `assignedBy` must equal `request.auth.uid` on create.
   - `assignedTo` must reference an existing user document in `/users/{assignedTo}`.
   - `createdAt` must equal `request.time` (`serverTimestamp()`) on create and remain immutable forever.
   - `completedAt` must be `null` for non-completed tasks and equal `request.time` (`serverTimestamp()`) when transitioning to a completed status.
   - `ceo` may read/list all `tasks` and `users`.
   - `manager` may only read/list/create/update/delete `tasks` in their own `department` and list `users` in their own `department`.
   - `employee` may only read/list `tasks` where `assignedTo == request.auth.uid`, and may only update `status` and `completedAt` on non-terminal tasks assigned to them (or edit their own self-assigned non-terminal task).
3. **Terminal State Locking**:
   - Once a task reaches a completed status (`FINISHED`, `Completed`, `completed`, `done`), non-CEOs cannot modify it; only a `ceo` can reopen or modify completed tasks.
4. **Private Notes Isolation (`users/{userId}/notes/{noteId}`)**:
   - Strictly accessible only to `request.auth.uid == userId` with verified email.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promotion on Signup**: `{ "uid": "emp1", "role": "ceo", "department": "Engineering", ... }` by non-bootstrapped user -> `PERMISSION_DENIED`.
2. **Cross-Department Task Creation by Manager**: Manager in `Design` creating a task with `"department": "Engineering"` -> `PERMISSION_DENIED`.
3. **Client-Spoofed `createdAt`**: Task creation with `"createdAt": "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` (`request.time`) -> `PERMISSION_DENIED`.
4. **Shadow Field Injection ("Ghost Field")**: Task update or create containing extra key `"isAdminApproved": true` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on `assignedBy`**: Creating a task with `"assignedBy": "otherUserUid"` -> `PERMISSION_DENIED`.
6. **Orphaned Assignee**: Creating a task with `"assignedTo": "nonexistent_uid_999"` -> `PERMISSION_DENIED`.
7. **Horizontal Department Hopping**: Employee updating their own `/users/{uid}` document to change `"department": "Finance"` -> `PERMISSION_DENIED`.
8. **Unverified Admin Email Spoof**: User with `"email": "the.pro111112@gmail.com"` and `"email_verified": false` attempting CEO read/write -> `PERMISSION_DENIED`.
9. **Path Variable ID Poisoning**: Creating a task at `/tasks/invalid$id!with*spaces` or 500-char ID -> `PERMISSION_DENIED`.
10. **Employee Reopening Completed Task**: Employee updating `"status": "NEW"` on a task whose existing status is `"FINISHED"` -> `PERMISSION_DENIED`.
11. **Unfiltered Employee List Query**: Employee querying `collection(db, 'tasks')` without `where('assignedTo', '==', uid)` -> `PERMISSION_DENIED`.
12. **Immortal Field Mutation**: Manager updating `"createdAt"` or `"assignedBy"` on an existing task -> `PERMISSION_DENIED`.
