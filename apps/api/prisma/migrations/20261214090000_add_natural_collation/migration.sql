-- CreateCollation: text sorts by this compare runs of digits as numbers, so
-- "2" comes before "10". Prisma does not track collations.
CREATE COLLATION "natural" (provider = icu, locale = 'und-u-kn');
