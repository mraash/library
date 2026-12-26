-- AddColumn: the options of the language field start as the languages the user's
-- e-books have.
ALTER TABLE "users" ADD COLUMN "languages" TEXT[] DEFAULT ARRAY[]::TEXT[];

UPDATE "users" u
SET "languages" = ARRAY(
    SELECT DISTINCT e."language"
    FROM "ebooks" e
    WHERE e."user_id" = u."id" AND e."language" IS NOT NULL
    ORDER BY e."language"
);
