-- Canonicalize confirmed CLA / Intermarche receipt labels centrally.
-- Preserve original OCR, historical Leader Price, dates, amounts and product rows.
create or replace function public.bkp_normalize_intermarche_receipt_label()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  raw_label text;
  alternate_label text;
  label_key text;
  is_cla boolean;
  location_suffix text;
begin
  if tg_table_name = 'receipts' then
    raw_label := new.store_name;
    alternate_label := new.merchant_name;
  elsif tg_table_name = 'shopping_items' then
    raw_label := new.store;
  elsif tg_table_name = 'transactions' then
    if new.source is distinct from 'receipt_scan' or new.label !~* '^courses[[:space:]]*-[[:space:]]*' then
      return new;
    end if;
    raw_label := regexp_replace(new.label, '^courses[[:space:]]*-[[:space:]]*', '', 'i');
  else
    return new;
  end if;
  label_key := btrim(regexp_replace(translate(lower(coalesce(raw_label,'')),
      'éèêëàâäîïôöùûüç', 'eeeeaaaiioouuuc'), '[^a-z0-9]+',' ','g'));
  -- A known merchant is preferred over a blank/unrecognized detected label.
  -- Never override a different explicit banner (notably historic Leader Price).
  if tg_table_name = 'receipts' and label_key in ('','enseigne non reconnue','inconnu','unknown') then
    raw_label := alternate_label;
    label_key := btrim(regexp_replace(translate(lower(coalesce(raw_label,'')),
      'éèêëàâäîïôöùûüç', 'eeeeaaaiioouuuc'), '[^a-z0-9]+',' ','g'));
  end if;
  is_cla := label_key in ('cla','cla saint leu','cla st leu');
  if not is_cla and label_key !~ '^inter ?marche( |$)' then
    return new;
  end if;
  if tg_table_name = 'receipts' then
    if is_cla then
      if label_key <> 'cla' or coalesce(new.store_location,'') ~* 'saint[ -]*leu|st[ -]*leu' then
        new.store_location := 'Saint-Leu';
      end if;
    elsif coalesce(btrim(new.store_location),'') = '' then
      -- Keep the locality when it was printed after the chain name.
      location_suffix := btrim(regexp_replace(raw_label,
        '^[[:space:]]*inter[[:space:]-]*march[eé]([[:space:]]+(super|express|contact|hyper))?[[:space:]:-]*',
        '', 'i'));
      if location_suffix <> '' and location_suffix is distinct from raw_label then
        new.store_location := location_suffix;
      end if;
    end if;
    new.store_name := 'Intermarché';
    new.merchant_name := 'Intermarché';
    new.normalized_store_name := 'intermarche';
  elsif tg_table_name = 'shopping_items' then
    new.store := 'Intermarché';
  else
    new.label := 'Courses - Intermarché';
  end if;
  return new;
end
$fn$;
revoke all on function public.bkp_normalize_intermarche_receipt_label() from public, anon, authenticated;
create trigger bkp_canonical_intermarche_receipt
before insert or update of store_name, merchant_name, normalized_store_name, store_location
on public.receipts for each row execute function public.bkp_normalize_intermarche_receipt_label();
create trigger bkp_canonical_intermarche_shopping
before insert or update of store
on public.shopping_items for each row execute function public.bkp_normalize_intermarche_receipt_label();
create trigger bkp_canonical_intermarche_transaction
before insert or update of label, source
on public.transactions for each row execute function public.bkp_normalize_intermarche_receipt_label();

-- Backfill only the actual confirmed CLA Saint-Leu tickets and their linked rows;
-- never change Leader Price receipts or unrelated manual transaction labels.
update public.transactions t
set label = 'Courses - Intermarché'
from public.receipts r
where t.id = r.transaction_id and t.user_id=r.user_id and t.source='receipt_scan'
  and public.market_normalize_text(r.store_name) in ('cla saint leu','cla st leu')
  and public.market_normalize_text(t.label) in ('courses cla saint leu','courses cla st leu');
update public.shopping_items i
set store = 'Intermarché'
from public.receipts r
where (i.receipt_id=r.id or i.transaction_id=r.transaction_id) and i.user_id=r.user_id
  and public.market_normalize_text(r.store_name) in ('cla saint leu','cla st leu')
  and public.market_normalize_text(i.store) in ('cla saint leu','cla st leu');
update public.receipts
set store_name = 'Intermarché', merchant_name = 'Intermarché',
    normalized_store_name = 'intermarche', store_location = 'Saint-Leu'
where public.market_normalize_text(store_name) in ('cla saint leu','cla st leu');

-- Regression against temporary rows; no application data is inserted.
create temporary table receipts(store_name text, merchant_name text, normalized_store_name text, store_location text) on commit drop;
create temporary table shopping_items(store text) on commit drop;
create temporary table transactions(label text, source text) on commit drop;
create trigger bkp_test_receipt before insert or update on pg_temp.receipts
for each row execute function public.bkp_normalize_intermarche_receipt_label();
create trigger bkp_test_shopping before insert or update on pg_temp.shopping_items
for each row execute function public.bkp_normalize_intermarche_receipt_label();
create trigger bkp_test_transaction before insert or update on pg_temp.transactions
for each row execute function public.bkp_normalize_intermarche_receipt_label();
insert into pg_temp.receipts values
 ('CLA SAINT LEU','CLA SAINT LEU',null,'CLA SAINT LEU'),
 ('CLA',null,null,null),
 ('INTERMARCHE',null,null,null),
 ('Intermarché Super Saint-Leu',null,null,null),
 ('Leader Price Saint-Leu','CLA SAINT LEU',null,null),
 ('E.Leclerc',null,null,null),
 ('CLARINS',null,null,null);
insert into pg_temp.shopping_items values ('CLA SAINT LEU'),('INTERMARCHE'),('Leader Price');
insert into pg_temp.transactions values ('Courses - CLA SAINT LEU','receipt_scan'),('Courses - INTERMARCHE','receipt_scan'),('Courses - CLA SAINT LEU','manual');
do $test$
begin
  if (select count(*) from pg_temp.receipts where store_name='Intermarché' and merchant_name='Intermarché' and normalized_store_name='intermarche') <> 4
    or not exists(select 1 from pg_temp.receipts where store_name='Intermarché' and store_location='Saint-Leu')
    or not exists(select 1 from pg_temp.receipts where store_name='Leader Price Saint-Leu')
    or not exists(select 1 from pg_temp.receipts where store_name='E.Leclerc')
    or not exists(select 1 from pg_temp.receipts where store_name='CLARINS')
    or (select count(*) from pg_temp.shopping_items where store='Intermarché')<>2
    or (select count(*) from pg_temp.transactions where label='Courses - Intermarché' and source='receipt_scan')<>2
    or not exists(select 1 from pg_temp.transactions where label='Courses - CLA SAINT LEU' and source='manual') then
    raise exception 'Intermarche normalization regression';
  end if;
end
$test$;
