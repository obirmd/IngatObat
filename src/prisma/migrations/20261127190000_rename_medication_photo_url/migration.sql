-- Rename package_photo to photo_url on medications table
ALTER TABLE "medications" RENAME COLUMN "package_photo" TO "photo_url";

-- Migrate any legacy /api/medications/:id/package-photo/:file URLs to /uploads/:file
UPDATE "medications"
SET "photo_url" = regexp_replace("photo_url", '^/api/medications/[^/]+/package-photo/', '/uploads/')
WHERE "photo_url" ~ '^/api/medications/[^/]+/package-photo/';
