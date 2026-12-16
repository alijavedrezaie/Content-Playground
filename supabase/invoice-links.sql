-- Invoice share links. Run once in the Supabase SQL Editor (Sympleshot project) AFTER schema.sql and roles.sql.
-- Adds one table and four functions. Existing tables, policies and sign-in are not changed.
--
-- What becomes reachable without an account: only planner_invoice_view, and only with a valid,
-- unexpired, not-revoked link code. It returns the frozen copy of ONE invoice that a member chose
-- to share. Workspace plans, other invoices, members and emails stay private.
begin;

create table if not exists public.planner_invoice_links (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.planner_workspaces(id) on delete cascade,
 invoice_id text not null check(length(invoice_id) between 1 and 200),
 token_hash bytea not null unique,
 snapshot jsonb not null,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '180 days',
 revoked_at timestamptz,
 last_viewed_at timestamptz
);
create index if not exists planner_invoice_links_workspace on public.planner_invoice_links(workspace_id,invoice_id);
alter table public.planner_invoice_links enable row level security;
drop policy if exists invoice_link_read on public.planner_invoice_links;
create policy invoice_link_read on public.planner_invoice_links for select to authenticated using(public.planner_can_access(workspace_id));

create or replace function public.planner_invoice_check_snapshot(p_snapshot jsonb) returns void
language plpgsql immutable set search_path=pg_catalog,public as $$
begin
 if jsonb_typeof(p_snapshot) is distinct from 'object' or jsonb_typeof(p_snapshot->'items') is distinct from 'array'
 or jsonb_array_length(p_snapshot->'items')>200 then raise exception 'Invalid invoice'; end if;
 if octet_length(p_snapshot::text)>600000 then raise exception 'This invoice is too large to share. Try a smaller logo.'; end if;
end; $$;

-- Owner or Editor creates a link. Returns the link id and the only copy of the code; the database keeps a hash.
create or replace function public.planner_invoice_share(p_workspace uuid,p_invoice text,p_snapshot jsonb) returns table(link_id uuid,token text)
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if not public.planner_can_edit(p_workspace) then raise exception 'You have view-only access to this workspace'; end if;
 perform public.planner_invoice_check_snapshot(p_snapshot);
 if (select count(*) from public.planner_invoice_links where workspace_id=p_workspace and created_at>now()-interval '1 day')>=100 then raise exception 'Too many links today. Try again tomorrow.'; end if;
 insert into public.planner_invoice_links(workspace_id,invoice_id,token_hash,snapshot,created_by)
 values(p_workspace,p_invoice,sha256(convert_to(v_token,'UTF8')),p_snapshot,auth.uid()) returning id into link_id;
 token:=v_token;return next;
end; $$;

-- Owner or Editor refreshes the shared copy after editing the invoice (same code).
create or replace function public.planner_invoice_update(p_link uuid,p_snapshot jsonb) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public.planner_invoice_check_snapshot(p_snapshot);
 update public.planner_invoice_links set snapshot=p_snapshot,updated_at=now(),expires_at=greatest(expires_at,now()+interval '180 days')
 where id=p_link and revoked_at is null and public.planner_can_edit(workspace_id);
 if not found then raise exception 'Link not found or turned off'; end if;
end; $$;

create or replace function public.planner_invoice_revoke(p_link uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 update public.planner_invoice_links set revoked_at=now() where id=p_link and revoked_at is null and public.planner_can_edit(workspace_id);
end; $$;

-- Anyone with the code: read that one shared invoice.
create or replace function public.planner_invoice_view(p_token text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare l public.planner_invoice_links;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into l from public.planner_invoice_links where token_hash=sha256(convert_to(p_token,'UTF8')) and revoked_at is null and expires_at>now();
 if l.id is null then return null; end if;
 update public.planner_invoice_links set last_viewed_at=now() where id=l.id;
 return jsonb_build_object('invoice',l.snapshot,'updated_at',l.updated_at);
end; $$;

revoke all on public.planner_invoice_links from anon,authenticated;
grant select on public.planner_invoice_links to authenticated;
revoke all on function public.planner_invoice_check_snapshot(jsonb),public.planner_invoice_share(uuid,text,jsonb),public.planner_invoice_update(uuid,jsonb),public.planner_invoice_revoke(uuid),public.planner_invoice_view(text) from public,anon,authenticated;
grant execute on function public.planner_invoice_share(uuid,text,jsonb),public.planner_invoice_update(uuid,jsonb),public.planner_invoice_revoke(uuid) to authenticated;
grant execute on function public.planner_invoice_view(text) to anon,authenticated;
commit;
