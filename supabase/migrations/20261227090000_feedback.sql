-- Short answers from people who tried ChessMate (#/feedback). Applied 27 December 2026.
-- Anyone may send one, including guests. Nobody can read them through the app: only the project owner can.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  level text not null check (level in ('new', 'beginner', 'regular')),
  learned text not null check (char_length(learned) between 1 and 1000),
  confusing text not null default '' check (char_length(confusing) <= 1000),
  play_again text not null check (play_again in ('yes', 'maybe', 'no')),
  reason text not null default '' check (char_length(reason) <= 1000),
  first_name text not null default '' check (char_length(first_name) <= 40),
  may_quote boolean not null default false
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert (level, learned, confusing, play_again, reason, first_name, may_quote) on public.feedback to anon, authenticated;
create policy "anyone: send" on public.feedback for insert to anon, authenticated with check (true);

-- The form is open to the public, so cap a day's answers to stop a script filling the database.
create function public.limit_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.feedback where created_at > now() - interval '1 day') >= 200 then
    raise exception 'feedback limit reached' using errcode = '54000';
  end if;
  return new;
end $$;
revoke execute on function public.limit_feedback() from public, anon, authenticated;
create trigger feedback_limit before insert on public.feedback
for each row execute function public.limit_feedback();
create index feedback_created_at on public.feedback (created_at);
