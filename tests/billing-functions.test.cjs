// Runs the two Supabase billing functions in Node with fake Stripe and Supabase servers.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const root=path.join(__dirname,'..','supabase','functions');
function load(name,env,routes){
  let handler;const calls=[];
  const Deno={env:{get:k=>env[k]},serve:h=>{handler=h}};
  const fetch=async(url,opts={})=>{const u=String(url);calls.push({url:u,method:opts.method||'GET',body:opts.body?String(opts.body):'',headers:opts.headers||{}});for(const [test,res] of routes){if(test(u,opts)){const r=typeof res==='function'?res(u,opts):res;return new Response(r.body===undefined?'':JSON.stringify(r.body),{status:r.status||200})}}throw Error('Unexpected fetch '+u)};
  const ctx=vm.createContext({Deno,fetch,Response,Request,URL,URLSearchParams,TextEncoder,crypto:globalThis.crypto,console:{error(){},warn(){},log(){}},JSON,Object,Array,Number,String,Math,Date,Uint8Array,Promise,Error,encodeURIComponent});
  vm.runInContext(fs.readFileSync(path.join(root,name,'index.ts'),'utf8'),ctx);
  return {handler,calls};
}
const ENV={SUPABASE_URL:'https://proj.supabase.co',SUPABASE_ANON_KEY:'anon-jwt',SUPABASE_SERVICE_ROLE_KEY:'service-jwt',STRIPE_SECRET_KEY:'sk_test_x',STRIPE_WEBHOOK_SECRET:'whsec_test'};
const post=(url,body,headers={})=>new Request(url,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body),headers});
(async()=>{
  // --- billing: refuses people who are not signed in
  {const {handler}=load('billing',ENV,[[u=>u.includes('/auth/v1/user'),{status:401,body:{}}]]);
   const r=await handler(post('https://x/billing',{plan:'solo',interval:'month'},{origin:'https://sympleshot.com'}));assert.equal(r.status,401);}
  // --- billing: missing Stripe key gives a clear message
  {const {handler}=load('billing',{...ENV,STRIPE_SECRET_KEY:''},[]);const r=await handler(post('https://x/billing',{}));assert.equal(r.status,503);}
  // --- billing: new customer gets a checkout link, prices are created once, return URL is locked to our sites
  {const {handler,calls}=load('billing',ENV,[
    [u=>u.includes('/auth/v1/user'),{body:{id:'user-1',email:'a@b.test'}}],
    [(u,o)=>u.includes('/rest/v1/planner_billing')&&(o.method||'GET')==='GET',{body:[]}],
    [(u,o)=>u.includes('/rest/v1/planner_billing'),{status:201}],
    [(u,o)=>u.endsWith('/v1/customers'),{body:{id:'cus_New1'}}],
    [u=>u.includes('/v1/prices?'),{body:{data:[]}}],
    [u=>u.endsWith('/v1/products'),{status:400,body:{error:{code:'resource_already_exists',message:'exists'}}}],
    [u=>u.endsWith('/v1/products/sympleshot_solo'),{body:{id:'sympleshot_solo'}}],
    [u=>u.endsWith('/v1/prices'),{body:{id:'price_solo_m'}}],
    [u=>u.endsWith('/v1/checkout/sessions'),{body:{url:'https://checkout.stripe.com/c/test'}}]]);
   const r=await handler(post('https://x/billing',{plan:'solo',interval:'month',returnUrl:'https://evil.example/steal'},{origin:'https://sympleshot.com',authorization:'Bearer usertoken'}));
   const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));assert.equal(d.url,'https://checkout.stripe.com/c/test');
   const sess=calls.find(c=>c.url.endsWith('/checkout/sessions'));const p=new URLSearchParams(sess.body);
   assert.equal(p.get('customer'),'cus_New1');assert.equal(p.get('client_reference_id'),'user-1');assert.equal(p.get('line_items[0][price]'),'price_solo_m');
   assert.equal(p.get('subscription_data[metadata][user_id]'),'user-1');assert.equal(p.get('success_url'),'https://sympleshot.com/src/?billing=success');
   const price=calls.find(c=>c.url.endsWith('/v1/prices')&&c.method==='POST');const pp=new URLSearchParams(price.body);assert.equal(pp.get('unit_amount'),'900');assert.equal(pp.get('recurring[interval]'),'month');assert.equal(pp.get('lookup_key'),'sympleshot_solo_month');
   const save=calls.find(c=>c.url.includes('/rest/v1/planner_billing')&&c.method==='POST');assert.equal(save.headers.apikey,'service-jwt');assert.equal(JSON.parse(save.body).stripe_customer_id,'cus_New1');
   assert.equal(r.headers.get('access-control-allow-origin'),'https://sympleshot.com');
   const upd=calls.find(c=>c.url.endsWith('/v1/products/sympleshot_solo'));assert.equal(new URLSearchParams(upd.body).get('tax_code'),'txcd_10103001');}
  // --- billing: rejects unknown plans
  {const {handler}=load('billing',ENV,[[u=>u.includes('/auth/v1/user'),{body:{id:'user-1'}}],[u=>u.includes('/rest/v1/'),{body:[{user_id:'user-1',stripe_customer_id:'cus_A1',status:'none'}]}]]);
   const r=await handler(post('https://x/billing',{plan:'platinum',interval:'month'},{authorization:'Bearer t'}));assert.equal(r.status,400);}
  // --- billing: someone already subscribed goes to the portal instead of paying twice
  {const {handler,calls}=load('billing',ENV,[[u=>u.includes('/auth/v1/user'),{body:{id:'user-1'}}],[u=>u.includes('/rest/v1/'),{body:[{user_id:'user-1',stripe_customer_id:'cus_A1',stripe_subscription_id:'sub_A1',status:'active'}]}],
    [u=>u.includes('/billing_portal/configurations?'),{body:{data:[{id:'bpc_1',metadata:{sympleshot:'1'}}]}}],[u=>u.endsWith('/billing_portal/sessions'),{body:{url:'https://billing.stripe.com/p/test'}}]]);
   const r=await handler(post('https://x/billing',{plan:'studio',interval:'year'},{authorization:'Bearer t',origin:'http://localhost:8767'}));const d=await r.json();
   assert.equal(d.kind,'portal');assert.equal(d.url,'https://billing.stripe.com/p/test');const s=new URLSearchParams(calls.find(c=>c.url.endsWith('/billing_portal/sessions')).body);assert.equal(s.get('configuration'),'bpc_1');assert.equal(s.get('customer'),'cus_A1');}

  // --- webhook: bad or old signatures are refused, nothing is written
  const sign=(payload,t=Math.floor(Date.now()/1000),secret='whsec_test')=>`t=${t},v1=${crypto.createHmac('sha256',secret).update(`${t}.${payload}`).digest('hex')}`;
  const sub={id:'sub_A1',customer:'cus_A1',status:'active',current_period_end:1893456000,cancel_at_period_end:false,metadata:{user_id:'user-1'},items:{data:[{price:{lookup_key:'sympleshot_studio_year',product:'sympleshot_studio',recurring:{interval:'year'}}}]}};
  const hook=(stripeSub)=>load('stripe-webhook',ENV,[[u=>u.includes('/v1/subscriptions/'),{body:stripeSub}],[u=>u.includes('/rest/v1/planner_billing?stripe_customer_id'),{body:[{user_id:'user-9'}]}],[u=>u.includes('/rest/v1/planner_billing'),{status:201}]]);
  {const {handler,calls}=hook(sub);const body=JSON.stringify({type:'customer.subscription.updated',data:{object:{id:'sub_A1'}}});
   assert.equal((await handler(post('https://x/h',body,{'stripe-signature':sign(body,undefined,'wrong')}))).status,400);
   assert.equal((await handler(post('https://x/h',body,{'stripe-signature':sign(body,Math.floor(Date.now()/1000)-3600)}))).status,400);
   assert.equal((await handler(post('https://x/h',body,{}))).status,400);
   assert.equal(calls.length,0);}
  // --- webhook: an active Studio yearly subscription is recorded
  {const {handler,calls}=hook(sub);const body=JSON.stringify({type:'customer.subscription.updated',data:{object:{id:'sub_A1'}}});
   const r=await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));assert.equal(r.status,200);
   const row=JSON.parse(calls.find(c=>c.method==='POST').body);assert.deepEqual([row.user_id,row.plan,row.billing_interval,row.status,row.stripe_customer_id],['user-1','studio','year','active','cus_A1']);assert.equal(row.current_period_end,new Date(1893456000000).toISOString());}
  // --- webhook: a cancelled subscription drops the person back to Free
  {const {handler,calls}=hook({...sub,status:'canceled'});const body=JSON.stringify({type:'customer.subscription.deleted',data:{object:{id:'sub_A1'}}});
   await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));const row=JSON.parse(calls.find(c=>c.method==='POST').body);assert.equal(row.plan,'free');assert.equal(row.status,'canceled');}
  // --- webhook: checkout completion links the account even without subscription metadata
  {const {handler,calls}=hook({...sub,metadata:{}});const body=JSON.stringify({type:'checkout.session.completed',data:{object:{mode:'subscription',subscription:'sub_A1',client_reference_id:'user-7'}}});
   await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));assert.equal(JSON.parse(calls.find(c=>c.method==='POST').body).user_id,'user-7');}
  // --- webhook: a price that isn't ours never grants a paid plan
  {const {handler,calls}=hook({...sub,items:{data:[{price:{lookup_key:'other',product:'prod_other',recurring:{interval:'month'}}}]}});const body=JSON.stringify({type:'customer.subscription.updated',data:{object:{id:'sub_A1'}}});
   await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));assert.equal(JSON.parse(calls.find(c=>c.method==='POST').body).plan,'free');}
  // --- webhook: newer API versions keep the renewal date on the subscription item
  {const {handler,calls}=hook({...sub,current_period_end:undefined,items:{data:[{current_period_end:1900000000,price:sub.items.data[0].price}]}});const body=JSON.stringify({type:'customer.subscription.updated',data:{object:{id:'sub_A1'}}});
   await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));assert.equal(JSON.parse(calls.find(c=>c.method==='POST').body).current_period_end,new Date(1900000000000).toISOString());}
  // --- webhook: a cancellation stored as cancel_at shows as ending on that date
  {const {handler,calls}=hook({...sub,cancel_at_period_end:false,cancel_at:1890000000});const body=JSON.stringify({type:'customer.subscription.updated',data:{object:{id:'sub_A1'}}});
   await handler(post('https://x/h',body,{'stripe-signature':sign(body)}));const row=JSON.parse(calls.find(c=>c.method==='POST').body);assert.equal(row.cancel_at_period_end,true);assert.equal(row.plan,'studio');assert.equal(row.current_period_end,new Date(1890000000000).toISOString());}
  // --- webhook: other events are acknowledged and ignored
  {const {handler,calls}=hook(sub);const body=JSON.stringify({type:'invoice.paid',data:{object:{}}});assert.equal((await handler(post('https://x/h',body,{'stripe-signature':sign(body)}))).status,200);assert.equal(calls.length,0);}
  console.log('billing functions: all checks passed');
})().catch(e=>{console.error(e);process.exit(1)});
