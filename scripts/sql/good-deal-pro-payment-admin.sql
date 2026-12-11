begin;
create table public.good_deal_pro_payment_events (
 provider text not null check(provider in ('stripe','google_play')),
 event_id text not null,
 owner_id uuid not null references public.good_deal_pro_preview(owner_id) on delete cascade,
 provider_subscription_id text not null,
 observed_at timestamptz not null,
 payment_state text not null check(payment_state in ('inactive','active','revoked')),
 paid_until timestamptz,
 primary key(provider,event_id),
 check(payment_state<>'active' or paid_until is not null)
);
alter table public.good_deal_pro_payment_events enable row level security;
revoke all on public.good_deal_pro_payment_events from public,anon,authenticated;
grant select,insert,update on public.good_deal_pro_payment_events to service_role;
alter table public.good_deal_pro_preview add column payment_observed_at timestamptz,add column provider_subscription_id text;
create unique index good_deal_pro_provider_subscription_unique on public.good_deal_pro_preview(payment_provider,provider_subscription_id) where provider_subscription_id is not null;
create function public.record_good_deal_pro_payment(p_owner uuid,p_provider text,p_event_id text,p_subscription_id text,p_observed timestamptz,p_state text,p_paid_until timestamptz) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare r public.good_deal_pro_preview%rowtype;
begin
 if p_provider is null or p_provider not in ('stripe','google_play') or p_state is null or p_state not in ('inactive','active','revoked') or p_observed is null or p_observed>now()+interval '5 minutes' or p_event_id is null or length(p_event_id) not between 1 and 500 or p_subscription_id is null or length(p_subscription_id) not between 1 and 4096 or (p_state='active' and (p_paid_until is null or p_paid_until<=now())) then raise exception 'Invalid payment' using errcode='23514';end if;
 select * into r from public.good_deal_pro_preview where owner_id=p_owner and enabled for update;
 if not found then return false;end if;
 if exists(select 1 from public.good_deal_pro_payment_events where provider=p_provider and provider_subscription_id=p_subscription_id and owner_id<>p_owner) then raise exception 'Payment owner mismatch' using errcode='42501';end if;
 if r.provider_subscription_id is not null and (r.payment_provider<>p_provider or r.provider_subscription_id<>p_subscription_id) and (r.payment_state='active' and r.paid_until>now() or p_state<>'active') then return false;end if;
 if r.payment_observed_at is not null and r.payment_observed_at>=p_observed then return false;end if;
 insert into public.good_deal_pro_payment_events(provider,event_id,owner_id,provider_subscription_id,observed_at,payment_state,paid_until) values(p_provider,p_event_id,p_owner,p_subscription_id,p_observed,p_state,p_paid_until) on conflict do nothing;
 if not found then return false;end if;
 update public.good_deal_pro_preview set payment_provider=p_provider,provider_subscription_id=p_subscription_id,payment_observed_at=p_observed,payment_state=p_state,paid_until=p_paid_until where owner_id=p_owner;
 return true;
end $$;
revoke all on function public.record_good_deal_pro_payment(uuid,text,text,text,timestamptz,text,timestamptz) from public,anon,authenticated;
grant execute on function public.record_good_deal_pro_payment(uuid,text,text,text,timestamptz,text,timestamptz) to service_role;
create function public.list_good_deal_pro_admin() returns table(owner_id uuid,name text,category text,commune text,description text,contact_email text,phone text,selected_plan text,payment_state text,payment_provider text,paid_until timestamptz,moderation_hidden boolean,moderation_reason text) language sql stable security definer set search_path=pg_catalog,public as $$
 select p.owner_id,p.name,p.category,p.commune,p.description,p.contact_email,p.phone,p.selected_plan,p.payment_state,p.payment_provider,p.paid_until,p.moderation_hidden,p.moderation_reason from public.good_deal_pro_preview p where auth.uid() is not null and public.good_deals_is_admin() and p.enabled order by p.name,p.owner_id
$$;
revoke all on function public.list_good_deal_pro_admin() from public,anon;
grant execute on function public.list_good_deal_pro_admin() to authenticated;
create table public.good_deal_pro_moderation_log(id bigint generated always as identity primary key,owner_id uuid not null references public.good_deal_pro_preview(owner_id) on delete cascade,actor_id uuid references auth.users(id) on delete set null,hidden boolean not null,reason text not null,created_at timestamptz not null default now(),notification_pending boolean not null default true);
alter table public.good_deal_pro_moderation_log enable row level security;
revoke all on public.good_deal_pro_moderation_log from public,anon,authenticated;
grant select,update on public.good_deal_pro_moderation_log to service_role;
create function public.admin_moderate_good_deal_pro(p_owner uuid,p_hidden boolean,p_reason text) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.good_deals_is_admin() then raise exception 'Forbidden' using errcode='42501';end if;
 if p_hidden is null or (p_hidden and (p_reason is null or length(trim(p_reason))<3 or length(p_reason)>1000)) then raise exception 'Reason required' using errcode='23514';end if;
 update public.good_deal_pro_preview set moderation_hidden=p_hidden,moderation_reason=case when p_hidden then trim(p_reason) else '' end,moderated_at=now() where owner_id=p_owner and enabled and moderation_hidden is distinct from p_hidden;
 if not found then return false;end if;
 insert into public.good_deal_pro_moderation_log(owner_id,actor_id,hidden,reason) values(p_owner,auth.uid(),p_hidden,case when p_hidden then trim(p_reason) else '' end);
 return true;
end $$;
revoke all on function public.admin_moderate_good_deal_pro(uuid,boolean,text) from public,anon;
grant execute on function public.admin_moderate_good_deal_pro(uuid,boolean,text) to authenticated;
create or replace function public.moderate_good_deal_pro_preview(p_hidden boolean,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog,public as $$select public.admin_moderate_good_deal_pro(auth.uid(),p_hidden,p_reason)$$;
grant select on public.good_deal_pro_preview to service_role;
grant update(payment_provider,provider_subscription_id,payment_observed_at,payment_state,paid_until) on public.good_deal_pro_preview to service_role;
commit;