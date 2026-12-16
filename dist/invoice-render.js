/* Renders one invoice from a plain snapshot. Used by the app (preview, print, PDF) and by the
   public invoice page (invoice.html). Everything is escaped; only PNG/JPEG data-URL logos are shown. */
window.SympleInvoiceDoc=(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const lines=v=>esc(v).replace(/\n/g,'<br>');
 const money=(n,cur)=>{const v=Number(n)||0;try{return new Intl.NumberFormat(undefined,{style:'currency',currency:cur||'USD'}).format(v)}catch{return (cur||'')+' '+v.toFixed(2)}};
 const date=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return '';return new Date(d+'T12:00:00').toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})};
 const qty=n=>{const v=Number(n)||0;return Number.isInteger(v)?String(v):v.toLocaleString(undefined,{maximumFractionDigits:2})};
 const logoOk=v=>/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v||'')&&String(v).length<=400000;
 const STATUS={draft:'Draft',sent:'Sent',overdue:'Overdue',paid:'Paid'};
 const CSS=`.sinv{--ink:#1F1B16;--muted:#666;--line:#E6E6E6;--soft:#fff;font:14px/1.5 Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);background:#fff;max-width:820px;margin:0 auto;padding:44px 48px 30px;box-sizing:border-box}
.sinv *{box-sizing:border-box}
.sinv-top{display:flex;justify-content:space-between;gap:28px;align-items:flex-start;margin-bottom:30px}
.sinv-logo{max-height:130px;max-width:320px;display:block}
.sinv-head{text-align:right;margin-left:auto;max-width:60%}
.sinv-head h1{font:800 36px/1 'Bricolage Grotesque',Inter,system-ui,sans-serif;letter-spacing:-.02em;margin:0 0 6px}
.sinv-summary{font-weight:600;margin:0 0 14px}
.sinv-biz{color:var(--muted);font-size:13px}.sinv-biz b{color:var(--ink);font-size:14px}
.sinv-mid{display:grid;grid-template-columns:1fr auto;gap:28px;padding:22px 0;border-top:1px solid var(--line);margin-bottom:22px}
.sinv-to{font-size:13px;color:var(--muted)}.sinv-to b{color:var(--ink);font-size:14px}
.sinv-label{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
.sinv-meta{display:grid;grid-template-columns:auto auto;gap:5px 18px;margin:0;align-content:start}
.sinv-meta dt{color:var(--muted);text-align:right;font-weight:600}.sinv-meta dd{margin:0;font-weight:600}
.sinv-meta .due{padding-top:6px;margin-top:4px;border-top:1px solid var(--line)}
.sinv-badge{display:inline-block;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:#fff;border:1px solid currentColor;color:var(--muted);margin-bottom:10px}
.sinv-badge.paid{color:#3F6B33}.sinv-badge.overdue{color:#C8361C}.sinv-badge.sent{color:#8A6411}
.sinv table{width:100%;border-collapse:collapse;margin-bottom:8px}
.sinv th{font-size:12px;font-weight:700;color:#fff;background:var(--ink);text-align:left;padding:9px 12px}
.sinv th:first-child{border-radius:8px 0 0 8px}.sinv th:last-child{border-radius:0 8px 8px 0}
.sinv td{padding:12px;border-bottom:1px solid var(--line);vertical-align:top}
.sinv td small{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.sinv th.n,.sinv td.n{text-align:right;white-space:nowrap}
.sinv-sum{margin-left:auto;width:min(340px,100%);display:grid;grid-template-columns:1fr auto;gap:7px 18px;padding:6px 12px 0}
.sinv-sum span:nth-child(odd){text-align:right;color:var(--muted)}.sinv-sum span:nth-child(even){text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.sinv-sum .tot{border-top:1px solid var(--line);padding-top:9px;font-weight:700!important;color:var(--ink)!important}
.sinv-sum .due{border-top:2px solid var(--ink);padding:9px 0;font-size:17px;font-weight:800!important;color:var(--ink)!important;margin-top:4px}
.sinv-sum .due:nth-child(odd){padding-left:12px;border-radius:8px 0 0 8px}.sinv-sum .due:nth-child(even){padding-right:12px;border-radius:0 8px 8px 0}
.sinv-foot{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:30px;font-size:13px}
.sinv-foot p{margin:0}
.sinv-footer{margin-top:34px;padding-top:16px;border-top:1px solid var(--line);text-align:center;font-size:12px;color:var(--muted)}
.sinv-made{margin-top:14px;text-align:center;font-size:10px;color:#bbb}
@media(max-width:620px){.sinv{padding:26px 18px}.sinv-top{flex-direction:column}.sinv-head{text-align:left;max-width:none;margin-left:0}.sinv-mid,.sinv-foot{grid-template-columns:1fr}.sinv-meta dt{text-align:left}.sinv th,.sinv td{padding:9px 6px}}
@media print{.sinv{padding:14mm 14mm 10mm;max-width:none}.sinv th{-webkit-print-color-adjust:exact;print-color-adjust:exact}.sinv-sum .due,.sinv-meta .due{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
 function body(s){
  const b=s.business||{},c=s.client||{},cur=s.currency||'USD',st=s.status||'draft',due=st==='paid'?0:s.total;
  const rows=(s.items||[]).map(i=>{const name=i.name||'',desc=i.desc||'';return `<tr><td>${name?`<b>${esc(name)}</b>${desc?`<small>${lines(desc)}</small>`:''}`:lines(desc)}</td><td class="n">${qty(i.qty)}</td><td class="n">${money(i.rate,cur)}</td><td class="n">${money(i.amount,cur)}</td></tr>`}).join('');
  const biz=[b.contact,b.address,b.phone?'Phone: '+b.phone:'',b.email,b.website,b.taxId?('Tax ID: '+b.taxId):''].filter(Boolean).map(lines).join('<br>');
  const to=[c.contact,c.address,c.phone,c.email,c.taxId?('Tax ID: '+c.taxId):''].filter(Boolean).map(lines).join('<br>');
  return `<div class="sinv"><div class="sinv-top"><div>${logoOk(b.logo)?`<img class="sinv-logo" src="${b.logo}" alt="">`:''}</div>
