-- Stage 3 bootstrap promotion (second run): promote the re-registered demo admin.
-- The Render database no longer contained the original administrator account, so
-- the account was registered again through the public API. No password/hash is
-- stored in this migration.
UPDATE "users"
SET "role" = 'ADMIN'
WHERE "email" = 'stage3.admin@campaignconnect.test';
