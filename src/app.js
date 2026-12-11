const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),uid=()=>crypto.randomUUID();
const accountsEnabled=Boolean(window.PLANNER_CLOUD_CONFIG?.url&&window.PLANNER_CLOUD_CONFIG?.publishableKey);
const types=['Carousel','Post','Reel'],statuses=['Idea','Planned','Shot','Editing','Ready','Published'];
let state;try{state=JSON.parse(localStorage.getItem('content-playground-v1'))}catch{};
const now=new Date(), initialMonth=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
const defaultClient={id:'tkh',name:'Turkish Kebab House',audience:'Local food lovers, families, and people discovering Turkish cuisine.',tone:'Warm, appetizing, welcoming.',pillars:'Food & craft, People, Atmosphere, Community',counts:[4,4,4]};
if(!state)state={version:1,clients:[defaultClient],items:[],ideas:[],shoots:{},selectedClient:'tkh',selectedMonth:initialMonth};
let lastContentMove=null;
let clientId=state.selectedClient||state.clients[0].id,month=state.selectedMonth||initialMonth,view='board',filter='All',editing=null,editKind='item',draft=null;
// Remember the open page for this tab so a refresh stays put.
window.restoredView=(()=>{try{return sessionStorage.getItem('sym-view')}catch{return null}})();if(['board','ideas','shoot','clients'].includes(window.restoredView))view=window.restoredView;
function save(){state.selectedClient=clientId;state.selectedMonth=month;let stored=true;const cloudKey=window.PlannerCloud?.storageKey();try{if(!cloudKey)localStorage.setItem('content-playground-v1',JSON.stringify(state));$('#saveState').textContent=cloudKey?'● Changes waiting to sync':'● All changes saved locally'}catch{stored=false;$('#saveState').textContent='⚠ Storage full — download a backup';toast('Storage full. Download a backup before closing.')}if(cloudKey)window.PlannerCloud.queue();return stored}
function toast(t){const el=$('#toast');el.textContent=t;el.classList.remove('out');el.style.display='block';clearTimeout(window.toastTimer);clearTimeout(window.toastOut);window.toastTimer=setTimeout(()=>{el.classList.add('out');window.toastOut=setTimeout(()=>{el.style.display='none';el.classList.remove('out')},260)},3500)}
const client=()=>state.clients.find(c=>c.id===clientId),items=()=>state.items.filter(i=>i.clientId===clientId&&i.month===month),monthLabel=()=>new Date(month+'-02T12:00:00').toLocaleDateString('en',{month:'long',year:'numeric'});
// Content without a shot list still appears on Shoot day as one thing to capture.
function shotsOf(item){if(item.shots?.length)return item.shots;const t=(item.shootTask??={id:'task-'+item.id,done:false});t.description=item.title||'Untitled content';t.location=item.location||'';t.implicit=true;return [t]}
window.shotsOf=shotsOf;
function blank(type,n){return{id:uid(),clientId,month,type,title:`${type} ${n}`,status:'Idea',date:'',pillar:'',hook:'',concept:'',caption:'',slides:'',reference:'',visual:'',image:'',location:'',talent:'',props:'',music:'',format:type==='Reel'?'9:16 · 24 fps':'4:5',shots:[]}}
function template(demo=false){if(items().length){toast('This month already has content. Choose a new month to start fresh.');return}const c=client();types.forEach((t,k)=>{for(let n=1;n<=(c.counts||[4,4,4])[k];n++){let it=blank(t,n);if(demo){const titles={Carousel:['The art behind every plate','A little closer, please','Meet your new favorites','What’s on the table?'],Post:['One plate. All the cravings.','Meet the hands behind the flavor','Your lunch break, upgraded','A seat at our table'],Reel:['A little vibe check','From dough to delicious','POV: your order just arrived','Your next favorite spot']};it.title=titles[t][n-1];it.concept=t==='Carousel'?'A visual story that takes the audience behind the scenes.':t==='Post'?'A focused visual moment with a warm, inviting caption.':'A short, energetic story with a strong opening moment.';it.pillar=(c.pillars||'').split(',')[k]?.trim()||'';if(n===1){it.status='Planned';it.hook=t==='Reel'?'Come on in. Your table is waiting.':'Good things are made by hand.';it.visual='Warm light, tactile details, playful typography, clean framing.';it.location='Restaurant';it.props='Hero dish, clean plates, fresh ingredients';it.shots=[{id:uid(),description:'Capture the opening detail: hands preparing the hero dish.',location:'Kitchen',type:'Close-up',move:'Static',angle:'Eye level',duration:'3 sec',dialogue:'',talent:'Chef',props:'Ingredients',notes:'Leave room for hook text.',done:false},{id:uid(),description:'Reveal the finished dish at the table.',location:'Dining area',type:'Wide → close-up',move:'Slow push in',angle:'45°',duration:'4 sec',dialogue:'',talent:'',props:'Hero dish',notes:'Capture a still photo too.',done:false}];if(t==='Carousel')it.slides='1. Cover — the finished dish\n2. Ingredients and preparation\n3. Hands at work\n4. The finishing touch\n5. Save this for your next visit.'}}state.items.push(it)}});save();render()}
if(!accountsEnabled&&!localStorage.getItem('content-playground-v1'))template(true);
function render(){const names={board:['Monthly planner','Good ideas start here','From “what if” to “that’s a wrap.” Your month, all in one place.'],ideas:['Inspiration library','Collect a little magic','Save the spark. Turn it into something of your own.'],shoot:['Shoot day','Less scrambling. More creating.','Your shots, people, props and locations, ready to go.'],clients:['Brands & templates','Room for your next big thing','A home for every brand. A head start for every month.']};$('#viewlabel').textContent=names[view][0];$('#pageTitle').textContent=names[view][0];$('#pageDesc').textContent=names[view][2];$('#newContent').innerHTML=view==='ideas'?'<i class="ic ic-plus" aria-hidden="true"></i>Save inspiration':view==='clients'?'<i class="ic ic-plus" aria-hidden="true"></i>Add brand':'<i class="ic ic-plus" aria-hidden="true"></i>Create content';$('#clientSelect').innerHTML=state.clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');$('#clientSelect').value=clientId;$('#monthSelect').value=month;document.body.dataset.view=view;updateNavigation();({board:renderBoard,ideas:renderIdeas,shoot:renderShoot,clients:renderClients}[view])();{const k=view+'|'+clientId+'|'+month,c=$('#content');if(c&&window.lastViewKey!==k){c.classList.remove('view-enter');void c.offsetWidth;c.classList.add('view-enter');window.lastViewKey=k}}updateMoveControls();window.SympleSignoff?.afterRender();window.SympleToday?.afterRender();window.SympleClock?.afterRender();window.SympleBrands?.afterRender();$('#newContent').hidden=view==='shoot';{const b=$('#newContent'),l=b.textContent.trim();b.setAttribute('aria-label',l);b.title=l}}
function visual(i){const cover=coverImage(i);return `<div class="cardvisual">${cover?`<img src="${esc(cover)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false" alt="Visual reference for ${esc(i.title)}"><span class="visual-type" hidden><i class="ic ic-sparkle" aria-hidden="true"></i></span>`:`<span class="visual-type">${i.type==='Carousel'?'<i class="ic ic-carousel" aria-hidden="true"></i>':i.type==='Post'?'<i class="ic ic-image" aria-hidden="true"></i>':'<i class="ic ic-reel" aria-hidden="true"></i>'}</span>`}<span class="badge">${esc(i.type||'INSPIRATION').toUpperCase()}</span></div>`}
function card(i,idea=false){return `<div class="card ${(i.type||'').toLowerCase()}" tabindex="0" role="button" data-${idea?'idea':'item'}="${esc(i.id)}" aria-label="Edit ${esc(i.title)}">${visual(i)}<div class="cardbody"><h3 class="cardtitle">${esc(i.title)}</h3>${!idea&&window.SympleSignoff?SympleSignoff.badge(i):''}${!idea&&i.dueDate?`<span class="due-tag">${esc(i.deal||'Brand deal')} · due ${esc(formatContentDate(i.dueDate))}</span>`:''}<div class="cardmeta"><span>${idea?'Saved inspiration':i.date?formatContentDate(i.date):'No date yet'}</span><span class="pill ${['Ready','Published'].includes(i.status)?'ready':i.status!=='Idea'?'progress':''}">${esc(i.status||'Idea')}</span></div></div></div>`}
function wireCards(){document.querySelectorAll('[data-item],[data-idea]').forEach(el=>{const run=()=>el.dataset.idea?openIdea(el.dataset.idea):openItem(el.dataset.item);el.onclick=run;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run()}}})}
function plainText(html){const d=document.createElement('div');d.innerHTML=String(html||'').replace(/<(br|\/p|\/div|\/li)[^>]*>/gi,' ');return (d.textContent||'').replace(/\s+/g,' ').trim()}
function planCard(i){const t=(i.type||'Post').toLowerCase(),icon=i.type==='Carousel'?'ic-carousel':i.type==='Post'?'ic-image':'ic-reel',d=i.date&&/^\d{4}-\d{2}-\d{2}$/.test(i.date)?new Date(i.date+'T12:00:00'):null,cover=coverImage(i),idea=plainText(i.concept),shots=(window.shotsOf?shotsOf(i):(i.shots||[])).filter(s=>!s.implicit),done=shots.filter(s=>s.done).length,st=statuses.includes(i.status)?i.status:'Idea',step=statuses.indexOf(st),next=statuses[step+1];
const when=d?d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):'No date yet',meta=[i.location,shots.length?(done?done+'/'+shots.length+' captured':shots.length+' shot'+(shots.length>1?'s':'')):''].filter(Boolean).map(esc).join(' · ');
return `<div class="pcard pc-${esc(t)}" tabindex="0" role="button" data-item="${esc(i.id)}" aria-label="Edit ${esc(i.title)}"><div class="pc-row"><div class="pc-tile">${cover?`<img src="${esc(cover)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" alt="">`:`<i class="ic ${icon}" aria-hidden="true"></i>`}</div><div class="pc-main"><div class="pc-top"><span class="pc-type">${esc(i.type||'Post')}</span><span class="pc-when">${esc(when)}</span></div><h3 class="cardtitle">${esc(i.title||'Untitled')}</h3>${idea?`<p class="pc-idea">${esc(idea.slice(0,220))}</p>`:''}${window.SympleSignoff?SympleSignoff.badge(i):''}${i.dueDate?`<span class="due-tag">${esc(i.deal||'Brand deal')} · due ${esc(formatContentDate(i.dueDate))}</span>`:''}</div></div><div class="pc-steps" role="img" aria-label="${esc(st)}, step ${step+1} of ${statuses.length}">${statuses.map((x,k)=>`<span class="${k<=step?'on':''}"></span>`).join('')}</div><div class="pc-foot"><span class="pc-info"><b>${esc(st)}</b>${meta?' · '+meta:''}</span>${next?`<button type="button" class="pc-next" data-next="${esc(i.id)}" aria-label="Move ${esc(i.title)} to ${esc(next)}">${esc(next)} →</button>`:''}</div></div>`}
function byPublishDate(a,b){return (a.date||'9999')<(b.date||'9999')?-1:(a.date||'9999')>(b.date||'9999')?1:0}
function renderBoard(){let all=items(),ready=all.filter(i=>['Ready','Published'].includes(i.status)).length;$('#content').innerHTML=`${window.SympleToday?SympleToday.panel():''}<div class="hero"><div><span class="eyebrow">YOUR ${esc(monthLabel().toUpperCase())} CANVAS</span><h2>A good month is in the making.</h2><p>${all.length} little opportunities to tell a bigger story.<br>Plan the idea. Gather the details. Make it happen.</p></div><div class="hero-art" aria-hidden="true"><div class="art-card"></div><div class="art-card second"></div><span class="spark"><i class="ic ic-sparkle" aria-hidden="true"></i></span></div></div><div class="metrics">${types.map((t,k)=>`<div class="metric"><div><b>${all.filter(i=>i.type===t).length.toString().padStart(2,'0')}</b><br><span>${t}s planned</span></div><i>${['<i class="ic ic-carousel" aria-hidden="true"></i>','<i class="ic ic-image" aria-hidden="true"></i>','<i class="ic ic-reel" aria-hidden="true"></i>'][k]}</i></div>`).join('')}<div class="metric"><div><b>${ready}<span> / ${all.length}</span></b><br><span>Ready to share</span></div><i><i class="ic ic-check" aria-hidden="true"></i></i></div></div>${window.SympleWorkflow?SympleWorkflow.deliverablesPanel():''}<div class="sectionhead"><h2>Your content lineup <span class="muted">(${all.length})</span></h2><div class="filters">${['All',...types].map(t=>`<button data-filter="${t}" class="${filter===t?'selected':''}">${t==='All'?'All content':t+'s'}</button>`).join('')}</div></div><div class="pcards">${all.filter(i=>filter==='All'||i.type===filter).slice().sort(byPublishDate).map(i=>planCard(i)).join('')}<button class="pc-add" id="addCard"><i class="ic ic-plus" aria-hidden="true"></i><span><b>Add content</b><small>Room for one more good idea</small></span></button></div>`;document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;renderBoard()});$('#addCard').onclick=()=>openItem();wireCards();document.querySelectorAll('[data-next]').forEach(b=>{b.onkeydown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();const it=state.items.find(x=>x.id===b.dataset.next);if(!it)return;const k=statuses.indexOf(statuses.includes(it.status)?it.status:'Idea');if(k>=statuses.length-1)return;it.status=statuses[k+1];save();renderBoard();toast(it.title+' moved to '+it.status+'.')}})}
function renderIdeas(){let ideas=state.ideas.filter(i=>i.clientId===clientId);$('#content').innerHTML=`<div class="note"><i class="ic ic-sparkle" aria-hidden="true"></i> Your own little swipe file. Save a link, upload a visual, then turn inspiration into a monthly content brief. Paste a public link to fetch its cover automatically. You can always upload your own image instead.</div><div class="sectionhead" style="margin-top:25px"><h2>${ideas.length} sparks worth keeping</h2><input class="search" id="ideaSearch" placeholder="Search your inspiration…" aria-label="Search inspiration"></div><div class="cards" id="ideaCards"></div>`;const draw=()=>{const q=$('#ideaSearch').value.toLowerCase();$('#ideaCards').innerHTML=ideas.filter(i=>(i.title+' '+i.concept+' '+i.pillar).toLowerCase().includes(q)).map(i=>card(i,true)).join('')+`<button id="addIdea" class="addcard"><b><i class="ic ic-sparkle" aria-hidden="true"></i></b>Found something good?<span class="muted">Save your next spark</span></button>`;$('#addIdea').onclick=()=>openIdea();wireCards()};$('#ideaSearch').oninput=draw;draw()}
const shootKey=()=>clientId+'|'+month;
function shootLocations(info,shots){const seen=[...new Set(shots.map(s=>s.location||s.item.location||'').filter(Boolean))],order=(info.order||[]).filter(l=>seen.includes(l));return [...order,...seen.filter(l=>!order.includes(l))]}
function clockText(minutes){const m=((minutes%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function renderShoot(){
 const key=shootKey(),info=(state.shoots[key]??={}),all=items(),shots=all.flatMap(i=>shotsOf(i).map(s=>({...s,item:i}))),done=shots.filter(s=>s.done).length,pct=shots.length?Math.round(done/shots.length*100):0;
 const split=v=>String(v||'').split(/[,•\n]/).map(x=>x.trim()).filter(Boolean);
 if(!Array.isArray(info.pack))info.pack=[...new Set(all.flatMap(i=>[i.props,...(i.shots||[]).map(s=>s.props)]).flatMap(split))].map(text=>({id:uid(),text,done:false}));
 if(typeof info.people!=='string')info.people=[...new Set(all.flatMap(i=>[i.talent,...(i.shots||[]).map(s=>s.talent)]).flatMap(split))].join(', ');
 const locs=shootLocations(info,shots),groups=[...locs.map(l=>[l,shots.filter(s=>(s.location||s.item.location)===l)]),['',shots.filter(s=>!(s.location||s.item.location))]].filter(([,ss])=>ss.length);
 const toMin=t=>/^\d{2}:\d{2}$/.test(t||'')?Number(t.slice(0,2))*60+Number(t.slice(3)):null,mins=l=>Number(info.mins?.[l])||Math.max(20,10*shots.filter(s=>(s.location||s.item.location)===l).length);
 let clock=toMin(info.time);const times={};locs.forEach(l=>{if(clock!==null){times[l]=clockText(clock)+'–'+clockText(clock+mins(l));clock+=mins(l)}});
 const wrap=toMin(info.wrap),over=clock!==null&&wrap!==null&&locs.length?clock-wrap:0;
 const early=info.date?all.filter(i=>/^\d{4}-\d{2}-\d{2}$/.test(i.date||'')&&i.date<info.date):[];
 const row=s=>{const needsLoc=!(s.location||s.item.location);return `<div class="shotrow-wrap"><label class="shotrow ${s.done?'checked':''}"><input type="checkbox" data-check="${esc(s.id)}" data-parent="${esc(s.item.id)}" ${s.done?'checked':''}><div><b>${esc(s.description||'Untitled shot')}</b><small>${esc((s.implicit?[s.item.type,(s.item.concept||'').slice(0,90)]:[s.item.title,s.type,s.move,s.angle,s.duration]).filter(Boolean).join(' · '))}</small>${s.dialogue?`<small>Dialogue: ${esc(s.dialogue)}</small>`:''}${s.notes?`<small>Edit notes: ${esc(s.notes)}</small>`:''}${s.shootNote?`<small>Set note: ${esc(s.shootNote)}</small>`:''}</div></label>${needsLoc?`<input class="sd-setloc" list="sdLocList" data-set-loc="${esc(s.item.id)}" placeholder="Set location" aria-label="Set location for ${esc(s.item.title)}">`:''}<button type="button" class="sd-open" data-open-item="${esc(s.item.id)}" aria-label="Open ${esc(s.item.title)}" title="Open content"><i class="ic ic-external" aria-hidden="true"></i></button></div>`};
 $('#content').innerHTML=`<div class="sd-top"><div class="sd-progress" aria-label="Shoot progress"><div><b>${done} of ${shots.length}</b> captured</div><div class="sd-bar"><span style="width:${pct}%"></span></div></div><div class="workflow-actions"><button type="button" class="rec-button" id="startShootMode"><span class="rec-dot" aria-hidden="true"></span> Start shoot mode</button><button type="button" id="openPrepBrief"><i class="ic ic-clipboard" aria-hidden="true"></i>Client prep brief</button><button type="button" id="openHandoff"><i class="ic ic-share" aria-hidden="true"></i>Post-shoot handoff</button></div></div>
 ${early.length?`<p class="sd-warn" role="status">${early.length===1?'1 post goes':early.length+' posts go'} live before this shoot date: ${esc(early.map(i=>i.title).join(', '))}. Move the shoot earlier or change their publish dates.</p>`:''}
 <div class="shoot-controls"><label>Shoot date<input id="shootDate" type="date" value="${esc(info.date||'')}"></label><label>Call time<input id="shootTime" type="time" value="${esc(info.time||'')}"></label><label>Wrap time<input id="shootWrap" type="time" value="${esc(info.wrap||'')}"></label><label style="flex:1">Day notes<input id="shootNotes" value="${esc(info.notes||'')}" placeholder="Parking, access, weather…"></label></div>
 <div class="sd-grid"><section class="clientbox sd-pack"><b>Packing list</b><ul>${info.pack.map(p=>`<li class="${p.done?'packed':''}"><label><input type="checkbox" data-pack="${esc(p.id)}" ${p.done?'checked':''}> <span>${esc(p.text)}</span></label><button type="button" data-unpack="${esc(p.id)}" aria-label="Remove ${esc(p.text)}">×</button></li>`).join('')}</ul><form id="packForm" class="sd-add"><input id="packInput" placeholder="Tripod, batteries, cups…" aria-label="Add to packing list" maxlength="120"><button type="submit">Add</button></form></section><section class="clientbox"><b>People</b><textarea id="shootPeople" rows="4" placeholder="Who’s coming, and how to reach them">${esc(info.people)}</textarea></section></div>
 <div class="sd-runhead"><h2>Run sheet</h2><p class="muted">${info.time?'Timed from your call time. Set minutes per location and put them in shooting order.':'Add a call time to turn this into a timeline.'}</p></div>
 ${over>0?`<p class="sd-warn" role="status">This plan runs ${over} min past your wrap time.</p>`:''}
 ${groups.map(([loc,ss])=>{const n=locs.indexOf(loc);return `<div class="shoot-block"><h3>${loc&&times[loc]?`<span class="sd-time">${times[loc]}</span>`:''}<span class="sd-loc"><i class="ic ic-pin" aria-hidden="true"></i> ${esc(loc||'Location to confirm')}</span>${loc?`<span class="sd-tools"><label>min<input type="number" min="5" max="600" step="5" data-mins="${esc(loc)}" value="${mins(loc)}" aria-label="Minutes at ${esc(loc)}"></label><button type="button" data-loc-move="${n}" data-step="-1" ${n===0?'disabled':''} aria-label="Move ${esc(loc)} earlier"><i class="ic ic-arrow-up" aria-hidden="true"></i></button><button type="button" data-loc-move="${n}" data-step="1" ${n===locs.length-1?'disabled':''} aria-label="Move ${esc(loc)} later"><i class="ic ic-arrow-down" aria-hidden="true"></i></button></span>`:''}</h3>${ss.map(row).join('')}</div>`}).join('')||'<div class="empty">Nothing to shoot yet.<p class="muted">Add content in the Monthly planner and it shows up here.</p></div>'}
 <datalist id="sdLocList">${locs.map(l=>`<option value="${esc(l)}">`).join('')}</datalist>`;
 const keep=()=>{save()};
 ['shootDate','shootTime','shootNotes','shootWrap'].forEach((id,k)=>$('#'+id).onchange=e=>{info[['date','time','notes','wrap'][k]]=e.target.value;keep();renderShoot()});
 $('#shootPeople').onchange=e=>{info.people=e.target.value.slice(0,2000);keep()};
 $('#packForm').onsubmit=e=>{e.preventDefault();const v=$('#packInput').value.trim();if(!v)return;split(v).forEach(text=>info.pack.push({id:uid(),text:text.slice(0,120),done:false}));keep();renderShoot();$('#packInput').focus()};
 document.querySelectorAll('[data-pack]').forEach(c=>c.onchange=()=>{const p=info.pack.find(x=>x.id===c.dataset.pack);if(p){p.done=c.checked;keep();renderShoot()}});
 document.querySelectorAll('[data-unpack]').forEach(b=>b.onclick=()=>{info.pack=info.pack.filter(x=>x.id!==b.dataset.unpack);keep();renderShoot()});
 document.querySelectorAll('[data-mins]').forEach(i=>i.onchange=()=>{const v=Math.min(600,Math.max(5,Math.round(Number(i.value)||0)));(info.mins??={})[i.dataset.mins]=v;keep();renderShoot()});
 document.querySelectorAll('[data-loc-move]').forEach(b=>b.onclick=()=>{const a=Number(b.dataset.locMove),z=a+Number(b.dataset.step),o=[...locs];[o[a],o[z]]=[o[z],o[a]];info.order=o;keep();renderShoot()});
 document.querySelectorAll('[data-set-loc]').forEach(i=>i.onchange=()=>{const v=i.value.trim().slice(0,100),it=state.items.find(x=>x.id===i.dataset.setLoc);if(!v||!it)return;it.location=v;keep();renderShoot();toast('Location set.')});
 document.querySelectorAll('[data-open-item]').forEach(b=>b.onclick=()=>openItem(b.dataset.openItem));
 if(window.SympleWorkflow){$('#startShootMode').onclick=SympleWorkflow.openShootMode;$('#openPrepBrief').onclick=SympleWorkflow.openPrepBrief;$('#openHandoff').onclick=SympleWorkflow.openHandoff}
 document.querySelectorAll('[data-check]').forEach(c=>c.onchange=()=>{shotsOf(state.items.find(i=>i.id===c.dataset.parent)).find(s=>s.id===c.dataset.check).done=c.checked;keep();renderShoot()});
}
function renderClients(){$('#content').innerHTML=`<div class="note">Each brand has its own monthly template: 4 carousels, 4 posts, 4 Reels by default. Creating for yourself? You’re one brand. Working with clients? Add a brand for each one.</div><div class="clientgrid" style="margin-top:24px">${state.clients.map(c=>`<div class="clientbox"><span class="eyebrow">BRAND WORKSPACE</span><h3>${esc(c.name)}</h3><p class="muted">${esc(c.audience||'Add audience and brand notes.')}</p><p>${(c.counts||[4,4,4]).map((n,k)=>`${n} ${types[k].toLowerCase()}s`).join(' · ')}</p><button data-client-edit="${c.id}">Edit profile & template<i class="ic ic-external" aria-hidden="true"></i></button></div>`).join('')}</div><p class="muted">${window.PlannerCloud?.storageKey()?'This workspace saves to your account. Keep a backup for an extra copy of your plans.':'Device storage is specific to this browser. Download a backup to move or safeguard all brands, images and plans.'}</p><button id="mobileBackup"><i class="ic ic-download" aria-hidden="true"></i>Download full backup</button> <button id="mobileRestore"><i class="ic ic-upload" aria-hidden="true"></i>Restore backup</button>`;document.querySelectorAll('[data-client-edit]').forEach(b=>b.onclick=()=>openClient(b.dataset.clientEdit));$('#mobileBackup').onclick=backup;$('#mobileRestore').onclick=()=>$('#restoreFile').click()}
function field(name,label,value='',kind='input',full=false,opts){let input=kind==='textarea'?`<textarea name="${name}">${esc(value)}</textarea>`:kind==='select'?`<select name="${name}">${opts.map(v=>`<option ${v===value?'selected':''}>${esc(v)}</option>`).join('')}</select>`:`<input name="${name}" value="${esc(value)}" type="${kind==='input'?'text':kind}" ${name==='title'||name==='name'||name==='month'?'required':''}>`;return `<label class="field ${full?'full':''}">${label}${input}</label>`}
function openItem(id,from){
  editKind='item';editing=id||null;
  draft=structuredClone(id?state.items.find(i=>i.id===id):{...blank(filter==='All'?'Reel':filter,items().length+1),...from,id:uid()});
  $('#dialogTitle').textContent=id?'Edit content':'New content';
  const extra=(draft.caption||'').trim()||(draft.slides||'').trim(),moreOpen=!!(draft.deal||draft.dueDate||extra);
  $('#fields').innerHTML=`${id&&window.SympleSignoff?SympleSignoff.note(draft):''}
    <div class="fieldgrid">
      ${field('title','Title',draft.title,'input',true)}
      ${field('type','Format',draft.type,'select',false,types)}
      ${field('status','Progress',draft.status,'select',false,statuses)}
      ${field('concept','Idea & script',draft.concept,'textarea',true)}
      ${field('date','Publish date',draft.date,'date')}
      ${field('location','Shoot location',draft.location||'')}
    </div>
    <details class="optional-details" ${draft.shots?.length?'open':''}><summary>Shot list <span>Optional</span></summary>
      <p class="form-hint">Every piece of content shows on Shoot day. Break it into shots only if that helps.</p>
      <div id="shotsEditor"></div><button type="button" id="addShot"><i class="ic ic-plus" aria-hidden="true"></i>Add a shot</button>
    </details>
    <details class="optional-details" ${moreOpen?'open':''}><summary>More <span>Inspiration, image, sponsor</span></summary>
      <div class="fieldgrid">
        ${field('reference','Inspiration link',draft.reference,'url',true)}
        ${safeURL(draft.reference)?`<a class="full" target="_blank" rel="noopener noreferrer" href="${esc(draft.reference)}">Open inspiration<i class="ic ic-external" aria-hidden="true"></i></a>`:''}
        ${imageField()}
        ${field('deal','Sponsored by (brand)',draft.deal||'')}${field('dueDate','Due to the brand by',draft.dueDate||'','date')}
        ${(draft.slides||'').trim()?field('slides','Slides / script (older notes)',draft.slides,'textarea',true):''}
        ${(draft.caption||'').trim()?field('caption','Caption (older notes)',draft.caption,'textarea',true):''}
      </div>
    </details>`;
  drawShots();$('#addShot').onclick=()=>{collectShots();(draft.shots??=[]).push({id:uid(),done:false});drawShots()};setupImage();showEditor();
}
let flushLinkPreview=null;
function publicPreviewURL(value){
  try{const u=new URL(value);const host=u.hostname.toLowerCase();
    if(!['https:','http:'].includes(u.protocol)||u.username||u.password||!host.includes('.')||host.endsWith('.local')||host.endsWith('.localhost')||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)||/^\d+\.\d+\.\d+\.\d+$/.test(host)||host.includes(':'))return '';
    u.hash='';return u.href;
  }catch{return ''}
}
function coverImage(item){
  if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(item.image||''))return item.image;
  return publicPreviewURL(item.previewImage);
}
function youtubeCover(value){
  const url=new URL(value),host=url.hostname.replace(/^www\./,'');let id='';
  if(host==='youtu.be')id=url.pathname.split('/')[1];
  if(host==='youtube.com'||host==='m.youtube.com')id=url.searchParams.get('v')||url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':'';
}
async function fetchLinkCover(value,signal){
  const url=publicPreviewURL(value);if(!url)throw Error('Use a public http or https link.');
  const direct=youtubeCover(url);if(direct)return direct;
  if(/\.(png|jpe?g|webp)(?:$|[?#])/i.test(url))return url;
  const response=await fetch('https://api.microlink.io/?'+new URLSearchParams({url}),{signal,referrerPolicy:'no-referrer'});
  if(response.status===429)throw Error('Preview service limit reached. Try later or upload a screenshot.');
  if(!response.ok)throw Error('Preview unavailable. Upload an image or screenshot instead.');
  const result=await response.json(),image=publicPreviewURL(result.data?.image?.url||result.data?.video?.thumbnail?.url);
  if(result.status!=='success'||!image)throw Error('This link has no accessible cover. Upload a screenshot instead.');
  return image;
}
function imageField(){return `<div class="field full"><label for="imageUpload">Card cover / visual reference</label><input type="file" id="imageUpload" accept="image/jpeg,image/png,image/webp"><small>Public links fetch covers automatically through Microlink. Uploaded images take priority. Links are sent to that service; private or restricted posts may need a screenshot.</small><div id="linkPreviewStatus" role="status" aria-live="polite"></div><div id="imagePreview"></div><button type="button" id="retryCover"><i class="ic ic-refresh" aria-hidden="true"></i>Fetch cover from link</button></div>`}
function setupImage(){
  const target=draft,reference=$('[name=reference]'),status=$('#linkPreviewStatus');let controller,timer,pending=null,activeURL='';
  function message(text){status.textContent=text}
  function preview(){const image=coverImage(target);$('#imagePreview').innerHTML=image?`<img class="inspiration-image" referrerpolicy="no-referrer" src="${esc(image)}" alt="Card cover preview"><button id="removeImage" type="button">Remove ${target.image?'uploaded image':'link cover'}</button>`:'';
    const img=$('#imagePreview img');if(img)img.onerror=()=>{img.hidden=true;message('The cover is no longer accessible. Try fetching again or upload a screenshot.')};
    if($('#removeImage'))$('#removeImage').onclick=()=>{if(target.image)target.image='';else{target.previewImage='';target.previewSuppressed=publicPreviewURL(reference.value)}preview()};
  }
  function fetchPreview(force=false){
    clearTimeout(timer);const url=publicPreviewURL(reference.value);
    if(!url){controller?.abort();pending=null;activeURL='';target.previewImage='';target.previewFor='';preview();message(reference.value?'Enter a public http or https link.':'Add an inspiration link to get a cover automatically.');return Promise.resolve()}
    if(!force&&url===activeURL&&pending&&!controller?.signal.aborted)return pending;
    if(!force&&url===target.previewFor&&target.previewImage){preview();return Promise.resolve()}
    if(!force&&target.previewSuppressed===url)return Promise.resolve();
    controller?.abort();controller=new AbortController();const request=controller;activeURL=url;
    target.previewImage='';target.previewFor=url;target.previewSuppressed='';preview();message('Finding the cover image…');
    const timeout=setTimeout(()=>request.abort(),12000);
    pending=(async()=>{try{const image=await fetchLinkCover(url,request.signal);
      if(request.signal.aborted||draft!==target||publicPreviewURL(reference.value)!==url)return;
      target.previewImage=image;target.previewFor=url;preview();message(target.image?'Link cover found. Your uploaded image remains the card cover.':'Cover found — it will be used on this card.');
    }catch(error){if(draft!==target||request!==controller)return;message(request.signal.aborted?'Preview timed out. Try again or upload a screenshot.':error.message)}finally{clearTimeout(timeout);if(request===controller)pending=null}})();return pending;
  }
  preview();message(target.image?'Your uploaded image is the card cover.':target.previewImage?'Cover loaded from your inspiration link.':'Add an inspiration link to get a cover automatically.');
  reference.oninput=()=>{controller?.abort();clearTimeout(timer);if(target.previewFor!==publicPreviewURL(reference.value)){target.previewImage='';preview()}timer=setTimeout(()=>fetchPreview(),650)};
  reference.onchange=()=>fetchPreview();$('#retryCover').onclick=()=>fetchPreview(true);flushLinkPreview=()=>fetchPreview();
  if(reference.value&&!target.image&&!target.previewImage)fetchPreview();
  $('#editor').addEventListener('close',()=>{clearTimeout(timer);controller?.abort()},{once:true});
  $('#imageUpload').onchange=e=>{const f=e.target.files[0];if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)){toast('Choose a JPG, PNG or WebP image.');return}
    const img=new Image,url=URL.createObjectURL(f);img.onload=()=>{if(draft!==target){URL.revokeObjectURL(url);return}const canvas=document.createElement('canvas'),scale=Math.min(1,900/img.width,900/img.height);canvas.width=img.width*scale;canvas.height=img.height*scale;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);target.image=canvas.toDataURL('image/jpeg',.7);URL.revokeObjectURL(url);preview();message('Your uploaded image is the card cover.')};img.onerror=()=>{URL.revokeObjectURL(url);toast('This image could not be loaded.')};img.src=url;
  };
}
function drawShots(){const last=(draft.shots||[]).length-1;$('#shotsEditor').innerHTML=(draft.shots||[]).map((s,n)=>`<div class="shoteditor" data-shot="${n}"><h4>SHOT ${String(n+1).padStart(2,'0')}<span class="shot-actions"><button type="button" data-shot-move="${n}" data-step="-1" ${n===0?'disabled':''} aria-label="Move shot ${n+1} up" title="Move up"><i class="ic ic-arrow-up" aria-hidden="true"></i></button><button type="button" data-shot-move="${n}" data-step="1" ${n===last?'disabled':''} aria-label="Move shot ${n+1} down" title="Move down"><i class="ic ic-arrow-down" aria-hidden="true"></i></button><button type="button" data-shot-copy="${n}" aria-label="Duplicate shot ${n+1}" title="Duplicate">Duplicate</button><button type="button" data-remove-shot="${n}" aria-label="Remove shot ${n+1}" title="Remove">×</button></span></h4><div class="fieldgrid">${[['description','What to capture','textarea',true],['type','Shot size','input',false,'Wide, medium, close-up'],['move','Camera move','input',false,'Static, pan, push in'],['duration','Duration','input',false,'3 sec'],['location','Location'],['notes','Notes','textarea',true]].map(([k,l,t,f,ph])=>field('shot_'+n+'_'+k,l,s[k],t||'input',f).replace(ph?/<(input|textarea)/:/$^/,m=>m+` placeholder="${ph}"`)).join('')}</div></div>`).join('');const edit=fn=>{collectShots();fn();drawShots()};document.querySelectorAll('[data-remove-shot]').forEach(b=>b.onclick=()=>edit(()=>draft.shots.splice(Number(b.dataset.removeShot),1)));document.querySelectorAll('[data-shot-move]').forEach(b=>b.onclick=()=>edit(()=>{const a=Number(b.dataset.shotMove),z=a+Number(b.dataset.step);[draft.shots[a],draft.shots[z]]=[draft.shots[z],draft.shots[a]]}));document.querySelectorAll('[data-shot-copy]').forEach(b=>b.onclick=()=>edit(()=>{const n=Number(b.dataset.shotCopy);draft.shots.splice(n+1,0,{...structuredClone(draft.shots[n]),id:uid(),done:false})}))}
function collectShots(){document.querySelectorAll('[data-shot]').forEach(el=>{const n=Number(el.dataset.shot);el.querySelectorAll('input,textarea').forEach(inp=>draft.shots[n][inp.name.split('_').slice(2).join('_')]=inp.value)})}
function openIdea(id){editing=id||null;editKind='idea';draft=structuredClone(id?state.ideas.find(i=>i.id===id):{id:uid(),clientId,type:'Reel',title:'',concept:'',reference:'',image:'',pillar:''});$('#dialogTitle').textContent='Keep that creative spark.';$('#fields').innerHTML=`<div class="fieldgrid">${field('title','Give this inspiration a name',draft.title,'input',true)}${field('type','Best suited for',draft.type,'select',false,types)}${field('reference','Reference URL',draft.reference,'url',true)}${safeURL(draft.reference)?`<a class="full" href="${esc(draft.reference)}" target="_blank" rel="noopener noreferrer">Open reference<i class="ic ic-external" aria-hidden="true"></i></a>`:''}${field('concept','What works / how I could adapt it',draft.concept,'textarea',true)}${imageField()}</div>${id?'<button type="button" id="useIdea" style="margin-top:20px"><i class="ic ic-share" aria-hidden="true"></i>Turn into content for '+esc(monthLabel())+'</button>':''}`;setupImage();showEditor();if(id)$('#useIdea').onclick=()=>{let data=Object.fromEntries(new FormData($('#editForm')));const from={...draft,...data,status:'Idea'};delete from.id;delete from.clientId;$('#editor').close();openItem(null,from)}}
function openClient(id){flushLinkPreview=null;editing=id||null;editKind='client';draft=structuredClone(id?state.clients.find(c=>c.id===id):{id:uid(),name:'',audience:'',tone:'',pillars:'',counts:[4,4,4]});$('#dialogTitle').textContent='A little brand context.';$('#fields').innerHTML=`<div class="fieldgrid">${field('name','Brand name',draft.name,'input',true)}${field('audience','Audience',draft.audience,'textarea',true)}${field('tone','Tone of voice',draft.tone,'textarea',true)}${field('pillars','Content pillars (comma separated)',draft.pillars,'textarea',true)}${types.map((t,k)=>field('count'+k,t+'s per month',draft.counts[k],'number')).join('')}</div><p class="muted">Template counts apply to fresh months. Existing plans stay as they are.</p>`;document.querySelectorAll('input[type=number]').forEach(i=>{i.min=0;i.max=30});showEditor()}
// Require both ends of a gesture outside the panel so dragging from a field
// onto the backdrop does not dismiss the form.
const editorDialog=$('#editor');
let startedOutsideEditor=false;
function outsideEditor(event){
  const rect=editorDialog.getBoundingClientRect();
  return event.target===editorDialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom);
}
editorDialog.addEventListener('pointerdown',event=>{startedOutsideEditor=outsideEditor(event)});
editorDialog.addEventListener('pointercancel',()=>{startedOutsideEditor=false});
editorDialog.addEventListener('click',event=>{
  if(startedOutsideEditor&&outsideEditor(event))editorDialog.close();
  startedOutsideEditor=false;
});
function showEditor(){upgradeRich($('#editor'),draft,()=>{});$('#deleteItem').hidden=!editing||editKind==='client';$('#editor').showModal()}
$('#editForm').onsubmit=async e=>{e.preventDefault();const form=e.target,submit=form.querySelector('[type=submit]'),target=draft;if(submit.disabled)return;submit.disabled=true;const originalText=submit.textContent;try{if(flushLinkPreview){submit.textContent='Saving cover…';await flushLinkPreview()}if(target!==draft||!$('#editor').open)return;const data=Object.fromEntries(new FormData(e.target));Object.keys(data).filter(k=>k.startsWith('shot_')).forEach(k=>delete data[k]);if(editKind==='item')collectShots();Object.assign(draft,data);if(editKind==='item'&&/^\d{4}-\d{2}-\d{2}$/.test(draft.date||''))draft.month=draft.date.slice(0,7);if(editKind==='client'){draft.counts=[0,1,2].map(k=>Math.min(30,Math.max(0,Number(data['count'+k])||0)));[0,1,2].forEach(k=>delete draft['count'+k])}const list=editKind==='item'?state.items:editKind==='idea'?state.ideas:state.clients;const index=list.findIndex(i=>i.id===editing);if(index>=0)list[index]=draft;else list.push(draft);if(editKind==='item'&&draft.month)month=draft.month;if(editKind==='client')clientId=draft.id;save();$('#editor').close();render();toast('Saved. One step closer to making it happen.')}finally{submit.disabled=false;submit.textContent=originalText}};
$('#deleteItem').onclick=()=>{if(!confirm('Delete this '+(editKind==='idea'?'inspiration':'content brief')+'?'))return;const k=editKind==='idea'?'ideas':'items';state[k]=state[k].filter(i=>i.id!==editing);save();$('#editor').close();render()};
function safeURL(s){try{return ['https:','http:'].includes(new URL(s).protocol)}catch{return false}}
function exportHTML(){return window.PlaybookExport.document({client:structuredClone(client()),month:monthLabel(),items:structuredClone(items()),shoot:structuredClone(state.shoots[shootKey()]||{}),covers:Object.fromEntries(items().map(i=>[i.id,coverImage(i)]))})}
function openPlaybookExport(){
 const html=exportHTML(),preview=window.open('','_blank');
 if(!preview){download(html,client().name.replace(/[^a-z0-9]/gi,'-')+'-'+month+'-playbook.html','text/html');toast('Preview blocked. Open the downloaded playbook to print or save as PDF.');return}
 preview.document.open();preview.document.write(html);preview.document.close();preview.opener=null;$('#exportDialog').close();
}
function download(data,name,mime){const url=URL.createObjectURL(new Blob([data],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function backup(){download(JSON.stringify(state,null,2),'sympleshot-backup-'+new Date().toISOString().slice(0,10)+'.json','application/json');toast('Full studio backup downloaded.')}
$('#backup').onclick=backup;$('#restore').onclick=()=>$('#restoreFile').click();$('#restoreFile').onchange=async e=>{try{const next=JSON.parse(await e.target.files[0].text());if(next.version!==1||!Array.isArray(next.clients)||!next.clients.length||!Array.isArray(next.items)||!Array.isArray(next.ideas)||typeof next.shoots!=='object')throw Error();if(!next.clients.every(c=>typeof c.id==='string'&&typeof c.name==='string'&&Array.isArray(c.counts))||!next.items.every(i=>typeof i.id==='string'&&types.includes(i.type)&&Array.isArray(i.shots))||![...next.items,...next.ideas].every(i=>!i.image||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(i.image)))throw Error();if(!confirm('Replace all current studio data with this backup? Download a backup first if you need to keep the current data.'))return;state=next;clientId=next.clients.some(c=>c.id===next.selectedClient)?next.selectedClient:next.clients[0].id;month=/^\d{4}-\d{2}$/.test(next.selectedMonth)?next.selectedMonth:initialMonth;save();render();toast('Your studio has been restored.')}catch{toast('Could not restore. Choose a valid Sympleshot or Content Playground backup.')}e.target.value=''};
$('#pdf').onclick=openPlaybookExport;$('#word').onclick=()=>{download(exportHTML(),client().name.replace(/[^a-z0-9]/gi,'-')+'-'+month+'-playbook.html','text/html');toast('Slide playbook downloaded. Open it to print or save as PDF.')};$('#export').onclick=()=>$('#exportDialog').showModal();$('#newMonth').onclick=()=>template();$('#newContent').onclick=()=>view==='ideas'?openIdea():view==='clients'?openClient():openItem();$('#clientSelect').onchange=e=>{clientId=e.target.value;filter='All';save();render()};$('#monthSelect').onchange=e=>{if(e.target.value){month=e.target.value;save();render()}};document.querySelectorAll('nav button[data-view]').forEach(b=>b.onclick=()=>{closeProfile();view=b.dataset.view;render()});if(!accountsEnabled)render();

// Only text, basic emphasis and explicit hex colors are retained.
function safeRich(html){
 const doc=new DOMParser().parseFromString(String(html),'text/html');
 const walk=node=>{if(node.nodeType===3)return esc(node.textContent);if(node.nodeType!==1)return '';const tag=node.tagName.toLowerCase();if(['script','style','iframe','object'].includes(tag))return '';const inside=[...node.childNodes].map(walk).join('');if(tag==='br')return '<br>';if(['b','strong','i','em','u'].includes(tag))return `<${tag}>${inside}</${tag}>`;if(['div','p'].includes(tag))return `<div>${inside}</div>`;const color=node.style?.color;const match=color?.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);if(match&&match.slice(1).every(n=>Number(n)<=255))return `<span style="color:rgb(${match.slice(1).join(',')})">${inside}</span>`;if(/^#[0-9a-f]{6}$/i.test(color||''))return `<span style="color:${color}">${inside}</span>`;return inside};
 return [...doc.body.childNodes].map(walk).join('');
}
function upgradeRich(panel,story,onChange){
 panel.querySelectorAll('textarea[name],textarea[data-shot]').forEach(input=>{
 if(input.dataset.richReady)return;input.dataset.richReady='true';
 const target=input.dataset.shot!==undefined?story.shots[Number(input.dataset.shot)]:story;
 const key=input.dataset.key||input.name;
 const wrap=document.createElement('div');wrap.className='rich-wrap';
 const tools=document.createElement('div');tools.className='rich-tools';tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','Text formatting');
 const editor=document.createElement('div');editor.className='rich-editor';editor.contentEditable='true';editor.setAttribute('role','textbox');editor.setAttribute('aria-multiline','true');editor.setAttribute('aria-label',input.closest('label')?.firstChild?.textContent||'Text');
 if(target.richText?.[key])editor.innerHTML=safeRich(target.richText[key]);else editor.textContent=input.value;
 input.hidden=true;input.after(wrap);wrap.append(tools,editor);
 const sync=()=>{input.value=editor.innerText;target[key]=input.value;(target.richText??={})[key]=safeRich(editor.innerHTML);onChange()};
 let range=null;const capture=()=>{const selection=window.getSelection();if(selection.rangeCount&&editor.contains(selection.anchorNode))range=selection.getRangeAt(0).cloneRange()};editor.addEventListener('keyup',capture);editor.addEventListener('mouseup',capture);
 const apply=(command,value)=>{editor.focus();if(range){const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)}document.execCommand(command,false,value);capture();sync()};
 [['bold','B','Bold'],['italic','I','Italic'],['underline','U','Underline']].forEach(([command,label,title])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onmousedown=e=>e.preventDefault();b.onclick=()=>apply(command);tools.append(b)});
 const color=document.createElement('input');color.type='color';color.value='#292a26';color.title='Text color';color.setAttribute('aria-label','Text color');color.oninput=()=>apply('foreColor',color.value);tools.append(color);
 editor.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&!e.altKey&&['b','i','u'].includes(e.key.toLowerCase())){e.preventDefault();capture();apply({b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()])}});editor.oninput=sync;editor.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
 });
}

