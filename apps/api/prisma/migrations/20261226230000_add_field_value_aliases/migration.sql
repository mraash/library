-- CreateTable
CREATE TABLE "field_value_aliases" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "field_key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "alias" TEXT NOT NULL,

    CONSTRAINT "field_value_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "field_value_aliases_user_id_field_key_alias_key" ON "field_value_aliases"("user_id", "field_key", "alias");

-- AddForeignKey
ALTER TABLE "field_value_aliases" ADD CONSTRAINT "field_value_aliases_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
