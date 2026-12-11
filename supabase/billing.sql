-- Plans and Stripe billing. Run once in the Supabase SQL Editor AFTER schema.sql.
-- Adds one table. Existing tables, policies and sign-in are not changed.
--
-- Who can do what:
--  * A signed-in person can READ only their own row (their plan, status and renewal date).
--  * Nobody using the website can insert, change or delete rows, not even their own.
--    Only the Stripe Supabase functions write here, using the service role key that
--    exists only on the Supabase server. This stops anyone giving themselves a paid plan.
--  * Anonymous visitors cannot read anything.
-- People with no row are on the Free plan.
begin;

create table public.planner_billing (
 user_id uuid primary key references auth.users(id) on delete cascade,
 stripe_customer_id text unique check(stripe_customer_id is null or stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
 stripe_subscription_id text unique check(stripe_subscription_id is null or stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
 plan text not null default 'free' check(plan in ('free','solo','studio')),
 billing_interval text check(billing_interval in ('month','year')),
 status text not null default 'none' check(status in ('none','active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused')),
 current_period_end timestamptz,
 cancel_at_period_end boolean not null default false,
 updated_at timestamptz not null default now()
);

alter table public.planner_billing enable row level security;
alter table public.planner_billing force row level security;

revoke all on public.planner_billing from anon, authenticated;
grant select on public.planner_billing to authenticated;

create policy planner_billing_read_own on public.planner_billing
 for select to authenticated using (user_id = auth.uid());

commit;
