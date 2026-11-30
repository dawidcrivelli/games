/* ---------- pętla i wejście ---------- */
/* klatka: najpierw plansza 3D (pod spodem), potem nakładka 2D (przezroczysta tam, gdzie widać planszę) */
function show3d(){return !!G&&(scene==='play'||scene==='win'||(scene==='lose'&&T-(G.loseT||0)<0.4));}
function paint(portrait,dt){const on=!portrait&&show3d();document.getElementById('g').style.visibility=on?'visible':'hidden';if(on)W3.render(dt);draw(portrait);}
function draw(portrait){
 ctx.setTransform(DPR*S,0,0,DPR*S,0,0);btns=[];ctx.clearRect(0,0,LW,LH);
 if(portrait){drawRotate();return;}
 if(scene==='title')drawTitle();
 else if(scene==='levels')drawLevels();
 else if(scene==='pick')drawPick();
 else if(scene==='almanac')drawAlmanac();
 else if(scene==='sheet')drawSheet();
 else{drawPlay();if(scene==='win')drawEnd(true);if(scene==='lose')drawEnd(false);}
}
function tap(x,y){
 if(CW<CH)return;
 if(scene==='play'&&G&&G.modal.length){if(T-G.modalT>0.3){G.modal.shift();G.modalT=T;}return;}
 const live=scene==='play'&&G&&!paused&&!G.over;
 if(live){for(const p of G.picks){if(p.st!=='fly'&&Math.hypot(p.x-x,p.y-y)<32){collect(p);return;}}}
 for(let i=btns.length-1;i>=0;i--){const b=btns[i];if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h){sfx('click');b.cb();return;}}
 if(live){
  const c=Math.floor((x-L.x0)/L.cellW),r=Math.floor((y-L.top)/L.rowH);
  if(c<0||c>8||r<0||r>4){G.sel=null;return;}
  if(G.evil)evilTap(r,c);else if(G.sel)tryPlace(r,c);else{const d=G.grid[r][c];if(d)toast(DEF[d.k].name);}
 }
}
function goFull(){
 try{const el=document.documentElement,rq=el.requestFullscreen||el.webkitRequestFullscreen;
  if(rq&&!(document.fullscreenElement||document.webkitFullscreenElement)){const p=rq.call(el);if(p&&p.then)p.then(()=>{try{if(screen.orientation&&screen.orientation.lock)screen.orientation.lock('landscape').catch(()=>{});}catch(e){}}).catch(()=>{});}
 }catch(e){}
}
let last=0;
function queueWarm(){}
let lastDraw=0;
function frame(now){
 if(lastDraw&&now-lastDraw<15){requestAnimationFrame(frame);return;}lastDraw=now;
 const dt=last?Math.min(0.05,(now-last)/1000):0;last=now;T+=dt;FDT=dt;
 const portrait=CW<CH;
 if(scene==='play'&&G&&!paused&&!G.modal.length&&!portrait&&!G.over){let acc=dt*speed;while(acc>1e-6){const s=Math.min(acc,1/60);update(s);acc-=s;if(G.over)break;}}
 paint(portrait,dt);ursusEngine();
 requestAnimationFrame(frame);
}
let SHEET=null;
function drawSheet(){
 ctx.fillStyle='#78b443';ctx.fillRect(0,0,LW,LH);const n=SHEET.keys.length,cols=Math.min(n,Math.max(4,Math.ceil(Math.sqrt(n*LW/LH)))),rows=Math.ceil(n/cols),cw=LW/cols,ch=LH/rows;
 SHEET.keys.forEach((k,i)=>{const x=(i%cols+0.5)*cw,y=(Math.floor(i/cols)+0.86)*ch;ctx.fillStyle=(i+Math.floor(i/cols))%2?'#6aa63b':'#78b443';ctx.fillRect(x-cw/2,y-ch*0.86,cw,ch);
  const st=SHEET.state,s={t:SHEET.t,walk:st==='walk',eat:st==='eat',shield:400,helm:350,hp:1,talk:false};
  if(EN[k]||k==='dziad'){const h=ch*0.62*(k==='palac'?1.5:EN[k]&&EN[k].boss?1.25:EN[k]&&EN[k].small?.6:1);drawEnemyKey(k,x,y,Math.min(h,ch*0.95),s);}
  else drawDef(k,x,y,Math.min(cw,ch)*0.7,null,0);
  txt(k,x,y+ch*0.11,12,700,'#1a0f06');});
}
let PRESS=null;
function endPress(){PRESS=null;}
cv.addEventListener('pointerup',endPress);cv.addEventListener('pointercancel',endPress);cv.addEventListener('pointerleave',endPress);
cv.addEventListener('pointerdown',ev=>{ev.preventDefault();audioInit();const r=cv.getBoundingClientRect();tap((ev.clientX-r.left)/S,(ev.clientY-r.top)/S);},{passive:false});
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>setTimeout(resize,200));
document.addEventListener('fullscreenchange',()=>setTimeout(resize,100));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&scene==='play')paused=true;if(SND.ctx){if(document.hidden)SND.ctx.suspend().catch(()=>{});else SND.ctx.resume().catch(()=>{});}});
resize();
const TESTMODE=new URLSearchParams(location.search).has('test');
if(document.fonts&&document.fonts.load){document.fonts.load('900 20px Rubik').catch(()=>{});}
urlStart();
if(TESTMODE){ // szybkie testy bez pętli rAF: logika bez rysowania, obraz tylko na żądanie (tools/quick.mjs)
 window.TEST={get G(){return G;},get scene(){return scene;},LEVELS,DEF,EN,save,
  start(li,mode){MODE=mode||'good';audioInit();newGame(li);G.modal=[];return G;},
  step(sec,dt){dt=dt||1/30;for(let t=0;t<sec;t+=dt){T+=dt;FDT=dt;if(scene==='play'&&G&&!paused&&!G.modal.length&&!G.over)update(dt);}},
  render(){paint(false,FDT||1/30);},
  // wydajność: n klatek gry z rysowaniem; czasy JS (logika, świat 3D, nakładka) i liczba wywołań rysowania WebGL
  perf(n){n=n||30;const tm={upd:0,w3:0,ov:0};let calls=0,tris=0;for(let i=0;i<n;i++){T+=1/60;FDT=1/60;let t0=performance.now();if(G&&!G.over)update(1/60);let t1=performance.now();W3.render(1/60);let t2=performance.now();draw(false);let t3=performance.now();
   tm.upd+=t1-t0;tm.w3+=t2-t1;tm.ov+=t3-t2;const inf=W3.renderer.info.render;calls=inf.calls;tris=inf.triangles;}
   for(const k in tm)tm[k]=+(tm[k]/n).toFixed(2);return Object.assign(tm,{calls,tris,ens:G.ens.length,defs:G.defs.length});},
  // arkusz modeli: TEST.sheet('trup,dziad,bimbrownia', 'walk'|'eat'|'idle', t) — duże podglądy z ikon 3D
  sheet(keys,state,t){SHEET={keys:String(keys).split(','),state:state||'walk',t:t||0.3};scene='sheet';paint(false,0);},
  // pełna plansza: każdy wróg z listy w kolejnym rzędzie i sprzęt w kolumnach
  board(ens,defs,li){MODE='good';newGame(li||14);G.modal=[];G.intro=null;const E=String(ens||'').split(',').filter(Boolean),D=String(defs||'').split(',').filter(Boolean);
   D.forEach((k,i)=>makeDef(k,i%5,Math.floor(i/5)));E.forEach((k,i)=>{const e=spawn(k,i%5,3.2+Math.floor(i/5)*1.3);e.bubAt=-1;});G.modal=[];return G;},spawn,makeDef,tap,go(s){scene=s;}};
 paint(false,0);
}else requestAnimationFrame(frame);

