-- Checks billing.sql security with two made-up accounts. Changes nothing: everything rolls back.
-- Run in the Supabase SQL Editor after billing.sql. Success = the last result row says ALL BILLING CHECKS PASSED.
begin;

insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-0000000000b1','billing-owner@example.test'),
 ('00000000-0000-4000-8000-0000000000b2','billing-other@example.test');
insert into public.planner_billing(user_id,stripe_customer_id,plan,billing_interval,status)
 values ('00000000-0000-4000-8000-0000000000b1','cus_TestOwner1','solo','month','active');

do $$
declare n int; ok boolean;
begin
 -- Signed in as the owner: can read own row only.
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b1',true);
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}',true);
 set local role authenticated;
 select count(*) into n from public.planner_billing; if n<>1 then raise exception 'FAIL: owner should see exactly 1 row, saw %',n; end if;

 -- Owner cannot upgrade themselves, create rows, or delete rows.
 ok:=false; begin update public.planner_billing set plan='studio' where user_id=auth.uid(); exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'FAIL: owner could change their own plan'; end if;
 ok:=false; begin insert into public.planner_billing(user_id,plan,status) values ('00000000-0000-4000-8000-0000000000b2','studio','active'); exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'FAIL: owner could insert a billing row'; end if;
 ok:=false; begin delete from public.planner_billing; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'FAIL: owner could delete billing rows'; end if;
 reset role;

 -- Another account sees nothing.
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b2',true);
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated"}',true);
 set local role authenticated;
 select count(*) into n from public.planner_billing; if n<>0 then raise exception 'FAIL: another account could read someone else''s plan'; end if;
 reset role;

 -- Anonymous visitors cannot read.
 perform set_config('request.jwt.claim.sub','',true);
 set local role anon;
 ok:=false; begin select count(*) into n from public.planner_billing; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'FAIL: anonymous visitors could read billing'; end if;
 reset role;

 -- Bad values are refused even for the server.
 ok:=false; begin update public.planner_billing set plan='platinum' where user_id='00000000-0000-4000-8000-0000000000b1'; exception when check_violation then ok:=true; end;
 if not ok then raise exception 'FAIL: unknown plan name was accepted'; end if;
end $$;

select 'ALL BILLING CHECKS PASSED' as result;
rollback;
