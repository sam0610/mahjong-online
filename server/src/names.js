import {DAY_MAX} from './art.js';
const DEFAULTS=["食糊黃", "鄧俄林壯", "戴對對", "詐糊查", "街市阿岑", "放槍大王", "麻雀龔", "偷雞盧", "牌神EASON", "十三IU", "三番市", "四筒發達", "大牌檔", "拆牌專家", "SMALL黃", "一索得藍", "青衣色", "字魔是我", "大山園", "山缺一哥", "食葫蘆", "最愛碰碰車", "洗白白", "一世書家", "營家之主", "雀神", "麻雀公爵", "雞鴨湖", "門前青草地", "親一色", "亂打一TONE", "三番都唔夠", "無PIE用", "運財童子", "九萬李", "清一色雞糊", "紅鍾", "成地雀仔"];
const DEFAULT_PH=['哈囉','鳴鳴鳴','犀利','多謝','激死','嘩','多謝晒','唔駛客氣'];
const PH_N=8,PH_LEN=12;
const PW_HASH='3dae35a974004d9515fef8861fab0acb4d8774bfdf5b1fa29e9f0e27c0ed4b23';   // 還原用密碼嘅 SHA-256
const HOF_N=50;
const MAX=100,MIN=10,KEEP=100,GAME_TTL=7*24*3600*1000;
const J=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'content-type':'application/json'}});
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(s)));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
function cleanPh(x){x=String(x==null?'':x).replace(/[\u0000-\u001f<>]/g,'').trim();return [...x].length>=1&&[...x].length<=PH_LEN?x:'';}
function clean(x){x=String(x==null?'':x).replace(/[\u0000-\u001f<>]/g,'').trim();return [...x].length>=1&&[...x].length<=8?x:'';}

