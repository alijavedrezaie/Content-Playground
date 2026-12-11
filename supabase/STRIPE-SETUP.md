# Turning on Stripe billing (test mode)

This connects the Solo and Studio plans to Stripe. Everything here is **test mode**:
no real money moves, and you can use Stripe's test card. Your Stripe secret key is
stored only in Supabase. Never paste it into the website code or into a chat.

You need about 15 minutes. Do the steps in order.

## 1. Stripe: get your test secret key

1. Sign in at https://dashboard.stripe.com.
2. Make sure you are in **test mode** (Stripe may call it a **sandbox**). The dashboard shows an orange "Test mode" or "Sandbox" banner.
3. Go to **Developers → API keys**.
4. Next to **Secret key** (it starts with `sk_test_`), click **Reveal** and copy it. Keep this tab open.

## 2. Supabase: create the plan table

1. Open your project at https://supabase.com/dashboard → **SQL Editor** → **New query** (a fresh, empty tab).
2. Paste everything from `supabase/billing.sql` and click **Run**. If Supabase offers "Run and enable RLS", choose plain **Run**: the script already turns on its own security.
3. Open another **new** query tab, paste everything from `supabase/verify-billing.sql` and click **Run**.
   The result should say **ALL BILLING CHECKS PASSED**. Nothing is saved by this check.

## 3. Supabase: save the Stripe key as a secret

1. Go to **Edge Functions → Secrets** (sometimes under **Project Settings → Edge Functions**).
2. Add a secret named `STRIPE_SECRET_KEY` and paste the `sk_test_...` key as its value. Save.

## 4. Supabase: add the two functions

Do this twice, once for each function:

| Function name     | Paste the contents of                          |
|-------------------|------------------------------------------------|
| `billing`         | `supabase/functions/billing/index.ts`          |
| `stripe-webhook`  | `supabase/functions/stripe-webhook/index.ts`   |

1. Go to **Edge Functions → Deploy a new function → Via Editor**.
2. Name it exactly as in the table, delete the sample code, paste the file's contents, and click **Deploy**.
3. Open the function's **Details** or **Settings** and turn **off** "Verify JWT" / "Enforce JWT verification", then save.
   (Each function checks who is calling by itself: `billing` checks the signed-in person, `stripe-webhook` checks Stripe's signature.)

## 5. Stripe: tell Stripe where to send payment updates

1. In Stripe (still test mode) go to **Developers → Webhooks → Add endpoint** (or **Add destination**).
2. Endpoint URL: `https://kzqltjheuwzeswtqptfi.supabase.co/functions/v1/stripe-webhook`
3. Select these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `customer.subscription.paused`
   - `customer.subscription.resumed`
4. Save, then open the new endpoint and reveal its **Signing secret** (starts with `whsec_`).
5. Back in Supabase **Edge Functions → Secrets**, add `STRIPE_WEBHOOK_SECRET` with that value.

## 6. Try it

1. Open https://sympleshot.com/src/, sign in, and go to **Profile → Plan & billing**.
2. Choose **Upgrade to Solo**. On Stripe's page use the test card `4242 4242 4242 4242`, any future date, any 3-digit CVC and any postcode.
3. You come back to Plan & billing, and within a few seconds it shows **Solo**.
4. **Manage billing** opens Stripe's page to switch plan, change card, see invoices or cancel.

The Solo and Studio products and their four prices are created in Stripe automatically the first time someone opens checkout. Each product gets the tax category "Software as a service, business use" (`txcd_10103001`), which Stripe requires when its Managed Payments option is on.

## Going live later

When you are ready to charge real money: finish Stripe's account activation (business and bank details), then repeat steps 1, 3 and 5 with your **live** keys (`sk_live_...` and a live webhook's `whsec_...`). The code stays the same.

## Switching to Lemon Squeezy later

Only the two functions talk to Stripe. The plan table and the app's Plan & billing tab stay the same; a Lemon Squeezy version would replace these two functions.
