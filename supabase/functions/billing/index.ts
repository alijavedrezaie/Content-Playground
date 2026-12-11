// Sympleshot billing function: opens Stripe Checkout for an upgrade, or the Stripe customer
// portal to manage an existing plan. Runs on Supabase, never in the browser.
//
// Secrets it needs (Supabase > Edge Functions > Secrets):
//   STRIPE_SECRET_KEY  your Stripe secret key (sk_test_... while testing)
// Supabase provides SUPABASE_URL and the project keys automatically.
//
// The caller must be signed in. The function checks the person's session with Supabase Auth
// itself, so "Verify JWT" can be turned off for this function.

const STRIPE_API = 'https://api.stripe.com/v1';
const STRIPE_VERSION = '2025-03-31.basil'; // Managed Payments needs this version or newer
const ALLOWED_ORIGINS = ['https://sympleshot.com', 'https://www.sympleshot.com', 'https://alijavedrezaie.github.io', 'http://localhost:8766', 'http://localhost:8767', 'http://127.0.0.1:8767'];
const PLANS = {
  solo: { name: 'Sympleshot Solo', month: 900, year: 7900 },
  studio: { name: 'Sympleshot Studio', month: 1900, year: 17900 },
};
const ACTIVE = ['active', 'trialing', 'past_due'];

const env = (name) => Deno.env.get(name) || '';
const firstKey = (json) => { try { return Object.values(JSON.parse(json || '{}'))[0] || ''; } catch { return ''; } };
const serviceKey = () => env('SUPABASE_SERVICE_ROLE_KEY') || firstKey(env('SUPABASE_SECRET_KEYS'));
const publicKey = () => env('SUPABASE_ANON_KEY') || firstKey(env('SUPABASE_PUBLISHABLE_KEYS'));

function corsHeaders(req) {
  const origin = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
const reply = (req, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), 'Content-Type': 'application/json' } });

function encode(value, prefix = '', out = new URLSearchParams()) {
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined || item === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof item === 'object') encode(item, name, out); else out.append(name, String(item));
  }
  return out;
}
async function stripe(method, path, params) {
  const query = method === 'GET' && params ? '?' + encode(params) : '';
  const res = await fetch(STRIPE_API + path + query, {
    method,
    headers: { Authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': STRIPE_VERSION },
    body: method === 'GET' ? undefined : encode(params || {}),
  });
  const data = await res.json();
  if (!res.ok) { const error = new Error(data?.error?.message || 'Stripe request failed'); error.code = data?.error?.code; throw error; }
  return data;
}
async function table(method, query, body, prefer) {
  const key = serviceKey();
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = 'Bearer ' + key;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/planner_billing' + query, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error('Could not reach the billing table (' + res.status + '). Has billing.sql been run?');
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}
async function signedInUser(req) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer\s+\S+/.test(auth)) return null;
  const res = await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: { Authorization: auth, apikey: publicKey() } });
  if (!res.ok) return null;
  const user = await res.json();
  return user && user.id ? user : null;
}

