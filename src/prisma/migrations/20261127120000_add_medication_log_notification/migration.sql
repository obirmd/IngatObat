-- 20261127120000_add_medication_log_notification
-- Reconciles the elderly_profiles.created_by FK (schema expects SET NULL, init migration said RESTRICT)
BEGIN;

ALTER TABLE "elderly_profiles" DROP CONSTRAINT "elderly_profiles_created_by_fkey";
ALTER TABLE "elderly_profiles" ADD CONSTRAINT "elderly_profiles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enums
CREATE TYPE "MedicationLogStatus" AS ENUM ('taken', 'missed', 'skipped');
CREATE TYPE "NotificationType" AS ENUM ('reminder', 'missed_escalation', 'low_stock');

-- medication_logs
CREATE TABLE "medication_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "medication_id" UUID NOT NULL,
    "elderly_id" UUID NOT NULL,
    "status" "MedicationLogStatus" NOT NULL,
    "scheduled_at" TIMESTAMP(6) NOT NULL,
    "taken_at" TIMESTAMP(6),
    "reason_skipped" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_logs_pkey" PRIMARY KEY ("id")
);

-- notifications
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "recipient_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "message" TEXT NOT NULL,
    "scheduled_at" TIMESTAMP(6) NOT NULL,
    "related_medication_id" UUID,
    "related_log_id" UUID,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- Foreign keys
ALTER TABLE "medication_logs" ADD CONSTRAINT "medication_logs_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "medication_logs" ADD CONSTRAINT "medication_logs_elderly_id_fkey" FOREIGN KEY ("elderly_id") REFERENCES "elderly_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "elderly_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_related_medication_id_fkey" FOREIGN KEY ("related_medication_id") REFERENCES "medications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_related_log_id_fkey" FOREIGN KEY ("related_log_id") REFERENCES "medication_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Indexes for dashboard + notification queries
CREATE INDEX "medication_logs_elderly_id_idx" ON "medication_logs"("elderly_id");
CREATE INDEX "medication_logs_scheduled_at_idx" ON "medication_logs"("scheduled_at");
CREATE INDEX "notifications_scheduled_at_idx" ON "notifications"("scheduled_at");
CREATE INDEX "notifications_recipient_id_idx" ON "notifications"("recipient_id");

COMMIT;
