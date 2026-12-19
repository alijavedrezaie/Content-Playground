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
   const wkend=((lead+d-1)%7)>4;cells.push(`<div class="cal-cell${iso===today?' today':iso<today?' past':''}${wkend?' wkend':''}${evs.length?' has':''}" data-cal-day="${iso}"><div class="cal-top"><button type="button" class="cal-add" data-cal-add="${iso}" aria-label="Add something on ${h(new Date(y,mo-1,d).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}))}" aria-haspopup="menu">+</button><span class="cal-d">${d}</span></div><div class="cal-evs">${evs.slice(0,more?2:3).map(e=>chip(e,all)).join('')}${more?`<button type="button" class="cal-more" data-cal-dayopen="${iso}">+${more+1} more</button>`:''}</div></div>`)}
  while(cells.length%7)cells.push('<div class="cal-cell pad" aria-hidden="true"></div>');
  const counts={shoot:0,edit:0,publish:0,due:0};list.forEach(e=>counts[e.kind]++);
  const agenda=list.length?Object.keys(by).sort().map(iso=>{const dt=new Date(iso+'T12:00:00');return `<div class="cal-aday${iso===today?' today':''}"><div class="cal-adate"><b>${dt.getDate()}</b><span>${h(dt.toLocaleDateString(undefined,{weekday:'short'}))}</span></div><div class="cal-aevs">${by[iso].map(e=>chip(e,all)).join('')}</div></div>`}).join(''):'';
  $('#content').innerHTML=`<div class="cal-wrap${window.SympleSchedule?.closed()?' sched-closed':''}">${window.SympleSchedule?SympleSchedule.panel(all):''}<div class="cal-main"><div class="cal-head">
    <div class="cal-legend">${['shoot','edit','publish','due'].map(k=>`<span class="lg k-${k}"><i></i>${KIND[k]} <b>${counts[k]}</b></span>`).join('')}</div>
    <div class="cal-scope" role="group" aria-label="Show"><button type="button" data-cal-scope="brand" aria-pressed="${!all}" class="${!all?'on':''}">${h(client().name)}</button><button type="button" data-cal-scope="all" aria-pressed="${all}" class="${all?'on':''}">All brands</button></div></div>
   <div class="cal-grid" role="grid" aria-label="${h(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))}">${wk.map(w=>`<div class="cal-wk" role="columnheader">${h(w)}</div>`).join('')}${cells.join('')}</div>
   <div class="cal-agenda">${agenda||'<p class="muted cal-empty">Nothing dated this month yet.</p>'}</div>
   ${list.length?'':`<div class="note cal-tip">Add a <b>publish date</b> or an <b>Edit by</b> date to any content brief, or set the <b>shoot date</b> on Shoot day, and it appears here automatically.</div>`}</div></div>`;window.SympleSchedule?.wire(all);
  document.querySelectorAll('[data-cal-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.calScope;try{localStorage.setItem('sym-cal-scope',scope)}catch{}render()});
  const wire=root=>{
   root.querySelectorAll('[data-cal-item]').forEach(b=>b.onclick=()=>{const it=state.items.find(i=>i.id===b.dataset.calItem);if(!it)return;if(it.clientId!==clientId){clientId=it.clientId;save()}openItem(it.id)});
   root.querySelectorAll('[data-cal-shoot]').forEach(b=>b.onclick=()=>{const [bid,m]=b.dataset.calShoot.split('|');if(state.clients.some(c=>c.id===bid)){clientId=bid;month=m;save()}view='shoot';window.render()});
   root.querySelectorAll('[data-cal-dayopen]').forEach(b=>b.onclick=()=>{const cell=b.closest('.cal-cell'),box=cell.querySelector('.cal-evs');box.innerHTML=(by[b.dataset.calDayopen]||[]).map(x=>chip(x,all)).join('');cell.classList.add('expanded');wire(box)})};
  wire(document.getElementById('content'));
  const closeMenu=()=>document.querySelector('.cal-menu')?.remove();
  document.querySelectorAll('[data-cal-add]').forEach(b=>b.onclick=e=>{e.stopPropagation();const open=b.parentNode.querySelector('.cal-menu');closeMenu();if(open)return;
   const iso=b.dataset.calAdd,key=clientId+'|'+month,cur=state.shoots?.[key]?.date;
   const m=document.createElement('div');m.className='cal-menu';m.setAttribute('role','menu');
   m.innerHTML=`<p>${h(new Date(iso+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))}</p>${['Reel','Carousel','Post','YouTube','Other'].map(t=>`<button type="button" role="menuitem" data-new="${t}"><i class="t-dot t-${t.toLowerCase()}"></i>${t==='YouTube'?'YouTube video':t}</button>`).join('')}<button type="button" role="menuitem" data-shoot><i class="t-dot t-shoot"></i>${cur&&cur!==iso?'Move shoot day here':cur===iso?'Open shoot day':'Shoot day'}</button>`;
   b.parentNode.appendChild(m);m.querySelector('button').focus();
   m.querySelectorAll('[data-new]').forEach(x=>x.onclick=()=>{closeMenu();openItem(null,{type:x.dataset.new,date:iso,month,clientId})});
   m.querySelector('[data-shoot]').onclick=()=>{closeMenu();state.shoots=state.shoots||{};state.shoots[key]={...(state.shoots[key]||{}),date:iso};save();view='shoot';window.render();toast&&toast('Shoot day set for '+new Date(iso+'T12:00:00').toLocaleDateString(undefined,{month:'long',day:'numeric'})+'.')}});
  if(!render.bound){render.bound=true;document.addEventListener('click',e=>{if(!e.target.closest?.('.cal-menu'))document.querySelector('.cal-menu')?.remove()});document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.cal-menu')?.remove()})}
 }
 window.SympleCalendar={render,events};
})();

