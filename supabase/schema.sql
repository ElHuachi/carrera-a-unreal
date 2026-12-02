-- Carrera a Unreal: esquema de Supabase (varios corredores, entrada con nombre + PIN).
-- Pégalo entero en Supabase → SQL Editor → New query y da clic en Run. No hay que cambiar nada.
--
-- Cómo funciona la seguridad:
--   · Cualquiera con la URL de la web puede VER la carrera (corredores, partidas, reglas).
--   · Para ESCRIBIR hace falta un token, que solo se consigue uniéndose (con el código de invitación)
--     o entrando con tu nombre y tu PIN. Todas las escrituras pasan por las funciones de abajo.
--   · Los PIN y el código de invitación están en tablas aparte que nadie puede leer desde la web.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Datos públicos (solo lectura) ----------

create table if not exists public.race (
  id int primary key default 1 check (id = 1),
  season_end date,
  stake text not null default '',
  ladder int not null default 22,          -- escalera de rangos: 22 escalones (Bronce I = 0 … Unreal = 21)
  last_sync_at timestamptz                 -- última sincronización con Osirion (api/sincronizar)
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 16),
  color text not null check (color in ('amarillo', 'magenta', 'cian', 'lima', 'naranja', 'violeta')),
  start_rank int not null default 0 check (start_rank between 0 and 21),
  start_pct int not null default 0 check (start_pct between 0 and 99),
  is_organizer boolean not null default false,
  created_at timestamptz not null default now(),
  epic_name text check (char_length(epic_name) between 3 and 32),  -- usuario de Epic para leer su rango solo
  epic_account_id text
);
create unique index if not exists players_name_unique on public.players (lower(name));
create unique index if not exists players_color_unique on public.players (color);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  played_at timestamptz not null default now(),
  placement int check (placement between 1 and 100),  -- null = partida sincronizada sola desde Fortnite
  kills int not null default 0 check (kills between 0 and 99),
  rank_index int not null check (rank_index between 0 and 21),
  pct int not null default 0 check (pct between 0 and 99),
  together_group uuid,
  note text not null default '' check (char_length(note) <= 120),
  created_by uuid references public.players (id) on delete set null
);
create index if not exists matches_player_played on public.matches (player_id, played_at);

-- ---------- Datos secretos (nadie los lee desde la web) ----------

create table if not exists public.race_secrets (
  id int primary key default 1 check (id = 1),
  invite_code text not null default encode(extensions.gen_random_bytes(6), 'hex')
);

create table if not exists public.player_secrets (
  player_id uuid primary key references public.players (id) on delete cascade,
  pin_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz
);

create table if not exists public.sessions (
  token_hash text primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now()
);

insert into public.race (id) values (1) on conflict do nothing;
insert into public.race_secrets (id) values (1) on conflict do nothing;

alter table public.race enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.race_secrets enable row level security;
alter table public.player_secrets enable row level security;
alter table public.sessions enable row level security;

-- Lectura pública; sin políticas de escritura (se escribe solo con las funciones).
create policy "public read race" on public.race for select using (true);
create policy "public read players" on public.players for select using (true);
create policy "public read matches" on public.matches for select using (true);

revoke insert, update, delete on public.race, public.players, public.matches from anon, authenticated;
revoke all on public.race_secrets, public.player_secrets, public.sessions from anon, authenticated;

-- ---------- Funciones internas ----------

create or replace function public._token_player(p_token text) returns public.players
language plpgsql stable security definer set search_path = public, extensions as $$
declare v public.players;
begin
  select p.* into v from public.sessions s join public.players p on p.id = s.player_id
  where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if v.id is null then
    raise exception 'Tu sesión ya caducó. Vuelve a entrar con tu PIN.';
  end if;
  return v;
end $$;

