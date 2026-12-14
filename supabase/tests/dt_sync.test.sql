-- Deep Think の同期テーブルの RLS と制約。失敗すると例外で止まる。
\set ON_ERROR_STOP on

insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.dt_attempts (id, question_id, answered_at, data)
  values ('a1', 'bk-saki-01', '2026-12-14T00:00Z', '{"id":"a1","kind":"choice"}');
insert into public.dt_kv (key, data, changed_at) values ('settings', '{"level":"C1"}', now());

do $$ begin
  assert (select count(*) from public.dt_attempts) = 1, 'A は自分の記録を読める';
  assert (select user_id from public.dt_attempts where id = 'a1') = '00000000-0000-0000-0000-00000000000a', 'user_id は自動で入る';
end $$;

-- 他人の user_id では書けない
do $$ begin
  begin
    insert into public.dt_attempts (id, user_id, question_id, answered_at, data)
      values ('x', '00000000-0000-0000-0000-00000000000b', 'q', now(), '{}');
    raise exception 'FAIL: 他人の user_id で書けてしまった';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 決められた key 以外・オブジェクトでない記録は拒否
do $$ begin
  begin
    insert into public.dt_kv (key, data, changed_at) values ('other', '{}', now());
    raise exception 'FAIL: 知らない key が入った';
  exception when check_violation then null;
  end;
  begin
    insert into public.dt_attempts (id, question_id, answered_at, data) values ('b', 'q', now(), '[1]');
    raise exception 'FAIL: 配列の記録が入った';
  exception when check_violation then null;
  end;
end $$;

-- updated_at が更新される
do $$ declare before timestamptz; begin
  select updated_at into before from public.dt_kv where key = 'settings';
  perform pg_sleep(0.01);
  update public.dt_kv set data = '{"level":"C2"}' where key = 'settings';
  assert (select updated_at from public.dt_kv where key = 'settings') > before, 'updated_at が更新される';
end $$;

-- B からは A の行が見えず、更新・削除も効かない
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  assert (select count(*) from public.dt_attempts) = 0, 'B から A の記録は見えない';
  assert (select count(*) from public.dt_kv) = 0, 'B から A の設定は見えない';
end $$;
update public.dt_attempts set data = '{"x":1}' where id = 'a1';
delete from public.dt_kv where key = 'settings';

-- 未ログインは何も見えない
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  assert (select count(*) from public.dt_attempts) = 0, '未ログインでは見えない';
end $$;

-- A のデータは無事
reset role;
do $$ begin
  assert (select data->>'kind' from public.dt_attempts where id = 'a1') = 'choice', 'B の更新は効いていない';
  assert (select count(*) from public.dt_kv) = 1, 'B の削除は効いていない';
end $$;
\echo 'dt_sync: ok'
