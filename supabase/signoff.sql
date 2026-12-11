-- Client sign-off links. Run once in the Supabase SQL Editor AFTER schema.sql.
-- Adds two tables and six functions. Existing tables, policies and sign-in are not changed.
--
-- What becomes reachable without an account: only planner_signoff_view and planner_signoff_answer,
-- and only with a valid, unexpired, not-revoked link code. They read the frozen copy of one
-- brand-month that a member chose to share, and save one answer per card on that link.
-- Workspace plans, members, invitations and emails stay private to signed-in members.
begin;

create table public.planner_signoff_links (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.planner_workspaces(id) on delete cascade,
 token_hash bytea not null unique,
 brand_id text not null check(length(brand_id) between 1 and 200),
 month text not null check(month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 snapshot jsonb not null,
 created_by uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 days',
 revoked_at timestamptz,
 last_viewed_at timestamptz
);
create index planner_signoff_links_workspace on public.planner_signoff_links(workspace_id,brand_id,month);
create table public.planner_signoff_answers (
 link_id uuid not null references public.planner_signoff_links(id) on delete cascade,
 card_id text not null check(length(card_id) between 1 and 200),
 decision text not null check(decision in ('approve','change','skip')),
 comment text not null default '' check(length(comment)<=1000),
 client_name text not null default '' check(length(client_name)<=80),
 updated_at timestamptz not null default now(),
 primary key(link_id,card_id)
);
alter table public.planner_signoff_links enable row level security;
alter table public.planner_signoff_answers enable row level security;
-- Members read links and answers for their own workspaces only. Nobody writes these tables directly.
create policy signoff_link_read on public.planner_signoff_links for select to authenticated using(public.planner_can_access(workspace_id));
create policy signoff_answer_read on public.planner_signoff_answers for select to authenticated using(
 exists(select 1 from public.planner_signoff_links l where l.id=link_id and public.planner_can_access(l.workspace_id)));

create function public.planner_signoff_check_snapshot(p_snapshot jsonb) returns void
language plpgsql immutable set search_path=pg_catalog,public as $$
begin
 if jsonb_typeof(p_snapshot) is distinct from 'object' or jsonb_typeof(p_snapshot->'cards') is distinct from 'array'
 or jsonb_array_length(p_snapshot->'cards')>200 then raise exception 'Invalid sign-off plan'; end if;
 if octet_length(p_snapshot::text)>2000000 then raise exception 'This month is too large to share. Remove uploaded images from the cards and try again.'; end if;
end; $$;

-- Member creates a link. Returns the link id and the only copy of the code; the database keeps a hash.
create function public.planner_signoff_create(p_workspace uuid,p_brand text,p_month text,p_snapshot jsonb) returns table(link_id uuid,token text)
language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if not public.planner_can_access(p_workspace) then raise exception 'Workspace access denied'; end if;
 perform public.planner_signoff_check_snapshot(p_snapshot);
 if (select count(*) from public.planner_signoff_links where workspace_id=p_workspace and created_at>now()-interval '1 day')>=50 then raise exception 'Too many links today. Try again tomorrow.'; end if;
 insert into public.planner_signoff_links(workspace_id,token_hash,brand_id,month,snapshot,created_by)
 values(p_workspace,sha256(convert_to(v_token,'UTF8')),p_brand,p_month,p_snapshot,auth.uid()) returning id into link_id;
 token:=v_token;return next;
end; $$;

-- Member refreshes the cards on an existing link (same code) and extends it by 30 days.
create function public.planner_signoff_update(p_link uuid,p_snapshot jsonb) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 perform public.planner_signoff_check_snapshot(p_snapshot);
 update public.planner_signoff_links set snapshot=p_snapshot,updated_at=now(),expires_at=now()+interval '30 days'
 where id=p_link and revoked_at is null and public.planner_can_access(workspace_id);
 if not found then raise exception 'Link not found or turned off'; end if;
end; $$;

create function public.planner_signoff_revoke(p_link uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 update public.planner_signoff_links set revoked_at=now() where id=p_link and revoked_at is null and public.planner_can_access(workspace_id);
end; $$;

-- Anyone with the code: read the shared copy and the answers given so far.
create function public.planner_signoff_view(p_token text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public as $$
declare l public.planner_signoff_links;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into l from public.planner_signoff_links where token_hash=sha256(convert_to(p_token,'UTF8')) and revoked_at is null and expires_at>now();
 if l.id is null then return null; end if;
 update public.planner_signoff_links set last_viewed_at=now() where id=l.id;
 return jsonb_build_object('plan',l.snapshot,'expires_at',l.expires_at,'answers',coalesce((
  select jsonb_object_agg(a.card_id,jsonb_build_object('decision',a.decision,'comment',a.comment,'name',a.client_name,'at',a.updated_at))
  from public.planner_signoff_answers a where a.link_id=l.id),'{}'::jsonb));
end; $$;

-- Anyone with the code: save or change their answer for one card on that link.
create function public.planner_signoff_answer(p_token text,p_card text,p_decision text,p_comment text,p_name text) returns void
language plpgsql security definer set search_path=pg_catalog,public as $$
declare l public.planner_signoff_links;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'This link is not valid'; end if;
 select * into l from public.planner_signoff_links where token_hash=sha256(convert_to(p_token,'UTF8')) and revoked_at is null and expires_at>now();
 if l.id is null then raise exception 'This link has expired or was turned off'; end if;
 if p_decision not in ('approve','change','skip') then raise exception 'Choose Approve, Change or Skip'; end if;
 if not exists(select 1 from jsonb_array_elements(l.snapshot->'cards') c where c->>'id'=p_card) then raise exception 'This idea is no longer in the plan'; end if;
 insert into public.planner_signoff_answers(link_id,card_id,decision,comment,client_name)
 values(l.id,p_card,p_decision,left(coalesce(trim(p_comment),''),1000),left(coalesce(trim(p_name),''),80))
 on conflict(link_id,card_id) do update set decision=excluded.decision,comment=excluded.comment,client_name=excluded.client_name,updated_at=now();
end; $$;

revoke all on public.planner_signoff_links,public.planner_signoff_answers from anon,authenticated;
grant select on public.planner_signoff_links,public.planner_signoff_answers to authenticated;
revoke all on function public.planner_signoff_check_snapshot(jsonb),public.planner_signoff_create(uuid,text,text,jsonb),public.planner_signoff_update(uuid,jsonb),public.planner_signoff_revoke(uuid),public.planner_signoff_view(text),public.planner_signoff_answer(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.planner_signoff_create(uuid,text,text,jsonb),public.planner_signoff_update(uuid,jsonb),public.planner_signoff_revoke(uuid) to authenticated;
grant execute on function public.planner_signoff_view(text),public.planner_signoff_answer(text,text,text,text,text) to anon,authenticated;
commit;
