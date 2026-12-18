# Stage 3 Backend Decisions — Roles, Campaign Approval and Deployment

**Owner:** Jiacheng (Backend)
**Stage:** 3 — Cloud deployment and final product
**Status:** Implemented
**API base:** `https://wil-porject-1.onrender.com`

## 1. Decisions taken

The six open questions from the plan were resolved as follows.

| # | Question | Decision | Rationale |
|---|----------|----------|-----------|
| 1 | How does a user become a small business owner? | Self-select at registration (`USER` or `SMALL_BUSINESS_OWNER`). `ADMIN` can never be chosen through the public API. | Keeps registration simple while still giving the front end a role to render. Admin accounts are created only by the server-side seed. |
| 2 | Which campaigns need approval? | Every campaign created by a `USER` or `SMALL_BUSINESS_OWNER` starts as `PENDING`. | The requirement says “Admin can approve a campaign”; applying one rule to both roles is predictable and testable. |
| 3 | How is the admin account created? | `ADMIN_EMAIL` + `ADMIN_PASSWORD` environment variables, applied by the Prisma seed. If the email already exists, it is promoted to `ADMIN` without changing the password. | No public admin registration; credentials live in Render environment variables, never in Git. |
| 4 | Is a rejection reason required? | Yes, required and limited to 500 characters when `decision = REJECTED`. | Gives the campaign owner actionable feedback and makes the rejection auditable. |
| 5 | What happens when an owner edits an approved campaign? | Editing any content field (`title`, `description`, `goalAmount`, `categoryId`, `startDate`, `endDate`) resets approval to `PENDING`. Status-only changes (`draft`/`active`/`completed`) do not reset it. | Prevents an owner from changing an approved campaign after moderation without re-review. |
| 6 | Which campaigns are publicly visible? | `GET /api/campaigns` returns only `APPROVED` campaigns. Pending/rejected campaigns are visible to their owner and to admins; everyone else receives 404. | Moderation is meaningful only if unapproved content is not public. |

### Additional implementation rules

- Existing campaigns are backfilled to `APPROVED` during the migration so the live site keeps its current content.
- New campaigns are created with `status = draft` and `approvalStatus = PENDING`.
- Approving a draft campaign also sets `status = active`.
- Rejecting a campaign keeps `status = draft` and stores `rejectionReason`.
- Only `PENDING` campaigns can be reviewed. Reviewing again returns `409 CONFLICT`.
- JWT authentication is unchanged. The role is read from the database on every request, so role changes take effect without issuing a new token.

## 2. Role and permission matrix

| Action | USER | SMALL_BUSINESS_OWNER | ADMIN |
|--------|------|----------------------|-------|
| Register / login / `GET /api/auth/me` | Yes | Yes | Yes (seeded) |
| Browse approved campaigns | Yes | Yes | Yes |
| Create a campaign | Yes → PENDING | Yes → PENDING | No (admin reviews) |
| View own pending/rejected campaign | Yes | Yes | Yes |
| Update/delete own campaign | Yes | Yes | Yes (own only) |
| View all campaigns / pending queue | No | No | Yes |
| Approve/reject a campaign | No | No | Yes |

## 3. Campaign approval state machine

```
                 create
                   │
                   ▼
              ┌─────────┐
              │ PENDING │
              └────┬────┘
        approve    │    reject (reason required)
          ┌────────┴────────┐
          ▼                 ▼
    ┌──────────┐      ┌──────────┐
    │ APPROVED │      │ REJECTED │
    └────┬─────┘      └────┬─────┘
         │ content edit     │ content edit
         └────────┬─────────┘
                  ▼
              ┌─────────┐
              │ PENDING │  (re-review)
              └─────────┘
```

Public visibility: `APPROVED` only.

## 4. API changes

### Auth

`POST /api/auth/register`

```json
{
  "name": "Demo User",
  "email": "demo@example.com",
  "password": "Passw0rd!",
  "role": "SMALL_BUSINESS_OWNER"
}
```

`role` is optional (`USER` by default) and must be `USER` or `SMALL_BUSINESS_OWNER`.

`GET /api/auth/me` and both auth responses now include `role`.

### Campaigns

| Method | Path | Access | Notes |
|--------|------|--------|-------|
| GET | `/api/campaigns` | Public | Only `APPROVED`; existing page/limit/category/status filters remain. |
| GET | `/api/campaigns/:id` | Public / owner / admin | Non-approved campaigns are 404 for other users. |
| POST | `/api/campaigns` | USER, SMALL_BUSINESS_OWNER | Creates as `PENDING` + `draft`. |
| PATCH | `/api/campaigns/:id` | Owner | Content edits reset approval to `PENDING`. |
| DELETE | `/api/campaigns/:id` | Owner | Allowed in any approval state. |

