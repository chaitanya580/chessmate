-- Daily limits for the AI coach. NOT YET APPLIED: the project was paused when this was written.
-- Must be applied before GROQ_API_KEY or ANTHROPIC_API_KEY is set; until then /api/coach refuses every request.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('explain', 'chat')),
  used integer not null default 0,
  primary key (user_id, day, kind)
);
-- One row per day for the whole app: caps total spend even if someone makes many accounts.
create table public.ai_usage_total (
  day date primary key default (now() at time zone 'utc')::date,
  used integer not null default 0
);
-- RLS on with no policies: only the function below can read or write these.
alter table public.ai_usage enable row level security;
alter table public.ai_usage_total enable row level security;
revoke all on public.ai_usage, public.ai_usage_total from anon, authenticated;

-- Counts one AI request for the signed-in user. Returns 'ok', 'user_limit' or 'app_limit'.
-- Each check-and-add is a single statement, so parallel requests can't slip past the limit.
create function public.consume_ai_quota(p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  user_max integer := case p_kind when 'explain' then 120 when 'chat' then 20 else 0 end;
  app_max constant integer := 900; -- under Groq's free daily limit (1,000 requests in September 2026)
  n integer;
begin
  if uid is null or user_max = 0 then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  insert into public.ai_usage as u (user_id, day, kind, used) values (uid, today, p_kind, 1)
  on conflict (user_id, day, kind) do update set used = u.used + 1 where u.used < user_max
  returning u.used into n;
  if n is null then return 'user_limit'; end if;

  insert into public.ai_usage_total as t (day, used) values (today, 1)
  on conflict (day) do update set used = t.used + 1 where t.used < app_max
  returning t.used into n;
  if n is null then return 'app_limit'; end if;

  return 'ok';
end $$;
revoke execute on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;
