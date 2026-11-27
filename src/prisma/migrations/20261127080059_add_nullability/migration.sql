-- AlterTable
ALTER TABLE "elderly_profiles" ALTER COLUMN "allergies" DROP NOT NULL,
ALTER COLUMN "doctor_note" DROP NOT NULL,
ALTER COLUMN "emergency_phone" DROP NOT NULL,
ALTER COLUMN "created_by" DROP NOT NULL;
