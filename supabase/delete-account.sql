-- "Delete my account" for signed-in people, plus an anonymous record of why they left.
-- Run once in the Supabase SQL Editor (project kzqltjheuwzeswtqptfi), after schema.sql, roles.sql,
-- signoff.sql and billing.sql. Safe to run again.
--
-- What changes:
--  * New table planner_account_deletions: the reason picked, the optional note, and two counts.
--    It holds no email or user id. Only you can read it (Table Editor); the app cannot.
--  * New function planner_delete_account(reason, note). It only ever deletes the caller's own account.
--    - It refuses while a paid plan is still renewing (cancel it in Plan & billing first).
--    - It deletes: the person's login, their private plans, every team workspace they OWN (with its
--      plans, members, invitations and sign-off links), their memberships in other teams, and their
--      billing row. All of these are linked "on delete cascade" to the account.
--    - Edits and sign-off links they made inside other people's teams stay, credited to that team's owner.
--  * No existing table permissions change.
begin;

create table if not exists public.planner_account_deletions (
 id bigint generated always as identity primary key,
 deleted_at timestamptz not null default now(),
 reason text not null check(length(reason) between 1 and 80),
 details text check(details is null or length(details)<=1000),
 owned_team_workspaces integer not null default 0,
 account_age_days integer
);
alter table public.planner_account_deletions enable row level security;
alter table public.planner_account_deletions force row level security;
revoke all on public.planner_account_deletions from anon, authenticated;

create or replace function public.planner_delete_account(p_reason text,p_details text) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
declare uid uuid:=auth.uid(); v_reason text:=left(trim(coalesce(p_reason,'')),80); v_details text:=nullif(left(trim(coalesce(p_details,'')),1000),'');
begin
 if uid is null then raise exception 'Sign in first'; end if;
 if v_reason='' then raise exception 'Please choose a reason'; end if;
 if exists(select 1 from public.planner_billing b where b.user_id=uid and b.status in ('active','trialing','past_due','unpaid','paused') and not b.cancel_at_period_end) then
  raise exception 'PLANNER_PAID_PLAN: Cancel your paid plan in Plan & billing first, then delete your account.';
 end if;
 insert into public.planner_account_deletions(reason,details,owned_team_workspaces,account_age_days)
 select v_reason,v_details,
  (select count(*) from public.planner_workspaces w where w.owner_id=uid and w.kind='team'),
  (select (now()::date-u.created_at::date) from auth.users u where u.id=uid);
 -- Keep other people's teams intact: hand this person's edits and sign-off links there to the team owner.
 update public.planner_documents d set updated_by=w.owner_id from public.planner_workspaces w
  where d.workspace_id=w.id and d.updated_by=uid and w.owner_id<>uid;
 update public.planner_signoff_links l set created_by=w.owner_id from public.planner_workspaces w
  where l.workspace_id=w.id and l.created_by=uid and w.owner_id<>uid;
 -- Remove this person's own workspaces first (their plans, members, invites and sign-off links go with them).
 delete from public.planner_workspaces where owner_id=uid;
 delete from auth.users where id=uid;
end; $$;

revoke all on function public.planner_delete_account(text,text) from public,anon;
grant execute on function public.planner_delete_account(text,text) to authenticated;

commit;
