-- Team roles: Editor (can change plans) and Viewer (can only look).
-- Run once in the Supabase SQL Editor, after schema.sql, signoff.sql and realtime.sql. Safe to run again.
--
-- What changes:
--  * Every existing team member becomes an Editor, so nobody loses access they have today.
--  * Saving plans and creating/updating/turning off client sign-off links now require Editor (or owner).
--    Viewers can still open and read the workspace, exactly like today's read access.
--  * Only the team owner can invite people, pick their role, or change a role later.
--  * Members of a team can see each other's sign-in emails and roles in Manage team.
begin;

alter table public.planner_members add column if not exists role text not null default 'editor';
alter table public.planner_invitations add column if not exists role text not null default 'editor';
do $$ begin
 if not exists(select 1 from pg_constraint where conname='planner_members_role_check') then
  alter table public.planner_members add constraint planner_members_role_check check(role in ('editor','viewer')); end if;
 if not exists(select 1 from pg_constraint where conname='planner_invitations_role_check') then
  alter table public.planner_invitations add constraint planner_invitations_role_check check(role in ('editor','viewer')); end if;
end $$;

-- Owner of the workspace, or an Editor of a team workspace.
create or replace function public.planner_can_edit(p_workspace uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
 select auth.uid() is not null and exists (
 select 1 from public.planner_workspaces w where w.id=p_workspace and
 (w.owner_id=auth.uid() or (w.kind='team' and exists (
 select 1 from public.planner_members m where m.workspace_id=w.id and m.user_id=auth.uid() and m.role='editor'))));
$$;

-- 'owner', 'editor', 'viewer', or null when the user has no access.
create or replace function public.planner_my_role(p_workspace uuid) returns text
language sql stable security definer set search_path=pg_catalog,public as $$
 select case
  when exists(select 1 from public.planner_workspaces where id=p_workspace and owner_id=auth.uid()) then 'owner'
  else (select m.role from public.planner_members m join public.planner_workspaces w on w.id=m.workspace_id and w.kind='team'
        where m.workspace_id=p_workspace and m.user_id=auth.uid()) end;
$$;

-- Owner plus members, with emails and roles. Only for people who can open the workspace.
create or replace function public.planner_team_members(p_workspace uuid) returns table(user_id uuid,email text,role text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select w.owner_id,u.email::text,'owner' from public.planner_workspaces w join auth.users u on u.id=w.owner_id
  where w.id=p_workspace and public.planner_can_access(p_workspace)
 union all
 select m.user_id,u.email::text,m.role from public.planner_members m join auth.users u on u.id=m.user_id
  where m.workspace_id=p_workspace and public.planner_can_access(p_workspace);
$$;

drop function if exists public.planner_invite(uuid,text);
create or replace function public.planner_invite(p_workspace uuid,p_email text,p_role text) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.planner_workspaces where id=p_workspace and owner_id=auth.uid() and kind='team') then raise exception 'Only the team owner can invite members'; end if;
 if p_role not in ('editor','viewer') then raise exception 'Choose Editor or Viewer'; end if;
 if length(trim(p_email))>254 or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid email address'; end if;
 insert into public.planner_invitations(workspace_id,email,role) values(p_workspace,lower(trim(p_email)),p_role)
 on conflict(workspace_id,email) do update set role=excluded.role;
end; $$;

create or replace function public.planner_accept_invite(p_invitation uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,public as $$
declare target uuid; v_role text;
begin
 select i.workspace_id,i.role into target,v_role from public.planner_invitations i join auth.users u
 on u.id=auth.uid() and lower(u.email)=i.email and u.email_confirmed_at is not null
 where i.id=p_invitation for update of i;
 if target is null then raise exception 'Invitation not found or email not confirmed'; end if;
 insert into public.planner_members(workspace_id,user_id,role) values(target,auth.uid(),v_role)
 on conflict(workspace_id,user_id) do update set role=excluded.role;
 delete from public.planner_invitations where id=p_invitation;
 return target;
end; $$;

create or replace function public.planner_set_member_role(p_workspace uuid,p_user uuid,p_role text) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.planner_workspaces where id=p_workspace and owner_id=auth.uid() and kind='team') then raise exception 'Only the team owner can change roles'; end if;
 if p_role not in ('editor','viewer') then raise exception 'Choose Editor or Viewer'; end if;
 update public.planner_members set role=p_role where workspace_id=p_workspace and user_id=p_user;
 if not found then raise exception 'Member not found'; end if;
end; $$;

-- Saving plans: Editors and owners only (was: anyone with access).
create or replace function public.planner_save(p_workspace uuid,p_payload jsonb,p_expected_revision bigint) returns bigint
language plpgsql security definer set search_path=pg_catalog,public as $$
declare result bigint;
begin
 if not public.planner_can_edit(p_workspace) then raise exception 'You have view-only access to this workspace'; end if;
 if jsonb_typeof(p_payload) <> 'object' or p_payload->>'version' is distinct from '1'
 or jsonb_typeof(p_payload->'clients') is distinct from 'array' or jsonb_array_length(p_payload->'clients')=0
 or jsonb_typeof(p_payload->'items') is distinct from 'array'
 or jsonb_typeof(p_payload->'ideas') is distinct from 'array'
 or jsonb_typeof(p_payload->'shoots') is distinct from 'object' then raise exception 'Invalid planner data'; end if;
 if octet_length(p_payload::text)>20000000 then raise exception 'Workspace is larger than 20 MB. Reduce uploaded images before syncing.'; end if;
 if p_expected_revision=0 then
 insert into public.planner_documents(workspace_id,payload,updated_by) values(p_workspace,p_payload,auth.uid())
 on conflict do nothing returning revision into result;
 else
 update public.planner_documents set payload=p_payload,revision=revision+1,updated_at=now(),updated_by=auth.uid()
 where workspace_id=p_workspace and revision=p_expected_revision returning revision into result;
 end if;
 if result is null then raise exception 'PLANNER_CONFLICT: Another device changed this workspace. Reload before editing.' using errcode='40001'; end if;
 return result;
end; $$;

-- Client sign-off links: Editors and owners only.
create or replace function public.planner_signoff_create(p_workspace uuid,p_brand text,p_month text,p_snapshot jsonb) returns table(link_id uuid,token text)
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if not public.planner_can_edit(p_workspace) then raise exception 'You have view-only access to this workspace'; end if;
 perform public.planner_signoff_check_snapshot(p_snapshot);
 if (select count(*) from public.planner_signoff_links where workspace_id=p_workspace and created_at>now()-interval '1 day')>=50 then raise exception 'Too many links today. Try again tomorrow.'; end if;
 insert into public.planner_signoff_links(workspace_id,token_hash,brand_id,month,snapshot,created_by)
 values(p_workspace,sha256(convert_to(v_token,'UTF8')),p_brand,p_month,p_snapshot,auth.uid()) returning id into link_id;
 token:=v_token;return next;
end; $$;
create or replace function public.planner_signoff_update(p_link uuid,p_snapshot jsonb) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public.planner_signoff_check_snapshot(p_snapshot);
 update public.planner_signoff_links set snapshot=p_snapshot,updated_at=now(),expires_at=now()+interval '30 days'
 where id=p_link and revoked_at is null and public.planner_can_edit(workspace_id);
 if not found then raise exception 'Link not found or turned off'; end if;
end; $$;
create or replace function public.planner_signoff_revoke(p_link uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 update public.planner_signoff_links set revoked_at=now() where id=p_link and revoked_at is null and public.planner_can_edit(workspace_id);
end; $$;

revoke all on function public.planner_can_edit(uuid),public.planner_my_role(uuid),public.planner_team_members(uuid),public.planner_invite(uuid,text,text),public.planner_set_member_role(uuid,uuid,text),public.planner_accept_invite(uuid),public.planner_save(uuid,jsonb,bigint),public.planner_signoff_create(uuid,text,text,jsonb),public.planner_signoff_update(uuid,jsonb),public.planner_signoff_revoke(uuid) from public,anon;
grant execute on function public.planner_can_edit(uuid),public.planner_my_role(uuid),public.planner_team_members(uuid),public.planner_invite(uuid,text,text),public.planner_set_member_role(uuid,uuid,text),public.planner_accept_invite(uuid),public.planner_save(uuid,jsonb,bigint),public.planner_signoff_create(uuid,text,text,jsonb),public.planner_signoff_update(uuid,jsonb),public.planner_signoff_revoke(uuid) to authenticated;
commit;