<div class="sinv-head"><h1>${esc(s.title||'Invoice')}</h1>${s.summary?`<p class="sinv-summary">${esc(s.summary)}</p>`:''}<div class="sinv-biz"><b>${esc(b.name||'')}</b>${biz?'<br>'+biz:''}</div></div></div>
<div class="sinv-mid"><div class="sinv-to"><p class="sinv-label">Bill to</p><b>${esc(c.name||'')}</b>${to?'<br>'+to:''}</div>
<div>${st!=='draft'?`<div style="text-align:right"><span class="sinv-badge ${esc(st)}">${esc(STATUS[st]||'')}</span></div>`:''}<dl class="sinv-meta"><dt>Invoice number:</dt><dd>${esc(s.number||'')}</dd>${s.po?`<dt>P.O./S.O. number:</dt><dd>${esc(s.po)}</dd>`:''}<dt>Invoice date:</dt><dd>${esc(date(s.issueDate))}</dd>${s.dueDate?`<dt>Payment due:</dt><dd>${esc(date(s.dueDate))}</dd>`:''}<dt class="due">Amount due (${esc(cur)}):</dt><dd class="due">${money(due,cur)}</dd></dl></div></div>
<table><thead><tr><th>Items</th><th class="n">Quantity</th><th class="n">Price</th><th class="n">Amount</th></tr></thead><tbody>${rows||'<tr><td colspan="4">No items</td></tr>'}</tbody></table>
<div class="sinv-sum"><span>Subtotal:</span><span>${money(s.subtotal,cur)}</span>${Number(s.discount)>0?`<span>${esc(s.discountLabel||'Discount')}:</span><span>−${money(s.discount,cur)}</span>`:''}${Number(s.tax)>0?`<span>${esc(s.taxLabel||'Tax')}:</span><span>${money(s.tax,cur)}</span>`:''}<span class="tot">Total:</span><span class="tot">${money(s.total,cur)}</span>${st==='paid'?`<span>Paid:</span><span>−${money(s.total,cur)}</span>`:''}<span class="due">Amount Due (${esc(cur)}):</span><span class="due">${money(due,cur)}</span></div>
${(s.notes||s.payment)?`<div class="sinv-foot">${s.notes?`<div><p class="sinv-label">Notes / Terms</p><p>${lines(s.notes)}</p></div>`:'<div></div>'}${s.payment?`<div><p class="sinv-label">How to pay</p><p>${lines(s.payment)}</p></div>`:''}</div>`:''}
${s.footer?`<div class="sinv-footer">${lines(s.footer)}</div>`:''}<p class="sinv-made">Made with Sympleshot</p></div>`}
 function page(s){return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(s.business?.name?s.business.name+' invoice '+(s.number||''):'Invoice '+(s.number||''))}</title><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet"><style>body{margin:0;background:#fff}@page{margin:0}${CSS}</style></head><body>${body(s)}</body></html>`}
 return {css:CSS,body,page,money,date,esc};
})();
