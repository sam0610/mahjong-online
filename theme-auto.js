/* 自動拼接枱布:遊戲(index.html)同主題工具(tools/theme.html)共用,改呢度兩邊一齊變。
   ThmAuto.build(圖):認出底紋、裝飾、花邊,將裝飾分去四角 / 風圈;認唔到就回 null(用返成張拉闊)。
   ThmAuto.draw(canvas,build 結果,闊,高,dpr,[風圈中心x,y,闊]):按窗口重新拼,裝飾全部等比縮放。 */
(function(){
/* Gemini 有時會照抄版面範本嘅虛線框:搵出幼、長、直、兩邊都係枱布底色嘅橫/直線,用兩邊顏色補返。花邊入面嘅線兩邊唔係底色,唔會郁 */
function unline(im){
  const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement('canvas');c.width=W;c.height=H;c.naturalWidth=W;c.naturalHeight=H;
  const g=c.getContext('2d');g.drawImage(im,0,0);const I=g.getImageData(0,0,W,H),d=I.data,u=W/1600,D=Math.max(3,Math.round(4*u)),A=[[],[],[]];
  for(let y=H*.2|0;y<H*.8;y+=5)for(let x=W*.2|0;x<W*.8;x+=5)for(let k=0;k<3;k++)A[k].push(d[(y*W+x)*4+k]);
  const bg=A.map(a=>a.sort((p,q)=>p-q)[a.length>>1]),lu=i=>d[i]*.3+d[i+1]*.59+d[i+2]*.11,
    near=i=>{const a=d[i]-bg[0],b=d[i+1]-bg[1],e=d[i+2]-bg[2],l=(a+b+e)/3;return Math.hypot(a-l,b-l,e-l)*1.6+Math.abs(l)*.75<50};
  const scan=(hz,mn)=>{const L=hz?W:H,M=hz?H:W,at=(p,q)=>(hz?q*W+p:p*W+q)*4,out=[],gap=14*u,min=mn*u;
    for(let q=D;q<M-D;q++){let a=-1,z=0,n=0;const end=()=>{if(a>=0&&z-a>=min&&n>=(z-a)*.4)out.push([a,z,q]);a=-1;n=0};
      for(let p=0;p<L;p++){const o=at(p,q),v=lu(o),i=at(p,q-D),j=at(p,q+D),s=v-lu(i),t=v-lu(j);
        if(s*t>0&&Math.min(Math.abs(s),Math.abs(t))>16&&near(i)&&near(j)){if(a<0)a=p;z=p;n++}else if(a>=0&&p-z>gap)end()}end()}return out};
  let hs=scan(true,110),vs=scan(false,110);if(!hs.length&&!vs.length)return im;
  hs=scan(true,45);vs=scan(false,45);   /* 有長線先當係抄咗框,再搵埋短邊 */
  const S=new Uint8ClampedArray(d),e=D,fix=(hz,l)=>{const[a,z,q]=l;for(let p=Math.max(0,a-3);p<=Math.min((hz?W:H)-1,z+3);p++)for(let v=-2;v<=2;v++){const Q=q+v;if(Q<0||Q>=(hz?H:W))continue;const A=(hz?Math.max(0,q-e-1)*W+p:p*W+Math.max(0,q-e-1))*4,B=(hz?Math.min(H-1,q+e+1)*W+p:p*W+Math.min(W-1,q+e+1))*4,o=(hz?Q*W+p:p*W+Q)*4;if(!near(A)||!near(B))continue;const f=(v+e+1)/(2*e+2);for(let k=0;k<3;k++)S[o+k]=d[A+k]*(1-f)+d[B+k]*f}};
  hs.forEach(l=>fix(true,l));vs.forEach(l=>fix(false,l));
  // 圓角:橫線同直線嘅端點好近,就用四隻角嘅顏色補返嗰細格
  const R=34*u;for(const h of hs)for(const v of vs)for(const x of[h[0],h[1]])for(const y of[v[0],v[1]]){if(Math.abs(x-v[2])>R||Math.abs(y-h[2])>R)continue;
    const x0=Math.max(0,Math.min(x,v[2])-4),x1=Math.min(W-1,Math.max(x,v[2])+4),y0=Math.max(0,Math.min(y,h[2])-4),y1=Math.min(H-1,Math.max(y,h[2])+4),q=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]].map(p=>(p[1]*W+p[0])*4),ok=q.filter(near);if(!ok.length)continue;const qq=q.map(i=>near(i)?i:ok[0]);
    for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const fx=(X-x0)/(x1-x0||1),fy=(Y-y0)/(y1-y0||1),o=(Y*W+X)*4;for(let k=0;k<3;k++)S[o+k]=(d[qq[0]+k]*(1-fx)+d[qq[1]+k]*fx)*(1-fy)+(d[qq[2]+k]*(1-fx)+d[qq[3]+k]*fx)*fy}}
  I.data.set(S);g.putImageData(I,0,0);c.lines=hs.map(l=>[l[0],l[2],l[1],l[2]]).concat(vs.map(l=>[l[2],l[0],l[2],l[1]]));return c;
}
function autoAnalyse(im){
  const W=im.naturalWidth,H=im.naturalHeight,k=400/W,w=400,h=Math.round(H*k);
  const cv=(a,b)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c};
  const s=cv(w,h),g=s.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);const d=g.getImageData(0,0,w,h).data,N=w*h;
  // 底色 = 中央環形區域嘅中位數
  const A=[[],[],[]];for(let y=h*.2|0;y<h*.8;y++)for(let x=w*.2|0;x<w*.8;x++)for(let c=0;c<3;c++)A[c].push(d[(y*w+x)*4+c]);
  const med=a=>a.sort((p,q)=>p-q)[a.length>>1],bg=A.map(med);
  let low=null;const dist=i=>{const B=low?[low[i*3],low[i*3+1],low[i*3+2]]:bg,r=d[i*4]-B[0],G=d[i*4+1]-B[1],b=d[i*4+2]-B[2],l=(r+G+b)/3;return Math.hypot(r-l,G-l,b-l)*1.6+Math.abs(l)*.75};
  const sm=[];for(let y=h*.2|0;y<h*.8;y+=2)for(let x=w*.2|0;x<w*.8;x+=2)sm.push(dist(y*w+x));sm.sort((a,b)=>a-b);
  const T=Math.max(34,Math.min(60,sm[sm.length*.8|0]*1.8));
  let m=new Uint8Array(N);for(let i=0;i<N;i++)m[i]=dist(i)>T?1:0;
  const dil=(m,r)=>{const o=new Uint8Array(N);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!m[y*w+x])continue;for(let v=Math.max(0,y-r);v<=Math.min(h-1,y+r);v++)for(let u=Math.max(0,x-r);u<=Math.min(w-1,x+r);u++)o[v*w+u]=1}return o};
  const inv=m=>m.map(v=>1-v);
  const blur=(a,r)=>{const t=new Float32Array(N),o=new Float32Array(N);for(let y=0;y<h;y++){let q=0;for(let x=-r;x<w;x++){if(x+r<w)q+=a[y*w+x+r];if(x-r-1>=0)q-=a[y*w+x-r-1];if(x>=0)t[y*w+x]=q}}for(let x=0;x<w;x++){let q=0;for(let y=-r;y<h;y++){if(y+r<h)q+=t[(y+r)*w+x];if(y-r-1>=0)q-=t[(y-r-1)*w+x];if(y>=0)o[y*w+x]=q}}return o};
  const lowOf=m=>{const M=dil(m,2),W0=Float32Array.from(M,v=>v?1e-5:1),f=a=>{for(let i=0;i<3;i++)a=blur(a,18);return a},ww=f(W0),o=new Float32Array(N*3);for(let c=0;c<3;c++){const v=f(Float32Array.from(W0,(q,i)=>q*(M[i]?bg[c]:d[i*4+c])));for(let i=0;i<N;i++)o[i*3+c]=v[i]/ww[i]}return o};
  for(let it=0;it<4;it++){low=lowOf(m);for(let i=0;i<N;i++)m[i]=dist(i)>T?1:0}
  m=inv(dil(inv(dil(m,3)),3));
  // 連通件
  const lab=new Int32Array(N),comps=[];for(let i=0;i<N;i++)if(m[i]&&!lab[i]){const id=comps.length+1,q=[i];lab[i]=id;let x0=w,y0=h,x1=0,y1=0,sx=0,sy=0;for(let p=0;p<q.length;p++){const j=q[p],x=j%w,y=j/w|0;sx+=x;sy+=y;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);for(const n of[x?j-1:-1,x<w-1?j+1:-1,y?j-w:-1,y<h-1?j+w:-1])if(n>=0&&m[n]&&!lab[n]){lab[n]=id;q.push(n)}}
    comps.push({id,n:q.length,x0,y0,x1,y1,cx:sx/q.length,cy:sy/q.length})}
  comps.forEach(c=>{c.a=c.n<40?'x':(c.x1-c.x0>w*.55||c.y1-c.y0>h*.6)?'frame':(Math.abs(c.cx-w/2)<w*.2&&Math.abs(c.cy-h/2)<h*.27&&c.y0>h*.1&&c.y1<h*.9)?'mid':(c.cy<h/2?'t':'b')+(c.cx<w/2?'l':'r')});
  // 切割線:上/下半部揀裝飾最少嘅直行;左/右半部揀最少嘅橫行
  const cost=(along,half)=>{const L=along==='x'?w:h,r=new Float32Array(L);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!m[y*w+x])continue;if(along==='x'){if((y<h/2)===(half===0)&&(y<h*.3||y>h*.7))r[x]++}else if((x<w/2)===(half===0)&&(x<w*.3||x>w*.7))r[y]++}return r};
  const cut=(r)=>{const L=r.length;let best=1e9,b=L/2;for(let i=L*.36|0;i<L*.64;i++){let s=0;for(let j=-6;j<=6;j++)s+=r[i+j];s+=Math.abs(i-L/2)*.15;if(s<best){best=s;b=i}}return b/L};
  const cuts={t:cut(cost('x',0)),b:cut(cost('x',1)),l:cut(cost('y',0)),r:cut(cost('y',1))};
  // 最大乾淨長方形做底紋
  const m0=m.slice();(im.lines||[]).forEach(l=>{for(let y=l[1]*k|0;y<=l[3]*k&&y<h;y++)for(let x=l[0]*k|0;x<=l[2]*k&&x<w;x++)m0[y*w+x]=1});   /* 框內外底紋可以唔同,唔好跨過條線取樣 */
  const md=dil(m0,4),hh=new Int32Array(w);let R=[0,0,0,0],bestA=0;for(let y=0;y<h;y++){for(let x=0;x<w;x++)hh[x]=md[y*w+x]?0:hh[x]+1;for(let x=0;x<w;x++){let mn=1e9;for(let u=x;u<w&&hh[u];u++){mn=Math.min(mn,hh[u]);const a=Math.min(mn,(u-x+1))*(u-x+1)*mn;const ar=mn*(u-x+1)*Math.min(1,mn/30);if(ar>bestA){bestA=ar;R=[x,y-mn+1,u-x+1,mn]}}}}
  const depth=(side)=>{const v=[];const hor=side==='t'||side==='b',L=hor?w:h,D=hor?h:w;for(let p=L*.36|0;p<L*.64;p++){let q=0;while(q<D*.2&&m[hor?((side==='t'?q:h-1-q)*w+p):(p*w+(side==='l'?q:w-1-q))])q++;v.push(q)}v.sort((a,b)=>a-b);return (v[0]+1)/k};
  return{dep:{t:depth('t'),b:depth('b'),l:depth('l'),r:depth('r')},low,W,H,w,h,k,m,lab,comps,cuts,R,bg,T,cv,blur,cover:m.reduce((a,v)=>a+v,0)/N}
}
function autoBuild(im,A){
  const{W,H,w,h,k,lab,comps,cuts,R,cv}=A,kind={};comps.forEach(c=>kind[c.id]=c.a);
  // 底紋 tile:揀接口最夾嘅闊高,再做交叉淡入
  const X=Math.ceil(R[0]/k),Y=Math.ceil(R[1]/k),RW=Math.floor(R[2]/k),RH=Math.floor(R[3]/k),t=cv(RW,RH),tg=t.getContext('2d');tg.drawImage(im,-X,-Y);
  const low=A.low,mx=[0,1,2].map(c=>{let q=1;for(let i=c;i<low.length;i+=3)q=Math.max(q,low[i]);return q}),sh=cv(w,h),sg=sh.getContext('2d'),SI=sg.createImageData(w,h);for(let i=0;i<w*h;i++){for(let c=0;c<3;c++)SI.data[i*4+c]=255*low[i*3+c]/mx[c];SI.data[i*4+3]=255}sg.putImageData(SI,0,0);
  const TI=tg.getImageData(0,0,RW,RH),td=TI.data;for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const j=(Math.min(h-1,(y+Y)*k|0)*w+Math.min(w-1,(x+X)*k|0))*3,i=(y*RW+x)*4;for(let c=0;c<3;c++)td[i+c]=td[i+c]*mx[c]/low[j+c]}tg.putImageData(TI,0,0);
  const F=24,per=(L,M,at)=>{let b=1e18,bl=L-F;for(let p=Math.max(60,L*.45|0);p<=L-F;p++){let s=0,n=0;for(let f=0;f<F;f+=4)for(let q=0;q<M;q+=3){const i=at(f,q),j=at(p+f,q);s+=Math.abs(td[i]-td[j])+Math.abs(td[i+1]-td[j+1])+Math.abs(td[i+2]-td[j+2]);n++}s/=n;s*=1-.12*p/L;if(s<b){b=s;bl=p}}return bl};
  const pw=per(RW,RH,(f,q)=>(q*RW+f)*4),ph=per(RH,RW,(f,q)=>(f*RW+q)*4);
  const step=(src,p,sz,hor)=>{const o=hor?cv(p,src.height):cv(src.width,p),g=o.getContext('2d');g.drawImage(src,0,0);const e=hor?cv(F,src.height):cv(src.width,F),q=e.getContext('2d');q.drawImage(src,hor?-p:0,hor?0:-p);q.globalCompositeOperation='destination-in';const G=q.createLinearGradient(0,0,hor?F:0,hor?0:F);G.addColorStop(0,'#000');G.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=G;q.fillRect(0,0,e.width,e.height);g.drawImage(e,0,0);return o};
  const tile=step(step(t,pw,RW,true),ph,RH,false);
  // 每個錨點一張帶透明嘅圖
  const layer=f=>{const M=new Float32Array(w*h);let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,K=lab[i]&&kind[lab[i]];if(K&&K!=='x'&&f(K,x,y)){M[i]=1;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}if(x1<0)return null;
    const B=A.blur(A.blur(M,1),1),a=cv(w,h),g=a.getContext('2d'),I=g.createImageData(w,h);for(let i=0;i<w*h;i++)I.data[i*4+3]=Math.min(255,B[i]/81*2.2*255);g.putImageData(I,0,0);   /* 柔邊,唔用 ctx.filter(iPad Safari 冇) */
    const pd=4,ox=Math.max(0,Math.floor((x0-pd)/k)),oy=Math.max(0,Math.floor((y0-pd)/k)),ex=Math.min(W,Math.ceil((x1+1+pd)/k)),ey=Math.min(H,Math.ceil((y1+1+pd)/k)),o=cv(ex-ox,ey-oy),q=o.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(a,-ox,-oy,W,H);q.globalCompositeOperation='source-in';q.drawImage(im,-ox,-oy,W,H);return{c:o,ox,oy,b:[x0/k,y0/k,(x1+1)/k,(y1+1)/k]}};
  const side=(x,y)=>{const yc=(x<w/2?cuts.l:cuts.r)*h,v=y<yc?'t':'b';return v+(x<cuts[v]*w?'l':'r')};
  const P={};['tl','tr','bl','br'].forEach(q=>P[q]=layer((K,x,y)=>K===q||K==='frame'&&side(x,y)===q));P.mid=layer(K=>K==='mid');
  return{sh,dep:A.dep,tile,P,cv,frame:comps.some(c=>c.a==='frame'),W,H,cuts}
}
function autoDraw(cvs,B,Wd,Hd,dp,plate){
  const{tile,P,W,H}=B;cvs.width=Wd*dp;cvs.height=Hd*dp;const c=cvs.getContext('2d');c.scale(dp,dp);c.imageSmoothingQuality='high';
  // 上下件唔好撞:每邊 上件高+下件高 ≤ 枱高*1.04
  const bh=p=>p?p.b[3]-p.b[1]:0,top=p=>p?p.b[3]:0,bot=p=>p?H-p.b[1]:0,lf=p=>p?p.b[2]:0,rt=p=>p?W-p.b[0]:0;
  let s=Math.min(Math.max(Wd/W,Hd/H),Wd/W*(B.frame?1.3:1.08));
  if(!B.frame)s=Math.min(s,Hd*1.02/Math.max(top(P.tl)+bot(P.bl),top(P.tr)+bot(P.br),1),Wd/Math.max(lf(P.tl)+rt(P.tr),lf(P.bl)+rt(P.br),1));
  else s=Math.min(s,Hd/H*1.45);
  c.save();c.scale(s,s);c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,0,Wd/s+1,Hd/s+1);c.restore();c.globalCompositeOperation='multiply';c.drawImage(B.sh,0,0,Wd,Hd);c.globalCompositeOperation='source-over';
  const vx=Wd/s,vy=Hd/s,gx=vx-W,gy=vy-H;c.save();c.scale(s,s);
  const put=(p,dx,dy,clip)=>{if(!p)return;c.save();if(clip){c.beginPath();c.rect(...clip);c.clip()}c.drawImage(p.c,dx+p.ox,dy+p.oy);c.restore()};
  if(B.frame){
    // 有邊框:中間多出嚟嘅位用切割線附近一條鏡像補
    const bw=24,strip=(p,hz,z,at,dep)=>{const t=hz?B.cv(bw,Math.ceil(dep)):B.cv(Math.ceil(dep),bw);t.getContext('2d').drawImage(p.c,hz?p.ox-(z-bw):p.ox-at,hz?p.oy-at:p.oy-(z-bw));return t};
    /* hz:沿橫向補;z 切割線;at/dep 邊框喺原圖嘅位置同厚度;to 畫去邊;一正一反鏡像接駁 */
    const band=(q,hz,z,gap,at,dep,to)=>{const p=P[q];if(!p||gap<=0)return;const t=strip(p,hz,z,at,dep);c.save();c.beginPath();hz?c.rect(z-1,to,gap+2,dep):c.rect(to,z-1,dep,gap+2);c.clip();for(let x=0,i=0;x<gap;x+=bw,i++){c.save();hz?c.translate(z+x,to):c.translate(to,z+x);if(i%2===0){if(hz){c.translate(bw,0);c.scale(-1,1)}else{c.translate(0,bw);c.scale(1,-1)}}c.drawImage(t,0,0);c.restore()}c.restore()};
    const T=B.cuts,E=B.dep;
    band('tl',true,T.t*W,gx,0,E.t,0);band('bl',true,T.b*W,gx,H-E.b,E.b,vy-E.b);band('tl',false,T.l*H,gy,0,E.l,0);band('tr',false,T.r*H,gy,W-E.r,E.r,vx-E.r);
    const X=v=>gx<0?B.cuts[v]*vx:null,Yc=e=>gy<0?B.cuts[e]*vy:null;
    [['tl',0,0,'t','l'],['tr',gx,0,'t','r'],['bl',0,gy,'b','l'],['br',gx,gy,'b','r']].forEach(([q,dx,dy,v,e])=>{let x0=-9,y0=-9,x1=vx+9,y1=vy+9;if(gx<0){if(e==='l')x1=X(v);else x0=X(v)}if(gy<0){if(v==='t')y1=Yc(e);else y0=Yc(e)}put(P[q],dx,dy,[x0,y0,x1-x0,y1-y0])});
  }else{put(P.tl,0,0);put(P.tr,gx,0);put(P.bl,0,gy);put(P.br,gx,gy)}
  c.restore();
  if(P.mid){const b=P.mid.b,ms=Math.max(Math.min(Wd/W,Hd*.62/(b[3]-b[1])),plate[2]*1.3/(b[2]-b[0])*0.75);c.save();c.translate(plate[0],plate[1]);c.scale(ms,ms);c.drawImage(P.mid.c,P.mid.ox-(b[0]+b[2])/2,P.mid.oy-(b[1]+b[3])/2);c.restore()}
}
window.ThmAuto={
  build:function(im){try{im=unline(im);const A=autoAnalyse(im);if(A.cover>.62||A.R[2]<40||A.R[3]<30)return null;   /* 認唔到乾淨底紋 */
    const B=autoBuild(im,A);B.n=A.comps.filter(c=>c.a!=='x').length;return B;}catch(e){return null;}},
  draw:autoDraw,unline:unline
};
})();
