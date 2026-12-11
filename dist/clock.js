// Clock in / clock out: tracks time spent per brand and month as Planning, Shooting or Editing.
// Entries live in the workspace (state.time), so they sync with the account like everything else.
(function(){
 const KINDS=['Planning','Shooting','Editing'];
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const data=()=>{const t=(state.time&&typeof state.time==='object'&&!Array.isArray(state.time))?state.time:(state.time={});if(!Array.isArray(t.entries))t.entries=[];if(t.active&&(!t.active.start||!KINDS.includes(t.active.kind)))t.active=null;return t};
 const span=ms=>{const m=Math.max(0,Math.round(ms/60000));return m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+String(m%60).padStart(2,'0')+'m':'')};
 const ticking=ms=>{const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
 const brandName=id=>state.clients.find(c=>c.id===id)?.name||'a brand';
 let timer=null;
 function clockIn(kind){const t=data();if(t.active)return;t.active={id:uid(),clientId,month,kind:KINDS.includes(kind)?kind:'Planning',start:new Date().toISOString()};save();draw();toast('Clocked in: '+t.active.kind+'.')}
 function clockOut(){const t=data(),a=t.active;if(!a)return;const end=new Date(),minutes=Math.max(1,Math.round((end-new Date(a.start))/60000));t.entries.push({id:a.id,clientId:a.clientId,month:a.month,kind:a.kind,start:a.start,end:end.toISOString(),minutes});t.active=null;save();draw();toast('Clocked out. '+span(minutes*60000)+' logged for '+brandName(a.clientId)+'.')}
 function totals(cid,m){const list=data().entries.filter(e=>e.clientId===cid&&e.month===m),by={};KINDS.forEach(k=>by[k]=0);list.forEach(e=>by[e.kind]=(by[e.kind]||0)+(Number(e.minutes)||0));return {list,by,all:list.reduce((n,e)=>n+(Number(e.minutes)||0),0)}}
 function draw(){
  let host=document.getElementById('clockChip');const bar=document.querySelector('.toolbar>div');if(!bar)return;
  if(!host){host=document.createElement('div');host.id='clockChip';host.className='clock-chip';bar.append(host)}
  const a=data().active;
  host.innerHTML=a?`<button type="button" class="clock-run" id="clockOut" title="Clock out"><span class="rec-dot" aria-hidden="true"></span><span>${h(a.kind)}${a.clientId!==clientId?' · '+h(brandName(a.clientId)):''}</span><b id="clockTime">${ticking(Date.now()-new Date(a.start))}</b><span class="clock-out">Clock out</span></button><button type="button" class="clock-log" id="clockLog" aria-label="Time log"><i class="ic ic-clipboard" aria-hidden="true"></i></button>`
   :`<button type="button" class="clock-in" id="clockIn"><span class="clock-dot" aria-hidden="true"></span>Clock in</button><button type="button" class="clock-log" id="clockLog" aria-label="Time log" title="Time log"><i class="ic ic-clipboard" aria-hidden="true"></i></button>`;
  host.querySelector('#clockOut')?.addEventListener('click',clockOut);
  host.querySelector('#clockIn')?.addEventListener('click',e=>pick(e.currentTarget));
  host.querySelector('#clockLog').onclick=openLog;
  clearInterval(timer);if(a)timer=setInterval(()=>{const el=document.getElementById('clockTime');if(el)el.textContent=ticking(Date.now()-new Date(a.start));else clearInterval(timer)},1000);
 }
 function pick(anchor){
  document.getElementById('clockPick')?.remove();
  const menu=document.createElement('div');menu.id='clockPick';menu.className='clock-pick';menu.setAttribute('role','menu');
  menu.innerHTML=`<p>What are you working on for ${h(client().name)}?</p>`+KINDS.map(k=>`<button type="button" role="menuitem" data-kind="${k}">${k}</button>`).join('');
  anchor.parentElement.append(menu);menu.querySelector('button').focus();
  const close=()=>{menu.remove();document.removeEventListener('click',outside,true);document.removeEventListener('keydown',esc)};
  const outside=e=>{if(!menu.contains(e.target)&&e.target!==anchor)close()},esc=e=>{if(e.key==='Escape'){close();anchor.focus()}};
  setTimeout(()=>{document.addEventListener('click',outside,true);document.addEventListener('keydown',esc)});
  menu.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{close();clockIn(b.dataset.kind)});
 }
 function csvCell(v){let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
 function openLog(){
  let d=document.getElementById('clockDialog');if(!d){d=document.createElement('dialog');d.id='clockDialog';document.body.append(d)}
  const {list,by,all}=totals(clientId,month),fmt=iso=>new Date(iso).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">TIME LOG · ${h(client().name.toUpperCase())}</p><h2>${span(all*60000)} in ${h(monthLabel())}</h2></div><button type="button" class="close" aria-label="Close time log">×</button></div>
  <div class="clock-totals">${KINDS.map(k=>`<div><span>${k}</span><b>${span(by[k]*60000)}</b></div>`).join('')}</div>
  <ul class="clock-list">${list.slice().sort((a,b)=>b.start.localeCompare(a.start)).map(e=>`<li><span><b>${h(e.kind)}</b><small>${fmt(e.start)} – ${new Date(e.end).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</small></span><span>${span(e.minutes*60000)}</span><button type="button" data-del="${h(e.id)}" aria-label="Delete this entry">×</button></li>`).join('')||'<li class="muted">No time logged for this brand this month yet. Use Clock in at the top of any page.</li>'}</ul>
  <div class="dialogfoot"><button type="button" id="clockCsv" ${list.length?'':'disabled'}><i class="ic ic-download" aria-hidden="true"></i>Export CSV</button><button type="button" class="dark" data-close>Done</button></div>`;
  d.querySelectorAll('.close,[data-close]').forEach(b=>b.onclick=()=>d.close());
  d.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this time entry?'))return;const t=data();t.entries=t.entries.filter(e=>e.id!==b.dataset.del);save();openLog()});
  d.querySelector('#clockCsv').onclick=()=>{const rows=[['Brand','Month','Type','Start','End','Minutes'],...list.map(e=>[client().name,e.month,e.kind,e.start,e.end,e.minutes])];download(rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n',client().name.replace(/[^a-z0-9]/gi,'-')+'-'+month+'-time.csv','text/csv');toast('Time log downloaded.')};
  if(!d.open)d.showModal();
 }
 window.SympleClock={afterRender:draw,clockIn,clockOut,active:()=>data().active,totals,openLog};
})();
