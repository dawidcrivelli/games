/* ---------- zapis ---------- */
let save={unlocked:1,best:0,load:null,sfx:true,mus:true,seen:[],stars:{},diff:'normal',evilUnlocked:1,evilStars:{},evilLoad:null,style:'gra'};
try{const s=JSON.parse(localStorage.getItem('evc_save_v1')||'null');if(s&&typeof s.unlocked==='number')save=Object.assign(save,s);}catch(e){}
if(!save.v){save.unlocked=Math.min(11,Math.max(1,save.unlocked*2-1));save.load=null;save.v=3;}
if(!Array.isArray(save.seen))save.seen=[];
if(!save.stars||typeof save.stars!=='object')save.stars={};if(!save.evilUnlocked)save.evilUnlocked=1;if(!save.evilStars||typeof save.evilStars!=='object')save.evilStars={};if(!save.diff)save.diff='normal';
const EZ=()=>save.diff==='easy';
if(save.v===3){const M=[1,1,2,3,5,6,8,10,11,13,14,16];save.unlocked=M[Math.min(11,save.unlocked)]||1;save.load=null;save.v=4;}
function persist(){try{localStorage.setItem('evc_save_v1',JSON.stringify(save));}catch(e){}}

/* adres: ?day=14 (albo ?noc=14, albo #day=14) — otwiera noce 1–14 w obu trybach (bez zapisu, chyba że gra sama zapisze postęp);
   ?play=5 — od razu noc 5 (z ?zly — tryb chołoty). window.GAME_Q — te same parametry wbudowane w plik (tools/build.mjs --q "day=16"),
   bo w artefakcie Claude adres strony nie dociera do gry. */
const URLQ=new URLSearchParams([location.search.slice(1),location.hash.slice(1),window.GAME_Q||''].filter(Boolean).join('&'));
{const n=+(URLQ.get('day')||URLQ.get('noc')||URLQ.get('dzien'));if(n>0){save.unlocked=Math.max(save.unlocked,Math.min(CAMP+1,n));save.evilUnlocked=Math.max(save.evilUnlocked,Math.min(CAMP,n));}}
function urlStart(){const n=+URLQ.get('play');if(n>0){MODE=URLQ.has('zly')?'evil':'good';startLevel(Math.min(LEVELS.length,n)-1);}}
