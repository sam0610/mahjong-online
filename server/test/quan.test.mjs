// 離開房間再返嚟(存檔還原)之後,圈數要保留
import {createEngine} from '../src/engine.gen.js';
import assert from 'node:assert';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const eng=createEngine();eng.setCode('QUAN1');
let snap=null;eng.onPersist(s=>{snap=s;});
const c={};c.conn=eng.makeConn(()=>{},()=>{});eng.accept(c.conn);c.conn.emit('data',{t:'hello',name:'甲',pid:'pa'});
eng.create({n:4,minFan:1,level:2});
await sleep(100);
eng.start(c.conn);
c.conn.emit('data',{t:'proxy',on:true});
for(let i=0;i<150&&!snap;i++)await sleep(200);
assert(snap,'有存檔');assert.strictEqual(snap.quan,1);
snap=JSON.parse(JSON.stringify(snap));snap.quan=3;
const e2=createEngine();e2.setCode('QUAN2');e2.restore(snap);
assert.strictEqual(e2._S.quan,3,'還原後圈數');
console.log('quan OK');process.exit(0);
