/* Renders one invoice from a plain snapshot. Used by the app (preview, print, PDF) and by the
   public invoice page (invoice.html). Everything is escaped; only PNG/JPEG data-URL logos are shown. */
window.SympleInvoiceDoc=(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const lines=v=>esc(v).replace(/\n/g,'<br>');
 const money=(n,cur)=>{const v=Number(n)||0;try{return new Intl.NumberFormat(undefined,{style:'currency',currency:cur||'USD'}).format(v)}catch{return (cur||'')+' '+v.toFixed(2)}};
 const date=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return '';return new Date(d+'T12:00:00').toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})};
 const qty=n=>{const v=Number(n)||0;return Number.isInteger(v)?String(v):v.toLocaleString(undefined,{maximumFractionDigits:2})};
 const logoOk=v=>/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v||'')&&String(v).length<=400000;
 const STATUS={draft:'Draft',sent:'Due',overdue:'Overdue',paid:'Paid'};
 const CSS=`.sinv{--ink:#1F1B16;--muted:#6f665a;--line:#EADFCB;--accent:#FF4D2E;font:14px/1.5 Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);background:#fff;max-width:820px;margin:0 auto;padding:44px 48px;box-sizing:border-box}
.sinv *{box-sizing:border-box}
.sinv-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;margin-bottom:34px}
.sinv-logo{max-height:64px;max-width:200px;display:block;margin-bottom:12px}
.sinv-biz b{font-size:17px;display:block;margin-bottom:2px}
.sinv-biz,.sinv-to{color:var(--muted);font-size:13px}
.sinv-biz b,.sinv-to b{color:var(--ink)}
.sinv-title{text-align:right}
.sinv-title h1{font:800 34px/1 'Bricolage Grotesque',Inter,system-ui,sans-serif;letter-spacing:-.02em;margin:0 0 8px}
.sinv-badge{display:inline-block;border-radius:999px;padding:3px 12px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:#F6F1E7;color:var(--muted)}
.sinv-badge.paid{background:#E6F0DF;color:#3F6B33}.sinv-badge.overdue{background:#FFE7E0;color:#C8361C}.sinv-badge.sent{background:#FFF3D6;color:#8A6411}
.sinv-meta{display:grid;grid-template-columns:1.3fr 1fr;gap:24px;margin-bottom:28px;padding:18px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.sinv-meta dl{display:grid;grid-template-columns:auto auto;gap:4px 18px;margin:0;justify-content:end}
.sinv-meta dt{color:var(--muted)}.sinv-meta dd{margin:0;font-weight:600;text-align:right}
.sinv-label{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
.sinv table{width:100%;border-collapse:collapse;margin-bottom:22px}
.sinv th{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:left;padding:0 0 10px;border-bottom:2px solid var(--ink)}
.sinv td{padding:12px 0;border-bottom:1px solid var(--line);vertical-align:top}
.sinv th.n,.sinv td.n{text-align:right;white-space:nowrap;padding-left:14px}
.sinv-sum{margin-left:auto;width:min(320px,100%);display:grid;grid-template-columns:1fr auto;gap:6px 18px}
.sinv-sum span:nth-child(odd){color:var(--muted)}.sinv-sum span:nth-child(even){text-align:right;font-weight:600}
.sinv-sum .tot{border-top:2px solid var(--ink);padding-top:10px;margin-top:4px;font-size:18px;font-weight:800!important;color:var(--ink)!important}
.sinv-foot{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:34px;font-size:13px}
.sinv-foot p{margin:0;color:var(--ink)}
.sinv-made{margin-top:40px;text-align:center;font-size:11px;color:#b3a891}
@media(max-width:620px){.sinv{padding:26px 20px}.sinv-top,.sinv-meta,.sinv-foot{grid-template-columns:1fr;display:grid}.sinv-title{text-align:left}.sinv-meta dl{justify-content:start}.sinv-meta dd{text-align:left}}
@media print{.sinv{padding:0;max-width:none}}`;
 function body(s){
  const b=s.business||{},c=s.client||{},cur=s.currency||'USD',st=s.status||'draft';
  const rows=(s.items||[]).map(i=>`<tr><td>${lines(i.desc||'')}</td><td class="n">${qty(i.qty)}</td><td class="n">${money(i.rate,cur)}</td><td class="n">${money(i.amount,cur)}</td></tr>`).join('');
  const biz=[b.contact,b.email,b.phone,b.address,b.taxId?('Tax ID: '+b.taxId):''].filter(Boolean).map(lines).join('<br>');
  const to=[c.contact,c.email,c.phone,c.address,c.taxId?('Tax ID: '+c.taxId):''].filter(Boolean).map(lines).join('<br>');
  return `<div class="sinv"><div class="sinv-top"><div class="sinv-biz">${logoOk(b.logo)?`<img class="sinv-logo" src="${b.logo}" alt="">`:''}<b>${esc(b.name||'Your business')}</b>${biz}</div>
<div class="sinv-title"><h1>Invoice</h1><span class="sinv-badge ${esc(st)}">${esc(STATUS[st]||'Draft')}</span></div></div>
<div class="sinv-meta"><div class="sinv-to"><p class="sinv-label">Bill to</p><b>${esc(c.name||'')}</b>${to?'<br>'+to:''}</div>
<dl><dt>Invoice no.</dt><dd>${esc(s.number||'')}</dd><dt>Issue date</dt><dd>${esc(date(s.issueDate))}</dd>${s.dueDate?`<dt>Due date</dt><dd>${esc(date(s.dueDate))}</dd>`:''}<dt>Amount due</dt><dd>${st==='paid'?money(0,cur):money(s.total,cur)}</dd></dl></div>
<table><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead><tbody>${rows||'<tr><td colspan="4">No items</td></tr>'}</tbody></table>
<div class="sinv-sum"><span>Subtotal</span><span>${money(s.subtotal,cur)}</span>${Number(s.discount)>0?`<span>${esc(s.discountLabel||'Discount')}</span><span>−${money(s.discount,cur)}</span>`:''}${Number(s.tax)>0?`<span>${esc(s.taxLabel||'Tax')}</span><span>${money(s.tax,cur)}</span>`:''}<span class="tot">Total (${esc(cur)})</span><span class="tot">${money(s.total,cur)}</span></div>
${(s.payment||s.notes)?`<div class="sinv-foot">${s.payment?`<div><p class="sinv-label">How to pay</p><p>${lines(s.payment)}</p></div>`:'<div></div>'}${s.notes?`<div><p class="sinv-label">Notes</p><p>${lines(s.notes)}</p></div>`:''}</div>`:''}
<p class="sinv-made">Made with Sympleshot</p></div>`}
 function page(s){return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${esc(s.number||'')}</title><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet"><style>body{margin:0;background:#fff}@page{margin:16mm}${CSS}</style></head><body>${body(s)}</body></html>`}
 return {css:CSS,body,page,money,date,esc};
})();
