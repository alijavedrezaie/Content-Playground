-- Live collaboration (instant updates + "who's here").
-- Run once in the Supabase SQL Editor. Safe to run again.
--
-- What it does: the app opens one private live channel per workspace, named "planner:<workspace id>".
-- These policies let a signed-in user join that channel only if they can already open the workspace
-- (its owner, or a member of a team workspace), using the same check as the plans themselves.
-- Nobody else can listen in or send messages on it. No plan data is sent over the channel: it only
-- carries "a new version was saved" pings and who is online, and the app then loads the plan through
-- the existing protected table.
begin;

create or replace function public.planner_realtime_topic_ok(p_topic text) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
 select case
   when p_topic ~ '^planner:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   then public.planner_can_access(substring(p_topic from 9)::uuid)
   else false end;
$$;
revoke all on function public.planner_realtime_topic_ok(text) from public, anon;
grant execute on function public.planner_realtime_topic_ok(text) to authenticated;

drop policy if exists planner_live_read on realtime.messages;
create policy planner_live_read on realtime.messages for select to authenticated
 using (realtime.messages.extension in ('broadcast','presence') and public.planner_realtime_topic_ok(realtime.topic()));

drop policy if exists planner_live_send on realtime.messages;
create policy planner_live_send on realtime.messages for insert to authenticated
 with check (realtime.messages.extension in ('broadcast','presence') and public.planner_realtime_topic_ok(realtime.topic()));

commit;
