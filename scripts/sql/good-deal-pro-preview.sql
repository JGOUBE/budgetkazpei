begin;
create table public.good_deal_pro_preview (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 name text not null default '' check (char_length(name)<=120),
 category text not null default 'local' check(category in ('food','home','transport','leisure','local')),
 commune text not null default '' check(char_length(commune)<=100),
 coverage text not null default 'commune' check(coverage in ('commune','island')),
 description text not null default '' check(char_length(description)<=2000),
 website_url text not null default '' check(char_length(website_url)<=500),
 social_url text not null default '' check(char_length(social_url)<=500),
 contact_email text not null default '' check(char_length(contact_email)<=254),
 phone text not null default '' check(char_length(phone)<=40),
 selected_plan text not null default 'monthly' check(selected_plan in ('monthly','yearly'))
);
alter table public.good_deal_pro_preview enable row level security;
revoke all on public.good_deal_pro_preview from public, anon, authenticated;
grant select on public.good_deal_pro_preview to authenticated;
grant update(name,category,commune,coverage,description,website_url,social_url,contact_email,phone,selected_plan) on public.good_deal_pro_preview to authenticated;
create policy pro_preview_read on public.good_deal_pro_preview for select to authenticated using (enabled and owner_id=(select auth.uid()));
create policy pro_preview_edit on public.good_deal_pro_preview for update to authenticated using (enabled and owner_id=(select auth.uid())) with check (enabled and owner_id=(select auth.uid()));
commit;