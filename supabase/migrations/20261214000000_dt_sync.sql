-- Deep Think の端末間同期。共有の Supabase プロジェクトに、他のアプリと同じく接頭辞（dt_）付きで置く。
-- 中身はアプリが検証済みの JSON をそのまま持つ（形はアプリ側の parse で守る）。

create table public.dt_attempts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  question_id text not null check (char_length(question_id) between 1 and 200),
  answered_at timestamptz not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 50000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index dt_attempts_answered_at on public.dt_attempts (user_id, answered_at);

-- 設定・読み込んだパック・区間の調整（1 ユーザー 1 行ずつ）。
-- changed_at は端末で値を変えた時刻（両方の端末で変わっていたら新しいほうを使う）。
create table public.dt_kv (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (key in ('settings', 'packs', 'clip-adjust')),
  data jsonb not null check (pg_column_size(data) < 5000000),
  changed_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create or replace function public.dt_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger dt_attempts_touch before update on public.dt_attempts
  for each row execute function public.dt_touch_updated_at();
create trigger dt_kv_touch before update on public.dt_kv
  for each row execute function public.dt_touch_updated_at();

alter table public.dt_attempts enable row level security;
alter table public.dt_kv enable row level security;
create policy "own dt_attempts" on public.dt_attempts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own dt_kv" on public.dt_kv for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
