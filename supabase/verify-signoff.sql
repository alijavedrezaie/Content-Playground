-- Run AFTER signoff.sql in SQL Editor. Uses synthetic users and rolls everything back.
-- Success ends in ROLLBACK with no exceptions. No real accounts, plans or links are changed.
begin;
create temporary table signoff_test(label text primary key,id uuid,token text);
grant all on signoff_test to authenticated,anon;
insert into auth.users(id,email,email_confirmed_at) values
 ('20000000-0000-4000-8000-000000000001','signoff-test-a@example.invalid',now()),
 ('20000000-0000-4000-8000-000000000002','signoff-test-b@example.invalid',now());

-- A creates a private workspace and a link for one brand-month.
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","email":"signoff-test-a@example.invalid"}',true);
insert into signoff_test(label,id) values('ws',public.planner_personal_workspace());
insert into signoff_test(label,id,token) select 'link',c.link_id,c.token from public.planner_signoff_create((select id from signoff_test where label='ws'),'brand-1','2026-12','{"brand":"Cafe","cards":[{"id":"card-1","title":"Latte pour"},{"id":"card-2","title":"Owner intro"}]}') c;
do $$ begin
 if (select token from signoff_test where label='link') !~ '^[0-9a-f]{64}$' then raise exception 'FAIL: Link code is not 64 hex characters'; end if;
 if exists(select 1 from public.planner_signoff_links where token_hash=convert_to((select token from signoff_test where label='link'),'UTF8')) then raise exception 'FAIL: Link code stored in plain text'; end if;
 if (select count(*) from public.planner_signoff_links)<>1 then raise exception 'FAIL: Owner cannot read own link'; end if;
end $$;

-- Anonymous client with the code can view and answer, but nothing else.
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
do $$ declare v jsonb; t text:=(select token from signoff_test where label='link'); begin
 v:=public.planner_signoff_view(t);
 if v is null or v->'plan'->>'brand'<>'Cafe' then raise exception 'FAIL: Client cannot open a valid link'; end if;
 if public.planner_signoff_view(repeat('0',64)) is not null then raise exception 'FAIL: Wrong code opened a plan'; end if;
 perform public.planner_signoff_answer(t,'card-1','approve','Love it','Sam');
 perform public.planner_signoff_answer(t,'card-1','change','Use the window seat','Sam');
 if public.planner_signoff_view(t)->'answers'->'card-1'->>'decision'<>'change' then raise exception 'FAIL: Answer was not updated'; end if;
 begin perform public.planner_signoff_answer(t,'not-a-card','approve','',''); raise exception 'FAIL: Answer saved for a card outside the link';
 exception when raise_exception then if SQLERRM like 'FAIL:%' then raise; end if; end;
 begin perform public.planner_signoff_answer(t,'card-2','delete','',''); raise exception 'FAIL: Invalid decision saved';
 exception when raise_exception then if SQLERRM like 'FAIL:%' then raise; end if; end;
 begin perform 1 from public.planner_signoff_links; raise exception 'FAIL: Anonymous role can read link table';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.planner_signoff_answers; raise exception 'FAIL: Anonymous role can read answer table';
 exception when insufficient_privilege then null; end;
 begin perform 1 from public.planner_documents; raise exception 'FAIL: Anonymous role can read plans';
 exception when insufficient_privilege then null; end;
 begin perform public.planner_signoff_create((select id from signoff_test where label='ws'),'b','2026-12','{"cards":[]}'); raise exception 'FAIL: Anonymous user created a link';
 exception when insufficient_privilege then null; end;
 begin perform public.planner_signoff_revoke((select id from signoff_test where label='link')); raise exception 'FAIL: Anonymous user turned off a link';
 exception when insufficient_privilege then null; end;
end $$;

-- B (another account) cannot see, change or turn off A's link.
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","email":"signoff-test-b@example.invalid"}',true);
do $$ begin
 if exists(select 1 from public.planner_signoff_links) or exists(select 1 from public.planner_signoff_answers) then raise exception 'FAIL: Other account can read links or answers'; end if;
 begin perform public.planner_signoff_update((select id from signoff_test where label='link'),'{"cards":[]}'); raise exception 'FAIL: Other account changed a link';
 exception when raise_exception then if SQLERRM like 'FAIL:%' then raise; end if; end;
 begin perform public.planner_signoff_create((select id from signoff_test where label='ws'),'b','2026-12','{"cards":[]}'); raise exception 'FAIL: Other account created a link in A''s workspace';
 exception when raise_exception then if SQLERRM like 'FAIL:%' then raise; end if; end;
 perform public.planner_signoff_revoke((select id from signoff_test where label='link'));
end $$;

-- A sees the answer, then turns the link off; the client can no longer open or answer.
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","email":"signoff-test-a@example.invalid"}',true);
do $$ begin
 if (select revoked_at from public.planner_signoff_links where id=(select id from signoff_test where label='link')) is not null then raise exception 'FAIL: Other account turned off the link'; end if;
 if (select decision from public.planner_signoff_answers where card_id='card-1')<>'change' then raise exception 'FAIL: Owner cannot read client answer'; end if;
 perform public.planner_signoff_revoke((select id from signoff_test where label='link'));
end $$;
reset role;
set local role anon;
do $$ declare t text:=(select token from signoff_test where label='link'); begin
 if public.planner_signoff_view(t) is not null then raise exception 'FAIL: Turned-off link still opens'; end if;
 begin perform public.planner_signoff_answer(t,'card-2','approve','',''); raise exception 'FAIL: Turned-off link accepted an answer';
 exception when raise_exception then if SQLERRM like 'FAIL:%' then raise; end if; end;
end $$;
reset role;
rollback;
