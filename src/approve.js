// Client approval page: opens a shared brand-month with the code in the URL fragment (#t=...),
// and saves Approve / Change / Skip plus a comment per idea. No account; only the two public
// sign-off functions are called. Needs supabase/signoff.sql.
const LOGO="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -700 5406 856'%3E%3Cg transform='scale%281%2C-1%29'%3E%3Cpath transform='translate%280 0%29' d='M267 -14Q214 -14 168.5 -3.5Q123 7 89.5 30.0Q56 53 38.5 91.5Q21 130 24 185L165 197Q167 164 180.0 142.5Q193 121 216.0 111.0Q239 101 272 101Q303 101 325.5 111.5Q348 122 348 147Q348 160 340.0 168.5Q332 177 310.5 184.5Q289 192 248 202Q197 215 156.0 228.0Q115 241 86.0 259.0Q57 277 42.0 303.5Q27 330 27 369Q27 424 56.5 462.5Q86 501 138.0 521.5Q190 542 258 542Q319 542 372.0 523.0Q425 504 455.5 461.0Q486 418 478 347L340 334Q343 363 332.0 383.5Q321 404 300.0 414.5Q279 425 249 425Q215 425 196.5 412.5Q178 400 178 381Q178 366 189.5 355.5Q201 345 225.5 337.5Q250 330 289 321Q323 314 360.0 303.0Q397 292 429.0 273.5Q461 255 481.0 225.0Q501 195 501 149Q501 100 474.0 63.0Q447 26 395.0 6.0Q343 -14 267 -14Z' fill='%231F1B16'/%3E%3Cpath transform='translate%28489 0%29' d='M225 -156Q195 -156 159.0 -151.0Q123 -146 87.0 -135.0Q51 -124 20 -107L57 56Q93 22 137.5 8.0Q182 -6 217 -6Q266 -6 299.5 13.5Q333 33 350.0 70.5Q367 108 367 162V254H358Q356 184 335.5 139.5Q315 95 280.0 74.0Q245 53 199 53Q142 53 104.5 82.0Q67 111 48.0 169.0Q29 227 29 314V528H190V356Q190 271 208.0 232.0Q226 193 265 193Q285 193 300.5 203.5Q316 214 326.0 235.5Q336 257 341.0 289.5Q346 322 346 365V528H507V156Q507 102 496.0 54.5Q485 7 463.0 -31.5Q441 -70 407.5 -98.0Q374 -126 328.5 -141.0Q283 -156 225 -156Z' fill='%231F1B16'/%3E%3Cpath transform='translate%281000 0%29' d='M36 0V293V528H173V313H181Q188 397 208.5 447.0Q229 497 263.5 519.5Q298 542 346 542Q396 542 427.0 517.5Q458 493 473.0 442.5Q488 392 487 313H495Q502 396 524.0 446.0Q546 496 582.0 519.0Q618 542 667 542Q708 542 738.0 527.0Q768 512 788.5 482.0Q809 452 819.0 406.5Q829 361 829 300V0H667V286Q667 324 660.5 349.5Q654 375 641.0 387.5Q628 400 608 400Q582 400 560.0 376.5Q538 353 524.5 306.0Q511 259 511 187V0H353V290Q353 328 346.5 352.0Q340 376 326.5 388.0Q313 400 293 400Q268 400 246.5 379.5Q225 359 211.5 312.0Q198 265 198 187V0Z' fill='%231F1B16'/%3E%3Cpath transform='translate%281832 0%29' d='M36 -148V340V528H178V365H185Q196 424 218.0 463.5Q240 503 274.5 522.5Q309 542 358 542Q420 542 463.5 510.5Q507 479 529.5 417.5Q552 356 552 266Q552 169 526.5 107.0Q501 45 457.0 15.5Q413 -14 357 -14Q312 -14 277.5 5.0Q243 24 220.5 63.5Q198 103 189 163H180Q185 134 189.0 102.5Q193 71 195.5 40.5Q198 10 198 -18V-148ZM296 119Q328 119 348.5 139.0Q369 159 378.5 191.5Q388 224 388 260Q388 300 377.5 332.5Q367 365 346.5 384.5Q326 404 296 404Q277 404 259.0 395.5Q241 387 227.0 369.5Q213 352 204.5 325.0Q196 298 196 260V254Q196 224 202.0 202.0Q208 180 218.0 164.0Q228 148 241.0 138.0Q254 128 268.0 123.5Q282 119 296 119Z' fill='%231F1B16'/%3E%3Cpath transform='translate%282378 0%29' d='M36 0V700H198V0Z' fill='%231F1B16'/%3E%3Cpath transform='translate%282584 0%29' d='M287 -14Q212 -14 161.5 7.5Q111 29 80.0 66.5Q49 104 35.5 152.0Q22 200 22 253Q22 310 36.5 362.0Q51 414 81.5 454.5Q112 495 160.5 518.5Q209 542 277 542Q345 542 393.5 518.5Q442 495 471.0 453.0Q500 411 508.5 356.0Q517 301 506 237L123 231V319L382 324L361 273Q367 319 359.5 350.5Q352 382 332.0 398.5Q312 415 277 415Q240 415 218.0 396.0Q196 377 187.0 342.5Q178 308 178 261Q178 180 205.0 143.0Q232 106 288 106Q312 106 328.0 112.0Q344 118 354.0 129.5Q364 141 368.0 157.5Q372 174 371 195L519 187Q522 154 512.5 119.0Q503 84 477.0 54.0Q451 24 404.5 5.0Q358 -14 287 -14Z' fill='%231F1B16'/%3E%3Cpath transform='translate%283138 0%29' d='M267 -14Q214 -14 168.5 -3.5Q123 7 89.5 30.0Q56 53 38.5 91.5Q21 130 24 185L165 197Q167 164 180.0 142.5Q193 121 216.0 111.0Q239 101 272 101Q303 101 325.5 111.5Q348 122 348 147Q348 160 340.0 168.5Q332 177 310.5 184.5Q289 192 248 202Q197 215 156.0 228.0Q115 241 86.0 259.0Q57 277 42.0 303.5Q27 330 27 369Q27 424 56.5 462.5Q86 501 138.0 521.5Q190 542 258 542Q319 542 372.0 523.0Q425 504 455.5 461.0Q486 418 478 347L340 334Q343 363 332.0 383.5Q321 404 300.0 414.5Q279 425 249 425Q215 425 196.5 412.5Q178 400 178 381Q178 366 189.5 355.5Q201 345 225.5 337.5Q250 330 289 321Q323 314 360.0 303.0Q397 292 429.0 273.5Q461 255 481.0 225.0Q501 195 501 149Q501 100 474.0 63.0Q447 26 395.0 6.0Q343 -14 267 -14Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%283627 0%29' d='M36 0V279V700H198V568Q198 547 195.5 512.5Q193 478 188.5 439.0Q184 400 179.5 364.5Q175 329 172 305H181Q190 388 212.0 440.5Q234 493 272.0 517.5Q310 542 364 542Q449 542 490.0 481.5Q531 421 531 299V0H369V292Q369 348 354.0 374.0Q339 400 305 400Q275 400 251.0 377.5Q227 355 212.5 306.0Q198 257 198 179V0Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%284161 0%29' d='M282 -14Q206 -14 147.0 16.5Q88 47 55.0 108.5Q22 170 22 263Q22 360 56.5 421.5Q91 483 150.5 512.5Q210 542 285 542Q363 542 421.5 511.5Q480 481 512.5 419.5Q545 358 545 264Q545 167 510.5 105.5Q476 44 416.5 15.0Q357 -14 282 -14ZM286 105Q317 105 338.0 122.5Q359 140 370.0 174.0Q381 208 381 255Q381 307 369.0 342.5Q357 378 334.5 397.0Q312 416 280 416Q250 416 229.0 398.5Q208 381 197.0 347.0Q186 313 186 265Q186 189 212.5 147.0Q239 105 286 105Z' fill='%23FF4D2E'/%3E%3Cpath transform='translate%284700 0%29' d='M247 -12Q154 -12 108.5 35.5Q63 83 63 183V402H5V504H8Q70 512 96.0 545.5Q122 579 128 647V649H223V528H344V398H223V198Q223 160 241.5 144.0Q260 128 287 128Q301 128 316.0 132.0Q331 136 344 143V2Q313 -7 289.0 -9.5Q265 -12 247 -12Z' fill='%23FF4D2E'/%3E%3Ccircle cx='5248' cy='118' r='118' fill='%23FF4D2E'/%3E%3C/g%3E%3C/svg%3E";
const app=document.getElementById('app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const token=(new URLSearchParams(location.hash.slice(1)).get('t')||'').toLowerCase();
const config=window.PLANNER_CLOUD_CONFIG||{};
const fmt=d=>d?new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):'';
let sdk,plan,answers={},name=localStorage.getItem('sympleshot-client-name')||'';
const labels={approve:'Approved',change:'Change requested',skip:'Skipped'};