// Profile is exclusive with content-page navigation.
function updateNavigation(){
 const open=!!$('#accountBar')&&!$('#accountBar').hidden;
 document.querySelectorAll('nav button[data-view]').forEach(button=>{const active=!open&&button.dataset.view===view;button.classList.toggle('active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current')});
 const profile=$('#profileNav');profile.classList.toggle('active',open);profile.setAttribute('aria-expanded',String(open));if(open){profile.setAttribute('aria-current','page');$('#viewlabel').textContent='Profile'}else profile.removeAttribute('aria-current');
 document.querySelector('.workspace').hidden=open;
 try{sessionStorage.setItem('sym-view',open?'profile':view)}catch{}
}
function closeProfile(){if($('#accountBar'))$('#accountBar').hidden=true;$('#profileNav').setAttribute('aria-expanded','false');document.querySelector('.workspace').hidden=false;}
function toggleProfile(){const bar=$('#accountBar');if(!bar){toast('Account settings are not configured for this copy.');return}bar.hidden=!bar.hidden;render()}
$('#profileNav').onclick=toggleProfile;
function planContentMove(records,selectedClient,sourceMonth,ids,targetMonth,options={}){
 if(!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(targetMonth)||Number(targetMonth.slice(0,4))<1)throw Error('Choose a valid destination month.');
 const date=options.date||'';
 if(date){const parsed=new Date(date+'T12:00:00Z');if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date.slice(0,7)!==targetMonth)throw Error('Choose a publish date in the destination month.')}
 const selected=new Set(ids),last=new Date(targetMonth+'-01T12:00:00Z');last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 return records.filter(item=>item.clientId===selectedClient&&item.month===sourceMonth&&selected.has(item.id)).map(item=>{
  let nextDate=item.date||'';
  if(date)nextDate=date;else if(options.shiftDates!==false&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(nextDate)){const day=Math.min(Math.max(1,Number(nextDate.slice(8))),last.getUTCDate());nextDate=targetMonth+'-'+String(day).padStart(2,'0')}
  return {id:item.id,beforeMonth:item.month,beforeDate:item.date,month:targetMonth,date:nextDate};
 }).filter(change=>change.month!==change.beforeMonth||change.date!==(change.beforeDate||''));
}
function updateMoveControls(){
 const button=$('#moveContents');if(button){button.hidden=!['board','shoot'].includes(view);button.disabled=!items().length;button.onclick=openMoveContents}
 let notice=$('#moveNotice');if(!notice){notice=document.createElement('div');notice.id='moveNotice';notice.className='move-notice';document.querySelector('.toolbar').after(notice)}
 const key=window.PlannerCloud?.storageKey()||null;
 if(lastContentMove&&(lastContentMove.state!==state||lastContentMove.key!==key||lastContentMove.clientId!==clientId))lastContentMove=null;
 notice.hidden=!lastContentMove;if(lastContentMove){notice.replaceChildren();const text=document.createElement('span');text.textContent=lastContentMove.changes.length+' content cards moved. ';const undo=document.createElement('button');undo.textContent='Undo move';undo.type='button';undo.onclick=undoContentMove;notice.append(text,undo)}
}
function openMoveContents(){
 const source=items();if(!source.length)return;const originalMonth=month,originalClient=clientId,originalState=state,originalKey=window.PlannerCloud?.storageKey()||null;
 let dialog=$('#moveDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='moveDialog';document.body.append(dialog)}
 dialog.innerHTML=`<form id="moveForm"><div class="dialoghead"><div><p class="eyebrow">RESCHEDULE CONTENT</p><h2>Move content to another month</h2></div><button type="button" class="close" id="closeMove" aria-label="Close move content">×</button></div><p>Choose the cards to move from ${esc(monthLabel())}. Their scripts, images, shots and comments move with them.</p><div class="move-select-head"><label><input id="moveSelectAll" type="checkbox" checked> Select all</label><span id="moveCount"></span></div><div class="move-list">${source.map(item=>`<label><input type="checkbox" name="contentId" value="${esc(item.id)}" checked><span><b>${esc(item.title||'Untitled')}</b><small>${esc(item.type)}${item.date?' · '+esc(item.date):''}</small></span></label>`).join('')}</div><div class="fieldgrid"><label class="field">Destination month<input id="moveMonth" type="month" required></label><label class="field">Set one publish date (optional)<input id="moveDate" type="date"></label></div><label class="move-date-option"><input id="moveShiftDates" type="checkbox" checked> Move existing publish dates to the new month, keeping the day.</label><p class="muted">Unscheduled cards stay unscheduled. Days beyond the end of the new month use its last day. Setting one publish date gives every selected card that date.</p><p id="moveDestination" class="muted"></p><p id="moveError" role="alert"></p><div class="dialogfoot"><button id="submitMove" class="dark" type="submit">Move selected content</button></div></form>`;
 const sync=()=>{const boxes=[...dialog.querySelectorAll('[name=contentId]')],count=boxes.filter(b=>b.checked).length;$('#moveCount').textContent=count+' selected';$('#moveSelectAll').checked=count===boxes.length;$('#moveSelectAll').indeterminate=count>0&&count<boxes.length;$('#submitMove').disabled=!count;const target=$('#moveMonth').value,existing=state.items.filter(i=>i.clientId===originalClient&&i.month===target).length;$('#moveDestination').textContent=target&&target!==originalMonth?existing+' existing cards in the destination will be kept.':'';};
 $('#moveSelectAll').onchange=e=>{dialog.querySelectorAll('[name=contentId]').forEach(b=>b.checked=e.target.checked);sync()};dialog.querySelectorAll('[name=contentId]').forEach(b=>b.onchange=sync);$('#moveMonth').onchange=sync;$('#moveDate').onchange=e=>{if(e.target.value)$('#moveMonth').value=e.target.value.slice(0,7);sync()};$('#closeMove').onclick=()=>dialog.close();
 $('#moveForm').onsubmit=event=>{event.preventDefault();$('#moveError').textContent='';
  try{
   if(state!==originalState||clientId!==originalClient||month!==originalMonth||(window.PlannerCloud?.storageKey()||null)!==originalKey)throw Error('The workspace changed. Close this dialog and try again.');
   const ids=[...dialog.querySelectorAll('[name=contentId]:checked')].map(b=>b.value);if(!ids.length)throw Error('Select at least one card.');
   const changes=planContentMove(state.items,clientId,month,ids,$('#moveMonth').value,{shiftDates:$('#moveShiftDates').checked,date:$('#moveDate').value});if(!changes.length)throw Error('Choose a different month or a new publish date.');
   changes.forEach(change=>{const item=state.items.find(i=>i.id===change.id);item.month=change.month;item.date=change.date});month=$('#moveMonth').value;
   if(!save()){changes.forEach(change=>{const item=state.items.find(i=>i.id===change.id);item.month=change.beforeMonth;item.date=change.beforeDate});month=originalMonth;state.selectedMonth=originalMonth;throw Error('Could not save the move. Your original content is unchanged. Download a backup and try again.')}
   lastContentMove={changes,state,key:originalKey,clientId,sourceMonth:originalMonth};filter='All';dialog.close();render();toast(changes.length+' content cards moved.');
  }catch(error){$('#moveError').textContent=error.message}
 };
 sync();dialog.showModal();
}
function undoContentMove(){
 const move=lastContentMove;if(!move||move.state!==state||move.key!==(window.PlannerCloud?.storageKey()||null))return;
 const valid=move.changes.every(change=>{const item=state.items.find(i=>i.id===change.id);return item&&item.month===change.month&&(item.date||'')===change.date});if(!valid){toast('Some dates changed after this move. Move those cards again to adjust them.');return}
 move.changes.forEach(change=>{const item=state.items.find(i=>i.id===change.id);item.month=change.beforeMonth;item.date=change.beforeDate});const currentMonth=month;month=move.sourceMonth;
 if(!save()){move.changes.forEach(change=>{const item=state.items.find(i=>i.id===change.id);item.month=change.month;item.date=change.date});month=currentMonth;state.selectedMonth=currentMonth;toast('Could not save the undo. Try again.');return}
 lastContentMove=null;render();toast('Content move undone.');
}

// Compact navigation on phones and tablets; desktop navigation stays visible.
(()=>{
 const toggle=$('#navToggle'),nav=$('#primaryNavigation'),bar=toggle.closest('aside'),compact=window.matchMedia('(max-width: 1024px)');
 const reveal=bar.querySelector('.nav-reveal'),drawerHead=document.createElement('div');drawerHead.className='drawer-head';{const logo=bar.querySelector('.brand-logo')?.cloneNode();if(logo){logo.removeAttribute('id');drawerHead.append(logo)}const close=document.createElement('button');close.type='button';close.className='drawer-close';close.setAttribute('aria-label','Close menu');close.innerHTML='<i class="ic ic-close" aria-hidden="true"></i>';close.onclick=()=>{setOpen(false);toggle.focus()};drawerHead.append(close)}reveal?.prepend(drawerHead);const scrim=document.createElement('div');scrim.className='nav-scrim';scrim.setAttribute('aria-hidden','true');document.body.append(scrim);
 const isOpen=()=>bar.classList.contains('nav-open');
 const setOpen=open=>{const expanded=compact.matches&&open;bar.classList.toggle('nav-open',expanded);toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',expanded?'Close navigation menu':'Open navigation menu');$('#navToggleIcon').className='ic '+(expanded?'ic-close':'ic-menu');nav.setAttribute('aria-hidden',String(compact.matches&&!expanded));nav.inert=compact.matches&&!expanded;drawerHead.inert=!expanded;document.documentElement.classList.toggle('drawer-open',expanded);if(expanded)setTimeout(()=>nav.querySelector('[aria-current],button')?.focus({preventScroll:true}),60);};
 toggle.onclick=()=>setOpen(!isOpen());
 nav.addEventListener('click',event=>{if(!event.target.closest('button')||!compact.matches)return;setOpen(false);const profileOpen=!!$('#accountBar')&&!$('#accountBar').hidden;const target=profileOpen?$('#accountBar'):$('#pageTitle');if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true})}});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&compact.matches&&isOpen()){setOpen(false);toggle.focus()}});
 document.addEventListener('pointerdown',event=>{if(compact.matches&&isOpen()&&!bar.contains(event.target)){const restore=nav.contains(document.activeElement);setOpen(false);if(restore)toggle.focus()}});
 const reset=()=>{setOpen(false);if(compact.matches&&nav.contains(document.activeElement))toggle.focus()};let viewportWidth=window.innerWidth;compact.addEventListener('change',reset);window.addEventListener('resize',()=>{if(window.innerWidth!==viewportWidth){viewportWidth=window.innerWidth;reset()}});setOpen(false);
})();

// Preferences are scoped to the current account, independent of shared plans.
function applyAccountPreferences(preferences={},landing=false){
 window.PlannerPreferences={textSize:preferences.textSize==='larger'?'larger':'normal',dateFormat:preferences.dateFormat==='iso'?'iso':'readable',motion:preferences.motion==='reduce'?'reduce':'system'};
 document.body.dataset.textSize=window.PlannerPreferences.textSize;document.body.dataset.motion=window.PlannerPreferences.motion;
 if(landing&&!window.restoredView&&['board','ideas','shoot','clients'].includes(preferences.landing))view=preferences.landing;
 if(!document.body.classList.contains('cloud-locked'))render();
}
function formatContentDate(value){if(window.PlannerPreferences?.dateFormat==='iso')return String(value);return new Date(value+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})}
/* Only surface the save status when something needs attention. */
(()=>{const s=document.getElementById('saveState');if(!s)return;const check=()=>s.classList.toggle('warn',/^\s*⚠/.test(s.textContent));new MutationObserver(check).observe(s,{childList:true,characterData:true,subtree:true});check()})();
