// Sympleshot Stripe webhook: Stripe calls this when someone pays, changes plan or cancels.
// It checks Stripe's signature, then records the person's plan in planner_billing.
//
// Secrets it needs (Supabase > Edge Functions > Secrets):
//   STRIPE_SECRET_KEY      your Stripe secret key (sk_test_... while testing)
//   STRIPE_WEBHOOK_SECRET  the signing secret of the Stripe webhook (whsec_...)
// "Verify JWT" must be OFF for this function: Stripe signs its calls instead.

const STRIPE_API = 'https://api.stripe.com/v1';
const STRIPE_VERSION = '2025-03-31.basil'; // Managed Payments needs this version or newer
const TOLERANCE_SECONDS = 300;
const ACTIVE = ['active', 'trialing', 'past_due'];
const STATUSES = ['active', 'trialing', 'past_due', 'unpaid', 'canceled', 'incomplete', 'incomplete_expired', 'paused'];

const env = (name) => Deno.env.get(name) || '';
const firstKey = (json) => { try { return Object.values(JSON.parse(json || '{}'))[0] || ''; } catch { return ''; } };
const serviceKey = () => env('SUPABASE_SERVICE_ROLE_KEY') || firstKey(env('SUPABASE_SECRET_KEYS'));
const text = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

const hex = (buffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
function sameText(a, b) { if (a.length !== b.length) return false; let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff === 0; }
async function verifySignature(payload, header, secret, now = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const timestamp = Number((parts.find(([k]) => k === 't') || [])[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v || '');
  if (!Number.isFinite(timestamp) || !signatures.length || Math.abs(now - timestamp) > TOLERANCE_SECONDS) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`)));
  return signatures.some((s) => sameText(s, expected));
}

async function stripe(path) {
  const res = await fetch(STRIPE_API + path, { headers: { Authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'Stripe-Version': STRIPE_VERSION } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || 'Stripe request failed');
  return data;
}
async function table(method, query, body) {
  const key = serviceKey();
  const headers = { apikey: key, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' };
  if (!key.startsWith('sb_')) headers.Authorization = 'Bearer ' + key;
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/planner_billing' + query, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error('Billing table error ' + res.status + ': ' + await res.text());
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}

function planFrom(subscription) {
  const price = subscription.items && subscription.items.data && subscription.items.data[0] && subscription.items.data[0].price || {};
  const match = /^sympleshot_(solo|studio)_(month|year)$/.exec(price.lookup_key || '');
  if (match) return { plan: match[1], interval: match[2] };
  const product = typeof price.product === 'string' ? price.product : price.product && price.product.id;
  const byProduct = /^sympleshot_(solo|studio)$/.exec(product || '');
  const interval = price.recurring && ['month', 'year'].includes(price.recurring.interval) ? price.recurring.interval : null;
  return byProduct ? { plan: byProduct[1], interval } : null;
}

// Always re-read the subscription from Stripe, so events arriving out of order still end
// with the latest state.
async function recordSubscription(subscriptionId, fallbackUserId) {
  const subscription = await stripe('/subscriptions/' + encodeURIComponent(subscriptionId));
  const customer = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer && subscription.customer.id;
  let userId = subscription.metadata && subscription.metadata.user_id || fallbackUserId;
  if (!userId && customer) {
    const rows = await table('GET', `?stripe_customer_id=eq.${encodeURIComponent(customer)}&select=user_id`);
    userId = rows && rows[0] && rows[0].user_id;
  }
  if (!userId) { console.warn('No Sympleshot account for subscription', subscriptionId); return 'unmatched'; }
  const info = planFrom(subscription);
  const status = STATUSES.includes(subscription.status) ? subscription.status : 'none';
  const paid = ACTIVE.includes(status) && info;
  // Since API version 2025-03-31 the renewal date lives on the subscription item.
  const item = subscription.items && subscription.items.data && subscription.items.data[0] || {};
  // A cancellation can be stored as cancel_at (a date) instead of cancel_at_period_end.
  const cancelling = !!(subscription.cancel_at_period_end || subscription.cancel_at);
  const periodEnd = subscription.cancel_at || item.current_period_end || subscription.current_period_end;
  await table('POST', '?on_conflict=user_id', {
    user_id: userId,
    stripe_customer_id: customer || null,
    stripe_subscription_id: subscription.id,
    plan: paid ? info.plan : 'free',
    billing_interval: paid ? info.interval : null,
    status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: cancelling,
    updated_at: new Date().toISOString(),
  });
  return 'recorded';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text('Method not allowed', 405);
  const payload = await req.text();
  if (!(await verifySignature(payload, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET')))) return text('Invalid signature', 400);
  let event;
  try { event = JSON.parse(payload); } catch { return text('Invalid payload', 400); }
  try {
    const object = event.data && event.data.object || {};
    if (event.type === 'checkout.session.completed' && object.mode === 'subscription' && object.subscription) {
      await recordSubscription(typeof object.subscription === 'string' ? object.subscription : object.subscription.id, object.client_reference_id);
    } else if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'customer.subscription.paused', 'customer.subscription.resumed'].includes(event.type)) {
      await recordSubscription(object.id, null);
    }
    return text('ok');
  } catch (error) {
    console.error(error);
    return text('Webhook handling failed', 500);
  }
});
