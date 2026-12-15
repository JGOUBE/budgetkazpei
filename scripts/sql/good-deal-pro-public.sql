begin;
create function public.list_good_deal_pro_public(p_category text default 'all') returns table(owner_id uuid,name text,category text,commune text,coverage text,description text,website_url text,social_url text,contact_email text,phone text) language sql stable security invoker set search_path=pg_catalog,public as $$
 select p.owner_id,p.name,p.category,p.commune,p.coverage,p.description,p.website_url,p.social_url,p.contact_email,p.phone
 from public.good_deal_pro_preview p
 where exists(select 1 from public.good_deal_pro_billing_config where id and public_enabled)
 and p.enabled and not p.moderation_hidden and p.payment_state='active' and p.paid_until>now()
 and length(trim(p.name))>=2 and length(trim(p.commune))>=2 and length(trim(p.description))>=20
 and (length(trim(p.contact_email))>0 or length(trim(p.phone))>0)
 and (p_category='all' or p.category=p_category)
 order by p.name,p.owner_id limit 500
$$;
revoke all on function public.list_good_deal_pro_public(text) from public,anon,authenticated;
grant execute on function public.list_good_deal_pro_public(text) to service_role;
commit;