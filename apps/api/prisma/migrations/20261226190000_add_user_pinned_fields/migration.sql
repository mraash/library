-- AddColumn: every existing user starts with the fields the sidebar has shown so far.
ALTER TABLE "users" ADD COLUMN "pinned_fields" TEXT[] DEFAULT ARRAY['category', 'status', 'authors']::TEXT[];
