// Calendar page: every shoot day, edit-by date, publish date and deliverable due date on one month grid.
// Reads planner data only (no separate storage), so anything with a date shows up automatically.
(function(){
 'use strict';
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const DAY=/^\d{4}-\d{2}-\d{2}$/,pad=n=>String(n).padStart(2,'0');
 let scope='brand';try{scope=localStorage.getItem('sym-cal-scope')||'brand'}catch{}
 const KIND={shoot:'Shoot day',edit:'Edit by',publish:'Publish',due:'Due'};
 // Pure: events for a month ("YYYY-MM") from planner data. brandId null = all brands.
 function events(data,m,brandId){const brands=Object.fromEntries((data.clients||[]).map(c=>[c.id,c.name||'Brand'])),out=[];
  const ok=id=>brands[id]&&(!brandId||id===brandId);
  Object.entries(data.shoots||{}).forEach(([key,s])=>{const [b]=key.split('|');if(ok(b)&&DAY.test(s?.date||'')&&s.date.startsWith(m))out.push({kind:'shoot',date:s.date,time:s.time||'',brandId:b,brand:brands[b],key,title:s.location?'Shoot · '+s.location:'Shoot day'})});
  (data.items||[]).forEach(i=>{if(!ok(i.clientId))return;const base={brandId:i.clientId,brand:brands[i.clientId],id:i.id,type:i.type,title:i.title||'Untitled',status:i.status};
   if(DAY.test(i.editDate||'')&&i.editDate.startsWith(m))out.push({...base,kind:'edit',date:i.editDate});
   if(DAY.test(i.date||'')&&i.date.startsWith(m))out.push({...base,kind:'publish',date:i.date});
   if(DAY.test(i.dueDate||'')&&i.dueDate.startsWith(m)&&i.dueDate!==i.date)out.push({...base,kind:'due',date:i.dueDate})});
  const order={shoot:0,edit:1,publish:2,due:3};
  return out.sort((a,b)=>a.date.localeCompare(b.date)||order[a.kind]-order[b.kind]||(a.time||'').localeCompare(b.time||''))}
 function chip(e,all){const done=e.kind==='publish'&&e.status==='Published';
  return `<button type="button" class="cal-ev k-${e.kind}${e.type?' t-'+e.type.toLowerCase():''}${done?' done':''}" ${e.id?`data-cal-item="${h(e.id)}"`:`data-cal-shoot="${h(e.key)}"`} title="${h(KIND[e.kind]+': '+e.title+(all?' · '+e.brand:''))}"><span class="cal-k">${e.kind==='publish'?h(e.type||'Post'):KIND[e.kind]}${e.time?' '+h(e.time):''}</span><span class="cal-t">${h(e.title)}</span>${all?`<span class="cal-b">${h(e.brand)}</span>`:''}</button>`}
 function render(){
  const [y,mo]=month.split('-').map(Number),first=new Date(y,mo-1,1),days=new Date(y,mo,0).getDate(),lead=(first.getDay()+6)%7;
  const all=scope==='all',list=events(state,month,all?null:clientId),by={};list.forEach(e=>(by[e.date]??=[]).push(e));
  const t=new Date(),today=t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());
  const wk=Array.from({length:7},(_,k)=>new Date(2024,0,1+k).toLocaleDateString(undefined,{weekday:'short'}));
  const cells=[];for(let k=0;k<lead;k++)cells.push('<div class="cal-cell pad" aria-hidden="true"></div>');
  for(let d=1;d<=days;d++){const iso=month+'-'+pad(d),evs=by[iso]||[],more=evs.length>3?evs.length-3:0;
   cells.push(`<div class="cal-cell${iso===today?' today':''}${evs.length?' has':''}" data-cal-day="${iso}"><span class="cal-d">${d}</span><div class="cal-evs">${evs.slice(0,more?2:3).map(e=>chip(e,all)).join('')}${more?`<button type="button" class="cal-more" data-cal-dayopen="${iso}">+${more+1} more</button>`:''}</div></div>`)}
  while(cells.length%7)cells.push('<div class="cal-cell pad" aria-hidden="true"></div>');
  const counts={shoot:0,edit:0,publish:0,due:0};list.forEach(e=>counts[e.kind]++);
  const agenda=list.length?Object.keys(by).sort().map(iso=>{const dt=new Date(iso+'T12:00:00');return `<div class="cal-aday${iso===today?' today':''}"><div class="cal-adate"><b>${dt.getDate()}</b><span>${h(dt.toLocaleDateString(undefined,{weekday:'short'}))}</span></div><div class="cal-aevs">${by[iso].map(e=>chip(e,all)).join('')}</div></div>`}).join(''):'';
  $('#content').innerHTML=`<div class="cal-head">
    <div class="cal-legend">${['shoot','edit','publish','due'].map(k=>`<span class="lg k-${k}"><i></i>${KIND[k]} <b>${counts[k]}</b></span>`).join('')}</div>
    <div class="cal-scope" role="group" aria-label="Show"><button type="button" data-cal-scope="brand" aria-pressed="${!all}" class="${!all?'on':''}">${h(client().name)}</button><button type="button" data-cal-scope="all" aria-pressed="${all}" class="${all?'on':''}">All brands</button></div></div>
   <div class="cal-grid" role="grid" aria-label="${h(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))}">${wk.map(w=>`<div class="cal-wk" role="columnheader">${h(w)}</div>`).join('')}${cells.join('')}</div>
   <div class="cal-agenda">${agenda||'<p class="muted cal-empty">Nothing dated this month yet.</p>'}</div>
   ${list.length?'':`<div class="note cal-tip">Add a <b>publish date</b> or an <b>Edit by</b> date to any content brief, or set the <b>shoot date</b> on Shoot day, and it appears here automatically.</div>`}`;
  document.querySelectorAll('[data-cal-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.calScope;try{localStorage.setItem('sym-cal-scope',scope)}catch{}render()});
  const wire=root=>{
   root.querySelectorAll('[data-cal-item]').forEach(b=>b.onclick=()=>{const it=state.items.find(i=>i.id===b.dataset.calItem);if(!it)return;if(it.clientId!==clientId){clientId=it.clientId;save()}openItem(it.id)});
   root.querySelectorAll('[data-cal-shoot]').forEach(b=>b.onclick=()=>{const [bid,m]=b.dataset.calShoot.split('|');if(state.clients.some(c=>c.id===bid)){clientId=bid;month=m;save()}view='shoot';window.render()});
   root.querySelectorAll('[data-cal-dayopen]').forEach(b=>b.onclick=()=>{const cell=b.closest('.cal-cell'),box=cell.querySelector('.cal-evs');box.innerHTML=(by[b.dataset.calDayopen]||[]).map(x=>chip(x,all)).join('');cell.classList.add('expanded');wire(box)})};
  wire(document.getElementById('content'));
  document.querySelectorAll('.cal-cell[data-cal-day]').forEach(c=>c.ondblclick=e=>{if(e.target.closest('button'))return;openItem(null,{date:c.dataset.calDay,month})});
 }
 window.SympleCalendar={render,events};
})();

