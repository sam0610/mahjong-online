// 主題工具出圖:密碼、每日點數封頂、失敗退點、公開路徑掂唔到計數器
import worker,{Names} from '../src/worker.js';
import assert from 'node:assert';
function mkEnv(run){const m=new Map(),env={GAME_PW:'abc',AI:{run}};const n=new Names({storage:{get:async k=>m.get(k),put:async(k,v)=>{m.set(k,v);},delete:async k=>m.delete(k)}},env);
  env.NAMES={idFromName:()=>1,get:()=>({fetch:(u,o)=>n.fetch(u instanceof Request?u:new Request(u,o))})};env._m=m;return env;}
function post(env,o,origin='https://sam0610.github.io'){const f=new FormData();Object.entries(o).forEach(([k,v])=>f.append(k,v));return worker.fetch(new Request('https://x/art',{method:'POST',headers:{Origin:origin},body:f}),env);}
const base={pw:'abc',model:'4b',prompt:'p',width:'1024',height:'1024'};let calls=[];
const env=mkEnv(async(id,o)=>{const f=await new Response(o.multipart.body,{headers:{'content-type':o.multipart.contentType}}).formData();calls.push([id,f]);return{image:'QUJD'};});
let r=await post(env,{...base,pw:'x'});assert.equal(r.status,403);assert.equal(calls.length,0,'錯密碼唔會出圖');
r=await post(env,base,'https://evil.example');assert.equal(r.status,403);
r=await post(env,{...base,ref0:new Blob(['img'],{type:'image/png'})});let j=await r.json();assert.equal(r.status,200);assert.equal(j.image,'QUJD');assert.equal(r.headers.get('access-control-allow-origin'),'https://sam0610.github.io');
assert.match(calls[0][0],/klein-4b$/);assert.equal(calls[0][1].get('prompt'),'p');assert.equal(calls[0][1].get('input_image_0').size,3);assert.equal(j.left,9900-110);
r=await post(env,{pw:'abc',check:'1'});assert.equal((await r.json()).left,9790);assert.equal(calls.length,1,'查餘額唔出圖');
for(const bad of[{model:'constructor'},{width:'99999'},{prompt:''},{height:'x'}]){r=await post(env,{...base,...bad});assert.equal(r.status,400);}
// 9B:約 7 張就封頂
let n=0;while((r=await post(env,{...base,model:'9b'})).status===200)n++;assert.equal(n,7);assert.equal(r.status,429);
// 新一日重設
env._m.set('art',{day:'2000-01-01',used:9900});r=await post(env,base);assert.equal(r.status,200);
// 失敗退點
const e2=mkEnv(async()=>{throw new Error('4006: you have used up your daily free allocation');});r=await post(e2,base);assert.equal(r.status,429);assert.equal(e2._m.get('art').used,0);
const e3=mkEnv(async()=>({}));r=await post(e3,base);assert.equal(r.status,502);assert.equal(e3._m.get('art').used,0);
// 公開 /names 唔可以改計數
r=await worker.fetch(new Request('https://x/names',{method:'POST',body:JSON.stringify({op:'art',pw:'abc',cost:-9999})}),env);assert.notEqual(r.status,200);
// 冇 binding / 試密碼限流
const e4=mkEnv();delete e4.AI;assert.equal((await post(e4,base)).status,503);
let last;for(let i=0;i<9;i++)last=await post(env,{...base,pw:'no'});assert.equal(last.status,429);
console.log('art ok');
