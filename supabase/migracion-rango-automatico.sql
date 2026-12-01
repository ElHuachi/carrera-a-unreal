-- Migración para una base que ya tiene la carrera (si empiezas de cero, basta con schema.sql).
-- Pégala en Supabase → SQL Editor → New query y da clic en Run. Se puede correr más de una vez sin problema.
--
-- Qué hace:
--   1. Pasa la escalera de 18 a 22 rangos (Élite I–III y As I–III, como en la temporada de noviembre de 2026)
--      y convierte los rangos que ya estaban guardados: Élite → Élite I, Campeón → As I, Unreal → Unreal.
--   2. Agrega el usuario de Epic de cada corredor, para leer su rango solo desde Fortnite.
--   3. Permite partidas sin lugar (las que se sincronizan solas).

alter table public.race add column if not exists ladder int not null default 18;
alter table public.race add column if not exists last_sync_at timestamptz;
alter table public.players add column if not exists epic_name text check (char_length(epic_name) between 3 and 32);
alter table public.players add column if not exists epic_account_id text;
alter table public.matches alter column placement drop not null;

alter table public.players drop constraint if exists players_start_rank_check;
alter table public.matches drop constraint if exists matches_rank_index_check;

do $$
begin
  if (select ladder from public.race where id = 1) = 18 then
    update public.players set start_rank = case start_rank when 16 then 18 when 17 then 21 else start_rank end where start_rank >= 16;
    update public.matches set rank_index = case rank_index when 16 then 18 when 17 then 21 else rank_index end where rank_index >= 16;
    update public.race set ladder = 22 where id = 1;
  end if;
end $$;
alter table public.race alter column ladder set default 22;

alter table public.players add constraint players_start_rank_check check (start_rank between 0 and 21);
alter table public.matches add constraint matches_rank_index_check check (rank_index between 0 and 21);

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
revoke execute on function public._check_profile from public, anon, authenticated;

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
