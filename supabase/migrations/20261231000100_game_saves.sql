-- Each save and its previous generation change in one transaction.
create table public.game_saves (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  revision uuid not null,
  payload text not null check (char_length(payload) between 1 and 3000000),
  backup text check (char_length(backup) between 1 and 3000000),
  primary key (user_id, slot)
);

alter table public.game_saves enable row level security;
revoke all on public.game_saves from public, anon, authenticated;
grant select, insert, delete on public.game_saves to authenticated;
grant update (revision, payload, backup) on public.game_saves to authenticated;

create policy "Players manage only their saves" on public.game_saves
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
