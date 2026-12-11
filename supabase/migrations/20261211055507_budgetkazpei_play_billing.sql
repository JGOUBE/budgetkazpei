create table public.budgetkazpei_play_purchases (
  purchase_token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  billing_period text not null check (billing_period in ('monthly','annual')),
  play_state text not null,
  access_until timestamptz not null,
  auto_renews boolean not null,
  checked_at timestamptz not null,
  superseded boolean not null default false
);

alter table public.budgetkazpei_play_purchases enable row level security;
revoke all on public.budgetkazpei_play_purchases from public, anon, authenticated;
grant select (user_id,billing_period,play_state,access_until,auto_renews,superseded)
  on public.budgetkazpei_play_purchases to authenticated;
grant select,insert,update,delete on public.budgetkazpei_play_purchases to service_role;
create policy "Read own Play subscription status" on public.budgetkazpei_play_purchases
  for select to authenticated using (user_id = (select auth.uid()));
create index on public.budgetkazpei_play_purchases (user_id);

create function public.budgetkazpei_store_play_purchase(
  p_token text, p_user uuid, p_period text, p_state text, p_until timestamptz,
  p_renews boolean, p_checked timestamptz, p_replaces text
) returns void language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text, 0));
  insert into public.budgetkazpei_play_purchases
    (purchase_token,user_id,billing_period,play_state,access_until,auto_renews,checked_at)
    values (p_token,p_user,p_period,p_state,p_until,p_renews,p_checked)
  on conflict (purchase_token) do update
    set billing_period=excluded.billing_period, play_state=excluded.play_state,
        access_until=excluded.access_until, auto_renews=excluded.auto_renews,
        checked_at=excluded.checked_at
    where budgetkazpei_play_purchases.user_id=excluded.user_id
      and budgetkazpei_play_purchases.checked_at <= excluded.checked_at;

  if not exists (
    select 1 from public.budgetkazpei_play_purchases where purchase_token=p_token and user_id=p_user
  ) then raise exception 'Play purchase belongs to another account'; end if;

  if p_replaces is not null and p_state not in ('PENDING','PENDING_PURCHASE_CANCELED') then
    update public.budgetkazpei_play_purchases set superseded=true
    where purchase_token=p_replaces and user_id=p_user;
  end if;
end;
$$;
revoke all on function public.budgetkazpei_store_play_purchase(text,uuid,text,text,timestamptz,boolean,timestamptz,text)
  from public, anon, authenticated;
grant execute on function public.budgetkazpei_store_play_purchase(text,uuid,text,text,timestamptz,boolean,timestamptz,text)
  to service_role;

create or replace function public.receipt_scan_resolve_plan(p_user_id uuid)
returns text language plpgsql security definer set search_path=public,auth
as $fn$
declare
  v_profile jsonb;
  v_subscription text;
  v_has_sub boolean;
  v_plan text;
begin
  if p_user_id is null or p_user_id is distinct from auth.uid() then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  select us.plan into v_subscription from public.user_subscriptions us
  where us.user_id=p_user_id and us.status='active'
  order by us.updated_at desc limit 1;
  if v_subscription is not null then return public.receipt_scan_normalize_plan(v_subscription); end if;
  if exists (
    select 1 from public.budgetkazpei_play_purchases
    where user_id=p_user_id and not superseded and access_until > now()
      and play_state in ('ACTIVE','IN_GRACE_PERIOD','CANCELED')
  ) then return 'premium'; end if;
  select exists(select 1 from public.user_subscriptions us where us.user_id=p_user_id) into v_has_sub;
  if v_has_sub then return 'free'; end if;
  select to_jsonb(p) into v_profile from public.profiles p where p.id=p_user_id;
  v_plan := coalesce(v_profile ->> 'plan',v_profile ->> 'subscription_plan','');
  if v_plan in ('premium','premium_plus') then return public.receipt_scan_normalize_plan(v_plan); end if;
  if lower(coalesce(v_profile ->> 'premium_plus','')) in ('true','1','yes') then return 'premium_plus'; end if;
  if lower(coalesce(v_profile ->> 'premium','')) in ('true','1','yes') or
     lower(coalesce(v_profile ->> 'is_premium','')) in ('true','1','yes') then return 'premium'; end if;
  return 'free';
end $fn$;
revoke execute on function public.receipt_scan_resolve_plan(uuid) from public,anon;
grant execute on function public.receipt_scan_resolve_plan(uuid) to authenticated,service_role;

create table public.budgetkazpei_play_accounts (
  account_key text primary key,
  user_id uuid not null unique references auth.users(id) on delete cascade
);
alter table public.budgetkazpei_play_accounts enable row level security;
revoke all on public.budgetkazpei_play_accounts from public, anon, authenticated;
grant select,insert,update on public.budgetkazpei_play_accounts to service_role;

create table public.budgetkazpei_play_notices (
  notice_id uuid primary key default gen_random_uuid(),
  purchase_token text not null references public.budgetkazpei_play_purchases on delete cascade,
  event_key text not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique(purchase_token,event_key)
);
alter table public.budgetkazpei_play_notices enable row level security;
revoke all on public.budgetkazpei_play_notices from public, anon, authenticated;
grant select,insert,update on public.budgetkazpei_play_notices to service_role;
create index on public.budgetkazpei_play_purchases (checked_at)
  where not superseded and play_state in ('ACTIVE','IN_GRACE_PERIOD','ON_HOLD','PENDING','CANCELED','PAUSED');

alter table public.budgetkazpei_play_accounts
  add column checkout_until timestamptz not null default '-infinity';

create function public.budgetkazpei_reserve_play_checkout(p_user uuid, p_account text)
returns boolean language plpgsql set search_path = '' as $$
begin
  insert into public.budgetkazpei_play_accounts (account_key,user_id,checkout_until)
    values (p_account,p_user,now()+interval '10 minutes')
  on conflict (account_key) do update set checkout_until=excluded.checkout_until
    where budgetkazpei_play_accounts.user_id=excluded.user_id
      and budgetkazpei_play_accounts.checkout_until <= now();
  return found;
end;
$$;
revoke all on function public.budgetkazpei_reserve_play_checkout(uuid,text) from public, anon, authenticated;
grant execute on function public.budgetkazpei_reserve_play_checkout(uuid,text) to service_role;
