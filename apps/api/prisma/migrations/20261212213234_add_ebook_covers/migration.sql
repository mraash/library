-- AlterTable
ALTER TABLE "ebooks" ADD COLUMN     "cover_storage_key" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ebooks_cover_storage_key_key" ON "ebooks"("cover_storage_key");

