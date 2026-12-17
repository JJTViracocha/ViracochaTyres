ALTER TABLE "User" ADD COLUMN "resetHash" TEXT, ADD COLUMN "resetExpires" TIMESTAMP(3);
CREATE UNIQUE INDEX "User_resetHash_key" ON "User"("resetHash");
