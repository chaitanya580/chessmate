-- Applied to Supabase project "chessmate" (wtukjgoxdubozhtyqsiu) on 2026-11-05.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id text not null,
  played_at timestamptz not null,
  user_color text not null check (user_color in ('w', 'b')),
  level text not null check (level in ('beginner', 'easy', 'intermediate', 'advanced')),
  outcome text not null check (outcome in ('win', 'loss', 'draw')),
  result_text text not null default '',
  pgn text not null default '',
  accuracy real,
  data jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index games_user_played_idx on public.games (user_id, played_at desc);

create table public.lesson_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id text not null check (char_length(lesson_id) <= 64),
  stars smallint not null check (stars between 1 and 3),
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create function public.keep_best_stars() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.stars := greatest(old.stars, new.stars);
  return new;
end $$;
create trigger lesson_progress_keep_best before update on public.lesson_progress
for each row execute function public.keep_best_stars();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), 40));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.lesson_progress enable row level security;

create policy "own profile: read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile: update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own games: read" on public.games for select to authenticated using ((select auth.uid()) = user_id);
create policy "own games: insert" on public.games for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own games: update" on public.games for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own games: delete" on public.games for delete to authenticated using ((select auth.uid()) = user_id);
create policy "own lessons: read" on public.lesson_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "own lessons: insert" on public.lesson_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own lessons: update" on public.lesson_progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