Campaign responses add:

```json
{
  "approvalStatus": "PENDING",
  "rejectionReason": null,
  "reviewedAt": null,
  "reviewedBy": null
}
```

### Admin

| Method | Path | Access | Notes |
|--------|------|--------|-------|
| GET | `/api/admin/campaigns?page=&limit=&approvalStatus=&status=` | ADMIN | All campaigns, newest first. |
| PATCH | `/api/admin/campaigns/:id/approval` | ADMIN | Approve or reject a `PENDING` campaign. |

Approval request:

```json
{ "decision": "APPROVED" }
```

Rejection request:

```json
{ "decision": "REJECTED", "reason": "Budget breakdown is missing." }
```

Errors: `400` invalid decision/reason, `401` no token, `403` not admin,
`404` campaign not found, `409` campaign already reviewed.

## 5. Database migration

- Enums: `UserRole` (`USER`, `SMALL_BUSINESS_OWNER`, `ADMIN`) and
  `ApprovalStatus` (`PENDING`, `APPROVED`, `REJECTED`).
- `users.role` defaults to `USER`.
- `campaigns.approval_status` defaults to `PENDING`.
- `campaigns.rejection_reason`, `reviewed_at`, `reviewed_by_id`.
- Index on `campaigns.approval_status`.
- Backfill: existing campaigns become `APPROVED`; existing users become `USER`.

## 6. Deployment

1. Push the code and migration to `main`.
2. Render → Web Service → Environment: add `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
3. Trigger a deploy (Render auto-deploys on push if enabled).
4. `npm start` runs `prisma migrate deploy`, the seed (categories + admin), then the server.
5. Verify `/health/db`, admin login, pending queue, approval, public list.

## 7. Acceptance checklist

- [x] Register as `USER` and as `SMALL_BUSINESS_OWNER`; role returned.
- [x] Register with `ADMIN` is rejected.
- [x] Admin seed works and is idempotent (verified locally).
- [x] Admin login on Render returns `role = ADMIN`.
- [x] Render admin can approve and reject; full Postman suite passes (31/43).
- [x] New campaign is `PENDING` and absent from public list.
- [x] Owner and admin can view pending; other users get 404.
- [x] Admin can approve and reject (reason required).
- [x] Approved campaign appears in public list.
- [x] Non-admin receives 403 on admin endpoints.
- [x] Re-review returns 409.
- [x] Content edit on approved campaign resets to `PENDING`.
- [x] Migration preserves existing campaigns as `APPROVED`.

## 8. Verification performed

- Prisma schema validated and Prisma Client generated.
- Both migrations applied to a PostgreSQL-compatible test database.
- Seed created the 8 categories and the initial administrator; a second run
  reported that the admin already existed (idempotent).
- Custom end-to-end script: 28/28 checks passed, covering role registration,
  pending visibility, approval/rejection, 403/404/409 paths and edit resets.
- Postman collection executed with Newman: 31 requests, 43 assertions,
  0 failures.
- Code pushed to `main` (commits `3ce8d64`, `6612256`, `49f170e`);
  Render redeployed successfully.
- Production checks: `/health` 200, `/health/db` 200, `/api/admin/campaigns`
  401 without a token.
- Postman collection executed against Render with the seeded administrator:
  **31 requests, 43 assertions, 0 failures** (11 seconds).
- Verified on production: admin login (`role = ADMIN`), pending visibility,
  approval, rejection with reason, 400 without reason, 404 for anonymous
  pending/rejected reads, 409 re-review, 403 for non-admin admin routes and
  admin campaign creation, and content-edit resets to `PENDING`.
- Existing campaigns were backfilled to `APPROVED` by the Stage 3 migration.

## 9. Admin account on the current Render deployment

The current demo deployment does not use the environment-variable seed because
the development machine has no Render dashboard or API access. Instead:

- **Email:** `stage3.admin@campaignconnect.test`
- **Method:** the account was registered through the public API as a normal
  user, then promoted by migration `20261209010000_bootstrap_admin_promotion`.
  On 18 December 2026 the account was no longer present (the Render database
  appears to have been reset/recreated), so it was registered again and
  promoted by `20261218000000_promote_admin_again`. Last verified 18 December
  2026 with `role = ADMIN` and a successful approval flow.
- **Password:** not stored in this repository or in this document. It is held
  by the project owner; rotate it before any real deployment.
- **Recommended production path:** set `ADMIN_EMAIL` / `ADMIN_PASSWORD` and let
  the seed create the administrator. If the email already exists, the seed
  promotes it but does not overwrite its password.

This bootstrap migration is environment-specific and exists only to unblock
the course deployment; it can be removed for a clean production setup.


