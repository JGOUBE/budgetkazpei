-- Recognize Intermarché in the existing guarded receipt-to-catalog flow.
-- Add the confirmed Saint-Leu location separately from the historical Leader Price location.
insert into public.shopping_store_locations
(retailer_slug,retailer_name,store_name,commune,locality,address,postal_code,is_active)
select 'intermarche','Intermarché','Intermarché Saint-Leu','Saint-Leu','Centre-ville','150 rue Général Lambert','97436',true
where not exists(
  select 1 from public.shopping_store_locations
  where retailer_slug='intermarche' and public.market_normalize_text(store_name)='intermarche saint leu'
);

do $migration$
declare
  definition text;
  branch_anchor constant text := 'when public.market_normalize_text(r.store_name) like ''%leader price%'' then ''leader-price''';
  chain_anchor constant text := 'when ''leader-price'' then ''leader price''';
begin
  select pg_get_functiondef('public.shopping_learn_receipt_to_shared_catalog(uuid)'::regprocedure) into definition;
  if strpos(definition,branch_anchor)=0 or strpos(definition,chain_anchor)=0 then
    raise exception 'Unexpected catalog function version';
  end if;
  if strpos(definition,'when ''intermarche'' then ''intermarche''')=0 then
    definition := replace(definition,branch_anchor,branch_anchor||
      E'\n    when public.market_normalize_text(r.store_name) = ''intermarche'' then ''intermarche''');
    definition := replace(definition,chain_anchor,chain_anchor||
      E'\n    when ''intermarche'' then ''intermarche''');
    execute definition;
  end if;
  if (select count(*) from public.shopping_store_locations loc
      where loc.is_active and loc.retailer_slug='intermarche'
      and (public.market_normalize_text(loc.locality)='saint leu'
      or public.market_normalize_text(loc.store_name) like '%saint leu%'))<>1 then
    raise exception 'Intermarche Saint-Leu location must resolve uniquely';
  end if;
end
$migration$;
