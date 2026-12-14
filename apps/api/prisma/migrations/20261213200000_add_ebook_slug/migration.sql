-- AddColumn: existing e-books take their id as the slug, which is unique and
-- valid, until the slugs:generate script makes one from each title.
ALTER TABLE "ebooks" ADD COLUMN "slug" TEXT;
UPDATE "ebooks" SET "slug" = "id"::text;
ALTER TABLE "ebooks" ALTER COLUMN "slug" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ebooks_user_id_slug_key" ON "ebooks"("user_id", "slug");
