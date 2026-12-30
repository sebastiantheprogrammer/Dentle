create function public.dentle_globe(window_minutes integer)
returns jsonb language sql stable security invoker set search_path='' as $$
with visits as (
 select visitor_id,created_at,metadata#>>'{analytics,location,country}' country,metadata#>>'{analytics,location,city}' city, metadata#>>'{analytics,location,region}' region,metadata#>>'{analytics,location,lat}' lat, metadata#>>'{analytics,location,lng}' lng
 from public.dentle_events where nullif(visitor_id,'') is not null
 and (window_minutes=0 or created_at>=now()-make_interval(mins=>window_minutes))
), last_place as (
 select distinct on (visitor_id) visitor_id,country,city,region,lat,lng,max(created_at) over(partition by visitor_id) seen
 from visits order by visitor_id, (country ~ '^[A-Z]{2}$') desc nulls last,created_at desc
), groups as (
 select country,city,region,lat,lng,count(*) n,count(*) filter(where seen>=now()-interval '5 minutes') active,max(seen) latest from last_place group by 1,2,3,4,5
) select coalesce(jsonb_agg(to_jsonb(groups) order by latest desc),'[]'::jsonb) from groups;
$$;
revoke execute on function public.dentle_globe(integer) from public,anon,authenticated;
grant execute on function public.dentle_globe(integer) to service_role;