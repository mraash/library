-- CreateEnum
CREATE TYPE "metadata_field_type" AS ENUM ('TEXT', 'LONG_TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'LIST');

-- AlterTable
ALTER TABLE "ebooks" ADD COLUMN     "authors" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "description" TEXT,
ADD COLUMN     "isbn" TEXT,
ADD COLUMN     "language" TEXT,
ADD COLUMN     "publisher" TEXT,
ADD COLUMN     "series" TEXT,
ADD COLUMN     "series_number" DOUBLE PRECISION,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "year" INTEGER;

-- CreateTable
CREATE TABLE "metadata_fields" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "metadata_field_type" NOT NULL,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "metadata_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ebook_field_values" (
    "ebook_id" UUID NOT NULL,
    "field_id" UUID NOT NULL,
    "text_value" TEXT,
    "number_value" DOUBLE PRECISION,
    "date_value" DATE,
    "boolean_value" BOOLEAN,
    "list_value" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "ebook_field_values_pkey" PRIMARY KEY ("ebook_id","field_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "metadata_fields_user_id_name_key" ON "metadata_fields"("user_id", "name");

-- CreateIndex
CREATE INDEX "ebook_field_values_field_id_idx" ON "ebook_field_values"("field_id");

-- AddForeignKey
ALTER TABLE "metadata_fields" ADD CONSTRAINT "metadata_fields_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebook_field_values" ADD CONSTRAINT "ebook_field_values_ebook_id_fkey" FOREIGN KEY ("ebook_id") REFERENCES "ebooks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebook_field_values" ADD CONSTRAINT "ebook_field_values_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "metadata_fields"("id") ON DELETE CASCADE ON UPDATE CASCADE;
