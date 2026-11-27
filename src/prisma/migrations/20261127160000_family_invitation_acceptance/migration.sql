ALTER TABLE "family_links" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "family_links" ADD COLUMN "invited_by" UUID;

UPDATE "family_links" SET "invited_by" = "user_id" WHERE "invited_by" IS NULL;

ALTER TABLE "family_links" ALTER COLUMN "invited_by" SET NOT NULL;
ALTER TABLE "family_links"
  ADD CONSTRAINT "family_links_invited_by_fkey"
  FOREIGN KEY ("invited_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "family_links_invited_by_idx" ON "family_links"("invited_by");
