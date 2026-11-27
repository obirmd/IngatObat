-- Allow family/caregiver accounts to create multiple elderly profiles without a linked elderly login user
ALTER TABLE "elderly_profiles" ALTER COLUMN "user_id" DROP NOT NULL;
