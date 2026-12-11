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
