// Clock in / clock out: tracks time spent per brand and month as Planning, Shooting or Editing.
// Entries live in the workspace (state.time), so they sync with the account like everything else.
(function(){
 const KINDS=['Planning','Shooting','Editing'];
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const data=()=>{const t=(state.time&&typeof state.time==='object'&&!Array.isArray(state.time))?state.time:(state.time={});if(!Array.isArray(t.entries))t.entries=[];if(t.active&&(!t.active.start||!KINDS.includes(t.active.kind)))t.active=null;return t};
 const span=ms=>{const m=Math.max(0,Math.round(ms/60000));return m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+String(m%60).padStart(2,'0')+'m':'')};
 const ticking=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
 const brandName=id=>state.clients.find(c=>c.id===id)?.name||'a brand';
 let timer=null,panelOpen=false;
 // Breaks: active.breaks=[{start,end}], active.onBreak=ISO while a break is running.
 const breakMs=(a,now=Date.now())=>(Array.isArray(a?.breaks)?a.breaks:[]).reduce((n,b)=>n+Math.max(0,new Date(b.end)-new Date(b.start)),0)+(a?.onBreak?Math.max(0,now-new Date(a.onBreak)):0);
 const workedMs=(a,now=Date.now())=>Math.max(0,now-new Date(a.start)-breakMs(a,now));
 function startBreak(){const a=data().active;if(!a||a.onBreak)return;a.onBreak=new Date().toISOString();save();draw();toast('Break started. Your work timer is paused.')}
 function endBreak(){const a=data().active;if(!a||!a.onBreak)return;(a.breaks??=[]).push({start:a.onBreak,end:new Date().toISOString()});a.onBreak=null;save();draw();toast('Back to work.')}
 function clockIn(kind){const t=data();if(t.active)return;t.active={id:uid(),clientId,month,kind:KINDS.includes(kind)?kind:'Planning',start:new Date().toISOString()};save();draw();toast('Clocked in: '+t.active.kind+'.')}
 function clockOut(){const t=data(),a=t.active;if(!a)return;const end=new Date(),br=Math.round(breakMs(a,+end)/60000),minutes=Math.max(1,Math.round(workedMs(a,+end)/60000));t.entries.push({id:a.id,clientId:a.clientId,month:a.month,kind:a.kind,start:a.start,end:end.toISOString(),minutes,breakMinutes:br});t.active=null;save();draw();panelOpen=false;draw();toast('Clocked out. '+span(minutes*60000)+' logged for '+brandName(a.clientId)+(br?' (plus '+span(br*60000)+' break)':'')+'.')}
 function totals(cid,m){const list=data().entries.filter(e=>e.clientId===cid&&e.month===m),by={};KINDS.forEach(k=>by[k]=0);list.forEach(e=>by[e.kind]=(by[e.kind]||0)+(Number(e.minutes)||0));return {list,by,all:list.reduce((n,e)=>n+(Number(e.minutes)||0),0)}}
 const tzLabel=()=>{let city='';try{city=(Intl.DateTimeFormat().resolvedOptions().timeZone||'').split('/').pop().replace(/_/g,' ')}catch{}const o=-new Date().getTimezoneOffset(),hh=Math.trunc(Math.abs(o)/60),mm=Math.abs(o)%60;return (city?city+' · ':'')+'UTC '+(o<0?'−':'+')+hh+(mm?':'+String(mm).padStart(2,'0'):'')};
 const face=()=>`<svg class="ck-face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" class="ck-rim"/>${Array.from({length:60},(_,n)=>{const big=n%5===0,a=n*6*Math.PI/180,r1=big?37:41,r2=44;return `<line x1="${(50+r1*Math.sin(a)).toFixed(2)}" y1="${(50-r1*Math.cos(a)).toFixed(2)}" x2="${(50+r2*Math.sin(a)).toFixed(2)}" y2="${(50-r2*Math.cos(a)).toFixed(2)}" class="${big?'ck-tick big':'ck-tick'}"/>`}).join('')}<line x1="50" y1="54" x2="50" y2="27" class="ck-h" data-hand="h"/><line x1="50" y1="56" x2="50" y2="15" class="ck-m" data-hand="m"/><line x1="50" y1="60" x2="50" y2="11" class="ck-s" data-hand="s"/><circle cx="50" cy="50" r="2.6" class="ck-pin"/></svg>`;
 function tick(){const now=new Date(),sec=now.getSeconds(),min=now.getMinutes()+sec/60,hr=(now.getHours()%12)+min/60;
  document.querySelectorAll('.ck-face').forEach(f=>{f.querySelector('[data-hand=h]').setAttribute('transform',`rotate(${hr*30} 50 50)`);f.querySelector('[data-hand=m]').setAttribute('transform',`rotate(${min*6} 50 50)`);f.querySelector('[data-hand=s]').setAttribute('transform',`rotate(${sec*6} 50 50)`)});
  const a=data().active,t=document.getElementById('clockTime'),p=document.getElementById('ckBig'),bk=document.getElementById('ckBreak');
  if(a){const v=ticking(workedMs(a));if(t)t.textContent=a.onBreak?'Break':v;if(p)p.textContent=v;if(bk)bk.textContent=ticking(breakMs(a))}}
 function panelHTML(){const a=data().active,c=a?state.clients.find(x=>x.id===a.clientId)||client():client(),today=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  return `<div class="ck-panel" id="clockPanel" role="dialog" aria-label="Clock in and out">
   <div class="ck-top"><div class="ck-where"><b>${h(c.name)}</b><span>${h(today)}</span><span>${h(tzLabel())}</span></div>${face()}</div>
   <div class="ck-bottom ${a?.onBreak?'on-break':''}">
    <span class="ck-label">${a?(a.onBreak?'On break · work paused':h(a.kind)+' · worked today'):'Ready when you are'}</span>
    <b class="ck-big" id="ckBig">${a?ticking(workedMs(a)):'0:00:00'}</b>
    ${a&&(a.onBreak||a.breaks?.length)?`<span class="ck-sub">Break time <b id="ckBreak">${ticking(breakMs(a))}</b></span>`:''}
    ${a?`<div class="ck-actions">${a.onBreak?'<button type="button" class="ck-btn break on" data-ck="endBreak">End break</button>':'<button type="button" class="ck-btn break" data-ck="startBreak">Start break</button>'}<button type="button" class="ck-btn out" data-ck="out">Clock out</button></div>`
      :`<div class="ck-kinds" role="group" aria-label="What are you working on">${KINDS.map((k,n)=>`<button type="button" class="ck-kind${n===0?' on':''}" data-kind="${k}" aria-pressed="${n===0}">${k}</button>`).join('')}</div><div class="ck-actions"><button type="button" class="ck-btn in" data-ck="in">Clock in</button></div>`}
   </div>
   <button type="button" class="ck-loglink" data-ck="log"><i class="ic ic-clipboard" aria-hidden="true"></i>Time log</button></div>`}
 function draw(){
  let host=document.getElementById('clockChip');const bar=document.querySelector('.toolbar>div');if(!bar)return;
  if(!host){host=document.createElement('div');host.id='clockChip';host.className='clock-chip';bar.append(host)}
  const a=data().active;
  host.innerHTML=(a?`<button type="button" class="clock-run${a.onBreak?' paused':''}" id="clockToggle" aria-expanded="${panelOpen}" title="Open clock"><span class="rec-dot" aria-hidden="true"></span><span>${h(a.kind)}${a.clientId!==clientId?' · '+h(brandName(a.clientId)):''}</span><b id="clockTime">${a.onBreak?'Break':ticking(workedMs(a))}</b></button>`
   :`<button type="button" class="clock-in" id="clockToggle" aria-expanded="${panelOpen}"><span class="clock-dot" aria-hidden="true"></span>Clock in</button>`)+(panelOpen?panelHTML():'');
  host.querySelector('#clockToggle').onclick=()=>{panelOpen=!panelOpen;draw();if(panelOpen)host.querySelector('.ck-btn')?.focus()};
  host.querySelectorAll('.ck-kind').forEach(b=>b.onclick=()=>host.querySelectorAll('.ck-kind').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b))}));
  host.querySelectorAll('[data-ck]').forEach(b=>b.onclick=()=>{const w=b.dataset.ck;if(w==='in')clockIn(host.querySelector('.ck-kind.on')?.dataset.kind||'Planning');else if(w==='out')clockOut();else if(w==='startBreak')startBreak();else if(w==='endBreak')endBreak();else if(w==='log'){panelOpen=false;draw();openLog()}});
  clearInterval(timer);tick();if(a||panelOpen)timer=setInterval(()=>{if(!document.getElementById('clockChip')){clearInterval(timer);return}tick()},1000);
 }
 document.addEventListener('click',e=>{if(panelOpen&&e.target.isConnected&&!e.target.closest?.('#clockChip')&&!e.target.closest?.('dialog')){panelOpen=false;draw()}});
 document.addEventListener('keydown',e=>{if(panelOpen&&e.key==='Escape'){panelOpen=false;draw();document.getElementById('clockToggle')?.focus()}});
 function csvCell(v){let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
 function openLog(){
  let d=document.getElementById('clockDialog');if(!d){d=document.createElement('dialog');d.id='clockDialog';document.body.append(d)}
  const {list,by,all}=totals(clientId,month),fmt=iso=>new Date(iso).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">TIME LOG · ${h(client().name.toUpperCase())}</p><h2>${span(all*60000)} in ${h(monthLabel())}</h2></div><button type="button" class="close" aria-label="Close time log">×</button></div>
  <div class="clock-totals">${KINDS.map(k=>`<div><span>${k}</span><b>${span(by[k]*60000)}</b></div>`).join('')}</div>
  <ul class="clock-list">${list.slice().sort((a,b)=>b.start.localeCompare(a.start)).map(e=>`<li><span><b>${h(e.kind)}</b><small>${fmt(e.start)} – ${new Date(e.end).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</small></span><span>${span(e.minutes*60000)}${e.breakMinutes?`<small class="ck-logbreak">+ ${span(e.breakMinutes*60000)} break</small>`:''}</span><button type="button" data-del="${h(e.id)}" aria-label="Delete this entry">×</button></li>`).join('')||'<li class="muted">No time logged for this brand this month yet. Use Clock in at the top of any page.</li>'}</ul>
  <div class="dialogfoot"><button type="button" id="clockCsv" ${list.length?'':'disabled'}><i class="ic ic-download" aria-hidden="true"></i>Export CSV</button><button type="button" class="dark" data-close>Done</button></div>`;
  d.querySelectorAll('.close,[data-close]').forEach(b=>b.onclick=()=>d.close());
  d.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this time entry?'))return;const t=data();t.entries=t.entries.filter(e=>e.id!==b.dataset.del);save();openLog()});
  d.querySelector('#clockCsv').onclick=()=>{const rows=[['Brand','Month','Type','Start','End','Minutes worked','Break minutes'],...list.map(e=>[client().name,e.month,e.kind,e.start,e.end,e.minutes,e.breakMinutes||0])];download(rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n',client().name.replace(/[^a-z0-9]/gi,'-')+'-'+month+'-time.csv','text/csv');toast('Time log downloaded.')};
  if(!d.open)d.showModal();
 }
 window.SympleClock={afterRender:()=>{draw();window.SympleMonth?.draw();window.SympleWorkspaces?.paint()},clockIn,clockOut,startBreak,endBreak,active:()=>data().active,totals,openLog};
})();

// Month picker in the same style as the clock card: a compact chip that opens a small dark card
// with the year on a white tile and the 12 months as pills (dots show months with content).
(function(){
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let open=false,year=null;
 const pad=n=>String(n).padStart(2,'0');
 const label=m=>{const [y,mo]=m.split('-').map(Number);return new Date(y,mo-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})};
 const cal='<svg class="mp-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
 function draw(){const inp=document.getElementById('monthSelect');if(!inp||!/^\d{4}-\d{2}$/.test(month||''))return;inp.classList.add('mp-native');
  let host=document.getElementById('monthPick');if(!host){host=document.createElement('div');host.id='monthPick';host.className='mp';inp.after(host)}
  if(year===null||!open)year=Number(month.slice(0,4));
  const now=new Date(),thisM=now.getFullYear()+'-'+pad(now.getMonth()+1),counts={};
  state.items.forEach(i=>{if(i.clientId===clientId&&String(i.month||'').startsWith(year+'-'))counts[i.month]=(counts[i.month]||0)+1});
  host.innerHTML=`<button type="button" class="mp-chip" aria-haspopup="dialog" aria-expanded="${open}" aria-label="Content month: ${h(label(month))}. Change month">${cal}<span class="mp-long">${h(label(month))}</span><span class="mp-short">${h(new Date(month+'-01T12:00:00').toLocaleDateString(undefined,{month:'short',year:'numeric'}))}</span></button>`+(open?`<div class="mp-panel" role="dialog" aria-label="Choose a month">
   <div class="mp-top"><button type="button" class="mp-nav" data-y="-1" aria-label="Previous year">‹</button><div class="mp-year"><b>${year}</b><span>${h(client().name)}</span></div><button type="button" class="mp-nav" data-y="1" aria-label="Next year">›</button></div>
   <div class="mp-grid">${Array.from({length:12},(_,k)=>{const m=year+'-'+pad(k+1),n=counts[m]||0;return `<button type="button" class="mp-m${m===month?' on':''}${m===thisM?' now':''}" data-m="${m}" aria-pressed="${m===month}" title="${n?n+' planned':'Nothing planned yet'}">${new Date(year,k,1).toLocaleDateString(undefined,{month:'short'})}${n?'<i aria-hidden="true"></i>':''}</button>`}).join('')}</div>
   ${month!==thisM?`<button type="button" class="mp-today" data-m="${thisM}">Jump to this month</button>`:''}</div>`:'');
  host.querySelector('.mp-chip').onclick=()=>{open=!open;draw();if(open)host.querySelector('.mp-m.on,.mp-m')?.focus()};
  host.querySelectorAll('[data-y]').forEach(b=>b.onclick=()=>{year+=Number(b.dataset.y);draw()});
  host.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{open=false;inp.value=b.dataset.m;inp.dispatchEvent(new Event('change',{bubbles:true}));draw()});
 }
 document.addEventListener('click',e=>{if(open&&e.target.isConnected&&!e.target.closest?.('#monthPick')){open=false;draw()}});
 document.addEventListener('keydown',e=>{if(open&&e.key==='Escape'){open=false;draw();document.querySelector('.mp-chip')?.focus()}});
 window.SympleMonth={draw};
})();
