/* Zgodność z interfejsem rysowania gry 2D: menu, almanach, karty i ekrany końca wołają drawEnemyKey / drawDef / drawHuman / dziad / ursus
   jak dawniej, a te zwracają gotowe klatki wyrenderowane z modeli 3D (W3.icon) — w pamięci podręcznej, klatki chodu skwantowane.
   Do tego drobne prymitywy 2D z dawnej grafiki (kontur OL, Pth, fs, ln, tint, ease) i ikona butelki. */
const OL='#150e09';let OLW=1;let FIELD=null;
function tint(c,f){const n=parseInt(c.slice(1),16);const r=Math.min(255,Math.round((n>>16)*f)),g=Math.min(255,Math.round((n>>8&255)*f)),b=Math.min(255,Math.round((n&255)*f));return 'rgb('+r+','+g+','+b+')';}
function Pth(p){ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();}
function fs(c,lw){ctx.fillStyle=c;ctx.fill();if(lw!==0){ctx.strokeStyle=OL;ctx.lineWidth=lw||OLW;ctx.lineJoin='round';ctx.stroke();}}
function sk(c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();}
function ln(x1,y1,x2,y2,c,w){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);sk(c,w);}
function ease(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function walkPose(t,sp,amp,lean){return{walk:true,sp:sp/16};}
function bottleIcon(x,y,s,glow){
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);const prev=OLW;OLW=1.4/s;
 if(glow){const g=ctx.createRadialGradient(0,-4,2,0,-4,20);g.addColorStop(0,'rgba(255,225,110,.55)');g.addColorStop(1,'rgba(255,225,110,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,-4,20,0,7);ctx.fill();}
 ctx.beginPath();ctx.moveTo(-7,-8);ctx.quadraticCurveTo(-7,-12,-3,-12);ctx.lineTo(-3,-19);ctx.lineTo(3,-19);ctx.lineTo(3,-12);ctx.quadraticCurveTo(7,-12,7,-8);ctx.lineTo(7,8);ctx.quadraticCurveTo(7,10,5,10);ctx.lineTo(-5,10);ctx.quadraticCurveTo(-7,10,-7,8);ctx.closePath();
 ctx.fillStyle='rgba(225,245,245,.95)';ctx.fill();ctx.save();ctx.clip();ctx.fillStyle='#f3d36b';ctx.fillRect(-8,-3,16,14);ctx.fillStyle='#fff6d0';ctx.fillRect(-8,-3,16,1);ctx.restore();ctx.strokeStyle=OL;ctx.lineWidth=OLW;ctx.stroke();
 Pth([[-3.4,-23],[3.4,-23],[3,-19],[-3,-19]]);fs('#a0703a',OLW*0.8);ctx.fillStyle='#efe6c8';ctx.fillRect(-5.4,-8,10.8,4);ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillRect(-5,-10,1.6,15);
 OLW=prev;ctx.restore();
}
/* bufor klatek 2D (ikony butelek, duszyczek, grobów) i klatek z 3D; LRU */
const SPR=new Map(),LASTSPR=new Map(),SPRB={ms:0,max:4,skip:0};
function sprite(key,w,h,ax,ay,fn){
 let c=SPR.get(key);if(c){SPR.delete(key);SPR.set(key,c);return c;}
 if(SPR.size>=500)SPR.delete(SPR.keys().next().value);
 const sc=S*Math.min(DPR,2);c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w*sc));c.height=Math.max(1,Math.ceil(h*sc));
 const g=c.getContext('2d'),old=ctx;ctx=g;try{g.setTransform(sc,0,0,sc,0,0);g.translate(ax,ay);fn();}finally{ctx=old;}
 SPR.set(key,c);return c;
}
function sprite3(key,bw,bh,make){
 let c=SPR.get(key);if(c){SPR.delete(key);SPR.set(key,c);return c;}
 if(SPR.size>=500)SPR.delete(SPR.keys().next().value);
 c=make(S*Math.min(DPR,2));SPR.set(key,c);return c;
}
const NONH_P={palac:Math.PI*2/3,swinia:Math.PI*2/12,kura:Math.PI*2/8,burak:Math.PI*2/9,buraczek:Math.PI*2/9,barszcz:Math.PI*2/6,krowa:Math.PI*2/7,nysa:Math.PI*2/7};
/* okres cyklu animacji (jak w modelach: chód ludzika = sin(t·16·sp)) */
function cycleOf(k,st){
 if(st.eat)return{P:Math.PI*2/9,n:6};
 const sp=st.sp||(EN[k]?EN[k].sp:0.22),m=MODEL3D[k],pp=m&&m.period?m.period(sp):NONH_P[k]||Math.PI*2/(16*sp);return{sp,P:pp,n:8};
}
function frameFor(k,st){
 if(!st.eat&&!st.walk)return{id:'i',t:0};
 const t=st.t||0,{P,n}=cycleOf(k,st),i=Math.floor(((t%P)+P)%P/P*n);
 return{id:(st.eat?'e':'w')+i,t:i/n*P+1e-4};
}
/* postać chołoty z modelu 3D: (x, y) = stopy, h = wysokość jak w grze 2D */
function drawEnemyKey(k,x,y,h,st){
 if(!EN[k]&&k!=='dziad')return;
 const wide=k==='nysa'||k==='krowa'||k==='swinia',fr=frameFor(k,st),hq=Math.round(h*2)/2,bw=hq*(wide?2.2:1.8),bh=hq*(k==='palac'?1.9:1.5),ax=bw/2,ay=bh*(wide?0.8:k==='palac'?0.92:0.88);   // szerokie: bliższy róg niżej niż stopy
 const key='E|'+k+'|'+hq+'|'+fr.id+'|'+(st.shield>0?1:0)+(st.helm>0?1:0)+(st.talk?1:0)+'|'+(st.flip?1:0)+'|'+(st.mode||'');
 const c=sprite3(key,bw,bh,ps=>W3.icon(k,Object.assign({},st,{t:fr.t,sp:st.sp||(EN[k]?EN[k].sp:.22)}),bw,bh,ax,ay,W3.enemyScaleFor(k,hq*(L.rowH/L.rowH)),st.flip?Math.PI-W3.YAW_E:W3.YAW_E,ps));
 ctx.drawImage(c,x-ax,y-ay,bw,bh);
}
/* sprzęt z modelu 3D: (cx, by) = środek podstawy, sz = rozmiar pola */
function drawDef(k,cx,by,sz,d,tt){
 if(k==='lopata'&&!MODEL3D.lopata)return;
 const sq=Math.round(sz*2)/2,bw=sq*1.6,bh=sq*1.5,ax=bw/2,ay=bh*0.86;
 const c=sprite3('D|'+k+'|'+sq,bw,bh,ps=>W3.icon(k,{icon:true,k,def:DEF[k],t:9,kick:0,rev:false,armed:true,armT:0,reload:0,life:30,hp:1,max:1,hitT:0},bw,bh,ax,ay,W3.defScaleFor(k,sq),W3.YAW_D,ps));
 ctx.drawImage(c,cx-ax,by-ay,bw,bh);
}
/* Zdzichu: poza z gry 2D → tryb modelu (siedzi na Ursusie, przestraszony, idzie, stoi) */
function heroMode(st){const P=st&&st.pose;if(!P)return'idle';if(P.walk)return'walk';if(P===SEAT||P.legs===SEAT.legs)return P.arms&&P.arms[0].sh>2.4?'scared':'seat';return'walk';}
function drawHuman(k,x,y,h,st){
 const mode=heroMode(st),s2={t:st.t||T,mode,walk:mode==='walk',seat:mode==='seat',scared:mode==='scared',sp:.4,flip:st.flip};
 if(mode==='walk'||mode==='idle')s2.t=Math.floor(((st.t||T)*8)%64)/8;   // 8 klatek na sekundę, cykl 8 s
 drawEnemyKey('dziad',x,y,h,s2);
}
function dziad(x,y,h,t){drawHuman('dziad',x,y,h,{t,flip:true});}
function ursus(x,y,s,t,moving){drawDef('ursus',x,y,s*1.15,null,t);}
