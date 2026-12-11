begin;
alter table public.good_deal_pro_preview drop constraint good_deal_pro_preview_review_state_check;
alter table public.good_deal_pro_preview add constraint good_deal_pro_preview_review_state_check check(review_state in ('draft','submitted','approved','changes_requested'));
alter table public.good_deal_pro_preview add column review_note text not null default '' check(char_length(review_note)<=1000), add column reviewed_at timestamptz;
grant update(review_note) on public.good_deal_pro_preview to authenticated;
create function public.guard_good_deal_pro_preview_review() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if new.review_state='draft' then
   new.review_note=''; new.reviewed_at=null;
 elsif new.review_state='submitted' then
   if old.review_state not in ('draft','submitted') then raise exception 'Reopen draft first' using errcode='42501';end if;
   new.review_note='';new.reviewed_at=null;
 elsif new.review_state in ('approved','changes_requested') then
   if old.review_state <> 'submitted' or not public.good_deals_is_admin() then raise exception 'Review not permitted' using errcode='42501';end if;
   if (to_jsonb(new)-array['review_state','review_note','reviewed_at']) is distinct from (to_jsonb(old)-array['review_state','review_note','reviewed_at']) then raise exception 'Review cannot change content' using errcode='42501';end if;
   if new.review_state='changes_requested' and length(trim(new.review_note))<3 then raise exception 'Reason required' using errcode='23514';end if;
   new.reviewed_at=now();
 end if;
 return new;
end $$;
revoke all on function public.guard_good_deal_pro_preview_review() from public,anon,authenticated;
create trigger guard_pro_preview_review before update on public.good_deal_pro_preview for each row execute function public.guard_good_deal_pro_preview_review();
create policy pro_beta_draft_media_insert on storage.objects as restrictive for insert to authenticated  with check ((bucket_id<>'good-deal-pro-preview-media' or exists(select 1 from public.good_deal_pro_preview p where p.owner_id=(select auth.uid()) and p.enabled and p.review_state='draft')));
create policy pro_beta_draft_media_update on storage.objects as restrictive for update to authenticated using ((bucket_id<>'good-deal-pro-preview-media' or exists(select 1 from public.good_deal_pro_preview p where p.owner_id=(select auth.uid()) and p.enabled and p.review_state='draft'))) with check ((bucket_id<>'good-deal-pro-preview-media' or exists(select 1 from public.good_deal_pro_preview p where p.owner_id=(select auth.uid()) and p.enabled and p.review_state='draft')));
create policy pro_beta_draft_media_delete on storage.objects as restrictive for delete to authenticated using ((bucket_id<>'good-deal-pro-preview-media' or exists(select 1 from public.good_deal_pro_preview p where p.owner_id=(select auth.uid()) and p.enabled and p.review_state='draft'))) ;
commit;