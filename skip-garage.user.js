// ==UserScript==
// @name         B站坦克世界 · 跳过车库
// @namespace    zack.wot.bilibili
// @version      0.1.4
// @description  本地识别录播中的车库、匹配等待和开局 HUD；悬浮球控制跳转与设置。
// @match        https://www.bilibili.com/video/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// @updateURL   https://raw.githubusercontent.com/zihan1997/bilibili-wot-skip-garage/main/skip-garage.user.js
// @downloadURL https://raw.githubusercontent.com/zihan1997/bilibili-wot-skip-garage/main/skip-garage.user.js
// ==/UserScript==

(() => {
  'use strict';

  const W = 640, H = 360;
  const GARAGE = {x: 299, y: 4, w: 43, h: 15};
  const COUNTDOWN = {x: 305, y: 35, w: 31, h: 12};
  const WAIT_BADGE={x:308,y:117,w:25,h:23}, WAIT_TYPES={x:276,y:169,w:9,h:58};
  const DEFAULT_COUNTDOWN = [107,107,107,108,107,106,106,107,118,107,108,107,107,104,144,129,129,135,132,102,107,107,107,107,109,109,107,109,109,108,108,107,108,94,90,97,99,111,106,65,115,106,101,127,79,111,105,115,107,127,104,108,80,84,106,111,75,99,111,107,107,108,106,106,255,255,255,254,106,141,255,160,78,116,178,111,108,255,255,255,109,106,108,219,99,107,92,255,255,135,105,106,107,105,104,255,21,254,210,90,241,91,84,74,255,255,254,255,255,95,255,100,102,102,214,252,255,58,255,41,127,99,106,106,103,102,255,162,80,36,64,255,255,255,51,86,231,127,63,255,93,255,98,101,105,214,83,69,255,255,255,235,94,105,104,100,100,255,80,217,255,90,255,255,255,35,55,255,255,95,255,88,255,87,104,67,205,64,43,94,254,55,208,97,103,102,99,99,255,34,255,224,78,255,113,255,35,255,142,82,252,255,87,255,84,48,252,175,190,255,101,174,68,255,103,97,99,98,98,255,178,255,214,74,255,39,251,38,255,163,99,68,255,88,255,66,197,255,30,93,255,82,57,255,39,88,98,98,98,96,255,26,54,255,175,255,238,255,59,89,172,94,145,170,91,255,34,154,255,2,30,255,69,255,255,17,136,100,98,96,94,255,21,165,255,255,255,255,255,89,93,168,93,255,22,88,255,255,79,255,176,192,255,201,66,101,255,77,97,95,94,93,73,62,76,78,85,67,46,46,72,89,62,56,75,88,92,91,90,91,82,89,90,86,89,95,93,77,85,91,92,94,96,88,95,85,89,90,87,88,85,83,84,94,86,86,82,85,85,85,86,90,90,89,88,88,90,90,87,92,92,90];
  const defaults = {auto: false, skipCountdown: true, step: 8, maxMinutes: 8,
    garageTemplate: null, countdownTemplate: DEFAULT_COUNTDOWN};
  let cfg = {...defaults};
  try { cfg = {...cfg, ...GM_getValue('settings', {})}; } catch {}
  const save = () => { try { GM_setValue('settings', cfg); } catch {} };

  const gray = (d, i) => Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);
  function crop(d, r, dx=0, dy=0) {
    const out=[];
    for(let y=r.y+dy;y<r.y+dy+r.h;y++)
      for(let x=r.x+dx;x<r.x+dx+r.w;x++)
        out.push(gray(d,(y*W+x)*4));
    return out;
  }
  function corr(a,b) {
    if(!Array.isArray(b)||a.length!==b.length) return -1;
    let s=0,t=0,ss=0,tt=0,st=0;
    for(let i=0;i<a.length;i++){s+=a[i];t+=b[i];ss+=a[i]**2;tt+=b[i]**2;st+=a[i]*b[i];}
    const n=a.length, den=Math.sqrt(Math.max(0,ss-s*s/n)*Math.max(0,tt-t*t/n));
    return den>0?(st-s*t/n)/den:-1;
  }
  function match(d,r,t) {
    if(!t) return -1;
    let best=-1;
    for(let dy=-1;dy<=1;dy++) for(let dx=-2;dx<=2;dx++)
      best=Math.max(best,corr(crop(d,r,dx,dy),t));
    return best;
  }
  function bar(d,x1,x2,green) {
    let max=0;
    for(let y=1;y<=5;y++){
      let count=0;
      for(let x=x1;x<=x2;x++){
        const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2];
        if(green?(g>75&&g>r+18&&g>b+25):(r>80&&r>g+25&&r>b+22))count++;
      }
      max=Math.max(max,count);
    }
    return max;
  }
  function classify(d, settings=defaults) {
    let redPixels=0,whitePixels=0;
    for(let y=GARAGE.y;y<GARAGE.y+GARAGE.h;y++){
      for(let x=GARAGE.x;x<GARAGE.x+GARAGE.w;x++){
        const i=(y*W+x)*4,r=d[i],g=d[i+1],b=d[i+2];
        if(r>115&&r>g+35&&r>b+45)redPixels++;
        if(Math.min(r,g,b)>165&&Math.max(r,g,b)-Math.min(r,g,b)<65)whitePixels++;
      }
    }
    const area=GARAGE.w*GARAGE.h, redRatio=redPixels/area, whiteRatio=whitePixels/area;
    const green=bar(d,230,300,true),red=bar(d,340,410,false);
    const hud=green>=40&&red>=40;
    const garageScore=match(d,GARAGE,settings.garageTemplate);
    const garage=!hud&&(settings.garageTemplate
      ? garageScore>=.70&&redRatio>=.23
      : redRatio>=.38&&whiteRatio>=.025);
    const countdownScore=hud?match(d,COUNTDOWN,settings.countdownTemplate):-1;
    const countdown=hud&&countdownScore>=.58;
      const badgeScore=match(d,WAIT_BADGE,settings.waitTemplates?.[0]), typeScore=match(d,WAIT_TYPES,settings.waitTemplates?.[1]), waiting=!hud&&badgeScore>=.82&&typeScore>=.82;
    return {garage,hud,countdown,waiting,green,red,redRatio,whiteRatio,garageScore,countdownScore,badgeScore,typeScore,
      state:waiting?'匹配等待':garage?'车库':countdown?'倒计时':hud?'开局 HUD':'未知 / 战斗后期'};
  }
  // Locate a countdown boundary without OCR or one-second linear scanning.
  // All intermediate probes are temporary; only a confirmed boundary is used.
  async function locateCountdown(probe,opening,end){
    const fallback={target:opening,confirmed:false};
    const absent=f=>f.hud&&!f.countdown&&f.countdownScore<.35;
    let lo=null;
    let f=await probe(opening);
    if(f.countdown)lo=opening;
    else if(f.hud){
      // Some matches show "waiting for players" before the countdown.
      const waitEnd=Math.min(end,opening+60);
      for(let t=opening+5;t<=waitEnd;t+=5){
        f=await probe(t);
        if(f.countdown){lo=t;break;}
        if(!f.hud)break;
      }
    }
    if(lo===null)return fallback;
    // 30 s is a search stride, not an assumed countdown duration.
    const searchEnd=Math.min(end,lo+55);
    let hi=null,t=Math.min(searchEnd,lo+30);
    if(t<=lo)return fallback;
    while(t<=searchEnd){
      f=await probe(t);
      if(absent(f)){hi=t;break;}
      if(f.countdown)lo=t;
      if(t>=searchEnd)break;
      t=Math.min(searchEnd,t+8);
    }
    if(hi===null)return fallback;
    while(hi-lo>1){
      const mid=(lo+hi)/2;
      f=await probe(mid);
      if(f.countdown){lo=mid;continue;}
      if(absent(f)){hi=mid;continue;}
      // Ambiguous title match: probe neighboring points, never guess.
      let changed=false;
      for(const q of [mid-.5,mid+.5]){
        if(q<=lo||q>=hi)continue;
        const z=await probe(q);
        if(z.countdown){lo=q;changed=true;}
        else if(absent(z)){hi=q;changed=true;}
      }
      if(!changed)break;
    }
    if(hi-lo>1.5||hi+1>end)return fallback;
    if(!absent(await probe(hi+1)))return fallback;
    return {target:hi,confirmed:true};
  }
  const autoEligible=(f,settings)=>f.garage||f.waiting||(settings.skipCountdown&&f.countdown);
  // Pure functions are also accessible to a local Node smoke test.
  if(typeof document==='undefined'){if(typeof module!=='undefined')module.exports={classify,defaults,autoEligible,locateCountdown};return;}

  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const player=()=>[...document.querySelectorAll('video')].filter(v=>v.videoWidth&&v.videoHeight)
    .sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
  function frame(v) {
    if(!v||v.readyState<2||v.seeking)throw Error('视频帧暂不可用');
    ctx.drawImage(v,0,0,W,H);
    return ctx.getImageData(0,0,W,H).data;
  }
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const format=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(x=>String(x).padStart(2,'0')).join(':');
  let scan=null, stable=0, armed=true, lastError='', observedVideo=null;
  let manualCheckAt=0, manualUntil=0;
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  host.style.cssText='position:fixed;right:24px;bottom:100px;z-index:2147483647;';
  shadow.innerHTML=`
  <style>
  :host{font:14px system-ui,sans-serif;color:#f3f4f6}
  button,select,input{font:inherit}button{cursor:pointer}
  #ball{width:48px;height:48px;border:1px solid #b9d7ad;border-radius:50%;background:#203f2c;color:#fff;box-shadow:0 4px 20px #0005;font-weight:700;font-size:17px;touch-action:none}
  #ball[data-active="yes"]{background:#476d35}
  #panel{position:absolute;right:0;bottom:58px;width:286px;box-sizing:border-box;background:#17211f;color:#edf2ef;border:1px solid #3d5349;border-radius:13px;padding:15px;box-shadow:0 6px 28px #0007}
  #panel[hidden]{display:none}h3{margin:0 0 12px;font-size:15px}
  label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:12px 0}
  input[type=checkbox]{accent-color:#97c56d;width:17px;height:17px}
  select{background:#273b32;border:1px solid #476055;color:#fff;border-radius:6px;padding:4px}
  .actions{display:flex;gap:6px;margin:12px 0}.actions button,.secondary{border:1px solid #526b5e;border-radius:7px;background:#293e34;color:white;padding:8px;flex:1}
  #go{background:#84b55d;color:#101b0e;font-weight:650}button:disabled{opacity:.45;cursor:default}
  #status{background:#23312c;border-radius:7px;padding:9px;line-height:1.5;white-space:pre-line;font-size:12px;overflow-wrap:anywhere}
  details{font-size:12px;color:#c3d5ca;margin-top:10px}summary{cursor:pointer}details button{width:100%;margin-top:7px}
  #debug{margin-top:8px;white-space:pre-wrap;font:11px ui-monospace,monospace;color:#b3c9bc}
  </style>
  <section id="panel" hidden>
    <h3>坦克世界 · 录播跳转</h3>
    <label>自动跳过车库和匹配等待<input id="auto" type="checkbox"></label>
    <label>尝试跳过战斗倒计时<input id="countdown" type="checkbox"></label>
    <label>扫描步长<select id="step"><option>5</option><option>8</option><option>10</option><option>15</option></select></label>
    <label>搜索上限（分钟）<select id="limit"><option>3</option><option>5</option><option>8</option><option>15</option></select></label>
    <div class="actions"><button id="go">跳过等待</button><button id="stop" disabled>停止并返回</button></div>
    <div id="status" aria-live="polite">就绪 · 默认手动模式</div>
    <details><summary>识别调试与校准</summary>
      <button class="secondary" id="test">检测当前帧</button>
      <button class="secondary" id="calGarage">标记当前帧为车库</button>
      <button class="secondary" id="calWait">标记当前帧为匹配等待</button>
      <button class="secondary" id="calCount">标记当前帧为倒计时</button>
      <button class="secondary" id="reset">重置识别模板</button>
      <div id="debug"></div>
    </details>
  </section>
  <button id="ball" title="点击展开设置，拖动可移动" aria-label="坦克世界跳转设置" aria-expanded="false">跳</button>`;

  const $=id=>shadow.getElementById(id);
    if(Number.isFinite(cfg.ballRight)&&Number.isFinite(cfg.ballBottom)){const r=Math.max(6,Math.min(innerWidth-54,cfg.ballRight)),b=Math.max(6,Math.min(innerHeight-54,cfg.ballBottom)),p=$('panel').style;host.style.right=r+'px';host.style.bottom=b+'px';p.right=r>innerWidth/2?'auto':'0';p.left=r>innerWidth/2?'0':'auto';p.bottom=b>innerHeight/2?'auto':'58px';p.top=b>innerHeight/2?'58px':'auto';}
  function status(s){$('status').textContent=s;}
  function report(v,f){
    $('debug').textContent=JSON.stringify({time:+v.currentTime.toFixed(2),...f},(_,x)=>typeof x==='number'?+x.toFixed(3):x,2);
  }
  function sync(){
    $('auto').checked=!!cfg.auto;$('countdown').checked=!!cfg.skipCountdown;
    $('step').value=String(cfg.step);$('limit').value=String(cfg.maxMinutes);
    $('ball').dataset.active=cfg.auto?'yes':'no';
    $('go').disabled=!!scan;$('stop').disabled=!scan;
  }
  function mount(){
    const target=document.fullscreenElement;host.style.display=target?'none':'';
    const parent=target&&target.tagName!=='VIDEO'?target:document.body;
    if(parent&&host.parentNode!==parent)parent.append(host);
  }
  mount();document.addEventListener('fullscreenchange',mount);
  // Click to open; drag vertically/horizontally to reposition.
  let drag=null,suppressClick=false;
  $('ball').addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,right:parseFloat(host.style.right)||0,bottom:parseFloat(host.style.bottom)||0,moved:false};
    $('ball').setPointerCapture(e.pointerId);
  });
  $('ball').addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(drag.moved){
      host.style.right=Math.max(6,Math.min(innerWidth-54,drag.right-dx))+'px';
      host.style.bottom=Math.max(6,Math.min(innerHeight-54,drag.bottom-dy))+'px';
      $('panel').style.right=parseFloat(host.style.right)>innerWidth/2?'auto':'0';
      $('panel').style.left=parseFloat(host.style.right)>innerWidth/2?'0':'auto';
      $('panel').style.bottom=parseFloat(host.style.bottom)>innerHeight/2?'auto':'58px';
      $('panel').style.top=parseFloat(host.style.bottom)>innerHeight/2?'58px':'auto';
    }
  });
  $('ball').addEventListener('pointerup',()=>{suppressClick=!!drag?.moved;if(drag?.moved){cfg.ballRight=parseFloat(host.style.right);cfg.ballBottom=parseFloat(host.style.bottom);save();}drag=null;});
  $('ball').addEventListener('pointercancel',()=>{drag=null;});
  $('ball').addEventListener('click',()=>{
    if(suppressClick){suppressClick=false;return;}
    $('panel').hidden=!$('panel').hidden;$('ball').setAttribute('aria-expanded',String(!$('panel').hidden));
  });
  $('auto').onchange=()=>{cfg.auto=$('auto').checked;armed=true;stable=0;save();sync();
    if(cfg.auto)scheduleManualCheck();else manualUntil=0;
    status(cfg.auto?'自动模式：检测车库及已确认的倒计时':'手动模式');};
  $('countdown').onchange=()=>{cfg.skipCountdown=$('countdown').checked;save();};
  $('step').onchange=()=>{cfg.step=+$('step').value;save();};
  $('limit').onchange=()=>{cfg.maxMinutes=+$('limit').value;save();};
  $('test').onclick=()=>{try{const v=player(),d=frame(v),f=classify(d,cfg);report(v,f);status(f.state);}catch(e){status(e.message);}}; $('calWait').onclick=()=>{try{const v=player();if(!v.paused)throw Error('请先暂停在匹配等待画面');const d=frame(v),f=classify(d,cfg);if(f.hud||f.garage)throw Error('请暂停在匹配等待画面');cfg.waitTemplates=[crop(d,WAIT_BADGE),crop(d,WAIT_TYPES)];save();report(v,classify(d,cfg));status('匹配等待模板已保存');}catch(e){status(e.message);}};
  function calibrate(type){
    try{const v=player(),d=frame(v),f=classify(d,cfg);
      if(type==='garage'){
        if(f.redRatio<.20||f.hud)throw Error('请先暂停在明确显示“加入战斗”按钮的车库画面');
        cfg.garageTemplate=crop(d,GARAGE);
      } else {
        if(!f.hud)throw Error('请暂停在开局倒计时（随机战字样可见）画面');
        cfg.countdownTemplate=crop(d,COUNTDOWN);
      }
      save();report(v,classify(d,cfg));status('模板已保存：'+(type==='garage'?'车库':'倒计时'));
    }catch(e){status(e.message);}
  }
  $('calGarage').onclick=()=>calibrate('garage');
  $('calCount').onclick=()=>calibrate('countdown');
  $('reset').onclick=()=>{cfg.garageTemplate=null;cfg.countdownTemplate=DEFAULT_COUNTDOWN;cfg.waitTemplates=null;save();status('已重置识别模板');};

  const videoKey=()=>location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1');
  function assertScan(s){
    if(s.cancel||player()!==s.v||videoKey()!==s.url||s.v.currentSrc!==s.src)
      throw Error('搜索已取消或视频已切换');
  }
  async function seek(v,t,s=null){
    if(s)assertScan(s);
    t=Math.max(0,Math.min(t,v.duration-.1));
    v.currentTime=t;
    const expiry=Date.now()+12000;
    while(v.seeking||v.readyState<2||Math.abs(v.currentTime-t)>.65){
      if(s)assertScan(s);
      if(Date.now()>expiry)throw Error('视频加载超时');
      await sleep(65);
    }
    await sleep(120);
    if(s)assertScan(s);
    return v.currentTime;
  }
  async function probe(s,t){
    await seek(s.v,t,s);
    const f=classify(frame(s.v),s.settings);
    if(!$('panel').hidden)report(s.v,f);
    status('搜索中 · '+format(s.v.currentTime)+'\n'+f.state);
    return f;
  }
  async function findOpening(s) {
    const end=Math.min(s.v.duration-.3,s.origin+s.settings.maxMinutes*60);
    let prev=s.origin;
    for(let t=Math.min(end,s.origin+s.settings.step);t<=end+.001;){
      const f=await probe(s,t);
      if(f.hud){
        // Verify there is a nearby second sample with the opening HUD.
        const next=Math.min(end,t+1);
        if(next>t&&!(await probe(s,next)).hud){prev=t;}
        else {
          for(let q=prev;q<t;q+=1){
            if((await probe(s,q)).hud)return q;
          }
          return t;
        }
      } else prev=t;
      if(t>=end)break;t=Math.min(end,t+s.settings.step);
    }
    throw Error('搜索范围内没有识别到开局 HUD');
  }
  async function findCountdownEnd(s,opening){
    return locateCountdown(t=>probe(s,t),opening,s.v.duration-.3);
  }
  function coverScan(v){try{const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);const cover=document.createElement('div');cover.style.cssText='position:fixed;z-index:2147483645;pointer-events:none;background:#000;overflow:hidden';c.style.cssText='width:100%;height:100%;object-fit:contain';cover.appendChild(c);const label=document.createElement('div');label.textContent='正在定位战斗开始…';label.style.cssText='position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:6px 12px;color:white;background:rgba(0,0,0,.75);border-radius:6px;font:14px sans-serif';cover.appendChild(label);let raf;const update=()=>{const root=document.fullscreenElement||document.body;if(cover.parentNode!==root)root.appendChild(cover);const r=v.getBoundingClientRect();Object.assign(cover.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});raf=requestAnimationFrame(update)};update();return ()=>{cancelAnimationFrame(raf);cover.remove()}}catch(e){return ()=>{}}}
    async function start(auto=false){
    if(scan)return;
    const v=player();
    if(!v||!Number.isFinite(v.duration)){status('请先打开录播并等待播放器加载');return;}
    let first;
    try{first=classify(frame(v),cfg);}catch(e){status(e.message);return;}
    if(auto&&!autoEligible(first,cfg))return;
    // Manual mode also stays conservative: previous/late battle frames are ambiguous.
    if(!first.garage&&!first.waiting&&!first.countdown){
      status('请在车库或倒计时画面使用，避免误跳正在进行的战斗。');return;
    }
    const s={v,url:videoKey(),src:v.currentSrc,origin:v.currentTime,wasPlaying:!v.paused,cancel:false,settings:{...cfg}};
    scan=s;armed=false;stable=0;manualUntil=0;sync();v.pause();const uncover=coverScan(v);
    try{
      const opening=first.countdown?s.origin:await findOpening(s);
      const result=s.settings.skipCountdown?await findCountdownEnd(s,opening):{target:opening,confirmed:false};
      await seek(v,result.target,s);
      status(result.confirmed?'已定位倒计时结束 · '+format(v.currentTime):
        '已定位开局 HUD · '+format(v.currentTime)+(s.settings.skipCountdown?'\n倒计时结束未确认，保守停在开局':''));
      if(s.wasPlaying)await v.play().catch(()=>{});
    }catch(e){
      // Restore the original location unless the user changed the source/page.
      if(player()===v&&videoKey()===s.url&&v.currentSrc===s.src){
        try{await seek(v,s.origin);if(s.wasPlaying)await v.play().catch(()=>{});}catch{}
      }
      status('未完成跳转：'+e.message);
    }finally{uncover();scan=null;sync();}
  }
  $('go').onclick=()=>start(false);
  $('stop').onclick=()=>{if(scan){scan.cancel=true;status('正在停止并返回原位置…');}};
  // A user seek starts a fresh detection window, even if the player is paused.
  // Internal scan seeks must not re-arm the automation.
  function scheduleManualCheck(){
    if(scan)return;
    armed=true;stable=0;
    manualCheckAt=Date.now()+450;
    manualUntil=manualCheckAt+15000;
  }
  function onUserSeeking(){
    if(scan)return;
    stable=0;manualUntil=0;
  }
  function onUserSeeked(){
    if(scan||!cfg.auto)return;
    scheduleManualCheck();
    status('进度已调整 · 正在重新检测画面…');
  }
  function observe(v){
    if(v===observedVideo)return;
    observedVideo?.removeEventListener('seeking',onUserSeeking);
    observedVideo?.removeEventListener('seeked',onUserSeeked);
    observedVideo=v;armed=true;stable=0;manualUntil=0;
    v?.addEventListener('seeking',onUserSeeking);
    v?.addEventListener('seeked',onUserSeeked);
  }
  sync();observe(player());
  setInterval(()=>{
    mount();
    if(scan)return;
    const v=player();observe(v);
    const now=Date.now(),manual=manualUntil>now;
    if(!cfg.auto||!v||v.seeking||document.hidden||v.readyState<2)return;
    if(manual&&now<manualCheckAt)return;
    if(v.paused&&!manual)return;
    try{
      const f=classify(frame(v),cfg);lastError='';
      report(v,f);status('上次检测（'+format(v.currentTime)+'）：'+f.state);
      if(!autoEligible(f,cfg)){
        stable=0;armed=true;
        if(manual){manualUntil=0;status('上次检测（'+format(v.currentTime)+'）：'+f.state+'\n未确认车库或倒计时，不自动跳过。');}
        return;
      }
      if(armed&&++stable>=2){manualUntil=0;start(true);}
    }catch(e){if(lastError!==e.message){lastError=e.message;status('无法识别视频帧：'+e.message);}}
  },600);
})();
