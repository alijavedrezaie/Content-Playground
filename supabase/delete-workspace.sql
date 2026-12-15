-- Let the owner of a team workspace delete it. Nobody else can.
-- Run once in the Supabase SQL Editor, after schema.sql and roles.sql. Safe to run again.
--
-- What changes:
--  * Adds one function, planner_delete_workspace(workspace, typed name).
--  * It only works when the signed-in person is the workspace's owner, the workspace is a team
--    workspace (private plans can never be deleted this way), and the typed name matches exactly.
--  * Deleting removes the workspace with its plans, members, invitations and client sign-off links
--    (they are all linked with "on delete cascade"). This cannot be undone.
--  * No table permissions change: there is still no direct DELETE access to planner_workspaces.
begin;

create or replace function public.planner_delete_workspace(p_workspace uuid,p_confirm_name text) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_name text;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 select name into v_name from public.planner_workspaces
  where id=p_workspace and owner_id=auth.uid() and kind='team' for update;
 if v_name is null then raise exception 'Only the owner of a team workspace can delete it'; end if;
 if p_confirm_name is distinct from v_name then raise exception 'The name you typed does not match this workspace'; end if;
 delete from public.planner_workspaces where id=p_workspace and owner_id=auth.uid() and kind='team';
end; $$;

revoke all on function public.planner_delete_workspace(uuid,text) from public,anon;
grant execute on function public.planner_delete_workspace(uuid,text) to authenticated;

commit;
