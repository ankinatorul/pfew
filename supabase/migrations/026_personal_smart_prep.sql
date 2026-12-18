-- PREPARED ONLY. Requires reviewed foundation/finalization and collaboration 019.
-- Adds owner-private state; does not rewrite, copy or reclassify shared tasks,
-- packing, bookings, membership, files or Storage policies. Review before applying.
begin;
create table public.personal_trip_prep (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revision integer not null default 0 check (revision >= 0),
  state jsonb not null,
  primary key (trip_id,user_id),
  constraint personal_prep_state_shape check (
    jsonb_typeof(state) = 'object'
    and jsonb_typeof(state->'initialized') = 'boolean'
    and jsonb_typeof(state->'categories') = 'array'
    and jsonb_typeof(state->'items') = 'array'
    and jsonb_typeof(state->'reminders') = 'array'
    and jsonb_typeof(state->'decisions') = 'array'
    and state ?& array['initialized','categories','items','reminders','decisions']
    and jsonb_array_length(state->'categories') between 1 and 50
    and jsonb_array_length(state->'items') <= 1000
    and jsonb_array_length(state->'reminders') <= 500
    and jsonb_array_length(state->'decisions') <= 1000
    and octet_length(state::text) <= 524288
  )
);
alter table public.personal_trip_prep enable row level security;
create policy personal_prep_private on public.personal_trip_prep for all to authenticated
  using (user_id = (select auth.uid()) and public.can_read_trip(trip_id))
  with check (user_id = (select auth.uid()) and public.can_read_trip(trip_id)
    and exists(select 1 from public.trips t where t.id=trip_id and t.creation_state='finalized'));
revoke all on public.personal_trip_prep from public,anon,authenticated;
grant select,insert on public.personal_trip_prep to authenticated;
grant update (state,revision) on public.personal_trip_prep to authenticated;

-- Invoker rights keep the current session's RLS boundary. The owner is always
-- auth.uid(), including for viewers managing their own private packing/reminders.
create function public.save_personal_trip_prep(target uuid, expected integer, next_state jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved public.personal_trip_prep;
begin
  if auth.uid() is null or not public.can_read_trip(target)
    or not exists(select 1 from public.trips where id=target and creation_state='finalized')
    then raise exception 'Trip unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(target::text || auth.uid()::text, 1026));
  select * into saved from public.personal_trip_prep where trip_id=target and user_id=auth.uid() for update;
  if (saved.trip_id is null and expected is distinct from -1)
    or (saved.trip_id is not null and saved.revision is distinct from expected)
    then raise exception 'Personal prep changed. Reload before saving'; end if;
  if saved.trip_id is null then
    insert into public.personal_trip_prep(trip_id,user_id,state) values(target,auth.uid(),next_state) returning * into saved;
  else
    update public.personal_trip_prep set state=next_state,revision=revision+1
      where trip_id=target and user_id=auth.uid() returning * into saved;
  end if;
  return jsonb_build_object('revision',saved.revision,'state',saved.state);
end $$;
revoke all on function public.save_personal_trip_prep(uuid,integer,jsonb) from public,anon;
grant execute on function public.save_personal_trip_prep(uuid,integer,jsonb) to authenticated;
commit;
