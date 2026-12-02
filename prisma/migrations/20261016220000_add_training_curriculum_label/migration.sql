-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "TrainingCurriculumLabel" AS ENUM ('DAYS', 'CONTENTS');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "TrainingProgram" ADD COLUMN IF NOT EXISTS "curriculumLabel" "TrainingCurriculumLabel" NOT NULL DEFAULT 'DAYS';