// Calendar scheduling panel: this month's cards with no publish date, dragged onto a day to set it.
(function(){
 'use strict';
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const DAY=/^\d{4}-\d{2}-\d{2}$/,LABEL={YouTube:'YouTube'};
 let show='done',closed=false;try{show=localStorage.getItem('sym-sched-show')||'done';closed=localStorage.getItem('sym-sched-closed')==='1'}catch{}
 const fmt=iso=>new Date(iso+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
 function pool(all){return state.items.filter(i=>i.month===month&&(all||i.clientId===clientId)&&!DAY.test(i.date||''))}
 function panel(all){const list=pool(all),done=list.filter(i=>i.status==='Published'),shown=(show==='all'?list:done).slice().sort((a,b)=>(a.lineup??1e9)-(b.lineup??1e9));
  const brands=Object.fromEntries(state.clients.map(c=>[c.id,c.name]));
  return `<div class="sched${closed?' closed':''}" role="complementary" data-sched-drop aria-label="Ready to schedule">
   <button type="button" class="sched-toggle" data-sched-toggle aria-expanded="${!closed}" title="${closed?'Show':'Hide'} cards to schedule"><span class="sched-arrow" aria-hidden="true">‹</span></button><span class="sched-mini" aria-hidden="true">${shown.length}</span>
   <div class="sched-body"><h3>Ready to schedule</h3><p class="muted">${show==='all'?'Cards':'Done cards'} with no publish date · ${shown.length}</p>
   <div class="sched-show" role="group" aria-label="Show"><button type="button" data-sched-show="done" class="${show==='done'?'on':''}" aria-pressed="${show==='done'}">Done</button><button type="button" data-sched-show="all" class="${show==='all'?'on':''}" aria-pressed="${show==='all'}">All cards</button></div>
   <div class="sched-list">${shown.map(i=>`<button type="button" class="sched-card t-${h((i.type||'Post').toLowerCase())}" data-sched-item="${h(i.id)}" title="Drag onto a day to set the publish date"><span class="sched-type">${h(LABEL[i.type]||i.type||'Post')}${all?` · ${h(brands[i.clientId]||'')}`:''}</span><span class="sched-title">${h(i.title||'Untitled')}</span></button>`).join('')||`<p class="sched-empty">${show==='done'?(list.length?'No done cards waiting. Switch to All cards to schedule the rest.':'Every card this month has a publish date.'):'Every card this month has a publish date.'}</p>`}</div>
   <p class="sched-hint"><span class="desk">Drag a card onto a day. Drag a publish chip back here to clear its date.</span><span class="phone">Tap a card, then pick its publish day.</span></p></div></div>`}
 function setDate(id,iso){const it=state.items.find(i=>i.id===id);if(!it)return;const was=it.date||'';if(was===(iso||''))return;it.date=iso||'';save();SympleCalendar.render();
  toast(iso?`“${it.title||'Untitled'}” set to publish ${fmt(iso)}.`:`Publish date cleared for “${it.title||'Untitled'}”.`,{label:'Undo',run:()=>{const x=state.items.find(i=>i.id===id);if(!x)return;x.date=was;save();SympleCalendar.render()}})}
 function picker(id,anchor){document.querySelector('.sched-pick')?.remove();const [y,mo]=month.split('-').map(Number),days=new Date(y,mo,0).getDate(),lead=(new Date(y,mo-1,1).getDay()+6)%7,it=state.items.find(i=>i.id===id);
  const d=document.createElement('div');d.className='sched-pick';d.setAttribute('role','dialog');d.setAttribute('aria-label','Pick a publish day');
  d.innerHTML=`<div class="sp-head"><b>${h(it?.title||'Untitled')}</b><button type="button" class="sp-x" aria-label="Close">×</button></div><p class="muted">Pick its publish day</p><div class="sp-grid">${Array.from({length:7},(_,k)=>`<span class="sp-wk">${h(new Date(2024,0,1+k).toLocaleDateString(undefined,{weekday:'narrow'}))}</span>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({length:days},(_,k)=>{const iso=month+'-'+String(k+1).padStart(2,'0');return `<button type="button" data-sp-day="${iso}">${k+1}</button>`}).join('')}</div>`;
  document.body.append(d);d.querySelector('.sp-x').onclick=()=>d.remove();d.querySelectorAll('[data-sp-day]').forEach(b=>b.onclick=()=>{d.remove();setDate(id,b.dataset.spDay)});d.querySelector('[data-sp-day]').focus()}
 // Drag: mouse drags after a small move, touch after a short hold. Works for panel cards and publish chips on the grid.
 let drag=null,start=null,timer=null;const phone=()=>matchMedia('(max-width:900px)').matches;
 function begin(src,id,x,y){const r=src.getBoundingClientRect(),g=src.cloneNode(true);g.classList.add('sched-ghost');g.style.cssText=`width:${Math.min(r.width,220)}px;left:${x-20}px;top:${y-16}px`;document.body.append(g);src.classList.add('sched-dragging');document.body.classList.add('sched-dragmode');drag={src,id,g,fromCal:!src.closest('.sched'),over:null};navigator.vibrate?.(10)}
 function target(x,y){const el=document.elementFromPoint(x,y);return el?.closest('.cal-cell[data-cal-day]')||el?.closest('[data-sched-drop]')}
 function move(x,y){drag.g.style.left=x-20+'px';drag.g.style.top=y-16+'px';const t=target(x,y);if(t!==drag.over){drag.over?.classList.remove('sched-over');drag.over=t;t?.classList.add('sched-over')}if(y<60)scrollBy(0,-12);else if(y>innerHeight-60)scrollBy(0,12)}
 function end(){clearTimeout(timer);timer=null;start=null;if(!drag)return;const {src,id,g,over,fromCal}=drag;drag=null;g.remove();src.classList.remove('sched-dragging');document.body.classList.remove('sched-dragmode');over?.classList.remove('sched-over');
  const kill=e=>{e.stopPropagation();e.preventDefault()};addEventListener('click',kill,true);setTimeout(()=>removeEventListener('click',kill,true),350);
  if(!over)return;if(over.dataset.calDay)setDate(id,over.dataset.calDay);else if(fromCal)setDate(id,'')}
 let bound=false;
 function wire(all){
  document.querySelectorAll('[data-sched-show]').forEach(b=>b.onclick=()=>{show=b.dataset.schedShow;try{localStorage.setItem('sym-sched-show',show)}catch{}SympleCalendar.render()});
  document.querySelector('[data-sched-toggle]')?.addEventListener('click',e=>{const s=e.currentTarget.closest('.sched'),wrap=s.closest('.cal-wrap'),h0=s.offsetHeight;closed=!closed;try{localStorage.setItem('sym-sched-closed',closed?'1':'0')}catch{}
   s.classList.toggle('closed',closed);wrap.classList.toggle('sched-closed',closed);e.currentTarget.setAttribute('aria-expanded',String(!closed));e.currentTarget.title=(closed?'Show':'Hide')+' cards to schedule';
   const h1=s.offsetHeight;if(h0!==h1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)s.animate([{height:h0+'px'},{height:h1+'px'}],{duration:380,easing:'cubic-bezier(.2,.8,.2,1)'})});
  document.querySelectorAll('[data-sched-item]').forEach(b=>b.onclick=e=>{if(phone())picker(b.dataset.schedItem,b);else{const it=state.items.find(i=>i.id===b.dataset.schedItem);if(it){if(it.clientId!==clientId){clientId=it.clientId;save()}openItem(it.id)}}});
  if(bound)return;bound=true;
  document.addEventListener('pointerdown',e=>{if(e.button>0||view!=='calendar'||document.body.classList.contains('view-only'))return;const src=e.target.closest('[data-sched-item],.cal-grid .cal-ev.k-publish[data-cal-item]');if(!src)return;if(src.matches('[data-sched-item]')&&phone())return;
   start={x:e.clientX,y:e.clientY,src,id:src.dataset.schedItem||src.dataset.calItem,touch:e.pointerType!=='mouse'};if(start.touch)timer=setTimeout(()=>{if(start){begin(start.src,start.id,start.x,start.y);move(start.x,start.y)}},380)});
  document.addEventListener('pointermove',e=>{if(drag){e.preventDefault();move(e.clientX,e.clientY);return}if(!start)return;const d=Math.hypot(e.clientX-start.x,e.clientY-start.y);if(start.touch){if(d>10){clearTimeout(timer);start=null}return}if(d>6){begin(start.src,start.id,e.clientX,e.clientY);move(e.clientX,e.clientY)}});
  document.addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});
  addEventListener('pointerup',end);addEventListener('pointercancel',end);
  document.addEventListener('contextmenu',e=>{if(drag||timer)e.preventDefault()});
  document.addEventListener('click',e=>{const p=document.querySelector('.sched-pick');if(p&&!p.contains(e.target)&&!e.target.closest('[data-sched-item]'))p.remove()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.sched-pick')?.remove()})}
 window.SympleSchedule={panel,wire,setDate,closed:()=>closed};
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

// Desktop: clicking the profile photo opens a small account menu instead of jumping to the Profile page.
(function(){const btn=document.getElementById('profileNav');if(!btn)return;const mq=matchMedia('(min-width:1025px)');
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ic=d=>`<svg class="pm-ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 const ITEMS=[['profile','Personal details',ic('<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>')],
  ['security','Email & password',ic('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>')],
  ['preferences','Preferences',ic('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>')],
  ['workspace','Workspace & team',ic('<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15.5 6.2a3 3 0 0 1 0 5.6M17 14a5 5 0 0 1 3.5 5"/>')],
  ['billing','Plan & billing',ic('<rect x="3.5" y="6" width="17" height="12.5" rx="2.5"/><path d="M3.5 10.5h17M7.5 15h3"/>')],
  ['data','Backups',ic('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>')]];
 const close=()=>{document.getElementById('profileMenu')?.remove();btn.setAttribute('aria-haspopup','menu')};
 const go=tab=>{close();const bar=document.getElementById('accountBar');if(!bar){toast('Account settings are not configured for this copy.');return}
  try{sessionStorage.setItem('sym-profile-tab',tab)}catch{}if(bar.hidden)toggleProfile();window.SympleProfileTab?.(tab);scrollTo({top:0})};
 function open(){close();const name=document.getElementById('profileDisplayName')?.textContent.trim()||'Your profile',email=document.getElementById('profileSummaryEmail')?.textContent.trim()||'',av=document.getElementById('profileNavAvatar');
  const m=document.createElement('div');m.id='profileMenu';m.className='pm';m.setAttribute('role','menu');
  m.innerHTML=`<button type="button" role="menuitem" class="pm-head" data-pm="profile" aria-label="Open Profile & settings"><span class="profile-avatar nav-avatar pm-av${av?.classList.contains('has-photo')?' has-photo':''}" style="${av?h(av.getAttribute('style')||''):''}">${av&&!av.classList.contains('has-photo')?h(av.textContent):''}</span><div><b>${h(name)}</b>${email&&email!=='—'?`<small>${h(email)}</small>`:''}</div></button>
   <button type="button" role="menuitem" data-pm="profile">${ITEMS[0][2]}Profile & settings</button>
   <hr><button type="button" role="menuitem" data-pm-theme>${ic('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>')}${document.documentElement.classList.contains('dark')?'Light mode':'Dark mode'}</button>
   ${document.getElementById('accountLogout')?`<button type="button" role="menuitem" data-pm-out class="pm-out">${ic('<path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10 16l4-4-4-4M14 12H4.5"/>')}Log out</button>`:''}`;
  document.body.appendChild(m);btn.setAttribute('aria-expanded','true');
  m.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>go(b.dataset.pm));
  m.querySelector('[data-pm-theme]').onclick=()=>{close();document.getElementById('themeToggle')?.click()};
  const out=m.querySelector('[data-pm-out]');if(out)out.onclick=()=>{close();document.getElementById('accountLogout')?.click()};
  m.querySelector('button').focus()}
 btn.addEventListener('click',e=>{if(!mq.matches)return;e.stopImmediatePropagation();e.preventDefault();document.getElementById('profileMenu')?(close(),btn.setAttribute('aria-expanded',String(!document.getElementById('accountBar')?.hidden))):open()},true);
 document.addEventListener('click',e=>{if(document.getElementById('profileMenu')&&!e.target.closest?.('#profileMenu,#profileNav'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('profileMenu')){close();btn.focus()}});
 btn.setAttribute('aria-haspopup','menu')})();

