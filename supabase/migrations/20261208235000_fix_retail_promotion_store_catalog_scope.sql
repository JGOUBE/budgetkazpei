do $patch$
declare d text;
begin
 d:=pg_get_functiondef('public.retail_publish_promotion_candidates_active(uuid[])'::regprocedure);
 if position('else ''store''' in d)=0 or position('if v_catalog_scope_type = ''store'' then' in d)=0 then raise exception 'unexpected existing scope code'; end if;
 d:=replace(d,'else ''store''','else ''commune''');
 d:=replace(d,'if v_catalog_scope_type = ''store'' then','if v_catalog_scope_type = ''commune'' then');
 execute d;
end $patch$;