-- AlterTable
ALTER TABLE "ebooks" ADD COLUMN     "status_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "default_status_id" UUID;

-- CreateTable
CREATE TABLE "statuses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statuses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "statuses_user_id_idx" ON "statuses"("user_id");

-- CreateIndex
CREATE INDEX "ebooks_status_id_idx" ON "ebooks"("status_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_default_status_id_key" ON "users"("default_status_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_default_status_id_fkey" FOREIGN KEY ("default_status_id") REFERENCES "statuses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ebooks" ADD CONSTRAINT "ebooks_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "statuses"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statuses" ADD CONSTRAINT "statuses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Give every existing user the default status list; "-" stays their default.
INSERT INTO "statuses" ("id", "user_id", "name", "position", "updated_at")
SELECT gen_random_uuid(), u."id", d."name", d."position", CURRENT_TIMESTAMP
FROM "users" u
CROSS JOIN (
    VALUES ('Planned', 0), ('Reading', 1), ('Abandoned', 2), ('Finished', 3)
) AS d("name", "position");
