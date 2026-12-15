// Brand switcher in the top bar: each brand works like a profile you switch into.
(function(){
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const COLORS=['#E85D3F','#849b55','#3F6FB5','#B0568F','#D99A2B','#2F8A7E','#7A5CC2','#5B6B73'];
 const initials=n=>(String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('')||'?').toUpperCase();
 const colorOf=c=>{let x=0;for(const ch of String(c.id||c.name))x=(x*31+ch.charCodeAt(0))>>>0;return COLORS[x%COLORS.length]};
 const avatar=(c,cls='bs-avatar')=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(c.logo||'')?`<span class="${cls} has-logo" aria-hidden="true"><img src="${c.logo}" alt=""></span>`:`<span class="${cls}" style="background:${colorOf(c)}" aria-hidden="true">${h(initials(c.name))}</span>`;
 const countFor=id=>state.items.filter(i=>i.clientId===id&&i.month===month).length;
 let host;const compact=window.matchMedia('(max-width: 1024px)');
 // Phones and tablets: the switcher lives inside the Menu drawer. Desktop: next to the logo.
 function place(){if(!host)return;const aside=document.querySelector('body>aside'),head=aside?.querySelector('.drawer-head');close();if(compact.matches&&head){host.classList.add('in-drawer');if(host.previousElementSibling!==head)head.after(host)}else{host.classList.remove('in-drawer');const logo=aside?.querySelector('.brand');if(logo&&host.previousElementSibling!==logo)logo.after(host)}}
 function close(){const p=document.getElementById('brandPanel');if(!p)return;p.remove();host?.querySelector('.bs-button')?.setAttribute('aria-expanded','false');document.removeEventListener('click',outside,true);document.removeEventListener('keydown',onKey)}
 function outside(e){if(!host.contains(e.target))close()}
 function goHome(e){e.preventDefault();if(typeof closeProfile==='function')closeProfile();document.querySelector('body>aside.nav-open #navToggle')?.click();view='board';render();scrollTo({top:0,behavior:'smooth'})}
 document.querySelector('body>aside .brand')?.addEventListener('click',goHome);
 setTimeout(()=>{const img=document.querySelector('.drawer-head .brand-logo');if(img){img.style.cursor='pointer';img.setAttribute('role','link');img.tabIndex=0;img.setAttribute('aria-label','Go to Monthly planner');img.addEventListener('click',goHome);img.addEventListener('keydown',e=>{if(e.key==='Enter')goHome(e)})}});
 function onKey(e){if(e.key==='Escape'){close();host.querySelector('.bs-button').focus()}}
 function choose(id){close();if(id===clientId)return;clientId=id;filter='All';save();render();toast('Now working on '+client().name+'.')}
 function open(){
  if(document.getElementById('brandPanel'))return close();
  const p=document.createElement('div');p.id='brandPanel';p.className='bs-panel';p.setAttribute('role','menu');
  p.innerHTML=`<p class="bs-label">Switch brand</p><div class="bs-list">${state.clients.map(c=>`<button type="button" role="menuitemradio" aria-checked="${c.id===clientId}" data-brand="${h(c.id)}" class="${c.id===clientId?'on':''}">${avatar(c)}<span class="bs-text"><b>${h(c.name)}</b><small>${countFor(c.id)} planned this month</small></span>${c.id===clientId?'<i class="ic ic-check" aria-hidden="true"></i>':''}</button>`).join('')}</div><div class="bs-foot"><button type="button" data-bs-add><span class="bs-plus" aria-hidden="true">+</span>Add brand</button><button type="button" data-bs-manage>Manage brands</button></div>`;
  host.append(p);host.querySelector('.bs-button').setAttribute('aria-expanded','true');
  p.querySelectorAll('[data-brand]').forEach(b=>b.onclick=()=>choose(b.dataset.brand));
  p.querySelector('[data-bs-add]').onclick=()=>{close();openClient()};
  p.querySelector('[data-bs-manage]').onclick=()=>{close();if(typeof closeProfile==='function')closeProfile();view='clients';render()};
  (p.querySelector('.on')||p.querySelector('button')).focus();
  setTimeout(()=>{document.addEventListener('click',outside,true);document.addEventListener('keydown',onKey)});
 }
 function draw(){
  const aside=document.querySelector('body>aside');if(!aside||!state.clients?.length)return;
  if(!host){host=document.createElement('div');host.id='brandSwitch';host.className='brand-switch';compact.addEventListener?.('change',place)}
  place();
  const c=client(),wasOpen=!!document.getElementById('brandPanel');
  host.innerHTML=`<button type="button" class="bs-button" aria-haspopup="menu" aria-expanded="false" aria-label="Brand: ${h(c.name)}. Switch brand">${avatar(c)}<span class="bs-name">${h(c.name)}</span><span class="bs-caret" aria-hidden="true"></span></button>`;
  host.querySelector('.bs-button').onclick=open;
  if(wasOpen){document.removeEventListener('click',outside,true);document.removeEventListener('keydown',onKey)}
 }
 window.SympleBrands={afterRender:draw,open,choose,colorOf,initials};
})();
