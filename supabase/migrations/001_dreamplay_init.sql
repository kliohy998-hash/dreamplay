-- DreamPlay — schema inicial (aplicar num projeto Supabase criado por um adulto)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null default '',
  bio text not null default '' check (char_length(bio) <= 140),
  avatar text not null default '🚀',
  private_profile boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.miniapps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 180),
  category text not null,
  emoji text not null default '🚀',
  spec jsonb not null default '{}'::jsonb,
  origin text not null default 'local_sem_ia' check (origin in ('ia_pollinations','local_sem_ia','preset')),
  remix_of uuid references public.miniapps(id) on delete set null,
  published boolean not null default false,
  likes_count int not null default 0,
  plays_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.miniapps(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, app_id)
);
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid not null references public.miniapps(id) on delete cascade,
  primary key (user_id, app_id)
);
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.miniapps(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  held boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  app_id uuid references public.miniapps(id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  primary key (blocker_id, blocked_id)
);

alter table public.profiles enable row level security;
alter table public.miniapps enable row level security;
alter table public.likes enable row level security;
alter table public.favorites enable row level security;
alter table public.follows enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- profiles: todos leem perfis publicos; cada um edita o seu
create policy "profiles read" on public.profiles for select using (private_profile = false or id = auth.uid());
create policy "profiles insert own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- miniapps: publicados sao publicos; rascunhos so do dono
create policy "miniapp read published or own" on public.miniapps for select using (published = true or owner_id = auth.uid());
create policy "miniapp insert own" on public.miniapps for insert with check (owner_id = auth.uid());
create policy "miniapp update own" on public.miniapps for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "miniapp delete own" on public.miniapps for delete using (owner_id = auth.uid());

create policy "likes read" on public.likes for select using (true);
create policy "likes insert own" on public.likes for insert with check (user_id = auth.uid());
create policy "likes delete own" on public.likes for delete using (user_id = auth.uid());

create policy "fav own" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "follow own rows" on public.follows for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

create policy "comments read" on public.comments for select using (held = false or author_id = auth.uid());
create policy "comments insert own" on public.comments for insert with check (author_id = auth.uid());
create policy "comments delete own" on public.comments for delete using (author_id = auth.uid());

create policy "reports insert own" on public.reports for insert with check (reporter_id = auth.uid());
create policy "blocks own" on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- storage: bucket de capas/perfis (criar no painel ou via API do projeto)
insert into storage.buckets (id, name, public) values ('covers', 'covers', true)
on conflict (id) do nothing;
create policy "covers public read" on storage.objects for select using (bucket_id = 'covers');
create policy "covers upload own folder" on storage.objects for insert with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "covers delete own" on storage.objects for delete using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- contadores
create or replace function public.bump_play(app uuid) returns void
language sql security definer as $$
  update public.miniapps set plays_count = plays_count + 1 where id = app;
$$;
-- Nota: a moderação (held/reports) e o filtro 18+ rodam também no cliente e na edge function.
-- Sem mensagens privadas entre desconhecidos: propositalmente nenhuma tabela de DM.
