CREATE TABLE "ProductNotice" (
  "id" UUID PRIMARY KEY,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "withdrawnAt" TIMESTAMP(3)
);
CREATE INDEX "ProductNotice_withdrawnAt_createdAt_idx" ON "ProductNotice"("withdrawnAt", "createdAt");
