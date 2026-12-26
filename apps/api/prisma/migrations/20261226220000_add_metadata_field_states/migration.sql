-- AddColumn: every field starts active.
ALTER TABLE "users" ADD COLUMN "disabled_default_fields" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "users" ADD COLUMN "blocked_default_fields" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "metadata_fields" ADD COLUMN "is_blocked" BOOLEAN NOT NULL DEFAULT false;
