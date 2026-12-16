// Client sign-off links (owner side). A member shares a frozen copy of one brand-month;
// the client answers Approve / Change / Skip per card on approve.html without an account.
// Needs supabase/signoff.sql. Loaded after workflow.js; uses app.js globals.
(function(){
 'use strict';
 const clip=(v,n)=>String(v??'').replace(/\s+\n/g,'\n').trim().slice(0,n);
 const httpsOnly=v=>{try{return new URL(v).protocol==='https:'?String(v).slice(0,2000):''}catch{return ''}};
 // Pure: the copy a client sees. No internal notes, comments, people or uploaded images.
 function buildSnapshot({brand,month,monthLabel,shoot},list){
  return {v:1,brand:clip(brand,100),month,monthLabel:clip(monthLabel,40),shootDate:/^\d{4}-\d{2}-\d{2}$/.test(shoot?.date||'')?shoot.date:'',
   cards:list.slice(0,200).map(i=>({id:String(i.id),title:clip(i.title,160)||'Untitled idea',type:clip(i.type,20),date:/^\d{4}-\d{2}-\d{2}$/.test(i.date||'')?i.date:'',
    idea:clip(i.concept,1200),caption:clip(i.caption,1500),hook:clip(i.hook,200),pillar:clip(i.pillar,80),cover:httpsOnly(i.previewImage),ref:httpsOnly(i.reference),
    shots:(i.shots||[]).slice(0,15).map(s=>clip(s.title||s.description,160)).filter(Boolean)}))};
 }
 function summarize(cards,answers){
  const out={approve:0,change:0,skip:0,waiting:0};
  cards.forEach(c=>{const a=answers[c.id];if(a&&out[a.decision]!==undefined)out[a.decision]++;else out.waiting++});
  return out;
 }
 const api={buildSnapshot,summarize};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window==='undefined'||typeof document==='undefined')return;

 const LIVE='https://sympleshot.com/src/approve.html';
 const cache={};let fetching=null;
 const keyFor=(brand=clientId,m=month)=>brand+'|'+m;
 const record=()=>state.signoff?.[keyFor()]||null;
 const cloud=()=>window.PlannerCloud&&window.PlannerCloud.workspaceId&&window.PlannerCloud.workspaceId();
 const linkURL=token=>(/^https?:$/.test(location.protocol)?new URL('approve.html',location.href).href.split('#')[0]:LIVE)+'#t='+token;
 const labels={approve:'Approved',change:'Change requested',skip:'Skipped'};
 const shoot=()=>state.shoots[shootKey()]||{};
 function snapshot(){return buildSnapshot({brand:client()?.name||'',month,monthLabel:monthLabel(),shoot:shoot()},items().slice().sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')))}

 async function refresh(force=false){
  const rec=record(),k=keyFor();if(!rec||!cloud())return null;
  const c=cache[k];if(!force&&c&&Date.now()-c.at<60000)return c;
  if(fetching)return fetching;
  fetching=(async()=>{try{
   const [{data,error},{data:link}]=await Promise.all([window.PlannerCloud.signoffAnswers(rec.linkId),window.PlannerCloud.signoffLink(rec.linkId)]);
   if(error)throw error;const map={};(data||[]).forEach(a=>map[a.card_id]=a);
   cache[k]={at:Date.now(),answers:map,link:link||null};return cache[k];
  }catch(e){cache[k]={at:Date.now(),answers:cache[k]?.answers||{},link:cache[k]?.link||null,error:e.message};return cache[k]}finally{fetching=null}})();
  return fetching;
 }
 function decision(item){return cache[keyFor(item.clientId,item.month)]?.answers?.[item.id]?.decision||''}
 function badge(item){const a=cache[keyFor(item.clientId,item.month)]?.answers?.[item.id];if(!a)return '';return `<span class="signoff-tag ${esc(a.decision)}" title="${esc(a.comment||'')}">Client: ${esc(labels[a.decision]||a.decision)}${a.comment?' <i class="ic ic-message" aria-hidden="true"></i>':''}</span>`}
 function note(item){const a=cache[keyFor(item.clientId,item.month)]?.answers?.[item.id];if(!a)return '';return `<div class="signoff-note ${esc(a.decision)}"><b>Client ${esc((labels[a.decision]||a.decision).toLowerCase())}</b>${a.client_name?` · ${esc(a.client_name)}`:''}${a.comment?`<p>“${esc(a.comment)}”</p>`:''}${a.decision==='change'?(item.signoffHandled&&new Date(item.signoffHandled)>=new Date(a.updated_at)?'<p class="muted"><i class="ic ic-check" aria-hidden="true"></i> Marked as done</p>':`<button type="button" class="signoff-done" data-signoff-handled="${esc(item.id)}"><i class="ic ic-check" aria-hidden="true"></i>Mark change as done</button>`):''}</div>`}
 // Called after the planner draws: fetch answers at most once a minute, then redraw once.
 function afterRender(){if(!record()||!cloud())return;const k=keyFor(),c=cache[k];if(c&&Date.now()-c.at<60000)return;refresh().then(r=>{if(r&&keyFor()===k&&['board','storyboard'].includes(view)&&!document.querySelector('dialog[open]'))render()})}

 function dialog(){let d=document.getElementById('signoffDialog');if(!d){d=document.createElement('dialog');d.id='signoffDialog';document.body.append(d)}return d}
 async function open(){
  const d=dialog();
  if(!cloud()){d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">CLIENT SIGN-OFF</p><h2>Sign in to share a plan.</h2></div><button type="button" class="close" data-close aria-label="Close">×</button></div><p>Sign-off links work with your Sympleshot account, so your client’s answers come back to you.</p>`;d.querySelector('[data-close]').onclick=()=>d.close();d.showModal();return}
  draw();if(!d.open)d.showModal();await refresh(true);if(d.open)draw();
 }
 function draw(){
  const d=dialog(),rec=record(),c=cache[keyFor()],list=items(),brand=client()?.name||'this brand';
  if(!rec){
   d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">CLIENT SIGN-OFF</p><h2>Get the yes before you film.</h2></div><button type="button" class="close" data-close aria-label="Close">×</button></div>
   <p>Share ${esc(brand)}’s ${esc(monthLabel())} plan with one link. Your client opens it on any phone, no account needed, and taps <b>Approve</b>, <b>Change</b> or <b>Skip</b> on each idea. Their answers show up on your cards.</p>
   <ul class="signoff-points"><li>They see titles, ideas, captions, hooks, dates and the shot list. Internal comments and uploaded images stay private.</li><li>The link lasts 30 days. You can turn it off at any time.</li></ul>
   <p id="signoffError" class="signoff-error" role="status"></p>
   <div class="dialogfoot"><span class="muted">${list.length} idea${list.length===1?'':'s'} will be shared</span><button type="button" class="rec-cta" data-create ${list.length?'':'disabled'}>Create sign-off link</button></div>`;
   d.querySelector('[data-close]').onclick=()=>d.close();
   d.querySelector('[data-create]').onclick=create;return;
  }
  const url=linkURL(rec.token),sent=snapshotCards(rec),answers=c?.answers||{},sum=summarize(sent,answers),link=c?.link,off=link&&link.revoked_at,expired=link&&new Date(link.expires_at)<new Date();
  const quiet=!Object.keys(answers).length&&Date.now()-new Date(rec.updatedAt||rec.createdAt).getTime()>2*864e5;
  const changed=list.length!==sent.length||list.some(i=>!sent.find(s=>s.id===i.id&&s.title===(clip(i.title,160)||'Untitled idea')));
  const nudge=`Hi! Quick reminder: your ${monthLabel()} content plan is ready for a look. It takes about two minutes: ${url}`;
  d.innerHTML=`<div class="dialoghead"><div><p class="eyebrow">CLIENT SIGN-OFF · ${esc(brand.toUpperCase())}</p><h2>${off||expired?`Share your current ${esc(monthLabel())} plan`:sum.waiting?`${sent.length-sum.waiting} of ${sent.length} answered`:'Every idea has an answer.'}</h2></div><button type="button" class="close" data-close aria-label="Close">×</button></div>
  ${off||expired?`<div class="signoff-renew"><p>Your last link ${off?'was turned off':'expired'}, so your client can’t open it. A new link shares the <b>${list.length} idea${list.length===1?'':'s'}</b> on your planner right now.</p><button type="button" class="rec-cta" data-new ${list.length?'':'disabled'}>Create a new link</button></div>`:`<div class="signoff-link"><input readonly value="${esc(url)}" aria-label="Sign-off link"><button type="button" data-copy>Copy link</button></div>
  <p class="muted">${link?.last_viewed_at?`Last opened ${esc(new Date(link.last_viewed_at).toLocaleString())}`:'Not opened yet'} · expires ${link?esc(new Date(link.expires_at).toLocaleDateString()):'in 30 days'}</p>`}
  ${quiet&&!off?`<div class="signoff-nudge"><b>No answers yet.</b> Clients get busy. Send a friendly nudge:<p>${esc(nudge)}</p><button type="button" data-nudge>Copy nudge message</button></div>`:''}
  ${off||expired?`<details class="signoff-old"><summary>Answers from the old link (${sent.length} idea${sent.length===1?'':'s'})</summary>`:''}<div class="signoff-sum"><span class="approve">${sum.approve} approved</span><span class="change">${sum.change} change${sum.change===1?'':'s'}</span><span class="skip">${sum.skip} skipped</span><span>${sum.waiting} waiting</span></div>
  ${c?.error?`<p class="signoff-error">Couldn’t load answers: ${esc(c.error)}</p>`:''}
  <ul class="signoff-list">${sent.map(s=>{const a=answers[s.id];return `<li><div><b>${esc(s.title)}</b>${a?.comment?`<p>“${esc(a.comment)}”${a.client_name?` <small>${esc(a.client_name)}</small>`:''}</p>`:''}</div><span class="signoff-tag ${a?esc(a.decision):'waiting'}">${a?esc(labels[a.decision]):'Waiting'}</span></li>`}).join('')}</ul>${off||expired?'</details>':''}
  <p id="signoffError" class="signoff-error" role="status"></p>
  <div class="dialogfoot">${off||expired?'<span></span>':'<button type="button" data-revoke>Turn off link</button>'}<span class="signoff-actions"><button type="button" data-refresh><i class="ic ic-refresh" aria-hidden="true"></i>Refresh</button>${off||expired?'':`<button type="button" class="dark" data-update>${changed?'Send latest cards':'Update link'}</button>`}</span></div>
  ${changed&&!off&&!expired?'<p class="muted">You changed this month since sharing. Send the latest cards so your client sees them. Answers on unchanged cards are kept.</p>':''}`;
  const err=t=>{d.querySelector('#signoffError').textContent=t};
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.querySelector('[data-copy]')?.addEventListener('click',()=>copy(url,'Link copied. Send it to your client.'));
  d.querySelector('[data-nudge]')?.addEventListener('click',()=>copy(nudge,'Nudge copied.'));
  d.querySelector('[data-refresh]').onclick=async()=>{await refresh(true);draw();render()};
  d.querySelector('[data-update]')?.addEventListener('click',async e=>{e.target.disabled=true;try{const snap=snapshot();const {error}=await window.PlannerCloud.rpc('planner_signoff_update',{p_link:rec.linkId,p_snapshot:snap});if(error)throw error;rec.updatedAt=new Date().toISOString();rec.cards=snap.cards.map(x=>({id:x.id,title:x.title}));save();toast('Link updated with the latest cards.');await refresh(true);draw()}catch(x){err(x.message);e.target.disabled=false}});
  d.querySelector('[data-revoke]')?.addEventListener('click',async e=>{if(!confirm('Turn off this link? Your client won’t be able to open it again. Their answers so far are kept.'))return;e.target.disabled=true;try{const {error}=await window.PlannerCloud.rpc('planner_signoff_revoke',{p_link:rec.linkId});if(error)throw error;toast('Link turned off.');await refresh(true);draw()}catch(x){err(x.message);e.target.disabled=false}});
  d.querySelector('[data-new]')?.addEventListener('click',create);
 }
 function snapshotCards(rec){return rec.cards||items().map(i=>({id:i.id,title:clip(i.title,160)||'Untitled idea'}))}
 async function create(e){
  const d=dialog(),btn=e?.target;if(btn)btn.disabled=true;
  try{const snap=snapshot();const {data,error}=await window.PlannerCloud.rpc('planner_signoff_create',{p_workspace:window.PlannerCloud.workspaceId(),p_brand:clientId,p_month:month,p_snapshot:snap});if(error)throw error;
   const row=Array.isArray(data)?data[0]:data;if(!row?.token)throw Error('The link could not be created.');
   (state.signoff??={})[keyFor()]={linkId:row.link_id,token:row.token,createdAt:new Date().toISOString(),cards:snap.cards.map(x=>({id:x.id,title:x.title}))};save();
   delete cache[keyFor()];await refresh(true);draw();copy(linkURL(row.token),'Sign-off link created and copied.');
  }catch(x){console.warn('sign-off',x);const m=/PGRST202|schema cache|Could not find the function/i.test(x.message)?'Sign-off links aren’t switched on for this account yet. Run supabase/signoff.sql in Supabase first.':x.message;d.querySelector('#signoffError').textContent=m;if(btn)btn.disabled=false}
 }
 async function copy(text,msg){try{await navigator.clipboard.writeText(text);toast(msg)}catch{try{prompt('Copy this:',text)}catch{}}}

 window.SympleSignoff={...api,open,refresh,badge,note,decision,afterRender};
 const b=document.getElementById('signoffButton');if(b){b.onclick=open;const c=window.PLANNER_CLOUD_CONFIG||{};b.hidden=!(c.url&&c.publishableKey)}
})();
