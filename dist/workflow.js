// Sympleshot workflow tools: phone shoot mode, repeat last month, client prep brief,
// post-shoot handoff CSV and brand-deal deliverables. Loaded after app.js and uses its
// shared state, save(), render(), items(), client(), esc(), uid(), toast() and download().
(function(){
 'use strict';

 // ---------- Pure helpers (unit tested in tests/workflow.test.cjs) ----------
 const MONTH=/^[0-9]{4}-(0[1-9]|1[0-2])$/,DAY=/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
 function shiftDate(date,targetMonth){
  if(!DAY.test(date||''))return '';
  const last=new Date(targetMonth+'-01T12:00:00Z');last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
  const day=Math.min(Math.max(1,Number(date.slice(8))),last.getUTCDate());
  return targetMonth+'-'+String(day).padStart(2,'0');
 }
 // The most recent month before targetMonth that has content for this brand.
 function previousMonthWithContent(records,brandId,targetMonth){
  return [...new Set(records.filter(i=>i.clientId===brandId&&MONTH.test(i.month||'')&&i.month<targetMonth).map(i=>i.month))].sort().pop()||'';
 }
 // Copies a brand's month forward: new ids, same day of month, fresh progress.
 function repeatPlan(records,brandId,sourceMonth,targetMonth,makeId){
  if(!MONTH.test(targetMonth)||!MONTH.test(sourceMonth))throw Error('Choose a valid month.');
  if(sourceMonth===targetMonth)throw Error('Choose a different month to copy from.');
  return records.filter(i=>i.clientId===brandId&&i.month===sourceMonth).map(i=>{
   const copy=JSON.parse(JSON.stringify(i));
   copy.id=makeId();copy.month=targetMonth;copy.date=shiftDate(i.date,targetMonth);
   copy.dueDate=shiftDate(i.dueDate,targetMonth);
   copy.status='Idea';copy.storyComments=[];delete copy.signoff;delete copy.signoffHandled;
   copy.shots=(copy.shots||[]).map(s=>({...s,id:makeId(),done:false,shootNote:''}));delete copy.shootTask;
   return copy;
  });
 }
 const groupModes={
  location:{label:'Location',key:(s,i)=>s.location||i.location||'Location to confirm'},
  setup:{label:'Setup',key:(s,i)=>[s.location||i.location||'Location to confirm',s.timeOfDay,s.lighting].filter(Boolean).join(' · ')},
  outfit:{label:'Outfit',key:s=>s.wardrobe?'Outfit: '+s.wardrobe:'No outfit change'}
 };
 // Content without shots counts as one thing to capture (see shotsOf in app.js).
 const shotsOf=i=>typeof window!=='undefined'&&window.shotsOf?window.shotsOf(i):(i.shots||[]);
 // Flattens a month's shots into ordered groups for shoot mode.
 function groupShots(list,mode='location',order=[]){
  const pick=groupModes[mode]||groupModes.location,groups=new Map();
  list.forEach(item=>shotsOf(item).forEach((shot,index)=>{
   const key=pick.key(shot,item);if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push({shot,item,index});
  }));
  const rank=n=>n==='Location to confirm'?1e6:(order.indexOf(n)+1||1e5);const list2=[...groups];if(mode==='location')list2.sort((a,b)=>rank(a[0])-rank(b[0]));
  return list2.map(([name,shots])=>({name,shots,left:shots.filter(s=>!s.shot.done).length}));
 }
 // Quotes commas/quotes and neutralises spreadsheet formulas (=, +, -, @).
 function csvCell(value){let text=String(value??'').replace(/\r?\n/g,' ').trim();if(/^[=+\-@]/.test(text))text="'"+text;return /[",]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text}
 // One row per content card, ready to paste into a scheduler's bulk upload sheet.
 function handoffCSV(list,brandName=''){
  const header=['Posting date','Brand','Title','Format','Status','Caption','Hook','Content pillar','Shots captured','Shot notes','Brand partner','Deliverable due'];
  const rows=list.map(i=>{const shots=i.shots||[];return [i.date||'',brandName,i.title||'',i.type||'',i.status==='Shot'?'Ready to edit':i.status||'',i.caption||'',i.hook||'',i.pillar||'',shots.length?shots.filter(s=>s.done).length+' of '+shots.length:'',shots.map(s=>s.shootNote).filter(Boolean).join(' / '),i.deal||'',i.dueDate||'']});
  return [header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
 }
 // Cards whose every shot is captured move to "Shot" (ready to edit). Later stages are kept.
 function captureHandoff(list){
  return list.filter(i=>shotsOf(i).length&&shotsOf(i).every(s=>s.done)&&['Idea','Planned'].includes(i.status||'Idea')).map(i=>i.id);
 }
 function deliverablesDue(list,today){
  return list.filter(i=>DAY.test(i.dueDate||'')&&!['Ready','Published'].includes(i.status)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(i=>({item:i,overdue:i.dueDate<today}));
 }
 function minutesUntil(date,time,now){
  if(!DAY.test(date||'')||!/^[0-9]{2}:[0-9]{2}$/.test(time||''))return null;
  const end=new Date(date+'T'+time+':00');return Math.round((end-now)/60000);
 }
 const api={shiftDate,previousMonthWithContent,repeatPlan,groupShots,handoffCSV,captureHandoff,deliverablesDue,minutesUntil,csvCell};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window==='undefined'||typeof document==='undefined')return;

 // ---------- Browser UI ----------
 const LOGO="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -700 5406 856'%3E%3Cg transform='scale%281%2C-1%29'%3E%3Cpath transform='translate%280 0%29' d='M267 -14Q214 -14 168.5 -3.5Q123 7 89.5 30.0Q56 53 38.5 91.5Q21 130 24 185L165 197Q167 164 180.0 142.5Q193 121 216.0 111.0Q239 101 272 101Q303 101 325.5 111.5Q348 122 348 147Q348 160 340.0 168.5Q332 177 310.5 184.5Q289 192 248 202Q197 215 156.0 228.0Q115 241 86.0 259.0Q57 277 42.0 303.5Q27 330 27 369Q27 424 56.5 462.5Q86 501 138.0 521.5Q190 542 258 542Q319 542 372.0 523.0Q425 504 455.5 461.0Q486 418 478 347L340 334Q343 363 332.0 383.5Q321 404 300.0 414.5Q279 425 249 425Q215 425 196.5 412.5Q178 400 178 381Q178 366 189.5 355.5Q201 345 225.5 337.5Q250 330 289 321Q323 314 360.0 303.0Q397 292 429.0 273.5Q461 255 481.0 225.0Q501 195 501 149Q501 100 474.0 63.0Q447 26 395.0 6.0Q343 -14 267 -14Z' fill='%231F1B16'/%3E%3Cpath transform='translate%28489 0%29' d='M225 -156Q195 -156 159.0 -151.0Q123 -146 87.0 -135.0Q51 -124 20 -107L57 56Q93 22 137.5 8.0Q182 -6 217 -6Q266 -6 299.5 13.5Q333 33 350.0 70.5Q367 108 367 162V254H358Q356 184 335.5 139.5Q315 95 280.0 74.0Q245 53 199 53Q142 53 104.5 82.0Q67 111 48.0 169.0Q29 227 29 314V528H190V356Q190 271 208.0 232.0Q226 193 265 193Q285 193 300.5 203.5Q316 214 326.0 235.5Q336 257 341.0 289.5Q346 322 346 365V528H507V156Q507 102 496.0 54.5Q485 7 463.0 -31.5Q441 -70 407.5 -98.0Q374 -126 328.5 -141.0Q283 -156 225 -156Z' fill='%231F1B16'/%3E%3Cpath transform='translate%281000 0%29' d='M36 0V293V528H173V313H181Q188 397 208.5 447.0Q229 497 263.5 519.5Q298 542 346 542Q396 542 427.0 517.5Q458 493 473.0 442.5Q488 392 487 313H495Q502 396 524.0 446.0Q546 496 582.0 519.0Q618 542 667 542Q708 542 738.0 527.0Q768 512 788.5 482.0Q809 452 819.0 406.5Q829 361 829 300V0H667V286Q667 324 660.5 349.5Q654 375 641.0 387.5Q628 400 608 400Q582 400 560.0 376.5Q538 353 524.5 306.0Q511 259 511 187V0H353V290Q353 328 346.5 352.0Q340 376 326.5 388.0Q313 400 293 400Q268 400 246.5 379.5Q225 359 211.5 312.0Q198 265 198 187V0Z' fill='%231F1B16'/%3E%3Cpath transform='translate%281832 0%29' d='M36 -148V340V528H178V365H185Q196 424 218.0 463.5Q240 503 274.5 522.5Q309 542 358 542Q420 542 463.5 510.5Q507 479 529.5 417.5Q552 356 552 266Q552 169 526.5 107.0Q501 45 457.0 15.5Q413 -14 357 -14Q312 -14 277.5 5.0Q243 24 220.5 63.5Q198 103 189 163H180Q185 134 189.0 102.5Q193 71 195.5 40.5Q198 10 198 -18V-148ZM296 119Q328 119 348.5 139.0Q369 159 378.5 191.5Q388 224 388 260Q388 300 377.5 332.5Q367 365 346.5 384.5Q326 404 296 404Q277 404 259.0 395.5Q241 387 227.0 369.5Q213 352 204.5 325.0Q196 298 196 260V254Q196 224 202.0 202.0Q208 180 218.0 164.0Q228 148 241.0 138.0Q254 128 268.0 123.5Q282 119 296 119Z' fill='%231F1B16'/%3E%3Cpath transform='translate%282378 0%29' d='M36 0V700H198V0Z' fill='%231F1B16'/%3E%3Cpath transform='translate%282584 0%29' d='M287 -14Q212 -14 161.5 7.5Q111 29 80.0 66.5Q49 104 35.5 152.0Q22 200 22 253Q22 310 36.5 362.0Q51 414 81.5 454.5Q112 495 160.5 518.5Q209 542 277 542Q345 542 393.5 518.5Q442 495 471.0 453.0Q500 411 508.5 356.0Q517 301 506 237L123 231V319L382 324L361 273Q367 319 359.5 350.5Q352 382 332.0 398.5Q312 415 277 415Q240 415 218.0 396.0Q196 377 187.0 342.5Q178 308 178 261Q178 180 205.0 143.0Q232 106 288 106Q312 106 328.0 112.0Q344 118 354.0 129.5Q364 141 368.0 157.5Q372 174 371 195L519 187Q522 154 512.5 119.0Q503 84 477.0 54.0Q451 24 404.5 5.0Q358 -14 287 -14Z' fill='%231F1B16'/%3E%3Cpath transform='translate%283138 0%29' d='M267 -14Q214 -14 168.5 -3.5Q123 7 89.5 30.0Q56 53 38.5 91.5Q21 130 24 185L165 197Q167 164 180.0 142.5Q193 121 216.0 111.0Q239 101 272 101Q303 101 325.5 111.5Q348 122 348 147Q348 160 340.0 168.5Q332 177 310.5 184.5Q289 192 248 202Q197 215 156.0 228.0Q115 241 86.0 259.0Q57 277 42.0 303.5Q27 330 27 369Q27 424 56.5 462.5Q86 501 138.0 521.5Q190 542 258 542Q319 542 372.0 523.0Q425 504 455.5 461.0Q486 418 478 347L340 334Q343 363 332.0 383.5Q321 404 300.0 414.5Q279 425 249 425Q215 425 196.5 412.5Q178 400 178 381Q178 366 189.5 355.5Q201 345 225.5 337.5Q250 330 289 321Q323 314 360.0 303.0Q397 292 429.0 273.5Q461 255 481.0 225.0Q501 195 501 149Q501 100 474.0 63.0Q447 26 395.0 6.0Q343 -14 267 -14Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%283627 0%29' d='M36 0V279V700H198V568Q198 547 195.5 512.5Q193 478 188.5 439.0Q184 400 179.5 364.5Q175 329 172 305H181Q190 388 212.0 440.5Q234 493 272.0 517.5Q310 542 364 542Q449 542 490.0 481.5Q531 421 531 299V0H369V292Q369 348 354.0 374.0Q339 400 305 400Q275 400 251.0 377.5Q227 355 212.5 306.0Q198 257 198 179V0Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%284161 0%29' d='M282 -14Q206 -14 147.0 16.5Q88 47 55.0 108.5Q22 170 22 263Q22 360 56.5 421.5Q91 483 150.5 512.5Q210 542 285 542Q363 542 421.5 511.5Q480 481 512.5 419.5Q545 358 545 264Q545 167 510.5 105.5Q476 44 416.5 15.0Q357 -14 282 -14ZM286 105Q317 105 338.0 122.5Q359 140 370.0 174.0Q381 208 381 255Q381 307 369.0 342.5Q357 378 334.5 397.0Q312 416 280 416Q250 416 229.0 398.5Q208 381 197.0 347.0Q186 313 186 265Q186 189 212.5 147.0Q239 105 286 105Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%284700 0%29' d='M247 -12Q154 -12 108.5 35.5Q63 83 63 183V402H5V504H8Q70 512 96.0 545.5Q122 579 128 647V649H223V528H344V398H223V198Q223 160 241.5 144.0Q260 128 287 128Q301 128 316.0 132.0Q331 136 344 143V2Q313 -7 289.0 -9.5Q265 -12 247 -12Z' fill='%23FF4D2E'/%3E%3Ccircle cx='5248' cy='118' r='118' fill='%23FF4D2E'/%3E%3C/g%3E%3C/svg%3E";
 const h=v=>esc(v),todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const brandName=()=>client()?.name||'Your brand',info=()=>state.shoots[shootKey()]||{};
 const fmtDuration=m=>{const a=Math.abs(m),hrs=Math.floor(a/60),mins=a%60;return (hrs?hrs+'h ':'')+mins+'m'};
 let groupMode=localStorage.getItem('sympleshot-shoot-group')||'location',hideDone=false,timer=null;

 function dialog(id){let d=document.getElementById(id);if(!d){d=document.createElement('dialog');d.id=id;document.body.append(d);d.addEventListener('close',()=>{clearInterval(timer);timer=null;if(id==='shootMode')render()})}return d}

 function openShootMode(){const d=dialog('shootMode');d.classList.add('shoot-mode');drawShootMode();if(!d.open)d.showModal();clearInterval(timer);timer=setInterval(()=>{const t=d.querySelector('#smTime');if(t)t.textContent=timeLeftText()},30000)}
 function timeLeftText(){const i=info(),left=minutesUntil(i.date,i.wrap,new Date());if(left===null)return i.wrap?'Wrap at '+i.wrap:'Add a wrap time to see time left';if(i.date!==todayISO())return 'Shoot day '+formatContentDate(i.date)+(i.time?' · call '+i.time:'');return left>=0?fmtDuration(left)+' to wrap':'Wrap was '+fmtDuration(left)+' ago'}
 function drawShootMode(){
  const d=dialog('shootMode'),list=items().filter(i=>window.SympleSignoff?.decision(i)!=='skip'),groups=groupShots(list,groupMode,info().order||[]),total=groups.reduce((n,g)=>n+g.shots.length,0),left=groups.reduce((n,g)=>n+g.left,0),pct=total?Math.round((total-left)/total*100):0;
  d.innerHTML=`<div class="sm-head"><div><p class="eyebrow">SHOOT MODE · ${h(brandName().toUpperCase())}</p><h2>${total?left?`${left} shot${left===1?'':'s'} left`:'That’s a wrap.':'No shots yet'}</h2><p class="sm-time"><span class="rec-dot" aria-hidden="true"></span><span id="smTime">${h(timeLeftText())}</span></p>${window.SympleClock?(window.SympleClock.active()?`<button type="button" class="sm-clock on" data-sm-clock>Clocked in · ${h(window.SympleClock.active().kind)} <b>Clock out</b></button>`:`<button type="button" class="sm-clock" data-sm-clock>Clock in for this shoot</button>`):''}</div><button type="button" class="close" data-sm-close aria-label="Close shoot mode">×</button></div>
  <div class="sm-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Shots captured"><span style="width:${pct}%"></span></div>
  <p class="sm-count">${total-left} of ${total} captured</p>
  <div class="sm-controls"><div class="sm-seg" role="group" aria-label="Group shots by">${Object.entries(groupModes).map(([k,v])=>`<button type="button" data-sm-group="${k}" aria-pressed="${groupMode===k}">${v.label}</button>`).join('')}</div><label class="sm-hide"><input type="checkbox" data-sm-hide ${hideDone?'checked':''}> Hide captured</label></div>
  ${groups.map(g=>{const shown=g.shots.filter(s=>!hideDone||!s.shot.done);return shown.length||!hideDone?`<section class="sm-group"><h3>${h(g.name)}<small>${g.left?g.left+' left':'done <i class="ic ic-check" aria-hidden="true"></i>'}</small></h3>${shown.map(({shot,item})=>{const extra=[['Outfit',shot.wardrobe],['Props',shot.props||item.props],['Talent',shot.talent||item.talent],['Say',shot.dialogue],['Hook',item.hook]].filter(([,v])=>v);return `<article class="sm-shot ${shot.done?'done':''}"><button type="button" class="sm-tick" data-sm-tick="${h(shot.id)}" data-sm-item="${h(item.id)}" aria-pressed="${!!shot.done}"><span class="sm-box" aria-hidden="true">${shot.done?'<i class="ic ic-check" aria-hidden="true"></i>':''}</span><span class="sm-text"><b>${h(shot.title||shot.description||'Untitled shot')}</b>${shot.title&&shot.description?`<span>${h(shot.description)}</span>`:''}<small>${h(item.title)}${[shot.type,shot.angle,shot.move,shot.duration].filter(Boolean).length?' · '+h([shot.type,shot.angle,shot.move,shot.duration].filter(Boolean).join(' · ')):''}</small></span></button>${extra.length?`<dl>${extra.map(([k,v])=>`<div><dt>${k}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`:''}<details class="sm-note" ${shot.shootNote?'open':''}><summary>${shot.shootNote?'Set note':'<i class="ic ic-plus" aria-hidden="true"></i>Add a note'}</summary><textarea data-sm-note="${h(shot.id)}" data-sm-item="${h(item.id)}" rows="2" placeholder="Take 3 was the one. Reshoot in better light…">${h(shot.shootNote||'')}</textarea></details></article>`}).join('')}</section>`:''}).join('')||'<div class="empty">Your shoot starts with a shot list.<p class="muted">Open a content brief or storyboard and add shots.</p></div>'}
  <div class="sm-foot"><button type="button" data-sm-handoff><i class="ic ic-share" aria-hidden="true"></i>Handoff</button><button type="button" class="dark" data-sm-close>Done for now</button></div>`;
  const find=(itemId,shotId)=>{const it=state.items.find(i=>i.id===itemId);return it?shotsOf(it).find(s=>s.id===shotId):null};
  d.querySelectorAll('[data-sm-close]').forEach(b=>b.onclick=()=>d.close());
  d.querySelectorAll('[data-sm-group]').forEach(b=>b.onclick=()=>{groupMode=b.dataset.smGroup;localStorage.setItem('sympleshot-shoot-group',groupMode);drawShootMode()});
  d.querySelector('[data-sm-hide]').onchange=e=>{hideDone=e.target.checked;drawShootMode()};
  d.querySelectorAll('[data-sm-tick]').forEach(b=>b.onclick=()=>{const s=find(b.dataset.smItem,b.dataset.smTick);if(!s)return;s.done=!s.done;save();const y=d.scrollTop;drawShootMode();d.scrollTop=y;if(navigator.vibrate&&s.done)navigator.vibrate(15)});
  d.querySelectorAll('[data-sm-note]').forEach(t=>t.onchange=()=>{const s=find(t.dataset.smItem,t.dataset.smNote);if(!s)return;s.shootNote=t.value.slice(0,500);save();toast('Note saved.')});
  d.querySelector('[data-sm-handoff]').onclick=()=>openHandoff();
  d.querySelector('[data-sm-clock]')?.addEventListener('click',()=>{const c=window.SympleClock;if(c.active())c.clockOut();else c.clockIn('Shooting');drawShootMode()});
 }

 function openHandoff(){
  const d=dialog('handoffDialog'),list=items(),ready=captureHandoff(list),rows=list;
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">POST-SHOOT HANDOFF</p><h2>From in the can to ready to edit.</h2></div><button type="button" class="close" data-close aria-label="Close">×</button></div>
  <p>${ready.length?`${ready.length} card${ready.length===1?' has':'s have'} every shot captured. Mark ${ready.length===1?'it':'them'} <b>Shot</b> so ${ready.length===1?'it shows':'they show'} as ready to edit.`:'No new cards are fully captured yet. Cards already moving through editing keep their status.'}</p>
  <ul class="handoff-list">${rows.map(i=>{const s=shotsOf(i),done=s.filter(x=>x.done).length;return `<li><b>${h(i.title)}</b><span class="pill ${done===s.length?'ready':'progress'}">${done} of ${s.length} shots</span><small>${h(i.status==='Shot'?'Ready to edit':i.status||'Idea')}</small></li>`}).join('')||'<li class="muted">No shot lists this month yet.</li>'}</ul>
  <div class="dialogfoot"><button type="button" data-csv><i class="ic ic-download" aria-hidden="true"></i>Export CSV for your scheduler</button><button type="button" class="dark" data-mark ${ready.length?'':'disabled'}>Mark ${ready.length||''} ready to edit</button></div>
  <p class="muted">The CSV has one row per card (date, caption, hook, format, status and shot notes). Paste the columns into the bulk upload sheet of Buffer, Metricool or Later.</p>`;
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.querySelector('[data-csv]').onclick=()=>{download(handoffCSV(items().slice().sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')),brandName()),brandName().replace(/[^a-z0-9]/gi,'-')+'-'+month+'-handoff.csv','text/csv');toast('Handoff CSV downloaded.')};
  d.querySelector('[data-mark]').onclick=()=>{const ids=new Set(captureHandoff(items()));state.items.forEach(i=>{if(ids.has(i.id))i.status='Shot'});save();toast(ids.size+' card'+(ids.size===1?'':'s')+' ready to edit.');openHandoff();if(!document.getElementById('shootMode')?.open)render()};
  if(!d.open)d.showModal();
 }

 function prepBriefHTML(){
  const c=client()||{},i=info(),list=items(),groups=groupShots(list,'location',i.order||[]);
  const uniq=a=>{const seen=new Map();a.flatMap(v=>String(v||'').split(/\s*[,•]\s*/)).map(v=>v.trim()).filter(Boolean).forEach(v=>{const k=v.toLowerCase();if(!seen.has(k))seen.set(k,v.charAt(0).toUpperCase()+v.slice(1))});return [...seen.values()]};
  const shots=list.flatMap(x=>shotsOf(x)),outfits=uniq(shots.map(s=>s.wardrobe)),props=uniq([...list.map(x=>x.props),...shots.map(s=>s.props)]),talent=uniq([...list.map(x=>x.talent),...shots.map(s=>s.talent)]);
  const lines=[...list.filter(x=>x.hook).map(x=>({who:x.title,say:x.hook})),...shots.filter(s=>s.dialogue).map(s=>({who:s.title||s.description||'Shot',say:s.dialogue}))].filter((l,n,all)=>all.findIndex(o=>o.say.trim().toLowerCase()===l.say.trim().toLowerCase())===n);
  const li=a=>a.length?`<ul>${a.map(v=>`<li>${h(v)}</li>`).join('')}</ul>`:'<p class="none">Nothing needed.</p>';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(c.name||'Shoot')} · shoot prep · ${h(monthLabel())}</title><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet"><style>
  @page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;background:#FFF8EC;color:#1F1B16;font:14px/1.55 Inter,system-ui,sans-serif}.page{max-width:820px;margin:0 auto;padding:40px 36px}
  h1{font:800 40px/1.05 'Bricolage Grotesque',sans-serif;letter-spacing:-.03em;margin:6px 0 8px}h2{font:600 19px 'Bricolage Grotesque',sans-serif;letter-spacing:-.02em;margin:0 0 8px}.eyebrow{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#7a6f60}
  .when{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 26px}.when span{background:#fff;border:1px solid #EADFCB;border-radius:999px;padding:7px 14px;font-weight:500}.when .rec{background:#FF4D2E;color:#fff;border-color:#FF4D2E}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.box{background:#fff;border:1px solid #EADFCB;border-radius:14px;padding:18px 20px;break-inside:avoid}.box.wide{grid-column:1/-1}ul{margin:0;padding-left:18px}li{margin:3px 0}.none{color:#7a6f60;margin:0}
  .block{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #f0e7d6;padding:8px 0}.block:first-of-type{border-top:0}.block small{color:#7a6f60;white-space:nowrap}.say{border-top:1px solid #f0e7d6;padding:8px 0}.say:first-of-type{border-top:0}.say small{display:block;color:#7a6f60}
  .tips{color:#4a4339}footer{margin-top:22px;color:#7a6f60;font-size:12px;display:flex;justify-content:space-between}.logo{height:16px;width:auto}.actions{position:sticky;top:0;display:flex;gap:8px;justify-content:flex-end;padding:10px 0}.actions button{font:600 13px Inter,sans-serif;border:1px solid #1F1B16;background:#fff;border-radius:999px;padding:9px 16px;cursor:pointer}.actions .main{background:#1F1B16;color:#fff}
  @media print{body{background:#fff}.actions{display:none}.page{padding:0}}@media(max-width:620px){.grid{grid-template-columns:1fr}h1{font-size:32px}}
  </style></head><body><div class="page"><div class="actions"><button class="main" onclick="print()">Print / Save as PDF</button></div>
  <p class="eyebrow">Shoot prep · ${h(c.name||'')}</p><h1>Here’s what to get ready for shoot day.</h1><p>We’ll capture ${shots.length} shot${shots.length===1?'':'s'} for ${list.length} post${list.length===1?'':'s'} in ${h(monthLabel())}. A little prep keeps the day short and relaxed.</p>
  <div class="when"><span class="rec">● ${i.date?h(formatContentDate(i.date)):'Date to confirm'}</span>${i.time?`<span>Call time ${h(i.time)}</span>`:''}${i.wrap?`<span>Wrap by ${h(i.wrap)}</span>`:''}${i.notes?`<span>${h(i.notes)}</span>`:''}</div>
  <div class="grid"><div class="box wide"><h2>Time blocks</h2>${groups.map(g=>`<div class="block"><span>${h(g.name)}</span><small>${g.shots.length} shot${g.shots.length===1?'':'s'}</small></div>`).join('')||'<p class="none">The shot list is still being planned.</p>'}</div>
  <div class="box"><h2>Outfits</h2>${li(outfits)}</div><div class="box"><h2>Props and products</h2>${li(props)}</div><div class="box"><h2>Who we need</h2>${li(talent)}</div>
  <div class="box"><h2>Before we arrive</h2><ul class="tips"><li>Tidy and light the spaces listed above.</li><li>Have products and props ready to grab.</li><li>Block out the time so nobody gets pulled away.</li></ul></div>
  <div class="box wide"><h2>What you’ll say</h2>${lines.map(l=>`<div class="say">“${h(l.say)}”<small>${h(l.who)}</small></div>`).join('')||'<p class="none">No lines to learn. Just be yourself.</p>'}</div></div>
  <footer><span>Questions? Reply to whoever sent you this.</span><img class="logo" src="${LOGO}" alt="sympleshot"></footer></div></body></html>`;
 }
 function openPrepBrief(){
  const html=prepBriefHTML(),file=brandName().replace(/[^a-z0-9]/gi,'-')+'-'+month+'-shoot-prep.html',w=window.open('','_blank');
  if(!w){download(html,file,'text/html');toast('Prep brief downloaded. Open it to print or send.');return}
  w.document.open();w.document.write(html);w.document.close();w.opener=null;
 }

 function repeatLastMonth(){
  const source=previousMonthWithContent(state.items,clientId,month);
  if(!source){toast('No earlier month with content for this brand yet.');return}
  const label=new Date(source+'-02T12:00:00').toLocaleDateString('en',{month:'long',year:'numeric'}),count=state.items.filter(i=>i.clientId===clientId&&i.month===source).length,existing=items().length;
  if(!confirm(`Copy ${count} card${count===1?'':'s'} from ${label} into ${monthLabel()}?\n\nTitles, ideas, captions and shot lists come along. Publish dates move to the same day this month, progress resets to Idea and comments stay behind.${existing?`\n\nThe ${existing} card${existing===1?'':'s'} already in ${monthLabel()} stay as they are.`:''}`))return;
  const copies=repeatPlan(state.items,clientId,source,month,uid);state.items.push(...copies);save();render();toast(`${copies.length} card${copies.length===1?'':'s'} copied from ${label}.`);
 }

 function deliverablesPanel(){
  const due=deliverablesDue(items(),todayISO());
  if(!due.length)return '';
  const late=due.filter(d=>d.overdue).length;
  return `<div class="deliverables"><div><span class="eyebrow">BRAND-DEAL DELIVERABLES</span><h3>${due.length} to deliver${late?` · ${late} overdue`:''}</h3></div><ul>${due.map(({item,overdue})=>`<li><button type="button" data-item="${h(item.id)}"><b>${h(item.title)}</b><span>${h(item.deal||'Brand deal')}</span><span class="due ${overdue?'late':''}">${overdue?'Overdue · ':'Due '}${h(formatContentDate(item.dueDate))}</span></button></li>`).join('')}</ul></div>`;
 }

 window.SympleWorkflow={...api,openShootMode,openHandoff,openPrepBrief,repeatLastMonth,deliverablesPanel,prepBriefHTML};
 const repeat=document.getElementById('repeatMonth');if(repeat)repeat.onclick=repeatLastMonth;
 // app.js may already have drawn the first view before this file loaded.
 if(document.getElementById('content')?.childElementCount)render();
})();
