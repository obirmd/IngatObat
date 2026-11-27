ALTER TABLE "medication_logs"
  ADD COLUMN "schedule_id" UUID,
  ADD COLUMN "marked_by" UUID;

ALTER TABLE "medication_logs"
  ADD CONSTRAINT "medication_logs_schedule_id_fkey"
    FOREIGN KEY ("schedule_id") REFERENCES "medication_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "medication_logs_marked_by_fkey"
    FOREIGN KEY ("marked_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "medication_logs_schedule_id_scheduled_at_key"
  ON "medication_logs" ("schedule_id", "scheduled_at");
