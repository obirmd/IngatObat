-- Unique partial index: one active schedule per medication per time of day
CREATE UNIQUE INDEX "medication_schedules_medication_id_time_of_day_active_idx"
ON "medication_schedules" ("medication_id", "time_of_day")
WHERE "active" = true;
