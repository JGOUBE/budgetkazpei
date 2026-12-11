begin;
drop trigger if exists guard_pro_preview_review on public.good_deal_pro_preview;
drop policy if exists pro_beta_draft_media_insert on storage.objects;
drop policy if exists pro_beta_draft_media_update on storage.objects;
drop policy if exists pro_beta_draft_media_delete on storage.objects;
alter table public.good_deal_pro_preview
 add column moderation_hidden boolean not null default false,
 add column moderation_reason text not null default '' check(char_length(moderation_reason)<=1000),
 add column moderated_at timestamptz,
 add column payment_state text not null default 'inactive' check(payment_state in ('inactive','active','revoked')),
 add column payment_provider text check(payment_provider in ('stripe','google_play')),
 add column paid_until timestamptz,
 add constraint pro_moderation_reason_required check(not moderation_hidden or length(trim(moderation_reason))>=3),
 add constraint pro_payment_active_complete check(payment_state<>'active' or (payment_provider is not null and paid_until is not null));
update public.good_deal_pro_preview set review_state='draft' where review_state<>'draft';
create function public.moderate_good_deal_pro_preview(p_hidden boolean,p_reason text) returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.good_deals_is_admin() then raise exception 'Forbidden' using errcode='42501';end if;
 if p_hidden is null or (p_hidden and (p_reason is null or length(trim(p_reason))<3 or length(p_reason)>1000)) then raise exception 'Reason required' using errcode='23514';end if;
 update public.good_deal_pro_preview set moderation_hidden=p_hidden,moderation_reason=case when p_hidden then trim(p_reason) else '' end,moderated_at=now() where owner_id=auth.uid() and enabled;
 return found;
end $$;
revoke all on function public.moderate_good_deal_pro_preview(boolean,text) from public,anon;
grant execute on function public.moderate_good_deal_pro_preview(boolean,text) to authenticated;
create function public.good_deal_pro_preview_is_eligible() returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
select exists(select 1 from public.good_deal_pro_preview where owner_id=auth.uid() and enabled and not moderation_hidden and payment_state='active' and paid_until>now() and payment_provider is not null and length(trim(name))>=2 and length(trim(commune))>=2 and length(trim(description))>=20 and (length(trim(contact_email))>0 or length(trim(phone))>0))
$$;
revoke all on function public.good_deal_pro_preview_is_eligible() from public,anon;
grant execute on function public.good_deal_pro_preview_is_eligible() to authenticated;
commit;