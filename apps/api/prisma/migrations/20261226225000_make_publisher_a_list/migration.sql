-- AlterColumn: a publisher so far is the only one of the list. It is not split,
-- as a name may hold a comma.
ALTER TABLE "ebooks" ALTER COLUMN "publisher" TYPE TEXT[]
    USING CASE
        WHEN "publisher" IS NULL THEN ARRAY[]::TEXT[]
        ELSE ARRAY["publisher"]
    END;
ALTER TABLE "ebooks" ALTER COLUMN "publisher" SET DEFAULT ARRAY[]::TEXT[];
