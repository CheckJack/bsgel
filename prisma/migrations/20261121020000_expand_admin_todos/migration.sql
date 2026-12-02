-- CreateEnum
CREATE TYPE "AdminTodoSourceType" AS ENUM ('ORDER', 'MESSAGE', 'CERTIFICATION');

-- CreateEnum
CREATE TYPE "AdminTodoAutoEvent" AS ENUM ('NEW_ORDER', 'NEW_MESSAGE', 'CERT_REVIEW');

-- AlterTable
ALTER TABLE "AdminTodo" ADD COLUMN IF NOT EXISTS "sourceType" "AdminTodoSourceType",
ADD COLUMN IF NOT EXISTS "sourceId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminTodoAssignee" (
    "todoId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "AdminTodoAssignee_pkey" PRIMARY KEY ("todoId","userId")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminTodoResource" (
    "id" TEXT NOT NULL,
    "todoId" TEXT NOT NULL,
    "resourceId" TEXT,
    "name" TEXT NOT NULL,
    "type" "AdminResourceType" NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" TEXT,
    "size" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminTodoResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminTodoTimeEntry" (
    "id" TEXT NOT NULL,
    "todoId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "minutes" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminTodoTimeEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminTodoAutoRule" (
    "id" TEXT NOT NULL,
    "event" "AdminTodoAutoEvent" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "titleTemplate" TEXT NOT NULL,
    "priority" "AdminTodoPriority" NOT NULL DEFAULT 'NORMAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminTodoAutoRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AdminTodoAutoRuleAssignee" (
    "ruleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "AdminTodoAutoRuleAssignee_pkey" PRIMARY KEY ("ruleId","userId")
);

-- Migrate legacy single assignee into join table (safe, idempotent)
INSERT INTO "AdminTodoAssignee" ("todoId", "userId")
SELECT "id", "assigneeId"
FROM "AdminTodo"
WHERE "assigneeId" IS NOT NULL
ON CONFLICT ("todoId", "userId") DO NOTHING;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AdminTodo_sourceType_sourceId_key" ON "AdminTodo"("sourceType", "sourceId");
CREATE INDEX IF NOT EXISTS "AdminTodo_sourceType_idx" ON "AdminTodo"("sourceType");
CREATE INDEX IF NOT EXISTS "AdminTodoAssignee_userId_idx" ON "AdminTodoAssignee"("userId");
CREATE INDEX IF NOT EXISTS "AdminTodoResource_todoId_idx" ON "AdminTodoResource"("todoId");
CREATE INDEX IF NOT EXISTS "AdminTodoResource_resourceId_idx" ON "AdminTodoResource"("resourceId");
CREATE INDEX IF NOT EXISTS "AdminTodoResource_type_idx" ON "AdminTodoResource"("type");
CREATE INDEX IF NOT EXISTS "AdminTodoTimeEntry_todoId_idx" ON "AdminTodoTimeEntry"("todoId");
CREATE INDEX IF NOT EXISTS "AdminTodoTimeEntry_userId_idx" ON "AdminTodoTimeEntry"("userId");
CREATE INDEX IF NOT EXISTS "AdminTodoTimeEntry_startedAt_idx" ON "AdminTodoTimeEntry"("startedAt");
CREATE INDEX IF NOT EXISTS "AdminTodoTimeEntry_endedAt_idx" ON "AdminTodoTimeEntry"("endedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "AdminTodoAutoRule_event_key" ON "AdminTodoAutoRule"("event");
CREATE INDEX IF NOT EXISTS "AdminTodoAutoRule_enabled_idx" ON "AdminTodoAutoRule"("enabled");
CREATE INDEX IF NOT EXISTS "AdminTodoAutoRuleAssignee_userId_idx" ON "AdminTodoAutoRuleAssignee"("userId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "AdminTodoAssignee" ADD CONSTRAINT "AdminTodoAssignee_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "AdminTodo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoAssignee" ADD CONSTRAINT "AdminTodoAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoResource" ADD CONSTRAINT "AdminTodoResource_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "AdminTodo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoResource" ADD CONSTRAINT "AdminTodoResource_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "AdminResource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoTimeEntry" ADD CONSTRAINT "AdminTodoTimeEntry_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "AdminTodo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoTimeEntry" ADD CONSTRAINT "AdminTodoTimeEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoAutoRuleAssignee" ADD CONSTRAINT "AdminTodoAutoRuleAssignee_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AdminTodoAutoRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "AdminTodoAutoRuleAssignee" ADD CONSTRAINT "AdminTodoAutoRuleAssignee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Seed disabled auto-rules (enabled only after admins configure recipients)
INSERT INTO "AdminTodoAutoRule" ("id", "event", "enabled", "titleTemplate", "priority", "createdAt", "updatedAt")
VALUES
  ('seed_todo_rule_order', 'NEW_ORDER', false, 'Process order {id}', 'HIGH', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed_todo_rule_message', 'NEW_MESSAGE', false, 'Reply to message from {name}', 'NORMAL', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seed_todo_rule_cert', 'CERT_REVIEW', false, 'Review certification for {name}', 'HIGH', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("event") DO NOTHING;
