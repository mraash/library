-- CreateEnum
CREATE TYPE "ebook_format" AS ENUM ('PDF', 'EPUB', 'FB2');

-- CreateTable
CREATE TABLE "ebooks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "format" "ebook_format",
    "original_filename" TEXT,
    "storage_key" TEXT,
    "file_size_bytes" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ebooks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ebooks_storage_key_key" ON "ebooks"("storage_key");

-- CreateIndex
CREATE INDEX "ebooks_user_id_idx" ON "ebooks"("user_id");

-- CreateIndex
CREATE INDEX "ebooks_user_id_title_idx" ON "ebooks"("user_id", "title");

-- AddForeignKey
ALTER TABLE "ebooks" ADD CONSTRAINT "ebooks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