// Products and prices are created in Stripe the first time they are needed, so there is
// nothing to set up by hand. Their fixed IDs and lookup keys keep this safe to repeat.
// Stripe needs a tax category on each product (required when Stripe Managed Payments is on).
const TAX_CODE = 'txcd_10103001'; // Software as a service (SaaS), business use
const readyProducts = new Set();
async function ensureProduct(plan) {
  const product = `sympleshot_${plan}`;
  if (readyProducts.has(product)) return product;
  try { await stripe('POST', '/products', { id: product, name: PLANS[plan].name, tax_code: TAX_CODE, metadata: { sympleshot_plan: plan } }); }
  catch (error) {
    if (error.code !== 'resource_already_exists') throw error;
    await stripe('POST', '/products/' + product, { tax_code: TAX_CODE });
  }
  readyProducts.add(product);
  return product;
}
async function ensurePrice(plan, interval) {
  const lookup = `sympleshot_${plan}_${interval}`;
  const product = await ensureProduct(plan);
  const found = await stripe('GET', '/prices', { lookup_keys: [lookup], active: 'true', limit: 1 });
  if (found.data && found.data[0]) return found.data[0].id;
  const price = await stripe('POST', '/prices', { product, currency: 'usd', unit_amount: PLANS[plan][interval], recurring: { interval }, lookup_key: lookup, transfer_lookup_key: 'true', metadata: { sympleshot_plan: plan, sympleshot_interval: interval } });
  return price.id;
}
async function portalConfiguration() {
  const list = await stripe('GET', '/billing_portal/configurations', { active: 'true', limit: 100 });
  const mine = (list.data || []).find((c) => c.metadata && c.metadata.sympleshot === '1');
  if (mine) return mine.id;
  const prices = {};
  for (const plan of Object.keys(PLANS)) prices[plan] = [await ensurePrice(plan, 'month'), await ensurePrice(plan, 'year')];
  const created = await stripe('POST', '/billing_portal/configurations', {
    metadata: { sympleshot: '1' },
    features: {
      customer_update: { enabled: 'true', allowed_updates: ['email'] },
      invoice_history: { enabled: 'true' },
      payment_method_update: { enabled: 'true' },
      subscription_cancel: { enabled: 'true', mode: 'at_period_end' },
      subscription_update: { enabled: 'true', default_allowed_updates: ['price'], proration_behavior: 'create_prorations', products: Object.keys(PLANS).map((plan) => ({ product: `sympleshot_${plan}`, prices: prices[plan] })) },
    },
  });
  return created.id;
}
function returnUrl(req, requested) {
  try {
    const url = new URL(String(requested || ''));
    if (ALLOWED_ORIGINS.includes(url.origin)) return url.origin + url.pathname;
  } catch { /* fall through */ }
  return 'https://sympleshot.com/src/';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, { error: 'Method not allowed' }, 405);
  if (!env('STRIPE_SECRET_KEY')) return reply(req, { error: 'Billing is not switched on yet (STRIPE_SECRET_KEY is missing).' }, 503);
  try {
    const user = await signedInUser(req);
    if (!user) return reply(req, { error: 'Please sign in again.' }, 401);
    const body = await req.json().catch(() => ({}));
    const back = returnUrl(req, body.returnUrl);
    const rows = await table('GET', `?user_id=eq.${encodeURIComponent(user.id)}&select=*`);
    let row = rows && rows[0];

    let customer = row && row.stripe_customer_id;
    if (!customer) {
      const created = await stripe('POST', '/customers', { email: user.email || undefined, metadata: { user_id: user.id } });
      customer = created.id;
      await table('POST', '?on_conflict=user_id', { user_id: user.id, stripe_customer_id: customer, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
    }

    const subscribed = row && ACTIVE.includes(row.status) && row.stripe_subscription_id;
    if (body.action === 'portal' || subscribed) {
      const session = await stripe('POST', '/billing_portal/sessions', { customer, return_url: back + '?billing=portal', configuration: await portalConfiguration() });
      return reply(req, { url: session.url, kind: 'portal' });
    }

    const plan = String(body.plan || ''), interval = String(body.interval || '');
    if (!PLANS[plan] || !['month', 'year'].includes(interval)) return reply(req, { error: 'Choose Solo or Studio, monthly or yearly.' }, 400);
    const session = await stripe('POST', '/checkout/sessions', {
      mode: 'subscription',
      customer,
      client_reference_id: user.id,
      line_items: [{ price: await ensurePrice(plan, interval), quantity: 1 }],
      allow_promotion_codes: 'true',
      success_url: back + '?billing=success',
      cancel_url: back + '?billing=cancel',
      metadata: { user_id: user.id },
      subscription_data: { metadata: { user_id: user.id } },
    });
    return reply(req, { url: session.url, kind: 'checkout' });
  } catch (error) {
    console.error(error);
    return reply(req, { error: error.message || 'Billing failed. Please try again.' }, 500);
  }
});
