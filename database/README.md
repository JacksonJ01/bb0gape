# Bb0gape database integration

The journal uses Supabase Auth and dedicated tables in an existing Supabase project. Apply `bbSchema.sql` followed by `bbQuestions.sql` as one reviewed migration. Do not expose the private schema. The owner provisions the two verified email addresses in `"bbPrivate".members` through a trusted admin interface; do not commit addresses or credentials. Email confirmation must remain enabled. Existing GoalJourney tables and settings are separate.

The public Next.js configuration requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use a service-role key in the frontend. Add only the exact trusted site redirect URL for confirmation.

The question identity includes the original category, ordinal, and prompt text. Preserve IDs when maintaining existing questions or perform an explicit data migration. Answers are unique per question and authenticated user; the access policies permit only authorized, verified members to read submitted answers and only their owners to insert or update. Existing browser-only answers are not uploaded or deleted automatically.

## Google sign-in (primary)

Before merging the Google sign-in UI, configure a Google Auth Platform web application in an owner-managed Google Cloud project. Use only OpenID Connect basic identity scopes (openid, email, profile). Configure the production origin `https://bb0gape.vercel.app` and copy the exact callback URL displayed by the Google provider in Supabase into Google's authorized redirect URI list. The redirect from Supabase back to Bb0gape is `https://bb0gape.vercel.app/`, which must be included in the Supabase redirect allowlist. Preserve unrelated GoalJourney redirects and authentication providers.

Enter the generated client ID and secret **only** in the Supabase Google provider settings; never commit secrets or place them in a public environment variable. Keep email confirmation and the existing private membership allowlist enabled. Google authentication does not by itself grant journal access. If the Google app is in testing, add only the intended verified accounts as test users.

Verify the production redirect and sign-in using each intended user's own account, and confirm an unauthorized account cannot read questions or answers. No journal answer should be shared without deliberate submission. See [Supabase Google sign-in documentation](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