function message(title,text){app.innerHTML=`<div class="top"><img src="${LOGO}" alt="sympleshot"></div><div class="msg"><h1>${esc(title)}</h1><p class="sub">${esc(text)}</p></div>`}

async function start(){
 if(!/^[0-9a-f]{64}$/.test(token)){message('This link is incomplete.','Ask the person who sent it for a fresh link.');return}
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url||'')||!config.publishableKey||config.publishableKey.startsWith('sb_secret_')){message('Sign-off isn’t set up here.','Ask the person who sent this link to check their settings.');return}
 try{
  const module=await import('https://esm.sh/@supabase/supabase-js@2');
  sdk=module.createClient(config.url,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await sdk.rpc('planner_signoff_view',{p_token:token});
  if(error)throw error;
  if(!data){message('This link has expired or was turned off.','Ask the person who sent it for a new link.');return}
  plan=data.plan||{cards:[]};answers=data.answers||{};draw();setTimeout(()=>app.classList.remove('fresh'),800);
 }catch(e){message('We couldn’t open this plan.','Check your connection and reload the page.')}
}

function draw(){
 const cards=plan.cards||[],done=cards.filter(c=>answers[c.id]).length,left=cards.filter(c=>!answers[c.id]).length;
 document.title=`Approve your ${plan.monthLabel||''} plan · ${plan.brand||'Sympleshot'}`;
 app.innerHTML=`<div class="top"><img src="${LOGO}" alt="sympleshot"><span>${esc(plan.brand||'')}${plan.monthLabel?' · '+esc(plan.monthLabel):''}</span></div>
 <h1>Approve your ${esc(plan.monthLabel||'content')} plan</h1>
 <p class="sub">${cards.length} idea${cards.length===1?'':'s'}${plan.shootDate?' · shoot day '+esc(fmt(plan.shootDate)):''}. Tap Approve, Change or Skip on each one. Your answers save as you go.</p>
 <label class="name">Your name<input id="clientName" maxlength="80" autocomplete="name" value="${esc(name)}" placeholder="So they know who replied"></label>
 <div class="progress" role="progressbar" aria-label="Ideas answered" aria-valuemin="0" aria-valuemax="${cards.length}" aria-valuenow="${done}"><span style="width:${cards.length?done/cards.length*100:0}%"></span></div>
 <p class="count">${done} of ${cards.length} answered</p>
 ${cards.map(card).join('')||'<div class="msg"><p class="sub">There are no ideas in this plan yet.</p></div>'}
 <div class="foot"><div><button type="button" class="all" id="approveAll" ${left?'':'disabled'}>${left?`Approve ${left===cards.length?'all ':''}${left} remaining`:'All answered. Thank you!'}</button><small>Planned with Sympleshot</small></div></div>`;
 document.getElementById('clientName').onchange=e=>{name=e.target.value.trim().slice(0,80);localStorage.setItem('sympleshot-client-name',name)};
 app.querySelectorAll('[data-decide]').forEach(b=>b.onclick=()=>{const id=b.closest('[data-card]').dataset.card,box=app.querySelector(`[data-card="${CSS.escape(id)}"] textarea`);answer(id,b.dataset.decide,box?box.value:'' )});
 app.querySelectorAll('[data-card] textarea').forEach(t=>t.onchange=()=>{const id=t.closest('[data-card]').dataset.card,a=answers[id];if(a)answer(id,a.decision,t.value,true)});
 document.getElementById('approveAll').onclick=approveAll;
}
function card(c){
 const a=answers[c.id];
  const playable=!!(c.ref&&window.SympleEmbed?.parse(c.ref)?.src);
 return `<article class="card" data-card="${esc(c.id)}">${playable?window.SympleEmbed.html(c.ref,{cover:true,thumb:c.cover}):c.cover?`<img src="${esc(c.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<div class="body">
 <div class="meta">${c.type?`<span>${esc(c.type)}</span>`:''}${c.date?`<span>${esc(fmt(c.date))}</span>`:''}${c.pillar?`<span>${esc(c.pillar)}</span>`:''}${a?`<span class="status">${esc(labels[a.decision]||'')}</span>`:''}</div>
 <h2>${esc(c.title)}</h2>${c.hook?`<p class="hook">“${esc(c.hook)}”</p>`:''}${c.idea?`<p>${esc(c.idea)}</p>`:''}${c.ref&&!playable&&window.SympleEmbed?.parse(c.ref)?`<div class="label">Reference video</div>${window.SympleEmbed.html(c.ref,{compact:true})}`:''}
 ${c.caption?`<div class="label">Caption</div><p>${esc(c.caption)}</p>`:''}
 ${c.shots?.length?`<div class="label">What we’ll film</div><ul>${c.shots.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}</div>
 <div class="actions" role="group" aria-label="Your answer for ${esc(c.title)}">${['approve','change','skip'].map(d=>`<button type="button" class="${d}" data-decide="${d}" aria-pressed="${a?.decision===d}">${{approve:'Approve',change:'Change',skip:'Skip'}[d]}</button>`).join('')}</div>
 <div class="comment"><textarea maxlength="1000" aria-label="Comment on ${esc(c.title)}" placeholder="${a?.decision==='change'?'What should change?':'Add a comment (optional)'}">${esc(a?.comment||'')}</textarea><small aria-live="polite"></small></div></article>`;
}
async function answer(id,decision,comment,quiet){
 const el=app.querySelector(`[data-card="${CSS.escape(id)}"] small`);if(el)el.textContent='Saving…';
 try{const {error}=await sdk.rpc('planner_signoff_answer',{p_token:token,p_card:id,p_decision:decision,p_comment:(comment||'').slice(0,1000),p_name:name});if(error)throw error;
  answers[id]={decision,comment:comment||'',name};
  if(quiet){if(el)el.textContent='Comment saved.';return}
  const y=window.scrollY;draw();window.scrollTo(0,y);
  const s=app.querySelector(`[data-card="${CSS.escape(id)}"] small`);if(s)s.textContent=decision==='change'?'Saved. Add what should change above.':'Saved.';
 }catch(e){if(el){el.textContent=/expired|turned off/i.test(e.message)?'This link has expired or was turned off.':'Couldn’t save. Check your connection and try again.';el.classList.add('error')}}
}
async function approveAll(){
 const ids=(plan.cards||[]).filter(c=>!answers[c.id]).map(c=>c.id);if(!ids.length)return;
 if(!confirm(`Approve ${ids.length} idea${ids.length===1?'':'s'} you haven’t answered yet?`))return;
 const b=document.getElementById('approveAll');b.disabled=true;b.textContent='Saving…';
 for(const id of ids){try{const {error}=await sdk.rpc('planner_signoff_answer',{p_token:token,p_card:id,p_decision:'approve',p_comment:'',p_name:name});if(error)throw error;answers[id]={decision:'approve',comment:'',name}}catch(e){break}}
 draw();
}
start();