create or replace function public._new_session(p_player uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_token text := encode(gen_random_bytes(24), 'hex');
begin
  insert into public.sessions (token_hash, player_id) values (encode(digest(v_token, 'sha256'), 'hex'), p_player);
  return json_build_object('playerId', p_player, 'token', v_token);
end $$;

create or replace function public._check_profile(p_self uuid, p_name text, p_color text, p_rank int, p_pct int) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 16 then
    raise exception 'El nombre tiene que tener entre 1 y 16 letras.';
  end if;
  if exists (select 1 from public.players where lower(name) = lower(trim(p_name)) and id is distinct from p_self) then
    raise exception 'Ya hay alguien llamado %. Elige otro nombre.', trim(p_name);
  end if;
  if p_color not in ('amarillo', 'magenta', 'cian', 'lima', 'naranja', 'violeta') then
    raise exception 'Elige un color de la lista.';
  end if;
  if exists (select 1 from public.players where color = p_color and id is distinct from p_self) then
    raise exception 'Ese color ya lo tiene otro corredor. Elige uno libre.';
  end if;
  if p_rank not between 0 and 21 or p_pct not between 0 and 99 then
    raise exception 'El rango de salida no es válido.';
  end if;
end $$;

revoke execute on function public._token_player, public._new_session, public._check_profile from public, anon, authenticated;

-- ---------- Funciones que usa la web ----------

-- Unirse. El primero en unirse crea la carrera y es el organizador (no necesita código).
create or replace function public.join_race(p_code text, p_name text, p_color text, p_pin text, p_start_rank int, p_start_pct int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_count int;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(4207);
  select count(*) into v_count from public.players;
  if v_count > 0 and p_code is distinct from (select invite_code from public.race_secrets where id = 1) then
    raise exception 'El link de invitación no es válido o ya caducó. Pídele uno nuevo al organizador.';
  end if;
  if v_count >= 6 then
    raise exception 'La carrera ya tiene 6 corredores, que es el máximo.';
  end if;
  perform public._check_profile(null, p_name, p_color, p_start_rank, p_start_pct);
  if coalesce(p_pin, '') !~ '^\d{4}$' then
    raise exception 'El PIN tiene que ser de 4 números.';
  end if;
  insert into public.players (name, color, start_rank, start_pct, is_organizer)
  values (trim(p_name), p_color, p_start_rank, p_start_pct, v_count = 0)
  returning id into v_id;
  insert into public.player_secrets (player_id, pin_hash) values (v_id, crypt(p_pin, gen_salt('bf')));
  return public._new_session(v_id);
end $$;

-- Entrar con nombre + PIN. Devuelve {error} en vez de lanzar excepción para que cuenten los intentos fallidos.
create or replace function public.login(p_player uuid, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v public.player_secrets;
begin
  select * into v from public.player_secrets where player_id = p_player for update;
  if v.player_id is null then
    return json_build_object('error', 'Ese corredor ya no está en la carrera.');
  end if;
  if v.locked_until > now() then
    return json_build_object('error', format('Demasiados intentos. Espera %s min y vuelve a intentarlo.', ceil(extract(epoch from v.locked_until - now()) / 60)));
  end if;
  if v.pin_hash <> crypt(coalesce(p_pin, ''), v.pin_hash) then
    if v.failed_attempts + 1 >= 5 then
      update public.player_secrets set failed_attempts = 0, locked_until = now() + interval '10 minutes' where player_id = p_player;
      return json_build_object('error', 'PIN incorrecto. Entrada bloqueada 10 minutos.');
    end if;
    update public.player_secrets set failed_attempts = failed_attempts + 1 where player_id = p_player;
    return json_build_object('error', format('PIN incorrecto. Te quedan %s intentos.', 5 - (v.failed_attempts + 1)));
  end if;
  update public.player_secrets set failed_attempts = 0, locked_until = null where player_id = p_player;
  return public._new_session(p_player);
end $$;

create or replace function public.logout(p_token text) returns void
language sql security definer set search_path = public, extensions as $$
  delete from public.sessions where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- Registrar partidas: las tuyas, y las de tus compañeros solo si jugaron juntos.
create or replace function public.add_matches(p_token text, p_matches jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me public.players := public._token_player(p_token);
  m jsonb;
begin
  for m in select * from jsonb_array_elements(p_matches) loop
    if (m ->> 'player_id')::uuid <> v_me.id and (m ->> 'together_group') is null then
      raise exception 'Solo puedes registrar partidas de otros si jugaron juntos.';
    end if;
    insert into public.matches (player_id, played_at, placement, kills, rank_index, pct, together_group, note, created_by)
    values (
      (m ->> 'player_id')::uuid,
      coalesce((m ->> 'played_at')::timestamptz, now()),
      (m ->> 'placement')::int,
      (m ->> 'kills')::int,
      (m ->> 'rank_index')::int,
      (m ->> 'pct')::int,
      (m ->> 'together_group')::uuid,
      coalesce(m ->> 'note', ''),
      v_me.id
    );
  end loop;
end $$;

create or replace function public.delete_match(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me public.players := public._token_player(p_token);
begin
  delete from public.matches where id = p_id and created_by = v_me.id;
  if not found then
    raise exception 'Solo puedes borrar partidas que registraste tú.';
  end if;
end $$;

create or replace function public.update_profile(p_token text, p_name text, p_color text, p_start_rank int, p_start_pct int, p_new_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_me public.players := public._token_player(p_token);
begin
  perform public._check_profile(v_me.id, p_name, p_color, p_start_rank, p_start_pct);
  update public.players set name = trim(p_name), color = p_color, start_rank = p_start_rank, start_pct = p_start_pct where id = v_me.id;
  if p_new_pin is not null then
    if p_new_pin !~ '^\d{4}$' then
      raise exception 'El PIN nuevo tiene que ser de 4 números.';
    end if;
    update public.player_secrets set pin_hash = crypt(p_new_pin, gen_salt('bf')) where player_id = v_me.id;
  end if;
end $$;

-- ---------- Solo para el organizador ----------

create or replace function public._organizer(p_token text) returns public.players
language plpgsql stable security definer set search_path = public as $$
declare v public.players := public._token_player(p_token);
begin
  if not v.is_organizer then
    raise exception 'Solo el organizador puede hacer esto.';
  end if;
  return v;
end $$;
revoke execute on function public._organizer from public, anon, authenticated;

create or replace function public.save_race(p_token text, p_season_end date, p_stake text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._organizer(p_token);
  update public.race set season_end = p_season_end, stake = left(coalesce(p_stake, ''), 80) where id = 1;
end $$;

create or replace function public.get_invite(p_token text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform public._organizer(p_token);
  return (select invite_code from public.race_secrets where id = 1);
end $$;

create or replace function public.reset_invite(p_token text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_code text := encode(gen_random_bytes(6), 'hex');
begin
  perform public._organizer(p_token);
  update public.race_secrets set invite_code = v_code where id = 1;
  return v_code;
end $$;

create or replace function public.remove_player(p_token text, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_me public.players := public._organizer(p_token);
begin
  if p_player = v_me.id then
    raise exception 'No puedes quitarte a ti mismo.';
  end if;
  delete from public.players where id = p_player;
end $$;

grant execute on function public.join_race, public.login, public.logout, public.add_matches, public.delete_match,
  public.update_profile, public.save_race, public.get_invite, public.reset_invite, public.remove_player to anon, authenticated;

-- ---------- Funciones de administrador (organizador) ----------

create or replace function public.admin_update_profile(p_token text, p_player uuid, p_name text, p_color text, p_start_rank int, p_start_pct int, p_new_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_me public.players := public._organizer(p_token);
begin
  perform public._check_profile(p_player, p_name, p_color, p_start_rank, p_start_pct);
  update public.players set name = trim(p_name), color = p_color, start_rank = p_start_rank, start_pct = p_start_pct where id = p_player;
  if p_new_pin is not null then
    if p_new_pin !~ '^\d{4}$' then
      raise exception 'El PIN nuevo tiene que ser de 4 números.';
    end if;
    update public.player_secrets set pin_hash = crypt(p_new_pin, gen_salt('bf')) where player_id = p_player;
  end if;
end $$;
grant execute on function public.admin_update_profile to anon, authenticated;

-- ---------- Rango automático desde Fortnite ----------

-- Guardar (o borrar, con texto vacío) el usuario de Epic. Cada quien el suyo; el organizador, el de cualquiera.
create or replace function public.set_epic_name(p_token text, p_player uuid, p_epic_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me public.players := public._token_player(p_token);
  v_name text := nullif(trim(coalesce(p_epic_name, '')), '');
begin
  if p_player <> v_me.id and not v_me.is_organizer then
    raise exception 'Solo puedes cambiar tu propio usuario de Epic.';
  end if;
  if v_name is not null and char_length(v_name) not between 3 and 32 then
    raise exception 'El usuario de Epic tiene que tener entre 3 y 32 caracteres.';
  end if;
  update public.players set epic_name = v_name, epic_account_id = null where id = p_player;
  if not found then
    raise exception 'Ese corredor ya no está en la carrera.';
  end if;
end $$;
grant execute on function public.set_epic_name to anon, authenticated;

-- Que la API de Supabase vea las funciones nuevas sin esperar.
notify pgrst, 'reload schema';

-- Editar eliminaciones/lugar de una partida (el corredor dueño o el organizador).
create or replace function public.update_match(p_token text, p_id uuid, p_kills int, p_placement int) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me public.players := public._token_player(p_token);
  v_match public.matches;
begin
  select * into v_match from public.matches where id = p_id;
  if v_match.id is null then raise exception 'Esa partida ya no existe.'; end if;
  if v_match.player_id <> v_me.id and not v_me.is_organizer then raise exception 'Solo puedes editar tus partidas.'; end if;
  if p_kills is null or p_kills not between 0 and 99 then raise exception 'Las eliminaciones tienen que estar entre 0 y 99.'; end if;
  if p_placement is not null and (p_placement not between 1 and 100) then raise exception 'El lugar tiene que estar entre 1 y 100.'; end if;
  update public.matches set kills = p_kills, placement = p_placement where id = p_id;
end $$;
grant execute on function public.update_match to anon, authenticated;