/* 全站共用嘅電腦玩家名單(單一個 Durable Object) */
export class Names{
  constructor(state,env){this.state=state;this.env=env||{};this.rate=new Map();}
  async load(){let n=await this.state.storage.get('names');if(!n){n=DEFAULTS.slice();await this.state.storage.put('names',n);}return n;}
  async phrases(){let p=await this.state.storage.get('phrases');if(!Array.isArray(p)||p.length!==PH_N){p=DEFAULT_PH.slice();}return p;}
  limited(ip,key,max){
    const now=Date.now(),k=ip+key,a=(this.rate.get(k)||[]).filter(t=>now-t<60000);
    if(a.length>=max){this.rate.set(k,a);return true;}
    a.push(now);this.rate.set(k,a);
    if(this.rate.size>2000)this.rate.clear();
    return false;
  }
  async fetch(req){
    const ip=req.headers.get('CF-Connecting-IP')||'';
    let names=await this.load();
    let uses=(await this.state.storage.get('uses'))||{};
    if(req.method==='GET')return J({names,uses,phrases:await this.phrases(),canUndo:((await this.state.storage.get('log'))||[]).length>0});
    let d;try{d=await req.json();}catch(e){return J({err:'格式錯'},400);}
    if(new URL(req.url).pathname==='/art'){   /* 只有 worker.js 內部叫得到(公開路徑係 /names):驗密碼 + 計每日出圖點數 */
      if(!this.env.GAME_PW)return J({err:'未設定密碼'},403);
      if(String(d.pw||'').trim()!==String(this.env.GAME_PW).trim())return this.limited(ip,'artpw',8)?J({err:'試太多次,等一分鐘'},429):J({err:'密碼唔啱'},403);
      const day=new Date().toISOString().slice(0,10),a=(await this.state.storage.get('art'))||{},used=a.day===day?a.used:0,c=+d.cost||0;
      if(c>0&&used+c>DAY_MAX)return J({err:'今日免費額唔夠出呢張圖(剩 '+Math.max(0,DAY_MAX-used)+' 點,要 '+c+' 點),香港時間朝早 8 點重設',left:Math.max(0,DAY_MAX-used)},429);
      const u=Math.max(0,used+c);if(c)await this.state.storage.put('art',{day,used:u});
      return J({ok:true,left:Math.max(0,DAY_MAX-u)});
    }
    const op=d&&d.op;
    if(op==='cheat'){   /* 金手指密碼:放喺 Worker secret(CHEAT_PW),唔放喺網頁,冇設就等於未啟用 */
      if(!this.env.CHEAT_PW)return J({err:'未啟用'},403);
      if(this.limited(ip,'pw',6))return J({err:'試太多次,等一分鐘'},429);
      return String(d.pw||'')===String(this.env.CHEAT_PW)?J({ok:true}):J({err:'密碼錯'},403);
    }
    if(op==='gate'){   /* 開新局密碼:放喺 Worker secret(GAME_PW),冇設就拒絕所有人;DEBUG_PW(可選)通過會開除錯模式 */
      if(!this.env.GAME_PW)return J({err:'未設定密碼'},403);
      if(this.limited(ip,'gate',8))return J({err:'試太多次,等一分鐘'},429);
      const pw=String(d.pw||'').trim();
      if(this.env.DEBUG_PW&&pw===String(this.env.DEBUG_PW).trim())return J({ok:true,debug:true});
      return pw===String(this.env.GAME_PW).trim()?J({ok:true,debug:false}):J({err:'密碼唔啱'},403);
    }
    if(op==='hofGet'){   /* 最高番數榜:公開讀取,唔回傳內部欄位(cheat) */
      if(ip&&this.limited(ip,'hofg',60))return J({err:'太密,等一陣'},429);
      const h=(await this.state.storage.get('hof'))||[];
      return J({hof:h.map(x=>({name:x.name,fan:x.fan,limit:x.limit,items:x.items,self:x.self,ts:x.ts,src:x.src}))});
    }
    if(op==='hofAdd'){   /* 記錄一次食糊:房間伺服器內部呼叫(冇 IP)=房間;瀏覽器呼叫(有 IP)=單人 */
      if(ip&&this.limited(ip,'hofa',20))return J({err:'太密,等一陣'},429);
      const r=d.rec||{},nm=clean(r.name),fan=Math.floor(+r.fan);
      if(!nm||!(fan>=1&&fan<=99))return J({err:'格式錯'},400);
      const items=(Array.isArray(r.items)?r.items:[]).slice(0,14).map(y=>[String(y&&y[0]==null?'':y[0]).replace(/[\u0000-\u001f<>]/g,'').slice(0,8),Math.max(0,Math.min(99,Math.floor(+(y&&y[1])||0)))]).filter(y=>y[0]);
      const rec={name:nm,fan,limit:!!r.limit,items,self:!!r.self,ts:Date.now(),src:ip?'solo':'room',cheat:!!r.cheat};
      let h=(await this.state.storage.get('hof'))||[];
      h.push(rec);h.sort((a,b)=>b.fan-a.fan||a.ts-b.ts);h=h.slice(0,HOF_N);
      await this.state.storage.put('hof',h);
      return J({ok:true,rank:h.indexOf(rec)+1});
    }
    if(op==='games'||op==='gameSet'||op==='gameDrop'){   /* 「我嘅牌局」:名 → 房號 索引(私人遊戲,唔使密碼) */
      if(ip&&this.limited(ip,'game',60))return J({err:'太密,等一陣'},429);
      let g=(await this.state.storage.get('games'))||{};const now=Date.now();
      Object.keys(g).forEach(k=>{if(now-g[k].ts>GAME_TTL)delete g[k];});
      if(op==='games'){
        const nm=clean(d.name);if(!nm)return J({games:[]});
        return J({games:Object.keys(g).filter(k=>g[k].names.includes(nm)).map(k=>({code:k,ts:g[k].ts})).sort((a,b)=>b.ts-a.ts).slice(0,5)});
      }
      const code=String(d.code||'').toUpperCase();if(!/^[A-Z0-9]{3,12}$/.test(code))return J({err:'房號錯'},400);
      if(op==='gameDrop')delete g[code];
      else{const list=(Array.isArray(d.names)?d.names:[]).map(clean).filter(Boolean).slice(0,4);if(list.length)g[code]={names:list,ts:now};else delete g[code];}
      await this.state.storage.put('games',g);
      return J({ok:true});
    }
    if(op==='use'){   /* 記錄電腦名用咗一次(每局開波報一次),唔入撤銷記錄 */
      if(ip&&this.limited(ip,'use',20))return J({err:'太密,等一陣'},429);
      const list=Array.isArray(d.names)?d.names.slice(0,4):[];
      list.forEach(n=>{if(names.includes(n))uses[n]=(uses[n]||0)+1;});
      await this.state.storage.put('uses',uses);
      return J({names,uses,canUndo:((await this.state.storage.get('log'))||[]).length>0});
    }
    if(op==='phSet'){   /* 共用快捷語:一定 8 句,每句 1–12 字 */
      if(this.limited(ip,'ph',20))return J({err:'改得太密,等一陣'},429);
      const list=Array.isArray(d.list)?d.list.map(cleanPh):[];
      if(list.length!==PH_N||list.some(x=>!x))return J({err:'要剛好 8 句,每句 1–'+PH_LEN+' 個字',phrases:await this.phrases()},400);
      await this.state.storage.put('phrases',list);
      return J({phrases:list});
    }
    if(op==='phReset'){
      if(this.limited(ip,'pw',6))return J({err:'試太多次,等一分鐘'},429);
      if(await sha(d.pw)!==PW_HASH)return J({err:'密碼錯'},403);
      await this.state.storage.delete('phrases');
      return J({phrases:DEFAULT_PH.slice()});
    }
    if(op==='undo'||op==='reset'){
      if(this.limited(ip,'pw',6))return J({err:'試太多次,等一分鐘'},429);
      if(await sha(d.pw)!==PW_HASH)return J({err:'密碼錯'},403);
    }else if(this.limited(ip,'op',30))return J({err:'改得太密,等一陣'},429);
    let log=(await this.state.storage.get('log'))||[];
    const before=names.slice();
    let err='';
    if(op==='add'){
      const n=clean(d.name);
      if(!n)err='名要 1–8 個字';else if(names.includes(n))err='已經有呢個名';else if(names.length>=MAX)err='名單滿咗(最多 '+MAX+' 個)';else names.push(n);
    }else if(op==='rename'){
      const i=names.indexOf(d.from),n=clean(d.to);
      if(i<0)err='搵唔到原本個名';else if(!n)err='名要 1–8 個字';else if(n!==d.from&&names.includes(n))err='已經有呢個名';else{names[i]=n;if(n!==d.from&&uses[d.from]!=null){uses[n]=uses[d.from];delete uses[d.from];}}
    }else if(op==='del'){
      const i=names.indexOf(d.name);
      if(i<0)err='搵唔到個名';else if(names.length<=MIN)err='名單最少要保留 '+MIN+' 個';else{names.splice(i,1);delete uses[d.name];}
    }else if(op==='undo'){
      const e=log.pop();if(!e)err='冇可以撤銷嘅改動';else{names=e.before;await this.state.storage.put('log',log);await this.state.storage.put('names',names);return J({names,uses,canUndo:log.length>0});}
    }else if(op==='reset'){names=DEFAULTS.slice();}
    else err='未支援';
    if(err)return J({err,names:before},400);
    log.push({t:Date.now(),op,name:d.name||d.from||'',to:d.to||'',before});
    if(log.length>KEEP)log=log.slice(-KEEP);
    await this.state.storage.put('names',names);await this.state.storage.put('log',log);await this.state.storage.put('uses',uses);
    return J({names,uses,canUndo:true});
  }
}
