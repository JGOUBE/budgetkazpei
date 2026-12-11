-- Draft schema; review and apply before deploying the verifier.
create table public.budgetkazpei_play_purchases (
  purchase_token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  base_plan text not null check (base_plan in ('mensuel','annuel')),
  subscription_state text not null,
  expires_at timestamptz,
  acknowledged boolean not null default false,
  test_purchase boolean not null default false,
  verified_at timestamptz not null default now()
);
alter table public.budgetkazpei_play_purchases enable row level security;
revoke all on public.budgetkazpei_play_purchases from public, anon, authenticated;
grant select,insert,update,delete on public.budgetkazpei_play_purchases to service_role;
create index on public.budgetkazpei_play_purchases(user_id);
create function public.budgetkazpei_my_play_entitlement()
returns table(has_record boolean, active boolean)
language sql stable security definer set search_path = ''
as $$
select count(*) > 0, coalesce(bool_or(acknowledged and not test_purchase and expires_at > now() and subscription_state in ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED')), false)
from public.budgetkazpei_play_purchases where user_id = (select auth.uid()) and auth.uid() is not null;
$$;
revoke all on function public.budgetkazpei_my_play_entitlement() from public, anon;
grant execute on function public.budgetkazpei_my_play_entitlement() to authenticated;

create function public.budgetkazpei_record_play_purchase(p_token text,p_user uuid,p_plan text,p_state text,p_expiry timestamptz,p_ack boolean,p_observed timestamptz)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.budgetkazpei_play_purchases(purchase_token,user_id,base_plan,subscription_state,expires_at,acknowledged,verified_at)
  values(p_token,p_user,p_plan,p_state,p_expiry,p_ack,p_observed)
  on conflict(purchase_token) do update set base_plan=excluded.base_plan, subscription_state=excluded.subscription_state, expires_at=excluded.expires_at, acknowledged=excluded.acknowledged or budgetkazpei_play_purchases.acknowledged, verified_at=excluded.verified_at
  where budgetkazpei_play_purchases.user_id=excluded.user_id and budgetkazpei_play_purchases.verified_at<=excluded.verified_at;
  if not exists(select 1 from public.budgetkazpei_play_purchases where purchase_token=p_token and user_id=p_user) then raise exception 'Purchase owner mismatch'; end if;
end; $$;
revoke all on function public.budgetkazpei_record_play_purchase(text,uuid,text,text,timestamptz,boolean,timestamptz) from public,anon,authenticated;
grant execute on function public.budgetkazpei_record_play_purchase(text,uuid,text,text,timestamptz,boolean,timestamptz) to service_role;
