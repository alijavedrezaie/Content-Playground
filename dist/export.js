/* Landscape export renderer. Reads a snapshot; never writes planner data. */
window.PlaybookExport=(()=>{
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const palette=['#92a8d2','#f2c957','#8aae9d','#efa3b6','#ee8c67'];
 const link=value=>{try{return ['https:','http:'].includes(new URL(value).protocol)?String(value):''}catch{return ''}};
 const shorten=(text,n=85)=>String(text||'Untitled').length>n?String(text).slice(0,n-1)+'…':String(text||'Untitled');
 function chunks(text,rich){
  if(!String(text??'').trim())return [];
  const plain=String(text);let safe='';
  if(rich&&typeof safeRich==='function')safe=safeRich(rich);
  // Range cloning retains emphasis and color across continuation slides.
  const holder=document.createElement('div');holder.innerHTML=safe||escape(plain);holder.querySelectorAll('br').forEach(br=>br.replaceWith(document.createTextNode('\n')));holder.querySelectorAll('div,p').forEach(block=>block.append(document.createTextNode('\n')));
  const walker=document.createTreeWalker(holder,NodeFilter.SHOW_TEXT),nodes=[];let node,pos=0;
  while(node=walker.nextNode()){nodes.push({node,start:pos,end:pos+node.length});pos+=node.length}
  if(!pos)return [];
  const result=[];for(let from=0;from<pos;){let to=Math.min(pos,from+360);const all=holder.textContent;let lineEnd=from;for(let line=0;line<8;line++){const next=all.indexOf('\n',lineEnd);if(next<0||next>=to)break;lineEnd=next+1;if(line===7)to=lineEnd}if(to<pos){const space=all.lastIndexOf(' ',to);if(space>from+200)to=space+1}
   const first=nodes.find(n=>n.end>from),last=nodes.find(n=>n.end>=to);const range=document.createRange();range.setStart(first.node,from-first.start);range.setEnd(last.node,to-last.start);const copy=document.createElement('div');copy.append(range.cloneContents());result.push(copy.innerHTML);from=to;
  }return result;
 }
 function documentHTML(data){
  const client=data.client||{},all=data.items||[],month=data.month||'',pages=[];
  const tile=(label,body,color=palette[0])=>`<div class="pb-tile"><div class="pb-tab" style="background:${color}">${escape(label)}</div><div class="pb-copy">${body}</div></div>`;
  const slide=(title,subtitle,body,kind='')=>pages.push({title,subtitle,body,kind});
  const image=(src,alt)=>src?`<img src="${escape(src)}" alt="${escape(alt)}" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="pb-image-missing" hidden>Reference image unavailable</div>`:'<div class="pb-image-missing">No reference image added</div>';
  const fieldPages=(title,subtitle,fields)=>{const blocks=[];for(const [label,value,rich] of fields){chunks(value,rich).forEach((html,i)=>blocks.push({label:label+(i?' · continued':''),html:link(value)&&/link/i.test(label)?`<a href="${escape(link(value))}" target="_blank" rel="noopener noreferrer">${html}</a>`:html}))}
   for(let i=0;i<blocks.length;i+=2)slide(title,subtitle+(i?' / CONTINUED':''),`<div class="pb-grid two">${blocks.slice(i,i+2).map((b,j)=>tile(b.label,b.html,palette[(i+j)%palette.length])).join('')}</div>`);
  };
  const icon=`<svg viewBox="0 0 650 210" aria-hidden="true"><g stroke="#444940" stroke-width="2"><rect x="30" y="65" width="150" height="100" rx="12" fill="#92a8d2"/><rect x="48" y="45" width="50" height="24" rx="5" fill="#f2c957"/><circle cx="108" cy="113" r="30" fill="#faf8f3"/><circle cx="108" cy="113" r="18" fill="#8aae9d"/><path d="M105 165L65 205M105 165L105 205M105 165L145 205"/><rect x="250" y="35" width="100" height="130" rx="8" fill="#faf8f3"/><rect x="250" y="35" width="100" height="27" rx="7" fill="#efa3b6"/><rect x="380" y="55" width="100" height="130" rx="8" fill="#faf8f3"/><rect x="380" y="55" width="100" height="27" rx="7" fill="#f2c957"/><rect x="510" y="75" width="100" height="130" rx="8" fill="#faf8f3"/><rect x="510" y="75" width="100" height="27" rx="7" fill="#8aae9d"/></g><g fill="#292c2a" font-family="Arial" font-size="16" font-weight="bold"><text x="277" y="112">IDEA</text><text x="400" y="132">SHOOT</text><text x="528" y="152">SHARE</text></g></svg>`;
  slide('CONTENT PLAYBOOK',`${client.name||'My content plan'} | ${month}`,`<div class="pb-cover-meta">${all.length} content ${all.length===1?'piece':'pieces'} · Your plan, ready to create.</div><div class="pb-cover-art">${icon}</div>`,'cover');
  if(!all.length)slide('The content lineup','MONTHLY OVERVIEW',tile('No content yet','No content is planned for this client and month.'));
  for(let n=0;n<all.length;n+=4)slide('The content lineup',`${month} / ${n+1}-${Math.min(n+4,all.length)} OF ${all.length}`,`<div class="pb-grid four">${all.slice(n,n+4).map((item,k)=>`<div class="pb-tile pb-lineup"><div class="pb-tab" style="background:${palette[k]}">${escape(item.type||'Content')} ${String(n+k+1).padStart(2,'0')}</div><div class="pb-number" style="color:${palette[k]}">${String(n+k+1).padStart(2,'0')}</div><h3>${escape(shorten(item.title))}</h3><div class="pb-meta">${escape(item.date||'Unscheduled')}<br>${escape(item.status||'Idea')}</div></div>`).join('')}</div>`);
  const shoot=data.shoot||{};fieldPages('Shoot day','PRODUCTION PLAN',[['Shoot date',shoot.date],['Call time',shoot.time],['Day notes',shoot.notes]]);
  all.forEach((item,index)=>{
   const num=String(index+1).padStart(2,'0'),blocks=[],sideBlocks=[];
   const add=(label,value,rich,target=blocks)=>{const parts=chunks(value,rich);if(!parts.length)return;if(label==='Description'){target.push(`<div class="pb-compact-block pb-description"><h3>Description</h3><div class="pb-text">${parts.join('')}</div></div>`);return}parts.forEach(html=>target.push(`<div class="pb-compact-block"><h3>${escape(label)}</h3><div class="pb-text">${link(value)&&/reference/i.test(label)?`<a href="${escape(link(value))}" target="_blank" rel="noopener noreferrer">${html}</a>`:html}</div></div>`))};
   if(String(item.title||'').length>75)add('Full title',item.title);
   [['hook','Opening hook'],['concept','Description'],['slides','Script / slides'],['caption','Caption'],['visual','Visual direction']].forEach(([key,label])=>add(label,item[key],item.richText?.[key]));
   const details=[['pillar','Pillar'],['format','Format'],['music','Music'],['location','Location'],['talent','Cast'],['props','Props']].filter(([key])=>item[key]).map(([key,label])=>label+': '+item[key]);
   if(details.length)add('Production',details.join(' · '),null,sideBlocks);
   (item.shots||[]).forEach((shot,k)=>{
    const fields=[['scene','Scene'],['title','Title'],['description','Action'],['dialogue','Dialogue'],['type','Size'],['angle','Angle'],['move','Movement'],['duration','Duration'],['location','Location'],['timeOfDay','Time / setting'],['lens','Lens'],['frameRate','Frame rate'],['composition','Composition'],['equipment','Equipment'],['lighting','Lighting'],['audio','Audio'],['talent','Cast'],['props','Props'],['wardrobe','Wardrobe'],['continuity','Continuity'],['transition','Transition'],['onScreenText','On-screen text'],['notes','Notes'],['adjustments','Adjustments'],['reference','Reference'],['imageReference','Image reference']];
    add(`Shot ${k+1}${shot.done?' / captured':''}`,fields.filter(([key])=>shot[key]).map(([key,label])=>label+': '+shot[key]).join(' · ')||'No shot details added.');
   });
   add('Reference',item.reference,null,sideBlocks);
   (item.storyComments||[]).forEach((comment,k)=>add(`Comment ${k+1}${comment.at?' / '+new Date(comment.at).toLocaleString():''}`,comment.text));
   if(!blocks.length)add('Content brief','No details added yet.');
   const visual=data.covers?.[item.id]||'';
   slide(shorten(item.title,75),`${item.type||'CONTENT'} ${num} / CONTENT BRIEF`, `<div class="pb-compact"><aside class="pb-compact-side">${image(visual,item.title)}${sideBlocks.join('')}</aside><div class="pb-compact-flow">${blocks.join('')}</div></div>`,'content');
  });
  const footer=`${client.name||'My content plan'} / ${month}`;
  const body=pages.map((p,i)=>`<section class="pb-slide ${p.kind}" aria-label="Slide ${i+1}"><div class="pb-brand">CONTENT PLAYGROUND</div><h1>${escape(p.title)}</h1><div class="pb-subtitle">${escape(p.subtitle)}</div><div class="pb-body">${p.body}</div><div class="pb-footer"><span>${escape(shorten(footer,90))}</span><span>${String(i+1).padStart(2,'0')} / ${String(pages.length).padStart(2,'0')}</span></div></section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${escape(client.name||'Content')} - ${escape(month)} playbook</title><style>${styles()}</style></head><body><div class="pb-controls"><b>Content playbook</b><span id="pb-slide-count">${pages.length} horizontal slides</span><button onclick="window.print()">Print / Save as PDF</button><p>Choose Save as PDF, landscape, no headers or footers, and enable background graphics. Reference images need an internet connection.</p></div><main class="pb-deck">${body}</main><script>${"("+fitContentSlides.toString()+")();"+(window.PlaybookEditor?.source()||'')}<${"/script"}></body></html>`;
 }
 function fitContentSlides(){
  if(document.documentElement.dataset.playbookEdited==='true'){document.documentElement.dataset.playbookReady='true';return}
  const deck=document.querySelector('.pb-deck');
  const queue=[...deck.querySelectorAll('.pb-slide.content')];
  const fits=flow=>flow.scrollWidth<=flow.clientWidth+2&&[...flow.children].every(b=>b.getBoundingClientRect().bottom<=flow.getBoundingClientRect().bottom+2);
  for(let i=0;i<queue.length;i++){
   const page=queue[i],flow=page.querySelector('.pb-compact-flow'),side=page.querySelector('.pb-compact-side');
   while(side.lastElementChild?.classList.contains('pb-compact-block')&&side.lastElementChild.getBoundingClientRect().bottom>side.getBoundingClientRect().bottom+2)flow.prepend(side.removeChild(side.lastElementChild));
   let size=17;flow.style.fontSize=size+'px';
   while(size>14&&!fits(flow)){size--;flow.style.fontSize=size+'px'}
   if(!fits(flow)){
    const overflow=[];
    while(flow.children.length>1&&!fits(flow))overflow.unshift(flow.removeChild(flow.lastElementChild));
    if(!fits(flow)&&flow.children.length===1){
     const block=flow.firstElementChild,text=block.querySelector('.pb-text'),walker=document.createTreeWalker(text,NodeFilter.SHOW_TEXT),nodes=[];let node,total=0;
     while(node=walker.nextNode()){nodes.push({node,start:total,end:total+node.length});total+=node.length}
     const make=(from,to)=>{const copy=block.cloneNode(true),content=copy.querySelector('.pb-text');content.replaceChildren();if(to>from){const first=nodes.find(n=>n.end>from),last=nodes.find(n=>n.end>=to),range=document.createRange();range.setStart(first.node,from-first.start);range.setEnd(last.node,to-last.start);content.append(range.cloneContents())}return copy};
     if(total>1){let low=1,high=total-1,best=0;while(low<=high){const mid=Math.floor((low+high)/2);flow.replaceChildren(make(0,mid));if(fits(flow)){best=mid;low=mid+1}else high=mid-1}
      if(best){flow.replaceChildren(make(0,best));overflow.unshift(make(best,total))}else flow.replaceChildren(block);
     }
    }
    if(!overflow.length)continue;
    const next=page.cloneNode(true),nextFlow=next.querySelector('.pb-compact-flow');nextFlow.replaceChildren(...overflow);
    const label=page.querySelector('.pb-subtitle').textContent.replace(/ \/ CONTINUED.*$/,'');next.querySelector('.pb-subtitle').textContent=label+' / CONTINUED';
    page.after(next);queue.splice(i+1,0,next);
   }
  }
  const pages=[...deck.querySelectorAll('.pb-slide')];pages.forEach((page,i)=>page.querySelector('.pb-footer span:last-child').textContent=String(i+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0'));
  document.getElementById('pb-slide-count').textContent=pages.length+' horizontal slides';document.documentElement.dataset.playbookReady='true';
 }
 function styles(){return `*{box-sizing:border-box}body{margin:0;background:#e4e0d8;color:#292c2a;font:18px Arial,sans-serif}.pb-controls{padding:20px 32px;position:sticky;top:0;background:#303d36;color:white;z-index:2;display:flex;gap:20px;align-items:center;flex-wrap:wrap}.pb-controls button{font:inherit;border:0;padding:12px 18px;background:#f2c957;border-radius:8px;cursor:pointer}.pb-controls p{width:100%;font-size:13px;margin:0}.pb-deck{width:1280px;margin:0 auto}.pb-slide{width:1280px;height:720px;background:#faf8f3;border:20px solid #e4e0d8;padding:30px 36px 62px;position:relative;break-after:page;page-break-after:always}.pb-slide:last-child{break-after:auto;page-break-after:auto}.pb-brand{font-size:12px;font-weight:bold;color:#6f746d;letter-spacing:.5px}.pb-slide h1{font-size:32px;text-align:center;margin:20px 0 10px;height:76px;display:grid;place-items:center;line-height:1.15;overflow-wrap:anywhere}.pb-subtitle{text-align:center;color:#6f746d;font-size:16px;margin-bottom:26px;overflow-wrap:anywhere}.pb-body{height:380px}.pb-grid{display:grid;gap:28px;height:100%}.pb-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.pb-grid.three{grid-template-columns:repeat(3,minmax(0,1fr))}.pb-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}.pb-tile{position:relative;border:1px solid #585d55;border-radius:10px;padding:38px 22px 22px;overflow-wrap:anywhere;line-height:1.5;min-width:0}.pb-tab{position:absolute;top:-13px;left:18px;max-width:calc(100% - 36px);padding:6px 12px;font-size:12px;font-weight:bold;border-radius:7px;line-height:1.3}.pb-copy{font-size:18px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.pb-copy div{margin:0}.pb-tile h3{font-size:23px;margin:12px 0;line-height:1.3}.pb-tile p{font-size:18px;line-height:1.5}.pb-meta{font-size:15px;color:#6f746d;border-top:1px solid #dadbd2;padding-top:15px;margin-top:22px;line-height:1.6}.pb-number{font-size:52px;font-weight:bold}.pb-lineup{display:flex;flex-direction:column}.pb-lineup .pb-meta{margin-top:auto}.pb-badges{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 32px}.pb-badges span{padding:8px 12px;border-radius:7px;font-size:14px;font-weight:bold}.pb-visual img,.pb-large-image img{display:block;width:100%;height:300px;object-fit:contain;border:1px solid #dadbd2;background:#eeeee6;border-radius:10px}.pb-visual p{font-size:18px;line-height:1.5}.pb-image-missing{height:300px;background:#eeeee6;border:1px solid #dadbd2;border-radius:10px;display:grid;place-items:center;color:#6f746d}.pb-image-missing[hidden]{display:none}.pb-large-image img{height:420px}.pb-footer{position:absolute;bottom:25px;left:36px;right:36px;border-top:1px solid #dadbd2;padding-top:17px;display:flex;justify-content:space-between;gap:20px;color:#6f746d;font-size:11px;text-transform:uppercase}.pb-slide.cover h1{height:auto;font-size:78px;font-weight:400;margin-top:48px}.pb-slide.cover .pb-subtitle{font-size:24px}.pb-cover-meta{text-align:center;font-size:19px}.pb-cover-art{width:650px;margin:35px auto 0}.pb-cover-art svg{width:100%;height:220px}.pb-slide.content h1{font-size:29px;height:55px;margin:16px 0 8px}.pb-slide.content .pb-subtitle{font-size:14px;margin-bottom:24px}.pb-slide.content .pb-body{height:438px}.pb-compact{height:100%;display:grid;grid-template-columns:220px minmax(0,1fr);gap:22px}.pb-compact-side{height:438px}.pb-compact-side img,.pb-compact-side .pb-image-missing{width:100%;height:170px;object-fit:contain;background:#eeeee6;border:1px solid #dadbd2;border-radius:10px}.pb-compact-side .pb-badges{margin:18px 0;gap:8px}.pb-compact-side .pb-badges span{font-size:12px;padding:7px 9px}.pb-compact-side p{font-size:13px;color:#6f746d}.pb-compact-side .pb-compact-block{font-size:13px;line-height:1.35;margin:10px 0 0}.pb-compact-flow .pb-description{break-inside:auto;padding-bottom:14px}.pb-description .pb-text{line-height:1.42}.pb-compact-flow{height:438px;column-count:2;column-gap:18px;column-fill:auto;font-size:17px;line-height:1.32;overflow:visible}.pb-compact-block{break-inside:avoid-column;margin:0 0 8px;padding:8px 9px;border:1px solid #babdb2;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere}.pb-compact-block h3{font-size:.88em;line-height:1.25;margin:0 0 4px;padding:3px 6px;background:#f2c957;border-radius:4px;font-weight:bold}.pb-compact-block:nth-child(4n+2) h3{background:#92a8d2}.pb-compact-block:nth-child(4n+3) h3{background:#8aae9d}.pb-compact-block:nth-child(4n) h3{background:#efa3b6}.pb-compact-block div{margin:0}.pb-compact-block a{color:#344f88}.pb-slide.content .pb-footer{bottom:20px}@media screen and (max-width:1280px){.pb-deck{margin:0}.pb-controls{width:100vw}}@media print{@page{size:338.6667mm 190.5mm;margin:0}html,body{width:1280px;margin:0;padding:0;background:#e4e0d8;print-color-adjust:exact;-webkit-print-color-adjust:exact}.pb-controls{display:none}.pb-deck{margin:0;width:1280px}.pb-slide{margin:0;box-shadow:none}}`}
 return {document:documentHTML};
})();
