# Manual testing guide — Stage 3 (roles and campaign approval)

This guide verifies the Stage 3 backend: user roles, campaign approval,
admin-only endpoints and the existing campaign CRUD rules.

## 1. Prerequisites

- A PostgreSQL database reachable through `server/.env` (`DATABASE_URL`).
- `JWT_SECRET` set.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` set so the seed can create the first
  administrator (for example `admin@example.com` / a strong password).

> Current Render demo administrator: `stage3.admin@campaignconnect.test`.
> Its password is managed outside the repository (ask the project owner). For
> a new environment, use `ADMIN_EMAIL` / `ADMIN_PASSWORD` and the seed.

```bash
cd server
npm install
npm run db:deploy     # applies both migrations
npm run db:seed       # categories + admin
npm run dev           # http://localhost:3100
```

Verify:

```bash
curl http://localhost:3100/health
curl http://localhost:3100/health/db
```

If `/health/db` returns 503, fix `DATABASE_URL` before continuing.

## 2. Postman collection

Import [`postman_collection.json`](postman_collection.json) and open the
collection **Variables**:

| Variable | Value |
| --- | --- |
| `baseUrl` | `http://localhost:3100` (or your Render URL) |
| `adminEmail` | the `ADMIN_EMAIL` value used by the seed (current demo: `stage3.admin@campaignconnect.test`) |
| `adminPassword` | the `ADMIN_PASSWORD` value used by the seed |

The other variables (`token`, `businessToken`, `adminToken`, `categoryId`,
`campaignId`, `campaign2Id`) are filled by the request scripts.

Run the folders in order **00 → 06**.

## 3. Expected results

### 00 · Health
| Request | Expected |
| --- | --- |
| Health | `200`, `status: ok` |
| Health (database) | `200`, `database: up` |

### 01 · Auth and roles
| Request | Expected |
| --- | --- |
| Register user (default role) | `201`, `role: USER` |
| Register small business owner | `201`, `role: SMALL_BUSINESS_OWNER` |
| Register ADMIN | `400 VALIDATION_ERROR`, detail path `role` |
| Login as admin | `200`, `role: ADMIN` |
| Me returns role | `200`, `role: USER` |
| Me without token | `401 UNAUTHORIZED` |

### 02 · Categories
| Request | Expected |
| --- | --- |
| List categories | `200`, 8 seeded categories |

### 03 · Approval happy path
| Request | Expected |
| --- | --- |
| Create campaign | `201`, `approvalStatus: PENDING`, `status: draft` |
| Public list hides pending | campaign id not present |
| Anonymous cannot see pending | `404` |
| Owner sees pending | `200` |
| Admin pending queue contains campaign | `200`, campaign present |
| Non-admin cannot list admin queue | `403` |
| Admin approves campaign | `200`, `APPROVED`, `status: active`, `reviewedBy` = admin |
| Approved campaign is public | campaign present in `GET /api/campaigns` |
| Anonymous sees approved detail | `200` |
| Re-review returns | `409 CONFLICT` |

### 04 · Rejection and resubmission
| Request | Expected |
| --- | --- |
| Business owner creates campaign | `201`, `PENDING` |
| Reject without reason | `400`, detail path `reason` |
| Admin rejects with reason | `200`, `REJECTED`, reason stored |
| Owner sees rejected campaign | `200` |
| Owner edits rejected campaign | `200`, back to `PENDING`, reason cleared |
| Approve resubmitted campaign | `200`, `APPROVED` |
| Owner edits approved content | `200`, back to `PENDING` |

### 05 · Permission checks
| Request | Expected |
| --- | --- |
| Admin cannot create campaign | `403` |
| Non-owner cannot edit | `403` |
| Anonymous cannot see rejected | `404` |

### 06 · Cleanup
| Request | Expected |
| --- | --- |
| Delete first campaign | `204` |
| Delete business campaign | `204` |

## 4. Database verification

```bash
npx prisma studio
```

- `users.role` is `USER`, `SMALL_BUSINESS_OWNER` or `ADMIN`.
- `users.password_hash` starts with `$2b$` and never contains the plaintext.
- `campaigns.approval_status` follows the workflow above.
- `campaigns.reviewed_by_id` points at the administrator after review.
- Existing campaigns were backfilled to `APPROVED` by the migration.

## 5. Testing against Render

Set `baseUrl` to `https://wil-porject-1.onrender.com` and the admin
credentials to the values configured on Render, then run 00 → 06. Postman is
not a browser, so CORS does not affect these checks.

## 6. Common failures

| Symptom | Cause / fix |
| --- | --- |
| `503 DATABASE_UNAVAILABLE` | Wrong `DATABASE_URL`, sleeping database, missing `?sslmode=require` for external URLs. |
| Admin login `401` | `ADMIN_EMAIL`/`ADMIN_PASSWORD` were not set before the seed; set them and run `npm run db:seed` again, or redeploy. |
| `403` on admin endpoints | The token belongs to a non-admin user. Log in with the seeded admin. |
| `409` on approval | The campaign was already approved/rejected. |
| `404` for a pending campaign | Expected for anonymous/non-owner users; use the owner or admin token. |
| `429 TOO_MANY_REQUESTS` | Too many failed auth attempts; wait 15 minutes. |

## 7. Acceptance checklist

- [ ] All three roles can authenticate; `ADMIN` cannot self-register.
- [ ] New campaigns are `PENDING` and invisible publicly.
- [ ] Owner and admin can read pending; other users get 404.
- [ ] Admin approves and rejects; rejection requires a reason.
- [ ] Approved campaigns appear publicly.
- [ ] Re-review returns 409.
- [ ] Owner edits reset a reviewed campaign to `PENDING`.
- [ ] Non-admin admin endpoints return 403.
- [ ] Existing campaigns are backfilled as approved.