// Planner toolbar: secondary actions live in a "More" dropdown next to Export plan.
(function(){const btn=document.getElementById('moreActions'),menu=document.getElementById('moreMenu');if(!btn||!menu)return;
 const set=open=>{menu.hidden=!open;btn.setAttribute('aria-expanded',String(open))};
 btn.addEventListener('click',e=>{e.stopPropagation();const open=menu.hidden;set(open);if(open)menu.querySelector('button:not([hidden]):not(:disabled)')?.focus()});
 menu.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(()=>set(false))});
 document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest?.('.more-wrap'))set(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){set(false);btn.focus()}});})();

/* Shoot location: address suggestions while typing (Photon, OpenStreetMap data; no key, only the typed text is sent) */
(()=>{
  const MIN=3,API='https://photon.komoot.io/api/';
  const fmt=p=>{const street=[p.housenumber,p.street].filter(Boolean).join(' ');const first=p.name&&p.name!==street?p.name:'';
    const line1=first||street||p.city||p.state||p.country||'';const rest=[first&&street?street:'',!p.city&&p.district?p.district:'',p.city&&p.city!==line1?p.city:'',[p.state,p.postcode].filter(Boolean).join(' '),p.country].filter(Boolean);
    return {line1,line2:[...new Set(rest)].join(', '),full:[line1,...new Set(rest)].join(', ')}};
  function attach(input){
    if(input.dataset.places)return;input.dataset.places='1';input.setAttribute('autocomplete','off');input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
    const host=input.closest('.field')||input.parentElement;host.classList.add('places-host');
    const list=document.createElement('div');list.className='places-list';list.setAttribute('role','listbox');list.id='placesList'+Math.random().toString(36).slice(2,7);list.hidden=true;host.append(list);input.setAttribute('aria-controls',list.id);
    let timer=0,ctrl=null,items=[],active=-1,last='';
    const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');active=-1};
    const choose=k=>{const it=items[k];if(!it)return;input.value=it.full;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));last=it.full;close()};
    const paint=()=>{list.innerHTML=items.map((it,k)=>`<button type="button" role="option" tabindex="-1" aria-selected="${k===active}" data-k="${k}"><i class="ic ic-pin" aria-hidden="true"></i><span><b></b><small></small></span></button>`).join('')+'<p class="places-credit">Suggestions from OpenStreetMap</p>';
      [...list.querySelectorAll('button')].forEach((b,k)=>{b.querySelector('b').textContent=items[k].line1;b.querySelector('small').textContent=items[k].line2;b.onmousedown=e=>e.preventDefault();b.onclick=()=>choose(k)});
      list.hidden=!items.length;input.setAttribute('aria-expanded',String(!!items.length))};
    const search=async q=>{ctrl?.abort();ctrl=new AbortController();
      try{const lang=(navigator.language||'en').slice(0,2).toLowerCase();const u=new URL(API);u.searchParams.set('q',q);u.searchParams.set('limit','5');if(['en','de','fr'].includes(lang))u.searchParams.set('lang',lang);
        const r=await fetch(u,{signal:ctrl.signal,referrerPolicy:'no-referrer'});if(!r.ok)return close();const data=await r.json();
        const seen=new Set();items=(data.features||[]).map(f=>fmt(f.properties||{})).filter(x=>x.line1&&!seen.has(x.full)&&seen.add(x.full));active=-1;
        if(input.value.trim()!==q||document.activeElement!==input)return;paint()}catch(e){if(e.name!=='AbortError')close()}};
    input.addEventListener('input',()=>{clearTimeout(timer);const q=input.value.trim();if(q===last)return;if(q.length<MIN){ctrl?.abort();items=[];close();return}timer=setTimeout(()=>search(q),280)});
    input.addEventListener('keydown',e=>{if(list.hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;paint();list.querySelectorAll('button')[active]?.scrollIntoView({block:'nearest'})}
      else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(active)}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}});
    input.addEventListener('blur',()=>setTimeout(close,120));
  }
  document.addEventListener('focusin',e=>{const t=e.target;if(t instanceof HTMLInputElement&&t.name==='location'&&t.closest('#editor'))attach(t)});
})();
