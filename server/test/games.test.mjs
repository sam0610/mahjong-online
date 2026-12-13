import {createEngine} from '../src/engine.gen.js';
import {Names} from '../src/names.js';
import assert from 'node:assert';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* 1) 名 → 房號 索引 */
const store=new Map();
const state={storage:{get:async k=>store.get(k),put:async(k,v)=>store.set(k,JSON.parse(JSON.stringify(v))),delete:async k=>store.delete(k)}};
const n=new Names(state);
const call=async b=>(await n.fetch(new Request('https://x/names',{method:'POST',body:JSON.stringify(b),headers:{'CF-Connecting-IP':'9.9.9.9'}}))).json();
await call({op:'gameSet',code:'ab12',names:['甲','乙']});
await call({op:'gameSet',code:'ZZ99',names:['乙']});
let j=await call({op:'games',name:'甲'});assert.deepStrictEqual(j.games.map(g=>g.code),['AB12']);
j=await call({op:'games',name:'乙'});assert.strictEqual(j.games.length,2);
j=await call({op:'games',name:'丙'});assert.strictEqual(j.games.length,0);
await call({op:'gameDrop',code:'AB12'});
j=await call({op:'games',name:'乙'});assert.deepStrictEqual(j.games.map(g=>g.code),['ZZ99']);

/* 2) 換咗部機(pid 唔同),用返同一個名接手座位 */
const eng=createEngine();eng.onPersist(()=>{});eng.setCode('G2');
function mk(name,pid,byName){const c={view:null,full:false};c.conn=eng.makeConn(d=>{if(d.t==='view')c.view=d.v;if(d.t==='full')c.full=true;},()=>{});eng.accept(c.conn);c.send=d=>c.conn.emit('data',d);c.hello=()=>c.send({t:'hello',name,pid,byName});return c;}
eng.create({n:3,minFan:1,level:2});
const A=mk('甲','pa'),B=mk('乙','pb');A.hello();B.hello();await sleep(100);eng.start(A.conn);await sleep(300);
A.conn.remoteClose();await sleep(10600);   // 甲斷線,過咗寬限期變電腦代打
assert(eng._S.players[0].away,'甲變咗電腦代打');
const X=mk('丙','px',true);X.hello();await sleep(200);
assert(X.full,'名唔啱:入唔到');
const A2=mk('甲','pnew',true);A2.hello();await sleep(300);
assert(A2.view&&A2.view.me===0,'用返個名,接返座位 0');
assert.strictEqual(eng._S.players[0].pid,'pnew','pid 更新做新機');
assert(eng._S.players[0].human&&!eng._S.players[0].away,'變返真人');
assert(eng.isOwner(A2.conn),'座位 0 係房主');
assert(!eng.isOwner(B.conn),'乙唔係房主');
assert(!eng.isOwner(X.conn),'未入到房嘅唔係房主');
assert(eng.hasName('甲')&&eng.hasName('乙')&&!eng.hasName('丙'),'hasName 淨係認局入面嘅真人');
assert(eng.isOwnerName('甲')&&!eng.isOwnerName('乙')&&!eng.isOwnerName('丙')&&!eng.isOwnerName(''),'isOwnerName 淨係認座位 0');
console.log('games OK');
process.exit(0);
