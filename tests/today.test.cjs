const assert=require('node:assert/strict');
const {digest}=require('../src/today.js');
const data={clients:[{id:'a',name:'Cafe'},{id:'b',name:'Gym'}],
 items:[{id:'1',clientId:'a',month:'2026-12',title:'Latte',shots:[{done:false},{done:true},{done:false}]},
  {id:'2',clientId:'b',month:'2026-12',title:'Deal post',deal:'Nike',dueDate:'2026-12-09',status:'Planned'},
  {id:'3',clientId:'b',month:'2026-12',title:'Later deal',dueDate:'2026-12-30',status:'Planned'},
  {id:'4',clientId:'a',month:'2026-12',title:'Done deal',dueDate:'2026-12-12',status:'Ready'},
  {id:'5',clientId:'a',month:'2026-12',title:'Window shot',signoffHandled:'2026-12-10T10:00:00.000Z'},
  {id:'6',clientId:'zz',month:'2026-12',title:'Orphan',dueDate:'2026-12-11'}],
 shoots:{'a|2026-12':{date:'2026-12-14',time:'09:00'},'b|2026-12':{date:'2026-12-01'},'zz|2026-12':{date:'2026-12-12'}},
 signoff:{'a|2026-12':{linkId:'L1',createdAt:'2026-12-01T00:00:00Z'},'b|2026-12':{linkId:'L2',createdAt:'2026-12-01T00:00:00Z'}}};
const answers={L1:[{card_id:'1',decision:'change',comment:'Brighter',updated_at:'2026-12-10T12:00:00+00:00'},{card_id:'5',decision:'change',comment:'old',updated_at:'2026-12-09T12:00:00+00:00'},{card_id:'x',decision:'approve'}],L2:[]};
const d=digest(data,answers,'2026-12-11',Date.parse('2026-12-11T12:00:00Z'));
assert.equal(d.next.brand,'Cafe');assert.equal(d.next.inDays,3);assert.equal(d.next.open,2,'counts uncaptured shots');
assert.deepEqual(d.due.map(x=>x.item.id),['2'],'only unfinished deliverables due within 7 days, known brands');assert.ok(d.due[0].overdue);
assert.deepEqual(d.changes.map(c=>c.item.id),['1'],'handled change requests drop off');
assert.deepEqual(d.waiting.map(w=>w.brand),['Gym'],'links with no answers after 2 days');
assert.equal(d.approved,1);
const quiet=digest({clients:[{id:'a',name:'A'}],items:[],shoots:{},signoff:{}},{},'2026-12-11');
assert.equal(quiet.next,null);assert.equal(quiet.due.length+quiet.changes.length+quiet.waiting.length,0);
console.log('PASS: today strip finds the next shoot, due deliverables, open change requests and quiet sign-off links across brands.');
