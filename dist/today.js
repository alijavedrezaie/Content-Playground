// "Needs you today": one strip across every brand with the next shoot day, client change
// requests, deliverables due soon and sign-off links still waiting. Uses app.js globals.
(function(){
 'use strict';
 const DAY=/^\d{4}-\d{2}-\d{2}$/;
 const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
 const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
 // Pure: everything the strip shows, from planner data plus sign-off answers keyed by link id.
 function digest(data,answersByLink,today,now=Date.now()){
  const brands=Object.fromEntries((data.clients||[]).map(c=>[c.id,c.name||'Brand'])),items=data.items||[];
  const byId=Object.fromEntries(items.map(i=>[i.id,i]));
  const shoots=Object.entries(data.shoots||{}).map(([key,s])=>{const [brandId,month]=key.split('|');return {brandId,month,brand:brands[brandId],date:s?.date,time:s?.time||''}})
   .filter(s=>s.brand&&DAY.test(s.date||'')&&s.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const next=shoots[0]?{...shoots[0],inDays:daysBetween(today,shoots[0].date),open:items.filter(i=>i.clientId===shoots[0].brandId&&i.month===shoots[0].month).reduce((n,i)=>n+(typeof window!=='undefined'&&window.shotsOf?window.shotsOf(i):i.shots||[]).filter(s=>!s.done).length,0)}:null;
  const soon=addDays(today,7);
  const due=items.filter(i=>brands[i.clientId]&&DAY.test(i.dueDate||'')&&i.dueDate<=soon&&!['Ready','Published'].includes(i.status))
   .sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(i=>({item:i,brand:brands[i.clientId],overdue:i.dueDate<today}));
  const changes=[],waiting=[];let approved=0;
  Object.entries(data.signoff||{}).forEach(([key,rec])=>{
   const [brandId,month]=key.split('|');if(!brands[brandId]||!rec?.linkId)return;
   const answers=answersByLink[rec.linkId];if(!answers)return;
   answers.forEach(a=>{const item=byId[a.card_id];if(a.decision==='approve')approved++;
    if(a.decision==='change'&&item&&!(item.signoffHandled&&new Date(item.signoffHandled)>=new Date(a.updated_at)))changes.push({item,brand:brands[brandId],comment:a.comment||'',name:a.client_name||'',at:a.updated_at})});
   const sent=new Date(rec.updatedAt||rec.createdAt||0).getTime();
   if(!answers.length&&now-sent>2*864e5)waiting.push({brandId,month,brand:brands[brandId],days:Math.floor((now-sent)/864e5)});
  });
  changes.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  return {next,due,changes,waiting,approved};
 }
 const api={digest};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window==='undefined'||typeof document==='undefined')return;

 let answersByLink={},fetchedAt=0,loading=null;
 const iso=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
 const fmt=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
 const linkIds=()=>Object.values(state.signoff||{}).map(r=>r?.linkId).filter(Boolean);
 async function load(){
  const ids=linkIds();if(!ids.length||!window.PlannerCloud?.signoffAnswersMany||!window.PlannerCloud.workspaceId?.())return false;
  if(loading)return loading;
  loading=(async()=>{try{const {data,error}=await window.PlannerCloud.signoffAnswersMany(ids);if(error)throw error;const map={};ids.forEach(id=>map[id]=[]);(data||[]).forEach(a=>(map[a.link_id]??=[]).push(a));answersByLink=map;return true}catch{return false}finally{fetchedAt=Date.now();loading=null}})();
  return loading;
 }
 function go(brandId,m,then){if(!state.clients.some(c=>c.id===brandId))return;clientId=brandId;month=m;filter='All';save();then()}
 function panel(){
  const d=digest(state,answersByLink,iso()),tiles=[];
  if(d.next){const n=d.next,when=n.inDays===0?'Today':n.inDays===1?'Tomorrow':`In ${n.inDays} days`;
   tiles.push(`<button type="button" class="today-tile shoot" data-today-shoot="${esc(n.brandId)}|${esc(n.month)}"><span class="eyebrow">NEXT SHOOT · ${esc(when.toUpperCase())}</span><b>${esc(fmt(n.date))}${n.time?' · '+esc(n.time):''}</b><span>${esc(n.brand)} · ${n.open} shot${n.open===1?'':'s'} to capture</span></button>`)}
  if(d.changes.length){const c=d.changes[0];
   tiles.push(`<button type="button" class="today-tile change" data-today-item="${esc(c.item.id)}"><span class="eyebrow">CLIENT CHANGES · ${d.changes.length}</span><b>${esc(c.item.title||'Untitled idea')}</b><span>${esc(c.brand)}${c.comment?' · “'+esc(c.comment.slice(0,70))+(c.comment.length>70?'…':'')+'”':''}</span></button>`)}
  if(d.due.length){const x=d.due[0],late=d.due.filter(v=>v.overdue).length;
   tiles.push(`<button type="button" class="today-tile due ${late?'late':''}" data-today-item="${esc(x.item.id)}"><span class="eyebrow">DUE THIS WEEK · ${d.due.length}${late?` · ${late} OVERDUE`:''}</span><b>${esc(x.item.title||'Untitled')}</b><span>${esc(x.item.deal||x.brand)} · ${x.overdue?'was due':'due'} ${esc(fmt(x.item.dueDate))}</span></button>`)}
  if(d.waiting.length){const w=d.waiting[0];
   tiles.push(`<button type="button" class="today-tile wait" data-today-signoff="${esc(w.brandId)}|${esc(w.month)}"><span class="eyebrow">WAITING ON CLIENT${d.waiting.length>1?' · '+d.waiting.length:''}</span><b>${esc(w.brand)}</b><span>No answers after ${w.days} days · send a nudge</span></button>`)}
  if(!tiles.length)return '';
  return `<section class="today" aria-label="Needs you today"><h3>Needs you today</h3><div class="today-tiles">${tiles.join('')}</div></section>`;
 }
 function wire(){
  document.querySelectorAll('[data-today-shoot]').forEach(b=>b.onclick=()=>{const [id,m]=b.dataset.todayShoot.split('|');go(id,m,()=>{view='shoot';render()})});
  document.querySelectorAll('[data-today-signoff]').forEach(b=>b.onclick=()=>{const [id,m]=b.dataset.todaySignoff.split('|');go(id,m,()=>{render();window.SympleSignoff?.open()})});
  document.querySelectorAll('[data-today-item]').forEach(b=>b.onclick=()=>{const it=state.items.find(i=>i.id===b.dataset.todayItem);if(it)go(it.clientId,it.month,()=>{render();openItem(it.id)})});
 }
 function afterRender(){
  wire();
  if(view!=='board'||Date.now()-fetchedAt<60000||!linkIds().length)return;
  load().then(ok=>{if(ok&&view==='board'&&!document.querySelector('dialog[open]'))render()});
 }
 function markHandled(id){const it=state.items.find(i=>i.id===id);if(!it)return;const at=new Date().toISOString();it.signoffHandled=at;if(typeof draft!=='undefined'&&draft&&draft.id===id)draft.signoffHandled=at;save();toast('Marked as done. It’s off your “Needs you today” list.')}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-signoff-handled]');if(!b)return;e.preventDefault();markHandled(b.dataset.signoffHandled);b.replaceWith(Object.assign(document.createElement('span'),{className:'muted',innerHTML:'<i class="ic ic-check" aria-hidden="true"></i> Marked as done'}))});
 window.SympleToday={...api,panel,afterRender,markHandled};
 // app.js may already have drawn the first view before this file loaded.
 if(document.getElementById('content')?.childElementCount)render();
})();
