-- RenameColumn: the file may be renamed, so its name is no longer the original one.
ALTER TABLE "ebooks" RENAME COLUMN "original_filename" TO "filename";
