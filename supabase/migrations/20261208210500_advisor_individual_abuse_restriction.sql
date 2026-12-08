
-- Separate advisor-only abuse protection; never store the user's question.
create table if not exists public.advisor_restriction_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  denied_count integer not null default 0 check (denied_count >= 0),
  last_denied_at timestamptz,
  last_reason text,
  restricted_until timestamptz,
  admin_review boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.advisor_restriction_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check(event_type in ('auto_24h','auto_review','admin_suspend','admin_release')),
  reason text not null,
  restricted_until timestamptz,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists advisor_restriction_events_user_created_idx on public.advisor_restriction_events(user_id,created_at desc);
alter table public.advisor_restriction_state enable row level security;
alter table public.advisor_restriction_events enable row level security;
revoke all on public.advisor_restriction_state,public.advisor_restriction_events from public,anon,authenticated;
grant select,insert,update on public.advisor_restriction_state,public.advisor_restriction_events to service_role;
grant usage,select on sequence public.advisor_restriction_events_id_seq to service_role;

create or replace function public.advisor_restriction_check(p_user_id uuid)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 select jsonb_build_object('restricted',coalesce((select s.admin_review or s.restricted_until>now() from public.advisor_restriction_state s where s.user_id=p_user_id),false),
 'until',(select case when not s.admin_review and s.restricted_until>now() then s.restricted_until end from public.advisor_restriction_state s where s.user_id=p_user_id))
$$;
revoke all on function public.advisor_restriction_check(uuid) from public,anon,authenticated;
grant execute on function public.advisor_restriction_check(uuid) to service_role;

-- Server-only denied-attempt counter. Two stages: 24h, then admin review on recurrence.
create or replace function public.advisor_record_limit_violation(p_user_id uuid,p_reason text)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare
 v_now timestamptz:=clock_timestamp();
 v_state public.advisor_restriction_state%rowtype;
 v_recurrence boolean;
begin
 if p_user_id is null or p_reason not in ('hourly_rate_limit','rate_minute','rate_hour') then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261208));
 if (public.advisor_restriction_check(p_user_id)->>'restricted')::boolean then return true; end if;
 insert into public.advisor_restriction_state(user_id,window_started_at,denied_count,last_denied_at,last_reason,updated_at)
 values(p_user_id,v_now,1,v_now,p_reason,v_now)
 on conflict(user_id) do update set
 denied_count=case when advisor_restriction_state.window_started_at < v_now-interval '10 minutes' then 1 else advisor_restriction_state.denied_count+1 end,
 window_started_at=case when advisor_restriction_state.window_started_at < v_now-interval '10 minutes' then v_now else advisor_restriction_state.window_started_at end,
 last_denied_at=v_now,last_reason=p_reason,updated_at=v_now
 returning * into v_state;
 -- Brief bursts alone do not trigger a suspension unless the volume is extreme.
 if v_state.denied_count<20 and (v_state.denied_count<10 or v_now-v_state.window_started_at<interval '30 seconds') then return false; end if;
 select exists(select 1 from public.advisor_restriction_events e where e.user_id=p_user_id and e.event_type in ('auto_24h','auto_review') and e.created_at>=v_now-interval '30 days') into v_recurrence;
 update public.advisor_restriction_state set
 restricted_until=case when v_recurrence then null else v_now+interval '24 hours' end,
 admin_review=v_recurrence,updated_at=v_now
 where user_id=p_user_id returning * into v_state;
 insert into public.advisor_restriction_events(user_id,event_type,reason,restricted_until)
 values(p_user_id,case when v_recurrence then 'auto_review' else 'auto_24h' end,p_reason,v_state.restricted_until);
 return true;
end $$;
revoke all on function public.advisor_record_limit_violation(uuid,text) from public,anon,authenticated;
grant execute on function public.advisor_record_limit_violation(uuid,text) to service_role;

-- Self-only public status. No counters or thresholds exposed.
create or replace function public.advisor_my_restriction()
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 return public.advisor_restriction_check(auth.uid());
end $$;
revoke all on function public.advisor_my_restriction() from public,anon,authenticated;
grant execute on function public.advisor_my_restriction() to authenticated;

