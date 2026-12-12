const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=fs.readFileSync('src/cloud.js','utf8');
const valid=source.slice(source.indexOf('  function valid('),source.indexOf('  function apply('));
const merge=source.slice(source.indexOf('  function mergeLegacy('),source.indexOf('  async function sync('));
const ctx=vm.createContext({uid:()=>crypto.randomUUID(),structuredClone,types:['Carousel','Post','Reel']});
vm.runInContext(valid+merge,ctx);
function data(){return {version:1,clients:[{id:'client',name:'Restaurant',counts:[4,4,4]}],items:[{id:'post',clientId:'client',type:'Reel',month:'2026-10',title:'My actual October plan',shots:[{id:'shot',description:'October details',done:true}]}],ideas:[{id:'inspo',clientId:'client',title:'Saved reference',image:'data:image/jpeg;base64,YQ=='}],shoots:{'client|2026-10':{notes:'Original shoot notes'}},selectedClient:'client',selectedMonth:'2026-10'}}
const cloud=data(),local=data();cloud.items[0].title='Existing cloud plan';const cloudBefore=JSON.stringify(cloud),localBefore=JSON.stringify(local),result=ctx.mergeLegacy(cloud,local);
assert.equal(JSON.stringify(cloud),cloudBefore);assert.equal(JSON.stringify(local),localBefore);
assert.equal(result.items.length,2);assert.equal(result.items[0].title,'Existing cloud plan');assert.equal(result.items[1].title,'My actual October plan');assert.equal(result.selectedMonth,'2026-10');assert.notEqual(result.items[1].id,'post');assert.notEqual(result.items[1].clientId,'client');assert.equal(result.items[1].clientId,result.selectedClient);assert.equal(result.shoots[result.selectedClient+'|2026-10'].notes,'Original shoot notes');assert.equal(result.items[1].shots[0].done,true);assert.equal(result.ideas[1].image,local.ideas[0].image);assert.ok(ctx.valid(result));assert.ok(!ctx.valid({version:1,clients:[],items:[],ideas:[],shoots:{}}));assert.ok(!ctx.valid({...data(),items:[{id:'invalid',type:'Other',shots:[]}]}));
const app=fs.readFileSync('src/app.js','utf8');let writes=[],queues=0,activeKey='account:a:workspace:b';
const save=app.slice(app.indexOf('function save()'),app.indexOf('function toast('));
const cacheCtx=vm.createContext({state:data(),clientId:'client',month:'2026-10',window:{PlannerCloud:{storageKey:()=>activeKey,queue:()=>queues++}},localStorage:{setItem:(...args)=>writes.push(args)},$:()=>({textContent:''}),toast:()=>{}});vm.runInContext(save,cacheCtx);cacheCtx.save();assert.equal(writes.length,0,'Cloud edits must never overwrite the legacy browser plan');assert.equal(queues,1);activeKey=null;cacheCtx.save();assert.equal(writes[0][0],'content-playground-v1');
console.log('PASS: October import preserves records, remaps collisions, keeps original data and images; cloud saves do not overwrite legacy plans.');
// Exercise revision checks and account-switch safety against a mocked database.
const syncSource=source.slice(source.indexOf('  async function sync('),source.indexOf('  async function reloadCloud('));
async function syncChecks(){let saves=0,caches=0,notices=[];
const c=vm.createContext({live:null,liveOK:false,mergeTries:0,base:null,mergeWithCloud:async()=>false,user:{id:'a'},workspace:{id:'personal-a'},loading:false,saving:false,conflict:false,dirty:true,timer:null,editCounter:1,revision:3,state:data(),structuredClone,clearTimeout:()=>{},setTimeout:()=>1,syncLabel:()=>{},cache:()=>caches++,showNotice:(...n)=>notices.push(n),backup:()=>{},reloadCloud:()=>{},notice:{hidden:true},sdk:{rpc:async(name,args)=>{saves++;assert.equal(args.p_expected_revision,3);assert.equal(args.p_workspace,'personal-a');return {data:4,error:null}}}});
vm.runInContext(syncSource,c);await c.sync();assert.equal(c.revision,4);assert.equal(c.dirty,false);assert.equal(saves,1);
c.dirty=true;c.sdk.rpc=async()=>({error:{code:'40001',message:'PLANNER_CONFLICT'}});await c.sync();assert.equal(c.conflict,true);assert.equal(c.dirty,true);assert.equal(notices.length,1);await c.sync();assert.equal(saves,1,'Conflicts must not automatically overwrite another device');
c.conflict=false;c.dirty=true;c.sdk.rpc=async()=>({error:{message:'Network unavailable'}});await c.sync();assert.equal(c.dirty,true);assert.ok(caches>0);
let resolve;c.sdk.rpc=()=>new Promise(r=>resolve=r);const pending=c.sync();c.user={id:'different-user'};const cacheCount=caches;resolve({data:99});await pending;assert.equal(caches,cacheCount,'An old account request must not cache data into the new account');assert.equal(c.revision,4);
console.log('PASS: revision conflicts, failed saves, and in-flight account switches retain data without overwriting another account.');
}
syncChecks().catch(e=>{console.error(e);process.exitCode=1});

