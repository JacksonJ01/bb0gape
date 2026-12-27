# Bb0gape database integration

The journal uses Supabase Auth and dedicated tables in an existing Supabase project. Apply `bbSchema.sql` followed by `bbQuestions.sql` as one reviewed migration. Do not expose the private schema. The owner provisions the two verified email addresses in `"bbPrivate".members` through a trusted admin interface; do not commit addresses or credentials. Email confirmation must remain enabled. Existing GoalJourney tables and settings are separate.

The public Next.js configuration requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use a service-role key in the frontend. Add only the exact trusted site redirect URL for confirmation.

The question identity includes the original category, ordinal, and prompt text. Preserve IDs when maintaining existing questions or perform an explicit data migration. Answers are unique per question and authenticated user; the access policies permit only authorized, verified members to read submitted answers and only their owners to insert or update. Existing browser-only answers are not uploaded or deleted automatically.
