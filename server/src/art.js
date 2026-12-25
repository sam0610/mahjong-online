/* 主題工具出圖(tools/theme.html):POST /art,multipart:pw、model(4b|9b)、prompt、width、height、seed、ref0、ref1
   密碼 = 開新局密碼 GAME_PW;每日點數由 Names(Durable Object)計,封頂 DAY_MAX,所以就算係付費計劃都唔會超出免費額 */
export const DAY_MAX=9900;   /* Workers AI 每日免費 10,000 neurons(UTC 0 點重設) */
const MODELS={'4b':{id:'@cf/black-forest-labs/flux-2-klein-4b',first:104.2,more:104.2,inp:21.48},'9b':{id:'@cf/black-forest-labs/flux-2-klein-9b',first:1363.64,more:181.82,inp:181.82}};
const REF_MP=.25;   /* 參考圖細過 512×512 */
export function artCost(model,w,h,refs){const m=MODELS[model],mp=w*h/1048576;return Math.ceil(m.first+Math.max(0,mp-1)*m.more+refs*REF_MP*m.inp);}
const J=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'content-type':'application/json'}});
export async function art(req,env){
  if(req.method!=='POST')return J({err:'POST only'},405);
  if(!env.AI)return J({err:'伺服器未開 Workers AI'},503);
  if(+(req.headers.get('content-length')||0)>3e6)return J({err:'參考圖太大'},413);
  let f;try{f=await req.formData();}catch(e){return J({err:'格式錯'},400);}
  const model=String(f.get('model')||'4b'),prompt=String(f.get('prompt')||'').trim().slice(0,3000),w=Math.round(+f.get('width')),h=Math.round(+f.get('height'));
  const names=env.NAMES.get(env.NAMES.idFromName('global')),ask=o=>names.fetch('https://names/art',{method:'POST',headers:{'CF-Connecting-IP':req.headers.get('CF-Connecting-IP')||''},body:JSON.stringify(o)});
  const pw=String(f.get('pw')||'').slice(0,80);
  if(f.get('check'))return ask({pw,cost:0});
  if(!Object.hasOwn(MODELS,model)||!prompt||!(w>=256&&w<=1920&&h>=256&&h<=1920&&w*h<=2e6))return J({err:'格式錯'},400);
  const refs=[f.get('ref0'),f.get('ref1')].filter(x=>x&&typeof x!=='string'&&x.size>0);
  if(refs.some(x=>x.size>1.4e6))return J({err:'參考圖太大'},413);
  const cost=artCost(model,w,h,refs.length),r=await ask({pw,cost});if(!r.ok)return r;
  const left=(await r.json()).left;
  try{
    const o=new FormData();o.append('prompt',prompt);o.append('width',String(w));o.append('height',String(h));o.append('seed',String(Math.floor(+f.get('seed'))||Math.floor(Math.random()*1e9)));
    refs.forEach((x,i)=>o.append('input_image_'+i,x,'ref'+i+'.png'));
    const enc=new Response(o),out=await env.AI.run(MODELS[model].id,{multipart:{body:enc.body,contentType:enc.headers.get('content-type')}});
    if(!out||!out.image)throw new Error('冇圖回傳');
    return J({image:out.image,left});
  }catch(e){
    const m=String(e&&e.message||e);await ask({pw,cost:-cost});   /* 出唔到圖就退返點數 */
    if(/neuron|allocation|4006/i.test(m))return J({err:'Cloudflare 今日免費額用完,香港時間朝早 8 點重設'},429);
    return J({err:'Cloudflare 出圖失敗:'+m.slice(0,160)},502);
  }
}
