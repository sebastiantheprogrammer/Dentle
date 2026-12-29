alter table public.dentle_events
 drop constraint dentle_events_event_type_check,
 add constraint dentle_events_event_type_check check (event_type in
 ('page_view','board_select','guess_submit','board_solved','board_failed','subscribe_prompt_view','subscribe_prompt_dismiss','subscribe_submit','challenge_copy','discovery_answer','experience_answer'));

create function public.dentle_growth_30d() returns jsonb
language sql stable security invoker set search_path = '' as $$
with plays as (
 select player_id, created_at, (created_at at time zone 'America/New_York')::date as day
 from public.dentle_player_results
), players as (
 select player_id, min(day) as first_day, min(created_at) as started,
 count(*) filter(where created_at >= now()-interval '30 days') as games,
 count(distinct day) filter(where created_at >= now()-interval '30 days') as days
 from plays group by player_id
), cohorts as (
 select p.player_id, p.first_day, bool_or(a.day=p.first_day+1) as d1, bool_or(a.day=p.first_day+7) as d7
 from players p join plays a using (player_id)
 where p.started >= now()-interval '30 days' group by p.player_id,p.first_day
), recent as (
 select visitor_id, event_type, created_at, metadata->>'source' as source, metadata->>'answer' as answer
 from public.dentle_events where created_at>=now()-interval '30 days' and visitor_id is not null
), entries as (
 select distinct on (visitor_id) visitor_id, coalesce(source,'Untracked') as channel, created_at
 from recent where event_type='page_view' order by visitor_id,created_at
), finishes as (
 select visitor_id,max(created_at) as last_play from recent where event_type in ('board_solved','board_failed') group by visitor_id
), channels as (
 select channel, count(*) as visitors, count(*) filter(where last_play>=created_at) as finishers
 from entries left join finishes using(visitor_id) group by channel
), answers as (
 select distinct on (visitor_id,event_type) visitor_id,event_type,answer
 from recent where event_type in ('discovery_answer','experience_answer') and answer is not null
 order by visitor_id,event_type,created_at desc
), today as (select (now() at time zone 'America/New_York')::date as d)
select jsonb_build_object(
 'players',count(*) filter(where games>0),'multi',count(*) filter(where games>=2),
 'returning',count(*) filter(where days>=2),'games',coalesce(sum(games),0),
 'newPlayers',(select count(*) from cohorts),
 'day1',(select jsonb_build_array(count(*) filter(where d1),count(*)) from cohorts,today where first_day+1<d),
 'day7',(select jsonb_build_array(count(*) filter(where d7),count(*)) from cohorts,today where first_day+7<d),
 'channels',(select coalesce(jsonb_agg(to_jsonb(c) order by visitors desc),'[]'::jsonb) from channels c),
 'copies',(select count(distinct visitor_id) from recent where event_type='challenge_copy'),
 'feedback',(select coalesce(jsonb_agg(to_jsonb(f) order by topic,votes desc),'[]'::jsonb) from
 (select event_type as topic,answer,count(*) as votes from answers group by event_type,answer) f)
) from players;
$$;
revoke execute on function public.dentle_growth_30d() from public, anon, authenticated;
grant execute on function public.dentle_growth_30d() to service_role;
