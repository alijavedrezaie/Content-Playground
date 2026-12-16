/* Invoices (optional). Turned on per person in Profile → Preferences → Invoicing.
   Data lives in state.invoicing, so it is saved and synced with the workspace like the rest of the plan.
   Share links use supabase/invoice-links.sql (a frozen copy of one invoice, opened with a code). */
window.SympleInvoices=(()=>{
 const D=window.SympleInvoiceDoc;
 const CURRENCIES=['USD','CAD','GBP','EUR','AUD','NZD','AED','SAR','QAR','PKR','INR','BDT','SGD','MYR','PHP','IDR','HKD','JPY','KRW','CNY','ZAR','NGN','KES','EGP','MAD','TRY','CHF','SEK','NOK','DKK','PLN','CZK','MXN','BRL','ARS','COP','CLP'];
 const STATUS={draft:'Draft',sent:'Sent',overdue:'Overdue',paid:'Paid'};
 const q=s=>document.querySelector(s),uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36);
 const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const today=()=>iso(new Date());
 const addDays=(s,n)=>{const d=new Date((s||today())+'T12:00:00');d.setDate(d.getDate()+n);return iso(d)};
 const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0};
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const text=(v,max)=>Array.from(String(v??'')).slice(0,max).join('');
 const canEdit=()=>!document.body.classList.contains('view-only');
 let enabled=false,filter='all';

 function data(){
  let d=state.invoicing;if(!d||typeof d!=='object'||Array.isArray(d))d=state.invoicing={};
  if(!d.business||typeof d.business!=='object')d.business={};
  if(!Array.isArray(d.clients))d.clients=[];if(!Array.isArray(d.invoices))d.invoices=[];
  const b=d.business;if(!b.prefix&&b.prefix!=='')b.prefix='INV-';if(!(b.nextNumber>0))b.nextNumber=1;if(!b.currency)b.currency='USD';if(!(b.dueDays>=0))b.dueDays=14;
  return d}
 const numberFor=n=>`${data().business.prefix||''}${String(n).padStart(4,'0')}`;
 function totals(x){
  const items=(x.items||[]).map(i=>({...i,amount:round(num(i.qty)*num(i.rate))}));
  const subtotal=round(items.reduce((s,i)=>s+i.amount,0));
  let discount=x.discountType==='amount'?num(x.discount):subtotal*num(x.discount)/100;discount=round(Math.min(Math.max(discount,0),subtotal));
  const tax=round((subtotal-discount)*Math.max(num(x.taxRate),0)/100);
  return {items,subtotal,discount,tax,total:round(subtotal-discount+tax)}}
 const statusOf=x=>x.status==='paid'?'paid':x.status==='sent'&&x.dueDate&&x.dueDate<today()?'overdue':(x.status==='sent'?'sent':'draft');
 const clientOf=x=>data().clients.find(c=>c.id===x.clientId)||{name:x.clientName||'Unknown client'};
 function snapshot(x){
  const d=data(),b=d.business,c=clientOf(x),t=totals(x),pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,text(o[k]||'',k==='logo'?400000:600)]));
  return {number:text(x.number,40),issueDate:x.issueDate||'',dueDate:x.dueDate||'',currency:x.currency||b.currency||'USD',status:statusOf(x),
   business:pick(b,['name','contact','email','phone','address','taxId','logo']),client:pick(c,['name','contact','email','phone','address','taxId']),
   items:t.items.map(i=>({desc:text(i.desc,500),qty:num(i.qty),rate:num(i.rate),amount:i.amount})),subtotal:t.subtotal,discount:t.discount,
   discountLabel:x.discountType==='amount'?'Discount':`Discount (${num(x.discount)}%)`,tax:t.tax,taxLabel:`${text(x.taxName||'Tax',30)}${num(x.taxRate)?` (${num(x.taxRate)}%)`:''}`,total:t.total,
   payment:text(x.payment??b.payment??'',1500),notes:text(x.notes||'',1500)}}
 const sum=list=>{const m={};list.forEach(x=>{const c=x.currency||'USD';m[c]=(m[c]||0)+totals(x).total});const e=Object.entries(m);return e.length?e.map(([c,v])=>D.money(v,c)).join(' · '):D.money(0,data().business.currency)};

 /* ---------- Page ---------- */
 function render(){
  const c=q('#content');if(!c)return;const d=data(),list=d.invoices.slice().sort((a,b)=>(b.issueDate||'').localeCompare(a.issueDate||'')||String(b.number).localeCompare(String(a.number)));
  const by=s=>list.filter(x=>statusOf(x)===s),month=today().slice(0,7);
  const out=list.filter(x=>['sent','overdue'].includes(statusOf(x))),paidM=list.filter(x=>statusOf(x)==='paid'&&(x.paidAt||'').slice(0,7)===month);
  const shown=filter==='all'?list:by(filter),edit=canEdit();
  c.innerHTML=`<div class="iv-stats"><div class="iv-stat"><span>Outstanding</span><b>${esc(sum(out))}</b><small>${out.length} invoice${out.length===1?'':'s'}</small></div><div class="iv-stat od"><span>Overdue</span><b>${esc(sum(by('overdue')))}</b><small>${by('overdue').length} invoice${by('overdue').length===1?'':'s'}</small></div><div class="iv-stat pd"><span>Paid this month</span><b>${esc(sum(paidM))}</b><small>${paidM.length} invoice${paidM.length===1?'':'s'}</small></div><div class="iv-stat"><span>Drafts</span><b>${by('draft').length}</b><small>not sent yet</small></div></div>
  <div class="iv-bar"><div class="iv-chips" role="tablist" aria-label="Filter invoices">${['all','draft','sent','overdue','paid'].map(f=>`<button type="button" role="tab" aria-selected="${filter===f}" data-ivf="${f}">${f==='all'?'All':STATUS[f]}<span>${f==='all'?list.length:by(f).length}</span></button>`).join('')}</div><div class="iv-tools"><button type="button" data-iv="clients"><i class="ic ic-user" aria-hidden="true"></i>Clients</button><button type="button" data-iv="business"><i class="ic ic-settings" aria-hidden="true"></i>Business details</button></div></div>
  ${!d.business.name&&edit?`<div class="iv-hint"><b>Start with your business details.</b> Your name, address and how clients pay you appear on every invoice. <button type="button" data-iv="business">Add business details</button></div>`:''}
  ${shown.length?`<div class="iv-list">${shown.map(x=>{const st=statusOf(x),t=totals(x),cl=clientOf(x);return `<button type="button" class="iv-row" data-open="${esc(x.id)}"><span class="iv-no">${esc(x.number)}</span><span class="iv-cl"><b>${esc(cl.name)}</b><small>Issued ${esc(D.date(x.issueDate))}${x.dueDate?` · Due ${esc(D.date(x.dueDate))}`:''}</small></span><span class="iv-amt">${esc(D.money(t.total,x.currency))}</span><span class="iv-st ${st}">${STATUS[st]}</span></button>`}).join('')}</div>`
   :`<div class="iv-empty"><div class="iv-empty-ic" aria-hidden="true"><i class="ic ic-receipt"></i></div><h3>${list.length?'Nothing here':'No invoices yet'}</h3><p>${list.length?'No invoices match this filter.':'Bill a client for a month of content in a minute. Add line items yourself, or pull them in from your content cards.'}</p>${!list.length&&edit?'<button type="button" class="dark" data-iv="new"><i class="ic ic-plus" aria-hidden="true"></i>New invoice</button>':''}</div>`}`;
  c.querySelectorAll('[data-ivf]').forEach(b=>b.onclick=()=>{filter=b.dataset.ivf;render()});
  c.querySelectorAll('[data-iv=clients]').forEach(b=>b.onclick=()=>openClients());
  c.querySelectorAll('[data-iv=business]').forEach(b=>b.onclick=()=>openBusiness());
  c.querySelectorAll('[data-iv=new]').forEach(b=>b.onclick=()=>create());
  c.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openInvoice(b.dataset.open));
 }

 /* ---------- Dialog helper ---------- */
 function dialog(id,cls=''){let d=document.getElementById(id);if(!d){d=document.createElement('dialog');d.id=id;document.body.append(d)}d.className='iv-dialog '+cls;d.onclick=e=>{if(e.target===d)d.close()};return d}
 const field=(label,html,cls='')=>`<label class="field ${cls}">${label}${html}</label>`;
 const inp=(name,val,attrs='')=>`<input name="${name}" value="${esc(val??'')}" ${attrs}>`;

 /* ---------- Business details ---------- */
 function openBusiness(after){
  const b=data().business,d=dialog('ivBusiness'),ro=!canEdit();
  d.innerHTML=`<form><div class="dialoghead"><div><p class="eyebrow">INVOICING</p><h2>Business details</h2></div><button type="button" class="close" aria-label="Close">×</button></div><p class="muted">These appear at the top of every invoice.</p>
  <div class="fieldgrid">${field('Business or trading name',inp('name',b.name,'maxlength="120" required autocomplete="organization"'))}${field('Your name (optional)',inp('contact',b.contact,'maxlength="120" autocomplete="name"'))}${field('Email',inp('email',b.email,'type="email" maxlength="200" autocomplete="email"'))}${field('Phone',inp('phone',b.phone,'type="tel" maxlength="40" autocomplete="tel"'))}${field('Address',`<textarea name="address" rows="3" maxlength="400">${esc(b.address||'')}</textarea>`,'full')}${field('Tax / VAT / GST number (optional)',inp('taxId',b.taxId,'maxlength="60"'))}
  <div class="field"><span>Logo (optional)</span><div class="iv-logo">${b.logo?`<img src="${b.logo}" alt="Your logo">`:'<span class="muted">No logo</span>'}<label class="iv-file">Upload<input type="file" accept="image/png,image/jpeg" name="logoFile" hidden></label>${b.logo?'<button type="button" data-rmlogo>Remove</button>':''}</div></div>
  ${field('How clients pay you',`<textarea name="payment" rows="3" maxlength="1500" placeholder="e.g. Bank transfer to ... / PayPal: you@email.com / e-Transfer to ...">${esc(b.payment||'')}</textarea>`,'full')}
  ${field('Default currency',`<select name="currency">${CURRENCIES.map(c=>`<option${c===b.currency?' selected':''}>${c}</option>`).join('')}</select>`)}${field('Default tax %',inp('taxRate',b.taxRate??'','type="number" min="0" max="100" step="0.01" placeholder="0"'))}${field('Tax name',inp('taxName',b.taxName||'Tax','maxlength="30" placeholder="Tax, VAT, GST, HST…"'))}${field('Payment due after (days)',inp('dueDays',b.dueDays,'type="number" min="0" max="365"'))}${field('Invoice number prefix',inp('prefix',b.prefix,'maxlength="12"'))}${field('Next invoice number',inp('nextNumber',b.nextNumber,'type="number" min="1" max="999999"'))}
  ${field('Default notes (optional)',`<textarea name="notes" rows="2" maxlength="1500" placeholder="e.g. Thank you for your business!">${esc(b.notes||'')}</textarea>`,'full')}</div>
  <div class="dialogfoot">${ro?'<p class="muted">You’re a Viewer, so you can’t change these.</p>':'<button type="submit" class="dark">Save business details</button>'}</div></form>`;
  const f=d.querySelector('form');let logo=b.logo||'';d.querySelector('.close').onclick=()=>d.close();if(ro)f.querySelectorAll('input,textarea,select').forEach(e=>e.disabled=true);
  d.querySelector('[data-rmlogo]')?.addEventListener('click',()=>{logo='';d.querySelector('.iv-logo img')?.remove()});
  f.logoFile.onchange=async()=>{const file=f.logoFile.files[0];if(!file)return;try{logo=await shrink(file);let img=d.querySelector('.iv-logo img');if(!img){img=document.createElement('img');d.querySelector('.iv-logo').prepend(img);d.querySelector('.iv-logo .muted')?.remove()}img.src=logo}catch{toast('Couldn’t read that image. Try a PNG or JPG.')}};
  f.onsubmit=e=>{e.preventDefault();if(ro)return;const v=Object.fromEntries(new FormData(f));Object.assign(b,{name:text(v.name.trim(),120),contact:text(v.contact,120),email:text(v.email,200),phone:text(v.phone,40),address:text(v.address,400),taxId:text(v.taxId,60),payment:text(v.payment,1500),currency:CURRENCIES.includes(v.currency)?v.currency:'USD',taxRate:v.taxRate===''?'':Math.min(Math.max(num(v.taxRate),0),100),taxName:text(v.taxName||'Tax',30),dueDays:Math.min(Math.max(Math.round(num(v.dueDays)),0),365),prefix:text(v.prefix,12),nextNumber:Math.max(1,Math.round(num(v.nextNumber))||1),notes:text(v.notes,1500),logo});
   save();d.close();toast('Business details saved.');if(view==='invoices')render();if(after)after()};
  d.showModal()}
 function shrink(file){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const img=new Image();img.onerror=rej;img.onload=()=>{const s=Math.min(1,320/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*s);cv.height=Math.round(img.height*s);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);let out=cv.toDataURL('image/png');if(out.length>200000)out=cv.toDataURL('image/jpeg',.85);res(out)};img.src=r.result};r.readAsDataURL(file)})}

 /* ---------- Clients ---------- */
 function openClients(pickFor){
  const d=dialog('ivClients'),list=data().clients,ro=!canEdit();
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">INVOICING</p><h2>Clients</h2></div><button type="button" class="close" aria-label="Close">×</button></div><p class="muted">Who you bill. These are separate from your brands, so you can bill one company for several brands, or skip clients you never invoice.</p>
  ${list.length?`<ul class="iv-clients">${list.map(c=>`<li><span class="iv-av" aria-hidden="true">${esc((c.name||'?').trim().slice(0,1).toUpperCase())}</span><span><b>${esc(c.name)}</b><small>${esc([c.contact,c.email].filter(Boolean).join(' · ')||'No contact details yet')}</small></span>${ro?'':`<button type="button" data-edit="${esc(c.id)}">Edit</button>`}</li>`).join('')}</ul>`:'<div class="iv-empty sm"><p>No clients yet. Add the first person or company you bill.</p></div>'}
  ${ro?'':'<div class="dialogfoot"><button type="button" class="dark" data-add>Add client</button></div>'}`;
  d.querySelector('.close').onclick=()=>d.close();d.querySelector('[data-add]')?.addEventListener('click',()=>editClient(null,pickFor));
  d.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editClient(b.dataset.edit,pickFor));
  if(!d.open)d.showModal()}
 function editClient(id,pickFor){
  const all=data().clients,c=all.find(x=>x.id===id)||{},d=dialog('ivClient');
  d.innerHTML=`<form><div class="dialoghead"><div><p class="eyebrow">INVOICING</p><h2>${id?'Edit client':'New client'}</h2></div><button type="button" class="close" aria-label="Close">×</button></div>
  ${state.clients.length?`<div class="iv-frombrand"><span>Fill in from a brand:</span><select data-brand aria-label="Fill in from a brand"><option value="">Choose a brand…</option>${state.clients.map(b=>`<option value="${esc(b.id)}"${c.brandId===b.id?' selected':''}>${esc(b.name)}</option>`).join('')}</select></div>`:''}
  <div class="fieldgrid">${field('Client or company name',inp('name',c.name,'maxlength="120" required'))}${field('Contact person',inp('contact',c.contact,'maxlength="120"'))}${field('Email',inp('email',c.email,'type="email" maxlength="200"'))}${field('Phone',inp('phone',c.phone,'type="tel" maxlength="40"'))}${field('Billing address',`<textarea name="address" rows="3" maxlength="400">${esc(c.address||'')}</textarea>`,'full')}${field('Tax / VAT number (optional)',inp('taxId',c.taxId,'maxlength="60"'))}</div>
  <div class="dialogfoot">${id?'<button type="button" class="danger" data-del>Delete client</button>':''}<button type="submit" class="dark">Save client</button></div></form>`;
  const f=d.querySelector('form');d.querySelector('.close').onclick=()=>d.close();
  d.querySelector('[data-brand]')?.addEventListener('change',e=>{const b=state.clients.find(x=>x.id===e.target.value);if(b&&!f.name.value.trim())f.name.value=b.name;f.dataset.brand=e.target.value});
  d.querySelector('[data-del]')?.addEventListener('click',async()=>{const used=data().invoices.some(x=>x.clientId===id);if(!await askDelete(`Delete “${c.name}”?`,used?'Invoices already made for this client keep their details.':'This removes the client from your list.'))return;data().invoices.forEach(x=>{if(x.clientId===id)x.clientName=c.name});data().clients=all.filter(x=>x.id!==id);save();d.close();openClients(pickFor)});
  f.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f)),obj={id:c.id||uid(),name:text(v.name.trim(),120),contact:text(v.contact,120),email:text(v.email,200),phone:text(v.phone,40),address:text(v.address,400),taxId:text(v.taxId,60),brandId:f.dataset.brand??c.brandId??''};
   if(id)Object.assign(c,obj);else all.push(obj);save();d.close();toast('Client saved.');if(pickFor){q('#ivClients')?.close();pickFor(obj.id)}else openClients()};
  d.showModal();f.name.focus()}

 /* ---------- Invoice editor ---------- */
 function create(){if(!canEdit())return;const d=data(),b=d.business;
  const x={id:uid(),number:'',clientId:d.clients[0]?.id||'',status:'draft',issueDate:today(),dueDate:addDays(today(),b.dueDays??14),currency:b.currency||'USD',items:[{id:uid(),desc:'',qty:1,rate:''}],discount:'',discountType:'percent',taxRate:b.taxRate??'',taxName:b.taxName||'Tax',notes:b.notes||'',payment:b.payment||'',createdAt:new Date().toISOString(),isNew:true};
  openInvoice(x)}
 function openInvoice(idOrInv){
  const d=data(),orig=typeof idOrInv==='string'?d.invoices.find(x=>x.id===idOrInv):idOrInv;if(!orig)return;
  const x=structuredClone(orig),ro=!canEdit(),dlg=dialog('ivEditor','iv-wide');let dirty=false;
  const draw=()=>{
   const st=statusOf(x),t=totals(x);
   dlg.innerHTML=`<form novalidate><div class="dialoghead"><div><p class="eyebrow">INVOICE ${esc(x.number||numberFor(d.business.nextNumber))}</p><h2>${x.isNew?'New invoice':'Edit invoice'} <span class="iv-st ${st}">${STATUS[st]}</span></h2></div><button type="button" class="close" aria-label="Close">×</button></div>
   ${x.isNew?'':`<div class="iv-statusbar">${st==='draft'?'<button type="button" data-st="sent">Mark as sent</button>':''}${st!=='paid'?'<button type="button" data-st="paid" class="ok">Mark as paid</button>':'<span>Paid '+esc(D.date(x.paidAt?.slice(0,10)))+'</span><button type="button" data-st="sent">Mark as unpaid</button>'}${st!=='draft'&&st!=='paid'?'<button type="button" data-st="draft">Back to draft</button>':''}</div>`}
   <div class="fieldgrid iv-top">
    <label class="field">Bill to<span class="iv-pick"><select name="clientId" required><option value="">Choose a client…</option>${d.clients.map(c=>`<option value="${esc(c.id)}"${c.id===x.clientId?' selected':''}>${esc(c.name)}</option>`).join('')}</select><button type="button" data-newclient>+ New</button></span></label>
    ${field('Invoice number',inp('number',x.number||numberFor(d.business.nextNumber),'maxlength="40"'))}
    ${field('Issue date',inp('issueDate',x.issueDate,'type="date"'))}${field('Due date',inp('dueDate',x.dueDate,'type="date"'))}
    ${field('Currency',`<select name="currency">${CURRENCIES.map(c=>`<option${c===x.currency?' selected':''}>${c}</option>`).join('')}</select>`)}
   </div>
   <div class="iv-items"><div class="iv-ihead"><span>Description</span><span>Qty</span><span>Rate</span><span>Amount</span><span></span></div>
   ${x.items.map((i,k)=>`<div class="iv-item" data-k="${k}"><textarea name="desc" rows="${Math.min(5,String(i.desc||'').split('\n').length+(String(i.desc||'').length>60?1:0))}" maxlength="500" placeholder="e.g. 4 Instagram reels · March" aria-label="Description">${esc(i.desc)}</textarea><input name="qty" type="number" min="0" step="any" value="${esc(i.qty)}" placeholder="Qty" aria-label="Quantity"><input name="rate" type="number" min="0" step="any" value="${esc(i.rate)}" placeholder="0.00" aria-label="Rate"><span class="iv-am">${esc(D.money(t.items[k].amount,x.currency))}</span><button type="button" class="iv-rm" data-rm="${k}" aria-label="Remove line">×</button></div>`).join('')}
   <div class="iv-addrow"><button type="button" data-addline>+ Add line</button><button type="button" data-fromcontent>+ Add from content cards</button></div></div>
   <div class="iv-bottom"><div class="fieldgrid">
    <label class="field">Discount<span class="iv-pick"><input name="discount" type="number" min="0" step="any" value="${esc(x.discount)}" placeholder="0"><select name="discountType" aria-label="Discount type"><option value="percent"${x.discountType!=='amount'?' selected':''}>%</option><option value="amount"${x.discountType==='amount'?' selected':''}>${esc(x.currency)}</option></select></span></label>
    <label class="field">Tax<span class="iv-pick"><input name="taxName" value="${esc(x.taxName||'Tax')}" maxlength="30" aria-label="Tax name" class="iv-taxname"><input name="taxRate" type="number" min="0" max="100" step="any" value="${esc(x.taxRate)}" placeholder="0" aria-label="Tax percent"><em>%</em></span></label>
    ${field('How to pay',`<textarea name="payment" rows="2" maxlength="1500">${esc(x.payment||'')}</textarea>`,'full')}${field('Notes',`<textarea name="notes" rows="2" maxlength="1500" placeholder="Optional">${esc(x.notes||'')}</textarea>`,'full')}
   </div><div class="iv-totals"><span>Subtotal</span><b>${esc(D.money(t.subtotal,x.currency))}</b>${t.discount?`<span>Discount</span><b>−${esc(D.money(t.discount,x.currency))}</b>`:''}${t.tax?`<span>${esc(x.taxName||'Tax')}</span><b>${esc(D.money(t.tax,x.currency))}</b>`:''}<span class="tot">Total</span><b class="tot">${esc(D.money(t.total,x.currency))}</b></div></div>
   <div class="dialogfoot iv-foot">${x.isNew||ro?'':'<button type="button" class="danger" data-delete>Delete</button><button type="button" data-dup>Duplicate</button>'}<span class="sp"></span><button type="button" data-preview>Preview &amp; PDF</button>${ro?'':'<button type="submit" class="dark">Save invoice</button>'}</div></form>`;
   wire()};
  const read=()=>{const f=dlg.querySelector('form');['clientId','number','issueDate','dueDate','currency','discount','discountType','taxName','taxRate','payment','notes'].forEach(k=>{if(f.elements[k])x[k]=f.elements[k].value});
   x.items=[...dlg.querySelectorAll('.iv-item')].map((r,k)=>({id:x.items[k]?.id||uid(),desc:r.querySelector('[name=desc]').value,qty:r.querySelector('[name=qty]').value,rate:r.querySelector('[name=rate]').value}))};
  const refreshTotals=()=>{read();const t=totals(x);dlg.querySelectorAll('.iv-item').forEach((r,k)=>r.querySelector('.iv-am').textContent=D.money(t.items[k].amount,x.currency));const tb=dlg.querySelector('.iv-totals');tb.innerHTML=`<span>Subtotal</span><b>${esc(D.money(t.subtotal,x.currency))}</b>${t.discount?`<span>Discount</span><b>−${esc(D.money(t.discount,x.currency))}</b>`:''}${t.tax?`<span>${esc(x.taxName||'Tax')}</span><b>${esc(D.money(t.tax,x.currency))}</b>`:''}<span class="tot">Total</span><b class="tot">${esc(D.money(t.total,x.currency))}</b>`};
  const commit=(msg)=>{read();if(!x.clientId){toast('Choose who to bill first.');dlg.querySelector('[name=clientId]')?.focus();return false}
   const b=d.business;if(x.isNew){delete x.isNew;if(!x.number)x.number=numberFor(b.nextNumber);if(x.number===numberFor(b.nextNumber))b.nextNumber++;d.invoices.push(x)}else{const k=d.invoices.findIndex(i=>i.id===x.id);if(k<0)d.invoices.push(x);else d.invoices[k]=x}
   x.updatedAt=new Date().toISOString();save();dirty=false;if(x.share?.linkId)pushShare(x,true);if(view==='invoices')render();if(msg)toast(msg);return true};
  function wire(){
   const f=dlg.querySelector('form');if(ro)f.querySelectorAll('input,textarea,select,[data-addline],[data-fromcontent],[data-rm],[data-newclient],[data-st]').forEach(e=>e.disabled=true);
   dlg.querySelector('.close').onclick=()=>close();
   f.oninput=e=>{dirty=true;if(e.target.matches('[name=qty],[name=rate],[name=discount],[name=taxRate],[name=discountType]'))refreshTotals()};
   f.onchange=e=>{if(e.target.name==='currency'||e.target.name==='discountType'){read();draw()}};
   dlg.querySelectorAll('.iv-item textarea').forEach(a=>{const fit=()=>{a.style.height='auto';a.style.height=a.scrollHeight+'px'};a.addEventListener('input',fit);requestAnimationFrame(fit)});
   dlg.querySelector('[data-addline]').onclick=()=>{read();x.items.push({id:uid(),desc:'',qty:1,rate:''});dirty=true;draw();dlg.querySelector('.iv-item:last-of-type textarea')?.focus()};
   dlg.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{read();x.items.splice(+b.dataset.rm,1);if(!x.items.length)x.items.push({id:uid(),desc:'',qty:1,rate:''});dirty=true;draw()});
   dlg.querySelector('[data-newclient]').onclick=()=>{read();editClient(null,id=>{x.clientId=id;dirty=true;draw()})};
   dlg.querySelector('[data-fromcontent]').onclick=()=>{read();pickContent(x,lines=>{x.items=x.items.filter(i=>String(i.desc).trim()||num(i.rate));x.items.push(...lines);dirty=true;draw()})};
   dlg.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{const s=b.dataset.st;x.status=s;if(s==='paid')x.paidAt=new Date().toISOString();else delete x.paidAt;if(s==='sent'&&!x.sentAt)x.sentAt=new Date().toISOString();if(commit(s==='paid'?'Marked as paid. Nice!':s==='sent'?'Marked as sent.':'Moved back to draft.'))draw()});
   dlg.querySelector('[data-delete]')?.addEventListener('click',async()=>{if(!await askDelete(`Delete invoice ${x.number}?`,'It will be removed for good. Any share link for it stops working.'))return;if(x.share?.linkId)window.PlannerCloud?.rpc('planner_invoice_revoke',{p_link:x.share.linkId}).catch(()=>{});d.invoices=d.invoices.filter(i=>i.id!==x.id);save();dlg.close();render();toast('Invoice deleted.')});
   dlg.querySelector('[data-dup]')?.addEventListener('click',()=>{read();const b=d.business,copy={...structuredClone(x),id:uid(),number:'',status:'draft',issueDate:today(),dueDate:addDays(today(),b.dueDays??14),isNew:true,createdAt:new Date().toISOString()};delete copy.paidAt;delete copy.sentAt;delete copy.share;copy.items=copy.items.map(i=>({...i,id:uid()}));dlg.close();openInvoice(copy);toast('Copied. Change what you need and save.')});
   dlg.querySelector('[data-preview]').onclick=()=>{read();if(!ro&&(dirty||x.isNew)){if(!commit())return;draw()}preview(x.id)};
   f.onsubmit=e=>{e.preventDefault();if(ro)return;if(commit('Invoice saved.'))dlg.close()}}
  async function close(){if(dirty&&!ro){const keep=await askDelete('Discard changes?','Your changes to this invoice haven’t been saved.');if(!keep)return}dlg.close()}
  dlg.oncancel=e=>{e.preventDefault();close()};
  draw();if(!dlg.open)dlg.showModal()}

 /* Pick content cards to bill for */
 function pickContent(x,done){
  const d=dialog('ivPick'),cl=data().clients.find(c=>c.id===x.clientId);let brand=cl?.brandId&&state.clients.some(b=>b.id===cl.brandId)?cl.brandId:clientId,mon=(x.issueDate||today()).slice(0,7);
  if(typeof month==='string'&&/^\d{4}-\d{2}$/.test(month))mon=month;
  const draw=()=>{const list=state.items.filter(i=>i.clientId===brand&&i.month===mon);
   d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">INVOICE</p><h2>Add from content cards</h2></div><button type="button" class="close" aria-label="Close">×</button></div>
   <div class="fieldgrid">${field('Brand',`<select data-b>${state.clients.map(b=>`<option value="${esc(b.id)}"${b.id===brand?' selected':''}>${esc(b.name)}</option>`).join('')}</select>`)}${field('Month',`<input type="month" data-m value="${esc(mon)}">`)}</div>
   ${list.length?`<label class="iv-group"><input type="checkbox" data-group checked> Group the same type into one line, like “4 Reels”</label><div class="move-list iv-picklist">${list.map(i=>`<label><input type="checkbox" value="${esc(i.id)}" checked><span><b>${esc(i.title||'Untitled')}</b><small>${esc(typeLabel(i.type))}${i.status?' · '+esc(i.status):''}</small></span></label>`).join('')}</div>`:'<div class="iv-empty sm"><p>No content cards for this brand and month.</p></div>'}
   <div class="dialogfoot"><button type="button" class="dark" data-ok ${list.length?'':'disabled'}>Add to invoice</button></div>`;
   d.querySelector('.close').onclick=()=>d.close();d.querySelector('[data-b]').onchange=e=>{brand=e.target.value;draw()};d.querySelector('[data-m]').onchange=e=>{if(e.target.value){mon=e.target.value;draw()}};
   d.querySelector('[data-ok]').onclick=()=>{const ids=[...d.querySelectorAll('.iv-picklist input:checked')].map(i=>i.value),picked=list.filter(i=>ids.includes(i.id));if(!picked.length){toast('Pick at least one card.');return}
    const bName=state.clients.find(b=>b.id===brand)?.name||'',mName=new Date(mon+'-15T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});let lines;
    if(d.querySelector('[data-group]')?.checked){const g={};picked.forEach(i=>{(g[i.type]=g[i.type]||[]).push(i)});lines=Object.entries(g).map(([t,arr])=>({id:uid(),desc:`${arr.length===1?typeLabel(t):typePlural(t)} · ${bName} · ${mName}\n${arr.map(i=>i.title||'Untitled').join(', ')}`,qty:arr.length,rate:''}))}
    else lines=picked.map(i=>({id:uid(),desc:`${typeLabel(i.type)}: ${i.title||'Untitled'} · ${bName}`,qty:1,rate:''}));
    d.close();done(lines);toast('Added. Fill in your rates.')}};
  draw();d.showModal()}

 /* ---------- Preview, print, share ---------- */
 function preview(id){
  const x=data().invoices.find(i=>i.id===id);if(!x)return;const s=snapshot(x),d=dialog('ivPreview','iv-wide'),ro=!canEdit(),cloud=!!window.PlannerCloud?.workspaceId?.();
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">INVOICE ${esc(x.number)}</p><h2>Preview</h2></div><button type="button" class="close" aria-label="Close">×</button></div>
  <div class="iv-paper"><iframe title="Invoice preview" sandbox="allow-same-origin allow-modals"></iframe></div>
  <div class="iv-share" ${cloud&&!ro?'':'hidden'}>${x.share?.token?`<div class="iv-link"><input readonly value="${esc(link(x.share.token))}" aria-label="Invoice link"><button type="button" data-copy>Copy link</button><button type="button" data-revoke class="danger">Stop sharing</button></div><p class="muted">Your client opens this link on any device, without an account. It updates when you save changes.</p>`:'<p class="muted">Share a link your client can open on any device, without an account.</p>'}</div>
  <div class="dialogfoot"><span class="sp"></span>${cloud&&!ro&&!x.share?.token?'<button type="button" data-share>Create share link</button>':''}<button type="button" class="dark" data-print>Print / Save PDF</button></div>`;
  const fr=d.querySelector('iframe');fr.srcdoc=D.page(s);fr.onload=()=>{try{fr.style.height=Math.max(500,fr.contentDocument.documentElement.scrollHeight+10)+'px'}catch{}};
  d.querySelector('.close').onclick=()=>d.close();
  d.querySelector('[data-print]').onclick=()=>{try{const w=fr.contentWindow;w.focus();w.print()}catch{const w=window.open('','_blank');if(!w){toast('Allow pop-ups to print.');return}w.document.write(D.page(s));w.document.close();w.focus();w.print()}};
  d.querySelector('[data-share]')?.addEventListener('click',async e=>{e.target.disabled=true;e.target.textContent='Creating…';try{await createShare(x);preview(id)}catch(err){e.target.disabled=false;e.target.textContent='Create share link';toast(shareError(err))}});
  d.querySelector('[data-copy]')?.addEventListener('click',()=>{const v=d.querySelector('.iv-link input');v.select();navigator.clipboard?.writeText(v.value).then(()=>toast('Link copied.'),()=>toast('Select the link and copy it.'))});
  d.querySelector('[data-revoke]')?.addEventListener('click',async()=>{if(!await askDelete('Stop sharing this invoice?','The link stops working right away. You can make a new one later.'))return;try{await window.PlannerCloud.rpc('planner_invoice_revoke',{p_link:x.share.linkId})}catch{}delete x.share;save();preview(id);toast('Link turned off.')});
  if(!d.open)d.showModal()}
 const link=token=>new URL('invoice.html#t='+token,location.href).href;
 const shareError=err=>/could not find the function|does not exist|PGRST202/i.test(err?.message||'')?'Invoice links aren’t switched on yet. Run supabase/invoice-links.sql in Supabase first.':(err?.message||'Couldn’t create the link.');
 async function createShare(x){const cloud=window.PlannerCloud;if(!cloud?.workspaceId())throw Error('Sign in to share invoices.');
  const {data:res,error}=await cloud.rpc('planner_invoice_share',{p_workspace:cloud.workspaceId(),p_invoice:x.id,p_snapshot:snapshot(x)});if(error)throw error;const row=Array.isArray(res)?res[0]:res;if(!row?.token)throw Error('Couldn’t create the link.');
  x.share={linkId:row.link_id,token:row.token};if(x.status==='draft'){x.status='sent';x.sentAt=new Date().toISOString()}save();if(view==='invoices')render();toast('Share link ready. Marked as sent.')}
 async function pushShare(x,quiet){try{const {error}=await window.PlannerCloud.rpc('planner_invoice_update',{p_link:x.share.linkId,p_snapshot:snapshot(x)});if(error)throw error}catch(err){if(!quiet)toast(shareError(err));else toast('Saved, but the shared link didn’t update: '+shareError(err))}}

 /* ---------- On/off ---------- */
 let restored=false;
 function setEnabled(on){const was=enabled;enabled=!!on;const nav=q('#invoicesNav'),lab=q('#moneyLabel');if(nav)nav.hidden=!enabled;if(lab)lab.hidden=!enabled;
  if(enabled&&!restored&&window.restoredView==='invoices'){restored=true;view='invoices'}
  if(!enabled&&view==='invoices')view='board';
  if(was!==enabled&&!document.body.classList.contains('cloud-locked'))window.render()}
 const orig=window.applyAccountPreferences;
 if(typeof orig==='function')window.applyAccountPreferences=function(prefs={},landing){setEnabled(prefs.invoices==='on');return orig.apply(this,arguments)};
 setEnabled(false);
 return {render,create,setEnabled,openBusiness,openClients,totals,snapshot,statusOf,get enabled(){return enabled}};
})();
