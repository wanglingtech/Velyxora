ALTER TABLE "User" ADD COLUMN "googleSubject" TEXT, ADD COLUMN "githubSubject" TEXT;
CREATE UNIQUE INDEX "User_googleSubject_key" ON "User"("googleSubject");
CREATE UNIQUE INDEX "User_githubSubject_key" ON "User"("githubSubject");
