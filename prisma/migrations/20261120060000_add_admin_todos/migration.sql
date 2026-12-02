-- CreateEnum
CREATE TYPE "AdminTodoStatus" AS ENUM ('OPEN', 'DONE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AdminTodoPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateTable
CREATE TABLE "AdminTodo" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "status" "AdminTodoStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "AdminTodoPriority" NOT NULL DEFAULT 'NORMAL',
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "assigneeId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminTodo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminTodo_status_idx" ON "AdminTodo"("status");

-- CreateIndex
CREATE INDEX "AdminTodo_dueAt_idx" ON "AdminTodo"("dueAt");

-- CreateIndex
CREATE INDEX "AdminTodo_assigneeId_idx" ON "AdminTodo"("assigneeId");

-- CreateIndex
CREATE INDEX "AdminTodo_createdAt_idx" ON "AdminTodo"("createdAt");

-- CreateIndex
CREATE INDEX "AdminTodo_priority_idx" ON "AdminTodo"("priority");

-- CreateIndex
CREATE INDEX "AdminTodo_createdById_idx" ON "AdminTodo"("createdById");

-- AddForeignKey
ALTER TABLE "AdminTodo" ADD CONSTRAINT "AdminTodo_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminTodo" ADD CONSTRAINT "AdminTodo_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
