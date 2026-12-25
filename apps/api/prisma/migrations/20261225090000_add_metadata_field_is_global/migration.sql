-- AddColumn: every existing custom field starts as a local one.
ALTER TABLE "metadata_fields" ADD COLUMN "is_global" BOOLEAN NOT NULL DEFAULT false;