// Live collaboration: per-card three-way merge keeps both people's edits.
{const start=source.indexOf('  const same=(a,b)=>'),end=source.indexOf('  function applyLive(');const m=vm.createContext({structuredClone});vm.runInContext(source.slice(start,end),m);
const b=data();b.items.push({id:'two',clientId:'client',type:'Post',month:'2026-10',title:'Second',status:'Idea'});
const mine=structuredClone(b),theirs=structuredClone(b);
mine.items[0].title='My new title';mine.items.push({id:'mine-new',clientId:'client',type:'Reel',month:'2026-10',title:'Added by me'});
theirs.items[1].status='Ready';theirs.items[0].location='Kitchen';theirs.items.push({id:'their-new',clientId:'client',type:'Post',month:'2026-10',title:'Added by teammate'});
const out=m.merge3(b,mine,theirs);const byId=Object.fromEntries(out.items.map(i=>[i.id,i]));
assert.equal(byId.post.title,'My new title');assert.equal(byId.post.location,'Kitchen');assert.equal(byId.two.status,'Ready');assert.ok(byId['mine-new']&&byId['their-new']);assert.equal(out.items.length,4);
const del=structuredClone(b);del.items=del.items.filter(i=>i.id!=='two');const out2=m.merge3(b,del,theirs);assert.ok(out2.items.some(i=>i.id==='two'),'A card a teammate just changed is kept even if I deleted the old copy');
const del2=structuredClone(b);del2.items=del2.items.filter(i=>i.id!=='two');const out3=m.merge3(b,mine,del2);assert.ok(!out3.items.some(i=>i.id==='two'),'A teammate deleting a card I did not touch removes it');
const clash=structuredClone(b),clash2=structuredClone(b);clash.items[0].title='Mine';clash2.items[0].title='Theirs';assert.equal(m.merge3(b,clash,clash2).items[0].title,'Mine','Same field: the newest save wins');
console.log('PASS: live merge keeps both people\'s edits per card and per field.');}
// Copying brands from private plans into a team: adds selected brands once, removes the empty placeholder.
{const start=source.indexOf('  function copyInto('),end=source.indexOf('  function copySection(');
const team={version:1,clients:[{id:'ph',name:'My first brand',counts:[4,4,4]}],items:[],ideas:[],shoots:{'ph|2026-10':{notes:''}},selectedClient:'ph',selectedMonth:'2026-10'};
const mine=data();mine.clients.push({id:'other',name:'Other brand',counts:[1,1,1]});mine.items.push({id:'o1',clientId:'other',type:'Post',month:'2026-10',title:'Not picked',shots:[]});
const k=vm.createContext({state:team,clientId:'ph',structuredClone});vm.runInContext(start>0?source.slice(start,end):'',k);
const r=k.copyInto(mine,['client']);assert.equal(r.brands,1);assert.equal(r.cards,1);
assert.deepEqual(k.state.clients.map(c=>c.id),['client'],'Placeholder brand is replaced, unpicked brands stay private');
assert.equal(k.state.items.length,1);assert.equal(k.state.ideas.length,1);assert.ok(k.state.shoots['client|2026-10']);assert.ok(!k.state.shoots['ph|2026-10']);assert.equal(k.clientId,'client');
const again=k.copyInto(mine,['client']);assert.equal(again.brands,0);assert.equal(k.state.items.length,1,'Copying twice does not duplicate');
assert.equal(mine.items.length,2,'Private plans are untouched');
console.log('PASS: copying brands into a team adds them once and leaves private plans untouched.');}
