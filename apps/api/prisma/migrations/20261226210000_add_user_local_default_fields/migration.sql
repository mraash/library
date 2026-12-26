-- AddColumn: every default field starts global, as it has been so far.
ALTER TABLE "users" ADD COLUMN "local_default_fields" TEXT[] DEFAULT ARRAY[]::TEXT[];
