import {createEngine} from './engine.gen.js';
const TTL=7*24*3600*1000;         // 牌局存檔保留 7 日
const TRASH_MS=24*3600*1000;      // 被刪除嘅房間,存檔多留 24 小時(誤刪可以救返)
const SAVE_MS=3000;               // 存檔最多每 3 秒寫一次(免費額度友善)

export class Room{
  constructor(state,env){
    this.state=state;this.env=env;
    this.eng=createEngine();
    this.socks=new Map();          // ws -> {conn,last}
    this.pending=null;this.saveT=null;this.pingT=null;
    this.eng.onPersist((snap,now)=>this.persist(snap,now));
    this.eng.onWin(r=>this.hof(r));
    state.blockConcurrencyWhile(async()=>{
      const snap=await state.storage.get('snap');
      if(snap&&Date.now()-snap.ts<TTL)this.eng.restore(snap);
    });
  }
  persist(snap,now){
    this.pending=snap;
    if(now){this.flush();return;}
    if(!this.saveT)this.saveT=setTimeout(()=>this.flush(),SAVE_MS);
  }
  async flush(){
    clearTimeout(this.saveT);this.saveT=null;
    const s=this.pending;if(!s)return;this.pending=null;
    try{await this.state.storage.put('snap',s);await this.state.storage.setAlarm(Date.now()+TTL);}catch(e){console.error('save',e);}
    try{this.index(s);}catch(e){console.error('index',e);}
  }
  /* 更新「名 → 房號」索引(名單有變、或者超過 1 小時先寫一次) */
  index(s){
    const ns=this.env.NAMES;if(!ns||!s||!Array.isArray(s.players)||!this.code)return;
    const names=s.players.filter(p=>p&&p.pid).map(p=>String(p.baseName||p.name||'')).filter(Boolean);
    const key=names.join('|'),now=Date.now();
    if(key===this.idxKey&&now-(this.idxAt||0)<3600000)return;
    this.idxKey=key;this.idxAt=now;
    ns.get(ns.idFromName('global')).fetch('https://names/names',{method:'POST',body:JSON.stringify({op:'gameSet',code:this.code,names})}).catch(()=>{});
  }
  /* 食糊 → 記入全站最高番數榜(Names DO) */
  hof(r){
    const ns=this.env.NAMES;if(!ns||!r)return;
    ns.get(ns.idFromName('global')).fetch('https://names/names',{method:'POST',body:JSON.stringify({op:'hofAdd',rec:r})}).catch(()=>{});
  }
  async alarm(){
    if(this.socks.size)return;
    console.log(JSON.stringify({ev:'alarm-wipe',code:this.code||''}));
    await this.wipe();
  }
  /* 清走房間:索引、存檔、引擎狀態 */
  async wipe(trash){
    clearTimeout(this.saveT);this.saveT=null;this.pending=null;
    const ns=this.env.NAMES;
    if(ns&&this.code)await ns.get(ns.idFromName('global')).fetch('https://names/names',{method:'POST',body:JSON.stringify({op:'gameDrop',code:this.code})}).catch(()=>{});
    await this.state.storage.deleteAll();
    if(trash){try{await this.state.storage.put('trash',trash);await this.state.storage.setAlarm(Date.now()+TRASH_MS);}catch(e){console.error('trash',e);}}
    this.idxKey='';
    this.eng=createEngine();
    this.eng.onPersist((snap,now)=>this.persist(snap,now));
    this.eng.onWin(r=>this.hof(r));
  }
  /* 刪除房間:通知所有人,關閉連線,清走一切 */
  async destroy(by,ip){
    const all=[...this.socks];
    let snap=null;try{snap=await this.state.storage.get('snap');}catch(e){}
    console.log(JSON.stringify({ev:'destroy',code:this.code||'',by:by||'',ip:ip||'',socks:all.length,hasSnap:!!snap,hand:snap&&snap.handNo,at:new Date().toISOString()}));
    for(const [ws] of all){try{ws.send(JSON.stringify({t:'gone',msg:'房間已經被刪除。'}));}catch(e){}}   // 先通知晒所有人,因為房主一走引擎會連其他人條線都關
    for(const [ws,o] of all){
      try{o.conn.remoteClose();}catch(e){}
      try{ws.close(1000,'deleted');}catch(e){}
      this.socks.delete(ws);
    }
    await this.wipe(snap?{snap,by:by||'',ts:Date.now()}:null);
  }
  ensurePing(){
    if(this.pingT)return;
    this.pingT=setInterval(()=>{
      const now=Date.now();
      for(const [ws,o] of this.socks){
        if(now-o.last>60000){o.conn.remoteClose();try{ws.close(1001,'timeout');}catch(e){}this.socks.delete(ws);continue;}
        try{ws.send('{"t":"ping"}');}catch(e){}
      }
      if(!this.socks.size){clearInterval(this.pingT);this.pingT=null;}
    },10000);
  }
  async fetch(req){
    const path=new URL(req.url).pathname;
    if(req.method==='POST'&&/\/del$/.test(path)){   /* 由「我嘅牌局」刪除:要報上局入面嘅真人名 */
      let d={};try{d=JSON.parse(await req.text());}catch(e){}
      const J=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'content-type':'application/json'}});
      this.eng.setCode(path.split('/').slice(-2)[0].toUpperCase());this.code=path.split('/').slice(-2)[0].toUpperCase();
      if(!this.eng.exists())return J({err:'搵唔到呢間房(可能已經過期)'},404);
      if(!this.eng.hasName(d.name))return J({err:'呢間房冇你個名'},403);
      if(!this.eng.isOwnerName(d.name))return J({err:'只有房主可以刪除房間'},403);
      await this.destroy('del:'+String(d.name||'').slice(0,8),req.headers.get('CF-Connecting-IP')||'');return J({ok:true});
    }
    if(req.headers.get('Upgrade')!=='websocket')return new Response('websocket only',{status:426});
    const code=path.split('/').pop().toUpperCase();
    this.eng.setCode(code);this.code=code;
    const pair=new WebSocketPair();
    const client=pair[0],server=pair[1];
    server.accept();
    this.attach(server,req.headers.get('CF-Connecting-IP')||'');
    return new Response(null,{status:101,webSocket:client});
  }
  attach(ws,ip){
    const eng=this.eng;
    const sendRaw=d=>{try{ws.send(JSON.stringify(d));}catch(e){}};
    const conn=eng.makeConn(sendRaw,()=>{try{ws.close(1000,'bye');}catch(e){}});
    const rec={conn,last:Date.now()};
    this.socks.set(ws,rec);this.ensurePing();
    let accepted=false;
    ws.addEventListener('message',ev=>{
      let d;try{d=JSON.parse(ev.data);}catch(e){return;}
      if(!d||typeof d.t!=='string')return;
      rec.last=Date.now();
      if(!accepted){
        if(d.t!=='hello')return;
        const pid=String(d.pid||'').slice(0,24);
        if(d.create){
          if(!eng.create(d.cfg)&&!eng.hasPid(pid)){sendRaw({t:'taken'});try{ws.close(1000,'taken');}catch(e){}return;}
        }else if(!eng.exists()){sendRaw({t:'none'});try{ws.close(1000,'none');}catch(e){}return;}
        eng.accept(conn);accepted=true;
      }
      if(d.t==='start'){
        const ns=this.env.NAMES;
        (ns?ns.get(ns.idFromName('global')).fetch('https://names/names').then(x=>x.json()):Promise.resolve(null))
          .catch(()=>null).then(j=>{
            const ok=eng.start(conn,j&&j.names,j&&j.uses,d.chars);
            const used=ok?eng.usedAi():[];
            if(ns&&used.length)ns.get(ns.idFromName('global')).fetch('https://names/names',{method:'POST',body:JSON.stringify({op:'use',names:used})}).catch(()=>{});   /* 記低今局用咗邊啲電腦名 */
          });
        return;
      }
      if(d.t==='cheat'){   /* 金手指:密碼經 Names DO 驗證(有次數限制),通過先睇到其他人手牌 */
        if(!accepted)return;
        if(!d.on){eng.setCheat(conn,false);sendRaw({t:'cheat',on:false});return;}
        const ns=this.env.NAMES;
        if(!ns){sendRaw({t:'cheat',on:false,err:'未啟用'});return;}
        ns.get(ns.idFromName('global')).fetch('https://names/names',{method:'POST',headers:{'CF-Connecting-IP':ip||''},body:JSON.stringify({op:'cheat',pw:String(d.pw||'').slice(0,40)})})
          .then(x=>x.json()).then(j=>{const ok=!!(j&&j.ok)&&eng.setCheat(conn,true);sendRaw({t:'cheat',on:ok,err:ok?'':((j&&j.err)||'失敗')});})
          .catch(()=>sendRaw({t:'cheat',on:false,err:'連唔到伺服器'}));
        return;
      }
      if(d.t==='delroom'){   /* 房主刪除房間 */
        if(accepted&&eng.isOwner(conn))this.destroy('delroom',ip);
        return;
      }
      if(d.t==='ping'||d.t==='pong'){return;}
      conn.emit('data',d);
    });
    const gone=()=>{this.socks.delete(ws);conn.remoteClose();};
    ws.addEventListener('close',gone);
    ws.addEventListener('error',gone);
  }
}
