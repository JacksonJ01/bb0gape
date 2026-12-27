-- Isolated Bb0gape tables. This migration makes no changes to GoalJourney tables.
create schema "bbPrivate";
revoke all on schema "bbPrivate" from public, anon, authenticated;
create table "bbPrivate"."members" (
  email text primary key check (email = lower(trim(email))),
  "displayName" text not null
);
revoke all on "bbPrivate"."members" from public, anon, authenticated;

create function "bbPrivate"."isMember"() returns boolean
language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from auth.users u
    join "bbPrivate"."members" m on m.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  )
$$;
revoke all on function "bbPrivate"."isMember"() from public, anon, authenticated;
grant usage on schema "bbPrivate" to authenticated;
grant execute on function "bbPrivate"."isMember"() to authenticated;

create table public."bbQuestions" (
  id text primary key,
  category text not null,
  position integer not null check (position >= 0),
  question text not null,
  unique (category, position)
);
alter table public."bbQuestions" enable row level security;
revoke all on public."bbQuestions" from public, anon, authenticated;
grant select on public."bbQuestions" to authenticated;
create policy "membersReadQuestions" on public."bbQuestions" for select to authenticated
using ((select "bbPrivate"."isMember"()));

create table public."bbAnswers" (
  "questionId" text not null references public."bbQuestions"(id),
  "userId" uuid not null references auth.users(id),
  answer text not null check (char_length(trim(answer)) between 1 and 10000),
  "updatedAt" timestamptz not null default now(),
  primary key ("questionId", "userId")
);
alter table public."bbAnswers" enable row level security;
revoke all on public."bbAnswers" from public, anon, authenticated;
grant select, insert, update on public."bbAnswers" to authenticated;
create policy "membersReadSubmittedAnswers" on public."bbAnswers" for select to authenticated
using ((select "bbPrivate"."isMember"()));
create policy "memberWritesOwnAnswer" on public."bbAnswers" for insert to authenticated
with check ((select "bbPrivate"."isMember"()) and "userId" = (select auth.uid()));
create policy "memberUpdatesOwnAnswer" on public."bbAnswers" for update to authenticated
using ((select "bbPrivate"."isMember"()) and "userId" = (select auth.uid()))
with check ((select "bbPrivate"."isMember"()) and "userId" = (select auth.uid()));

create function "bbPrivate"."stampAnswer"() returns trigger
language plpgsql security invoker set search_path = ''
as $$ begin new."updatedAt" := now(); return new; end; $$;
revoke all on function "bbPrivate"."stampAnswer"() from public, anon, authenticated;
create trigger "stampBbAnswer" before insert or update on public."bbAnswers"
for each row execute function "bbPrivate"."stampAnswer"();
