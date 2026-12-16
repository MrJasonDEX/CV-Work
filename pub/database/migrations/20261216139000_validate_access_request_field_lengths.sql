create or replace function private.submit_access_request(p_name text,p_venue_name text,p_email text,p_phone text,p_plan_code text,p_message text,p_website text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_headers jsonb; v_ip text; v_hash text; v_email text; v_id uuid;
begin
 if nullif(trim(coalesce(p_website,'')),'') is not null then return jsonb_build_object('ok',true); end if;
 if nullif(trim(coalesce(p_name,'')),'') is null or nullif(trim(coalesce(p_venue_name,'')),'') is null then raise exception 'Enter your name and venue name'; end if;
 if length(trim(p_name))>120 or length(trim(p_venue_name))>160 then raise exception 'Name or venue name is too long'; end if;
 v_email:=lower(trim(coalesce(p_email,'')));
 if length(v_email)>254 or v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then raise exception 'Enter a valid email address'; end if;
 if length(coalesce(p_phone,''))>40 then raise exception 'Phone number must be 40 characters or fewer'; end if;
 if length(coalesce(p_message,''))>3000 then raise exception 'Message must be 3,000 characters or fewer'; end if;
 if not exists(select 1 from public.subscription_plans p where p.code=p_plan_code and p.active=true) then raise exception 'Choose an available plan'; end if;
 v_headers:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 v_ip:=split_part(coalesce(v_headers->>'cf-connecting-ip',v_headers->>'x-real-ip',v_headers->>'x-forwarded-for','unknown'),',',1);
 v_hash:=encode(extensions.digest(convert_to(coalesce(nullif(trim(v_ip),''),'unknown'),'UTF8'),'sha256'),'hex');
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_hash,0));
 if (select count(*) from public.access_requests r where r.ip_hash=v_hash and r.created_at>now()-interval '24 hours')>=3
    or (select count(*) from public.access_requests r where lower(r.email)=v_email and r.created_at>now()-interval '24 hours')>=3 then
   raise exception 'Too many requests have been sent. Please try again tomorrow or contact us directly.';
 end if;
 insert into public.access_requests(name,venue_name,email,phone,plan_code,message,ip_hash)
 values(trim(p_name),trim(p_venue_name),v_email,nullif(trim(coalesce(p_phone,'')),''),p_plan_code,nullif(trim(coalesce(p_message,'')),''),v_hash)
 returning id into v_id;
 return jsonb_build_object('ok',true,'request_id',v_id);
end;
$$;