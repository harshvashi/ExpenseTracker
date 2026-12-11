# Security Specification & Threat Model (LedgerLoop)

## 1. Data Invariants

1. **Strict User Ownership & PII Isolation**: Every `/users/{userId}` document and every document inside `/users/{userId}/{subcollection}` is readable, queryable, writable, and deletable ONLY by the authenticated, email-verified user whose `request.auth.uid == userId`. Collection-level `list` on `/users` is explicitly denied.
2. **Master Gate & Referential Integrity**: Every subcollection document (`transactions`, `habits`, `habitLogs`, `goals`, `badges`, `notifications`, `checkins`) requires the parent `/users/{userId}` document to exist (or be created atomically in the same batch via `existsAfter`). Every `habitLog` requires its referenced `habitId` to exist under the same user, and every `habit` with a non-empty `linkedGoalId` requires that `goalId` to exist under the same user.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` (and `unlockedAt` on badges) cannot be modified after creation. All `createdAt`, `updatedAt`, and `unlockedAt` fields must equal `request.time`.
4. **Terminal State Locking**: Once a `SavingsGoal` reaches `status == 'completed'`, no further updates are permitted on that goal document (only deletion if the user cleans up their archive).
5. **Strict Key Allowlists & Volumetric Boundaries**: Every write validates exact required + allowed keys (`hasAll` + `hasOnly`), string `.size()` bounds, integer ranges, enum allowlists, and `isValidId()` on single-document path parameters.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-Tenant Read/Write**: Authenticated User A attempts to read or create `/users/userB/transactions/tx1` with `ownerId: 'userB'`. -> Expected: `PERMISSION_DENIED`.
2. **OwnerId Spoofing**: Authenticated User A creates `/users/userA/transactions/tx1` with `ownerId: 'userB'`. -> Expected: `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: User with `email_verified: false` attempts to write a transaction or profile. -> Expected: `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: User A creates or updates a profile/transaction with an extra field `{ isAdmin: true }` or `{ bonusGranted: true }`. -> Expected: `PERMISSION_DENIED`.
5. **Backdated Timestamp Spoofing**: User A creates a transaction with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. -> Expected: `PERMISSION_DENIED`.
6. **Negative or Zero Amount Exploit**: User A creates a transaction with `amountCents: -5000` or `0` to manipulate net savings. -> Expected: `PERMISSION_DENIED`.
7. **ID Poisoning / Oversized Path ID**: User A attempts to create a document with a 300-character ID or invalid characters (`../evil`). -> Expected: `PERMISSION_DENIED`.
8. **1MB String Denial-of-Wallet**: User A attempts to write a 10,000-character `merchant` or `note` string. -> Expected: `PERMISSION_DENIED`.
9. **Terminal Goal Re-Open / Double-Reward**: User A attempts to update a `SavingsGoal` whose existing `status == 'completed'` back to `'active'` or mutate `xpBonus`. -> Expected: `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: User A updates a transaction and tries to change `createdAt` or `ownerId`. -> Expected: `PERMISSION_DENIED`.
11. **Orphaned HabitLog**: User A creates a `habitLogs` record referencing a non-existent `habitId`. -> Expected: `PERMISSION_DENIED`.
12. **Blanket Users Enumeration**: Any authenticated user attempts `list` on `/users`. -> Expected: `PERMISSION_DENIED`.

## 3. Test Verification

See `firestore.rules.test.ts` for the complete automated verification suite covering all 12 payloads.
