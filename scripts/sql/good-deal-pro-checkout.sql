begin;
create table public.good_deal_pro_billing_config (
 id boolean primary key default true check(id),
 checkout_enabled boolean not null default false,
 public_enabled boolean not null default false
);
insert into public.good_deal_pro_billing_config(id) values(true);
alter table public.good_deal_pro_billing_config enable row level security;
revoke all on public.good_deal_pro_billing_config from public,anon,authenticated;
grant select on public.good_deal_pro_billing_config to service_role;
create table public.good_deal_pro_checkout (
 owner_id uuid primary key references public.good_deal_pro_preview(owner_id) on delete cascade,
 attempt_id uuid not null unique default gen_random_uuid(),
 plan text not null check(plan in ('monthly','yearly')),
 email text not null,
 created_at timestamptz not null default now(),
 stripe_session_id text unique
);
alter table public.good_deal_pro_checkout enable row level security;
revoke all on public.good_deal_pro_checkout from public,anon,authenticated;
grant select,insert,update,delete on public.good_deal_pro_checkout to service_role;
create function public.reserve_good_deal_pro_checkout(p_owner uuid,p_email text) returns setof public.good_deal_pro_checkout language plpgsql security invoker set search_path=pg_catalog,public as $$
declare p public.good_deal_pro_preview%rowtype;
begin
 if not exists(select 1 from public.good_deal_pro_billing_config where id and checkout_enabled and public_enabled) then raise exception 'Checkout disabled' using errcode='42501';end if;
 select * into p from public.good_deal_pro_preview where owner_id=p_owner and enabled for update;
 if not found or p.moderation_hidden or length(trim(p.name))<2 or length(trim(p.commune))<2 or length(trim(p.description))<20 or (length(trim(p.contact_email))=0 and length(trim(p.phone))=0) or (p.payment_state='active' and p.paid_until>now()) then raise exception 'Checkout unavailable' using errcode='42501';end if;
 insert into public.good_deal_pro_checkout(owner_id,plan,email) values(p_owner,p.selected_plan,p_email) on conflict(owner_id) do nothing;
 return query select * from public.good_deal_pro_checkout where owner_id=p_owner;
end $$;
revoke all on function public.reserve_good_deal_pro_checkout(uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_good_deal_pro_checkout(uuid,text) to service_role;
create function public.good_deal_pro_checkout_status() returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.good_deal_pro_billing_config where id and checkout_enabled and public_enabled) and exists(select 1 from public.good_deal_pro_preview where owner_id=auth.uid() and enabled and not moderation_hidden)
$$;
revoke all on function public.good_deal_pro_checkout_status() from public,anon;
grant execute on function public.good_deal_pro_checkout_status() to authenticated;
create function public.get_good_deal_pro_stripe_webhook_secret() returns text language sql stable security definer set search_path=pg_catalog,vault as $$select decrypted_secret from vault.decrypted_secrets where name='budgetkazpei_pro_stripe_webhook_secret' limit 1$$;
revoke all on function public.get_good_deal_pro_stripe_webhook_secret() from public,anon,authenticated;
grant execute on function public.get_good_deal_pro_stripe_webhook_secret() to service_role;
commit;