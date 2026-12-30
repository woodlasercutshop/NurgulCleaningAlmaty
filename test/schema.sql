-- Nurgul Cleaning Almaty. База данных. Файл не меняет другие схемы проекта.
-- Браузер не имеет доступа к этим таблицам. Работает только функция nurgul.
create schema if not exists nurgul;
create table if not exists nurgul.users(id text primary key, role text not null, phone text not null unique, data jsonb not null);
create table if not exists nurgul.orders(id bigint primary key, user_id text not null references nurgul.users(id), date date not null, status text not null, data jsonb not null, created_at timestamptz not null default now());
create index if not exists orders_user on nurgul.orders(user_id);
create index if not exists orders_date on nurgul.orders(date);
create index if not exists orders_open on nurgul.orders(status) where status in ('new', 'confirmed', 'onway', 'working');
create table if not exists nurgul.notifs(id text primary key, user_id text not null, at timestamptz not null, read boolean not null default false, data jsonb not null);
create index if not exists notifs_user on nurgul.notifs(user_id, at desc);
create table if not exists nurgul.chats(user_id text primary key, data jsonb not null);
create table if not exists nurgul.sessions(id text primary key, user_id text not null, till timestamptz not null);
create table if not exists nurgul.kv(key text primary key, data jsonb not null);
-- Устройства для уведомлений. app: приложение Android, web: браузер. Ключ устройства хранится как отпечаток.
create table if not exists nurgul.push(id text primary key, sid text not null, user_id text not null, kind text not null, lang text not null default 'ru', data jsonb not null default '{}', at timestamptz not null default now());
create index if not exists push_user on nurgul.push(user_id);
create table if not exists nurgul.photos(id text primary key, order_id bigint not null, hash text not null, at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['users', 'orders', 'notifs', 'chats', 'sessions', 'kv', 'photos', 'push'] loop execute format('alter table nurgul.%I enable row level security', t); end loop;
  revoke all on schema nurgul from public; revoke all on all tables in schema nurgul from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on schema nurgul from anon, authenticated; revoke all on all tables in schema nurgul from anon, authenticated; end if;
  -- Закрытое хранилище для фото «до» и «после».
  if to_regclass('storage.buckets') is not null then execute $q$ insert into storage.buckets(id, name, public) values ('nurgul', 'nurgul', false) on conflict (id) do nothing $q$; end if;
end $$;

-- Администратор и его первый пароль. Функция заменяет пароль, если номер уже есть.
create or replace function nurgul.set_admin(p_phone text, p_name text, p_password text) returns text language plpgsql set search_path = '' as $$
declare s text := replace(gen_random_uuid()::text, '-', ''); h text; ph text := regexp_replace(p_phone, '\D', '', 'g'); d jsonb;
begin
  if length(ph) = 11 and left(ph, 1) = '8' then ph := '7' || right(ph, 10); end if;
  if ph !~ '^7\d{10}$' then raise exception 'Проверьте номер телефона'; end if;
  if length(p_password) < 8 then raise exception 'Пароль: 8 знаков или больше'; end if;
  h := 's2$' || s || '$' || encode(sha256(convert_to(s || p_password, 'UTF8')), 'hex');
  d := jsonb_build_object('id', 'a' || left(s, 10), 'role', 'admin', 'name', p_name, 'phone', ph, 'lang', 'ru', 'points', 0, 'ltv', 0, 'addresses', '[]'::jsonb, 'notes', '', 'created', (extract(epoch from now()) * 1000)::bigint, 'dayoff', '[]'::jsonb, 'active', true, 'pass', h);
  if exists (select 1 from nurgul.users where phone = ph and role <> 'admin') then raise exception 'Этот номер занят'; end if;
  insert into nurgul.users(id, role, phone, data) values (d->>'id', 'admin', ph, d) on conflict (phone) do update set data = nurgul.users.data || jsonb_build_object('pass', h);
  return 'Готово';
end $$;
revoke execute on function nurgul.set_admin(text, text, text) from public;

-- Код первого входа для администратора или разработчика. Старый пароль и старые входы закрываются.
-- Код действует 24 часа и один раз. База хранит только отпечаток кода. Пароль человек придумает на сайте.
create or replace function nurgul.first_code(p_phone text) returns text language plpgsql set search_path = '' as $$
declare s text := replace(gen_random_uuid()::text, '-', ''); c text; ph text := regexp_replace(p_phone, '\D', '', 'g'); n int;
begin
  if length(ph) = 11 and left(ph, 1) = '8' then ph := '7' || right(ph, 10); end if;
  c := lpad((('x' || left(replace(gen_random_uuid()::text, '-', ''), 12))::bit(48)::bigint % 100000000)::text, 8, '0');
  update nurgul.users set data = (data - 'pass' - 'totp' - 'totpSet') || jsonb_build_object('active', true, 'invite', jsonb_build_object('hash', 's2$' || s || '$' || encode(sha256(convert_to(s || c, 'UTF8')), 'hex'), 'till', ((extract(epoch from now()) + 86400) * 1000)::bigint)) where phone = ph and role in ('admin', 'developer');
  get diagnostics n = row_count; if n = 0 then raise exception 'Этого номера нет среди администраторов и разработчиков'; end if;
  delete from nurgul.sessions where user_id in (select id from nurgul.users where phone = ph);
  return c;
end $$;
revoke execute on function nurgul.first_code(text) from public;

-- Новый сотрудник с правами управления. Пароля ещё нет: вход открывает nurgul.first_code.
create or replace function nurgul.add_boss(p_role text, p_phone text, p_name text) returns text language plpgsql set search_path = '' as $$
declare i text := left(p_role, 1) || left(replace(gen_random_uuid()::text, '-', ''), 10); ph text := regexp_replace(p_phone, '\D', '', 'g');
begin
  if p_role not in ('admin', 'developer') then raise exception 'Роль: admin или developer'; end if;
  if length(ph) = 11 and left(ph, 1) = '8' then ph := '7' || right(ph, 10); end if;
  if ph !~ '^7\d{10}$' then raise exception 'Проверьте номер телефона'; end if;
  insert into nurgul.users(id, role, phone, data) values (i, p_role, ph, jsonb_build_object('id', i, 'role', p_role, 'name', p_name, 'phone', ph, 'lang', 'ru', 'points', 0, 'ltv', 0, 'addresses', '[]'::jsonb, 'notes', '', 'created', (extract(epoch from now()) * 1000)::bigint, 'dayoff', '[]'::jsonb, 'active', true));
  return 'Готово';
end $$;
revoke execute on function nurgul.add_boss(text, text, text) from public;
