-- CreateEnum
CREATE TYPE "Instruction" AS ENUM ('before_meal', 'after_meal', 'any');

-- CreateTable
CREATE TABLE "medications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "elderly_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "dosage" VARCHAR(50) NOT NULL,
    "stock_tablets" INTEGER,
    "package_photo" VARCHAR(1024),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_schedules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "medication_id" UUID NOT NULL,
    "time_of_day" VARCHAR(10) NOT NULL,
    "instruction" "Instruction" NOT NULL,
    "daysOfWeek" VARCHAR(20)[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "start_date" TIMESTAMP(6),
    "end_date" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "medications_elderly_id_idx" ON "medications"("elderly_id");

-- CreateIndex
CREATE INDEX "medication_schedules_medication_id_idx" ON "medication_schedules"("medication_id");

-- AddForeignKey
ALTER TABLE "medications" ADD CONSTRAINT "medications_elderly_id_fkey" FOREIGN KEY ("elderly_id") REFERENCES "elderly_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_schedules" ADD CONSTRAINT "medication_schedules_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