// Dark mode toggle (saved per device). The <head> script applies it before first paint.
(function(){const b=document.getElementById('themeToggle');if(!b)return;
 const paint=()=>{const on=document.documentElement.classList.contains('dark');b.setAttribute('aria-pressed',String(on));b.title=on?'Light mode':'Dark mode';b.querySelector('.tt-label').textContent=on?'Light mode':'Dark mode';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',on?'#161616':'#1F1B16')};
 b.addEventListener('click',()=>{const on=!document.documentElement.classList.contains('dark');document.documentElement.classList.toggle('dark',on);try{localStorage.setItem('sym-theme',on?'dark':'light')}catch{}paint()});
 paint()})();

// Desktop: Create content lives at the top of the left sidebar; phones keep the round + in the page header.
(function(){const btn=document.getElementById('newContent');if(!btn)return;const home=btn.parentNode,mq=matchMedia('(min-width:1025px)');
 const place=()=>{const aside=document.querySelector('body>aside');if(mq.matches&&aside){const nav=aside.querySelector('.nav-reveal');if(btn.parentNode!==aside||btn.nextElementSibling!==nav)aside.insertBefore(btn,nav);btn.classList.add('side-create')}else{if(btn.parentNode!==home)home.appendChild(btn);btn.classList.remove('side-create')}};
 mq.addEventListener?.('change',place);place();})();