-- Admin-only queue. Use the existing protected administrator flag.
create or replace function public.advisor_admin_restrictions()
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_result jsonb;
begin
 if auth.uid() is null or not public.good_deals_is_admin() then raise exception 'admin required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into v_result
 from (select s.user_id,p.email,s.denied_count,s.last_denied_at,s.last_reason,s.restricted_until,s.admin_review,
 coalesce(s.admin_review or s.restricted_until>now(),false) as restricted,
 (select count(*) from public.advisor_openai_reservations r where r.user_id=s.user_id and r.created_at>=now()-interval '30 days') as calls_30d,
 (select coalesce(sum(case when r.state='settled' then r.actual_microeur else r.reserved_microeur end),0)/1000000.0 from public.advisor_openai_reservations r where r.user_id=s.user_id and r.created_at>=now()-interval '30 days') as cost_30d,
 (select coalesce(jsonb_agg(to_jsonb(e)),'[]'::jsonb) from (select event_type,reason,restricted_until,created_at from public.advisor_restriction_events where user_id=s.user_id order by created_at desc limit 20) e) as history
 from public.advisor_restriction_state s left join public.profiles p on p.id=s.user_id
 order by coalesce(s.admin_review or s.restricted_until>now(),false) desc,s.updated_at desc limit 250) q;
 return v_result;
end $$;
revoke all on function public.advisor_admin_restrictions() from public,anon,authenticated;
grant execute on function public.advisor_admin_restrictions() to authenticated;

create or replace function public.advisor_admin_set_restriction(p_user_id uuid,p_action text,p_reason text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_now timestamptz:=clock_timestamp(); v_until timestamptz; v_review boolean; v_reason text;
begin
 if auth.uid() is null or not public.good_deals_is_admin() then raise exception 'admin required' using errcode='42501'; end if;
 if p_user_id is null or p_user_id=auth.uid() or p_action not in ('release','suspend_24h','suspend_review') then raise exception 'invalid action' using errcode='22023'; end if;
 v_reason:=left(trim(coalesce(p_reason,'')),200);
 if v_reason='' then raise exception 'reason required' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261208));
 v_until:=case when p_action='suspend_24h' then v_now+interval '24 hours' else null end;
 v_review:=p_action='suspend_review';
 insert into public.advisor_restriction_state(user_id,window_started_at,denied_count,last_reason,restricted_until,admin_review,updated_at)
 values(p_user_id,v_now,0,v_reason,v_until,v_review,v_now)
 on conflict(user_id) do update set window_started_at=v_now,denied_count=0,last_reason=v_reason,restricted_until=v_until,admin_review=v_review,updated_at=v_now;
 insert into public.advisor_restriction_events(user_id,event_type,reason,restricted_until,actor_id)
 values(p_user_id,case when p_action='release' then 'admin_release' else 'admin_suspend' end,v_reason,v_until,auth.uid());
 return public.advisor_restriction_check(p_user_id);
end $$;
revoke all on function public.advisor_admin_set_restriction(uuid,text,text) from public,anon,authenticated;
grant execute on function public.advisor_admin_set_restriction(uuid,text,text) to authenticated;

-- Preserve existing atomic quota / pricing functions and inject the restriction
-- check and denial logging at the exact known guard points, failing closed if
-- the deployed definition differs. No change to existing quota thresholds.
do $patch$
declare d text; marker text; replacement text;
begin
 d:=pg_get_functiondef('public.reserve_advisor_ai_request(uuid,boolean)'::regprocedure);
 if position('advisor_restriction_check' in d)=0 then
   marker:='perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1974));';
   if position(marker in d)=0 then raise exception 'advisor request lock not found'; end if;
   replacement:=marker||chr(10)||'  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261208));'||chr(10)||'  if (public.advisor_restriction_check(p_user_id)->>''restricted'')::boolean then return jsonb_build_object(''allowed'',false,''code'',''advisor_restricted''); end if;';
   d:=replace(d,marker,replacement);
   marker:='if v_hour_used >= v_hourly_limit then';
   if position(marker in d)=0 then raise exception 'advisor hourly guard not found'; end if;
   d:=replace(d,marker,marker||chr(10)||'    if public.advisor_record_limit_violation(p_user_id,''hourly_rate_limit'') then return jsonb_build_object(''allowed'',false,''code'',''advisor_restricted''); end if;');
   execute d;
 end if;
 d:=pg_get_functiondef('public.reserve_advisor_openai(uuid,uuid,bigint,text)'::regprocedure);
 if position('advisor_restriction_check' in d)=0 then
   marker:='perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261118));';
   if position(marker in d)=0 then raise exception 'advisor openai lock not found'; end if;
   d:=replace(d,marker,marker||chr(10)||'  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,20261208));'||chr(10)||'  if (public.advisor_restriction_check(p_user_id)->>''restricted'')::boolean then return jsonb_build_object(''allowed'',false,''code'',''advisor_restricted''); end if;');
   marker:='if v_code is not null then';
   if position(marker in d)=0 then raise exception 'advisor openai denial not found'; end if;
   d:=replace(d,marker,marker||chr(10)||'    if v_code in (''rate_minute'',''rate_hour'') and public.advisor_record_limit_violation(p_user_id,v_code) then return jsonb_build_object(''allowed'',false,''code'',''advisor_restricted''); end if;');
   execute d;
 end if;
end $patch$;
