-- CreateEnum
CREATE TYPE "ExternalChannel" AS ENUM ('whatsapp', 'sms');

-- CreateEnum
CREATE TYPE "ExternalDeliveryStatus" AS ENUM ('sent', 'failed');

-- CreateTable
CREATE TABLE "external_notification_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "notification_id" UUID NOT NULL,
    "recipient_user_id" UUID NOT NULL,
    "channel" "ExternalChannel" NOT NULL,
    "destination" VARCHAR(40) NOT NULL,
    "message_body" TEXT NOT NULL,
    "provider" VARCHAR(30) NOT NULL,
    "provider_sid" VARCHAR(100),
    "status" "ExternalDeliveryStatus" NOT NULL,
    "error_message" TEXT,
    "dedupe_key" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "external_notification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "external_notification_logs_dedupe_key_key" ON "external_notification_logs"("dedupe_key");

-- CreateIndex
CREATE INDEX "external_notification_logs_notification_id_idx" ON "external_notification_logs"("notification_id");

-- CreateIndex
CREATE INDEX "external_notification_logs_recipient_user_id_idx" ON "external_notification_logs"("recipient_user_id");
