/* Plays reference videos inside Sympleshot: YouTube (incl. Shorts), TikTok and public Instagram posts/reels.
   Used by the planner and the client sign-off page. Nothing loads from the video site until someone taps Play;
   every player keeps an "Open on …" link for private, deleted or unsupported posts. */
(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const NAMES={youtube:'YouTube',tiktok:'TikTok',instagram:'Instagram'};
 function parse(raw){
  let u;try{u=new URL(String(raw||'').trim())}catch{return null}
  if(!/^https?:$/.test(u.protocol))return null;
  const host=u.hostname.toLowerCase().replace(/^(www|m|mobile|music)\./,''),path=u.pathname,open=u.href;
  if(['youtube.com','youtube-nocookie.com','youtu.be'].includes(host)){
   let id='',vertical=false;
   if(host==='youtu.be')id=path.split('/')[1]||'';
   else if(path==='/watch')id=u.searchParams.get('v')||'';
   else{const m=path.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);if(m){id=m[2];vertical=m[1]==='shorts'}}
   if(!/^[A-Za-z0-9_-]{11}$/.test(id))return {provider:'youtube',open};
   const t=parseInt(u.searchParams.get('t')||u.searchParams.get('start')||'',10);
   return {provider:'youtube',open,id,vertical,thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0${t>0?'&start='+t:''}`}}
  if(host==='tiktok.com'){
   const m=path.match(/\/(?:video|v|embed\/v2|player\/v1)\/(\d{8,25})/);
   if(!m)return {provider:'tiktok',open};
   return {provider:'tiktok',open,id:m[1],vertical:true,src:`https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&rel=0&description=1`}}
  if(/(^|\.)tiktok\.com$/.test(host))return {provider:'tiktok',open,vertical:true,resolve:true,src:'resolve:'+open};
  if(host==='instagram.com'||host==='instagr.am'){
   const m=path.match(/^\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
   if(!m)return {provider:'instagram',open};
   const kind=m[1]==='p'?'p':m[1]==='tv'?'tv':'reel';
   return {provider:'instagram',open,id:m[2],vertical:true,tall:true,src:`https://www.instagram.com/${kind}/${m[2]}/embed/`}}
  return null}
 const playable=raw=>!!parse(raw)?.src;
 function html(raw,{compact=false,cover=false,thumb=''}={}){
  const v=parse(raw);if(!v)return '';const name=NAMES[v.provider];
  const openLink=`<a class="sym-embed-open" href="${esc(v.open)}" target="_blank" rel="noopener noreferrer">Open on ${name}<span aria-hidden="true"> ↗</span></a>`;
  if(!v.src)return `<div class="sym-embed sym-embed-none">${openLink}<small>This ${name} link can’t play here. Use the full video link to play it inside Sympleshot.</small></div>`;
  const shape=v.tall?'tall':v.vertical?'vertical':'wide',img=/^https:\/\//.test(thumb||'')?thumb:v.thumb;
  return `<div class="sym-embed${compact?' compact':''}${cover?' cover':''}" data-shape="${shape}" data-provider="${v.provider}"><div class="sym-embed-frame"><button type="button" class="sym-embed-play" data-src="${esc(v.src)}" aria-label="Play the ${name} reference video here">${img?`<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<span class="sym-embed-btn" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span><span class="sym-embed-label">Play ${name} video</span></button></div>${openLink}</div>`}
 function play(btn){
  const src=btn.dataset.src;
  if(src?.startsWith('resolve:')){const url=src.slice(8),label=btn.querySelector('.sym-embed-label');if(label)label.textContent='Loading…';
   fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(url)).then(r=>r.json()).then(d=>{const id=String(d?.embed_product_id||'');if(!/^\d{8,25}$/.test(id))throw 0;btn.dataset.src=`https://www.tiktok.com/player/v1/${id}?autoplay=1&rel=0&description=1`;play(btn)})
    .catch(()=>{if(label)label.textContent='This video can’t play here. Use Open on TikTok.'});return}
  if(!/^https:\/\/(www\.youtube-nocookie\.com|www\.tiktok\.com|www\.instagram\.com)\//.test(src||''))return;
  const f=document.createElement('iframe');f.src=src;f.title='Reference video';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write';f.allowFullscreen=true;
  f.referrerPolicy='strict-origin-when-cross-origin';if(/instagram\.com/.test(src))f.setAttribute('scrolling','no');f.loading='eager';f._btn=btn;const box=btn.closest('.sym-embed');box?.classList.add('playing');btn.replaceWith(f);if(box?.classList.contains('cover')&&box.dataset.shape==='tall')f.style.height=Math.round(f.clientWidth*1.25+230)+'px'}
 // Stop playback when the dialog holding the player closes.
 document.addEventListener('close',e=>{e.target?.querySelectorAll?.('.sym-embed-frame iframe').forEach(f=>{if(f._btn){const l=f._btn.querySelector('.sym-embed-label');if(l&&/Loading/.test(l.textContent))l.textContent='Play video';f.closest('.sym-embed')?.classList.remove('playing');f.replaceWith(f._btn)}else f.remove()})},true);
 document.addEventListener('click',e=>{const b=e.target.closest?.('.sym-embed-play');if(b){e.preventDefault();e.stopPropagation();play(b)}},true);
 const css=`.sym-embed{display:grid;gap:8px;justify-items:start;margin:4px 0;max-width:100%}
.sym-embed-frame{position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#111}
.sym-embed[data-shape=vertical] .sym-embed-frame{width:min(100%,320px);aspect-ratio:9/16}
.sym-embed[data-shape=tall] .sym-embed-frame{width:min(100%,360px);aspect-ratio:auto;height:680px;background:#fff;border:1px solid #e6e6e6}
.sym-embed.compact[data-shape=vertical] .sym-embed-frame{width:min(100%,260px)}
.sym-embed.compact[data-shape=tall] .sym-embed-frame{width:min(100%,320px);height:630px}
.sym-embed-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.sym-embed-play{all:unset;box-sizing:border-box;position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:10px;cursor:pointer;color:#fff;text-align:center;background:linear-gradient(160deg,#2a2622,#11100e)}
.sym-embed[data-provider=tiktok] .sym-embed-play{background:linear-gradient(160deg,#151515,#000)}
.sym-embed[data-provider=instagram] .sym-embed-play{background:linear-gradient(150deg,#feda75,#d62976 55%,#4f5bd5)}
.sym-embed-play img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.85}
.sym-embed-play:focus-visible{outline:3px solid #FF4D2E;outline-offset:-3px}
.sym-embed-btn{position:relative;width:62px;height:62px;border-radius:50%;background:#FF4D2E;display:grid;place-items:center;box-shadow:0 6px 20px #0005;transition:transform .15s}
.sym-embed-play:hover .sym-embed-btn{transform:scale(1.08)}
.sym-embed-btn svg{width:28px;height:28px;fill:#fff;margin-left:4px}
.sym-embed-label{position:relative;font:600 13px/1.2 Inter,system-ui,sans-serif;text-shadow:0 1px 6px #0008;padding:0 10px}
.sym-embed-open{font:600 13px/1.3 Inter,system-ui,sans-serif;color:#C8361C;text-decoration:none}
.sym-embed-open:hover{text-decoration:underline}
.sym-embed.cover{display:block;margin:0}
.sym-embed.cover .sym-embed-frame{border-radius:0;width:100%!important;aspect-ratio:auto;height:auto;border:0;background:#111}
.sym-embed.cover:not(.playing) .sym-embed-play{position:relative;display:grid;min-height:200px}
.sym-embed.cover:not(.playing) .sym-embed-play img{position:static;grid-area:1/1;width:100%;max-height:380px;object-fit:cover;opacity:1;display:block}
.sym-embed.cover:not(.playing) .sym-embed-btn,.sym-embed.cover:not(.playing) .sym-embed-label{grid-area:1/1}
.sym-embed.cover:not(.playing) .sym-embed-label{align-self:end;margin-bottom:14px}
.sym-embed.cover:not(.playing) .sym-embed-play:not(:has(img)){aspect-ratio:4/5}
.sym-embed.cover[data-shape=wide]:not(.playing) .sym-embed-play:not(:has(img)){aspect-ratio:16/9}
.sym-embed.cover.playing[data-shape=wide] .sym-embed-frame{aspect-ratio:16/9}
.sym-embed.cover.playing[data-shape=vertical] .sym-embed-frame{display:flex;justify-content:center;background:#000;aspect-ratio:auto;height:auto}
.sym-embed.cover.playing[data-shape=vertical] .sym-embed-frame iframe{position:relative;width:min(100%,360px);aspect-ratio:9/16;height:auto}
.sym-embed.cover.playing[data-shape=tall] .sym-embed-frame{display:flex;justify-content:center;background:#fff;padding:12px 0}
.sym-embed.cover.playing[data-shape=tall] .sym-embed-frame iframe{position:relative;width:min(100%,380px);height:705px;border:1px solid #e6e6e6;border-radius:10px}
.sym-embed.cover .sym-embed-open{display:inline-block;margin:10px 22px 0}
.sym-embed-none small{color:#6f665a;font:12px/1.4 Inter,system-ui,sans-serif}`;
 const st=document.createElement('style');st.textContent=css;(document.head||document.documentElement).append(st);
 window.SympleEmbed={parse,playable,html};
})();
