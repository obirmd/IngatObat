ALTER TYPE "MedicationLogStatus" ADD VALUE IF NOT EXISTS 'pending';

ALTER TABLE "medications"
  ADD COLUMN "low_stock_notified" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "notifications"
  ADD COLUMN "dedupe_key" VARCHAR(255);

CREATE UNIQUE INDEX "notifications_dedupe_key_key"
  ON "notifications" ("dedupe_key");

CREATE INDEX "medication_logs_status_scheduled_at_idx"
  ON "medication_logs" ("status", "scheduled_at");
