const assert=require('node:assert/strict');
const w=require('../src/workflow.js');
let n=0;const id=()=>'new'+(++n);
const records=[
 {id:'a',clientId:'one',month:'2026-01',date:'2026-01-31',dueDate:'2026-01-20',title:'Keep',status:'Ready',storyComments:[{text:'x'}],signoff:{decision:'approve'},shots:[{id:'s1',done:true,shootNote:'take 3',location:'Kitchen',wardrobe:'Apron'}]},
 {id:'b',clientId:'one',month:'2026-01',date:'',status:'Idea',shots:[]},
 {id:'c',clientId:'two',month:'2026-01',date:'2026-01-05',shots:[]},
 {id:'d',clientId:'one',month:'2025-11',date:'2025-11-02',shots:[]}
];
const before=JSON.stringify(records);
// repeat last month
assert.equal(w.previousMonthWithContent(records,'one','2026-02'),'2026-01');
assert.equal(w.previousMonthWithContent(records,'one','2026-01'),'2025-11');
assert.equal(w.previousMonthWithContent(records,'one','2025-11'),'');
const copies=w.repeatPlan(records,'one','2026-01','2026-02',id);
assert.equal(copies.length,2);
assert.equal(copies[0].date,'2026-02-28');assert.equal(copies[0].dueDate,'2026-02-20');assert.equal(copies[1].date,'');
assert.equal(copies[0].status,'Idea');assert.deepEqual(copies[0].storyComments,[]);assert.equal(copies[0].signoff,undefined);
assert.equal(copies[0].shots[0].done,false);assert.equal(copies[0].shots[0].shootNote,'');assert.notEqual(copies[0].shots[0].id,'s1');
assert.notEqual(copies[0].id,'a');assert.equal(copies[0].title,'Keep');assert.equal(copies[0].month,'2026-02');
assert.equal(w.repeatPlan(records,'one','2026-01','2024-02',id)[0].date,'2024-02-29');
assert.throws(()=>w.repeatPlan(records,'one','2026-01','2026-01',id));
assert.throws(()=>w.repeatPlan(records,'one','2026-01','2026-13',id));
assert.equal(JSON.stringify(records),before,'source records are not changed');
// shoot grouping
const plan=[{id:'p',location:'Cafe',hook:'Hi',shots:[{id:'1',location:'Bar',timeOfDay:'Morning',wardrobe:'Red',done:true},{id:'2',wardrobe:'Red'},{id:'3',location:'Bar',done:false}]}];
let g=w.groupShots(plan,'location');assert.deepEqual(g.map(x=>[x.name,x.shots.length,x.left]),[['Bar',2,1],['Cafe',1,1]]);
g=w.groupShots(plan,'setup');assert.deepEqual(g.map(x=>x.name),['Bar · Morning','Cafe','Bar']);
g=w.groupShots(plan,'outfit');assert.deepEqual(g.map(x=>[x.name,x.shots.length]),[['Outfit: Red',2],['No outfit change',1]]);
// handoff
const list=[{id:'x',status:'Planned',shots:[{done:true},{done:true}]},{id:'y',status:'Planned',shots:[{done:true},{done:false}]},{id:'z',status:'Editing',shots:[{done:true}]},{id:'q',status:'Idea',shots:[]}];
assert.deepEqual(w.captureHandoff(list),['x']);
const csv=w.handoffCSV([{date:'2026-02-03',title:'Hello, "world"',type:'Reel',status:'Shot',caption:'=HYPERLINK("x")\nline two',shots:[{done:true,shootNote:'nice'}],deal:'Acme',dueDate:'2026-02-10'}],'Cafe');
const lines=csv.trim().split('\r\n');assert.equal(lines.length,2);
assert.ok(lines[1].includes('"Hello, ""world"""'));assert.ok(lines[1].includes("\"'=HYPERLINK(\"\"x\"\") line two\""));assert.ok(lines[1].includes('Ready to edit'));assert.ok(lines[1].includes('1 of 1'));
assert.equal(w.csvCell('-5'),"'-5");assert.equal(w.csvCell('plain'),'plain');
// deliverables
const due=w.deliverablesDue([{id:1,dueDate:'2026-02-10',status:'Planned'},{id:2,dueDate:'2026-02-01',status:'Idea'},{id:3,dueDate:'2026-02-01',status:'Published'},{id:4}],'2026-02-05');
assert.deepEqual(due.map(d=>[d.item.id,d.overdue]),[[2,true],[1,false]]);
// time left
assert.equal(w.minutesUntil('2026-02-01','10:30',new Date('2026-02-01T09:00:00')),90);
assert.equal(w.minutesUntil('','10:30',new Date()),null);
console.log('PASS: repeat last month, shoot grouping, handoff CSV, deliverables and wrap timer helpers.');
