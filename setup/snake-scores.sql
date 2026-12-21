-- ShoogSnake high scores: run this once in Supabase (SQL Editor -> New query -> Run).
-- Anyone can read the scores and add one. Nobody can change or delete them
-- (you still can, in Table Editor -> snake_scores).

create table if not exists public.snake_scores (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 12 and name ~ '^[a-z0-9 ._-]+$'),
  score int not null check (score between 1 and 222), -- 222 is the most the 15 x 15 board allows
  created_at timestamptz not null default now()
);

alter table public.snake_scores enable row level security;

drop policy if exists "anyone can read scores" on public.snake_scores;
create policy "anyone can read scores" on public.snake_scores
  for select to anon using (true);

drop policy if exists "anyone can add a score" on public.snake_scores;
create policy "anyone can add a score" on public.snake_scores
  for insert to anon with check (true);

grant select, insert on public.snake_scores to anon;

-- Against spam: at most 30 new scores a minute for the whole site.
create or replace function public.snake_scores_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.snake_scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too many scores right now, try again in a minute';
  end if;
  return new;
end $$;

drop trigger if exists snake_scores_rate_limit on public.snake_scores;
create trigger snake_scores_rate_limit before insert on public.snake_scores
  for each row execute function public.snake_scores_rate_limit();
