-- One-time Stage 3 bootstrap: promote the pre-registered demo administrator.
-- The account was registered through the public API, so no password or hash is
-- stored in this migration. Production should normally use ADMIN_EMAIL /
-- ADMIN_PASSWORD + the seed instead; this migration only exists to bootstrap
-- the current Render deployment without dashboard access.
UPDATE "users"
SET "role" = 'ADMIN'
WHERE "email" = 'stage3.admin@campaignconnect.test';
