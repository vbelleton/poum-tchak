/* Version de l'appli : la même que le cache hors ligne (sw.js, V = 'poum-tchak-vNN'), à changer ensemble. */
const APP_V=89,APP_DATE='26/12/2026';
(function(){
'use strict';

//#pure-start
const DRUMS=[
  {id:'poum', name:'Grosse caisse',     short:'Grosse caisse', abbr:'G. caisse'},
  {id:'tchak',name:'Caisse claire',     short:'Caisse claire', abbr:'C. claire'},
  {id:'tim',  name:'Tom aigu',          short:'Tom aigu',      abbr:'Tom aigu'},
  {id:'doum', name:'Tom médium',        short:'Tom médium',    abbr:'Tom méd.'},
  {id:'toum', name:'Tom basse',         short:'Tom basse',     abbr:'Tom basse'},
  {id:'tss',  name:'Charleston fermé',  short:'Charley',       abbr:'Charley'},
  {id:'tchaa',name:'Charleston ouvert', short:'Charley ouvert',abbr:'Ch. ouvert'},
  {id:'psch', name:'Crash',             short:'Crash',         abbr:'Crash'},
  {id:'ding', name:'Ride',              short:'Ride',          abbr:'Ride'},
  {id:'pchi', name:'Splash',            short:'Splash',        abbr:'Splash'}
];
const IDS=DRUMS.map(d=>d.id);
/* Ordre des lignes d'un rythme gardé en texte (lien, mémoire). Le tom aigu, la ride puis la splash sont venus après :
   ils sont rangés à la fin, et un ancien rythme sans eux (7, 8 ou 9 lignes) se lit toujours. */
const PACK_IDS=['poum','tchak','doum','toum','tss','tchaa','psch','tim','ding','pchi'];
const PACK_OLD=7;
/* les fûts arrivés après les autres : absents des anciens rythmes gardés, ils restent vides */
const LATE=new Set(['tim','ding','pchi']);
const ROWS=['psch','pchi','ding','tchaa','tss','tchak','tim','doum','toum','poum'];
const METERS={
  '44':{label:'4/4',steps:16,perBeat:4,beats:4,line:8,count:['1','e','&','a']},
  '34':{label:'3/4',steps:12,perBeat:4,beats:3,line:8,count:['1','e','&','a']},
  '68':{label:'6/8',steps:6, perBeat:3,beats:2,line:6,count:['1','la','li']}
};
const REST=new Set(['.','-','_','z','·','silence']);
const WORD_RE=/^[a-zà-ÿœ'’]+$/i;

/* Dictionnaire : une liste d'entrées {w, ids, src}. Pour un même groupe de fûts,
   la première entrée est le mot principal, les suivantes sont des synonymes. */
const COMBOS_DEFAULT={
  'poum+tchak':'pak','poum+doum':'vroum','poum+toum':'groum','poum+tss':'tsoum','poum+tchaa':'pchaa','poum+psch':'pschoum',
  'tchak+doum':'tchoum','tchak+toum':'tchroum','tchak+tss':'tsah','tchak+tchaa':'tchaak','tchak+psch':'pschak',
  'doum+toum':'droum','doum+tss':'douts','doum+tchaa':'dchaa','doum+psch':'douch',
  'toum+tss':'touts','toum+tchaa':'tchaou','toum+psch':'touch',
  'tss+tchaa':'tsch','tss+psch':'psts','tchaa+psch':'pschaa',
  'poum+tim':'pim','tchak+tim':'tchim',
  'poum+ding':'bing','tchak+ding':'tchding',
  'poum+pchi':'boutchi','tchak+pchi':'tchapchi',
  'poum+tchak+tss':'patch','poum+tchak+tchaa':'patchaa','poum+tchak+psch':'pouf','tchak+tss+psch':'pschats'
};
/* Les anciens mots des combinaisons qui ont changé de nom : ils se lisent toujours. */
const COMBOS_OLD={pouts:'poum+tss',tchats:'tchak+tss',pouch:'poum+psch'};
/* Version des mots : 2 = « toum » est la grosse caisse, « doum » le tom basse, « dam » le tom médium, « dim » le tom aigu. */
const WORDS_V=2;
function defaultEntries(){
  const s=(w,id,src)=>({w,ids:[id],src});
  return [
    s('poum','poum','Usage français'),s('boum','poum','Beatbox (B)'),s('pum','poum',''),s('toum','poum','Grosse caisse'),
    s('tchak','tchak','Usage français'),s('tchac','tchak','Autre graphie'),s('tak','tchak','Darbouka'),s('tek','tchak','Darbouka'),s('tah','tchak','Caisse claire'),
    s('dim','tim','Tom aigu'),s('tim','tim','Tom aigu (ancien mot)'),
    s('dam','doum','Tom médium'),
    s('doum','toum','Tom basse'),s('dum','toum','Darbouka'),s('tom','toum','Tombak'),
    s('tss','tss','Beatbox'),s('ts','tss','Beatbox'),
    s('tchaa','tchaa','Dérivé de tchak'),s('tcha','tchaa','Autre graphie'),s('tsss','tchaa','Beatbox'),
    s('psch','psch','Beatbox (psh)'),s('psh','psch','Beatbox'),s('crash','psch','Nom de la cymbale'),
    s('ding','ding','Le son de la ride'),s('ride','ding','Nom de la cymbale'),s('ting','ding','Cloche de la ride'),
    s('pchi','pchi','La splash : une crash courte'),s('splash','pchi','Nom de la cymbale'),s('tchi','pchi','Autre graphie'),
    ...Object.entries(COMBOS_DEFAULT).map(([k,v])=>({w:v,ids:k.split('+'),src:"Mot de départ de l'appli"})),
    ...Object.entries(COMBOS_OLD).map(([w,k])=>({w,ids:k.split('+'),src:"Ancien mot de l'appli"}))
  ];
}
const keyOf=ids=>IDS.filter(id=>ids.includes(id)).join('+');
function primaryWord(dict,key){const e=dict.find(x=>keyOf(x.ids)===key);return e&&!e.plus?e.w:null;}
function singleWord(dict,id){return primaryWord(dict,id)||id;}
function comboWord(dict,ids){
  const key=keyOf(ids);
  if(!key)return '';
  const p=primaryWord(dict,key);
  if(p)return p;
  return key.split('+').map(i=>singleWord(dict,i)).join('+');
}
function wordIndex(dict){
  const idx=new Map();
  dict.forEach(e=>{if(!idx.has(e.w))idx.set(e.w,keyOf(e.ids).split('+'));});
  IDS.forEach(id=>{if(!idx.has(id))idx.set(id,[id]);});
  return idx;
}
function checkWord(dict,w,ids,ignore){
  const low=String(w).trim().toLowerCase();
  if(!low)return 'Écris un mot.';
  if(low.length>12)return 'Douze lettres au plus.';
  if(!WORD_RE.test(low)||REST.has(low))return 'Lettres seulement, sans espace, sans « + ».';
  const i=dict.findIndex((e,j)=>j!==ignore&&e.w===low);
  if(i>=0){
    return keyOf(dict[i].ids)===keyOf(ids)?'Ce mot est déjà dans le dictionnaire.':'« '+low+' » est déjà utilisé pour '+keyOf(dict[i].ids).split('+').map(x=>singleWord(dict,x)).join(' + ')+'.';
  }
  return null;
}
function sanitizeDict(raw){
  if(!raw||!Array.isArray(raw.entries))return null;
  const out=[];const seen=new Set();
  raw.entries.forEach(e=>{
    if(!e||typeof e.w!=='string'||!Array.isArray(e.ids))return;
    const w=e.w.trim().toLowerCase();
    if(!WORD_RE.test(w)||w.length>12||REST.has(w)||seen.has(w))return;
    const ids=IDS.filter(id=>e.ids.includes(id));
    if(!ids.length)return;
    seen.add(w);
    let src=typeof e.src==='string'?e.src.trim().slice(0,60):'';
    if(src==='Appli')src="Mot de départ de l'appli";
    const o={w,ids,src};
    if(e.plus===true&&ids.length>1)o.plus=true;
    out.push(o);
  });
  return out.length?out:null;
}

/* Un dictionnaire gardé avant la version 2 des mots : « doum » (tom médium) devient « dam », « toum » (tom basse) devient « doum »,
   puis arrivent « toum » (grosse caisse), « dim », « tah » et les mots des combinaisons. Ce qui était écrit garde son sens. */
const WORDS_RENAME={doum:'dam',toum:'doum'};
function renameWords(text){
  return String(text).replace(/[A-Za-zÀ-ÿ]+/g,tk=>{const n=WORDS_RENAME[tk.toLowerCase()];if(!n)return tk;
    return tk===tk.toUpperCase()&&tk!==tk.toLowerCase()?n.toUpperCase():n;});
}
function migrateWords(d){
  const out=d.map(e=>WORDS_RENAME[e.w]?{...e,w:WORDS_RENAME[e.w]}:e);
  const has=w=>out.some(e=>e.w===w);
  /* un nouveau mot de départ : devant le mot principal de son groupe de fûts, ou à la fin */
  /* front : le nouveau mot passe devant le mot principal de son fût (comme « dim » devant « tim » dans l'original) */
  const add=(w,ids,src,front)=>{
    if(has(w))return;
    const k=keyOf(ids),i=out.findIndex(e=>keyOf(e.ids)===k&&!e.plus);
    const e={w,ids,src};
    if(i>=0&&(ids.length>1||front))out.splice(i,0,e);else out.push(e);
  };
  add('toum',['poum'],'Grosse caisse');add('dim',['tim'],'Tom aigu',true);add('tah',['tchak'],'Caisse claire');
  Object.entries(COMBOS_DEFAULT).forEach(([k,w])=>{if(k==='poum+tss'||k==='tchak+tss'||k==='poum+psch')add(w,k.split('+'),"Mot de départ de l'appli");});
  return out;
}

const LV={1:'faible',2:'normal',3:'fort'};
function emptyGrid(m){const g={};DRUMS.forEach(d=>{g[d.id]=new Array(m.steps).fill(0);});return g;}
function copyGrid(g){const o={};DRUMS.forEach(d=>{o[d.id]=g[d.id].slice();});return o;}
function gridFromStr(o,m,old){
  if(!o||typeof o!=='object')return null;
  const g=emptyGrid(m);
  for(const d of DRUMS){
    const str=o[d.id];
    if(str===undefined&&LATE.has(d.id))continue;
    if(typeof str!=='string'||str.length!==m.steps)return null;
    for(let i=0;i<m.steps;i++){
      const v=str.charCodeAt(i)-48;
      if(v<0||v>3)return null;
      g[d.id][i]=old&&v===1?2:v;
    }
  }
  return g;
}
function tokenLevel(tk){
  let lv=2,raw=tk;
  if(raw.length>2&&raw[0]==='('&&raw[raw.length-1]===')'){lv=1;raw=raw.slice(1,-1);}
  else if(raw===raw.toUpperCase()&&raw!==raw.toLowerCase())lv=3;
  return {lv,raw};
}
function parsePhrase(text,m,dict){
  const idx=wordIndex(dict);
  const toks=text.trim().split(/[\s|]+/).filter(Boolean);
  const grid=emptyGrid(m);const bad=[];let extra=0;
  toks.forEach((tk,i)=>{
    if(i>=m.steps){extra++;return;}
    const {lv,raw}=tokenLevel(tk);
    const low=raw.toLowerCase();
    if(REST.has(low))return;
    const whole=idx.get(low);
    if(whole){whole.forEach(id=>{grid[id][i]=lv;});return;}
    low.split('+').forEach(w=>{
      const ids=idx.get(w);
      if(ids)ids.forEach(id=>{grid[id][i]=lv;});
      else bad.push(w);
    });
  });
  return {grid,bad,extra,count:toks.length};
}
function levelOf(g,ids,s){let lv=0;ids.forEach(id=>{if(g[id][s]>lv)lv=g[id][s];});return lv;}
function showLevel(w,lv){return lv===3?w.toUpperCase():lv===1?'('+w+')':w;}
function phraseTokens(g,m,dict){
  const out=[];
  for(let s=0;s<m.steps;s++){
    const ids=IDS.filter(id=>g[id][s]);
    out.push(ids.length?{w:comboWord(dict,ids),lv:levelOf(g,ids,s)}:{w:'.',lv:0});
  }
  return out;
}
const phraseText=(toks)=>toks.map(t=>t.lv?showLevel(t.w,t.lv):'.').join(' ');
const KOD={
  4:{'1000':'ta','1010':'ti-ti','1111':'tiri-tiri','1011':'ti-tiri','1110':'tiri-ti','1001':'tim-ri','1100':'ti-rim','0000':'·'},
  3:{'100':'ta','111':'ti-ti-ti','101':'ta-ti','110':'ti-ta','000':'·'}
};
const TAK={4:['ta','ka','di','mi'],3:['ta','ki','da']};
const KON={4:['ta','ka','di','mi'],3:['ta','ki','ta']};
const KOD_INV={};
Object.keys(KOD).forEach(pb=>{
  KOD_INV[pb]={};
  Object.entries(KOD[pb]).forEach(([bits,name])=>{KOD_INV[pb][name.replace(/-/g,'')]=bits;});
});
function beatBits(g,m,b){
  let bits='';
  for(let k=0;k<m.perBeat;k++){
    const s=b*m.perBeat+k;
    bits+=(s<m.steps&&IDS.some(id=>g[id][s]))?'1':'0';
  }
  return bits;
}
function takLabel(bits,m){
  const syl=TAK[m.perBeat];const out=[];
  for(let k=0;k<bits.length;k++)if(bits[k]==='1')out.push(syl[k]);
  return out.length?out.join('-'):'·';
}
function konLabel(bits,m){
  const syl=KON[m.perBeat];let out=[];
  for(let k=0;k<bits.length;k++)out.push(bits[k]==='1'?syl[k]:'–');
  return out.join(' ');
}
function beatLabels(g,m,mode){
  const out=[];
  for(let b=0;b<m.beats;b++){
    const bits=beatBits(g,m,b);
    if(mode==='konnakol'){out.push({t:konLabel(bits,m),fb:false,tk:takLabel(bits,m)});continue;}
    if(mode==='kodaly'&&KOD[m.perBeat][bits])out.push({t:KOD[m.perBeat][bits],fb:false});
    else out.push({t:takLabel(bits,m),fb:mode==='kodaly'});
  }
  return out;
}
function parseSolfege(text,m){
  const toks=text.trim().split(/\s+/).filter(Boolean);
  const bits=[];const bad=[];
  toks.forEach(tk=>{
    const low=tk.toLowerCase();
    if(REST.has(low)){bits.push('0'.repeat(m.perBeat));return;}
    const k=KOD_INV[m.perBeat][low.replace(/-/g,'')];
    if(k){bits.push(k);return;}
    const syl=TAK[m.perBeat];const parts=low.split('-');
    if(parts.every(p=>syl.includes(p))){
      let b='';
      for(let i=0;i<m.perBeat;i++)b+=parts.includes(syl[i])?'1':'0';
      bits.push(b);return;
    }
    bad.push(tk);
  });
  return {bits,bad};
}
function applySolfegeToDrum(g,m,id,bits){
  g[id]=new Array(m.steps).fill(0);
  bits.forEach((b,beat)=>{
    if(beat>=m.beats)return;
    for(let k=0;k<m.perBeat;k++){
      if(b[k]==='1'){const s=beat*m.perBeat+k;if(s<m.steps)g[id][s]=2;}
    }
  });
}
function mk(m,spec){
  const g=emptyGrid(m);
  Object.entries(spec).forEach(([id,steps])=>steps.forEach(x=>{
    const s=Array.isArray(x)?x[0]:x,lv=Array.isArray(x)?x[1]:2;
    if(s<m.steps)g[id][s]=lv;
  }));
  return g;
}
const EVEN16=[0,2,4,6,8,10,12,14];
const PATTERNS=[
  {id:'rock',   label:'Rock',   meter:'44',swing:false,spec:{poum:[0,8],tchak:[4,12],tss:EVEN16}},
  {id:'funk',   label:'Funk',   meter:'44',swing:false,spec:{poum:[0,3,6,10],tchak:[[2,1],[4,3],[7,1],[10,1],[12,3],[15,1]],tss:[[0,3],2,[4,3],6,[8,3],10,[12,3]],tchaa:[14]}},
  {id:'disco',  label:'Disco',  meter:'44',swing:false,spec:{poum:[0,4,8,12],tchak:[4,12],tchaa:[2,6,10,14]}},
  {id:'bossa',  label:'Bossa',  meter:'44',swing:false,spec:{poum:[0,6,8,14],tchak:[0,3,6,10,12],tss:EVEN16}},
  {id:'shuffle',label:'Shuffle',meter:'44',swing:true, spec:{poum:[0,8],tchak:[4,12],tss:EVEN16}},
  {id:'valse',  label:'Valse',  meter:'34',swing:false,spec:{poum:[0],tchak:[4,8],tss:[0,2,4,6,8,10]}},
  {id:'68',     label:'6/8',    meter:'68',swing:false,spec:{poum:[0],tchak:[3],tss:[0,1,2,3,4,5]}},
  /* Deux exercices tirés de vidéos de batteurs : plusieurs mesures (specs) et leur tempo (bpm). */
  /* « Hosanna » : groove gospel / rock mi-lent. Grosse caisse 1 et 3, caisse claire 2 et 4, charley en croches,
     crash sur le 1 de la première mesure, charley ouvert de temps en temps, petit enchaînement de toms à la fin. */
  {id:'hosanna',label:'Hosanna (groove gospel)',meter:'44',swing:false,bpm:90,
    spec:{poum:[0,8],tchak:[4,12],tss:[2,4,6,8,10,12,14],psch:[0]},
    specs:[
      {poum:[0,8],tchak:[4,12],tss:[2,4,6,8,10,12,14],psch:[0]},
      {poum:[0,8,[10,1]],tchak:[4,12],tss:EVEN16},
      {poum:[0,8],tchak:[4,12],tss:[0,2,4,6,8,10,12],tchaa:[14]},
      {poum:[0],tchak:[4],tss:[0,2,4,6],tim:[8,10],doum:[12],toum:[14]}
    ]},
  /* « À jamais tu es saint » : intro plus ouverte, cymbales (crash puis ride) à chaque croche, montée de toms.
     La ride est à droite : c'est la disposition droitier. */
  {id:'saint',label:'Intro « À jamais tu es saint »',meter:'44',swing:false,bpm:98,
    spec:{poum:[0,8],tchak:[4,12],psch:[0],ding:[2,4,6,8,10,12,14]},
    specs:[
      {poum:[0,8],tchak:[4,12],psch:[0],ding:[2,4,6,8,10,12,14]},
      {poum:[0,8],tchak:[4,12],ding:EVEN16},
      {poum:[0,8],tchak:[4,12],ding:EVEN16},
      {poum:[0,8],tchak:[4],ding:[0,2,4,6,8],tim:[10,12],doum:[13],toum:[14],psch:[15]}
    ]}
];
/* les mesures d'un rythme intégré */
const patBars=p=>(p.specs||[p.spec]).map(sp=>mk(METERS[p.meter],sp));
function stepOffset(step,m,bpm,swing){
  const bd=60/bpm;
  const beat=Math.floor(step/m.perBeat),w=step%m.perBeat;
  let f=w/m.perBeat;
  if(swing&&m.perBeat===4)f=[0,1/3,2/3,5/6][w];
  return (beat+f)*bd;
}

/* Analyse du son : fonctions communes au fichier et au micro. */
function flux(e){
  const n=e.length;const d=new Float32Array(n);let prev=0,mx=0;
  for(let i=0;i<n;i++){const c=Math.log1p(100*e[i]);d[i]=Math.max(0,c-prev);prev=c;if(d[i]>mx)mx=d[i];}
  if(mx>0)for(let i=0;i<n;i++)d[i]/=mx;
  return d;
}
function pickOnsets(d,gap){
  const n=d.length;const pre=new Float64Array(n+1);
  for(let i=0;i<n;i++)pre[i+1]=pre[i]+d[i];
  let gmax=0;for(let i=0;i<n;i++)if(d[i]>gmax)gmax=d[i];
  const W=40;const out=[];let last=-99;
  for(let i=1;i<n-1;i++){
    const a=Math.max(0,i-W),b=Math.min(n,i+W+1);
    const mean=(pre[b]-pre[a])/(b-a);
    const thr=mean*2.2+gmax*0.12;
    if(d[i]>thr&&d[i]>=d[i-1]&&d[i]>d[i+1]&&i-last>=gap){out.push(i);last=i;}
  }
  return out;
}
function estimateTempo(tot,hopS){
  const n=tot.length;
  let mean=0;for(let i=0;i<n;i++)mean+=tot[i];mean/=n;
  const x=new Float32Array(n);let r0=0;
  for(let i=0;i<n;i++){x[i]=tot[i]-mean;r0+=x[i]*x[i];}
  if(r0<=0)return null;
  const minLag=Math.floor(60/200/hopS),maxLag=Math.ceil(60/55/hopS);
  const top=2*maxLag+1;const ac=new Float64Array(top+2);
  for(let L=minLag-1;L<=top;L++){let s=0;for(let i=0;i+L<n;i++)s+=x[i]*x[i+L];ac[L]=s/r0;}
  let best=-1,bestScore=-1;
  for(let L=minLag;L<=maxLag;L++){
    const bpm=60/(L*hopS);
    const w=Math.exp(-0.5*Math.pow(Math.log2(bpm/110)/0.9,2));
    const sc=(ac[L]+0.5*ac[2*L])*w;
    if(sc>bestScore&&ac[L]>=ac[L-1]&&ac[L]>=ac[L+1]){bestScore=sc;best=L;}
  }
  if(best<0)return null;
  const y0=ac[best-1],y1=ac[best],y2=ac[best+1];const den=y0-2*y1+y2;
  const lag=best+(den!==0?0.5*(y0-y2)/den:0);
  return {lag,bpm:60/(lag*hopS),clarity:ac[best]};
}
function near(arr,t){const r=Math.round(t);return Math.max(arr[r-1]||0,arr[r]||0,arr[r+1]||0);}
function findPhase(tot,low,P){
  let bestPh=0,bestSc=-1;
  for(let ph=0;ph<P;ph+=0.5){let sc=0;for(let t=ph;t<tot.length;t+=P)sc+=near(tot,t);if(sc>bestSc){bestSc=sc;bestPh=ph;}}
  let bestB=0,bestL=-1;
  for(let b=0;b<4;b++){let sc=0;for(let t=bestPh+b*P;t<low.length;t+=4*P)sc+=near(low,t);if(sc>bestL){bestL=sc;bestB=b;}}
  return bestPh+bestB*P;
}
function extractGrid(onsById,P,phase,nHops){
  const stepP=P/4;const bars=Math.floor((nHops-phase)/(4*P));
  if(bars<2)return null;
  const tol=Math.max(1,Math.round(stepP*0.35));
  const g=emptyGrid(METERS['44']);
  IDS.forEach(id=>{
    const list=onsById[id];
    if(!list||!list.length)return;
    const flag=new Uint8Array(nHops+8);
    list.forEach(i=>{if(i>=0&&i<nHops)flag[i]=1;});
    const need=id==='poum'?0.55:0.6;
    for(let s=0;s<16;s++){
      let c=0;
      for(let bar=0;bar<bars;bar++){
        const cc=Math.round(phase+(bar*16+s)*stepP);
        for(let j=-tol;j<=tol;j++)if(flag[cc+j]){c++;break;}
      }
      if(c/bars>=need)g[id][s]=2;
    }
  });
  return g;
}
function extractRhythm(ons,P,phase,nHops){
  return extractGrid({poum:ons.low,tchak:ons.mid,tss:ons.high},P,phase,nHops);
}

/* Calibration : chaque frappe est décrite par la forme de son spectre,
   en 16 bandes logarithmiques, sans tenir compte du volume. */
const NB=24,F0=40,F1=16000;
function bandEdges(sr,bins){
  const edges=[];const ny=sr/2;
  for(let i=0;i<NB;i++){
    const a=F0*Math.pow(F1/F0,i/NB),b=F0*Math.pow(F1/F0,(i+1)/NB);
    edges.push([Math.min(bins-1,Math.max(0,Math.round(a/ny*bins))),Math.min(bins,Math.max(1,Math.round(b/ny*bins)))]);
  }
  return edges;
}
function bandCenters(){
  const c=[];
  for(let i=0;i<NB;i++)c.push(F0*Math.pow(F1/F0,(i+0.5)/NB));
  return c;
}
function normVec(v){
  let m=0;for(let i=0;i<v.length;i++)m+=v[i];m/=v.length;
  let n=0;for(let i=0;i<v.length;i++){v[i]-=m;n+=v[i]*v[i];}
  n=Math.sqrt(n)||1;
  for(let i=0;i<v.length;i++)v[i]/=n;
  return v;
}
function bandRaw(f,edges){
  const v=new Float32Array(NB);
  for(let i=0;i<NB;i++){
    const a=edges[i][0],b=edges[i][1];let s=0,c=0;
    for(let j=a;j<b;j++){const x=f[j];s+=(x<-110||!isFinite(x))?-110:x;c++;}
    v[i]=c?s/c:-110;
  }
  return v;
}
/* La signature d'une frappe, c'est la montée du spectre au moment de l'attaque :
   on compare les trois instants qui suivent le coup à celui d'avant, bande par
   bande, et on garde la plus forte montée. Le fond sonore disparaît. */
const RING=16;
function attackVec(ring,h,lastHop){
  const prev=ring[(h-1+RING)%RING];
  if(!prev)return null;
  const d=new Float32Array(NB);
  for(let j=0;j<3&&h+j<=lastHop;j++){
    const cur=ring[(h+j)%RING];
    if(!cur)break;
    for(let i=0;i<NB;i++){const x=cur[i]-prev[i];if(x>d[i])d[i]=x;}
  }
  let mx=0;
  for(let i=0;i<NB;i++)if(d[i]>mx)mx=d[i];
  if(mx<1)return null;
  return normVec(d);
}
const cosSim=(a,b)=>{let s=0;for(let i=0;i<a.length&&i<b.length;i++)s+=a[i]*b[i];return s;};
function bandOf(v){
  const c=bandCenters();
  const grp=[0,0,0],cnt=[0,0,0];
  for(let i=0;i<NB;i++){
    const k=c[i]<160?0:c[i]<6000?1:2;
    grp[k]+=v[i];cnt[k]++;
  }
  let best=0;
  for(let k=1;k<3;k++)if(grp[k]/(cnt[k]||1)>grp[best]/(cnt[best]||1))best=k;
  return best;
}
function sanitizeCal(o){
  if(!o||typeof o!=='object')return {};
  const out={};
  IDS.forEach(id=>{
    const t=o[id];
    if(!t||!Array.isArray(t.v)||t.v.length!==NB)return;
    if(!t.v.every(x=>typeof x==='number'&&isFinite(x)))return;
    if(![0,1,2].includes(t.band))return;
    out[id]={v:t.v.slice(),band:t.band};
  });
  return out;
}
function packGrid(g,m){return PACK_IDS.map(id=>g[id].slice(0,m.steps).map(v=>v|0).join('')).join(';');}
function unpackGrid(str,m){
  if(typeof str!=='string')return null;
  const parts=str.split(';');
  if(parts.length<PACK_OLD||parts.length>PACK_IDS.length)return null;
  const g=emptyGrid(m);
  for(let k=0;k<parts.length;k++){
    if(parts[k].length!==m.steps)return null;
    for(let i=0;i<m.steps;i++){
      const v=parts[k].charCodeAt(i)-48;
      if(v<0||v>3)return null;
      g[PACK_IDS[k]][i]=v;
    }
  }
  return g;
}
function sanitizeGroove(o){
  if(!o||typeof o!=='object')return null;
  const m=METERS[o.m];
  if(!m||!Array.isArray(o.g)||!o.g.length||o.g.length>MAXBARS)return null;
  const bars=o.g.map(x=>unpackGrid(x,m));
  if(bars.some(b=>!b))return null;
  const name=typeof o.n==='string'?o.n.trim().slice(0,40):'';
  const bpm=Math.max(40,Math.min(220,Math.round(+o.b||100)));
  return {n:name||'Sans nom',m:o.m,s:!!o.s&&m.perBeat===4,b:bpm,g:o.g.slice()};
}
function sanitizeGrooves(arr){
  if(!Array.isArray(arr))return [];
  return arr.map(sanitizeGroove).filter(Boolean).slice(0,200);
}
/* Jeux : la partition d'une partie, tirée d'un rythme. Ce que le joueur frappe ne sort que s'il le
   frappe ; le reste (accompagnement) et le clic sont joués par l'appli. */
/* Couloirs : 4 couloirs (écran, deux pouces), ou un couloir par fût (vraie batterie).
   4 couloirs : les trois premiers sont grosse caisse, caisse claire, charley, et les niveaux « peu » et « moyen » s'appuient dessus.
   Un par fût : de gauche à droite comme assis derrière la batterie (crash, charley, caisse claire, grosse caisse,
   trois toms, ride), et le niveau n'allège que la quantité de notes : chaque couloir garde les siennes. */
const GM_C4=[{ids:['poum']},{ids:['tchak']},{ids:['tss','tchaa','ding']},{ids:['tim','doum','toum','psch','pchi']}];
const GM_C8=[{ids:['psch','pchi']},{ids:['tss','tchaa']},{ids:['tchak']},{ids:['poum']},{ids:['tim']},{ids:['doum']},{ids:['toum']},{ids:['ding']}];
const GM_LANES_MODES={auto:'Auto',quatre:'4 couloirs',tous:'Un par fût'};
const GM_LANES_HINT={auto:'Un couloir par fût quand ta batterie électronique est branchée, sinon 4 couloirs.',quatre:'Grosse caisse, caisse claire, charley et cymbales, toms et crash.',tous:'8 couloirs, rangés comme ta batterie vue de derrière : crash, charley, caisse claire, grosse caisse, 3 toms, ride. Chaque couloir a des notes à tous les niveaux. Au clavier : S D F G H J K L.'};
/* pendant une partie, on garde le nombre de couloirs du départ (une batterie branchée en cours de route ne change rien) */
function gmWide(){
  let g=null;try{g=gm;}catch(e){}
  if(g&&g.on&&g.wideLast!=null)return g.wideLast;
  const m=(g&&g.lanesMode)||'auto';let w=m==='tous';
  if(m==='auto'){try{w=midiInputs().length>0;}catch(e){w=false;}}
  if(g)g.wideLast=w;return w;
}
const GM_LANES={
  get couloirs(){return gmWide()?GM_C8:GM_C4;},
  rebonds:[{ids:['poum']},{ids:['tchak']}],
  orbite:[{ids:[]}],
  ecoute:[{ids:['poum']},{ids:['tchak']}],
  /* réalité virtuelle : un pad par fût, comme sur une vraie batterie (grosse caisse à la gâchette ou à la pédale MIDI) */
  vr:[{ids:['poum']},{ids:['tchak']},{ids:['tss','tchaa']},{ids:['doum']},{ids:['toum']},{ids:['psch']},{ids:['tim']},{ids:['ding']},{ids:['pchi']}]
  /* le tom aigu puis la ride sont venus après : couloirs 6 et 7, pour que les numéros des autres ne changent pas */
};
const GM_LEVELS={facile:'Peu',moyen:'Moyen',difficile:'Beaucoup'};
const GM_LV_TXT={facile:'peu de notes',moyen:'notes moyennes',difficile:'beaucoup de notes'};
function gmKeeps(game,lvl,lane,step,m){
  const sub=lvl==='facile'?m.perBeat:lvl==='moyen'?Math.max(1,m.perBeat/2):1;
  if(step%sub)return false;
  if(game==='couloirs'&&!gmWide()&&lvl==='facile'&&lane>1)return false;
  if(game==='couloirs'&&!gmWide()&&lvl==='moyen'&&lane>2)return false;
  /* casque : tous les pads gardent des notes à tous les niveaux ; le niveau n'allège que la quantité (temps / croches / tout) */
  return true;
}
function gmChart(bars,meterKey,bpm,swing,game,lvl,nBars){
  const m=METERS[meterKey],lanes=GM_LANES[game],barDur=m.beats*60/bpm,n=nBars||16;
  const notes=[],backing=[],beats=[];
  for(let b=0;b<n;b++){
    const g=bars[b%bars.length],t0=b*barDur;
    for(let s=0;s<m.steps;s++){
      const t=t0+stepOffset(s,m,bpm,swing);
      if(s%m.perBeat===0)beats.push({t,accent:s===0});
      let taken=false;
      /* Une tuile par instant : si grosse caisse et caisse claire tombent ensemble, la caisse claire. */
      const order=game==='rebonds'?IDS.slice().sort((x,y)=>(x==='tchak'?-1:0)-(y==='tchak'?-1:0)):IDS;
      order.forEach(id=>{
        const v=g[id]&&g[id][s];if(!v)return;
        const lane=lanes.findIndex(l=>l.ids.includes(id));
        const mine=lane>=0&&gmKeeps(game,lvl,lane,s,m)&&!(game==='rebonds'&&taken);
        if(mine){notes.push({t,lane,id,vel:v});taken=true;}
        else backing.push({t,id,vel:v});
      });
    }
  }
  const barT=[];for(let b=0;b<=n;b++)barT.push(b*barDur);
  return {notes,backing,beats,barDur,dur:n*barDur,nLanes:lanes.length,bars:barT};
}
/* Le verdict d'une frappe : même échelle que « Jouer sur l'écran », les coups en trop comptent comme ratés. */
function gmVerdict(ms,k){const a=Math.abs(ms),f=k||1;return a<=40*f?{k:'perfect',txt:'Parfait',pts:100}:a<=85*f?{k:'good',txt:'Bien',pts:60}:{k:'approx',txt:ms<0?'Tôt':'Tard',pts:25};}
function gmPct(s){const n=s.perfect+s.good+s.approx+s.miss+s.extra;return n?Math.round(100*(s.perfect+s.good+0.5*s.approx)/n):0;}
/* Un fichier de chant : "PTCH", version, longueur de l'en-tête, en-tête JSON, son.
   Il vient de l'extérieur : tout est vérifié avant d'être gardé. */
function gmParseSong(buf){
  const u=new Uint8Array(buf);
  if(u.length<9||String.fromCharCode(u[0],u[1],u[2],u[3])!=='PTCH')throw new Error('Ce n\'est pas un fichier de chant.');
  if(u[4]!==1)throw new Error('Version de fichier inconnue : mets l\'appli à jour.');
  const len=new DataView(buf).getUint32(5,true);
  if(9+len>=u.length)throw new Error('Fichier de chant abîmé.');
  let h;try{h=JSON.parse(new TextDecoder().decode(u.subarray(9,9+len)));}catch(e){throw new Error('Fichier de chant abîmé.');}
  const fin=(x,min)=>typeof x==='number'&&isFinite(x)&&x>=min;
  if(!h||typeof h.id!=='string'||!/^[\p{L}\p{N}_.\-]{1,120}$/u.test(h.id)||typeof h.title!=='string'||!fin(h.bpm,30)||h.bpm>300||!Array.isArray(h.notes)||!Array.isArray(h.drums))throw new Error('Fichier de chant abîmé.');
  const notes=h.notes.filter(n=>Array.isArray(n)&&fin(n[0],0)&&fin(n[1],0)&&IDS.includes(h.drums[n[2]])).map(n=>[n[0],n[1],h.drums[n[2]]]).sort((a,b)=>a[0]-b[0]);
  if(!notes.length)throw new Error('Ce chant ne contient aucune note.');
  return {id:h.id,title:h.title.slice(0,80),bpm:h.bpm,dur:fin(h.dur,1)?h.dur:notes[notes.length-1][0]+3,notes,
    downbeats:Array.isArray(h.downbeats)?h.downbeats.filter(x=>fin(x,0)):[],tags:gmTags(h.tags),audio:buf.slice(9+len)};
}
/* Tags facultatifs de l'en-tête (ex. « enregistrement-perso », « culte-2026-11-29 ») : un fichier
   sans tags reste valable, et un tag mal formé est simplement ignoré. */
function gmTags(t){return Array.isArray(t)?[...new Set(t.filter(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(x)))].slice(0,20):[];}
const GM_PERSO='enregistrement-perso';
const gmIsPerso=s=>Array.isArray(s.tags)&&s.tags.includes(GM_PERSO);
/* « culte-2026-11-29 » → « 29/11/2026 » */
const gmCulte=s=>{const t=(s.tags||[]).find(x=>/^culte-\d{4}-\d{2}-\d{2}$/.test(x));if(!t)return '';const [,y,m,d]=t.split('-');return d+'/'+m+'/'+y;};
/* Un seul fichier pour tous les chants : une archive .zip sans compression (le son l'est déjà). */
function gmUnzip(buf){
  const dv=new DataView(buf),n=buf.byteLength;
  let e=-1;for(let i=n-22;i>=Math.max(0,n-65557);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
  if(e<0)throw new Error('Archive .zip abîmée.');
  const count=dv.getUint16(e+10,true),out=[];let p=dv.getUint32(e+16,true);
  for(let i=0;i<count&&p+46<=n;i++){
    if(dv.getUint32(p,true)!==0x02014b50)throw new Error('Archive .zip abîmée.');
    const method=dv.getUint16(p+10,true),size=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(new Uint8Array(buf,p+46,nl));
    /* playlist.json (facultatif) : {"name":"…","items":["id du chant",…]} = une playlist créée à l'import */
    if(/(^|\/)playlist\.json$/i.test(name)&&!/(^|\/)\._/.test(name)&&method===0&&size<65536){
      const start=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true);
      try{const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,start,size)));if(j&&Array.isArray(j.items))out.playlist=j;}catch(e){}
    }
    if(/\.poumtchak$/i.test(name)&&!/(^|\/)\._/.test(name)){
      if(method!==0)throw new Error('Archive recompressée : utilise celle créée par l\'export.');
      const start=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true);
      out.push({name,buf:buf.slice(start,start+size)});
    }
    p+=46+nl+xl+cl;
  }
  if(!out.length)throw new Error('Aucun chant dans cette archive.');
  return out;
}
/* La partition d'une partie sur un vrai chant : le son du chant est l'accompagnement. Les niveaux
   se lisent sur la position dans la mesure, pour rester justes quand le tempo réel varie. */
/* Correction en direct d'une partition transcrite : un batteur n'a que deux mains. Quand plus de deux
   frappes de main tombent au même instant (à 30 ms près), on garde les plus probables : caisse
   claire, puis charley, crash, toms. La grosse caisse (au pied) n'est jamais retirée. */
const GM_HAND_PRIO={tchak:0,tss:1,tchaa:1,ding:1,psch:2,pchi:2,tim:3,doum:3,toum:3};
function gmTwoHands(out){
  for(let i=0;i<out.length;){
    let j=i;while(j<out.length&&out[j].t-out[i].t<0.03)j++;
    const hands=out.slice(i,j).filter(n=>n.id!=='poum');
    if(hands.length>2){
      hands.sort((a,b)=>(GM_HAND_PRIO[a.id]??9)-(GM_HAND_PRIO[b.id]??9));
      const drop=new Set(hands.slice(2));
      for(let k=j-1;k>=i;k--)if(drop.has(out[k])){out.splice(k,1);j--;}
    }
    i=j;
  }
  return out;
}
function gmSongChart(song,game,lvl){
  const m=METERS['44'],lanes=GM_LANES[game],sixteenth=60/song.bpm/4,barDur=240/song.bpm;
  const out=[],last=new Array(lanes.length).fill(-9);
  song.notes.forEach(([t,pos,id])=>{
    const lane=lanes.findIndex(l=>l.ids.includes(id));if(lane<0)return;
    const x=pos/sixteenth,st=Math.round(x);
    if(lvl!=='difficile'&&Math.abs(x-st)>0.35)return;
    if(!gmKeeps(game,lvl,lane,((st%16)+16)%16,m))return;
    if(t-last[lane]<0.09)return;
    if(game==='rebonds'&&out.length){
      /* une tuile par instant, et le temps de sauter : la caisse claire l'emporte */
      const p=out[out.length-1];
      if(t-p.t<0.12){if(t-p.t<0.05&&id==='tchak'&&p.id!=='tchak'){p.id=id;p.lane=lane;last[lane]=t;}return;}
    }
    out.push({t,lane,id,vel:2});last[lane]=t;
  });
  gmTwoHands(out);
  const beats=[],d=song.downbeats;
  for(let i=0;i+1<d.length;i++)for(let k=0;k<4;k++)beats.push({t:d[i]+(d[i+1]-d[i])*k/4,accent:k===0});
  const lastT=out.length?out[out.length-1].t:0;
  return {notes:out,backing:[],beats,barDur,dur:Math.min(song.dur,lastT+2.5),nLanes:lanes.length,start:out.length?Math.max(0,out[0].t-2*barDur):0,bars:gmSongBars(song)};
}
/* Les débuts de mesure d'un chant, plus la fin de la dernière. L'analyse se trompe parfois : un temps
   fort de trop est retiré, un oublié rebouché, et si elle n'a compté que deux temps par mesure, on
   prend un temps fort sur deux. Ainsi « mesure 12 » reste la douzième et une mesure a quatre temps. */
function gmSongBars(song){
  let d=(song.downbeats||[]).slice().sort((a,b)=>a-b);
  const nominal=240/song.bpm,median=l=>{const g=l.slice(1).map((x,i)=>x-l[i]).sort((a,b)=>a-b);return g[g.length>>1]||nominal;};
  if(d.length<2){const out=[];for(let t=d.length?d[0]:0;t<song.dur;t+=nominal)out.push(t);out.push(song.dur);return out;}
  const min=median(d)*0.6,kept=[d[0]];
  d.forEach(x=>{if(x-kept[kept.length-1]>=min)kept.push(x);});
  d=kept;
  if(median(d)*1.5<nominal)d=d.filter((x,i)=>i%2===0);
  if(d.length<2)return [d[0],song.dur];
  const med=median(d),out=[d[0]];
  for(let i=1;i<d.length;i++){
    const gap=d[i]-d[i-1],n=Math.max(1,Math.round(gap/med));
    for(let k=1;k<=n;k++)out.push(d[i-1]+gap*k/n);
  }
  return out;
}
const gmBarCount=song=>Math.max(1,gmSongBars(song).length-1);
const GM_SUB={facile:1,moyen:2,difficile:4};
/* Orbite : une note par temps ou par subdivision, posée sur la grille des mesures. Trop serrées
   pour un doigt (moins de 100 ms), les doubles croches restent des croches. */
function gmOrbitChart(bars,perBar,lvl,from,to){
  const durs=[];for(let i=from;i<to;i++)durs.push(bars[i+1]-bars[i]);
  const med=durs.slice().sort((a,b)=>a-b)[durs.length>>1]||1;
  let sub=GM_SUB[lvl]||1;if(sub===4&&med/(perBar*4)<0.1)sub=2;
  const notes=[];
  for(let i=from;i<to;i++){
    const n=perBar*sub,dt=(bars[i+1]-bars[i])/n;
    for(let k=0;k<n;k++)notes.push({t:bars[i]+k*dt,lane:0,id:k===0?'poum':k%sub===0?'tchak':'tss',vel:k%sub===0?2:1});
  }
  return {notes,spacing:med/(perBar*sub),sub,nLanes:1,perBar};
}
/* Écoute puis rejoue : le clic reste sur le premier passage et sur les trois premières manches, puis
   la dernière mesure du second passage se tait, puis tout ce second passage. */
function gmEchoCut(round,pass,bar,nBars){
  if(pass===0||round<3)return false;
  return round<6?bar===nBars-1:true;
}
/* Une manche : compte, motif entendu deux fois, compte, deux passages à reproduire, bilan. Les motifs
   les plus simples viennent d'abord. Sur « Peu », seul le rythme compte : une zone, un doigt.
   src : bars (débuts + fin), perBar, notes à reproduire, others (le reste de l'accompagnement). */
function gmEchoChart(src,lvl,total,keepClick,withSong,len,keepLanes){
  const bars=src.bars,nb=bars.length-1,inBar=(list,a,b)=>list.filter(n=>n.t>=a-0.02&&n.t<b-0.02);
  /* keepLanes (casque) : chaque note garde son pad, même au niveau facile */
  const one=lvl==='facile'&&!keepLanes,maxPer=lvl==='moyen'?10:14;
  const sig=(i,n)=>{const a=bars[i],L=bars[i+n]-a;return inBar(src.notes,a,bars[i+n]).map(x=>Math.round((x.t-a)/L*16)+':'+(one?0:x.lane)).join(',');};
  const fits=(i,n)=>{if(i+n>nb)return false;const c=inBar(src.notes,bars[i],bars[i+n]).length;return c>=2&&c<=maxPer*n;};
  const picks=[],seen=new Set();
  for(let r=0;r<total;r++){
    let n=len||(one||r<3?1:2),pick=-1,loose=-1;
    if(n>nb)n=1;
    const start=Math.floor(r*nb/total);
    for(let k=0;k<nb&&pick<0;k++){
      const i=(start+k)%nb;
      if(!fits(i,n))continue;
      if(loose<0)loose=i;
      if(!seen.has(sig(i,n)))pick=i;
    }
    if(pick<0)pick=loose;
    if(pick<0)continue;
    seen.add(sig(pick,n));
    picks.push({pick,n,c:inBar(src.notes,bars[pick],bars[pick+n]).length});
  }
  picks.sort((x,y)=>x.n-y.n||x.c-y.c);
  const rounds=[],notes=[],backing=[],beats=[],clips=[],GAP=2.4;
  let T=0;
  picks.forEach(({pick,n},idx)=>{
    const A=bars[pick],B=bars[pick+n],L=B-A,d0=bars[pick+1]-A;
    const barsAt=[];for(let j=0;j<=n;j++)barsAt.push(bars[pick+j]-A);
    const motif=inBar(src.notes,A,B).map(x=>({off:x.t-A,lane:one?0:x.lane,id:x.id,vel:x.vel}));
    const rest=inBar(src.others||[],A,B).map(x=>({off:x.t-A,id:x.id,vel:x.vel}));
    const click=(at,dur,mute)=>{for(let k=0;k<src.perBar;k++)beats.push({t:at+dur*k/src.perBar,accent:k===0,mute:!!mute});};
    const rd={t:T,n,L,barsAt,count:motif.length,passes:[],at:pick,motif};
    click(T,d0);T+=d0;
    rd.listen=T;
    for(let e=0;e<2;e++){
      clips.push({t:T,off:A,dur:L,vol:0.65});
      motif.forEach(x=>backing.push({t:T+x.off,id:x.id,vel:x.vel}));
      rest.forEach(x=>backing.push({t:T+x.off,id:x.id,vel:x.vel}));
      for(let j=0;j<n;j++)click(T+barsAt[j],barsAt[j+1]-barsAt[j]);
      T+=L;
    }
    rd.count2=T;click(T,d0);T+=d0;
    rd.play=T;
    for(let p=0;p<2;p++){
      const cuts=[];
      for(let j=0;j<n;j++){const cut=!keepClick&&gmEchoCut(idx,p,j,n);cuts.push(cut);click(T+barsAt[j],barsAt[j+1]-barsAt[j],cut);}
      rd.passes.push({t:T,cuts});
      if(withSong==='toujours'||(withSong==='premier'&&p===0))clips.push({t:T,off:A,dur:L,vol:0.5});
      motif.forEach(x=>notes.push({t:T+x.off,lane:x.lane,id:x.id,vel:x.vel,r:idx,p}));
      T+=L;
    }
    rd.end=T;T+=GAP;
    rounds.push(rd);
  });
  backing.sort((a,b)=>a.t-b.t);
  return {kind:'echo',notes,backing,beats,clips,rounds,bars:rounds.map(r=>r.t).concat(T),ckStep:1,ckUnit:'manche',
    barDur:rounds.length?rounds[0].L/rounds[0].n:2,dur:rounds.length?T-0.6:0,nLanes:one?1:2,winK:one?1.6:1.3,start:0,perBar:src.perBar};
}
/* Un passage qui tourne : les notes d'un tour, recopiées au fil de la partie (voir gmLoopFeed). */
function gmLoopChart(song,lvl,bar,len){
  const bars=gmSongBars(song),nb=bars.length-1,i=Math.max(0,Math.min(nb-1,bar)),j=Math.min(nb,i+len),A=bars[i],B=bars[j],L=B-A;
  let src=gmSongChart(song,'couloirs',lvl).notes.filter(n=>n.t>=A-0.03&&n.t<B-0.03);
  if(!gm.midi&&!gmWide())src=gmTwoThumbs(src,null,song);
  const beatSrc=[];for(let b=i;b<j;b++)for(let k=0;k<4;k++)beatSrc.push({t:bars[b]+(bars[b+1]-bars[b])*k/4,accent:k===0});
  return {kind:'loop',notes:[],backing:[],beats:[],src,beatSrc,A,B,L,barDur:L/(j-i),dur:Infinity,nLanes:GM_LANES.couloirs.length,start:A,bars:[],barFrom:i,barTo:j};
}
/* Décalage (toujours dans le même sens : un problème de calage) et régularité (qui varie d'un coup à
   l'autre : un problème de précision). Les deux se disent, pour savoir où chercher. */
function gmTiming(offs){
  const a=offs.slice().sort((x,y)=>x-y),med=a[a.length>>1],dev=a.map(x=>Math.abs(x-med)).sort((x,y)=>x-y),mad=dev[dev.length>>1]*1.48;
  const bias=Math.abs(med)>=15?'tu frappes en moyenne '+Math.abs(Math.round(med))+' ms '+(med<0?'trop tôt':'trop tard'):'ton décalage est faible ('+Math.round(med)+' ms)';
  const reg=mad<=25?'très régulier':mad<=45?'assez régulier':'irrégulier';
  return 'Justesse : '+bias+', et tu es '+reg+' (±'+Math.round(mad)+' ms)'+(Math.abs(med)>=30&&mad<=45?'. Touche « Régler le retard du son » pour corriger ce décalage':'');
}
/* Conseil par fût : « ta caisse claire est plutôt en avance » quand un fût frappé au moins 8 fois a un décalage net. */
const GM_LANE_NAME={poum:'grosse caisse',tchak:'caisse claire',tss:'charley',ding:'charley',tim:'tom'};
function gmLaneTip(sc){
  const L=GM_LANES[gm.game]||[];let best=null;
  Object.keys(sc.byLane||{}).forEach(k=>{
    const a=sc.byLane[k].slice().sort((x,y)=>x-y);if(a.length<8)return;
    const med=a[a.length>>1],name=GM_LANE_NAME[(L[k]&&L[k].ids[0])||''];
    if(name&&Math.abs(med)>=25&&(!best||Math.abs(med)>Math.abs(best.med)))best={med,name};
  });
  return best?' Conseil : ta '+best.name+' est plutôt '+(best.med<0?'en avance':'en retard')+' ('+Math.abs(Math.round(best.med))+' ms) : '+(best.med<0?'attends un tout petit peu avant de frapper.':'frappe un peu plus tôt, juste avant la ligne.'):'';
}
/* Mon coach : après une partie, quelques phrases qui disent ce qui était bien, UN point précis à travailler,
   si tu progresses sur ce chant, et quoi faire ensuite. Rien n'est inventé : chaque phrase vient des coups
   mesurés (note par note), et ne se dit que s'il y a assez de coups pour l'affirmer.
   o = {notes:[{t,id,res,at,auto,light}], bars:[instants des mesures], pct, bpm, extra, prev:[parties d'avant sur ce chant,
   la plus ancienne d'abord : {pct,bpm,d,wk}], loopable} → {lines:[{k,t}], loop:{bar,len}|null, wk:[mesure,longueur,%]|null} */
const CO_FUT={poum:['ta','grosse caisse'],tchak:['ta','caisse claire'],tss:['ton','charley'],tchaa:['ton','charley'],tim:['ton','tom aigu'],
  doum:['ton','tom médium'],toum:['ton','tom basse'],psch:['ta','crash'],ding:['ta','ride'],pchi:['ta','splash']};
const coFut=id=>CO_FUT[id]||['ce','pad'];
const coMed=a=>{const s=a.slice().sort((x,y)=>x-y);return s[s.length>>1];};
const coBars=(a,b)=>a===b?'la mesure '+a:'les mesures '+a+' à '+b;
const coCap=t=>t.charAt(0).toUpperCase()+t.slice(1);
function gmCoach(o){
  const hitK={perfect:1,good:1,approx:1};
  /* les notes jugées seulement (une partie arrêtée avant la fin ne compte que jusque-là) */
  const N=(o.notes||[]).filter(n=>!n.auto&&!n.light&&n.res);
  const out={lines:[],loop:null,wk:null};
  if(N.length<12){out.lines.push({k:'info',t:'Trop peu de notes jouées pour un vrai bilan : joue au moins une minute.'});const bt=coBatt(o);if(bt)out.lines.push({k:'batt',t:bt});return out;}
  const ok=n=>!!hitK[n.res],off=n=>(n.at-n.t)*1000;
  /* par fût */
  const fut={};N.forEach(n=>{const k=n.id==='tchaa'?'tss':n.id;const f=fut[k]||(fut[k]={id:k,n:0,h:0,offs:[]});f.n++;if(ok(n)){f.h++;f.offs.push(off(n));}});
  const F=Object.values(fut).filter(f=>f.n>=8),rate=f=>f.h/f.n,all=N.filter(ok).length/N.length;
  /* par passage de 2 mesures (1 si les mesures sont longues) */
  const B=(o.bars||[]).length>2?o.bars:null;let pass=null,clean=null,per=null;
  if(B){
    const nb=B.length-1,bi=t=>{let lo=0,hi=nb-1;while(lo<hi){const m=(lo+hi+1)>>1;if(B[m]<=t+0.03)lo=m;else hi=m-1;}return lo;};
    per=Array.from({length:nb},()=>({n:0,h:0,miss:{}}));
    N.forEach(n=>{const p=per[bi(n.t)];p.n++;if(ok(n))p.h++;else{const k=n.id==='tchaa'?'tss':n.id;p.miss[k]=(p.miss[k]||0)+1;}});
    const len=(B[1]-B[0])>3.2?1:2;
    for(let i=0;i+len<=nb;i++){
      let n=0,h=0;const miss={};for(let j=i;j<i+len;j++){n+=per[j].n;h+=per[j].h;for(const k in per[j].miss)miss[k]=(miss[k]||0)+per[j].miss[k];}
      if(n<4)continue;const r=h/n;
      if(!pass||r<pass.r-1e-9)pass={i,len,n,h,r,miss};
    }
    if(pass&&!(pass.n-pass.h>=3&&pass.r<=0.85&&pass.r<all-0.08))pass=null;
    /* le plus long passage presque sans faute (au moins 90 % dans chaque mesure jouée) */
    let s=-1,e=-1,best=null;
    for(let i=0;i<=nb;i++){
      if(i<nb&&per[i].n===0)continue; /* une mesure sans note ne coupe pas le passage */
      if(i<nb&&per[i].h/per[i].n>=0.9){if(s<0)s=i;e=i;}
      else if(s>=0){if(!best||e-s+1>best.l)best={s,l:e-s+1};s=-1;}
    }
    if(best&&best.l>=4)clean=best;
  }
  /* régularité et dérive du tempo (début contre fin) */
  const hits=N.filter(ok),offs=hits.map(off),med=offs.length?coMed(offs):0,mad=offs.length?coMed(offs.map(x=>Math.abs(x-med)))*1.48:99;
  const th=Math.floor(hits.length/3),drift=th>=8?coMed(hits.slice(-th).map(off))-coMed(hits.slice(0,th).map(off)):0;
  /* 1. ce qui était bien */
  const strong=F.filter(f=>rate(f)>=0.9).sort((a,b)=>b.n-a.n)[0];
  let good;
  if(clean)good=coCap(coBars(clean.s+1,clean.s+clean.l))+' presque sans faute, '+clean.l+' mesures d\'affilée.';
  else if(strong){const [a,w]=coFut(strong.id);good=a.charAt(0).toUpperCase()+a.slice(1)+' '+w+' : '+strong.h+' coups justes sur '+strong.n+'.';}
  else if(hits.length>=16&&mad<=30)good='Tes coups sont réguliers (±'+Math.round(mad)+' ms d\'un coup à l\'autre).';
  else if(all>=0.5)good='Tu as joué '+Math.round(all*100)+' % des notes : la base est là.';
  else good='Tu es allé jusqu\'au bout, et chaque partie compte.';
  out.lines.push({k:'bien',t:good});
  /* 2. UN point à travailler, le plus utile d'abord */
  let work=null;
  if(pass){
    const top=Object.entries(pass.miss).sort((a,b)=>b[1]-a[1])[0],m=pass.n-pass.h,[a,w]=top?coFut(top[0]):[];
    work=coCap(coBars(pass.i+1,pass.i+pass.len))+' : '+m+' coup'+(m>1?'s':'')+' manqué'+(m>1?'s':'')+' sur '+pass.n+(top&&top[1]*2>=m?', surtout '+a+' '+w:'')+'.';
    out.wk=[pass.i,pass.len,Math.round(pass.r*100)];if(o.loopable)out.loop={bar:pass.i,len:pass.len};
  }
  if(!work){const weak=F.filter(f=>rate(f)<0.7&&rate(f)<all-0.15).sort((a,b)=>rate(a)-rate(b))[0];
    if(weak){const [a,w]=coFut(weak.id);work=a.charAt(0).toUpperCase()+a.slice(1)+' '+w+' : seulement '+weak.h+' coups sur '+weak.n+'. Regarde ses notes un peu plus tôt.';}}
  if(!work&&Math.abs(drift)>=25)work=drift<0?'Tu accélères en cours de route : à la fin, tes coups arrivent '+Math.round(-drift)+' ms plus tôt qu\'au début. Garde le tempo du départ.'
    :'Tu ralentis en cours de route : à la fin, tes coups arrivent '+Math.round(drift)+' ms plus tard qu\'au début. Reste avec la musique.';
  if(!work){const bias=F.filter(f=>f.offs.length>=8).map(f=>({f,m:coMed(f.offs)})).filter(x=>Math.abs(x.m)>=25&&Math.abs(x.m-med)>=15).sort((a,b)=>Math.abs(b.m)-Math.abs(a.m))[0];
    if(bias){const [a,w]=coFut(bias.f.id);work=a.charAt(0).toUpperCase()+a.slice(1)+' '+w+' arrive '+(bias.m<0?'en avance':'en retard')+' ('+Math.abs(Math.round(bias.m))+' ms) alors que le reste est en place.';}}
  if(!work&&o.extra>=Math.max(6,N.length*0.15))work=o.extra+' coups en trop : ne frappe que les notes qui passent, même si tu sens le rythme.';
  if(!work&&hits.length>=16&&mad>45)work='Tes coups varient beaucoup (±'+Math.round(mad)+' ms) : joue un peu moins vite pour être plus régulier.';
  out.lines.push({k:'travail',t:work||'Rien de net à corriger cette fois : tu peux monter le tempo ou prendre plus de notes.'});
  /* 3. est-ce que je progresse ? */
  const P=(o.prev||[]).filter(x=>typeof x.pct==='number');
  if(!P.length)out.lines.push({k:'progres',t:'Première partie notée sur ce chant : la prochaine fois, je te dirai si tu progresses.'});
  else{
    const last=P[P.length-1],first=P[0],d=o.pct-last.pct;
    let t=(d>=3?'+'+d+' % depuis la dernière fois':d<=-3?d+' % par rapport à la dernière fois (ça arrive, ce n\'est qu\'une partie)':'Comme la dernière fois ('+last.pct+' %)');
    if(P.length>=2&&o.pct-first.pct>=5)t+='. Depuis ta première partie : '+first.pct+' % → '+o.pct+' %'+(o.bpm&&first.bpm&&o.bpm>first.bpm?', et plus vite ('+first.bpm+' → '+o.bpm+' BPM)':'');
    /* le passage qui coinçait la dernière fois */
    const wk=last.wk;
    if(wk&&per&&wk[0]+wk[1]<=per.length){let n=0,h=0;for(let j=wk[0];j<wk[0]+wk[1];j++){n+=per[j].n;h+=per[j].h;}
      if(n>=4){const r=Math.round(100*h/n);if(r-wk[2]>=10)t+='. Le passage qui coinçait ('+coBars(wk[0]+1,wk[0]+wk[1])+') : '+wk[2]+' % → '+r+' %';}}
    out.lines.push({k:'progres',t:t+'.'});
  }
  /* 3 bis. écran, VR ou vraie batterie : ce que l'un apporte à l'autre (seulement avec les parties gardées sur cet appareil) */
  const bt=coBatt(o);if(bt)out.lines.push({k:'batt',t:bt});
  /* 4. quoi faire ensuite */
  let next;
  if(out.loop)next='Travaille '+coBars(out.loop.bar+1,out.loop.bar+out.loop.len)+' en boucle 3 ou 4 fois, puis rejoue tout le chant.';
  else if(out.wk)next='Rejoue en pensant à ces mesures-là, un peu plus lentement s\'il le faut.';
  else if(o.pct>=90&&work)next='Rejoue en pensant à ce point-là, puis monte un peu le tempo.';
  else if(o.pct>=90)next='Tu es prêt pour plus : un peu plus vite, ou plus de notes.';
  else if(o.pct<60)next='Rejoue un peu plus lentement : la justesse d\'abord, la vitesse viendra.';
  else next='Rejoue en pensant seulement à ce point-là.';
  out.lines.push({k:'ensuite',t:next});
  return out;
}
/* o.src = avec quoi cette partie a été jouée ('batterie' : vraie batterie électronique ou micro ; 'vr' : baguettes du casque ;
   'ecran' : doigts ou clavier) ; o.cmp = {src: {best, last, n}} : les parties d'avant sur ce même chant (même nombre de notes),
   rangées par ce avec quoi elles ont été jouées. L'historique reste sur chaque appareil : on ne compare que ce qu'on a. */
const CO_SRC={ecran:'à l\'écran',vr:'en VR',batterie:'sur ta vraie batterie'};
function coBatt(o){
  const C=o.cmp||{},src=o.src,p=o.pct;
  if(!src)return '';
  if(src==='batterie'){
    const oth=['ecran','vr'].map(k=>C[k]&&{k,...C[k]}).filter(Boolean).sort((a,b)=>b.best-a.best)[0];
    if(!oth)return C.batterie?'':'Première partie de ce chant sur ta vraie batterie. Joue-le aussi à l\'écran ou en VR sur cet appareil : je te dirai ce qui passe de l\'un à l\'autre.';
    const w=CO_SRC[oth.k],d=p-oth.best;
    if(d>=-5)return p+' % ici, et '+oth.best+' % au mieux '+w+' : ce que tu as travaillé '+w+' passe sur la vraie batterie.';
    return p+' % ici contre '+oth.best+' % au mieux '+w+' : la tête connaît déjà le chant, les bras et les pieds rattrapent. '+(o.wk?'Reprends le passage ci-dessus sur la batterie.':'Rejoue-le un peu plus lentement sur la batterie.');
  }
  const b=C.batterie;
  if(b){
    if(p-b.best>=10)return 'Sur ta vraie batterie, ce chant est à '+b.best+' % au mieux, ici '+p+' % : il est prêt à passer sur la batterie, rejoue-le batterie branchée.';
    if(b.best>=p-5)return 'Sur ta vraie batterie, ce chant est à '+b.best+' % au mieux : la batterie suit, bravo.';
    return 'Sur ta vraie batterie, ce chant est à '+b.best+' % au mieux, ici '+p+' %.';
  }
  if(p<80)return '';
  return 'Tu le joues bien '+CO_SRC[src]+' : essaie-le sur ta vraie batterie'+(src==='vr'?' (branchée sur le casque, ou par l\'ordinateur avec le relais)':'')+', je comparerai les deux.';
}
const GM_CHEER=['Ça viendra ! On remet ça ?','Pas mal du tout !','Bien joué !','Tchak ! Quel groove !'];
/* Chants libres : de vraies chansons sous licence Creative Commons, extraits d'une minute tirés du jeu de
   données STAR Drums. Leur batterie est rejouée d'après une notation, donc les notes tombent exactement sur
   le son. Les fichiers sont dans chants/ : on ne les charge qu'au moment de jouer. */
const FREE_META=[{"id":"libre-1125484","title":"Freeway","artist":"Offenbach Project","bpm":80.0,"dur":60.0,"first":0.173,"bar":3.0,"n":19,"url":"http://www.jamendo.com/track/1125484","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-207517","title":"The Deceiver","artist":"Sean T Wright","bpm":91.5,"dur":60.0,"first":0.105,"bar":2.623,"n":22,"url":"http://www.jamendo.com/track/207517","lic":"by/3.0","licUrl":"http://creativecommons.org/licenses/by/3.0/"},{"id":"libre-1109741","title":"Dawn (Instrumental)","artist":"UletarnO","bpm":92.0,"dur":60.0,"first":0.056,"bar":2.6087,"n":22,"url":"http://www.jamendo.com/track/1109741","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-970364","title":"Nonostante le tue parole","artist":"Doppia Essenza","bpm":95.0,"dur":60.0,"first":0.154,"bar":2.5263,"n":23,"url":"http://www.jamendo.com/track/970364","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-1093728","title":"Through My Window","artist":"MoOt","bpm":96.0,"dur":60.0,"first":0.868,"bar":2.5,"n":23,"url":"http://www.jamendo.com/track/1093728","lic":"by/3.0","licUrl":"http://creativecommons.org/licenses/by/3.0/"},{"id":"libre-1192252","title":"Blameless","artist":"Yvalain","bpm":110.0,"dur":60.0,"first":0.532,"bar":2.1818,"n":27,"url":"http://www.jamendo.com/track/1192252","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-230805","title":"Drip Feeding","artist":"Sean T Wright","bpm":120.0,"dur":60.0,"first":0.639,"bar":2.0,"n":29,"url":"http://www.jamendo.com/track/230805","lic":"by/3.0","licUrl":"http://creativecommons.org/licenses/by/3.0/"},{"id":"libre-1349623","title":"In the groove","artist":"Index","bpm":125.0,"dur":60.0,"first":0.451,"bar":1.92,"n":31,"url":"http://www.jamendo.com/track/1349623","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-790452","title":"Six Twenty Nine","artist":"BOREA","bpm":128.0,"dur":60.0,"first":-0.015,"bar":1.875,"n":32,"url":"http://www.jamendo.com/track/790452","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-1049738","title":"Тінь (Shadow)","artist":"ТЕЛЬНЮК: Сестри (The Telnyuk Sisters)","bpm":136.0,"dur":60.0,"first":-0.007,"bar":1.7647,"n":34,"url":"http://www.jamendo.com/track/1049738","lic":"by-sa/3.0","licUrl":"http://creativecommons.org/licenses/by-sa/3.0/"},{"id":"libre-1093733","title":"I Feel Free","artist":"MoOt","bpm":138.0,"dur":60.0,"first":0.571,"bar":1.7391,"n":34,"url":"http://www.jamendo.com/track/1093733","lic":"by/3.0","licUrl":"http://creativecommons.org/licenses/by/3.0/"}];
const FREE_SONGS=FREE_META.map(m=>({id:m.id,title:m.title+' · '+m.artist,bpm:m.bpm,dur:m.dur,notes:[],free:m,
  downbeats:Array.from({length:m.n+1},(_,k)=>+(m.first+k*m.bar).toFixed(3))}));
const gmStars=p=>p>=95?3:p>=80?2:p>=60?1:0;
/* ---------- La carte du chant ----------
   Les fichiers de chant ne disent pas où sont l'intro, les couplets, le refrain et le pont : on les devine
   à partir de la batterie. Chaque mesure devient une empreinte (quel fût sur quelle double croche). Une partie
   commence là où l'empreinte change (souvent avec une crash, après un roulement), et dure de préférence
   4, 8 ou 16 mesures. Les parties qui se ressemblent forment une famille : la famille qui revient et tape
   le plus fort est le refrain, l'autre qui revient est le couplet, une partie unique vers la fin est le pont.
   Ce n'est qu'une estimation : l'élève peut renommer une partie ou déplacer une limite, et c'est gardé. */
const CM_KINDS=[['intro','Intro'],['couplet','Couplet'],['prerefrain','Pré-refrain'],['refrain','Refrain'],['pont','Pont'],['instru','Instrumental'],['calme','Sans batterie'],['fin','Fin']];
const CM_NAME=Object.fromEntries(CM_KINDS);
const CM_JOIN=0.3;
const CM_GROUP={poum:0,tchak:1,tss:2,tchaa:2,ding:5,pchi:4,psch:4,tim:3,doum:3,toum:3},CM_D=96;
function cmPrints(song,bars){
  const nb=bars.length-1,P=[],dens=new Array(nb).fill(0),crash=new Array(nb).fill(0),toms=new Array(nb).fill(0);
  for(let i=0;i<nb;i++)P.push(new Float32Array(CM_D));
  let k=0;
  for(const [t,,id] of song.notes){
    if(t<bars[0]-0.05)continue;
    while(k<nb-1&&bars[k+1]<=t+0.05)k++;
    if(t>=bars[nb]+0.05)break;
    const g=CM_GROUP[id];if(g==null)continue;
    const d=bars[k+1]-bars[k],s=Math.min(15,Math.max(0,Math.round((t-bars[k])/d*16)));
    /* une note juste avant la barre appartient à la mesure suivante (temps 1) */
    if(Math.round((t-bars[k])/d*16)>=16&&k<nb-1){P[k+1][g*16]=1;dens[k+1]++;if(g===4)crash[k+1]=1;continue;}
    P[k][g*16+s]=1;dens[k]++;
    if(g===4&&s<2)crash[k]=1;
    if(g===3)toms[k]++;
  }
  return {P,dens,crash,toms,nb};
}
function cmSim(a,b){let ab=0,aa=0,bb=0;for(let i=0;i<CM_D;i++){ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return aa&&bb?ab/Math.sqrt(aa*bb):(aa||bb?0:1);}
/* Découpe : programmation dynamique sur les débuts de parties. */
function cmSegment(F,from,to){
  const {P,dens,crash,toms}=F,n=to-from;if(n<=0)return [];
  if(n<=4)return [[from,to]];
  /* nouveauté : en quoi les 4 mesures après i diffèrent des 4 mesures avant */
  const nov=new Array(n).fill(0),W=4;
  for(let i=1;i<n;i++){
    let x=0,c=0;
    for(let a=Math.max(0,i-W);a<i;a++)for(let b=i;b<Math.min(n,i+W);b++){x+=cmSim(P[from+a],P[from+b]);c++;}
    let w=0,cw=0;
    for(let a=Math.max(0,i-W);a<i;a++)for(let b=a+1;b<i;b++){w+=cmSim(P[from+a],P[from+b]);cw++;}
    for(let a=i;a<Math.min(n,i+W);a++)for(let b=a+1;b<Math.min(n,i+W);b++){w+=cmSim(P[from+a],P[from+b]);cw++;}
    const inner=cw?w/cw:1,cross=c?x/c:1;
    nov[i]=Math.max(0,inner-cross);
  }
  const mx=Math.max(0.05,...nov);
  const med=dens.slice(from,to).sort((a,b)=>a-b)[n>>1]||1;
  const str=i=>{if(i===0)return 0;const g=from+i;
    const fill=toms[g-1]>=2||dens[g-1]>1.5*med&&dens[g-1]>dens[g]?1:0;
    const jump=Math.abs(dens[g]-dens[g-1])/Math.max(4,med);
    return 1.2*nov[i]/mx+0.7*crash[g]+0.5*fill+0.4*Math.min(1,jump);};
  const LEN={4:0.35,8:0.5,16:0.35,12:0,2:-0.5,6:-0.45};
  const best=new Array(n+1).fill(-Infinity),prev=new Array(n+1).fill(-1);best[0]=0;
  for(let z=1;z<=n;z++)for(let L=1;L<=Math.min(24,z);L++){
    const a=z-L;if(best[a]===-Infinity)continue;
    const lp=LEN[L]!=null?LEN[L]:L>16?-0.3:-0.9;
    const s=best[a]+str(a)-1.1+lp;
    if(s>best[z]){best[z]=s;prev[z]=a;}
  }
  const out=[];for(let z=n;z>0;z=prev[z])out.unshift([from+prev[z],from+z]);
  return out;
}
function cmEstimate(song,bars){
  const F=cmPrints(song,bars),{P,dens,crash,nb}=F;if(nb<1)return [];
  /* des tranches de mesures sans batterie (2 mesures vides ou plus) */
  const full=dens.map(d=>d>0),seg=[];
  let i=0;
  while(i<nb){
    let j=i;
    if(!full[i]){while(j<nb&&!full[j])j++;
      if(j-i>=2||i===0||j===nb){seg.push({a:i,z:j,calme:true});i=j;continue;}}
    j=i;while(j<nb&&(full[j]||(j+1<nb&&full[j+1]&&!full[j]&&j>i)))j++;
    cmSegment(F,i,j).forEach(([a,z])=>seg.push({a,z}));
    i=j;
  }
  /* familles de parties qui se ressemblent */
  const mean=s=>{const v=new Float32Array(CM_D);for(let b=s.a;b<s.z;b++)for(let k=0;k<CM_D;k++)v[k]+=P[b][k];return v;};
  const D=s=>{let t=0;for(let b=s.a;b<s.z;b++)t+=dens[b];return t/(s.z-s.a);};
  const fam=[];
  const grp=s=>{const g=[0,0,0,0,0,0];for(let b=s.a;b<s.z;b++)for(let k=0;k<CM_D;k++)g[k>>4]+=P[b][k];return g.map(x=>x/(s.z-s.a));};
  const dist=(x,y)=>{let d=0,t=0;for(let k=0;k<6;k++){d+=Math.abs(x.g[k]-y.g[k])*(k===4?2:1);t+=(x.g[k]+y.g[k])/2;}return d/Math.max(1,t)+0.6*(1-cmSim(x.v,y.v));};
  seg.forEach(s=>{if(s.calme)return;s.v=mean(s);s.d=D(s);s.g=grp(s);s.c=crash.slice(s.a,s.z).reduce((x,y)=>x+y,0)/(s.z-s.a);});
  const ds=seg.filter(s=>!s.calme);
  /* regroupement par moyenne des distances, jusqu'à un seuil */
  let C=ds.map(s=>[s]);
  const cd=(A,B)=>{let t=0;for(const x of A)for(const y of B)t+=dist(x,y);return t/(A.length*B.length);};
  for(;;){let bi=-1,bj=-1,bd=CM_JOIN;
    for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const d=cd(C[i],C[j]);if(d<bd){bd=d;bi=i;bj=j;}}
    if(bi<0)break;C[bi]=C[bi].concat(C[bj]);C.splice(bj,1);}
  C.forEach(m=>{m.sort((x,y)=>x.a-y.a);const f={m};fam.push(f);m.forEach(s=>{s.f=f;});});
  fam.forEach(f=>{f.d=f.m.reduce((t,s)=>t+s.d+6*s.c,0)/f.m.length;f.n=f.m.reduce((t,s)=>t+s.z-s.a,0);});
  const rep=fam.filter(f=>f.m.length>=2).sort((x,y)=>y.d-x.d);
  const drum=seg.filter(s=>!s.calme);
  let refr=rep[0]||null;
  if(!refr&&drum.length){const late=drum.slice().sort((x,y)=>(y.d+6*y.c)-(x.d+6*x.c))[0];refr=late.f;}
  const coup=rep.filter(f=>f!==refr).sort((x,y)=>x.m[0].a-y.m[0].a)[0]||null;
  /* une seule grande famille (batterie très régulière) : les parties qui tapent le plus fort sont le refrain */
  const E=s=>s.d+6*s.c,drumBars=drum.reduce((t,s)=>t+s.z-s.a,0);
  const hi=new Set();
  if(refr&&refr.m.length>=4&&refr.m.reduce((t,s)=>t+s.z-s.a,0)>0.5*drumBars){
    const e=refr.m.map(E).sort((x,y)=>x-y),med=(e[(e.length-1)>>1]+e[e.length>>1])/2;
    refr.m.forEach(s=>{if(E(s)>med)hi.add(s);});
    if(hi.size<2)hi.clear();
  }
  const isR=s=>s.f===refr&&(!hi.size||hi.has(s));
  const fr=drum.find(isR),firstR=fr?fr.a:nb,lastR=drum.filter(isR).map(s=>s.a).pop()||0;
  const uniq=drum.filter(s=>s.f.m.length<2&&s.a>firstR&&s!==drum[drum.length-1]);
  const pont=uniq.filter(s=>s.a>nb*0.4).sort((x,y)=>(y.z-y.a)-(x.z-x.a))[0]||null;
  seg.forEach((s,k)=>{
    if(s.calme){s.k=k===0?'intro':k===seg.length-1?'fin':'calme';return;}
    if(isR(s))s.k='refrain';
    else if(s.f===refr||s.f===coup)s.k='couplet';
    else if(s.f.m.length>=2)s.k=s.a>nb/2?'pont':'couplet';
    else if(s===drum[0]&&s.a<firstR&&(s.z-s.a<=8||!coup||s.a<coup.m[0].a))s.k='intro';
    else if(s===drum[drum.length-1]&&s.a>lastR)s.k='fin';
    else if(s===pont)s.k='pont';
    else if(s.z-s.a<=4&&seg[k+1]&&isR(seg[k+1]))s.k='prerefrain';
    else if(s.a<firstR&&s.z-s.a>=8)s.k='couplet';
    else s.k='instru';
  });
  /* deux parties voisines du même nom n'en font qu'une (16 mesures au plus), une mesure seule rejoint la précédente */
  const out=[];
  seg.forEach(s=>{const p=out[out.length-1];if(p&&(p.k===s.k&&s.z-p.a<=16||s.z-s.a<2&&s.k!=='calme'&&p.k!=='calme'))p.z=s.z;else out.push({a:s.a,z:s.z,k:s.k});});
  return out;
}
/* Numéros : Couplet 1, Couplet 2… (seulement pour les parties qui reviennent) */
function cmLabels(parts){
  const tot={},n={};parts.forEach(p=>{tot[p.k]=(tot[p.k]||0)+1;});
  return parts.map(p=>{n[p.k]=(n[p.k]||0)+1;return (CM_NAME[p.k]||'Partie')+(tot[p.k]>1&&p.k!=='calme'?' '+n[p.k]:'');});
}
//#pure-end

const TAB_NAMES=['accueil','jeux','parcours','mains','indep','pratique','mots','rythme','ecoute','reglages'];
/* Un seul niveau : cinq pages dans la barre du bas, les autres exercices s'ouvrent depuis l'Accueil avec « Retour ». */
const TAB_MAIN=['accueil','parcours','jeux','rythme','reglages'];
let tabFrom='accueil';
const TAB_TITLE={accueil:'Accueil',jeux:'Jeux',parcours:'Parcours',mains:'Mes deux mains',indep:'Indépendance',pratique:"M'entraîner",mots:'Les mots du rythme',rythme:'Rythme',ecoute:'Écouter',reglages:'Réglages'};
const $=(s,r=document)=>r.querySelector(s);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
const M=()=>METERS[state.meter];
const STORE_KEY='poumtchak.v2';
let dict=defaultEntries();
const W=id=>singleWord(dict,id);
const state={bpm:100,meter:'44',swing:false,click:true,solf:'kodaly',brush:2,bars:[emptyGrid(METERS['44'])],bar:0,
  ramp:{on:false,add:2,every:4},sil:{on:false,every:4},sound:'synth',tab:'rythme',kvl:{layout:'kit',mine:null,mode:'libre',off:0,micOff:0,midiOff:0},
  pattern:null,playing:false,song:false,live:false,mute:false};
const G=()=>state.bars[state.bar];
const MAXBARS=999;
const VEL={1:0.34,2:1,3:1.28};

/* ---------- Mémoire locale ---------- */
let saveTimer=null;
function saveStore(){
  if(window.__bkDone)return; // une sauvegarde vient d'être restaurée : ne pas l'écraser avant le redémarrage
  try{
    const m=M();
    localStorage.setItem(STORE_KEY,JSON.stringify({v:3,wv:WORDS_V,entries:dict,bpm:state.bpm,meter:state.meter,swing:state.swing,
      click:state.click,solf:state.solf,pattern:state.pattern,brush:state.brush,ramp:state.ramp,sil:state.sil,sound:state.sound,tab:state.tab,kvl:state.kvl,
      grooves,cal,bars:state.bars.map(g=>packGrid(g,m))}));
  }catch(e){}
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(saveStore,250);}
/* Ne rien perdre si la page se ferme pendant l'attente. */
function flushSave(){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;saveStore();}}
window.addEventListener('pagehide',flushSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave();});
function loadStore(){
  let s=null;
  try{s=JSON.parse(localStorage.getItem(STORE_KEY)||'null');}catch(e){}
  if(!s||typeof s!=='object')return false;
  const d=sanitizeDict(s);
  if(d){
    if(s.wv===WORDS_V)dict=d;else{dict=migrateWords(d);save();}
    /* un dictionnaire gardé avant l'arrivée du tom aigu : on lui donne son mot */
    if(!dict.some(e=>keyOf(e.ids)==='tim')&&!dict.some(e=>e.w==='tim'))dict.push({w:'tim',ids:['tim'],src:'Tom aigu'});
    if(!dict.some(e=>keyOf(e.ids)==='ding')&&!dict.some(e=>e.w==='ding'))dict.push({w:'ding',ids:['ding'],src:'Le son de la ride'});
    if(!dict.some(e=>keyOf(e.ids)==='pchi')&&!dict.some(e=>e.w==='pchi'))dict.push({w:'pchi',ids:['pchi'],src:'La splash : une crash courte'});
  }
  if(typeof s.bpm==='number')state.bpm=Math.max(40,Math.min(220,Math.round(s.bpm)));
  if(METERS[s.meter])state.meter=s.meter;
  state.swing=!!s.swing&&METERS[state.meter].perBeat===4;
  state.click=s.click!==false;
  if(s.solf==='kodaly'||s.solf==='takadimi'||s.solf==='konnakol')state.solf=s.solf;
  state.pattern=PATTERNS.some(p=>p.id===s.pattern)?s.pattern:null;
  if([1,2,3].includes(s.brush))state.brush=s.brush;
  if(SOUNDS[s.sound])state.sound=s.sound;
  if(TAB_NAMES.includes(s.tab))state.tab=s.tab;
  if(s.kvl&&typeof s.kvl==='object'){
    if(['kit','chute','utiles'].includes(s.kvl.layout))state.kvl.layout=s.kvl.layout;
    if(typeof s.kvl.off==='number')state.kvl.off=Math.max(-200,Math.min(400,Math.round(s.kvl.off)));
    if(typeof s.kvl.midiOff==='number')state.kvl.midiOff=Math.max(-200,Math.min(500,Math.round(s.kvl.midiOff)));
    if(typeof s.kvl.micOff==='number')state.kvl.micOff=Math.max(-200,Math.min(500,Math.round(s.kvl.micOff)));
    state.kvl.mine=Array.isArray(s.kvl.mine)?s.kvl.mine.filter(id=>DRUMS.some(d=>d.id===id)):null;
  }
  if(s.ramp&&typeof s.ramp==='object'){
    state.ramp.on=!!s.ramp.on;
    if([1,2,5].includes(s.ramp.add))state.ramp.add=s.ramp.add;
    if([1,2,4,8].includes(s.ramp.every))state.ramp.every=s.ramp.every;
  }
  if(s.sil&&typeof s.sil==='object'){
    state.sil.on=!!s.sil.on;
    if([2,4,8].includes(s.sil.every))state.sil.every=s.sil.every;
  }
  if(Array.isArray(s.grooves))grooves=sanitizeGrooves(s.grooves);
  cal=sanitizeCal(s.cal);calRecalc();
  const m=METERS[state.meter];const old=s.v!==3;
  let bars=null;
  if(Array.isArray(s.bars)){
    const out=s.bars.map(o=>typeof o==='string'?unpackGrid(o,m):gridFromStr(o,m,old)).filter(Boolean);
    if(out.length===s.bars.length&&out.length)bars=out;
  }else if(s.grid){const g=gridFromStr(s.grid,m,true);if(g)bars=[g];}
  if(bars){state.bars=bars.slice(0,MAXBARS);state.bar=0;}
  return !!bars;
}

/* ---------- Son ---------- */
let ctx=null,master=null,noiseBuf=null;
/* iPhone : le son Web Audio se coupe avec l'interrupteur silencieux et dans certains
   navigateurs intégrés. On demande la catégorie « lecture » et on relance le son au toucher. */
let silentEl=null;
function unlockAudio(){
  try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch(e){}
  if(silentEl||(navigator.audioSession))return;
  try{
    const n=800,b=new Uint8Array(44+n),dv=new DataView(b.buffer);
    const w=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};
    w(0,'RIFF');dv.setUint32(4,36+n,true);w(8,'WAVEfmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);
    dv.setUint32(24,8000,true);dv.setUint32(28,8000,true);dv.setUint16(32,1,true);dv.setUint16(34,8,true);w(36,'data');dv.setUint32(40,n,true);
    for(let i=0;i<n;i++)b[44+i]=128;
    silentEl=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));
    silentEl.loop=true;silentEl.setAttribute('playsinline','');
    const p=silentEl.play();if(p&&p.catch)p.catch(()=>{});
  }catch(e){}
}
/* Volume général (0 à 100), gardé : il règle tout le son de l'appli */
const VOL_KEY='poumtchak.volume';
function volGet(){const v=parseFloat(localStorage.getItem(VOL_KEY));return isFinite(v)?Math.max(0,Math.min(1,v/100)):1;}
function volSet(p){p=Math.max(0,Math.min(100,Math.round(p)));try{localStorage.setItem(VOL_KEY,String(p));}catch(e){}if(typeof master!=='undefined'&&master&&ctx)try{master.gain.setTargetAtTime(0.7*p/100,ctx.currentTime,0.02);}catch(e){}volShow();}
function volShow(){const p=Math.round(volGet()*100);document.querySelectorAll('[data-vol]').forEach(i=>{if(document.activeElement!==i)i.value=String(p);i.setAttribute('aria-valuetext',p+' %');});}
document.addEventListener('input',e=>{if(e.target&&e.target.matches&&e.target.matches('[data-vol]'))volSet(+e.target.value);});
volShow();
/* en pause (jeu, Mains, Rythme), le son reste figé exprès : un clic ailleurs ne le relance pas */
var audioHold=false;
document.addEventListener('pointerdown',()=>{if(audioHold||(typeof gm!=='undefined'&&gm.arr))return;if(ctx&&ctx.state!=='running'&&ctx.state!=='closed')ctx.resume();},true);
/* iPhone : le son peut rester bloqué (« interrompu ») après un appel, une autre appli ou un long
   décodage. On le relance, et s'il ne repart pas, on en recrée un. */
function audioReset(){
  try{if(ctx)ctx.close();}catch(e){}
  ctx=null;master=null;
  const c=ensureAudio();
  /* les sons déjà décodés appartenaient à l'ancien son : sur iPhone ils ne sonnent plus, on les refait */
  if(typeof gmFreeBufs!=='undefined')Object.keys(gmFreeBufs).forEach(k=>delete gmFreeBufs[k]);
  if(kitBufs){kitBufs=null;kitState='';if(SAMPLED[state.sound])setSound(state.sound,true);}
  return c;
}
/* Bluetooth, iPhone : le son peut mettre plus d'une seconde à démarrer, on attend 2,5 s avant de conclure */
function audioWatch(started,onStuck){
  if(!ctx)return;
  const t0=ctx.currentTime;
  setTimeout(()=>{if(started()&&ctx&&ctx.currentTime-t0<0.15){if(ctx.state!=='running')ctx.resume().catch(()=>{});}},900);
  setTimeout(()=>{if(started()&&ctx&&ctx.currentTime-t0<0.3)onStuck();},2500);
}
function ensureAudio(){
  unlockAudio();
  if(ctx&&ctx.state==='closed')ctx=null;
  if(ctx){if(ctx.state!=='running'&&!audioHold)ctx.resume().catch(()=>{});return ctx;}
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return null;
  try{ctx=new AC({latencyHint:'interactive'});}catch(e){
    try{ctx=new AC();}catch(e2){ctx=null;return null;}
  }
  const comp=ctx.createDynamicsCompressor();
  master=ctx.createGain();master.gain.value=0.7*volGet();
  master.connect(comp);comp.connect(ctx.destination);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const d=noiseBuf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  if(ctx.state==='suspended')ctx.resume();
  return ctx;
}
function envl(g,t,peak,decay){
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(peak,t+0.004);
  g.gain.exponentialRampToValueAtTime(0.0001,t+decay);
}
function tone(t,f0,f1,dur,peak,type){
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||'sine';
  o.frequency.setValueAtTime(f0,t);
  o.frequency.exponentialRampToValueAtTime(f1,t+Math.min(dur*0.4,0.15));
  envl(g,t,peak,dur);
  o.connect(g);g.connect(master);
  o.start(t);o.stop(t+dur+0.05);
}
function noise(t,dur,peak,opt){
  opt=opt||{};
  const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;
  let node=s;
  if(opt.hp){const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=opt.hp;node.connect(f);node=f;}
  if(opt.bp){const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=opt.bp;f.Q.value=opt.q||1;node.connect(f);node=f;}
  const g=ctx.createGain();envl(g,t,peak,dur);
  node.connect(g);g.connect(master);
  s.start(t,Math.random()*0.5);s.stop(t+dur+0.05);
}
/* Deux voix possibles : la synthèse, qui ne pèse rien, ou les échantillons
   d'une vraie batterie, décodés une fois puis gardés en mémoire. */
/* les sons (Swirly et Unruly Drums) sont naturels, avec peu de compression : les fûts sont montés, les cymbales baissées */
const SGAIN={poum:1.7,tchak:1.9,tim:1.5,doum:1.6,toum:1.9,tss:0.5,tchaa:0.5,psch:0.85,ding:0.45,pchi:0.8};
let kitBufs=null,kitState='';
function loadKit(done){
  if(kitBufs||kitState==='load')return;
  const data=window.__KIT;
  if(!data||!ensureAudio()){kitState='fail';if(done)done(false);return;}
  kitState='load';
  /* s'il manque le tom aigu, celui du tom médium joué plus aigu (voir sampleVoice) ; s'il manque la ride, la synthèse (voir voice).
     S'il manque la splash, la synthèse (une crash courte et brillante). */
  const list=IDS.filter(id=>!LATE.has(id)||data[id]).concat(Object.keys(data).filter(k=>/_[jr]$/.test(k)));
  const out={};let left=list.length,bad=false;
  const fin=()=>{
    if(--left)return;
    if(bad&&!Object.keys(out).length){kitState='fail';if(done)done(false);return;}
    kitBufs=out;kitState='ok';loadZones();if(done)done(true);
  };
  list.forEach(id=>{
    const b64=data[id];
    if(!b64){bad=true;fin();return;}
    let buf;
    try{
      const bin=atob(b64);const u=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      buf=u.buffer;
    }catch(e){bad=true;fin();return;}
    ctx.decodeAudioData(buf,b=>{out[id]=b;fin();},()=>{bad=true;fin();});
  });
}
/* Les batteries Rock et Jazz jouent aussi des sons enregistrés, choisis pour leur style :
   Rock = grosse caisse plus sale, caisse claire en rimshot (cercle et peau ensemble), toms plus graves, cymbales fortes ;
   Jazz = grosse caisse douce, balais sur la caisse claire, le charley et la ride, toms accordés haut, crash discrète.
   b : autre échantillon (Unruly Drums, CC0), r : vitesse de lecture (plus aigu au-dessus de 1), g : volume en plus. */
const SAMPLED={kit:1,rock:1,jazz:1};
const STYLE={
  rock:{poum:{b:'poum_r',g:1.1},tchak:{b:'tchak_r',g:1.1},tim:{r:0.92,g:1.1},doum:{r:0.9,g:1.1},toum:{r:0.88,g:1.1},tss:{g:1.1},tchaa:{g:1.1},psch:{g:1.2},pchi:{g:1.15},ding:{g:1.1}},
  jazz:{poum:{b:'poum_j',g:0.75},tchak:{b:'tchak_j',g:0.55},tss:{b:'tss_j',g:0.8},tchaa:{b:'tchaa_j',g:0.9},ding:{b:'ding_j',g:1.8},
        tim:{r:1.18,g:0.7},doum:{r:1.18,g:0.7},toum:{r:1.15,g:0.7},psch:{g:0.6},pchi:{g:0.6}}
};
function sampleVoice(id,t,k){
  const o=(STYLE[state.sound]||{})[id]||{};
  const up=id==='tim'&&!kitBufs.tim,b=(o.b&&kitBufs[o.b])||(up?kitBufs.doum:kitBufs[id]);
  const s=ctx.createBufferSource();s.buffer=b;
  s.playbackRate.value=(up?1.3:1)*(o.r||1);
  const g=ctx.createGain();g.gain.value=Math.min(1.5,k)*SGAIN[id]*(o.g||1);
  /* un coup doux sonne aussi plus sourd, pas seulement moins fort ; un coup normal ou fort garde l'échantillon tel quel */
  if(k<0.9){
    const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=0.5;
    f.frequency.value=BRIGHT_LO*Math.pow(BRIGHT_HI/BRIGHT_LO,Math.max(0,(k-0.15)/0.75));
    s.connect(f);f.connect(g);
  }else s.connect(g);
  g.connect(master);
  s.start(t);
  return true;
}
const BRIGHT_LO=1800,BRIGHT_HI=16000;
/* Des bruits doux, pour jouer sans bruit de batterie (mode Mains) : brefs, ronds, jamais agressifs. */
const SOFT={
  tap:'Tap doux',bois:'Bois doux',pop:'Pop',bulle:'Bulle',brosse:'Brosse',cloche:'Clochette',souffle:'Souffle'
};
function softVoice(id,t,k){
  const T=(f0,f1,dur,peak,type)=>tone(t,f0,f1,dur,peak*k,type);
  const N=(dur,peak,opt)=>noise(t,dur,peak*k,opt);
  switch(id){
    case 'tap':    T(420,300,0.1,0.32);N(0.03,0.06,{bp:1500,q:0.8});return;
    case 'bois':   T(760,720,0.14,0.28);T(1140,1100,0.07,0.1);return;
    case 'pop':    T(260,110,0.12,0.4);return;
    case 'bulle':  T(330,780,0.13,0.28);return;
    case 'brosse': N(0.14,0.2,{bp:3200,q:0.5});return;
    case 'cloche': T(1320,1320,0.6,0.16);T(1980,1980,0.4,0.07);T(3300,3300,0.2,0.03);return;
    case 'souffle':N(0.22,0.14,{bp:2200,q:0.4});return;
  }
}
/* ---------- Zones de frappe ----------
   Un pad sonne autrement selon l'endroit où tombe la baguette. Prototype : la ride (corps, cloche au centre, bord).
   Seul le son change : le coup compte toujours pour le pad. La zone voyage avec le coup (voice(id,t,vel,zone)),
   donnée par la batterie électronique (une note par zone), l'écran (où le doigt touche) ou le casque (où la baguette tombe).
   Sons : Unruly Drums (CC0), 3 forces × 2 prises par zone, chargés à la demande depuis sons/zones/. */
const ZONES={ding:['corps','cloche','bord']};
const ZONE_DIR={ding:'ride'};
const ZGAIN={ding:0.45};
let zoneBufs=null,zoneState='';
const zoneTurn={};
function loadZones(){
  if(zoneState||!ctx||typeof fetch!=='function')return;
  zoneState='load';
  const out={},jobs=[];
  for(const id in ZONES)for(const z of ZONES[id])for(const v of [1,2,3])for(const pr of ['a','b']){
    const f='sons/zones/'+ZONE_DIR[id]+'/'+ZONE_DIR[id]+'-'+z+'-v'+v+'-'+pr+'.mp3';
    jobs.push(fetch(f).then(r=>r.ok?r.arrayBuffer():Promise.reject())
      .then(a=>new Promise((ok,ko)=>ctx.decodeAudioData(a,ok,ko)))
      .then(b=>{out[id+'.'+z+'.'+v+pr]=b;}).catch(()=>{}));
  }
  Promise.all(jobs).then(()=>{zoneBufs=out;zoneState=Object.keys(out).length?'ok':'fail';});
}
/* la force choisit la couche (doux, moyen, fort) ; les deux prises alternent, pour éviter l'effet mitraillette */
function zoneVoice(id,zone,t,k){
  if(!zoneBufs){loadZones();return false;}
  const v=k<0.55?1:k<0.95?2:3,n=zoneTurn[id]=(zoneTurn[id]||0)+1;
  const b=zoneBufs[id+'.'+zone+'.'+v+(n%2?'a':'b')]||zoneBufs[id+'.'+zone+'.'+v+'a'];
  if(!b)return false;
  const o=(STYLE[state.sound]||{})[id]||{};
  const s=ctx.createBufferSource();s.buffer=b;
  const g=ctx.createGain();g.gain.value=ZGAIN[id]*(o.g||1)*(0.8+0.2*Math.min(1.3,k));
  s.connect(g);g.connect(master);s.start(t);
  return true;
}
window.__zones={get state(){return zoneState;},get count(){return zoneBufs?Object.keys(zoneBufs).length:0;},last:null};
/* Un coup = un descripteur {pad, t, vel, zone, src} : tout ce qu'il faut pour choisir le son, sans état gardé entre deux coups.
   voice(id,t,vel,zone) reste le raccourci de tous les appels. */
function voice(id,t,vel,zone){playHit({pad:id,t,vel,zone});}
function playHit(h){
  if(!ctx)return;
  const id=h.pad,t=h.t==null?ctx.currentTime:h.t,k=h.vel==null?1:h.vel;
  if(SOFT[id]){softVoice(id,t,k);return;}
  const zone=h.zone&&ZONES[id]&&ZONES[id].includes(h.zone)?h.zone:null;
  if(zone)window.__zones.last={id,zone,k};
  /* le charley : un coup fermé étouffe le charley ouvert qui sonne encore, comme le vrai */
  if(id==='tss')hhChoke(t);
  const m=master;
  if(id==='tchaa'){const bus=ctx.createGain();bus.connect(m);master=bus;hhOpen.push({bus,t,c:ctx});}
  try{
    if(SAMPLED[state.sound]&&kitBufs&&(kitBufs[id]||id==='tim'&&kitBufs.doum)){
      /* les balais du jazz gardent leur son ; la cloche et le bord n'existent qu'en baguette */
      if(zone&&state.sound!=='jazz'&&zoneVoice(id,zone,t,k))return;
      sampleVoice(id,t,k);
      return;
    }
    synthVoice(id,t,k);
  }finally{master=m;}
}
/* ---------- Pédale du charley ----------
   Les charleys ouverts qui sonnent encore, chacun sur son propre volume, pour pouvoir les couper.
   La pédale qui se ferme (note 44 de la batterie) ou un coup fermé les coupe en 20 ms environ. */
let hhOpen=[];
function hhChoke(t){
  if(!hhOpen.length)return;
  const keep=[];
  for(const o of hhOpen){
    if(o.c!==ctx)continue;
    if(o.t>=t-0.001){keep.push(o);continue;}
    if(t-o.t<4){o.bus.gain.setValueAtTime(1,t);o.bus.gain.setTargetAtTime(0,t,0.02);}
  }
  hhOpen=keep;
}
/* le « tchik » du pied qui ferme le charley : un son enregistré (Unruly Drums, CC0) chargé à la demande, sinon un souffle bref */
let chickBuf=null,chickState='';
function chickVoice(t,k){
  if(!ctx)return;
  hhChoke(t);
  if(SAMPLED[state.sound]){
    if(chickBuf){
      const s=ctx.createBufferSource();s.buffer=chickBuf;
      const g=ctx.createGain();g.gain.value=0.55*Math.min(1.3,k);
      s.connect(g);g.connect(master);s.start(t);return;
    }
    if(!chickState&&typeof fetch==='function'){
      chickState='load';const c=ctx;
      fetch('sons/charley-pied.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject())
        .then(a=>new Promise((ok,ko)=>c.decodeAudioData(a,ok,ko))).then(b=>{chickBuf=b;chickState='ok';}).catch(()=>{chickState='fail';});
    }
  }
  noise(t,0.045,0.22*k,{bp:7500,q:1.4});
}
/* L'état de la pédale, lu sur la batterie : nombre de fermetures et dernière valeur du contrôleur 4 (0-127).
   Le sens du contrôleur 4 change d'une batterie à l'autre : il est gardé pour le réglage à venir, il ne pilote encore rien. */
window.__hh={close:0,cc4:null,get open(){return hhOpen.length;}};
const HH_PEDAL=44;
function hhPedalMsg(e){
  const d=e.data;if(!d||d.length<3)return;
  const st=d[0]&0xf0;
  if(st===0xb0&&d[1]===4){window.__hh.cc4=d[2];return;}
  if(st===0x90&&d[1]===HH_PEDAL&&d[2]){window.__hh.close++;if(ctx)hhChoke(ctx.currentTime);}
}
/* pour les tests : rend un son hors ligne (3 s) et donne sa crête et sa force par tranche de 0,25 s */
window.__voiceRender=(id,sound,zone,vel)=>window.__hitsRender([{pad:id,t:0,vel:vel==null?1:vel,zone}],sound);
/* plusieurs coups à la suite, rendus hors ligne : {pad,t,vel,zone}, ou {pad:'chick',t} pour la pédale du charley */
window.__hitsRender=async(hits,sound)=>{
  if(!ensureAudio())return null;
  const keep=[ctx,master,noiseBuf,state.sound];
  const sr=44100,oc=new OfflineAudioContext(1,sr*3,sr);
  ctx=oc;master=oc.createGain();master.gain.value=0.7;master.connect(oc.destination);
  noiseBuf=oc.createBuffer(1,sr,sr);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  if(sound)state.sound=sound;
  const open=hhOpen;hhOpen=[];
  try{for(const h of hits){if(h.pad==='chick')chickVoice(h.t,h.vel==null?1:h.vel);else playHit(h);}}finally{hhOpen=open;}
  const buf=await oc.startRendering();
  [ctx,master,noiseBuf,state.sound]=keep;
  const x=buf.getChannelData(0);let peak=0;const env=[];
  for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]));
  for(let i=0;i<12;i++){let q=0;for(let j=i*sr/4;j<(i+1)*sr/4;j++)q+=x[j]*x[j];env.push(Math.round(1000*Math.sqrt(q/(sr/4)))/1000);}
  /* brillance : part des aigus sur la première demi-seconde (énergie de la différence d'un échantillon à l'autre) */
  let e=0,dd=0;for(let i=1;i<sr/2;i++){e+=x[i]*x[i];const v=x[i]-x[i-1];dd+=v*v;}
  return {peak,env,bright:e?dd/e:0};
};
/* Les kits de sons : la batterie enregistrée, et des batteries de synthèse de styles différents. */
const SOUNDS={synth:'Synthé',kit:'Batterie',rock:'Rock',jazz:'Jazz',electro:'Électro'};
/* Les kits gagnés avec les récompenses (voir « Récompenses ») : en plus des cinq de base, jamais à leur place. */
const RW_SOUNDS={percus:'Percus',gospel:'Gospel',bit8:'8-bit',lofi:'Lo-fi'};
function rwSoundsAdd(){let g={};try{g=JSON.parse(localStorage.getItem('poumtchak.recompenses')||'{}').got||{};}catch(e){}
  for(const k in RW_SOUNDS)if(g['son-'+k])SOUNDS[k]=RW_SOUNDS[k];}
rwSoundsAdd();
function synthVoice(id,t,k){
  const T=(f0,f1,dur,peak,type)=>tone(t,f0,f1,dur,peak*k,type);
  const N=(dur,peak,opt)=>noise(t,dur,peak*k,opt);
  const st=state.sound;
  if(st==='rock')switch(id){ /* grosse caisse ronde, caisse claire qui claque, toms graves, cymbales longues */
    case 'poum':  T(120,40,0.55,1.15);N(0.02,0.4,{bp:3500,q:0.9});return;
    case 'toum':  T(100,55,0.75,0.95);N(0.035,0.2,{bp:600,q:0.8});return;
    case 'doum':  T(165,90,0.55,0.9);N(0.035,0.2,{bp:1000,q:0.8});return;
    case 'tim':   T(220,125,0.45,0.85);N(0.03,0.2,{bp:1400,q:0.8});return;
    case 'tchak': N(0.28,0.85,{bp:1800,q:0.5});N(0.12,0.45,{hp:4000});T(200,150,0.15,0.6,'triangle');return;
    case 'tss':   N(0.07,0.5,{hp:7000});return;
    case 'tchaa': N(0.6,0.42,{hp:6000});return;
    case 'psch':  crashSynth(t,k,2.2,1,1);return;
    case 'ding':  rideSynth(t,k,1.8,1,1);return;
    case 'pchi':  crashSynth(t,k,1.0,0.85,1.35);return;
  }
  if(st==='jazz')switch(id){ /* petite grosse caisse, caisse claire aux balais, toms accordés haut, cymbales douces */
    case 'poum':  T(95,58,0.35,0.7);return;
    case 'toum':  T(170,120,0.8,0.7);N(0.03,0.08,{bp:900,q:0.8});return;
    case 'doum':  T(255,185,0.7,0.7);N(0.03,0.08,{bp:1400,q:0.8});return;
    case 'tim':   T(335,250,0.6,0.65);N(0.03,0.08,{bp:1900,q:0.8});return;
    case 'tchak': N(0.16,0.5,{bp:3200,q:0.4});T(260,220,0.08,0.22,'triangle');return;
    case 'tss':   N(0.05,0.3,{hp:9000});T(5200,5200,0.05,0.04);return;
    case 'tchaa': N(0.9,0.26,{bp:6200,q:2});T(4300,4300,0.6,0.03);return;
    case 'psch':  crashSynth(t,k,2.8,0.75,0.9);return;
    case 'ding':  rideSynth(t,k,2.4,0.7,0.9);return;
    case 'pchi':  crashSynth(t,k,1.2,0.65,1.2);return;
  }
  if(st==='percus')switch(id){ /* djembé, cajón, shaker, cloche : la batterie à mains */
    case 'poum':  T(95,62,0.32,1.1);N(0.015,0.25,{bp:900,q:1});return;
    case 'toum':  T(150,130,0.35,0.85);N(0.02,0.3,{bp:1800,q:1.2});return;
    case 'doum':  T(210,185,0.3,0.85);N(0.02,0.3,{bp:2400,q:1.2});return;
    case 'tim':   T(290,260,0.25,0.8);N(0.02,0.3,{bp:3000,q:1.2});return;
    case 'tchak': N(0.12,0.85,{bp:2600,q:0.7});T(320,190,0.06,0.4,'triangle');return;
    case 'tss':   N(0.08,0.32,{bp:7500,q:1.4});return;
    case 'tchaa': N(0.22,0.3,{bp:6500,q:1.2});noise(t+0.07,0.12,0.2*k,{bp:7000,q:1.2});return;
    case 'psch':  N(0.5,0.4,{hp:5000});T(1320,1320,0.4,0.05);T(1760,1760,0.35,0.04);return;
    case 'ding':  T(800,800,0.22,0.28,'square');T(540,540,0.25,0.22,'square');return;
    case 'pchi':  N(0.28,0.42,{hp:6500});T(2900,2900,0.2,0.05);return;
  }
  if(st==='gospel')switch(id){ /* grosse caisse ample, claquement de mains sur la caisse claire, cymbales qui brillent */
    case 'poum':  T(110,38,0.7,1.2);N(0.02,0.35,{bp:3000,q:0.8});return;
    case 'toum':  T(95,52,0.9,1.0);N(0.035,0.2,{bp:550,q:0.8});return;
    case 'doum':  T(150,82,0.7,0.95);N(0.035,0.2,{bp:900,q:0.8});return;
    case 'tim':   T(205,115,0.55,0.9);N(0.03,0.2,{bp:1300,q:0.8});return;
    case 'tchak': [0,0.011,0.023].forEach(d=>noise(t+d,0.03,0.5*k,{bp:1500,q:1}));N(0.3,0.6,{bp:1700,q:0.6});T(190,140,0.14,0.5,'triangle');return;
    case 'tss':   N(0.07,0.45,{hp:7500});return;
    case 'tchaa': N(0.7,0.4,{hp:6000});return;
    case 'psch':  crashSynth(t,k,2.8,1.05,1.1);return;
    case 'ding':  rideSynth(t,k,2.2,1,1.05);return;
    case 'pchi':  crashSynth(t,k,1.3,0.9,1.45);return;
  }
  if(st==='bit8')switch(id){ /* sons de vieille console de jeu : des carrés et du bruit, rien d'autre */
    case 'poum':  T(130,32,0.22,0.75,'square');return;
    case 'toum':  T(180,70,0.2,0.6,'square');return;
    case 'doum':  T(260,110,0.18,0.6,'square');return;
    case 'tim':   T(360,160,0.16,0.6,'square');return;
    case 'tchak': N(0.12,0.7,{hp:1200});T(440,220,0.06,0.3,'square');return;
    case 'tss':   N(0.03,0.45,{hp:8000});return;
    case 'tchaa': N(0.18,0.4,{hp:7000});return;
    case 'psch':  N(0.55,0.5,{hp:3000});return;
    case 'ding':  T(1320,1320,0.18,0.22,'square');return;
    case 'pchi':  N(0.3,0.45,{hp:4500});T(1760,1760,0.08,0.15,'square');return;
  }
  if(st==='lofi')switch(id){ /* douce et feutrée, comme un vieux disque : rien ne claque trop */
    case 'poum':  T(85,45,0.45,0.95);return;
    case 'toum':  T(105,70,0.55,0.7);return;
    case 'doum':  T(150,100,0.45,0.7);return;
    case 'tim':   T(200,140,0.4,0.65);return;
    case 'tchak': N(0.16,0.55,{bp:1200,q:0.7});T(180,150,0.08,0.35,'triangle');return;
    case 'tss':   N(0.05,0.28,{bp:6000,q:1});return;
    case 'tchaa': N(0.3,0.25,{bp:5500,q:1});return;
    case 'psch':  N(1.0,0.32,{bp:4500,q:0.6});return;
    case 'ding':  T(2600,2600,0.6,0.06);N(0.03,0.2,{bp:5000,q:1});return;
    case 'pchi':  N(0.6,0.3,{bp:5000,q:0.6});return;
  }
  if(st==='electro')switch(id){ /* boîte à rythmes : grosse caisse qui descend, caisse claire et charley secs */
    case 'poum':  T(160,42,0.9,1.15);return;
    case 'toum':  T(150,90,0.45,0.85);return;
    case 'doum':  T(230,140,0.4,0.85);return;
    case 'tim':   T(310,190,0.35,0.8);return;
    case 'tchak': N(0.18,0.75,{hp:1500});T(330,180,0.1,0.5,'triangle');return;
    case 'tss':   N(0.03,0.5,{hp:9500});return;
    case 'tchaa': N(0.3,0.42,{hp:8500});return;
    case 'psch':  crashSynth(t,k,1.2,1,1.25);return;
    case 'ding':  rideSynth(t,k,0.9,0.9,1.1);return;
    case 'pchi':  crashSynth(t,k,0.6,0.9,1.5);return;
  }
  switch(id){
    case 'poum':  T(150,46,0.5,1.0);N(0.025,0.3,{bp:2800,q:0.8});break;
    case 'toum':  T(118,60,0.6,0.9);N(0.03,0.15,{bp:700,q:0.8});break;
    case 'doum':  T(196,104,0.45,0.85);N(0.03,0.15,{bp:1100,q:0.8});break;
    case 'tim':   T(262,140,0.4,0.82);N(0.03,0.15,{bp:1450,q:0.8});break;
    case 'tchak': N(0.2,0.75,{bp:2300,q:0.6});N(0.07,0.4,{hp:5000});T(235,160,0.12,0.5,'triangle');break;
    case 'tss':   N(0.06,0.4,{hp:8000});break;
    case 'tchaa': N(0.45,0.36,{hp:6500});break;
    case 'psch':  crashSynth(t,k,1.9,1,1);break;
    case 'ding':  rideSynth(t,k,1.6,1,1);break;
    case 'pchi':  crashSynth(t,k,0.9,0.85,1.35);break;
  }
}
/* La crash : une attaque franche (le coup de baguette), puis un souffle large fait de bandes de bruit
   qui s'éteignent à des vitesses différentes (les aigus d'abord), et quelques partiels métalliques
   qui donnent le scintillement. len : durée, amp : force, bright : plus ou moins brillant. */
function crashSynth(t,k,len,amp,bright){
  /* enveloppe de cymbale : attaque en 4 ms, puis une décroissance lente (−34 dB à len), puis le silence */
  const env=(g,peak,d)=>{g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+0.004);g.gain.exponentialRampToValueAtTime(peak*0.02,t+d);g.gain.exponentialRampToValueAtTime(0.0001,t+d+0.25);};
  const band=(f,q,peak,d,hp)=>{
    const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;
    const fl=ctx.createBiquadFilter();fl.type=hp?'highpass':'bandpass';fl.frequency.value=f;if(!hp)fl.Q.value=q;
    const g=ctx.createGain();env(g,peak*amp*k,d);
    s.connect(fl);fl.connect(g);g.connect(master);s.start(t,Math.random()*0.5);s.stop(t+d+0.3);
  };
  noise(t,0.06,0.55*amp*k,{hp:2200*bright});
  [[3600,0.7,0.34,1],[5600,0.6,0.32,0.9],[8200,0.6,0.26,0.75],[11500,0.5,0.14,0.55]].forEach(([f,q,pk,d])=>band(f*bright,q,pk,len*d));
  [3170,4270,5320,6890,8150].forEach(f=>{
    const o=ctx.createOscillator(),g=ctx.createGain();o.type='square';o.frequency.value=f*bright;
    env(g,0.01*amp*k,len*0.7);o.connect(g);g.connect(master);o.start(t);o.stop(t+len*0.7+0.3);
  });
}
/* La ride : la recette classique des boîtes à rythmes (le métal de la TR-808) : six oscillateurs carrés
   désaccordés, passés dans un filtre qui ne garde que les aigus, ce qui donne le « tching » métallique ;
   plus l'attaque de la baguette (un petit bruit sec) et la cloche (deux notes pures qui sonnent plus longtemps). */
function rideSynth(t,k,len,amp,bright){
  const dec=(g,peak,d)=>{g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+0.003);g.gain.exponentialRampToValueAtTime(peak*0.2,t+d*0.45);g.gain.exponentialRampToValueAtTime(0.0001,t+d);};
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=9500*bright;bp.Q.value=0.7;
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=6500*bright;
  const g=ctx.createGain();dec(g,0.85*amp*k,len);
  bp.connect(hp);hp.connect(g);g.connect(master);
  [205.3,304.4,369.6,522.7,540,800].forEach(f=>{
    const o=ctx.createOscillator(),og=ctx.createGain();o.type='square';o.frequency.value=f*1.05;og.gain.value=1/6;
    o.connect(og);og.connect(bp);o.start(t);o.stop(t+len+0.05);
  });
  noise(t,0.035,0.4*amp*k,{hp:5500*bright});
  [[3350,0.1,0.9],[5020,0.05,0.6],[7110,0.03,0.4]].forEach(([f,pk,d])=>{
    const o=ctx.createOscillator(),bg=ctx.createGain();o.type='sine';o.frequency.value=f*bright;
    dec(bg,pk*amp*k,len*d);o.connect(bg);bg.connect(master);o.start(t);o.stop(t+len*d+0.05);
  });
}
function clickSound(t,accent){
  if(!ctx)return;tone(t,accent?1900:1300,accent?1900:1300,0.05,0.4,'sine');}

/* ---------- Hors ligne et installation ---------- */
if(location.protocol==='http:'||location.protocol==='https:'){
  if('serviceWorker' in navigator){
    const msg=()=>{$('#offlineMsg').textContent='Prêt à fonctionner sans réseau. Tu peux ajouter l\'appli à ton écran d\'accueil, et l\'écran reste allumé pendant la lecture.';};
    if(navigator.serviceWorker.controller)msg();
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('sw.js').then(r=>{
        if(r.active&&navigator.serviceWorker.controller)msg();
        navigator.serviceWorker.addEventListener('controllerchange',msg);
        /* chants libres et mode VR gardés pour jouer sans réseau : une fois la page au repos, et pas en économie de données */
        const pre=()=>{
          const c=navigator.connection;
          if(!navigator.onLine||(c&&(c.saveData||/^(slow-2g|2g)$/.test(c.effectiveType||''))))return;
          navigator.serviceWorker.ready.then(reg=>{if(reg.active)reg.active.postMessage({type:'precache',urls:FREE_SONGS.map(x=>'chants/'+x.id+'.poumtchak').concat(['vr/vr.js','vr/spin.js','vr/salles.js','vr/three.module.min.js'])});}).catch(()=>{});
        };
        (window.requestIdleCallback||(f=>setTimeout(f,4000)))(()=>setTimeout(pre,3000));
        window.addEventListener('online',pre);
      }).catch(()=>{});
    });
  }
}

/* Installer : bouton du navigateur (Android, ordinateur) ou explication (iPhone). */
(function(){
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if(standalone){document.documentElement.classList.add('pwa');return;}
  let later=false;try{later=localStorage.getItem('poumtchak.install')==='plus-tard';}catch(e){}
  if(later)return;
  const box=$('#inst'),btn=$('#instBtn');
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let deferred=null;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;box.hidden=false;});
  window.addEventListener('appinstalled',()=>{box.hidden=true;});
  if(ios){
    box.hidden=false;
    btn.textContent='Comment ?';
  }
  btn.addEventListener('click',async()=>{
    if(deferred){deferred.prompt();try{await deferred.userChoice;}catch(e){}deferred=null;box.hidden=true;return;}
    $('#instTxt').innerHTML='Dans Safari : touche <kbd>Partager</kbd> (le carré avec la flèche), puis <kbd>Sur l\'écran d\'accueil</kbd>. L\'appli s\'ouvrira en plein écran.';
    btn.hidden=true;
  });
  $('#instX').addEventListener('click',()=>{box.hidden=true;try{localStorage.setItem('poumtchak.install','plus-tard');}catch(e){}});
})();

/* ---------- Écran allumé ---------- */
let wakeLock=null,wakeWanted=false;
async function keepAwake(on){
  wakeWanted=on;
  try{
    if(on){
      if(wakeLock||!navigator.wakeLock)return;
      wakeLock=await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release',()=>{wakeLock=null;});
    }else if(wakeLock){const w=wakeLock;wakeLock=null;await w.release();}
  }catch(e){wakeLock=null;}
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&wakeWanted&&!wakeLock)keepAwake(true);
});

/* ---------- Scène ---------- */
const kitEl=$('#kit'),wordEl=$('#word'),wsubEl=$('#wsub'),kvWordEl=$('#kvWord');
const icEls={};
DRUMS.forEach(d=>{
  const b=el('button','ic');b.type='button';
  b.style.setProperty('--c','var(--c-'+d.id+')');
  b.innerHTML='<svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><use href="#i-'+d.id+'"/></svg><span class="w"></span> <span class="n">'+d.short+'</span>';
  b.addEventListener('pointerdown',e=>{e.preventDefault();b._pd=performance.now();hit(d.id);indTap(d.id);if(state.tab==='indep'&&!ind.on)indPick(d.id);});
  b.addEventListener('click',e=>{if(e.detail===0&&performance.now()-(b._pd||0)>700)hit(d.id);});
  kitEl.appendChild(b);icEls[d.id]=b;
});
/* première visite : la caisse claire clignote « Tape-moi ! », jusqu'au premier pad touché */
(()=>{let seen=true;try{seen=!!localStorage.getItem('poumtchak.tapemoi');}catch(e){}
  if(seen)return;const b=icEls.tchak;if(!b)return;b.classList.add('tape-moi');
  const tip=document.createElement('span');tip.className='tape-tip';tip.textContent='Tape-moi !';tip.setAttribute('aria-hidden','true');b.appendChild(tip);
  kitEl.addEventListener('pointerdown',()=>{b.classList.remove('tape-moi');tip.remove();try{localStorage.setItem('poumtchak.tapemoi','1');}catch(e){}},{once:true});})();
function refreshLabels(){
  DRUMS.forEach(d=>{
    const b=icEls[d.id];
    b.querySelector('.w').textContent=W(d.id);
    b.setAttribute('aria-label',W(d.id)+' '+d.short);
  });
}
let wordTimer=null;
function lightIcons(ids){
  ids.forEach(id=>{
    const e=icEls[id];if(!e)return;
    e.classList.add('on');
    clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),180);
  });
}
function showWord(ids,lv){
  const key=keyOf(ids);
  if(!key)return;
  const list=key.split('+');
  const w=showLevel(comboWord(dict,list),lv||2);
  wordEl.textContent=w;kvWordEl.textContent=w;wordEl.classList.remove('is-title');
  wsubEl.textContent=list.length>1?list.map(W).join(' + '):'';
  wordEl.classList.add('hot');kvWordEl.classList.add('hot');
  clearTimeout(wordTimer);wordTimer=setTimeout(()=>{wordEl.classList.remove('hot');kvWordEl.classList.remove('hot');},420);
  clearTimeout(titleTimer);titleTimer=setTimeout(backToTitle,4000);
}
/* Après un moment sans frappe, le haut de l'écran redevient le titre de l'appli. */
let titleTimer=null;
function backToTitle(){
  if(state.playing||(typeof mn!=='undefined'&&mn.on)){titleTimer=setTimeout(backToTitle,4000);return;}
  wordEl.textContent='Poum Tchak';wsubEl.textContent='';wordEl.classList.add('is-title');
}
function flash(ids,lv){lightIcons(ids);showWord(ids,lv);}
/* Plusieurs fûts touchés en même temps (moins de 60 ms d'écart) forment une seule frappe. */
let pend=[],pendTimer=null;
function hit(id,zone){
  if(ensureAudio())voice(id,ctx.currentTime,1,zone);
  lightIcons([id]);
  if(!pend.includes(id))pend.push(id);
  clearTimeout(pendTimer);
  pendTimer=setTimeout(()=>{showWord(pend);pend=[];},60);
}

/* ---------- Lecture en cours ---------- */
let cellsByStep=[],headByStep=[],tokByStep=[],lastNow=-1;
function setNow(step){
  kitNow(lastNow,step);
  if(lastNow>=0){
    (cellsByStep[lastNow]||[]).forEach(c=>c.classList.remove('now'));
    if(headByStep[lastNow])headByStep[lastNow].classList.remove('now');
    if(tokByStep[lastNow])tokByStep[lastNow].classList.remove('now');
  }
  lastNow=step;
  if(step>=0){
    (cellsByStep[step]||[]).forEach(c=>c.classList.add('now'));
    if(headByStep[step])headByStep[step].classList.add('now');
    if(tokByStep[step])tokByStep[step].classList.add('now');
  }
}

/* ---------- Moteur de tempo ---------- */
let timer=null,rafId=0,nextTime=0,sched=0,schedBar=0,absBar=0,rampBase=null;
const queue=[],recent=[];
/* Le défi : une écoute (toutes les mesures), une mesure de décompte, puis ton tour.
   Précision à 80 % : le tempo monte. Sinon il baisse, et on recommence. */
const chal={on:false,nb:1,ph:'',round:0,base:60,best:0,res:'',resKind:'',last:'',start:60,prev:null};
let bpmAuto=false;
const CHAL_OK=80;
const chalLen=()=>2*chal.nb+1;
const chalPhaseAt=abs=>{const k=abs%chalLen();return k<chal.nb?'listen':k===chal.nb?'count':'play';};
const chalBarAt=abs=>{const k=abs%chalLen();return k<chal.nb?k:k===chal.nb?0:k-chal.nb-1;};
const isSilentBar=abs=>state.sil.on&&abs%state.sil.every===state.sil.every-1;
function scheduleStep(bar,step,abs,t){
  const m=M();const g=state.bars[bar]||state.bars[0];const ids=[],vals={};
  const ph=chal.on?chalPhaseAt(abs):'';
  const silent=!chal.on&&isSilentBar(abs);
  /* Qui se tait : tout en mode muet ; en défi, rien pendant le décompte et tes fûts pendant ton tour ;
     en « Utiles », les fûts que tu joues. */
  const hush=id=>state.mute||(chal.on?(ph==='play'&&chalMine().includes(id)):(kvOpen&&(extIn()||kvMutes.has(id))));
  if(ph!=='count')DRUMS.forEach(d=>{const v=g[d.id][step];if(v){ids.push(d.id);vals[d.id]=v;if(!silent&&!hush(d.id))voice(d.id,t,VEL[v]);}});
  const clk=chal.on?(ph!=='listen'||state.click):(state.click||state.mute||(kvOpen&&extIn()));
  if(!silent&&clk&&step%m.perBeat===0)clickSound(t,step===0);
  queue.push({t,step,bar,abs,ids,vals,lv:levelOf(g,ids,step),silent,ph});
  if(ids.length){recent.push({t,ids,vals,hit:{},done:!!ph&&ph!=='play',ph});if(recent.length>96)recent.shift();}
}
function tick(){
  const m=M();
  while(nextTime<ctx.currentTime+0.12){
    if(sched>=m.steps)sched=0;
    if(chal.on)schedBar=chalBarAt(absBar);else if(schedBar>=state.bars.length)schedBar=0;
    scheduleStep(schedBar,sched,absBar,nextTime);
    const nxt=(sched+1)%m.steps;
    const end=nxt===0?m.beats*60/state.bpm:stepOffset(nxt,m,state.bpm,state.swing);
    nextTime+=end-stepOffset(sched,m,state.bpm,state.swing);
    sched=nxt;
    if(nxt===0){
      absBar++;schedBar=(schedBar+1)%state.bars.length;
      if(!chal.on&&state.ramp.on&&absBar%state.ramp.every===0&&state.bpm<220){
        setBpm(state.bpm+state.ramp.add);
        setWork('Tempo progressif : '+state.bpm+' BPM.');
      }
    }
  }
}
/* L'heure où l'on ENTEND le son : c'est sur elle que tout s'affiche (pads, cascade, anneaux),
   comme le jugement des frappes. Sinon, avec un son en retard (Bluetooth), l'image part en avance. */
const vnow=()=>ctx.currentTime-Math.max(0,latency());
function frame(){
  const now=vnow();
  while(queue.length&&queue[0].t<=now){
    const e=queue.shift();
    if(e.bar!==state.bar&&state.bars.length>1)showBar(e.bar);
    if(e.step===0)$('#silFlag').hidden=!e.silent;
    setNow(e.step);flash(e.ids,e.lv);
    if(chal.on)chalPop(e);
    guide(e);
  }
  checkMisses();
  rafId=requestAnimationFrame(frame);
}
function play(){
  /* Le micro reste allumé quand ta vraie batterie joue dans la vue de jeu. */
  stopSong();if(!kvMic)stopLive();
  if(!ensureAudio()){setWork('Le son n\'est pas disponible sur cet appareil.');return;}
  state.playing=true;sched=0;schedBar=0;absBar=0;nextTime=ctx.currentTime+0.08;queue.length=0;recent.length=0;resetScore();
  rampBase=state.ramp.on?state.bpm:null;
  chal.on=kvOpen&&state.kvl.mode==='defi';
  if(chal.on){
    if(!usedDrums().length){
      chal.on=false;state.playing=false;clearInterval(timer);cancelAnimationFrame(rafId);
      chal.last='Ajoute d\'abord des notes dans la grille.';chalText();updateControls();return;
    }
    Object.assign(chal,{nb:state.bars.length,ph:'',round:0,base:state.bpm,best:0,res:'',resKind:'',last:''});
    rampBase=null;sc.mine=new Set(chalMine());
  }
  if(state.bars.length>1&&state.bar!==0)showBar(0);
  timer=setInterval(tick,25);tick();
  rafId=requestAnimationFrame(frame);
  ringStart();
  keepAwake(true);updateControls();
}
function stop(){
  if(!state.playing)return;
  pzClear();
  state.playing=false;clearInterval(timer);cancelAnimationFrame(rafId);
  queue.length=0;setNow(-1);$('#silFlag').hidden=true;
  if(kvOpen){PAD_ORDER.forEach(id=>padEls[id].classList.remove('cible','proche'));setVerdict(judged()?'Fini':'','');}
  if(kvOpen&&judged()>=12)prToast(prAdd({g:'pratique',d:Date.now(),pct:pct(),n:judged(),score:sc.pts,bpm:state.bpm,defi:!!chal.on}).up);
  recent.length=0;updateScore();
  if(rampBase!=null&&state.bpm!==rampBase){
    const top=state.bpm;setBpm(rampBase);
    setWork('Tu es monté à '+top+' BPM. Retour à '+rampBase+' BPM.');
  }
  rampBase=null;
  if(chal.on){
    chal.on=false;chal.ph='';endCount();
    if(chal.round){
      chal.last='Fini : '+chal.round+(chal.round>1?' manches':' manche')+(chal.best?', record '+chal.best+' BPM':', pas encore de manche réussie')+'. Tempo remis à '+chal.start+' BPM.';
    }else chal.last='';
    bpmAuto=true;setBpm(chal.start);bpmAuto=false;
  }
  chalText();
  keepAwake(false);updateControls();
}

/* ---------- Grille et textes ---------- */
function renderGrid(){
  const m=M();const host=$('#grid');
  host.innerHTML='';lastNow=-1;
  cellsByStep=Array.from({length:m.steps},()=>[]);headByStep=[];
  for(let start=0;start<m.steps;start+=m.line){
    const n=Math.min(m.line,m.steps-start);
    const bar=el('div','bar');bar.style.setProperty('--cols',m.line);
    bar.appendChild(el('div','corner'));
    for(let i=0;i<n;i++){
      const s=start+i;const first=s%m.perBeat===0;
      const h=el('div','ch'+(first?' b':''),first?String(Math.floor(s/m.perBeat)+1):m.count[s%m.perBeat]);
      headByStep[s]=h;bar.appendChild(h);
    }
    for(let i=n;i<m.line;i++)bar.appendChild(el('div','fill'));
    gridRows().forEach(id=>{
      const rl=el('button','rl');rl.type='button';rl.dataset.id=id;rl.style.setProperty('--c','var(--c-'+id+')');
      rl.setAttribute('aria-label','Écouter : '+DRUMS.find(x=>x.id===id).name);
      rl.append(el('b',null,W(id)),el('small',null,DRUMS.find(x=>x.id===id).abbr));
      bar.appendChild(rl);
      for(let i=0;i<n;i++){
        const s=start+i;
        const c=el('button','cell g'+(Math.floor(s/m.perBeat)%2));c.type='button';
        c.style.setProperty('--c','var(--c-'+id+')');
        c.dataset.id=id;c.dataset.s=String(s);
        setCell(c,G()[id][s]);
        c.setAttribute('aria-label',cellLabel(id,s,m));
        cellsByStep[s].push(c);bar.appendChild(c);
      }
      for(let i=n;i<m.line;i++)bar.appendChild(el('div','fill'));
    });
    host.appendChild(bar);
  }
}
function setCell(c,lv){
  c.classList.remove('on','lv1','lv2','lv3');
  if(lv)c.classList.add('on','lv'+lv);
  c.setAttribute('aria-pressed',String(lv>0));
}
function cellLabel(id,s,m){
  const lv=G()[id][s];
  return W(id)+', temps '+(Math.floor(s/m.perBeat)+1)+' '+m.count[s%m.perBeat]+(lv?', '+LV[lv]:'');
}
/* Écrire en jouant : toucher une case la remplit (ou la vide), glisser le doigt sur une ligne
   remplit (ou vide) toutes les cases traversées. Toucher le nom d'un son le fait entendre. */
const RH_CORE=['tss','tchak','poum'];
const RH_ALL_KEY='poumtchak.rythme.tous';
let rhAll=(()=>{try{return localStorage.getItem(RH_ALL_KEY)==='1';}catch(e){return false;}})();
function rhUsed(id){return state.bars.some(g=>g[id]&&g[id].some(v=>v>0));}
/* Les lignes montrées : charley, caisse claire et grosse caisse, plus tout son déjà écrit dans une mesure. */
function gridRows(){return rhAll?ROWS:ROWS.filter(id=>RH_CORE.includes(id)||rhUsed(id));}
function renderRhAll(){
  const b=$('#rhAllBtn');if(!b)return;
  const hid=ROWS.length-gridRows().length;
  b.setAttribute('aria-pressed',String(rhAll));
  b.textContent=rhAll?'− Moins de sons':'+ Plus de sons ('+hid+')';
  b.hidden=!rhAll&&!hid;
}
function setRhAll(v){rhAll=!!v;try{localStorage.setItem(RH_ALL_KEY,rhAll?'1':'0');}catch(e){}renderGrid();renderRhAll();}
/* Annuler : on garde les derniers états de l'enchaînement avant chaque changement. */
const rhHist=[];
function rhSnap(){
  rhHist.push(JSON.stringify({bars:state.bars,bar:state.bar,meter:state.meter,swing:state.swing,pattern:state.pattern}));
  if(rhHist.length>60)rhHist.shift();
  rhUndoBtn();
}
function rhUndoBtn(){const b=$('#rhUndo');if(b)b.disabled=!rhHist.length;}
function rhUndo(){
  if(!rhHist.length)return;
  const o=JSON.parse(rhHist.pop());
  state.meter=o.meter;state.swing=o.swing;state.bars=o.bars;state.bar=Math.min(o.bar,o.bars.length-1);state.pattern=o.pattern;
  renderAll();save();rhUndoBtn();rhSay('Retour en arrière.');
}
function rhSay(t){const e=$('#rhFun');if(e)e.textContent=t;}
function cellSet(c,v){
  const m=M(),id=c.dataset.id,s=+c.dataset.s;
  if(G()[id][s]===v)return;
  G()[id][s]=v;setCell(c,v);c.setAttribute('aria-label',cellLabel(id,s,m));
  if(v){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop');if(ensureAudio())voice(id,ctx.currentTime,VEL[v]);flash([id],v);}
}
function cellsChanged(){state.pattern=null;refreshText();updateControls();renderRhAll();}
let paint=null,paintClick=false;
const gridEl=$('#grid');
gridEl.addEventListener('pointerdown',e=>{
  const c=e.target.closest('.cell');if(!c||e.button>0)return;
  rhSnap();
  const v=G()[c.dataset.id][+c.dataset.s]===state.brush?0:state.brush;
  paint={v,id:c.dataset.id,pid:e.pointerId,n:1};paintClick=true;
  cellSet(c,v);cellsChanged();
  try{c.releasePointerCapture(e.pointerId);}catch(_){}
});
gridEl.addEventListener('pointermove',e=>{
  if(!paint||e.pointerId!==paint.pid)return;
  const t=document.elementFromPoint(e.clientX,e.clientY);
  const c=t&&t.closest&&t.closest('#grid .cell');
  /* on reste sur la ligne du son touché : glisser ne déborde pas sur les autres sons */
  if(!c||c.dataset.id!==paint.id)return;
  const was=G()[c.dataset.id][+c.dataset.s];
  if(was===paint.v)return;
  cellSet(c,paint.v);paint.n++;cellsChanged();
});
const paintEnd=()=>{setTimeout(()=>{paintClick=false;},0);if(paint&&paint.n>2&&paint.v)rhSay(['Joli coup de pinceau !','Toute une ligne d\'un coup !','Ça roule !'][paint.n%3]);paint=null;};
addEventListener('pointerup',paintEnd);addEventListener('pointercancel',paintEnd);
gridEl.addEventListener('click',e=>{
  const rl=e.target.closest('.rl');
  if(rl){if(ensureAudio())voice(rl.dataset.id,ctx.currentTime,VEL[state.brush]);flash([rl.dataset.id],state.brush);return;}
  const c=e.target.closest('.cell');if(!c)return;
  /* déjà fait au toucher (pointerdown) ; le clic seul vient du clavier */
  if(paintClick){paintClick=false;return;}
  rhSnap();
  cellSet(c,G()[c.dataset.id][+c.dataset.s]===state.brush?0:state.brush);
  cellsChanged();
});
/* 🎲 Surprends-moi : un rythme tiré au sort, qui sonne toujours bien (charley régulier, caisse claire
   sur les temps forts du groove, grosse caisse sur le 1), avec parfois une note fantôme, un charley
   ouvert, une crash ou un petit roulement de toms à la fin. */
const rhN=n=>Math.floor(Math.random()*n);
const rhPick=a=>a[rhN(a.length)];
function rhSurprise(){
  const m=M(),g=emptyGrid(m),S=m.steps,pb=m.perBeat;
  const put=(id,s,lv)=>{if(s>=0&&s<S)g[id][s]=lv;};
  if(pb===3){
    for(let s=0;s<S;s++)put('tss',s,s%3===0?3:2);
    put('poum',0,3);put('tchak',3,2);
    if(Math.random()<.5)put('poum',rhPick([2,5]),2);
  }else{
    const hh=rhPick([4,2,2,2,1]);
    for(let s=0;s<S;s+=hh)put('tss',s,s%pb===0?2:(hh===1&&s%2?1:2));
    const sn=m.beats===3?[pb,2*pb]:[pb,3*pb];
    sn.forEach(s=>put('tchak',s,2));
    put('poum',0,3);
    const kk=(m.beats===3?[6,10]:[6,8,10,14,3,11,2]).filter(s=>!sn.includes(s));
    for(let k=1+rhN(m.beats===3?1:3);k>0;k--)put('poum',rhPick(kk),2);
    if(Math.random()<.35){const gs=[7,9,15,13].filter(s=>s<S&&!sn.includes(s));put('tchak',rhPick(gs),1);}
    if(Math.random()<.25){const s=S-2;g.tss[s]=0;put('tchaa',s,2);}
    if(Math.random()<.2){g.tss[0]=0;put('psch',0,3);}
    if(Math.random()<.2){
      const st=S-pb;['tim','tim','doum','toum'].forEach((id,i)=>{const s=st+i;IDS.forEach(d=>{if(d!=='poum')g[d][s]=0;});put(id,s,i===3?3:2);});
    }
  }
  rhSnap();
  state.bars[state.bar]=g;state.pattern=null;renderAll();save();
  rhSay('🎲 Un nouveau rythme ! Appuie sur ▶ pour l\'écouter, puis change les cases qui ne te plaisent pas.');
}
$('#rhDice').addEventListener('click',rhSurprise);
$('#rhUndo').addEventListener('click',rhUndo);
$('#rhAllBtn').addEventListener('click',()=>setRhAll(!rhAll));
function renderBars(){
  const host=$('#barBar');
  const ae=document.activeElement;
  const keep=ae&&host.contains(ae)?ae.dataset.act:null;
  const wasSil=$('#silFlag')&&!$('#silFlag').hidden;
  host.innerHTML='';
  host.appendChild(el('span','lab','Mesure'));
  state.bars.forEach((g,i)=>{
    const b=el('button','bn',String(i+1));b.type='button';b.dataset.act='bar'+i;
    b.setAttribute('aria-pressed',String(i===state.bar));
    b.setAttribute('aria-label','Mesure '+(i+1)+' sur '+state.bars.length);
    b.addEventListener('click',()=>showBar(i));
    host.appendChild(b);
  });
  const mkb=(act,txt,lab,fn,off,cls)=>{
    const b=el('button',cls||'bn act',txt);b.type='button';b.dataset.act=act;b.setAttribute('aria-label',lab);
    b.disabled=!!off;b.addEventListener('click',fn);host.appendChild(b);
  };
  const full=state.bars.length>=MAXBARS;
  mkb('add','+','Ajouter une mesure vide',()=>{rhSnap();state.bars.push(emptyGrid(M()));state.pattern=null;showBar(state.bars.length-1);save();},full);
  mkb('dup','⧉','Dupliquer cette mesure',()=>{rhSnap();state.bars.splice(state.bar+1,0,copyGrid(G()));state.pattern=null;showBar(state.bar+1);save();},full);
  mkb('del','×','Supprimer cette mesure',()=>{rhSnap();state.bars.splice(state.bar,1);state.pattern=null;showBar(Math.min(state.bar,state.bars.length-1));save();},state.bars.length<2);
  mkb('clr','Vider','Vider cette mesure',()=>{rhSnap();state.bars[state.bar]=emptyGrid(M());state.pattern=null;renderAll();},false,'bn txt');
  const f=el('span','flag','muet');f.id='silFlag';f.hidden=!wasSil;host.appendChild(f);
  if(keep){
    let t=host.querySelector('[data-act="'+keep+'"]');
    if(!t||t.disabled)t=host.querySelector('[data-act="bar'+state.bar+'"]');
    if(t)t.focus();
  }
}
function showBar(i){
  state.bar=Math.max(0,Math.min(state.bars.length-1,i));
  renderBars();renderGrid();refreshText();
}
function oneBar(g){state.bars=[g];state.bar=0;}
function refreshText(){
  const m=M();const toks=phraseTokens(G(),m,dict);
  const host=$('#phrase');host.innerHTML='';tokByStep=[];
  for(let b=0;b<m.beats;b++){
    const grp=el('span','pg');grp.appendChild(el('span','pn',String(b+1)));
    for(let k=0;k<m.perBeat;k++){
      const s=b*m.perBeat+k;if(s>=m.steps)break;
      const tk=toks[s];
      const cls=!tk.lv?' rest':tk.lv===3?' ac':tk.lv===1?' gh':'';
      const t=el('span','tk'+cls,tk.lv?showLevel(tk.w,tk.lv):'.');
      tokByStep[s]=t;grp.appendChild(t);
    }
    host.appendChild(grp);
  }
  const labs=beatLabels(G(),m,state.solf);
  const sh=$('#solf');sh.innerHTML='';
  labs.forEach((l,b)=>{
    const c=el('span','sg'+(l.fb?' fb':''));
    c.append(el('span','pn',String(b+1)),el('span','sw',l.t));
    sh.appendChild(c);
  });
  if(document.activeElement!==$('#txtPhrase'))$('#txtPhrase').value=phraseText(toks);
  if(document.activeElement!==$('#txtSolf'))$('#txtSolf').value=labs.map(l=>l.tk||l.t).join(' ');
  renderKitRead();
}

/* ---------- Parle-le : écouter, dire, jouer ---------- */
let drill=null;
const DRILL_MSG={
  listen:'Écoute : suis les syllabes de la mesure.',
  speak:'Dis les syllabes à voix haute, une par pas, avec le clic.',
  screen:'Joue la mesure sur la batterie de l\'écran, avec le clic.',
  mic:'Micro allumé. Joue la mesure en boucle sur ta batterie : premier résultat dans 6 secondes environ.'
};
const dmsgEl=()=>$('#drillMsg');
function updateDrillUI(){
  if(drill&&drill!=='mic'&&!state.playing){drill=null;state.mute=false;}
  if(drill==='mic'&&!state.live)drill=null;
  document.querySelectorAll('#drillSteps .step').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===drill)));
}
async function startDrill(v){
  const was=drill;
  drill=null;state.mute=false;
  if(state.live)stopLive();
  if(state.playing)stop();
  if(kvOpen&&was==='screen')closeKit(true);
  if(was===v){dmsgEl().textContent='';updateDrillUI();return;}
  if(v==='mic'){
    if(state.meter!=='44'){dmsgEl().textContent='La comparaison au micro ne marche qu\'en 4/4 : passe la grille en 4/4.';updateDrillUI();return;}
    dmsgEl().textContent='Allumage du micro… autorise-le si le téléphone le demande.';
    await startLive();
    if(state.live){drill='mic';$('#follow').checked=false;dmsgEl().textContent=DRILL_MSG.mic;}
    else dmsgEl().textContent=listenMsg.textContent||'Le micro n\'a pas pu démarrer.';
    updateDrillUI();return;
  }
  if(v==='screen'){state.kvl.mode='libre';leaveChal();}
  play();
  if(!state.playing){updateDrillUI();return;}
  state.mute=v!=='listen';
  drill=v;dmsgEl().textContent=DRILL_MSG[v];
  updateDrillUI();
  if(v==='screen')openKit();
}
$('#drillSteps').addEventListener('click',e=>{
  const b=e.target.closest('.step');if(b)startDrill(b.dataset.v);
});
function band(g,ids,s){return ids.some(id=>g[id][s]);}
function scoreTap(g){
  const m=METERS['44'];
  if(state.meter!=='44'){$('#drillMsg').textContent='La comparaison ne marche qu\'en 4/4.';return;}
  if(!g){$('#drillMsg').textContent='Je n\'entends pas encore de rythme régulier : joue la mesure en boucle, assez fort, téléphone près de la batterie.';return;}
  let groups,note;
  if(calOn()){
    const known=IDS.filter(id=>cal[id]);
    groups=known.map(id=>[[id],[id]]);
    note=' Comparé sur les fûts appris : '+known.map(W).join(', ')+'.';
  }else{
    groups=[[['poum','doum','toum'],['poum']],[['tchak','tim'],['tchak']],[['tss','tchaa','psch','ding','pchi'],['tss']]];
    note=' Sans calibration, seuls les graves, les médiums et les aigus sont écoutés.';
  }
  let ok=0,miss=0,extra=0;
  for(let s=0;s<m.steps;s++)groups.forEach(([want,got])=>{
    const w=band(G(),want,s),h=band(g,got,s);
    if(w&&h)ok++;else if(w)miss++;else if(h)extra++;
  });
  const tot=ok+miss+extra;
  const pct=tot?Math.round(100*ok/tot):0;
  $('#drillMsg').textContent=pct+' % de coups justes : '+ok+' bons, '+miss+' manqués, '+extra+' en trop.'+note;
}

/* ---------- Jouer sur l'écran ---------- */
/* Une carte de lecture (le temps en gros, la mesure en mots, la précision),
   une consigne, et des zones à frapper. Trois dispositions : la batterie,
   toutes les zones en bandes, ou seulement les fûts utiles au rythme. */
const kvPads=$('#kvPads'),kvFall=$('#kvFall'),kvScore=$('#kvScore'),kvRead=$('#kvRead'),kvStaff=$('#kvStaff'),kvCount=$('#kvCount');
const PAD_ORDER=['psch','pchi','ding','tchaa','tss','tim','doum','toum','tchak','poum'];
const padEls={};
const lastHit={},downPtr=new Set();
['pointerup','pointercancel'].forEach(t=>window.addEventListener(t,e=>downPtr.delete(e.pointerId)));
let kvOpen=false,kvReturn=null,kvTok=[],kvCol=[],kvMutes=new Set(),counting=false;

PAD_ORDER.forEach(id=>{
  const d=DRUMS.find(x=>x.id===id);
  const b=el('button','pad');b.type='button';
  b.style.setProperty('--c','var(--c-'+id+')');
  b.style.gridArea=id;b.dataset.id=id;
  b.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-'+id+'"/></svg><span class="pw"></span> <span class="pdn">'+d.name+'</span><span class="pv" aria-hidden="true"></span>';
  b.addEventListener('pointerdown',e=>{
    e.preventDefault();
    if(b.releasePointerCapture&&b.hasPointerCapture&&b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);
    downPtr.add(e.pointerId);
    padHit(id,ZONES[id]&&kvPads.classList.contains('l-kit')?padZone(b,e):null);
  });
  /* Un doigt qui glisse d'un pad à l'autre frappe le nouveau pad. Sur un écran tactile,
     pointerenter arrive juste avant pointerdown : seul un doigt déjà posé compte. */
  b.addEventListener('pointerenter',e=>{if(downPtr.has(e.pointerId))padHit(id);});
  /* Le clic ne sert qu'au clavier : après un toucher, il arrive en double. */
  b.addEventListener('click',e=>{if(e.detail===0&&performance.now()-(lastHit[id]||0)>700)padHit(id);});
  b.addEventListener('contextmenu',e=>e.preventDefault());
  kvPads.appendChild(b);padEls[id]=b;
});
/* Où le doigt touche la cymbale dessinée : au centre la cloche, sur le pourtour le bord, ailleurs le corps. */
function padZone(b,e){
  const r=b.getBoundingClientRect(),R=Math.min(r.width,r.height)/2;
  if(!R)return 'corps';
  const d=Math.hypot(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2))/R;
  return d<0.3?'cloche':d>0.8?'bord':'corps';
}
function refreshPads(){
  PAD_ORDER.forEach(id=>{
    const d=DRUMS.find(x=>x.id===id);
    padEls[id].querySelector('.pw').textContent=W(id);
    padEls[id].setAttribute('aria-label',W(id)+' '+d.name);
  });
}

/* Les fûts présents dans le rythme, et ceux que tu choisis de jouer. */
const usedDrums=()=>PAD_ORDER.filter(id=>state.bars.some(g=>g[id].some(v=>v)));
function myDrums(){
  const used=usedDrums();
  if(!used.length)return PAD_ORDER.slice();
  const mine=Array.isArray(state.kvl.mine)?state.kvl.mine.filter(id=>used.includes(id)):[];
  if(mine.length)return mine;
  /* En défi, par défaut : la grosse caisse et la caisse claire. L'appli joue le reste. */
  if(state.kvl.mode==='defi'&&used.length>2){
    const core=['poum','tchak'].filter(id=>used.includes(id));
    return core.length?core:used.slice(0,2);
  }
  return used;
}
const CASC_ORDER=['poum','toum','doum','tim','tchak','tss','tchaa','ding','pchi','psch'];
const zones=()=>{
  const lay=state.kvl.layout;
  if(lay==='utiles')return myDrums();
  if(lay==='chute'){const u=usedDrums();return CASC_ORDER.filter(id=>!u.length||u.includes(id));}
  return PAD_ORDER.slice();
};
function applyLayout(){
  const lay=state.kvl.layout,z=zones();
  PAD_ORDER.forEach(id=>{padEls[id].hidden=!z.includes(id);});
  kvPads.classList.toggle('l-kit',lay==='kit');
  kvPads.classList.toggle('l-fall',lay==='chute');
  kvPads.classList.toggle('big',lay==='utiles'&&z.length<=2);
  PAD_ORDER.forEach(id=>{padEls[id].style.gridArea=id;});
  kvFall.hidden=lay!=='chute';
  if(lay==='kit'){kvPads.style.gridTemplateAreas=kvPads.style.gridTemplateColumns=kvPads.style.gridTemplateRows='';}
  else if(lay==='chute'){
    kvPads.style.gridTemplateAreas='';
    kvPads.style.gridTemplateColumns='repeat('+z.length+',minmax(0,1fr))';kvPads.style.gridTemplateRows='minmax(0,1fr) minmax(64px,22%)';
    z.forEach((id,i)=>{padEls[id].style.gridArea='2 / '+(i+1)+' / 3 / '+(i+2);});
    fallStart();
  }else if(lay==='utiles'&&z.length===2){
    kvPads.style.gridTemplateColumns='1fr 1fr';kvPads.style.gridTemplateRows='1fr';
    kvPads.style.gridTemplateAreas='"'+z.join(' ')+'"';
  }else{
    kvPads.style.gridTemplateColumns='1fr';kvPads.style.gridTemplateRows='repeat('+z.length+',1fr)';
    kvPads.style.gridTemplateAreas=z.map(id=>'"'+id+'"').join(' ');
  }
  /* En « Utiles », l'appli se tait sur les fûts que tu joues : c'est ta partie. */
  kvMutes=lay==='utiles'?new Set(z):new Set();
  PAD_ORDER.forEach(id=>padEls[id].classList.toggle('free',lay!=='utiles'));
  [...$('#kvMode').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.kvl.mode)));
  chalText();
  [...$('#kvLayout').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===lay)));
  renderMine();renderStaff();updateHint();
  if(kvOpen)ecRender();
}
function renderMine(){
  const row=$('#kvMineRow'),host=$('#kvMine');
  row.hidden=state.kvl.layout!=='utiles'&&state.kvl.mode!=='defi';
  host.innerHTML='';
  const used=usedDrums(),mine=myDrums();
  used.forEach(id=>{
    const b=el('button','chip',W(id));b.type='button';
    b.setAttribute('aria-pressed',String(mine.includes(id)));
    b.setAttribute('aria-label',W(id)+' : '+DRUMS.find(d=>d.id===id).name);
    b.addEventListener('click',()=>{
      let next=mine.includes(id)?mine.filter(x=>x!==id):mine.concat(id);
      if(!next.length)return;
      state.kvl.mine=next.length===used.length&&state.kvl.mode!=='defi'?null:next;
      save();applyLayout();resetScore();
      const again=[...$('#kvMine').children].find(c=>c.textContent===W(id));if(again)again.focus();
    });
    host.appendChild(b);
  });
}
$('#kvLayout').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  state.kvl.layout=b.dataset.v;save();applyLayout();resetScore();
});
$('#kvSetBtn').addEventListener('click',()=>{
  const p=$('#kvSet'),open=p.hidden;
  p.hidden=!open;$('#kvSetBtn').setAttribute('aria-expanded',String(open));
});
function showOff(){$('#offVal').textContent=(state.kvl.off>0?'+':'')+state.kvl.off+' ms';}
function setOff(v){state.kvl.off=Math.max(-200,Math.min(400,Math.round(v)));showOff();save();offShowAll();}
/* Dans les jeux, avec la batterie branchée, les coups sont jugés avec le retard de la batterie (midiOff) :
   le réglage − / + et la correction du bilan doivent donc changer celui-là, pas celui de l'écran. */
const gmOffKey=()=>{try{return gm.midi&&midiInputs().length?'midiOff':'off';}catch(e){return 'off';}};
function setMidiOff(v){state.kvl.midiOff=Math.max(-200,Math.min(500,Math.round(v)));save();offShowAll();}
function gmOffSet(v){if(gmOffKey()==='midiOff')setMidiOff(v);else setOff(v);}
const gmOffCur=()=>state.kvl[gmOffKey()]||0;
const msTxt=v=>(v>0?'+':'')+v+' ms';
function gmOffShow(){const v=$('#gmOffVal');if(v)v.textContent=msTxt(gmOffCur());}
function offShowAll(){
  gmOffShow();
  const m=$('#rtMidi'),s=$('#rtScreen');
  if(m){m.value=state.kvl.midiOff||0;$('#rtMidiVal').textContent=msTxt(state.kvl.midiOff||0);}
  if(s){s.value=state.kvl.off||0;$('#rtScreenVal').textContent=msTxt(state.kvl.off||0);}
  if(typeof rt!=='undefined'&&rt)rtDraw();
}
$('#gmOffDown').addEventListener('click',()=>gmOffSet(gmOffCur()-10));
$('#gmOffUp').addEventListener('click',()=>gmOffSet(gmOffCur()+10));
$('#gmOffCal').addEventListener('click',()=>cbOpen('screen',null));
gmOffShow();
$('#offDown').addEventListener('click',()=>setOff(state.kvl.off-10));
$('#offUp').addEventListener('click',()=>setOff(state.kvl.off+10));
/* Recaler : on corrige du retard moyen mesuré sur tes dernières frappes. */
function recaler(){
  if(sc.offs.length<4){$('#kvScore').textContent='Frappe quelques notes, puis touche Recaler.';return;}
  const mean=sc.offs.reduce((a,b)=>a+b,0)/sc.offs.length;
  shiftOff(mean);
  sc.offs=[];drawMeter();
  $('#offAuto2').hidden=true;
  $('#kvScore').textContent='Recalé'+(kvMidi?' (MIDI)':kvMic?' (micro)':'')+' : décalage de '+(curOff()>0?'+':'')+curOff()+' ms.';
}
$('#offAuto').addEventListener('click',recaler);
$('#offAuto2').addEventListener('click',recaler);
$('#kvSound').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setSound(b.dataset.v);});

/* La consigne, en une phrase, selon la situation. */
const list=ids=>ids.length<2?ids.map(W).join(''):ids.slice(0,-1).map(W).join(', ')+' et '+W(ids[ids.length-1]);
function updateHint(){
  const h=$('#kvHint');
  if(!kvOpen)return;
  hearRefresh();
  if(state.kvl.mode==='ecrit'){h.textContent=ec.compose?'Compose : les pads touchés ensemble font un mot':ec.rh==='tempo'?'Joue le mot entre crochets, au clic':'Joue le mot entre crochets, à ton rythme';return;}
  if(chal.on&&state.playing){
    h.textContent=chal.ph==='play'?'À toi : '+list(myDrums()):counting?'Prépare-toi…':'Écoute le rythme…';
    return;
  }
  if(!state.playing&&state.kvl.mode==='defi'){h.textContent=extIn()?'Appuie sur ▶ : écoute, puis joue sur ta batterie.':'Appuie sur ▶ : écoute, décompte, puis à toi.';return;}
  if(counting){h.textContent='Prépare-toi…';return;}
  if(!state.playing){h.textContent=extIn()?'Joue sur ta batterie : les pads s\'allument. ▶ pour être noté.':'Appuie sur ▶ en bas : une mesure de décompte, puis à toi.';return;}
  if(extIn()){h.textContent='Joue sur ta batterie avec le clic';return;}
  if(state.kvl.layout==='utiles'){
    const mine=myDrums(),rest=usedDrums().filter(id=>!mine.includes(id));
    h.textContent='Frappe '+list(mine)+(state.mute?' avec le clic':(rest.length?', l\'appli joue '+list(rest):' avec le clic'));
  }else if(state.kvl.layout==='chute')h.textContent='Frappe sur la ligne';
  else h.textContent='Frappe les zones qui s\'allument';
}

/* La partition : une ligne par fût du rythme, les notes en pastilles
   (petite creuse = fantôme, grosse cerclée = accent), un curseur qui avance.
   En « Utiles », tes fûts sont pleins et ceux de l'appli sont en retrait. */
function renderStaff(){
  kvStaff.innerHTML='';kvCol=[];
  const ids=usedDrums();
  kvStaff.hidden=!ids.length;
  if(!ids.length)return;
  const m=M(),g=G(),mine=state.kvl.layout==='utiles'||state.kvl.mode==='defi'?myDrums():ids;
  const lab=el('div','ks-lab');
  ids.forEach(id=>{const s=el('span','',W(id));s.style.setProperty('--c','var(--c-'+id+')');lab.appendChild(s);});
  const body=el('div','ks-body');
  for(let b=0;b<m.beats;b++){
    const grp=el('div','ks-b');
    for(let k=0;k<m.perBeat;k++){
      const st=b*m.perBeat+k;if(st>=m.steps)break;
      const col=el('div','ks-c');
      ids.forEach(id=>{
        const d=el('div','ks-d'+(mine.includes(id)?'':' app')),v=g[id][st];
        d.style.setProperty('--c','var(--c-'+id+')');
        if(v)d.appendChild(el('i','l'+v));
        col.appendChild(d);
      });
      kvCol[st]=col;grp.appendChild(col);
    }
    body.appendChild(grp);
  }
  kvStaff.append(lab,body);
}

/* La carte : la mesure en mots, le pas joué en surbrillance, le temps en gros. */
function renderKitRead(){
  if(!kvOpen)return;
  renderStaff();
  const m=M();
  const toks=phraseTokens(G(),m,dict);
  kvRead.innerHTML='';kvTok=[];
  for(let b=0;b<m.beats;b++){
    const grp=el('span','pg');
    for(let k=0;k<m.perBeat;k++){
      const st=b*m.perBeat+k;if(st>=m.steps)break;
      const tk=toks[st];
      const t=el('span','tk'+(!tk.lv?' rest':tk.lv===3?' ac':tk.lv===1?' gh':''),tk.lv?showLevel(tk.w,tk.lv):'.');
      kvTok[st]=t;grp.appendChild(t);
    }
    kvRead.appendChild(grp);
  }
}
function kitNow(prev,step){
  if(!kvOpen)return;
  if(prev>=0){if(kvTok[prev])kvTok[prev].classList.remove('now');if(kvCol[prev])kvCol[prev].classList.remove('now');}
  if(step<0){kvCount.textContent='1';kvCount.className='kv-count';return;}
  if(kvTok[step])kvTok[step].classList.add('now');
  if(kvCol[step])kvCol[step].classList.add('now');
  const m=M();
  if(step%m.perBeat===0){
    const bt=Math.floor(step/m.perBeat);
    kvCount.textContent=String(bt+1);kvCount.className='kv-count'+(bt===0?' one':'');
  }
}
/* Le décompte : une mesure de clic avant de jouer, le temps à rebours. */
function countBeat(e){
  const m=M();
  if(e.step%m.perBeat!==0)return;
  const left=m.beats-Math.floor(e.step/m.perBeat);
  kvCount.textContent=String(left);kvCount.className='kv-count pre';
  if(!counting){counting=true;updateHint();}
}
function endCount(){if(counting){counting=false;updateHint();}}

function padHit(id,zone){
  const tt=performance.now();
  if(tt-(lastHit[id]||0)<30)return;
  lastHit[id]=tt;
  const p=padEls[id];
  p.classList.add('on');clearTimeout(p._t);p._t=setTimeout(()=>p.classList.remove('on'),110);
  hit(id,zone);
  judge(id);
}

/* ---------- Anneau d'approche ---------- */
const RING_LEAD=0.6;
let ringRaf=0;
function ringStart(){if(!ringRaf)ringRaf=requestAnimationFrame(ringFrame);}
function ringFrame(){
  ringRaf=0;
  if(!kvOpen||!state.playing||!ctx){
    PAD_ORDER.forEach(id=>{const p=padEls[id];if(p._ring){p._ring=0;p.classList.remove('ring');}});
    return;
  }
  const now=vnow();
  const {out}=upcoming(now,RING_LEAD+0.05);
  /* En défi : tous les coups pendant l'écoute, seulement les tiens pendant ton tour, aucun pendant le décompte. */
  const allowed=chal.on?(chal.ph==='play'?chalMine():chal.ph==='listen'?null:[]):null;
  const lead={};
  out.forEach(o=>{
    if(chal.on){
      /* Un anneau ne s'allume que pour une note de ton tour ; ceux de la mesure d'écoute suivante restent éteints. */
      if(o.ph==='play'){if(!chalMine().includes(o.id)||(chal.ph!=='play'&&chal.ph!=='count'))return;}
      else if(o.ph==='listen'){if(chal.ph!=='listen')return;}
      else return;
    }else if(allowed&&!allowed.includes(o.id))return;
    const d=o.t-now;
    if(d<-0.02||d>RING_LEAD)return;
    if(lead[o.id]===undefined||d<lead[o.id])lead[o.id]=d;
  });
  PAD_ORDER.forEach(id=>{
    const p=padEls[id];
    if(lead[id]===undefined){if(p._ring){p._ring=0;p.classList.remove('ring');}return;}
    /* De 1,9 fois la taille du pad (loin) jusqu'à 1 (au moment de frapper). */
    const k=1+Math.max(0,lead[id])/RING_LEAD*0.9;
    p.classList.add('ring');
    if(p._ring!==k){p._ring=k;p.style.setProperty('--ring',k.toFixed(3));}
  });
  ringRaf=requestAnimationFrame(ringFrame);
}

/* ---------- Cascade ---------- */
let fallRaf=0,fallFrameN=0,fallCol={};
/* Les frappes du joueur, repérées dans la cascade (le doigt cache le pad, pas le couloir). */
const marks=[];
function addTap(id,t,kind,txt){marks.push({id,t,kind,txt,born:ctx?vnow():0});if(marks.length>24)marks.shift();}
function fallStart(){if(!fallRaf)fallRaf=requestAnimationFrame(fallFrame);}
function fallFrame(){
  fallRaf=0;
  if(!kvOpen||state.kvl.layout!=='chute')return;
  drawFall();
  fallRaf=requestAnimationFrame(fallFrame);
}
/* Les notes à venir : celles déjà programmées, puis celles que le moteur programmera au tempo actuel. */
function upcoming(now,horizon){
  const out=[],beats=[],m=M();
  queue.forEach(e=>{
    e.ids.forEach(id=>out.push({t:e.t,id,v:(e.vals||{})[id]||2,ph:e.ph}));
    if(e.step%m.perBeat===0)beats.push({t:e.t,first:e.step===0});
  });
  if(!state.playing)return {out,beats};
  let t=nextTime,st=sched,ab=absBar,sb=schedBar,n=0;
  while(t<now+horizon&&n++<200){
    if(st>=m.steps)st=0;
    const ph=chal.on?chalPhaseAt(ab):'';
    const bar=chal.on?chalBarAt(ab):(sb>=state.bars.length?0:sb);
    const g=state.bars[bar]||state.bars[0];
    if(ph!=='count')DRUMS.forEach(d=>{const v=g[d.id][st];if(v)out.push({t,id:d.id,v,ph});});
    if(st%m.perBeat===0)beats.push({t,first:st===0});
    const nxt=(st+1)%m.steps;
    t+=(nxt===0?m.beats*60/state.bpm:stepOffset(nxt,m,state.bpm,state.swing))-stepOffset(st,m,state.bpm,state.swing);
    st=nxt;
    if(nxt===0){ab++;sb=(sb+1)%state.bars.length;}
  }
  return {out,beats};
}
function drawFall(){
  const cv=kvFall,dpr=window.devicePixelRatio||1;
  /* La cascade s'arrête juste au-dessus des pads. On le mesure plutôt que de laisser la mise en page
     le deviner : Safari sur iPhone étirait le canvas derrière les pads, et la ligne de frappe tombait dessous. */
  const first=zones().map(id=>padEls[id]).find(p=>p&&!p.hidden);
  if(first){const hh=Math.max(40,first.offsetTop-7);if(cv._hh!==hh){cv._hh=hh;cv.style.height=hh+'px';}}
  const w=cv.clientWidth,h=cv.clientHeight;
  if(!w||!h)return;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
  const c=cv.getContext('2d');
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  if(fallFrameN++%30===0){
    const cs=getComputedStyle(document.documentElement);
    PAD_ORDER.forEach(id=>{fallCol[id]=cs.getPropertyValue('--c-'+id).trim()||'#888';});
    fallCol.ink=cs.getPropertyValue('--ink').trim()||'#000';fallCol.surf=cs.getPropertyValue('--surface').trim()||'#fff';
    fallCol.line=cs.getPropertyValue('--line').trim()||'#ccc';fallCol.ok=cs.getPropertyValue('--ok').trim()||'#2a2';
    fallCol.warn=cs.getPropertyValue('--warn').trim()||'#e90';fallCol.err=cs.getPropertyValue('--err').trim()||'#d33';
  }
  const ids=zones(),n=ids.length,gap=7,cw=(w-gap*(n-1))/n,hitY=h-22,top=4;
  const now=ctx?vnow():0,HZ=Math.min(2.0,Math.max(0.9,2*60/state.bpm));
  const yOf=t=>hitY-(t-now)/HZ*(hitY-top);
  const {out,beats}=upcoming(now,HZ);
  const mineSet=chal.on?new Set(chalMine()):null;
  /* couloirs : ils s'éclairent quand une note arrive sur la ligne */
  const near=new Set();
  out.forEach(o=>{if(Math.abs(o.t-now)<.1&&(!mineSet||mineSet.has(o.id))&&!(chal.on&&o.ph&&o.ph!==chal.ph&&!(chal.ph==='count'&&o.ph==='play')))near.add(o.id);});
  recent.forEach(r=>{if(Math.abs(r.t-now)<.1)r.ids.forEach(id=>{if(!r.hit[id]&&(!mineSet||mineSet.has(id)))near.add(id);});});
  ids.forEach((id,i)=>{
    const x=i*(cw+gap);
    c.globalAlpha=near.has(id)?.24:.1;c.fillStyle=fallCol[id];c.beginPath();c.roundRect(x,0,cw,h,10);c.fill();
    c.globalAlpha=1;
  });
  /* zone de frappe : « Bien » et « Parfait » en hauteur, pour voir la marge qu'on a */
  const pps=(hitY-top)/HZ,zB=Math.max(5,.085*pps),zP=Math.max(3,.04*pps);
  c.fillStyle=fallCol.ok;c.globalAlpha=.14;c.fillRect(0,hitY-zB,w,zB*2);
  c.globalAlpha=.22;c.fillRect(0,hitY-zP,w,zP*2);c.globalAlpha=1;
  if(chal.on&&state.playing&&chal.ph==='count'){
    c.globalAlpha=.55;c.fillStyle=fallCol.ink;c.textAlign='center';c.textBaseline='middle';
    c.font='800 '+Math.round(Math.min(64,h*.3))+'px system-ui,sans-serif';
    c.fillText(kvCount.textContent,w/2,hitY*.45);
    c.font='700 14px system-ui,sans-serif';c.fillText('PRÉPARE-TOI',w/2,hitY*.45+Math.min(48,h*.2));
    c.globalAlpha=1;
  }
  /* temps */
  beats.forEach(b=>{
    const y=yOf(b.t);if(y<top||y>hitY)return;
    c.globalAlpha=b.first?.5:.22;c.strokeStyle=fallCol.line;c.lineWidth=b.first?2:1;
    c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();
  });
  c.globalAlpha=1;
  /* ligne de frappe */
  c.strokeStyle=fallCol.ink;c.globalAlpha=.55;c.lineWidth=3;
  c.beginPath();c.moveTo(0,hitY);c.lineTo(w,hitY);c.stroke();c.globalAlpha=1;
  /* En défi, une note qui n'appartient pas à la phase en cours (la mesure d'écoute qui suit ton tour) n'est pas à toi : on la grise. */
  const foreign=ph=>chal.on&&!!ph&&ph!==chal.ph&&!(chal.ph==='count'&&ph==='play');
  const note=(id,t,v,state_,ph)=>{
    const i=ids.indexOf(id);if(i<0)return;
    const y=yOf(t);if(y<-20||y>h+10)return;
    const bw=cw*(v===3?.94:v===1?.5:.78),bh=v===3?14:v===1?7:11,x=i*(cw+gap)+(cw-bw)/2;
    c.globalAlpha=state_==='hit'?.95:state_==='miss'?Math.max(0,1-(y-hitY)/60):state_==='past'?Math.max(0,1-(y-hitY)/40):1;
    if(v===1)c.globalAlpha*=.6;
    if(mineSet&&!mineSet.has(id))c.globalAlpha*=.3;
    if(state_==='next'&&foreign(ph))c.globalAlpha*=.28;
    c.fillStyle=state_==='hit'?fallCol.ok:state_==='miss'?fallCol.err:fallCol[id];
    c.beginPath();c.roundRect(x,y-bh/2,bw,bh,bh/2.4);c.fill();
    if(v===3){c.strokeStyle=fallCol.surf;c.lineWidth=2;c.stroke();}
    c.globalAlpha=1;
  };
  out.forEach(o=>note(o.id,o.t,o.v,'next',o.ph));
  /* celles qui viennent de passer : vertes si frappées */
  recent.forEach(r=>{
    if(now-r.t>0.5||r.t>now)return;
    r.ids.forEach(id=>note(id,r.t,(r.vals||{})[id]||2,r.hit[id]?'hit':(r.done&&sc.mine.has(id)&&(!mineSet||mineSet.has(id))?'miss':'past')));
  });
  /* tes frappes : un repère dans le couloir, et le verdict qui s'envole au-dessus de la ligne */
  marks.forEach(tp=>{
    const age=now-tp.born,i=ids.indexOf(tp.id);
    if(i<0||age<0||age>1.2)return;
    const col=tp.kind==='ok'?fallCol.ok:tp.kind==='warn'?fallCol.warn:fallCol.err,cx=i*(cw+gap)+cw/2,fade=Math.min(1,(1.2-age)/.5);
    const y=yOf(tp.t);
    if(y>-10&&y<h+10){
      c.globalAlpha=.95*fade;c.fillStyle=col;c.strokeStyle=fallCol.surf;c.lineWidth=2;
      c.beginPath();c.roundRect(cx-cw*.34,y-2.5,cw*.68,5,2.5);c.stroke();c.fill();
    }
    c.globalAlpha=fade;c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';
    c.font='800 '+Math.round(Math.max(10,Math.min(14,cw/4.4)))+'px system-ui,sans-serif';
    c.strokeStyle=fallCol.surf;c.lineWidth=3;
    const ty=hitY-20-age*34;c.strokeText(tp.txt,cx,ty);c.fillText(tp.txt,cx,ty);
    c.globalAlpha=1;
  });
}

/* ---------- Ta vraie batterie : MIDI (batterie électronique) ou micro ----------
   Chaque coup reçu allume son pad et est noté comme une frappe sur l'écran.
   MIDI : le fût exact et l'heure exacte, par le câble USB de la batterie.
   Micro : les coups entendus, reconnus par les fûts appris dans Écoute (sinon grave / médium / aigu).
   Chaque entrée a son propre réglage de délai. */
let kvMic=false,kvMicStarted=false,kvMidi=false,midiAcc=null;
const extIn=()=>kvMic||kvMidi;
const outLat=()=>(ctx&&(ctx.outputLatency||ctx.baseLatency))||0;
const inLat=()=>{try{const t=live&&live.stream.getAudioTracks()[0],l=t&&t.getSettings&&t.getSettings().latency;return typeof l==='number'?l:0;}catch(e){return 0;}};
const micLatency=()=>outLat()+inLat()+(state.kvl.micOff||0)/1000;
const midiLatency=()=>outLat()+(state.kvl.midiOff||0)/1000;
const curOff=()=>kvMidi?state.kvl.midiOff:kvMic?state.kvl.micOff:state.kvl.off;
function shiftOff(ms){
  const k=kvMidi?'midiOff':kvMic?'micOff':null;
  if(k){state.kvl[k]=Math.max(-200,Math.min(500,Math.round((state.kvl[k]||0)+ms)));save();}
  else setOff(state.kvl.off+ms);
}
var hearTxt='';
function hear(txt){hearTxt=txt;$('#kvHearTxt').textContent=txt;$('#kvHear').hidden=!txt||state.playing;}
function extUI(){
  $('#kvMic').setAttribute('aria-pressed',String(kvMic));
  $('#kvMidi').setAttribute('aria-pressed',String(kvMidi));
  if(!extIn()){hear('');$('#kvTake').hidden=true;}
  updateHint();
}
const micUI=extUI;
/* Pendant la lecture, la rangée du bas montre le score ; à l'arrêt, ce que l'appli entend. */
function hearRefresh(){$('#kvHear').hidden=!hearTxt||state.playing||!extIn();}
async function setMic(on){
  if(on===kvMic)return;
  if(on){
    if(kvMidi)setMidi(false);
    hear('Allumage du micro…');
    if(!state.live){
      await startLive();
      if(!state.live){hear(listenMsg.textContent.replace(/^Erreur : /,'')||'Le micro n\'a pas pu démarrer.');return;}
      kvMicStarted=true;
    }
    kvMic=true;if(live)live.pk=0;
    hear('Micro : joue, les pads s\'allument.');
  }else{
    kvMic=false;
    if(kvMicStarted&&state.live)stopLive();
    kvMicStarted=false;
  }
  extUI();
}
$('#kvMic').addEventListener('click',()=>setMic(!kvMic));
function showHeard(){
  if(!kvMic)return;
  if(!res||res.bpm==null||res.clarity<0.12){hear('Micro : pas encore de tempo net.');$('#kvTake').hidden=true;return;}
  showTempo(Math.round(effBpm(res)),res.clarity>=0.25);
}
let takeBpm=0;
function showTempo(b,sure){
  takeBpm=b;hearTxt='≈ '+b+' BPM';
  $('#kvHearTxt').innerHTML='Tu joues à <b>≈ '+b+' BPM</b>';
  hearRefresh();
  $('#kvTake').hidden=state.playing||!sure||Math.abs(b-state.bpm)<2;
}
$('#kvTake').addEventListener('click',()=>{if(takeBpm){setBpm(takeBpm);$('#kvTake').hidden=true;}});
function padFlash(id){
  const p=padEls[id];
  if(p&&!p.hidden){p.classList.add('on');clearTimeout(p._t);p._t=setTimeout(()=>p.classList.remove('on'),130);}
}
/* Un coup est retenu s'il est assez fort par rapport aux derniers : le haut-parleur du téléphone,
   plus faible que ta batterie, ne déclenche pas de fausses frappes. */
function micHits(ids,t,strength){
  if(!live)return;
  if(gmMic&&gm.on&&!kvMic){live.pk=Math.max(live.pk*0.97,strength);if(strength>=0.3*live.pk)gmMicHit(gmToGame(t-micLatency()));return;}
  if(!kvOpen||!kvMic)return;
  live.pk=Math.max(live.pk*0.97,strength);
  if(strength<0.3*live.pk)return;
  if(cb.on){cbTap('mic',t-outLat()-inLat());return;}
  ids.forEach(id=>{padFlash(id);judge(id,t-micLatency());});
}
/* Les numéros de notes de batterie General MIDI, ceux des Alesis (Nitro, DM10) et de la plupart des batteries électroniques.
   Les trois toms de l'Alesis Nitro Max : tom 1 = 48 (bord 50), tom 2 = 45 (bord 47), tom 3 = 43 (bord 58).
   La ride : 51 (bord 59, cloche 53). La splash : 55. */
const GM_DRUM={35:'poum',36:'poum',37:'tchak',38:'tchak',39:'tchak',40:'tchak',
  42:'tss',22:'tss',51:'ding',59:'ding',53:'ding',46:'tchaa',26:'tchaa',
  48:'tim',50:'tim',47:'doum',45:'doum',43:'toum',41:'toum',58:'toum',
  49:'psch',57:'psch',55:'pchi',52:'psch',27:'psch'};
/* les zones que la batterie électronique distingue : ride 51 = corps, 53 = cloche, 59 = bord */
const GM_ZONE={51:'corps',53:'cloche',59:'bord'};
/* La pédale du charley (44) n'est pas un pad : elle ferme le charley (voir hhPedalMsg), et ne compte comme un coup
   que dans le jeu « Avec le charley », où on peut tenir le temps au pied. */
const midiVel=v=>Math.max(0.25,Math.min(1.3,v/100));
const midiHitsT=[];
function midiTempo(t){
  midiHitsT.push(t);while(midiHitsT.length>16)midiHitsT.shift();
  if(midiHitsT.length<8)return;
  const ioi=[];for(let i=1;i<midiHitsT.length;i++){const d=midiHitsT[i]-midiHitsT[i-1];if(d>0.08)ioi.push(d);}
  if(ioi.length<6)return;
  /* chaque écart ramené dans une plage de un temps, puis la médiane */
  const beats=ioi.map(d=>{while(d<0.4)d*=2;while(d>1.2)d/=2;return d;}).sort((a,b)=>a-b);
  const med=beats[beats.length>>1];
  const agree=beats.filter(d=>Math.abs(d-med)/med<0.08).length/beats.length;
  if(agree>=0.6)showTempo(Math.round(60/med),true);
}
function midiMsg(e){
  const [st,note,vel]=e.data;
  if((st&0xf0)!==0x90||!vel)return;
  const id=GM_DRUM[note];if(!id)return;
  ensureAudio();
  /* l'heure du coup, ramenée sur l'horloge du son */
  let t=ctx.currentTime;
  try{const o=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();if(o&&o.performanceTime)t=o.contextTime+(e.timeStamp-o.performanceTime)/1000;else t=ctx.currentTime-(performance.now()-e.timeStamp)/1000;}catch(err){}
  lightIcons([id]);showWord([id],vel>=110?3:vel<40?1:2);
  if(!kvOpen)return;
  padFlash(id);
  if(!state.playing)midiTempo(t);
  judge(id,t-midiLatency());
}
function midiRoute(e){hhPedalMsg(e);if(bd.open&&!bd.go&&bdBusy())bdClose();if(bd.open&&bdPad(e))return;if(gm.on){const d=e.data;if(d&&(d[0]&0xf0)===0x90&&d[2])gm.midiN=(gm.midiN||0)+1;}if(state.tab==='accueil'&&!gm.on&&!cb.on){acMidiHit(e);return;}if(state.tab==='mots'&&!gm.on&&!cb.on&&!kvOpen){trMidi(e);return;}if(cb.on){cbMidi(e);return;}if(rt.on){rtMidi(e);return;}if(gm.vr&&vrMod&&vrMod.midiPad){const [st,nt,v]=e.data;if((st&0xf0)===0x90&&v&&GM_DRUM[nt]&&vrMod.midiPad(GM_DRUM[nt],v))return;}if(gm.vr&&!gm.on&&vrMod){const [st,nt,v]=e.data;if((st&0xf0)===0x90&&v&&GM_DRUM[nt]){vrMod.midiIdle(GM_DRUM[nt]);recHit(GM_DRUM[nt],v/100);}return;}if(gm.on){if(gm.midi)gmMidi(e);return;}if(mn.midi&&state.tab==='mains'&&!kvOpen)mnMidi(e);else if(kvMidi)midiMsg(e);else padMidi(e);}
/* Ailleurs (Réglages, Parcours, Rythme…) : un coup sur la batterie allume le pad du haut et fait son son. */
function padMidi(e){
  const [st,nt,v]=e.data;if((st&0xf0)!==0x90||!v)return;
  if(nt===HH_PEDAL){if(ensureAudio())chickVoice(ctx.currentTime,midiVel(v));return;}
  const id=GM_DRUM[nt];if(!id)return;
  lightIcons([id]);
  if(ensureAudio())voice(id,ctx.currentTime,midiVel(v),GM_ZONE[nt]);
}
/* le relais de la batterie (voir plus bas, « Relais de la batterie ») : déclaré ici, avant tout usage */
const RL_SHARE='poumtchak.relais.partage',RL_CODE='poumtchak.relais.code',RL_PRE='poumtchak-relais-';
const rl={role:null,peer:null,conn:null,code:'',input:{name:'Batterie de l\'ordinateur (relais)',onmidimessage:null},retry:0,n:0};
function midiInputs(){const L=midiAcc?[...midiAcc.inputs.values()]:[];if(rl.role==='recv'&&rl.conn)L.push(rl.input);return L;}
function midiBind(){
  const ins=midiInputs();
  const on=kvMidi||mn.midi||gm.midi;
  /* partage en cours : chaque coup d'une vraie batterie part aussi vers l'autre appareil */
  /* batterie éteinte dans l'appli : un coup sur un pad propose quand même le petit défi (bdIdle) */
  ins.forEach(i=>{i.onmidimessage=i===rl.input?(on?midiRoute:bdIdle):rl.role==='send'?(e=>{rlSend(e);if(on)midiRoute(e);else bdIdle(e);}):on?midiRoute:bdIdle;});
  bdSeen(ins);
  if(!kvMidi)return;
  if(!ins.length)hear('MIDI : branche la batterie (câble USB).');
  else hear('MIDI : '+ins.map(i=>i.name||'batterie').join(', ')+' ✓');
}
async function setMidi(on){
  if(on===kvMidi)return;
  if(on){
    if(!navigator.requestMIDIAccess){
      hear('Pas de MIDI dans ce navigateur.');
      $('#kvScore').textContent='Sur iPhone : ouvre la page dans « Web MIDI Browser ». Sinon Chrome (Android, ordinateur).';
      return;
    }
    if(kvMic)await setMic(false);
    try{
      if(!midiAcc){midiAcc=await navigator.requestMIDIAccess({sysex:false});midiAcc.onstatechange=()=>midiBind();}
    }catch(err){hear('MIDI refusé par le navigateur.');return;}
    kvMidi=true;midiHitsT.length=0;
  }else kvMidi=false;
  midiBind();extUI();
}
$('#kvMidi').addEventListener('click',()=>setMidi(!kvMidi));

/* ---------- Défi ---------- */
const chalMine=()=>myDrums();
function chalText(){
  const p=$('#kvChal');
  if(!p)return;
  p.hidden=state.kvl.mode!=='defi';
  if(p.hidden)return;
  if(!chal.on){p.textContent=chal.last||'Départ tout doux à '+state.bpm+' BPM. À '+CHAL_OK+' % le tempo monte, sinon on y va plus doucement : pas de stress.';return;}
  p.innerHTML='<b>Manche '+(chal.round+1)+'</b> · '+state.bpm+' BPM'+(chal.best?' · record '+chal.best:'')+
    (chal.res?'<small class="'+chal.resKind+'">'+chal.res+'</small>':'');
}
function chalPop(e){
  if(e.ph!==chal.ph){
    const prev=chal.ph;chal.ph=e.ph;
    if(prev==='play')chalEvaluate();
    if(e.ph!=='count')endCount();
    if(e.ph==='play'){
      Object.assign(sc,{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,offs:[],mine:new Set(chalMine())});
      chal.res='';setVerdict('','');updateScore();
    }
    chalText();updateHint();
  }
  if(e.ph==='count')countBeat(e);
}
function chalEvaluate(){
  checkMisses();
  recent.forEach(r=>{
    if(r.ph==='play'&&!r.done){r.done=true;r.ids.forEach(id=>{if(sc.mine.has(id)&&!r.hit[id])sc.miss++;});}
  });
  const n=judged(),p=pct(),old=state.bpm;
  chal.round++;
  if(n)ssDone('pratique');
  bpmAuto=true;
  if(n&&p>=CHAL_OK){
    chal.best=Math.max(chal.best,old);
    const up=Math.min(220,old+Math.max(4,Math.round(old*0.08)));
    setBpm(up);
    const stars=p>=95?3:p>=88?2:1,hello=['Bravo !','Bien joué !','Superbe !','Tu l\'as !'][(chal.round-1)%4];
    chal.res='★'.repeat(stars)+'☆'.repeat(3-stars)+' '+p+' % · '+(up>old?'on accélère à '+up+' BPM !':'tempo maximum, bravo !');
    chal.resKind='ok';
    setVerdict(hello,'ok',2400);
    celebrate();
  }else{
    const down=Math.max(40,old-Math.max(3,Math.round(old*0.1)));
    setBpm(down);
    if(!n)chal.res='Rien joué : écoute bien, puis tape à ton tour.';
    else chal.res=p+' % · '+(p>=60?'presque ! ':'pas grave, ')+(down<old?'on ralentit à '+down+' BPM.':'on réécoute.');
    chal.resKind='warn';
    setVerdict(!n?'On réécoute':p>=60?'Presque !':'Pas grave','warn',2400);
  }
  bpmAuto=false;
}
function celebrate(){
  const c=document.querySelector('.kv-card');
  c.classList.remove('win');void c.offsetWidth;c.classList.add('win');
  setTimeout(()=>c.classList.remove('win'),1600);
}
function enterChal(){
  if(chal.prev==null)chal.prev=state.bpm;
  if(!state.playing){bpmAuto=true;setBpm(chal.start);bpmAuto=false;}
}
function leaveChal(){
  if(chal.prev!=null&&!state.playing){bpmAuto=true;setBpm(chal.prev);bpmAuto=false;}
  chal.prev=null;
}
$('#kvMode').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(state.playing)stop();
  state.kvl.mode=b.dataset.v;chal.last='';
  if(state.kvl.mode==='defi')enterChal();else leaveChal();
  save();applyLayout();resetScore();
});
$('#chalBtn').addEventListener('click',()=>{
  if(state.playing)stop();
  state.kvl.mode='defi';chal.last='';enterChal();
  if(kvOpen){applyLayout();resetScore();}else openKit();
  play();
});

/* ---------- Jouer ce qui est écrit : une suite de mots en haut, on la joue en lisant ----------
   Sans tempo : seul l'ordre des coups compte, et l'appli déduit ton tempo de ce que tu joues.
   Au tempo : chaque mot dure une croche, avec le clic ; « . » est une croche de silence. */
const EC_KEY='poumtchak.ecrit';
/* Les mots du mode, en plus du dictionnaire : « ts » (charley) et « oum » / « ah » se disent ensemble. */
const EC_WORDS={ts:['tss']};
const EC_DEFAULT='tsoum ts tsah ts tsoum ts tsah pschoum ts tsoum tsah ts';
const EC_GROUP=0.12,EC_MAX=256;
const ec={text:EC_DEFAULT,rh:'libre',bass:true,toks:[],len:0,res:[],i:0,pend:null,pendT:0,times:[],run:null,raf:0,compose:false,cmp:null,cmpT:0,done:false,last:null,vr:false,vrRep:2};
try{const o=JSON.parse(localStorage.getItem(EC_KEY)||'null');if(o){if(typeof o.text==='string')ec.text=(o.wv===WORDS_V?o.text:renameWords(o.text)).slice(0,4000);if(o.rh==='tempo')ec.rh='tempo';if(o.bass===false)ec.bass=false;if([1,2,4].includes(o.vrRep))ec.vrRep=o.vrRep;}}catch(e){}
const ecSave=()=>{try{localStorage.setItem(EC_KEY,JSON.stringify({text:ec.text,rh:ec.rh,bass:ec.bass,vrRep:ec.vrRep,wv:WORDS_V}));}catch(e){}};
/* Les suites gardées : on les retrouve dans la liste, et dans le menu du casque (sans clavier). */
const EC_SUITES_KEY='poumtchak.ecrit.suites',EC_SUITES_MAX=30;
function ecSuites(){try{const L=JSON.parse(localStorage.getItem(EC_SUITES_KEY)||'[]');return Array.isArray(L)?L.filter(x=>x&&typeof x.text==='string'&&x.text.trim()).map(x=>({name:String(x.name||x.text).slice(0,40),text:x.text.slice(0,4000)})).slice(0,EC_SUITES_MAX):[];}catch(e){return [];}}
function ecSuitesSet(L){try{localStorage.setItem(EC_SUITES_KEY,JSON.stringify(L.slice(0,EC_SUITES_MAX)));}catch(e){}}
const ecName=t=>{const x=t.trim().replace(/\s+/g,' ');return x.length>28?x.slice(0,27).trim()+'…':x;};
/* Le solfège précise les durées : une syllabe par mot qui suit. Sans syllabe, un mot dure une croche.
   ta = noire, ti = croche, ti-ri = deux doubles croches, tim-ri / ti-rim = croche pointée et double,
   tri-o-let = triolet de croches, ta-a = blanche, ta-a-a-a = ronde. Durées comptées en croches. */
const EC_RESTS={soupir:2,'demi-soupir':1,'quart-de-soupir':0.5,'demi-pause':4,pause:8};
function ecSolf(low){
  const s=low.replace(/-/g,'');
  if(!s||!/^(tri|tim|rim|let|ti|ri|ta|o|a)+$/.test(s))return null;
  const sy=s.match(/tri|tim|rim|let|ti|ri|ta|o|a/g),out=[];
  for(let k=0;k<sy.length;k++){
    const x=sy[k],p=out[out.length-1];
    if(x==='tri'){if(sy[k+1]!=='o'||sy[k+2]!=='let')return null;out.push([2/3,'tri'],[2/3,'o'],[2/3,'let']);k+=2;continue;}
    if(x==='o'||x==='let')return null;
    if(x==='a'){if(!p||!/^ta/.test(p[1]))return null;p[0]+=2;p[1]+='-a';continue;}
    if(x==='ri'||x==='rim'){if(!p||(p[1]!=='ti'&&p[1]!=='tim')||(x==='rim'&&p[1]!=='ti'))return null;if(p[1]==='ti')p[0]=0.5;out.push([x==='ri'?0.5:1.5,x]);continue;}
    out.push([x==='ta'?2:x==='tim'?1.5:1,x]);
  }
  return out;
}
function ecParse(text){
  const idx=wordIndex(dict),toks=[],bad=[];
  const look=w=>idx.get(w)||EC_WORDS[w]||null;
  let q=[];
  const dur=()=>{const x=q.shift();return x?{d:x[0],s:x[1]}:{d:1};};
  String(text).trim().split(/[\s|,;]+/).filter(Boolean).slice(0,EC_MAX).forEach(tk=>{
    const low=tk.toLowerCase().replace(/^\(|\)$/g,'');
    if(EC_RESTS[low]){toks.push({w:low,ids:[],d:EC_RESTS[low]});return;}
    if(REST.has(low)){toks.push({w:'.',ids:[],...dur()});return;}
    let ids=look(low);
    if(!ids&&low.includes('+')){const parts=low.split('+').map(look);if(parts.every(Boolean))ids=[...new Set(parts.flat())];}
    if(ids){toks.push({w:low,ids:IDS.filter(id=>ids.includes(id)),...dur()});return;}
    const so=ecSolf(low);
    if(so){q=so;return;}
    bad.push(tk);
  });
  let at=0;toks.forEach(t=>{t.at=at;at+=t.d;});
  return {toks,bad,len:at};
}
/* Un mot inconnu : l'appli propose des fûts, d'abord en le découpant en mots connus (« tsoumah » = tsoum + ah…),
   sinon d'après ses sons. Ce n'est qu'une proposition : le mot n'est gardé que si tu le valides. */
const EC_SOUNDS=[[/ps?ch|psh|crash/,'psch'],[/ding|ring|ride|ting/,'ding'],[/pchi|splash/,'pchi'],[/tim|dim/,'tim'],[/dam/,'doum'],[/doum|dum|tom/,'toum'],
  [/tchaa|tsss|ouvert/,'tchaa'],[/ts|tss|tch(?!a)/,'tss'],[/ah|ak|ac|tak|tek|pa|ka|clap/,'tchak'],[/oum|oom|boum|bou|pou|^b|^p(?!s)|um$/,'poum']];
function ecGuess(w){
  const idx=wordIndex(dict),look=x=>idx.get(x)||EC_WORDS[x]||null;
  /* découpage en mots connus, les plus longs d'abord */
  const memo=new Map();
  const cut=i=>{if(i===w.length)return [];if(memo.has(i))return memo.get(i);let r=null;
    for(let j=w.length;j>i+1&&!r;j--){const ids=look(w.slice(i,j));if(ids){const rest=cut(j);if(rest)r=[ids,...rest];}}
    memo.set(i,r);return r;};
  const parts=w.length<=24?cut(0):null;
  let ids=parts?[...new Set(parts.flat())]:[];
  if(!ids.length)EC_SOUNDS.forEach(([re,id])=>{if(re.test(w)&&!ids.includes(id))ids.push(id);});
  if(ids.includes('tchaa'))ids=ids.filter(x=>x!=='tss');
  return IDS.filter(id=>ids.includes(id));
}
/* le mot d'un groupe de fûts : les mots du mode d'abord, sinon celui du dictionnaire */
function ecWordFor(ids){
  const k=keyOf(ids);
  const own=Object.keys(EC_WORDS).find(w=>keyOf(EC_WORDS[w])===k);
  return own||comboWord(dict,ids);
}
/* Le tempo d'après les débuts de mots : un mot = une croche. Rend {bpm, reg} ou null. */
function ecTempo(times,pos){
  const P=pos||times.map((_,i)=>i),d=[];let prev=-1;
  times.forEach((t,i)=>{if(t==null)return;if(prev>=0&&P[i]>P[prev])d.push((t-times[prev])/(P[i]-P[prev]));prev=i;});
  if(d.length<3)return null;
  const s=d.slice().sort((a,b)=>a-b),med=s[s.length>>1];
  if(!(med>0.05))return null;
  const dev=d.map(x=>Math.abs(x-med)).sort((a,b)=>a-b);
  return {bpm:Math.round(30/med),reg:Math.round(dev[dev.length>>1]*1000)};
}
const ecNow=()=>ctx?ctx.currentTime-latency():performance.now()/1000;
function ecLoad(){
  const p=ecParse(ec.text);ec.toks=p.toks;ec.len=p.len;
  ecPropose(p.bad);
  ecReset();
}
const EC_PICK=['poum','tchak','tss','tchaa','psch','ding','pchi','tim','doum','toum'];
function ecPropose(bad){
  const host=$('#ecProp'),m=$('#ecMsg');host.textContent='';
  const words=[...new Set(bad.map(b=>b.toLowerCase()))];
  m.textContent=words.length?'Mot'+(words.length>1?'s':'')+' inconnu'+(words.length>1?'s':'')+' : il'+(words.length>1?'s':'')+' ne compte'+(words.length>1?'nt':'')+' pas tant que tu ne '+(words.length>1?'les':'le')+' valides pas.':'';
  words.slice(0,3).forEach(w=>{
    const row=el('div','ec-p'),sel=new Set(ecGuess(w));
    const ok=WORD_RE.test(w)&&w.length<=12&&!REST.has(w);
    row.appendChild(el('span','ec-pw','« '+w+' »'+(ok?(sel.size?' : je propose':' : choisis ses fûts'):' : lettres seulement, douze au plus')));
    if(!ok){host.appendChild(row);return;}
    const chips=el('span','ec-pc');chips.setAttribute('role','group');chips.setAttribute('aria-label','Fûts pour « '+w+' »');
    EC_PICK.forEach(id=>{const b=el('button','chip',DRUMS.find(d=>d.id===id).short);b.type='button';b.dataset.id=id;b.setAttribute('aria-pressed',String(sel.has(id)));
      b.addEventListener('click',()=>{if(sel.has(id))sel.delete(id);else sel.add(id);b.setAttribute('aria-pressed',String(sel.has(id)));});chips.appendChild(b);});
    const keep=el('button','chip ec-keep','Garder « '+w+' »');keep.type='button';
    keep.addEventListener('click',()=>{
      const ids=IDS.filter(id=>sel.has(id));
      if(!ids.length){m.textContent='Choisis au moins un fût pour « '+w+' ».';return;}
      const err=checkWord(dict,w,ids,-1);if(err){m.textContent=err;return;}
      dict.push({w,ids,src:'Mode « Écrit »'});commit();
      ecLoad();$('#ecMsg').textContent='« '+w+' » gardé : '+ecNames(ids)+'. Tu le retrouves dans « Les mots du rythme ».';
    });
    row.appendChild(chips);row.appendChild(keep);host.appendChild(row);
  });
}
function ecReset(){
  ecHalt();
  ec.res=ec.toks.map(()=>'');ec.times=ec.toks.map(()=>null);ec.i=0;ec.pend=null;ec.done=false;ec.last=null;
  ecSkipRests();ecShow();
  $('#ecKeep').hidden=true;
  $('#ecRes').textContent=!ec.toks.some(t=>t.ids.length)?'Écris ce que tu veux jouer : touche « Écrire ».':ec.rh==='tempo'?'Touche « Commencer » : une mesure de clic, puis chaque mot dure une croche.':'Joue les mots dans l\'ordre, à ton rythme : l\'appli mesure ton tempo.';
}
function ecSkipRests(){while(ec.i<ec.toks.length&&!ec.toks[ec.i].ids.length){ec.res[ec.i]='rest';ec.i++;}}
function ecShow(){
  const line=$('#ecLine');if(!line)return;
  const cur=ec.run?ec.run.cur:ec.i;
  line.textContent='';
  ec.toks.forEach((t,i)=>{
    const isCur=i===cur&&!ec.done;
    const s=el('span','ec-w'+(ec.res[i]&&ec.res[i]!=='rest'?' '+ec.res[i]:'')+(isCur?' cur':''),isCur?'['+t.w+']':t.w);
    if(t.s)s.dataset.s=t.s;
    line.appendChild(s);line.appendChild(document.createTextNode(' '));
  });
  const c=line.querySelector('.cur');if(c&&c.scrollIntoView)c.scrollIntoView({block:'nearest',inline:'nearest'});
  const t=ec.toks[cur];
  line.setAttribute('aria-label','Ce qui est écrit : '+ec.toks.map(x=>x.w).join(' ')+(t&&!ec.done?'. À jouer : '+t.w:''));
}
function ecHalt(){
  if(ec.run){cancelAnimationFrame(ec.raf);ec.run.clicks.forEach(o=>{try{o.stop();}catch(e){}});ec.run=null;}
  clearTimeout(ec.pendT);ec.pend=null;
  const g=$('#ecGo');if(g)g.textContent=ec.rh==='tempo'?'Commencer':'Recommencer';
}
function ecVerdict(txt,kind){const v=$('#kvVerdict');v.textContent=txt;v.className='kv-verdict'+(kind?' '+kind:'');clearTimeout(ec.vT);ec.vT=setTimeout(()=>{v.textContent='';v.className='kv-verdict';},700);}
const ecNames=ids=>ids.length?ids.map(id=>DRUMS.find(d=>d.id===id).short.toLowerCase()).join(' + '):'rien';
/* ----- sans tempo ----- */
function ecFreeHit(id,at){
  if(ec.done)ecReset();
  if(ec.i>=ec.toks.length)return;
  if(!ec.pend)ec.pend={ids:new Set(),t:at,i:ec.i};
  ec.pend.ids.add(id);
  const want=ec.toks[ec.i].ids;
  if(!want.includes(id))ec.pend.bad=true;
  if(!ec.pend.bad&&want.every(x=>ec.pend.ids.has(x))){ecFreeClose();return;}
  clearTimeout(ec.pendT);ec.pendT=setTimeout(ecFreeClose,EC_GROUP*1000);
}
function ecFreeClose(){
  clearTimeout(ec.pendT);const p=ec.pend;if(!p)return;ec.pend=null;
  const t=ec.toks[p.i],ok=!p.bad&&t.ids.every(x=>p.ids.has(x));
  ec.res[p.i]=ok?'ok':'bad';ec.times[p.i]=p.t;
  if(ok){ecVerdict('Juste','ok');t.ids.forEach(x=>padFeedback(x,'ok',''));}
  else{const got=IDS.filter(x=>p.ids.has(x));ecVerdict('Raté','bad');got.forEach(x=>padFeedback(x,'bad',''));
    ec.last='Tu as joué '+ecNames(got)+' ; il fallait « '+t.w+' » : '+ecNames(t.ids)+'.';}
  ec.i++;ecSkipRests();
  if(ec.i>=ec.toks.length)ecFreeEnd();
  else $('#ecRes').textContent=ec.last||'';
  ecShow();
}
function ecFreeEnd(){
  ec.done=true;
  const n=ec.toks.filter(t=>t.ids.length).length,ok=ec.res.filter(r=>r==='ok').length,tp=ecTempo(ec.times,ec.toks.map(t=>t.at));
  let txt=ok+' mot'+(ok>1?'s':'')+' juste'+(ok>1?'s':'')+' sur '+n+'.';
  const k=$('#ecKeep');k.hidden=true;
  if(tp){txt+=' Ton tempo : '+tp.bpm+' BPM (un mot = une croche), '+(tp.reg<=25?'très régulier':tp.reg<=50?'assez régulier':'irrégulier')+' (±'+tp.reg+' ms).';
    if(tp.bpm>=40&&tp.bpm<=220){k.hidden=false;k.dataset.bpm=tp.bpm;k.textContent='Jouer au tempo à '+tp.bpm;}}
  $('#ecRes').textContent=txt+' Rejoue pour recommencer.';
  if(n&&ok===n)ssDone('pratique');
}
/* ----- au tempo ----- */
function ecStart(){
  if(!ensureAudio()){$('#ecRes').textContent='Le son n\'est pas disponible sur cet appareil.';return;}
  ecReset();
  if(!ec.toks.some(t=>t.ids.length))return;
  const beat=60/state.bpm,step=beat/2,t0=ctx.currentTime+0.15+4*beat,clicks=[];
  const nb=Math.ceil(ec.len/2),dmin=Math.min(1,...ec.toks.filter(t=>t.ids.length).map(t=>t.d));
  for(let b=-4;b<nb;b++)clicks.push(ecClick(t0+b*beat,b===-4||(b>=0&&b%4===0)));
  /* la basse : une note sur chaque grosse caisse, qui tient jusqu'au mot suivant ; une harmonie par mesure */
  const bass=[];
  if(ec.bass)ec.toks.forEach(t=>{if(!t.ids.includes('poum'))return;const f=EC_BASS[Math.floor(t.at/8)%EC_BASS.length],at=t0+t.at*step;
    bass.push({t:at,f});clicks.push(...ecBassNote(at,Math.min(1.4,Math.max(0.12,t.d*step*0.92)),f));});
  ec.run={t0,step,win:Math.min(0.15,step*0.5*dmin),cur:-1,clicks,bass,hits:ec.toks.map(()=>({})),offs:[],extra:0};
  ec.i=0;$('#ecGo').textContent='Arrêter';$('#ecRes').textContent='Écoute la mesure de clic…';
  ec.raf=requestAnimationFrame(ecFrame);
}
/* sol, ré, mi, do : la grille la plus courante des chants de louange (I V vi IV), en basse */
const EC_BASS=[98,73.42,82.41,65.41];
function ecBassNote(t,dur,f){
  const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  o.type='triangle';o.frequency.value=f;o2.type='sine';o2.frequency.value=f*2;
  lp.type='lowpass';lp.frequency.value=700;
  const g2=ctx.createGain();g2.gain.value=0.25;
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.55,t+0.012);g.gain.exponentialRampToValueAtTime(0.32,t+0.15);
  g.gain.setValueAtTime(0.32,t+Math.max(0.16,dur-0.06));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(g);g.connect(ctx.destination);
  o.start(t);o2.start(t);o.stop(t+dur+0.02);o2.stop(t+dur+0.02);return [o,o2];
}
/* le clic, avec son oscillateur gardé pour pouvoir l'arrêter */
function ecClick(t,accent){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=accent?1900:1300;
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.4,t+0.003);g.gain.exponentialRampToValueAtTime(0.0001,t+0.05);
  o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+0.06);return o;
}
function ecFrame(){
  const r=ec.run;if(!r)return;
  const now=ecNow();let changed=false;
  ec.toks.forEach((t,i)=>{
    if(ec.res[i]||!t.ids.length)return;
    const at=r.t0+t.at*r.step;
    if(now>at+r.win){ec.res[i]=t.ids.every(x=>r.hits[i][x])?'ok':'bad';changed=true;
      if(ec.res[i]==='bad'){const miss=t.ids.filter(x=>!r.hits[i][x]);ec.last='Il manquait '+ecNames(miss)+' sur « '+t.w+' ».';}}
  });
  let cur=-1;
  for(let i=0;i<ec.toks.length;i++){if(ec.toks[i].ids.length&&r.t0+ec.toks[i].at*r.step+r.win>=now){cur=i;break;}}
  if(cur!==r.cur){r.cur=cur;changed=true;}
  if(now<r.t0-0.05)$('#ecRes').textContent='Prépare-toi… '+Math.ceil((r.t0-now)/(60/state.bpm));
  else if(changed)$('#ecRes').textContent=ec.last||'À toi !';
  if(changed)ecShow();
  if(cur<0&&now>r.t0+ec.len*r.step){ecTempoEnd();return;}
  ec.raf=requestAnimationFrame(ecFrame);
}
function ecTempoHit(id,at){
  const r=ec.run;if(!r)return;
  let best=-1,bd=1e9;
  ec.toks.forEach((t,i)=>{if(ec.res[i]||!t.ids.includes(id)||r.hits[i][id])return;const d=at-(r.t0+t.at*r.step);if(Math.abs(d)<Math.abs(bd)){bd=d;best=i;}});
  if(best<0||Math.abs(bd)>r.win){if(at>r.t0-r.win){r.extra++;ecVerdict('En trop','bad');padFeedback(id,'bad','');}return;}
  r.hits[best][id]=true;const ms=Math.round(bd*1000),a=Math.abs(ms);r.offs.push(ms);
  const w=a<=40?'Parfait':a<=85?'Bien':ms<0?'Tôt':'Tard';
  ecVerdict(w,a<=85?'ok':'warn');padFeedback(id,a<=85?'ok':'warn',w);
  const t=ec.toks[best];if(t.ids.every(x=>r.hits[best][x])){ec.res[best]='ok';ecShow();}
}
function ecTempoEnd(){
  const r=ec.run;ecHalt();ec.done=true;
  const n=ec.toks.filter(t=>t.ids.length).length,ok=ec.res.filter(x=>x==='ok').length;
  const o=r.offs.slice().sort((a,b)=>a-b),med=o.length?o[o.length>>1]:0;
  $('#ecRes').textContent=ok+' mot'+(ok>1?'s':'')+' juste'+(ok>1?'s':'')+' sur '+n+' à '+state.bpm+' BPM'+(r.extra?', '+r.extra+' coup'+(r.extra>1?'s':'')+' en trop':'')+
    (o.length>=4&&Math.abs(med)>=20?' ; tu joues plutôt '+(med<0?'en avance':'en retard')+' ('+Math.abs(med)+' ms)':'')+'.';
  if(n&&ok===n)ssDone('pratique');
  ecShow();
}
/* ----- composer avec les pads : des pads touchés ensemble font un seul mot ----- */
function ecComposeHit(id){
  if(!ec.cmp)ec.cmp=new Set();
  ec.cmp.add(id);clearTimeout(ec.cmpT);
  ec.cmpT=setTimeout(()=>{const ids=IDS.filter(x=>ec.cmp.has(x));ec.cmp=null;ecAppend(ecWordFor(ids));},250);
}
function ecAppend(w){const ta=$('#ecText');ta.value=(ta.value.trim()?ta.value.trim()+' ':'')+w;ecEdited();}
function ecEdited(){ec.text=$('#ecText').value;ecSave();ecLoad();}
/* appelé par judge() : toute frappe (écran, micro, MIDI) arrive ici en mode Écrit */
function ecHit(id,at){
  if(ec.compose){ecComposeHit(id);return;}
  const t=at!=null?at:ecNow();
  if(ec.rh==='tempo'){if(ec.run)ecTempoHit(id,t);return;}
  ecFreeHit(id,t);
}
function ecRender(){
  const on=state.kvl.mode==='ecrit';
  $('#kvEc').hidden=!on;$('#kitView .kv-card').hidden=on;
  if(!on){ecHalt();ecSetCompose(false);return;}
  [...$('#ecRhythm').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ec.rh)));
  $('#ecBpmBox').hidden=ec.rh!=='tempo';$('#ecBpm').textContent=state.bpm;
  $('#ecBass').hidden=ec.rh!=='tempo';$('#ecBass').setAttribute('aria-pressed',String(ec.bass));
  $('#ecText').value=ec.text;
  $('#ecHelp').textContent=Object.keys(EC_WORDS).map(w=>w+' = '+ecNames(EC_WORDS[w])).join(' · ')+' · . = silence. Les mots de « Les mots du rythme » marchent aussi (poum, tchak…).';
  ecSuitesRender();
  ecLoad();
}
function ecSuitesRender(){
  const host=$('#ecSuites');if(!host)return;host.textContent='';
  const L=ecSuites();
  if(!L.length){host.appendChild(el('p','hint','Aucune suite gardée : « Garder cette suite » la met ici, et dans le menu du casque VR.'));return;}
  L.forEach((x,i)=>{
    const row=el('span','ec-suite');
    const b=el('button','chip',x.name);b.type='button';b.setAttribute('aria-pressed',String(x.text.trim()===ec.text.trim()));
    b.addEventListener('click',()=>{ecSetCompose(false);ec.text=x.text;$('#ecText').value=x.text;ecSave();ecLoad();ecSuitesRender();$('#ecMsg').textContent='Suite « '+x.name+' » chargée.';});
    const d=el('button','chip ec-del','✕');d.type='button';d.setAttribute('aria-label','Effacer la suite « '+x.name+' »');
    d.addEventListener('click',()=>{const M=ecSuites();M.splice(i,1);ecSuitesSet(M);ecSuitesRender();$('#ecMsg').textContent='Suite « '+x.name+' » effacée.';});
    row.appendChild(b);row.appendChild(d);host.appendChild(row);
  });
}
function ecSuiteKeep(){
  const t=ec.text.trim(),m=$('#ecMsg');
  if(!ecParse(t).toks.some(x=>x.ids.length)){m.textContent='Écris d\'abord une suite à jouer.';return;}
  const L=ecSuites();
  if(L.some(x=>x.text.trim()===t)){m.textContent='Cette suite est déjà gardée.';return;}
  if(L.length>=EC_SUITES_MAX){m.textContent='Trente suites au plus : efface-en une avant.';return;}
  L.push({name:ecName(t),text:t});ecSuitesSet(L);ecSuitesRender();
  m.textContent='Suite gardée : tu la retrouves ici et dans le menu du casque VR (Écrit ›).';
}
function ecSetCompose(v){
  ec.compose=!!v;const b=$('#ecCompose');if(b)b.setAttribute('aria-pressed',String(ec.compose));
  if(v){ecHalt();$('#ecRes').textContent='Touche les pads : ceux touchés ensemble font un seul mot.';}
}
$('#ecRhythm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ec.rh=b.dataset.v==='tempo'?'tempo':'libre';ecSave();ecRender();});
$('#ecGo').addEventListener('click',()=>{ecSetCompose(false);if(ec.rh==='tempo'){if(ec.run){ecHalt();$('#ecRes').textContent='Arrêté.';ecShow();}else ecStart();}else ecReset();});
$('#ecKeep').addEventListener('click',e=>{const v=+e.currentTarget.dataset.bpm;if(v)setBpm(v);ec.rh='tempo';ecSave();ecRender();});
const ecBpmStep=d=>{if(ec.run)return;setBpm(state.bpm+d);$('#ecBpm').textContent=state.bpm;};
$('#ecSlow').addEventListener('click',()=>ecBpmStep(-4));
$('#ecFast').addEventListener('click',()=>ecBpmStep(4));
$('#ecWrite').addEventListener('click',e=>{const box=$('#ecEdit'),open=box.hidden;box.hidden=!open;e.currentTarget.setAttribute('aria-expanded',String(open));if(!open)ecSetCompose(false);});
$('#ecText').addEventListener('input',()=>{ec.text=$('#ecText').value;ecSave();clearTimeout(ec.edT);ec.edT=setTimeout(ecLoad,300);});
$('#ecText').addEventListener('keydown',e=>e.stopPropagation());
$('#ecCompose').addEventListener('click',()=>ecSetCompose(!ec.compose));
$('#ecBass').addEventListener('click',()=>{ec.bass=!ec.bass;ecSave();$('#ecBass').setAttribute('aria-pressed',String(ec.bass));});
$('#ecSave').addEventListener('click',ecSuiteKeep);
$('#ecRest').addEventListener('click',()=>ecAppend('.'));
$('#ecBack').addEventListener('click',()=>{const ta=$('#ecText');ta.value=ta.value.trim().split(/\s+/).slice(0,-1).join(' ');ecEdited();});
$('#ecClear').addEventListener('click',()=>{$('#ecText').value='';ecEdited();});
$('#ecCopy').addEventListener('click',async()=>{
  const m=$('#ecMsg');
  try{await navigator.clipboard.writeText(ec.text.trim());m.textContent='Copié : tu peux le coller dans un message ou une note.';}
  catch(e){const ta=$('#ecText');ta.focus();ta.select();m.textContent='Sélectionné : copie-le avec le menu de ton téléphone.';}
});
$('#ecPaste').addEventListener('click',async()=>{
  const m=$('#ecMsg');
  try{const t=await navigator.clipboard.readText();if(!t||!t.trim()){m.textContent='Le presse-papiers est vide.';return;}$('#ecText').value=t.trim().slice(0,4000);ecEdited();}
  catch(e){$('#ecText').focus();m.textContent='Colle ta suite dans la case avec le menu de ton téléphone.';}
});
$('#ecBtn').addEventListener('click',()=>{
  if(state.playing)stop();
  state.kvl.mode='ecrit';chal.last='';leaveChal();
  if(kvOpen){applyLayout();resetScore();}else openKit();
});
if(navigator.webdriver)window.__ec={guess:w=>ecGuess(w),parse:t=>ecParse(t).toks.map(x=>x.w+':'+x.ids.join('+')),durs:t=>ecParse(t).toks.map(x=>Math.round(x.d*1000)/1000),
  solf:w=>ecSolf(w),tempo:ecTempo,word:ids=>ecWordFor(ids),state:()=>({i:ec.i,res:ec.res.slice(),done:ec.done,run:!!ec.run,len:ec.len,vr:ec.vr}),
  bass:()=>ec.run?ec.run.bass.map(b=>({t:+(b.t-ec.run.t0).toFixed(3),f:b.f})):null,run:()=>ec.run?{t0:ec.run.t0,step:ec.run.step,now:ctx.currentTime}:null};
/* Le mode Écrit dans le casque : la suite choisie (gardée, ou celle en cours), au tempo ou sans tempo */
function ecVrList(){
  const L=ecSuites(),t=ec.text.trim();
  if(t&&!L.some(x=>x.text.trim()===t))L.unshift({name:'En cours : '+ecName(t),text:t});
  if(!L.length)L.push({name:'Exemple : '+ecName(EC_DEFAULT),text:EC_DEFAULT});
  return L;
}
/* la ligne à lire : les mots de la mesure en cours (huit croches), le mot à jouer entre crochets */
function ecBarLine(cur,mark){
  if(!ec.toks.length)return '';
  const k=Math.max(0,Math.min(cur<0?ec.toks.length-1:cur,ec.toks.length-1)),bar=Math.floor(ec.toks[k].at/8+1e-6);
  return ec.toks.map((x,i)=>({x,i})).filter(o=>Math.floor(o.x.at/8+1e-6)===bar)
    .map(o=>o.i===cur?'['+o.x.w+']':o.x.w+(mark&&ec.res[o.i]==='ok'?'✓':mark&&ec.res[o.i]==='bad'?'✗':'')).join(' ');
}
function ecVrChart(e){
  const bpm=gm.bpm,step=30/bpm,barDur=4*60/bpm,lanes=GM_LANES.vr,L=Math.max(8,Math.ceil(e.len/8-1e-6)*8),nb=e.rep*L/8;
  const notes=[],backing=[],beats=[],exo=[];
  for(let r=0;r<e.rep;r++)e.toks.forEach(t=>{
    const at=r*L+t.at,tt=at*step;
    t.ids.forEach(id=>{const lane=lanes.findIndex(l=>l.ids.includes(id));if(lane>=0)notes.push({t:tt,lane,id,vel:2});else backing.push({t:tt,id,vel:2});});
    exo.push({t:tt,w:t.w,bar:Math.floor(at/8+1e-6)});
  });
  for(let b=0;b<nb*4;b++)beats.push({t:b*60/bpm,accent:b%4===0});
  const bars=[];for(let b=0;b<=nb;b++)bars.push(b*barDur);
  notes.sort((a,b)=>a.t-b.t);
  return {notes,backing,beats,barDur,dur:nb*barDur,nLanes:lanes.length,bars,exo};
}

/* Le guide : la zone qui doit sonner maintenant s'allume, celle qui vient s'annonce. */
function guide(e){
  if(!kvOpen)return;
  PAD_ORDER.forEach(id=>padEls[id].classList.remove('cible','proche'));
  if(!state.playing)return;
  /* À ton tour, en défi, seule la partition te guide : les pads ne soufflent rien. */
  if(chal.on&&e.ph!=='listen')return;
  e.ids.forEach(id=>padEls[id].classList.add('cible'));
  const m=M();
  let bar=e.bar,st=e.step+1;
  if(st>=m.steps){st=0;bar=chal.on?chalBarAt(e.abs+1):(bar+1)%state.bars.length;}
  if(chal.on&&st===0&&e.step+1>=m.steps&&chalPhaseAt(e.abs+1)!=='listen')return;
  const g=state.bars[bar]||G();
  IDS.forEach(id=>{if(g[id][st]&&!e.ids.includes(id))padEls[id].classList.add('proche');});
}

/* Le juge. Une frappe est comparée à la note attendue la plus proche du même fût :
   à 35 ms près c'est parfait, à 70 ms c'est bien, au-delà, tôt ou tard. Une note
   que personne ne frappe est ratée ; une frappe sans note attendue est en trop.
   En « Utiles », les fûts choisis sont notés dès le départ. Ailleurs, un fût
   n'est noté qu'une fois frappé : tu peux ne jouer que grosse caisse et caisse
   claire, le reste ne te sera pas reproché. */
const sc={perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,offs:[],mine:new Set(),pts:0};
/* Le combo : ×2 dès 8 coups justes d'affilée, ×3 dès 16, ×4 dès 24. */
const combo=()=>Math.min(4,1+Math.floor(sc.streak/8));
/* Le son met du temps à sortir du téléphone : ce que tu entends arrive après l'instant programmé.
   On compense la latence de sortie, plus un décalage réglable dans les réglages de la vue. */
const latency=()=>((ctx&&(ctx.outputLatency||ctx.baseLatency))||0)+(state.kvl.off||0)/1000;
const judgeWin=()=>Math.min(0.18,(60/state.bpm)/M().perBeat*0.9);
function resetScore(){
  Object.assign(sc,{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,offs:[],pts:0,
    mine:new Set(state.kvl.layout==='utiles'?myDrums():[])});
  recent.forEach(e=>{e.done=true;});marks.length=0;
  setVerdict(kvOpen&&!state.playing?'Prêt':'','');updateScore();updateHint();
}
const judged=()=>sc.perfect+sc.good+sc.approx+sc.miss+sc.extra;
const pct=()=>{const n=judged();return n?Math.round(100*(sc.perfect+sc.good+0.5*sc.approx)/n):0;};
let verdictTimer=0;
function setVerdict(txt,kind,ttl){
  const v=$('#kvVerdict');
  v.textContent=txt;v.className='kv-verdict'+(kind?' '+kind:'');
  if(txt&&state.playing){void v.offsetWidth;v.classList.add('pop');}
  clearTimeout(verdictTimer);
  if(txt&&state.playing)verdictTimer=setTimeout(()=>{v.textContent='';v.className='kv-verdict';},ttl||650);
}
/* Les points s'envolent du pad frappé. */
function flyPts(id,txt,kind){
  const p=padEls[id];if(!p||p.hidden)return;
  const r=p.getBoundingClientRect(),z=kvPads.getBoundingClientRect();
  const f=el('span','fly '+kind,txt);f.setAttribute('aria-hidden','true');
  f.style.left=(r.left-z.left+r.width/2)+'px';f.style.top=(r.top-z.top+r.height*0.3)+'px';
  kvPads.appendChild(f);setTimeout(()=>f.remove(),800);
}
function padFeedback(id,kind,txt){
  const p=padEls[id];if(!p)return;
  p.classList.remove('fb-ok','fb-warn','fb-bad');
  p.querySelector('.pv').textContent=txt||'';
  void p.offsetWidth;p.classList.add('fb-'+kind);
  clearTimeout(p._f);p._f=setTimeout(()=>p.classList.remove('fb-'+kind),260);
}
function judge(id,at){
  if(kvOpen&&state.kvl.mode==='ecrit'){ecHit(id,at);return;}
  if(!kvOpen||!state.playing||!ctx||(chal.on&&chal.ph==='listen'))return;
  if(chal.on&&!chalMine().includes(id))return;
  sc.mine.add(id);
  const now=at!=null?at:ctx.currentTime-latency(),win=judgeWin();
  let best=null,bd=1e9;
  for(let i=0;i<recent.length;i++){
    const e=recent[i];
    if(e.hit[id]||e.ids.indexOf(id)<0||(chal.on&&e.ph!=='play'))continue;
    const d=now-e.t;
    if(Math.abs(d)<Math.abs(bd)){bd=d;best=e;}
  }
  if(best&&Math.abs(bd)<=win){
    farOffs.length=0;
    best.hit[id]=true;
    const ms=bd*1000,a=Math.abs(ms);
    sc.offs.push(ms);if(sc.offs.length>12)sc.offs.shift();
    let gain;
    if(a<=40){sc.perfect++;sc.streak++;gain=100;setVerdict('Parfait','ok');padFeedback(id,'ok','Parfait');addTap(id,now,'ok','Parfait');}
    else if(a<=85){sc.good++;sc.streak++;gain=60;setVerdict('Bien','ok');padFeedback(id,'ok','Bien');addTap(id,now,'ok','Bien');}
    else{const w=ms<0?'Tôt':'Tard';sc.approx++;gain=25;setVerdict(w,'warn');padFeedback(id,'warn',w);addTap(id,now,'warn',w);}
    gain*=combo();sc.pts+=gain;
    flyPts(id,'+'+gain,a<=85?'ok':'warn');
    if(sc.streak>sc.best)sc.best=sc.streak;
    if([5,10,20,30,50].includes(sc.streak))setVerdict('Série de '+sc.streak+' !','ok',1100);
  }else{
    if(chal.on&&chal.ph!=='play')return;
    /* Tu as tapé tout près d'une note de la mesure d'écoute qui suit : ce n'est pas une faute. */
    if(chal.on&&recent.some(e=>e.ph!=='play'&&e.ids.indexOf(id)>=0&&Math.abs(now-e.t)<=win))return;
    if(best&&Math.abs(bd)<=0.45&&autoCale(bd))return;
    sc.extra++;sc.streak=0;setVerdict('En trop','bad');padFeedback(id,'bad','En trop');addTap(id,now,'bad','En trop');
  }
  updateScore();
}
/* Écouteurs Bluetooth, téléphone lent : si tes frappes tombent toutes à côté avec le même écart,
   ce n'est pas toi, c'est le délai du son. On se cale dessus tout seul. */
const farOffs=[];
function autoCale(d){
  farOffs.push(d*1000);if(farOffs.length>4)farOffs.shift();
  if(farOffs.length<4)return false;
  const mn=Math.min(...farOffs),mx=Math.max(...farOffs);
  if(mx-mn>70)return false;
  const mean=farOffs.reduce((a,b)=>a+b,0)/farOffs.length;
  farOffs.length=0;
  const was=curOff();shiftOff(mean);
  if(curOff()===was)return false;
  Object.assign(sc,{miss:0,extra:0,streak:0});
  setVerdict('Je me cale','ok',1500);
  $('#kvScore').textContent=(kvMidi?'Batterie MIDI : calée à ':kvMic?'Micro en retard : calé à ':'Son en retard sur ce téléphone : calé à ')+(curOff()>0?'+':'')+curOff()+' ms. Continue !';
  return true;
}
function checkMisses(){
  if(!kvOpen||!state.playing||!ctx)return;
  const lim=ctx.currentTime-latency()-judgeWin();
  let missed=null;
  for(let i=0;i<recent.length;i++){
    const e=recent[i];
    if(e.done||e.t>lim)continue;
    e.done=true;
    e.ids.forEach(id=>{if(sc.mine.has(id)&&!e.hit[id]){sc.miss++;sc.streak=0;missed=id;addTap(id,e.t,'bad','Oups');}});
  }
  if(missed){setVerdict('Oups','bad');padFeedback(missed,'bad','Oups');updateScore();}
}
function drawMeter(){
  const bar=$('#kvBar');
  bar.querySelectorAll('i:not(.mid)').forEach(n=>n.remove());
  const win=judgeWin()*1000;
  sc.offs.forEach((ms,i)=>{
    const t=el('i',i===sc.offs.length-1?'last':null);
    t.style.left=(50+Math.max(-50,Math.min(50,ms/win*50)))+'%';
    bar.appendChild(t);
  });
}
function tendency(){
  if(sc.offs.length<4)return '';
  const mean=sc.offs.reduce((a,b)=>a+b,0)/sc.offs.length;
  return mean>20?'plutôt en retard':mean<-20?'plutôt en avance':'bien calé';
}
function updateScore(){
  if(!kvOpen)return;
  const n=judged();
  $('#offAuto2').hidden=false;
  const kp=$('#kvPct');
  const before=kp.dataset.pts||'0';
  kp.innerHTML=n?'<b>'+sc.pts.toLocaleString('fr-FR')+'</b><small>'+pct()+' %'+(combo()>1?' · combo ×'+combo():' · précision')+'</small>':'';
  kp.dataset.pts=String(sc.pts);
  if(n&&String(sc.pts)!==before){kp.classList.remove('bump');void kp.offsetWidth;}
  kp.className='kv-pct'+(n?(pct()>=85?' ok':pct()>=60?' warn':' bad'):'')+(n&&String(sc.pts)!==before?' bump':'');
  $('#kvStreak').textContent=sc.streak>1?'série '+sc.streak:'';
  drawMeter();
  if(!state.playing){
    kvScore.textContent=n?'Bilan : '+pct()+' % de précision, série max '+sc.best+(tendency()?', '+tendency():'')+'.':'';
    return;
  }
  if(!n){kvScore.textContent='';return;}
  const justes=sc.perfect+sc.good,parts=[];
  if(justes)parts.push(justes+(justes>1?' justes':' juste'));
  if(sc.approx)parts.push(sc.approx+' tôt ou tard');
  if(sc.miss)parts.push(sc.miss+(sc.miss>1?' ratées':' ratée'));
  if(sc.extra)parts.push(sc.extra+' en trop');
  if(tendency())parts.push(tendency());
  if(state.kvl.layout!=='utiles'&&sc.mine.size)parts.push('noté sur '+list([...sc.mine]));
  kvScore.textContent=parts.join(' · ');
}

function openKit(){
  if(kvOpen)return;
  kvReturn=document.activeElement;
  kvOpen=true;$('#kitView').hidden=false;
  document.body.style.overflow='hidden';
  showOff();refreshPads();fillKitPat();renderKitRead();applyLayout();ensureAudio();keepAwake(true);ringStart();
  kvCount.textContent='1';kvCount.className='kv-count';
  resetScore();
  $('#kvClose').focus();
}
/* Choisir le rythme sans quitter la batterie. */
function fillKitPat(){
  const sel=$('#kvPat');sel.innerHTML='';
  if(!state.pattern){const o=el('option',null,'Ma grille');o.value='';o.disabled=true;sel.appendChild(o);}
  PATTERNS.forEach(p=>{const o=el('option',null,p.label+' · '+METERS[p.meter].label);o.value=p.id;sel.appendChild(o);});
  sel.value=state.pattern||'';
}
$('#kvPat').addEventListener('change',e=>{
  const p=PATTERNS.find(x=>x.id===e.target.value);if(!p)return;
  applyPattern(p);fillKitPat();applyLayout();resetScore();
});
function closeKit(silent){
  if(!kvOpen)return;
  if(kvMic)setMic(false);
  if(kvMidi)setMidi(false);
  const summary=judged()?pct()+' % de précision, série max '+sc.best+(tendency()?', '+tendency():''):'';
  kvOpen=false;$('#kitView').hidden=true;
  document.body.style.overflow='';
  kvMutes=new Set();counting=false;
  if(chal.on&&state.playing)stop();
  chal.last='';
  if(state.kvl.mode==='defi'){state.kvl.mode='libre';leaveChal();}
  if(state.kvl.mode==='ecrit'){ecHalt();ecSetCompose(false);state.kvl.mode='libre';$('#kvEc').hidden=true;$('#kitView .kv-card').hidden=false;}
  PAD_ORDER.forEach(id=>padEls[id].classList.remove('cible','proche'));
  if(drill==='screen'&&!silent){
    stop();
    if(summary)$('#drillMsg').textContent='Dernier passage : '+summary+'.';
  }
  if(!state.playing&&!state.live)keepAwake(false);
  if(kvReturn&&kvReturn.focus&&document.contains(kvReturn))kvReturn.focus();
}
$('#kitBtn').addEventListener('click',()=>{if(!kvOpen){state.kvl.mode='libre';chal.last='';leaveChal();}openKit();});
$('#kvClose').addEventListener('click',()=>closeKit());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&kvOpen)closeKit();});

/* ---------- Mains : n coups par temps à chaque main, notées à part ---------- */
const MN_KEY='poumtchak.mains';
/* 0 = « ça change à chaque temps » : 1, 2, 3 puis 4 coups. */
const MN_OPTS=[
  {v:1,frac:'1 temps',note:'noire',kod:'ta',tak:'ta',cnt:'1'},
  {v:2,frac:'½ temps',note:'croches',kod:'ti-ti',tak:'ta-di',cnt:'1 et'},
  {v:3,frac:'⅓ temps',note:'triolet',kod:'tri-o-let',tak:'ta-ki-da',cnt:'1 et a'},
  {v:4,frac:'¼ temps',note:'doubles',kod:'ti-ri-ti-ri',tak:'ta-ka-di-mi',cnt:'1 é et a'},
  {v:0,frac:'1 → ¼',note:'change à chaque temps',kod:'ta · ti-ti · tri-o-let · ti-ri-ti-ri',tak:'ta · ta-di · ta-ki-da · ta-ka-di-mi',cnt:'1 · 2 et · 3 et a · 4 é et a'}
];
const mn={on:false,view:'lignes',sel:{l:2,r:1},sound:'tout',vox:{l:'doum',r:'tchak'},mode:'ensemble',pg:null,bs:{},barT:[],shown:null,mute:false,walk:false,midi:false,bar:0,beat:0,nextT:0,timer:0,raf:0,q:[],cur:-1,exp:{l:[],r:[]},st:null};
/* Au-delà de 4 coups par temps : « Plus de coups », sans plafond musical (garde-fou : MN_MAX). */
const MN_MAX=64;
/* Rythme euclidien : « e3/8 » = 3 coups répartis le plus régulièrement possible sur 8 cases de la mesure (le premier sur le 1). */
const mnEu=v=>typeof v==='string'&&/^e\d+\/\d+$/.test(v)?v.slice(1).split('/').map(Number):null;
function euclid(k,n){const out=[];for(let i=0;i<n;i++)out.push((i*k)%n<k?1:0);return out;}
/* où tombent les coups dans la mesure (0 = le 1, 1 = la mesure suivante) */
function mnBarPos(v){
  if(v===-1)return [];
  const e=mnEu(v);if(e){const g=euclid(e[0],e[1]),o=[];g.forEach((x,i)=>{if(x)o.push(i/e[1]);});return o;}
  const a=v===0?[1,2,3,4]:[v,v,v,v],o=[];a.forEach((n,b)=>{for(let k=0;k<n;k++)o.push((b+k/n)/4);});return o;
}
/* les coups du temps b, en part du temps (0 = sur le temps) */
const mnBeat=(v,b)=>mnBarPos(v).filter(p=>Math.floor(p*4+1e-9)===b).map(p=>p*4-b);
const mnArr=v=>{if(mnEu(v)){const a=[0,0,0,0];mnBarPos(v).forEach(p=>a[Math.floor(p*4+1e-9)]++);return a;}return v===-1?[0,0,0,0]:v===0?[1,2,3,4]:[v,v,v,v];};
/* écart entre deux coups d'une main, pour la fenêtre de jugement */
const mnIv=(v,beat,n)=>{const e=mnEu(v);return e?4*beat/e[1]:beat/Math.max(1,n);};
const mnHand=h=>h==='l'?'gauche':'droite';
const mnVoxOk=v=>typeof v==='string'&&(IDS.includes(v)||Object.prototype.hasOwnProperty.call(SOFT,v));
function mnSave(){try{localStorage.setItem(MN_KEY,JSON.stringify({sel:mn.sel,sound:mn.sound,vox:mn.vox,mode:mn.mode,view:mn.view,v2:1}));}catch(e){}}
function mnLoad(){
  try{
    const o=JSON.parse(localStorage.getItem(MN_KEY)||'null');
    const ok=v=>Number.isInteger(v)&&v>=-1&&v<=MN_MAX||(mnEu(v)&&mnEu(v)[0]>=1&&mnEu(v)[0]<=mnEu(v)[1]&&[8,12,16].includes(mnEu(v)[1]));
    if(o&&o.sel&&ok(o.sel.l)&&ok(o.sel.r))mn.sel={l:o.sel.l,r:o.sel.r};
    if(o&&['ensemble','empiler','ancre'].includes(o.mode))mn.mode=o.mode;
    if(o&&o.vox)['l','r'].forEach(h=>{if(mnVoxOk(o.vox[h]))mn.vox[h]=o.vox[h];});
    /* depuis les vues « Deux lignes » et « Batterie », la vue par défaut est « Deux lignes » (une fois) */
    if(o&&['couloirs','orbites','lignes','batterie'].includes(o.view)&&(o.v2||!['couloirs'].includes(o.view)))mn.view=o.view;
    if(o&&['tout','clic','rien'].includes(o.sound))mn.sound=o.sound;
    else if(o&&o.model===false)mn.sound='clic';
  }catch(e){}
}
function mnOptHTML(o){
  const sol=state.solf==='kodaly'?o.kod:o.tak;
  const nb=t=>t.replace(/-/g,'\u2011').replace(/ · /g,'\u00a0· ');
  return '<span class="f"><b>'+o.frac+'</b><span>'+o.note+'</span></span><span class="s">'+nb(sol)+'</span><span class="c">'+nb(o.cnt)+'</span>';
}
function mnBuildCols(){
  ['l','r'].forEach(h=>{
    const col=$(h==='l'?'#mnColL':'#mnColR');
    col.querySelectorAll('.mn-opt,.mn-more').forEach(e=>e.remove());
    MN_OPTS.forEach(o=>{
      const b=document.createElement('button');b.type='button';b.className='mn-opt';b.setAttribute('role','radio');b.dataset.v=o.v;
      b.setAttribute('aria-label','Main '+mnHand(h)+' : '+(o.v?o.v+(o.v>1?' coups':' coup')+' par temps, '+o.note+', '+o.frac:'1, 2, 3 puis 4 coups, '+o.note));
      b.innerHTML=mnOptHTML(o);
      b.addEventListener('click',()=>{mn.walk=false;$('#mnWalk').checked=false;mn.sel[h]=o.v;mnSave();mnRender();});
      b.addEventListener('keydown',e=>{
        const k=e.key;if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(k))return;
        e.preventDefault();
        const i=MN_OPTS.indexOf(o),j=(i+(k==='ArrowDown'||k==='ArrowRight'?1:MN_OPTS.length-1))%MN_OPTS.length;
        mn.walk=false;$('#mnWalk').checked=false;mn.sel[h]=MN_OPTS[j].v;mnSave();mnRender();
        col.querySelector('.mn-opt[data-v="'+MN_OPTS[j].v+'"]').focus();
      });
      col.appendChild(b);
    });
    /* plus de 4 coups : 5, 6, 7… 11… au pas de 1 */
    const more=document.createElement('div');more.className='mn-more';more.dataset.h=h;
    more.innerHTML='<button type="button" class="mn-opt mn-mv" role="radio" aria-label="Main '+mnHand(h)+' : plus de 4 coups par temps"><span class="f"><b>Plus de coups</b><span class="mn-mn"></span></span></button>'
      +'<span class="mn-step"><button type="button" class="ib" data-d="-1" aria-label="Un coup de moins, main '+mnHand(h)+'">−</button><button type="button" class="ib" data-d="1" aria-label="Un coup de plus, main '+mnHand(h)+'">+</button></span>';
    const set=v=>{mn.walk=false;$('#mnWalk').checked=false;mn.sel[h]=Math.max(1,Math.min(MN_MAX,v));mnSave();mnRender();};
    more.querySelector('.mn-mv').addEventListener('click',()=>set(mn.sel[h]>4?mn.sel[h]:5));
    more.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>{const c=mn.sel[h];set((c>4?c:4)+ +b.dataset.d);}));
    col.appendChild(more);
  });
}
function mnRow(h){
  const host=$(h==='r'?'#mnR':'#mnL');
  host.innerHTML='';
  const v0=mn.on&&mn.shown?mn.shown[h]:mn.sel[h];
  [0,1,2,3].forEach(b=>{
    const el=document.createElement('div');el.className='mn-beat';el.dataset.b=b;
    mnBeat(v0,b).forEach((f,k)=>{const d=document.createElement('i');d.className='mn-dot';d.style.setProperty('--p',String(f));d.dataset.k=k;el.appendChild(d);});
    host.appendChild(el);
  });
}
function mnText(){
  const w=h=>{const v=mn.sel[h],e=mnEu(v);if(e)return e[0]+(e[0]>1?' coups':' coup')+' sur '+e[1]+' cases';return v===-1?'au repos':v?v+(v>1?' coups':' coup')+' par temps':'1, 2, 3 puis 4 coups';};
  return 'Gauche : '+w('l')+' · droite : '+w('r')+'.';
}
function mnRender(){
  ['l','r'].forEach(h=>{
    $(h==='l'?'#mnColL':'#mnColR').querySelectorAll('.mn-opt').forEach(b=>{
      if(b.classList.contains('mn-mv'))return;
      const on=+b.dataset.v===mn.sel[h];b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;
    });
    const mv=$(h==='l'?'#mnColL':'#mnColR').querySelector('.mn-mv'),big=mn.sel[h]>4;
    mv.setAttribute('aria-checked',String(big));mv.tabIndex=big?0:-1;
    mv.querySelector('.mn-mn').textContent=big?mn.sel[h]+' coups par temps':'5, 6, 7… 11…';
  });
  mnRow('l');mnRow('r');mnDo();
  [...$('#mnModel').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===mn.sound)));
  ['l','r'].forEach(h=>{const sel=$(h==='l'?'#mnVoxL':'#mnVoxR');if(sel&&sel.options.length&&sel.value!==mn.vox[h])sel.value=mn.vox[h];});
  [...$('#mnWay').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===mn.mode)));
  $('#mnWayTxt').textContent=MN_WAY[mn.mode];
  document.body.dataset.mnview=mn.view;
  mnEuRender();
  [...$('#mnView').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===mn.view)));
  $('#mnViewTxt').textContent=MN_VIEW[mn.view];
  if(mn.view==='orbites')mnLanes();
  if(!(mn.on&&mn.walk))$('#mnMsg').textContent=mnText();
  if(mn.on)mnMark(mn.cur);
}
function mnMark(b){document.querySelectorAll('#p-mains .mn-beat').forEach(e=>e.classList.toggle('cur',+e.dataset.b===b));}
function mnDot(h,b,k){return document.querySelector((h==='r'?'#mnR':'#mnL')+' .mn-beat[data-b="'+b+'"] .mn-dot[data-k="'+k+'"]');}

/* Notation, une main à la fois */
function mnNewStats(){return {l:{n:0,ok:0,pf:0,miss:0,extra:0,offs:[]},r:{n:0,ok:0,pf:0,miss:0,extra:0,offs:[]}};}
function mnStat(h,verdict,kind){
  const s=mn.st[h],el=$(h==='l'?'#mnStatL':'#mnStatR');
  if(!s.n&&!s.extra){el.textContent='';return;}
  const pct=Math.round(mnPct(s.ok,s.n,s.extra));
  let txt='<span><b>'+pct+' %</b> justes ('+s.ok+'/'+s.n+')'+(s.extra?' · '+s.extra+' en trop, comptés comme ratés':'')+'</span>';
  if(s.offs.length>=4){
    const m=s.offs.reduce((a,b)=>a+b,0)/s.offs.length;
    const mm=Math.round(m*1000);
    txt+='<span>'+(Math.abs(mm)<=12?'bien centrée':mm<0?'en avance de '+(-mm)+' ms':'en retard de '+mm+' ms')+'</span>';
  }
  el.innerHTML=(verdict?'<span class="mn-v '+kind+'">'+verdict+'</span>':'')+txt;
}
const mnWin=(h,t)=>{const e=mn.exp[h].find(x=>Math.abs(x.t-t)<0.5);const iv=e?e.iv:60/state.bpm;return Math.min(0.11,iv*0.45);};
function mnJudge(h,at){
  if(!mn.on||!mn.st)return;
  const L=mn.exp[h];let best=null,bd=1e9;
  L.forEach(e=>{if(e.done)return;const d=at-e.t;if(Math.abs(d)<Math.abs(bd)){bd=d;best=e;}});
  const win=best?Math.min(0.11,best.iv*0.45):0;
  if(!best||Math.abs(bd)>win){
    /* pas encore commencé : on ne compte rien */
    if(at<mn.startT-0.15)return;
    mn.st[h].extra++;mnBS(mnBarAt(at),h,null);mnStat(h,'En trop','err');return;
  }
  best.done=true;best.hit=true;best.res=Math.abs(bd)<=0.085?'ok':'warn';
  mnBS(best.bar,h,Math.abs(bd)<=0.085);
  if(Math.abs(bd)>0.085&&mn.bs[best.bar]){const o=mn.bs[best.bar][h];o[bd<0?'early':'late']=(o[bd<0?'early':'late']||0)+1;}
  const s=mn.st[h];s.n++;
  const a=Math.abs(bd);
  if(a<=0.085){s.ok++;s.offs.push(bd);}
  const v=a<=0.04?'Parfait':a<=0.085?'Bien':bd<0?'Tôt':'Tard';
  if(a<=0.04)s.pf++;
  const d=mnDot(h,best.b,best.k);if(d&&a<=0.085){d.classList.add('ok');setTimeout(()=>d.classList.remove('ok'),300);}
  mnStat(h,v,a<=0.085?'ok':'warn');
}
function mnMisses(now){
  ['l','r'].forEach(h=>{
    const L=mn.exp[h];
    while(L.length&&L[0].t<now-1)L.shift();
    L.forEach(e=>{
      if(e.done||now<=e.t+Math.min(0.11,e.iv*0.45))return;
      e.done=true;e.res='miss';mn.st[h].n++;mn.st[h].miss++;mnBS(e.bar,h,false);
      const d=mnDot(h,e.b,e.k);if(d){d.classList.add('miss');setTimeout(()=>d.classList.remove('miss'),300);}
      mnStat(h,'Raté','err');
    });
  });
}
function mnHit(h){
  const pad=$(h==='l'?'#mnPadL':'#mnPadR');
  pad.dataset.n=String((+pad.dataset.n||0)+1);
  pad.classList.add('hit');setTimeout(()=>pad.classList.remove('hit'),90);
}
/* pour les tests : secondes avant la prochaine frappe attendue d'une main */
window.__mnState=()=>({sel:{...mn.sel},view:mn.view,barT:mn.barT.slice(),exp:{l:mn.exp.l.map(e=>e.t),r:mn.exp.r.map(e=>e.t)}});
window.__mnExp=h=>{
  if(!mn.on||!ctx)return null;
  const now=ctx.currentTime-latency(),e=mn.exp[h].find(x=>!x.done&&x.t>now+0.01);
  return e?e.t-now:null;
};
/* Pause de Mains et de Rythme : le son (et donc l'horloge) s'arrête, on repart pile au même endroit. */
function pzOn(){return state.tab==='mains'?(mn.on&&!!mn.paused):(state.playing&&!!state.paused);}
function pzSet(on){
  on=!!on;
  if(state.tab==='mains'){if(!mn.on||on===!!mn.paused)return;mn.paused=on;}
  else{if(!state.playing||on===!!state.paused)return;state.paused=on;}
  audioHold=on;
  if(!ctx)return;
  if(on)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{});
  if(state.tab==='mains')$('#mnCount').textContent=on?'En pause · Espace ou P pour reprendre':'';
  updateControls();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mn.on&&!mn.paused&&state.tab==='mains')pzSet(true);});
function pzClear(){if(mn.paused||state.paused){mn.paused=false;state.paused=false;audioHold=false;if(ctx)ctx.resume().catch(()=>{});}}
function mnTap(h,at){
  if(mn.on&&mn.paused)return;
  mnHit(h);
  if(!ensureAudio())return;
  if(mn.sound==='clic'||(!mn.on&&mn.sound==='tout'))voice(mn.vox[h],ctx.currentTime,0.9);
  /* Test du jour : n'importe quel pad compte, une seule main joue. */
  mnJudge(mn.place?'r':h,at!=null?at:ctx.currentTime-latency());
}
['l','r'].forEach(h=>{
  const pad=$(h==='l'?'#mnPadL':'#mnPadR');
  pad.addEventListener('pointerdown',e=>{e.preventDefault();mnTap(h);});
  pad.addEventListener('click',e=>{if(e.detail===0)mnTap(h);});
  pad.addEventListener('contextmenu',e=>e.preventDefault());
});
document.addEventListener('keydown',e=>{
  if(state.tab!=='mains'||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  const t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'))return;
  const k=e.key.toLowerCase();
  if(mn.on&&k==='p'){e.preventDefault();e.stopImmediatePropagation();pzSet(!mn.paused);return;}
  if(k==='f'){e.preventDefault();mnTap('l');}
  else if(k==='j'){e.preventDefault();mnTap('r');}
});

/* Les couloirs au-dessus des pads : les coups qui arrivent descendent, grossissent, s'allument. */
function mnPlanAt(bar){
  if(mn.walk){const i=Math.floor(bar/2)%16;return {l:1+(i>>2),r:1+(i&3)};}
  return {l:mn.sel.l,r:mn.sel.r};
}
function mnUpcoming(now,H){
  const out={l:[],r:[]};
  ['l','r'].forEach(h=>mn.exp[h].forEach(e=>{if(e.t>now-0.25)out[h].push(e);}));
  const bt=60/state.bpm;let t=mn.nextT,raw=mn.beat,bar=mn.bar,plan=mn.plan;
  while(t<now+H){
    const b=((raw%4)+4)%4;
    if(raw>=0){
      if(b===0){if(!mn.pg)plan=mnPlanAt(bar);bar++;}
      ['l','r'].forEach(h=>{for(const f of mnBeat(plan[h],b))out[h].push({t:t+f*bt});});
    }
    t+=bt;raw++;
  }
  return out;
}
let mnCol=null;
function mnColors(){
  const cs=getComputedStyle(document.documentElement);
  const g=n=>cs.getPropertyValue(n).trim();
  mnCol={l:g('--c-doum'),r:g('--c-tchak'),ok:g('--ok'),warn:g('--warn'),err:g('--err'),line:g('--edge'),bg:g('--cell-a')};
}
function mnLanes(){
  if(!mnCol)mnColors();
  const now=ctx?ctx.currentTime-latency():0,H=Math.max(0.8,Math.min(1.5,1.25*60/state.bpm));
  const up=mn.on?mnUpcoming(now,H):{l:[],r:[]};
  ['l','r'].forEach(h=>{
    const cv=$(h==='l'?'#mnLaneL':'#mnLaneR');
    const dpr=window.devicePixelRatio||1,w=cv.clientWidth,hh=cv.clientHeight;
    if(!w||!hh)return;
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(hh*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(hh*dpr);}
    const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,hh);
    const hitY=hh-14,top=6,x=w/2;
    /* couloir et ligne de frappe */
    c.fillStyle=mnCol.bg;c.globalAlpha=0.6;
    c.beginPath();c.roundRect?c.roundRect(x-26,0,52,hh,12):c.rect(x-26,0,52,hh);c.fill();
    c.globalAlpha=1;c.strokeStyle=mnCol[h];c.lineWidth=3;
    c.beginPath();c.moveTo(x-30,hitY);c.lineTo(x+30,hitY);c.stroke();
    up[h].forEach(e=>{
      const dt=e.t-now;
      if(dt>H)return;
      let y,r,a,col=mnCol[h];
      if(dt>=0){
        const f=1-dt/H;
        y=top+(hitY-top)*f;r=4+8*f;a=0.3+0.7*f;
      }else{
        y=hitY+(-dt)*60;r=12;a=Math.max(0,1+dt/0.25);
        col=e.res==='ok'?mnCol.ok:e.res==='warn'?mnCol.warn:e.res==='miss'?mnCol.err:col;
      }
      if(dt>=0&&e.res)col=e.res==='ok'?mnCol.ok:mnCol.warn;
      c.globalAlpha=a;c.fillStyle=col;
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      if(Math.abs(dt)<0.05&&!e.res){c.globalAlpha=0.9;c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.arc(x,y,r+6,0,Math.PI*2);c.stroke();}
    });
    c.globalAlpha=1;
  });
  mnOrbitDraw(now);
}
/* Orbites : un cercle par main, et un point qui fait le tour en une mesure. La phase vient de la grille
   des temps déjà programmée : un tour = 4 temps. Les lunes sont les coups du rythme en cours ; elles
   prennent la couleur du verdict quand on les a jouées. */
/* Mains en deux lignes : main gauche en haut, main droite en bas, une mesure de 4 temps de gauche à droite.
   Les coups d'un temps sont répartis à égalité : 3 contre 4 se lit d'un coup d'œil. */
const MN_LIGNE_SYL={1:'ta',2:'ti ti',3:'tri o la',4:'ti ka ti ka',5:'5',6:'6'};
function mnLinesDraw(c,w,hh,plan,cur,now,bt){
  const x0=Math.min(170,w*0.24),x1=w-24,W=x1-x0,rows={l:hh*0.36,r:hh*0.72},TAU=Math.PI*2;
  c.font='600 14px "IBM Plex Mono",monospace';c.textAlign='center';c.textBaseline='bottom';
  for(let b=0;b<4;b++){const x=x0+W*b/4;c.strokeStyle=b?'rgba(255,255,255,.14)':'rgba(255,255,255,.35)';c.lineWidth=b?1:2;c.beginPath();c.moveTo(x,hh*0.14);c.lineTo(x,hh*0.92);c.stroke();c.fillStyle='rgba(255,255,255,.6)';c.fillText(String(b+1),x+W/8,hh*0.12);}
  ['l','r'].forEach(h=>{
    const y=rows[h],v=plan[h];
    c.strokeStyle=mnCol[h];c.globalAlpha=0.4;c.lineWidth=2;c.beginPath();c.moveTo(x0,y);c.lineTo(x1,y);c.stroke();c.globalAlpha=1;
    c.fillStyle=mnCol[h];c.font='800 '+Math.round(Math.max(15,Math.min(24,hh*0.07)))+'px "Hanken Grotesk",system-ui,sans-serif';c.textAlign='right';c.textBaseline='middle';
    c.fillText(h==='l'?'Gauche':'Droite',x0-26,y,x0-30);
    if(v===-1){c.textAlign='left';c.fillStyle='rgba(255,255,255,.45)';c.fillText('repos',x0+10,y);return;}
    const arr=mnArr(v),eu=mnEu(v),base=Math.max(8,Math.min(18,W/40)),pos=mnBarPos(v);
    if(eu){c.fillStyle='rgba(255,255,255,.3)';for(let i=0;i<eu[1];i++){c.beginPath();c.arc(x0+W*i/eu[1],y,3,0,TAU);c.fill();}}
    for(let b=0;b<4;b++){
      c.fillStyle='rgba(255,255,255,.55)';c.font='600 '+Math.round(Math.max(12,Math.min(16,hh*0.045)))+'px "Hanken Grotesk",system-ui,sans-serif';c.textAlign='center';c.textBaseline='top';
      if(!eu)c.fillText(MN_LIGNE_SYL[arr[b]]||String(arr[b]),x0+W*(b+0.5)/4,y+base+10,W/4-6);
      for(const p of pos.filter(q=>Math.floor(q*4+1e-9)===b)){
        const x=x0+W*p;
        let col=mnCol[h],a=0.6,rad=base;
        if(mn.on){
          const dp=((cur-p)%1+1)%1,tm=now-dp*4*bt;
          const e=mn.exp[h].find(q=>Math.abs(q.t-tm)<0.06);
          if(e&&e.res&&dp*4*bt<1.2){col=e.res==='ok'?mnCol.ok:e.res==='warn'?mnCol.warn:mnCol.err;a=1;}
          const ahead=((p-cur)%1+1)%1;
          if(ahead<0.25)a=Math.max(a,0.6+0.4*(1-ahead*4));
          if(ahead<0.03||dp*4*bt<0.06)rad=base*1.35;
        }
        c.globalAlpha=Math.min(1,a);c.fillStyle=col;c.beginPath();c.arc(x,y,rad,0,TAU);c.fill();
      }
      c.globalAlpha=1;
    }
  });
  if(mn.on){const x=x0+W*cur;c.strokeStyle='#F2BB4A';c.lineWidth=4;c.beginPath();c.moveTo(x,hh*0.14);c.lineTo(x,hh*0.92);c.stroke();}
}
/* Mains, vue batterie : les deux fûts des mains (réglés dans « Sons des mains »), vus du siège ; le fût de la main
   qui doit frapper s'allume juste avant le coup, G en bleu, D en orange. */
function mnKitDraw(c,w,hh,plan,cur,now,bt){
  const sz=Math.min(w*0.7,hh*0.95),h=sz/2,x0=w/2,y0=hh*0.52,TAU=Math.PI*2,hot={l:0,r:0};
  ['l','r'].forEach(h2=>{const v=plan[h2];if(v===-1)return;
    for(const p of mnBarPos(v)){const ahead=((p-cur)%1+1)%1,dp=((cur-p)%1+1)%1;
      if(mn.on&&ahead<0.08)hot[h2]=Math.max(hot[h2],1-ahead/0.08);if(mn.on&&dp*4*bt<0.12)hot[h2]=Math.max(hot[h2],1);}});
  const who={};who[mn.vox.l]='l';who[mn.vox.r]=who[mn.vox.r]?'lr':'r';
  c.textAlign='center';c.textBaseline='middle';
  for(const [id,px,py,rr,cym] of gmKitPads()){
    const X=x0+px*h,Y=y0+py*h*0.85,R=rr*h,hd=who[id];
    c.beginPath();if(id==='poum')c.ellipse(X,Y,R,R*0.62,0,0,TAU);else c.arc(X,Y,R,0,TAU);
    c.fillStyle='rgba(151,161,178,'+(cym?0.06:0.1)+')';c.fill();c.lineWidth=1.5;c.strokeStyle='rgba(151,161,178,.4)';c.stroke();
    if(hd){const hs=hd==='lr'?['l','r']:[hd],k=Math.max(...hs.map(x=>hot[x])),col=mnCol[hs[0]];
      c.globalAlpha=0.25+0.75*k;c.fillStyle=col;c.fill();c.globalAlpha=1;c.lineWidth=4;c.strokeStyle=col;c.stroke();
      c.font='900 '+Math.round(Math.max(16,R*0.6))+'px "Hanken Grotesk",system-ui,sans-serif';c.fillStyle='#fff';c.fillText(hs.map(x=>x==='l'?'G':'D').join('+'),X,Y);}
    c.font='700 '+Math.round(Math.max(11,Math.min(15,R*0.35)))+'px "Hanken Grotesk",system-ui,sans-serif';c.fillStyle=hd?'#fff':'rgba(151,161,178,.8)';c.fillText(gmW(id)||'',X,Y+(id==='poum'?R*0.62:R)+11);
  }
  c.font='700 14px "Hanken Grotesk",system-ui,sans-serif';c.textAlign='left';c.textBaseline='bottom';
  c.fillStyle=mnCol.l;c.fillText('G = main gauche',12,hh-30);c.fillStyle=mnCol.r;c.fillText('D = main droite',12,hh-10);
}
function mnOrbitDraw(now){
  const cv=$('#mnOrbit');
  if(!['orbites','lignes','batterie'].includes(mn.view))return;
  const dpr=window.devicePixelRatio||1,w=cv.clientWidth,hh=cv.clientHeight;
  if(!w||!hh)return;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(hh*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(hh*dpr);}
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,hh);
  const bt=60/state.bpm,plan=mn.on?(mn.shown||mn.plan||mn.sel):mn.sel,TAU=Math.PI*2;
  /* vue Cercle : les deux cercles en haut, les deux lignes de la mesure dessous */
  const ch=mn.view==='orbites'?hh*0.62:hh,cx=w/2,cy=ch/2,R=Math.min(w*0.44,ch*0.46),Rs={l:R,r:R*0.62};
  const phase=t=>{const raw=mn.beat+(t-mn.nextT)/bt;return (((raw%4)+4)%4)/4;};
  const cur=mn.on?phase(now):0;
  if(mn.view==='lignes'){mnLinesDraw(c,w,hh,plan,cur,now,bt);return;}
  if(mn.view==='batterie'){mnKitDraw(c,w,hh,plan,cur,now,bt);return;}
  const pos=(h,p)=>{const a=p*TAU-Math.PI/2;return {x:cx+Math.cos(a)*Rs[h],y:cy+Math.sin(a)*Rs[h],a};};
  c.lineWidth=2;
  ['l','r'].forEach(h=>{c.strokeStyle=mnCol[h];c.globalAlpha=0.35;c.beginPath();c.arc(cx,cy,Rs[h],0,TAU);c.stroke();c.globalAlpha=1;});
  /* les quatre temps */
  c.fillStyle='rgba(255,255,255,.35)';
  for(let b=0;b<4;b++){const p=pos('l',b/4);c.save();c.translate(p.x,p.y);c.rotate(p.a);c.fillRect(R*0.06,-1,10,2);c.restore();}
  c.font='600 12px "IBM Plex Mono",monospace';c.textAlign='center';c.textBaseline='middle';c.fillStyle='rgba(255,255,255,.55)';
  for(let b=0;b<4;b++){const a=(b/4)*TAU-Math.PI/2;c.fillText(String(b+1),cx+Math.cos(a)*Rs.r*0.62,cy+Math.sin(a)*Rs.r*0.62);}
  /* les cases vides (rythme euclidien) et le polygone de chaque main, comme une horloge */
  ['l','r'].forEach(h=>{
    const v=plan[h];if(v===-1)return;
    const eu=mnEu(v),P=mnBarPos(v);
    if(eu){c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=1.5;for(let i=0;i<eu[1];i++){const q=pos(h,i/eu[1]);c.beginPath();c.arc(q.x,q.y,Math.max(5,R*0.05),0,TAU);c.stroke();}}
    if(P.length>=2){c.beginPath();P.forEach((p,i)=>{const q=pos(h,p);if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);});c.closePath();
      c.globalAlpha=0.1;c.fillStyle=mnCol[h];c.fill();c.globalAlpha=0.75;c.strokeStyle=mnCol[h];c.lineWidth=2;c.stroke();c.globalAlpha=1;}
  });
  ['l','r'].forEach(h=>{
    const v=plan[h];if(v===-1)return;
    const base=Math.max(6,Math.min(11,R*0.07));
    for(const p of mnBarPos(v)){
      const pt=pos(h,p);
      let col=mnCol[h],a=0.55,rad=base;
      if(mn.on){
        const dp=((cur-p)%1+1)%1,tm=now-dp*4*bt;
        const e=mn.exp[h].find(x=>Math.abs(x.t-tm)<0.06);
        if(e&&e.res){col=e.res==='ok'?mnCol.ok:e.res==='warn'?mnCol.warn:mnCol.err;a=dp*4*bt<0.5?1-dp*4*bt:0.55;}
        const ahead=((p-cur)%1+1)%1;
        if(ahead<0.25)a=Math.max(a,0.55+0.45*(1-ahead*4));
        if(ahead<0.03||dp*4*bt<0.06)rad=base*1.35;
      }
      c.globalAlpha=Math.min(1,a);c.fillStyle=col;c.beginPath();c.arc(pt.x,pt.y,rad,0,TAU);c.fill();
    }
    c.globalAlpha=1;
  });
  { /* le trait qui tourne : une mesure par tour */
    const a=cur*TAU-Math.PI/2,L=R*1.08,ex=cx+Math.cos(a)*L,ey=cy+Math.sin(a)*L;
    c.strokeStyle='rgba(255,255,255,'+(mn.on?0.85:0.35)+')';c.fillStyle=c.strokeStyle;c.lineWidth=2.5;c.beginPath();c.moveTo(cx,cy);c.lineTo(ex,ey);c.stroke();
    c.beginPath();c.moveTo(ex,ey);c.lineTo(ex-Math.cos(a-0.35)*12,ey-Math.sin(a-0.35)*12);c.lineTo(ex-Math.cos(a+0.35)*12,ey-Math.sin(a+0.35)*12);c.closePath();c.fill();
    c.beginPath();c.arc(cx,cy,4,0,TAU);c.fill();
  }
  if(mn.on){
    ['l','r'].forEach(h=>{const pt=pos(h,cur);c.fillStyle='#fff';c.beginPath();c.arc(pt.x,pt.y,6,0,TAU);c.fill();c.strokeStyle=mnCol[h];c.lineWidth=3;c.stroke();});
  }
  c.fillStyle='rgba(255,255,255,.6)';c.font='700 11px "Hanken Grotesk",system-ui,sans-serif';c.textAlign='left';c.textBaseline='top';
  c.fillText('G · extérieur',10,8);c.textAlign='right';c.fillText('D · intérieur',w-10,8);
  c.save();c.translate(0,ch);mnLinesDraw(c,w,hh-ch,plan,cur,now,bt);c.restore();
}
/* Façons de travailler. « Une main, puis l'autre » : comme sur le papier, une main
   seule jusqu'à ce qu'elle tienne, puis l'autre entre, puis le clic s'efface, puis les
   mains échangent leurs rythmes. « Main ancre » : une main garde son rythme, l'autre
   change toutes les 2 mesures ; au bout du tour, les rôles s'inversent. */
const MN_OK=85,MN_NEED=1,MN_CONSEC=3;
/* le parcours peut demander un autre seuil (mn.goal.ok) ; le ralentissement auto reste 20 points en dessous */
const mnOkT=()=>mn.goal&&mn.goal.ok||MN_OK,mnWeakT=()=>mn.goal&&mn.goal.ok?Math.min(MN_WEAK,mn.goal.ok-20):MN_WEAK;
const MN_VIEW={lignes:'Deux lignes : main gauche en haut, main droite en bas, les coups alignés sur les 4 temps. Le trait jaune avance au tempo : frappe quand il passe sur un rond.',batterie:'Batterie : les fûts de tes deux mains, vus de ton siège. Celui qui doit frapper s\'allume : G en bleu, D en orange.',couloirs:'Couloirs : les coups descendent au-dessus de chaque pad.',orbites:'Cercle : un cercle par main (gauche dehors, droite dedans), le trait fait le tour en une mesure. Frappe quand il passe sur un rond. Les polygones montrent où les deux mains se croisent ; dessous, la même mesure en deux lignes. Essaie le cercle euclidien : 3 coups sur 8 contre 4.'};
const MN_WAY={
  ensemble:'Les deux mains jouent dès le début.',
  empiler:'Une main d\'abord (celle qui fait le moins de coups). Quand elle tient 2 mesures à 85 %, l\'autre entre. Quand les deux tiennent, 2 mesures sans clic, puis les mains échangent leurs rythmes.',
  ancre:'Une main garde son rythme, l\'autre passe par 1, 2, 3 puis 4 coups par temps, 2 mesures chacun. Puis on inverse les rôles.'
};
function mnBS(bar,h,ok){
  if(bar==null||bar<0)return;
  const o=mn.bs[bar]||(mn.bs[bar]={l:{n:0,ok:0,x:0},r:{n:0,ok:0,x:0}});
  if(ok===null){o[h].x++;return;}
  o[h].n++;if(ok)o[h].ok++;
}
/* Pas de triche : un coup en trop compte comme un coup raté. Taper sans arrêt ne fait pas monter le score. */
const mnPct=(ok,n,x)=>(n+(x||0))?100*ok/(n+(x||0)):0;
function mnBarAt(t){let k=-1;for(let i=0;i<mn.barT.length;i++){if(mn.barT[i]!=null&&mn.barT[i]<=t+0.05)k=i;}return k;}
function mnBarPct(j,h){const o=mn.bs[j];return o&&o[h].n?mnPct(o[h].ok,o[h].n,o[h].x):null;}
function mnRangePct(h,a,b){
  let n=0,ok=0,x=0;for(let j=a;j<=b;j++){const o=mn.bs[j];if(o){n+=o[h].n;ok+=o[h].ok;x+=o[h].x||0;}}
  return n?Math.round(mnPct(ok,n,x)):null;
}
const mnWeight=v=>v===0?4.5:v;
const mnFirst=sel=>mnWeight(sel.l)<mnWeight(sel.r)?'l':'r';
const mnOther=h=>h==='l'?'r':'l';
const mnName=h=>h==='l'?'gauche':'droite';
function mnProgInit(){
  const two=mn.sel.l!==-1&&mn.sel.r!==-1;
  if(!two||mn.walk||mn.mode==='ensemble'){mn.pg=null;return;}
  const f=mnFirst(mn.sel);
  mn.pg={ph:mn.mode==='ancre'?'X':'A',first:f,since:0,ev:0,run:0,act:[f],swapped:false,cStart:0,bStart:0,orig:{l:mn.sel.l,r:mn.sel.r},stopAt:null,anchor:f};
}
function mnEval(k){
  const pg=mn.pg;
  while(pg.ev<=k-2){
    const j=pg.ev++;
    if(j<pg.since)continue;
    const good=pg.act.every(h=>{const p=mnBarPct(j,h);return p!=null&&p>=mnOkT();});
    pg.run=good?pg.run+1:0;
  }
}
/* plan de la mesure k : coups de chaque main, mesure muette, message */
function mnProg(k){
  const pg=mn.pg,sel=mn.sel;
  if(!pg)return {l:sel.l,r:sel.r};
  if(pg.ph==='X'){
    const blk=Math.floor(k/8),A=blk%2?mnOther(pg.anchor):pg.anchor,F=mnOther(A);
    const v=[1,2,3,4][Math.floor(k/2)%4];
    const plan={[A]:sel[pg.anchor],[F]:v};
    if(k%8===0)plan.msg=(k?'On inverse : ':'')+'la '+mnName(A)+' garde le temps';
    else if(k%2===0)plan.msg=mnName(F)[0].toUpperCase()+mnName(F).slice(1)+' : '+v+(v>1?' coups':' coup');
    return plan;
  }
  mnEval(k);
  let msg='';
  if(k===0)msg=mnName(pg.first)[0].toUpperCase()+mnName(pg.first).slice(1)+' seule';
  if(pg.ph==='A'&&pg.run>=MN_NEED){
    pg.ph='B';pg.since=k;pg.ev=k;pg.run=0;pg.bStart=k;pg.act=['l','r'];
    msg='La '+mnName(mnOther(pg.first))+' entre !';
  }else if(pg.ph==='B'&&pg.run>=MN_NEED){
    pg.ph='C';pg.since=k;pg.ev=k;pg.run=0;pg.cStart=k;
    msg='Sans clic : garde le tempo';
    pg.stopAt=k+2;
  }else if(pg.ph==='C'&&k>=pg.cStart+2){
    if(!pg.swapped){
      pg.swapped=true;mn.sel={l:sel.r,r:sel.l};
      pg.first=mnFirst(mn.sel);pg.ph='A';pg.since=k;pg.ev=k;pg.run=0;pg.act=[pg.first];
      msg='On inverse : '+mnName(pg.first)+' seule';
    }else{pg.ph='L';pg.since=k;msg='Tu es libre !';}
  }
  const s=mn.sel;
  const plan=pg.ph==='A'?{[pg.first]:s[pg.first],[mnOther(pg.first)]:-1}:{l:s.l,r:s.r};
  if(pg.ph==='C')plan.mute=true;
  if(msg)plan.msg=msg;
  return plan;
}
function mnProgResult(){
  const pg=mn.pg,r={},x={prog:true,reached:false,ph:pg?pg.ph:''};
  if(!pg)return {r,x};
  if(pg.ph==='C'||pg.ph==='L'){
    x.reached=true;
    ['l','r'].forEach(h=>{const p=mnRangePct(h,pg.cStart-2,pg.cStart-1);if(p!=null)r[h]=p;});
    x.free={};['l','r'].forEach(h=>{const p=mnRangePct(h,pg.cStart,pg.cStart+1);if(p!=null)x.free[h]=p;});
  }else{
    const end=mn.bar-1,a=Math.max(pg.since,end-3);
    pg.act.forEach(h=>{const p=mnRangePct(h,a,end);if(p!=null)r[h]=p;});
    x.waiting=pg.ph==='A'?mnOther(pg.first):'';
  }
  return {r,x};
}
/* Jamais d'échec : si deux mesures de suite sont trop faibles, le tempo baisse de 5 et on repart. */
const MN_WEAK=70;
function mnAdaptEval(k){
  while(mn.ae<=k-2){
    const j=mn.ae++;
    const o=mn.bs[j];
    if(!o||(o.l.n+o.r.n)===0)continue;
    const act=['l','r'].filter(h=>o[h].n>0);
    const pcs=act.map(h=>mnPct(o[h].ok,o[h].n,o[h].x));
    const weak=pcs.some(x=>x<mnWeakT()),good=pcs.every(x=>x>=mnOkT());
    mn.weak=weak?mn.weak+1:0;
    if(mn.goal&&mn.goal.consec){
      if(j>=mn.gStart){mn.gr=good?mn.gr+1:0;if(mn.gr>=mn.goal.consec)mn.glast=j;}
    }
    if(pcLesOn()&&j>=mn.gStart){if(weak)mn.hl++;const fb=pcFbFor(o,act,good,weak);fb.h=PC_HEARTS-Math.min(PC_HEARTS,mn.hl);mn.q.push({t:mn.nextT,fb});}
  }
}
function mnSlow(k){
  /* dans une leçon du parcours, les 3 cœurs remplacent « 2 mesures faibles de suite » */
  const les=pcLesOn();
  if(les?mn.hl<PC_HEARTS:mn.weak<2)return false;
  mn.weak=0;mn.hl=0;
  if(les)mn.q.push({t:mn.nextT,hearts:PC_HEARTS});
  if(state.bpm<=40){mn.q.push({t:mn.nextT,say:'Prends ton temps, on reste à 40'});return false;}
  const nb=Math.max(40,state.bpm-(state.bpm>=120?10:5));
  setBpm(nb);
  mn.q.push({t:mn.nextT,say:'On ralentit à '+nb+' BPM : prends ton temps'});
  mn.gr=0;mn.gStart=k+1;
  if(mn.pg&&mn.pg.ph!=='X'){mn.pg.since=k;mn.pg.ev=k;mn.pg.run=0;}
  return true;
}
/* Ce que fait chaque main maintenant, et le compte dit à voix haute, affiché. */
const MN_SYL=(n,b)=>n===1?[String(b)]:n===2?[String(b),'et']:n===3?[String(b),'et','a']:n===4?[String(b),'é','et','a']:[String(b)].concat(Array.from({length:n-1},(_,i)=>String(i+2)));
function mnSolf(v){const o=MN_OPTS.find(x=>x.v===v);return o?(state.solf==='kodaly'?o.kod:o.tak):'';}
function mnDo(){
  const plan=mn.on&&mn.shown?mn.shown:mn.sel;
  ['l','r'].forEach(h=>{
    const v=plan[h],el=$(h==='l'?'#mnDoL':'#mnDoR');
    const nm=h==='l'?'Gauche':'Droite';
    if(v===-1)el.innerHTML='<b>'+nm+'</b><span>au repos</span>';
    else if(v===0)el.innerHTML='<b>'+nm+'</b><span>1, 2, 3, 4 coups</span>';
    else el.innerHTML='<b>'+nm+' : '+v+(v>1?' coups':' coup')+'</b><span>'+mnSolf(v).replace(/-/g,'‑')+'</span>';
  });
}
function mnBeatShow(b,k,n){
  const syl=MN_SYL(n,b+1);
  $('#mnBeat').innerHTML=syl.map((x,i)=>'<span class="'+(i===0?'b ':'')+(i===k?'on':'')+'">'+x+'</span>').join('');
}
function mnGoalShow(g){
  if(g&&pcLesOn()){
    let f=0;
    if(g.phases)f=(Math.min(g.at,g.phases.length)+(g.need?g.run/g.need:0))/g.phases.length;
    else if(g.need)f=g.run/g.need;
    pcLesProg(f);
  }
  const el=$('#mnGoal');
  if(!g){el.innerHTML='';return;}
  let h='';
  if(g.phases){
    h=g.phases.map((p,i)=>'<span class="ph'+(i<g.at?' ok':i===g.at?' on':'')+'">'+p+'</span>').join('');
  }
  if(g.need){
    h+='<span class="dots" aria-label="'+g.run+' mesures réussies sur '+g.need+'">'+Array.from({length:g.need},(_,i)=>'<i class="'+(i<g.run?'on':'')+'"></i>').join('')+'</span>';
  }
  if(g.txt)h+='<span>'+g.txt+'</span>';
  el.innerHTML=h;
}
/* état de l'objectif au moment de la mesure k (calculé quand on la programme) */
function mnGoalAt(){
  const pg=mn.pg;
  if(pg&&pg.ph!=='X'){
    const f=mnName(pg.first),o=mnName(mnOther(pg.first));
    const phases=[f[0].toUpperCase()+f.slice(1)+' seule','+ '+o,'Sans clic'];
    const at={A:0,B:1,C:2,L:3}[pg.ph];
    return {phases,at,need:pg.ph==='A'||pg.ph==='B'?MN_NEED:0,run:Math.min(MN_NEED,pg.run)};
  }
  if(mn.goal&&mn.goal.place)return {txt:'Test du jour · '+state.bpm+' BPM · le tempo monte à chaque mesure'};
  if(mn.goal&&mn.goal.consec)return {need:mn.goal.consec,run:Math.min(mn.goal.consec,mn.gr),txt:'mesures justes de suite'};
  return null;
}
function mnTick(){
  if(!ctx)return;
  let beat=60/state.bpm;
  while(mn.nextT<ctx.currentTime+0.12){
    beat=60/state.bpm;
    const raw=mn.beat,b=((raw%4)+4)%4;
    if(raw<0){
      if(mn.sound!=='rien'){
        clickSound(mn.nextT,b===0);
        const p0=mn.plan||{l:mn.sel.l,r:mn.sel.r};
        [['l',mn.vox.l],['r',mn.vox.r]].forEach(([h,id])=>{mnBeat(p0[h],b).forEach(f=>voice(id,mn.nextT+f*beat,0.7));});
      }
      mn.q.push({t:mn.nextT,count:b+1});
    }
    else{
      if(b===0&&mn.goal&&mn.goal.place&&!mn.goalEnd){plTick();beat=60/state.bpm;}
      else if(b===0&&mn.goal&&!mn.goalEnd){
        const pg=mn.pg;
        mnAdaptEval(mn.bar);
        if(mn.goal.consec&&mn.gr>=mn.goal.consec)mn.goalEnd=mn.nextT;
        else if(pg&&pg.stopAt!=null&&mn.bar>=pg.stopAt)mn.goalEnd=mn.nextT;
        else if(mn.goal.bars&&mn.bar>=mn.goal.bars)mn.goalEnd=mn.nextT;
        else mnSlow(mn.bar);
      }
      if(b===0&&!mn.goal){mnAdaptEval(mn.bar);mnSlow(mn.bar);}
      /* Sans objectif imposé, la séance s'arrête toute seule : on ne reste pas des minutes à jouer. */
      if(b===0&&!mn.goal&&!mn.goalEnd){
        const pg=mn.pg,lim=mn.ssLim&&ssCur()==='mains'?mn.ssLim:mn.walk?32:mn.mode==='ancre'?16:mn.mode==='ensemble'?8:0;
        if((lim&&mn.bar>=lim)||(pg&&pg.stopAt!=null&&mn.bar>=pg.stopAt))mn.goalEnd=mn.nextT;
      }
      if(mn.goalEnd){mn.nextT+=beat;mn.beat++;continue;}
      if(b===0){
        mn.barT[mn.bar]=mn.nextT;
        if(mn.walk){
          const i=Math.floor(mn.bar/2)%16;
          mn.q.push({t:mn.nextT,duo:i,l:1+(i>>2),r:1+(i&3)});
          mn.plan={l:1+(i>>2),r:1+(i&3)};
        }else{
          const pl=mnProg(mn.bar);
          mn.plan={l:pl.l,r:pl.r};mn.mute=!!pl.mute;
          mn.q.push({t:mn.nextT,plan:{l:pl.l,r:pl.r},msg:pl.msg||'',mute:mn.mute,goal:mnGoalAt()});
        }
        mn.bar++;
      }
      if(mn.sound!=='rien'&&!mn.mute&&state.click)clickSound(mn.nextT,b===0);
      [['l',mn.vox.l],['r',mn.vox.r]].forEach(([h,id])=>{
        const fs=mnBeat(mn.plan[h],b);
        fs.forEach((f,k)=>{
          const t=mn.nextT+f*beat;
          if(mn.sound==='tout'&&!mn.mute)voice(id,t,0.85);
          mn.q.push({t,h,b,k});
          mn.exp[h].push({t:t-0,b,k,iv:mnIv(mn.plan[h],beat,fs.length),done:false,bar:mn.bar-1});
        });
      });
      mn.q.push({t:mn.nextT,beat:b});
    }
    mn.nextT+=beat;mn.beat++;
  }
}
function mnFrame(){
  const now=vnow();
  mn.q.sort((a,b)=>a.t-b.t);
  while(mn.q.length&&mn.q[0].t<=now){
    const e=mn.q.shift();
    if(e.count!=null){$('#mnCount').textContent=mn.sound==='rien'?(e.count===4?'4 · à toi !':String(e.count)):(e.count===4?'4 · à toi !':'Écoute · '+e.count);}
    else if(e.say){$('#mnCount').textContent=e.say;mn.msgUntil=e.t+60/state.bpm*3.5;}
    else if(e.fb){pcFbShow(e.fb);pcHearts(e.fb.h);}
    else if(e.hearts!=null){pcHearts(e.hearts);pcFbShow({k:'slow',t:'On ralentit un peu',s:'Tes cœurs reviennent. Prends ton temps.'});}
    else if(e.plan){
      const cur=mn.shown||mn.sel,ch=cur.l!==e.plan.l||cur.r!==e.plan.r;
      mn.shown=e.plan;if(ch){mnRow('l');mnRow('r');mnDo();}
      mnGoalShow(e.goal);
      if(e.msg){$('#mnCount').textContent=e.msg;mn.msgUntil=e.t+60/state.bpm*3.5;}
      if(e.msg)mnRender();
    }
    else if(e.duo!=null){mn.sel={l:e.l,r:e.r};mnRender();$('#mnMsg').textContent='Duo '+(e.duo+1)+' sur 16 : gauche '+e.l+' contre droite '+e.r+'.';}
    else if(e.beat!=null){mn.cur=e.beat;mnMark(e.beat);if(!(mn.msgUntil>e.t))$('#mnCount').textContent='';}
    else{
      const d=mnDot(e.h,e.b,e.k);if(d){d.classList.add('on');setTimeout(()=>d.classList.remove('on'),130);}
      const pl=mn.shown||mn.plan||mn.sel,nl=mnArr(pl.l)[e.b],nr=mnArr(pl.r)[e.b];
      const lead=nr>=nl?'r':'l';
      if(e.h===lead)mnBeatShow(e.b,e.k,Math.max(nl,nr));
    }
  }
  mnMisses(ctx.currentTime-latency());
  mnLanes();
  if(mn.goalEnd&&ctx.currentTime-latency()>mn.goalEnd+0.15){mnGoalDone();return;}
  mn.raf=requestAnimationFrame(mnFrame);
}
function mnPlay(){
  sheetClose();
  stop();stopSong();stopLive();
  if(!ensureAudio()){setWork('Le son n\'est pas disponible sur cet appareil.');return;}
  mn.ae=0;mn.weak=0;mn.hl=0;mn.gr=0;mn.gStart=0;mn.glast=-1;pcHearts(PC_HEARTS);
  mnColors();mnProgInit();mn.bs={};mn.barT=[];mn.shown=null;mn.mute=false;mn.msgUntil=0;
  mn.plan=mn.pg?mnProg(0):mnPlanAt(0);if(mn.pg){mn.pg.ev=0;mn.pg.run=0;}
  mn.goalEnd=0;
  mn.on=true;mn.bar=0;mn.beat=-4;mn.q.length=0;mn.cur=-1;mn.exp={l:[],r:[]};mn.st=mnNewStats();
  mn.nextT=ctx.currentTime+0.1;mn.startT=mn.nextT+4*60/state.bpm;
  $('#mnStatL').textContent='';$('#mnStatR').textContent='';
  mn.timer=setInterval(mnTick,25);mnTick();
  mn.raf=requestAnimationFrame(mnFrame);
  keepAwake(true);updateControls();
  document.body.classList.add('mn-live');window.scrollTo(0,0);
  setTimeout(()=>{if(mn.on&&ctx&&ctx.state!=='running')setWork('Pas de son ? Vérifie le volume et l\'interrupteur silencieux du téléphone.');},500);
}
function mnGoalDone(){
  const g=mn.goal,st=mn.st;mn.goal=null;mn.goalEnd=0;
  let r={},x=null;
  if(mn.pg){const o=mnProgResult();r=o.r;x=o.x;}
  else if(g&&g.consec&&mn.glast>=0){['l','r'].forEach(h=>{const p=mnRangePct(h,mn.glast-g.consec+1,mn.glast);if(p!=null)r[h]=p;});}
  else ['l','r'].forEach(h=>{if(st[h].n)r[h]=Math.round(mnPct(st[h].ok,st[h].n,st[h].extra));});
  mn.pcEnd=!!(g&&g.cb);
  mnStop(true);
  if(g&&g.cb)g.cb(r,x);
  else if(!g){
    const t=['l','r'].filter(h=>r[h]!=null).map(h=>mnName(h)[0].toUpperCase()+mnName(h).slice(1)+' '+r[h]+' %').join(' · ');
    $('#mnMsg').textContent='Séance terminée'+(t?' : '+t:'')+'. Rejoue quand tu veux, ça repart tout de suite.';
  }
}
function mnStop(fromGoal){
  if(!mn.on)return;
  pzClear();
  const inPc=mn.pcEnd||!!(mn.goal&&mn.goal.cb);mn.pcEnd=false;
  const rec=mn.place?null:prMains();
  if(!fromGoal&&mn.goal){const g=mn.goal;mn.goal=null;mn.goalEnd=0;if(g.abort)g.abort();}
  mn.on=false;mn.ssLim=0;clearInterval(mn.timer);cancelAnimationFrame(mn.raf);mn.q.length=0;
  document.body.classList.remove('mn-live');
  $('#mnBeat').textContent='';mnGoalShow(null);
  if(mn.pg&&mn.pg.swapped)mn.sel=mn.pg.orig;
  mn.pg=null;mn.shown=null;mn.mute=false;mnRender();
  document.querySelectorAll('#p-mains .mn-dot').forEach(d=>d.classList.remove('on','ok','miss'));
  $('#mnCount').textContent='';
  mnMark(-1);mnLanes();
  if(mn.st&&(mn.st.l.n||mn.st.r.n)){
    const p=h=>mn.st[h].n?Math.round(mnPct(mn.st[h].ok,mn.st[h].n,mn.st[h].extra)):0;
    const pl=p('l'),pr=p('r');
    $('#mnMsg').textContent='Bilan : gauche '+pl+' %, droite '+pr+' %. '+(Math.abs(pl-pr)>=15?'La main '+(pl<pr?'gauche':'droite')+' a besoin de plus de travail : ralentis un peu.':pl>=85&&pr>=85?'Les deux mains tiennent : monte le tempo de 5.':'Continue à ce tempo.');
  }else mnRender();
  if(rec){if(inPc)prToast(rec.up);else mnResShow(rec);}
  if(!inPc&&rec&&mn.st&&(mn.st.l.n+mn.st.r.n)>0){
    let bad5=false;
    if(mn.pgJ5&&ssCur()==='mains'){const q=h=>mn.st[h].n?mnPct(mn.st[h].ok,mn.st[h].n,mn.st[h].extra):0;j5After(Math.round((q('l')+q('r'))/2),false);bad5=j5Bad((ss.res||[])[ss.i]);}
    ssDone('mains',bad5);}
  mn.pgJ5=false;
  keepAwake(false);updateControls();
}
/* Cercle euclidien : k coups répartis sur 8, 12 ou 16 cases, pour chaque main ; la vue passe sur le Cercle */
function mnEuRender(){
  const e={l:mnEu(mn.sel.l),r:mnEu(mn.sel.r)},n=(e.l||e.r||[0,0])[1];
  $('#mnEuN').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.n===n)));
  $('#mnEu').querySelectorAll('.mn-eu-h').forEach(x=>{const v=e[x.dataset.h];x.hidden=!n;x.querySelector('.t').textContent=v?v[0]+' sur '+v[1]:'repos';});
}
$('#mnEuN').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||mn.on)return;const n=+b.dataset.n;
  mn.walk=false;$('#mnWalk').checked=false;
  if(!n){if(mn.euPrev)mn.sel={...mn.euPrev};else mn.sel={l:2,r:1};}
  else{const old={l:mnEu(mn.sel.l),r:mnEu(mn.sel.r)};if(!old.l&&!old.r)mn.euPrev={...mn.sel};
    const k=(h,d)=>{const o=old[h];return Math.max(1,Math.min(n,o?Math.round(o[0]*n/o[1]):d));};
    mn.sel={l:'e'+k('l',Math.round(n*3/8))+'/'+n,r:'e'+k('r',n/2)+'/'+n};mn.view='orbites';}
  mnSave();mnRender();});
$('#mnEu').querySelectorAll('.mn-eu-h [data-d]').forEach(b=>b.addEventListener('click',()=>{if(mn.on)return;const h=b.closest('.mn-eu-h').dataset.h,e=mnEu(mn.sel[h]);if(!e)return;
  mn.sel[h]='e'+Math.max(1,Math.min(e[1],e[0]+ +b.dataset.d))+'/'+e[1];mnSave();mnRender();}));
$('#mnView').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;mn.view=b.dataset.v;mnSave();mnRender();});
$('#mnHow').addEventListener('click',()=>{
  sheetOpen('<div class="pr-sec"><h3>Comment jouer à Mains</h3><ol class="gm-steps">'+
    '<li>Choisis combien de coups chaque main fait par temps : un chiffre pour la gauche, un pour la droite.</li>'+
    '<li>Appuie sur Jouer : une mesure de décompte, puis tape à gauche et à droite au bon moment. Au clavier : F pour la gauche, J pour la droite.</li>'+
    '<li>Orbites : le point blanc fait le tour du cercle en une mesure ; frappe quand il passe sur une lune. L\'extérieur est la main gauche, l\'intérieur la droite.</li>'+
    '<li>Chaque main est notée à part. Si ça coince, le tempo ralentit tout seul : pas d\'échec, tu reprends plus lentement.</li>'+
    '<li>À la fin, le bilan donne tes étoiles et dit si tu es en avance, en retard ou irrégulier, main par main.</li></ol></div>'+
    '<div class="row pr-btns"><button type="button" class="btn" id="mnHowOk">Compris</button></div>');
  $('#mnHowOk').addEventListener('click',sheetClose);
});
$('#mnWay').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;mn.mode=b.dataset.v;if(mn.mode!=='ensemble'){mn.walk=false;$('#mnWalk').checked=false;}mnSave();mnRender();if(mn.on){mnStop();mnPlay();}});
/* un son par main : liste des fûts, puis des bruits doux */
['l','r'].forEach(h=>{
  const sel=$(h==='l'?'#mnVoxL':'#mnVoxR');
  const opt=(v,t)=>'<option value="'+v+'">'+t+'</option>';
  sel.innerHTML='<optgroup label="Batterie">'+DRUMS.map(d=>opt(d.id,d.name)).join('')+'</optgroup><optgroup label="Bruits doux">'+Object.entries(SOFT).map(([v,t])=>opt(v,t)).join('')+'</optgroup>';
  sel.value=mn.vox[h];
  sel.addEventListener('change',()=>{
    if(!mnVoxOk(sel.value))return;
    mn.vox[h]=sel.value;mnSave();
    if(ensureAudio())voice(mn.vox[h],ctx.currentTime+0.02,0.85);
  });
});
$('#mnModel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;mn.sound=b.dataset.v;mnSave();mnRender();});
$('#mnWalk').addEventListener('change',e=>{
  mn.walk=e.target.checked;
  if(mn.walk&&mn.mode!=='ensemble'){mn.mode='ensemble';mnSave();mnRender();}
  if(!mn.walk)$('#mnMsg').textContent=mnText();
  else if(!mn.on)$('#mnMsg').textContent='Appuie sur Jouer : on part de 1 contre 1.';
});
function mnMidi(e){
  const [st,note,vel]=e.data;
  if((st&0xf0)!==0x90||!vel)return;
  const id=GM_DRUM[note];if(!id)return;
  ensureAudio();
  let t=ctx.currentTime;
  try{const o=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();if(o&&o.performanceTime)t=o.contextTime+(e.timeStamp-o.performanceTime)/1000;else t=ctx.currentTime-(performance.now()-e.timeStamp)/1000;}catch(err){}
  const h=id==='tchak'?'r':'l';
  mnHit(h);
  mnJudge(mn.place?'r':h,t-midiLatency());
}
$('#mnMidi').addEventListener('click',()=>midiAll(t=>{$('#mnMsg').textContent=t+(gm.midi&&midiInputs().length?' Caisse claire = droite, autres pads = gauche.':'');}));
mnLoad();mnBuildCols();mnRender();
requestAnimationFrame(()=>mnLanes());


/* ---------- Indépendance : une boucle de pads par pouce ---------- */
var IND_KEY='poumtchak.indep';
var ind={a:{g:['tchak','tim','doum'],d:['poum','tss','toum','psch']},cur:'g',on:false,model:false,exp:[],t0:0,timer:0,raf:0,st:null,beat:-1};
const IND_MAX=8;
(function(){
  try{
    const o=JSON.parse(localStorage.getItem(IND_KEY)||'null');
    if(o&&o.a){
      const okL=l=>Array.isArray(l)&&l.length<=IND_MAX&&l.every(x=>IDS.includes(x))&&new Set(l).size===l.length;
      if(okL(o.a.g)&&okL(o.a.d))ind.a={g:o.a.g.slice(),d:o.a.d.slice()};
    }
    ind.model=!!(o&&o.model);
  }catch(e){}
})();
function indSave(){try{localStorage.setItem(IND_KEY,JSON.stringify({a:ind.a,model:ind.model}));}catch(e){}}
const IND_N={g:'Pouce gauche',d:'Pouce droit'};
/* 'g', 'd', 'gd' (un pad des deux boucles) ou '' */
function indOwner(id){return (ind.a.g.includes(id)?'g':'')+(ind.a.d.includes(id)?'d':'');}
/* boucles jouables : au moins un pad de chaque côté (sinon les pads par défaut, pour le casque) */
function indLoops(){return ind.a.g.length&&ind.a.d.length?ind.a:{g:['tchak','tim','doum'],d:['poum','tss','toum','psch']};}
/* touche un pad (palette ou bandeau) hors jeu : il entre dans la boucle du pouce choisi, ou en sort s'il y est déjà ;
   un même pad peut être dans les deux boucles */
function indPick(id){
  const t=ind.cur,L=ind.a[t];
  let txt;
  if(L.includes(id)){L.splice(L.indexOf(id),1);txt=DRUMS.find(x=>x.id===id).name+' enlevé du '+IND_N[t].toLowerCase()+'.';}
  else{
    if(L.length>=IND_MAX){$('#inMsg').textContent=IND_MAX+' pads au plus par pouce.';return;}
    L.push(id);txt=DRUMS.find(x=>x.id===id).name+' ajouté au '+IND_N[t].toLowerCase()+'.';
  }
  $('#inMsg').textContent=txt;indSave();indRender();
}
function indRender(){
  const rows=$('#inRows');if(!rows)return;
  rows.innerHTML='';
  ['g','d'].forEach(t=>{
    const r=el('div','in-row');r.dataset.th=t;
    if(ind.cur===t)r.classList.add('sel');
    const hd=el('button','in-hd');hd.type='button';hd.dataset.sel=t;
    hd.setAttribute('aria-pressed',ind.cur===t?'true':'false');
    const n=ind.a[t].length;
    hd.innerHTML='<span class="mn-hand mn-'+(t==='g'?'l':'r')+'" aria-hidden="true">'+(t==='g'?'G':'D')+'</span><span>'+IND_N[t]+'</span><span class="in-n">'+(ind.cur===t?'✎ ':'')+n+' pad'+(n>1?'s':'')+'</span>';
    hd.setAttribute('aria-label',IND_N[t]+', '+n+' pads. '+(ind.cur===t?'Choisi : les pads touchés vont ici.':'Touche pour choisir ce pouce.'));
    r.appendChild(hd);
    const sl=el('div','in-slots');
    if(!n){const e=el('p','in-empty');e.textContent=ind.cur===t?'Touche les pads ci-dessous, dans l\'ordre où tu veux les jouer.':'Aucun pad : touche ce pouce, puis des pads.';sl.appendChild(e);}
    ind.a[t].forEach((id,i)=>{
      const d=DRUMS.find(x=>x.id===id);
      const b=el('button','in-slot');b.type='button';b.dataset.th=t;b.dataset.i=i;b.dataset.id=id;
      b.style.setProperty('--c','var(--c-'+id+')');
      b.innerHTML='<span>'+(i+1)+'. '+d.short+'</span><i aria-hidden="true">×</i>';
      b.setAttribute('aria-label',IND_N[t]+', pad '+(i+1)+' : '+d.name+'. Touche pour l\'enlever.');
      sl.appendChild(b);
    });
    r.appendChild(sl);rows.appendChild(r);
  });
  const pal=$('#inPal');pal.innerHTML='';
  DRUMS.forEach(d=>{
    const b=el('button','in-pad');b.type='button';b.dataset.id=d.id;
    b.style.setProperty('--c','var(--c-'+d.id+')');
    const by=indOwner(d.id);if(by)b.dataset.by=by;
    b.setAttribute('aria-pressed',by.includes(ind.cur)?'true':'false');
    b.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-'+d.id+'"/></svg><span>'+d.short+'</span>';
    pal.appendChild(b);
  });
  Object.keys(icEls).forEach(id=>{const o=indOwner(id);if(o)icEls[id].dataset.th=o;else delete icEls[id].dataset.th;});
  $('#inHint').textContent='Pads du '+IND_N[ind.cur].toLowerCase()+' : touche un pad pour l\'ajouter, touche-le encore (ou touche sa place) pour l\'enlever. Touche l\'autre pouce pour le régler.';
  $('#inBpm').textContent=state.bpm;$('#inModel').checked=ind.model;
}
$('#inRows').addEventListener('click',e=>{
  if(ind.on)return;
  const hd=e.target.closest('[data-sel]'),sl=e.target.closest('.in-slot'),row=e.target.closest('.in-row');
  if(sl){const t=sl.dataset.th,L=ind.a[t],id=L[+sl.dataset.i];L.splice(+sl.dataset.i,1);ind.cur=t;
    $('#inMsg').textContent=DRUMS.find(x=>x.id===id).name+' enlevé du '+IND_N[t].toLowerCase()+'.';indSave();indRender();return;}
  const t=hd?hd.dataset.sel:row?row.dataset.th:null;
  if(t&&t!==ind.cur){ind.cur=t;$('#inMsg').textContent='';indRender();}
});
$('#inPal').addEventListener('pointerdown',e=>{
  const b=e.target.closest('.in-pad');if(!b||!ind.on)return;
  e.preventDefault();hit(b.dataset.id);indTap(b.dataset.id);b.classList.add('on');setTimeout(()=>b.classList.remove('on'),110);
});
$('#inPal').addEventListener('click',e=>{
  const b=e.target.closest('.in-pad');if(!b||ind.on)return;
  hit(b.dataset.id);indPick(b.dataset.id);
});
$('#inDown').addEventListener('click',()=>{setBpm(state.bpm-5);indRender();});
$('#inUp').addEventListener('click',()=>{setBpm(state.bpm+5);indRender();});
$('#inModel').addEventListener('change',e=>{ind.model=e.target.checked;indSave();});
$('#inPlay').addEventListener('click',()=>{if(ind.on)indStop(true);else indPlay();});
function indPlay(){
  const vide=['g','d'].find(t=>!ind.a[t].length);
  if(vide){$('#inMsg').textContent='Le '+IND_N[vide].toLowerCase()+' n\'a aucun pad : touche-le, puis choisis au moins un pad.';return;}
  if(!ensureAudio())return;
  ind.on=true;ind.exp=[];ind.beat=-1;ind.st={g:{n:0,ok:0,extra:0},d:{n:0,ok:0,extra:0}};
  const p=60/state.bpm;ind.t0=ctx.currentTime+0.25;ind.next=0;
  $('#inPlay').textContent='■ Arrêter';$('#inMsg').textContent='';
  document.body.classList.add('in-live');
  indRender();indPump();ind.timer=setInterval(indPump,50);
  ind.raf=requestAnimationFrame(indFrame);
  window.__ind={on:()=>ind.on,expIn:id=>{if(!ind.on||!ctx)return null;const now=ctx.currentTime-latency();const e=ind.exp.find(x=>x.id===id&&!x.done&&x.t>now+0.01);return e?e.t-now:null;},stats:()=>JSON.parse(JSON.stringify(ind.st))};
}
/* programme les 4 temps de décompte puis les notes, une seconde d'avance */
function indPump(){
  if(!ind.on||!ctx)return;
  const p=60/state.bpm;
  while(ind.t0+ind.next*p<ctx.currentTime+1.0){
    const k=ind.next,t=ind.t0+k*p;
    if(k<4)clickSound(t,k===0);
    else{
      clickSound(t,false);
      const j=k-4;
      ['g','d'].forEach(th=>{
        const L=ind.a[th],id=L[j%L.length];
        ind.exp.push({t,id,th,i:j%L.length,j,done:false});
        if(ind.model&&ctx)voice(id,t,0.7);
      });
    }
    ind.next++;
  }
}
function indTap(id){
  if(!ind.on||!ctx)return;
  const at=ctx.currentTime-latency(),by=indOwner(id);
  if(!by)return;
  let best=null,bd=1e9;
  ind.exp.forEach(e=>{if(e.done||e.id!==id)return;const d=at-e.t;if(Math.abs(d)<Math.abs(bd)){bd=d;best=e;}});
  if(!best||Math.abs(bd)>Math.min(0.11,60/state.bpm*0.45)){if(at>ind.t0+4*60/state.bpm-0.15){const t=by[0];ind.st[t].extra++;indSay(t,'En trop');}return;}
  const th=best.th;
  best.done=true;best.hit=true;best.ok=Math.abs(bd)<=0.085;
  ind.st[th].n++;if(best.ok)ind.st[th].ok++;
  /* même pad au même temps dans les deux boucles : un coup suffit pour les deux pouces */
  ind.exp.forEach(e=>{if(e!==best&&!e.done&&e.id===id&&Math.abs(e.t-best.t)<0.004){e.done=true;e.hit=true;e.ok=best.ok;ind.st[e.th].n++;if(e.ok)ind.st[e.th].ok++;}});
  indSay(th,Math.abs(bd)<=0.04?'Parfait':best.ok?'Bien':bd<0?'Tôt':'Tard');
  const s=document.querySelector('.in-slot[data-th="'+th+'"][data-i="'+best.i+'"]');
  if(s){s.classList.add('ok');setTimeout(()=>s.classList.remove('ok'),260);}
}
function indSay(th,txt){$('#inMsg').textContent=IND_N[th]+' : '+txt;}
function indFrame(){
  ind.raf=0;if(!ind.on||!ctx)return;
  const now=ctx.currentTime-latency(),p=60/state.bpm;
  /* notes ratées */
  ind.exp.forEach(e=>{if(!e.done&&now>e.t+0.12){e.done=true;ind.st[e.th].n++;}});
  ind.exp=ind.exp.filter(e=>e.t>now-1);
  const k=Math.floor((now-ind.t0)/p+0.5);
  if(k<4){const left=4-Math.max(0,k);$('#inCount').textContent=now<ind.t0-0.3?'':String(left);}
  else $('#inCount').textContent='';
  const j=k-4;
  document.querySelectorAll('.in-slot').forEach(s=>{
    const L=ind.a[s.dataset.th],i=+s.dataset.i;
    s.classList.toggle('cur',j>=0&&j%L.length===i);
    s.classList.toggle('nxt',j+1>=0&&(j+1)%L.length===i&&!(j>=0&&j%L.length===i));
  });
  ind.raf=requestAnimationFrame(indFrame);
}
function indStop(show){
  if(!ind.on)return;
  ind.on=false;clearInterval(ind.timer);cancelAnimationFrame(ind.raf);ind.raf=0;
  document.body.classList.remove('in-live');
  const f=th=>{const s=ind.st[th];return IND_N[th]+' : '+s.ok+' bien sur '+s.n+(s.extra?', '+s.extra+' en trop':'');};
  if(show)$('#inMsg').textContent=f('g')+'. '+f('d')+'.';
  $('#inPlay').textContent='▶ Jouer';$('#inCount').textContent='';
  document.querySelectorAll('.in-slot').forEach(s=>s.classList.remove('cur','nxt'));
}

/* ---------- Rubriques ---------- */
const TABS=TAB_NAMES;
var tabHist=false;
function showTab(name,focus){
  if(!TABS.includes(name))name='accueil';
  state.tab=name;document.body.dataset.tab=name;
  const main=TAB_MAIN.includes(name);
  if(main)tabFrom=name;
  document.querySelectorAll('.grp').forEach(g=>{if(g.dataset.t===(main?name:tabFrom))g.setAttribute('aria-current','page');else g.removeAttribute('aria-current');});
  $('#pgBack').hidden=main;$('#pgT').textContent=TAB_TITLE[name];
  gmHalt();
  if(name!=='pratique'&&kvOpen)closeKit(true); /* la batterie plein écran ne reste pas par-dessus une autre page */
  if(name!=='mains')mnStop();
  else requestAnimationFrame(()=>{mnCol=null;mnLanes();});
  try{if(name!=='mains'&&pc.bpmPrev!=null){const b=pc.bpmPrev;pc.bpmPrev=null;setBpm(b);}}catch(e){}
  if(name!=='indep'){if(ind&&ind.on)indStop();}else indRender();
  TABS.forEach(t=>{
    $('#p-'+t).hidden=t!==name;
  });
  if(name==='parcours')requestAnimationFrame(()=>pcScrollCur());
  if(ssReady)ssRender();
  /* Mesure, balancement, sons et modèles : les mêmes réglages en Rythme et en Pratique. */
  const slot=$('#slot-'+name);
  if(slot&&!slot.contains($('#rhythmCtl')))slot.appendChild($('#rhythmCtl'));
  if(focus)$('#pgT').focus({preventScroll:true});
  document.title=TAB_TITLE[name]+' · Poum Tchak : apprendre la batterie';
  /* un lien de partage (#g=…) attend d'être lu : on n'y touche pas */
  /* chaque page devient une étape de l'historique : le bouton « Précédent » du navigateur revient à la page d'avant
     (avant, l'adresse était remplacée et « Précédent » sortait de l'appli, sur une page blanche) */
  {const h=location.hash.slice(1);if(!h||TAB_NAMES.includes(h)){try{if(tabHist&&h&&h!==name)history.pushState(null,'','#'+name);else history.replaceState(null,'','#'+name);}catch(e){}}}
  /* chaque rubrique s'ouvre par son début, sans animation */
  window.scrollTo(0,0);
  if(name==='accueil')acRender();
  save();
}
$('.groups').addEventListener('click',e=>{const g=e.target.closest('.grp');if(!g||!g.dataset.t)return;fsClose(true);showTab(g.dataset.t);});
/* Retour depuis une leçon : on quitte l'étape et on revient au Parcours d'où elle est partie */
$('#pgBack').addEventListener('click',()=>{if(pc.active){pcQuit();showTab('parcours');return;}showTab(tabFrom);});

/* ---------- Commandes ---------- */
const meterSeg=$('#meterSeg');
Object.entries(METERS).forEach(([k,m])=>{
  const b=el('button',null,m.label);b.type='button';b.dataset.v=k;
  b.addEventListener('click',()=>setMeter(k));meterSeg.appendChild(b);
});
const patHost=$('#patterns');
PATTERNS.forEach(p=>{
  const b=el('button','chip',p.label);b.type='button';b.dataset.v=p.id;
  b.addEventListener('click',()=>applyPattern(p));patHost.appendChild(b);
});
$('#swingSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  state.swing=b.dataset.v==='1';state.pattern=null;updateControls();
});
function smsg(t,err){const e=$('#soundMsg');e.textContent=(err?'Erreur : ':'')+t;e.className='msg'+(err?' err':'');}
const SOUND_MSG={kit:'Sons de la batterie enregistrée.',rock:'Batterie rock enregistrée : rimshot et grosse caisse qui claque.',jazz:'Batterie jazz enregistrée : balais et ride.'};
function setSound(v,quiet){
  if(!SOUNDS[v])return;
  state.sound=v;updateControls();save();
  if(!SAMPLED[v]){if(!quiet)smsg(v==='synth'?'Sons de synthèse.':v==='electro'?'Boîte à rythmes électro (sons de synthèse).':'Sons '+SOUNDS[v]+' (gagnés avec tes récompenses).');return;}
  const ok_=SOUND_MSG[v];
  if(kitBufs){if(!quiet)smsg(ok_);return;}
  if(kitState==='fail'){state.sound='synth';updateControls();smsg('Les sons de batterie n\'ont pas pu être chargés, retour à la synthèse.',true);return;}
  smsg('Chargement des sons de batterie…');
  loadKit(ok=>{
    if(ok)smsg(ok_);
    else{state.sound='synth';updateControls();smsg('Les sons de batterie n\'ont pas pu être chargés, retour à la synthèse.',true);}
  });
}
/* Le son, toujours à portée dans le bandeau du haut. */
function sndClose(){$('#sndPop').hidden=true;$('#sndBtn').setAttribute('aria-expanded','false');}
$('#sndBtn').addEventListener('click',e=>{e.stopPropagation();const o=$('#sndPop').hidden;$('#sndPop').hidden=!o;$('#sndBtn').setAttribute('aria-expanded',String(o));});
$('#sndPop').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();setSound(b.dataset.v);sndClose();});
document.addEventListener('click',e=>{if(!$('#sndPop').hidden&&!e.target.closest('.ph-snd'))sndClose();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sndPop').hidden){sndClose();$('#sndBtn').focus();}});
$('#soundSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  setSound(b.dataset.v);
});
$('#brushSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  state.brush=+b.dataset.v;updateControls();
});
$('#solfSeg').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  state.solf=b.dataset.v;refreshText();updateControls();mnBuildCols();mnRender();
});
function setMeter(k){
  rhSnap();state.meter=k;if(k==='68')state.swing=false;
  oneBar(emptyGrid(M()));state.pattern=null;renderAll();
}
/* Rythme : le cercle euclidien. Pour chaque fût, k coups répartis le plus régulièrement possible sur les cases de la mesure,
   décalables d'une case ; un cercle par fût (le premier dehors), les coups reliés en polygone. « Mettre dans ma mesure »
   remplace la mesure en cours (annulable). */
const EU_IDS=['poum','tchak','tss','tim','doum','toum','psch','ding'];
let euCfg=null;
function euOpen(){
  const m=METERS[state.meter],g=state.bars[state.bar]||emptyGrid(m);
  /* les cases : les croches (8 en 4/4) ou les doubles croches (16) */
  const half=m.perBeat%2===0&&IDS.every(id=>(g[id]||[]).every((x,i)=>!x||i%2===0));
  euCfg={steps:m.steps,ns:m.perBeat%2===0?[m.steps/2,m.steps]:[m.steps],n:m.perBeat%2===0&&half?m.steps/2:m.steps,v:{}};
  const f=euCfg.steps/euCfg.n;
  EU_IDS.forEach(id=>{const row=(g[id]||[]).filter((x,i)=>i%f===0),k=row.filter(Boolean).length,first=row.findIndex(Boolean);euCfg.v[id]={k,rot:k?Math.max(0,first):0};});
  const row=id=>{const d=DRUMS.find(x=>x.id===id)||{name:id};return '<div class="eu-row" data-id="'+id+'"><span class="eu-dot" style="background:var(--c-'+id+')"></span><b>'+d.name+'</b><span class="eu-k"></span>'
    +'<span class="eu-st"><button type="button" class="ib" data-k="-1" aria-label="Un coup de moins, '+d.name+'">−</button><button type="button" class="ib" data-k="1" aria-label="Un coup de plus, '+d.name+'">+</button>'
    +'<button type="button" class="ib" data-r="-1" aria-label="Décaler vers la gauche, '+d.name+'">◀</button><button type="button" class="ib" data-r="1" aria-label="Décaler vers la droite, '+d.name+'">▶</button></span></div>';};
  sheetOpen('<h3>Cercle euclidien</h3><p class="pr-hint">Pour chaque fût, choisis combien de coups répartir sur les cases de la mesure. Exemple : 3 coups de grosse caisse sur 8 croches, c\'est le tresillo. ◀ ▶ décale le rythme d\'une case.</p>'
    +(euCfg.ns.length>1?'<div class="seg eu-n" id="euN" role="group" aria-label="Cases">'+euCfg.ns.map(n=>'<button type="button" data-n="'+n+'">'+n+' cases'+(n===euCfg.steps?' (doubles croches)':' (croches)')+'</button>').join('')+'</div>':'')
    +'<canvas class="eu-cv" id="euCv" aria-hidden="true"></canvas><div class="eu-rows">'+EU_IDS.map(row).join('')+'</div>'
    +'<div class="pr-btns"><button type="button" class="btn" id="euApply">Mettre dans ma mesure</button><button type="button" class="btn ghost" id="euClose">Fermer</button></div>');
  const b=$('#mnRes');
  b.querySelectorAll('.eu-row').forEach(r=>r.addEventListener('click',e=>{const x=e.target.closest('button');if(!x)return;const v=euCfg.v[r.dataset.id];
    if(x.dataset.k){v.k=Math.max(0,Math.min(euCfg.n,v.k+ +x.dataset.k));if(!v.k)v.rot=0;}if(x.dataset.r)v.rot=((v.rot+ +x.dataset.r)%euCfg.n+euCfg.n)%euCfg.n;euDraw();}));
  $('#euApply').addEventListener('click',()=>{rhSnap();const g2=emptyGrid(METERS[state.meter]);
    DRUMS.forEach(d=>{if(!EU_IDS.includes(d.id)&&state.bars[state.bar])g2[d.id]=state.bars[state.bar][d.id].slice();});
    EU_IDS.forEach(id=>{g2[id]=euRow(id);});
    state.bars[state.bar]=g2;state.pattern=null;sheetClose();renderAll();save();});
  $('#euClose').addEventListener('click',sheetClose);
  const nb=$('#euN');if(nb)nb.addEventListener('click',e=>{const x=e.target.closest('button');if(!x)return;const n=+x.dataset.n,o=euCfg.n;if(n===o)return;
    EU_IDS.forEach(id=>{const v=euCfg.v[id];v.k=Math.min(n,Math.round(v.k*n/o));v.rot=Math.round(v.rot*n/o)%n;});euCfg.n=n;euDraw();});
  euDraw();
}
function euRow(id){const v=euCfg.v[id],n=euCfg.n,f=euCfg.steps/n,e=euclid(v.k,n),out=new Array(euCfg.steps).fill(0);e.forEach((x,i)=>{if(x)out[((i+v.rot)%n)*f]=2;});return out;}
function euDraw(){
  const cv=$('#euCv');if(!cv)return;
  {const nb=$('#euN');if(nb)nb.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.n===euCfg.n)));}
  $('#mnRes').querySelectorAll('.eu-row').forEach(r=>{const v=euCfg.v[r.dataset.id];r.querySelector('.eu-k').textContent=v.k?v.k+' sur '+euCfg.n:'—';r.classList.toggle('off',!v.k);});
  const dpr=window.devicePixelRatio||1,w=cv.clientWidth||300,h=cv.clientHeight||300;
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  const st=getComputedStyle(document.documentElement),col=id=>st.getPropertyValue('--c-'+id).trim()||'#888';
  const on=EU_IDS.filter(id=>euCfg.v[id].k),n=euCfg.n,cx=w/2,cy=h/2,R=Math.min(w,h)*0.46,TAU=Math.PI*2;
  const rad=i=>on.length<2?R:R*(1-0.62*i/(on.length-1));
  const pt=(r,s)=>{const a=s/n*TAU-Math.PI/2;return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];};
  c.fillStyle='rgba(151,161,178,.7)';c.font='600 11px "IBM Plex Mono",monospace';c.textAlign='center';c.textBaseline='middle';
  const per=METERS[state.meter].perBeat*n/euCfg.steps;for(let s=0;s<n;s+=per){const [x,y]=pt(R+14,s);c.fillText(String(s/per+1),x,y);}
  on.forEach((id,i)=>{
    const r=rad(i),row=euRow(id),C=col(id),hits=[];
    c.strokeStyle='rgba(151,161,178,.25)';c.lineWidth=1;c.beginPath();c.arc(cx,cy,r,0,TAU);c.stroke();
    const f=euCfg.steps/n;for(let s=0;s<n;s++){const [x,y]=pt(r,s);if(row[s*f])hits.push([x,y]);else{c.beginPath();c.arc(x,y,3,0,TAU);c.fillStyle='rgba(151,161,178,.35)';c.fill();}}
    if(hits.length>1){c.beginPath();hits.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.globalAlpha=0.12;c.fillStyle=C;c.fill();c.globalAlpha=0.9;c.strokeStyle=C;c.lineWidth=2;c.stroke();c.globalAlpha=1;}
    hits.forEach(([x,y])=>{c.beginPath();c.arc(x,y,Math.max(5,R*0.045),0,TAU);c.fillStyle=C;c.fill();});
  });
  if(!on.length){c.fillStyle='rgba(151,161,178,.8)';c.font='600 14px system-ui,sans-serif';c.fillText('Ajoute des coups avec +',cx,cy);}
}
$('#rhEu').addEventListener('click',euOpen);
function applyPattern(p){
  rhSnap();
  state.meter=p.meter;state.swing=p.swing;
  if(p.specs){state.bars=patBars(p);state.bar=0;}else oneBar(mk(M(),p.spec));
  if(p.bpm)setBpm(p.bpm);
  state.pattern=p.id;renderAll();
}
function setBpm(v){
  state.bpm=Math.max(40,Math.min(220,Math.round(v)));
  if(!bpmAuto&&state.kvl.mode==='defi'&&kvOpen&&!state.playing)chal.start=state.bpm;
  const inp=$('#bpmIn');
  if(document.activeElement!==inp)inp.value=String(state.bpm);
  updateControls();
}
{
  const inp=$('#bpmIn');
  inp.addEventListener('change',()=>{const v=parseInt(inp.value,10);if(isFinite(v))setBpm(v);inp.value=String(state.bpm);});
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();inp.blur();}});
  inp.addEventListener('blur',()=>{inp.value=String(state.bpm);});
  inp.addEventListener('focus',()=>{try{inp.select();}catch(e){}});
}
/* Appui long sur − et + : le tempo défile, de plus en plus vite. */
function holdRepeat(btn,delta){
  let t1=0,t2=0,n=0;
  const once=()=>setBpm(state.bpm+delta*(n>10?5:1));
  const end=()=>{clearTimeout(t1);clearTimeout(t2);};
  btn.addEventListener('pointerdown',e=>{
    if(e.button>0)return;
    e.preventDefault();n=0;once();end();
    t1=setTimeout(function rep(){n++;once();t2=setTimeout(rep,n>10?70:120);},420);
  });
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>btn.addEventListener(ev,end));
  btn.addEventListener('click',e=>{if(e.detail===0)setBpm(state.bpm+delta);});
  btn.addEventListener('contextmenu',e=>e.preventDefault());
}
holdRepeat($('#bpmDown'),-1);holdRepeat($('#bpmUp'),1);
$('#clic').addEventListener('click',()=>{state.click=!state.click;updateControls();});
/* ---------- Progrès : chaque séance est gardée, les compétences se débloquent ----------
   Les compétences sont recalculées à partir de l'historique : rien à migrer si les règles changent. */
const PR_KEY='poumtchak.progres';
let pr={s:[],trad:{},place:[]};
try{const o=JSON.parse(localStorage.getItem(PR_KEY)||'null');if(o&&Array.isArray(o.s))pr={s:o.s.slice(-400),trad:o.trad&&typeof o.trad==='object'?o.trad:{},place:Array.isArray(o.place)?o.place.slice(-120):[]};}catch(e){}
function prSave(){try{localStorage.setItem(PR_KEY,JSON.stringify(pr));}catch(e){}}
const PR_LV=['À débloquer','Débutant','Intermédiaire','Avancé','Expert'];
const PR_SUB={1:['Noires','ta'],2:['Croches','ti-ti'],3:['Triolets','tri-o-let'],4:['Doubles croches','ti-ri-ti-ri']};
function prSkills(){
  const best={1:0,2:0,3:0,4:0},duos=new Set();let kit=0;
  pr.s.forEach(x=>{
    if(x.g==='mains'&&x.acc){
      ['l','r'].forEach(h=>{const v=x[h],a=x.acc[h];if(v>=1&&v<=4&&a!=null&&a>=85)best[v]=Math.max(best[v],x.bpm);});
      if(x.l!=null&&x.r!=null&&x.l>=0&&x.r>=0&&x.l!==x.r&&x.acc.l>=85&&x.acc.r>=85)duos.add(x.l+'-'+x.r);
    }else if(x.g==='pratique'&&x.n>=12)kit=Math.max(kit,x.pct);
  });
  const trn=Object.values(pr.trad).reduce((a,b)=>a+(+b||0),0);
  const mk=(id,name,ico,v,th,unit,what)=>({id,name,ico,v,th,unit,what,lv:th.filter(t=>v>=t).length});
  const out=[1,2,3,4].map(n=>mk('sub'+n,PR_SUB[n][0],String(n),best[n],[60,80,100,120],'BPM',PR_SUB[n][1]+' ('+n+(n>1?' coups':' coup')+' par temps) à 85 %, dans Mains'));
  out.push(mk('indep','Indépendance','≠',duos.size,[1,4,8,12],'duos','les deux mains sur des rythmes différents, à 85 %'));
  out.push(mk('kit','Jeu sur la batterie','◎',kit,[60,75,85,95],'%','ton meilleur score dans « Jouer sur l\'écran »'));
  out.push(mk('lect','Lecture des consignes','Aa',trn,[3,10,25,50],'consignes','traduites justes du premier coup, dans Mots'));
  return out;
}
const prUnit=(s,v)=>s.unit==='%'?v+' %':v+' '+(s.unit==='consignes'&&v<2?'consigne':s.unit==='duos'&&v<2?'duo':s.unit);
function prNext(s){
  if(s.lv>=4)return 'Niveau maximum atteint.';
  return (s.lv?'Prochain niveau':'Pour débloquer')+' : '+prUnit(s,s.th[s.lv])+(s.v?' (tu en es à '+prUnit(s,s.v)+')':'')+'.';
}
function prFrac(s){if(s.lv>=4)return 1;const a=s.lv?s.th[s.lv-1]:0,b=s.th[s.lv];return Math.max(0,Math.min(1,(s.v-a)/(b-a)));}
function prAdd(x){
  const before=prSkills();
  pr.s.push(x);if(pr.s.length>400)pr.s.shift();prSave();
  try{pmLast=pmLog(x);}catch(e){pmLast=null;}
  const after=prSkills(),up=after.map((s,i)=>Object.assign({},s,{from:before[i].lv})).filter(s=>s.lv>s.from);
  prRender();
  return {x,up};
}
function prTrad(lvl){
  pr.trad[lvl]=(+pr.trad[lvl]||0)+1;
  const before=prSkills();prSave();const after=prSkills();
  prRender();prToast(after.map((s,i)=>Object.assign({},s,{from:before[i].lv})).filter(s=>s.lv>s.from));
}
const prUpTxt=s=>s.from===0?s.name+' : débloqué !':s.name+' : niveau '+PR_LV[s.lv].toLowerCase()+' !';
let prToastT=0;
function prToast(up){
  if(!up||!up.length)return;
  const t=$('#prToast');
  t.innerHTML='<b>Compétence débloquée</b><span>'+up.map(prUpTxt).join(' · ')+'</span>';
  t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in');
  clearTimeout(prToastT);prToastT=setTimeout(()=>{t.hidden=true;},4200);
}
/* Petite courbe : les dernières valeurs, la dernière mise en avant. */
function prSpark(vals,opt){
  opt=opt||{};
  const W=320,H=opt.h||86,P=10,n=vals.length;
  if(!n)return '';
  const lo=opt.min!=null?opt.min:Math.min(...vals),hi=opt.max!=null?opt.max:Math.max(...vals);
  const span=hi-lo||1;
  const X=i=>n<2?W/2:P+i*(W-2*P-60)/(n-1),Y=v=>H-P-(v-lo)/span*(H-2*P);
  const pts=vals.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ');
  let g='<svg class="pr-spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" aria-hidden="true">';
  vals.forEach((v,i)=>{g+='<line x1="'+X(i).toFixed(1)+'" x2="'+X(i).toFixed(1)+'" y1="'+(Y(v)+6).toFixed(1)+'" y2="'+H+'" class="g"/>';});
  if(n>1)g+='<polyline points="'+pts+'" class="l"/>';
  vals.forEach((v,i)=>{g+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="'+(i===n-1?6:4.5)+'" class="'+(i===n-1?'last':'p')+'"/>';});
  g+='<text x="'+(X(n-1)+12).toFixed(1)+'" y="'+(Y(vals[n-1])+5).toFixed(1)+'" class="t">'+(opt.fmt?opt.fmt(vals[n-1]):vals[n-1])+'</text>';
  return g+'</svg>';
}
/* La jauge du tempo : où tu es, où on va. */
function prGauge(cur,next){
  const R=46,cx=60,cy=56,ang=b=>Math.PI*(1-(Math.max(40,Math.min(220,b))-40)/180);
  const pt=(b,r)=>[cx+r*Math.cos(ang(b)),cy-r*Math.sin(ang(b))];
  let g='<svg class="pr-gauge" viewBox="0 0 120 64" aria-hidden="true">';
  const cols=['var(--c-tss)','var(--c-doum)','var(--c-toum)','var(--c-tchak)'];
  for(let i=0;i<4;i++){const a=40+i*45,b=a+45,[x1,y1]=pt(a,R),[x2,y2]=pt(b,R);g+='<path d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+' A'+R+' '+R+' 0 0 1 '+x2.toFixed(1)+' '+y2.toFixed(1)+'" stroke="'+cols[i]+'" class="arc"/>';}
  const [nx,ny]=pt(next,R-14);
  const d=next-cur;
  g+='<line x1="'+cx+'" y1="'+cy+'" x2="'+nx.toFixed(1)+'" y2="'+ny.toFixed(1)+'" class="nd"/><circle cx="'+cx+'" cy="'+cy+'" r="13" class="hub"/><text x="'+cx+'" y="'+(cy+4)+'" class="hd">'+(d>0?'+'+d:d<0?'−'+(-d):'=')+'</text>';
  return g+'</svg>';
}
function prSkillCard(s,big){
  return '<div class="pr-sk lv'+s.lv+(big?' big':'')+'"><span class="ico" aria-hidden="true">'+s.ico+'</span><div class="tx"><b>'+s.name+'</b><span class="pr-lv">'+(s.lv?'Niveau\u00a0: '+PR_LV[s.lv]:'À débloquer')+'</span>'+
    '<span class="bar" aria-hidden="true"><i style="width:'+Math.round(prFrac(s)*100)+'%"></i></span><small>'+prNext(s)+'</small></div></div>';
}
const mnVal=v=>v<0?'repos':v===0?'1→4':String(v);
function prTitle(x){
  if(x.k==='duos')return 'Les 16 duos';
  if(x.l<0)return 'Main droite seule · '+mnVal(x.r)+(x.r>1?' coups':' coup');
  if(x.r<0)return 'Main gauche seule · '+mnVal(x.l)+(x.l>1?' coups':' coup');
  return 'Gauche '+mnVal(x.l)+' · droite '+mnVal(x.r);
}
/* Le résultat d'une séance ou d'une étape : toujours au même endroit, en plein écran, rien à chercher. */
/* Le reste de la page devient inerte le temps de la fenêtre, et le focus revient d'où il venait. */
let sheetFrom=null;
/* les bilans d'une partie libre ou d'une séance de Mains prennent le même habillage que la fin de leçon :
   Tchaki, titre et étoiles, un gros bouton ; le détail (scores, courbe, tempo, compétences) se déplie. */
function sheetPolish(b){
  const inn=b.firstElementChild;
  if(!inn||!inn.querySelector('#gmResX,#mnResX'))return;
  inn.classList.add('pc-end','ok','pc-end-like');
  const top=inn.querySelector('.pr-top'),btns=inn.querySelector('.pr-btns');
  if(top)top.insertAdjacentHTML('afterbegin','<span class="pc-tchaki big" aria-hidden="true">'+PC_TCHAKI+'</span>');
  const rest=[...inn.querySelectorAll(':scope>.pr-sec')].filter(x=>x!==top&&x!==btns);
  if(rest.length){
    const d=document.createElement('details');d.className='pc-end-more';d.innerHTML='<summary>Le détail</summary>';
    rest[0].before(d);rest.forEach(x=>d.appendChild(x));
    /* une bonne nouvelle (compétence, niveau, record) reste ouverte : elle se voit sans chercher */
    if(/Compétence débloquée|Niveau gagné|nouveau record/.test(d.textContent))d.open=true;
  }
  if(btns){btns.classList.add('pc-end-btns');}
}
function sheetOpen(html){
  const b=$('#mnRes');
  if(b.hidden)sheetFrom=document.activeElement;
  b.innerHTML='<div class="pr-in">'+html+'</div>';b.hidden=false;b.scrollTop=0;
  sheetPolish(b);
  const t=b.querySelector('h3');b.setAttribute('aria-label',t?t.textContent:'Résultat');
  [...document.body.children].forEach(c=>{if(c!==b&&c.id!=='prToast'&&c.tagName!=='SCRIPT')c.inert=true;});
  document.body.classList.add('res-open');
  setTimeout(()=>{if(b.hidden)return;const f=b.querySelector('.pr-btns .btn')||b.querySelector('button');if(f)f.focus({preventScroll:true});},60);
}
function sheetClose(){
  const b=$('#mnRes');
  if(b.hidden)return;
  rjStop();
  b.hidden=true;document.body.classList.remove('res-open');
  [...document.body.children].forEach(c=>{c.inert=false;});
  $('#g-cherche').removeAttribute('aria-current');$('#g-cherche').setAttribute('aria-expanded','false');
  const f=sheetFrom;sheetFrom=null;
  if(f&&f.isConnected&&f.offsetParent)f.focus({preventScroll:true});else $('#main').focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#mnRes').hidden){e.preventDefault();sheetClose();}});
/* L'écran de fin d'une séance de Mains. */
function mnResShow(rec){
  const {x,up}=rec,box=$('#mnRes');
  const same=pr.s.filter(y=>y.g==='mains'&&y.k===x.k).map(y=>y.score);
  const prev=same.slice(0,-1),prevBest=prev.length?Math.max(...prev):0,best=Math.max(...same);
  const isRec=prev.length>0&&x.score>prevBest;
  const accs=Object.values(x.acc),minA=Math.min(...accs);
  const next=minA>=85?Math.min(220,x.bpm+(x.bpm>=120?10:5)):minA<70?Math.max(40,x.bpm-5):x.bpm;
  const skills=prSkills();
  let sk=up[0]||null;
  if(!sk){
    const ids=[];
    if(x.l>=0&&x.r>=0&&x.l!==x.r&&x.l!=null)ids.push('indep');
    const hard=Math.max(x.l||0,x.r||0);if(hard>=1)ids.push('sub'+hard);
    sk=skills.find(s=>ids.includes(s.id))||null;
  }
  const acc=['l','r'].filter(h=>x.acc[h]!=null).map(h=>'<span><b>'+x.acc[h]+' %</b> '+mnName(h)+'</span>').join('');
  const stars=(mn.pgJ5?pcStars:gmStars)(minA),timing=['l','r'].filter(h=>mn.st&&mn.st[h].offs.length>=8).map(h=>'<b>'+mnName(h)+'</b> : '+gmTiming(mn.st[h].offs.map(v=>v*1000))).join('<br>');
  let h='<button type="button" class="ib pr-x" id="mnResX" aria-label="Fermer le bilan"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">'+(x.k==='duos'?'16':mnVal(x.l<0?x.r:x.l)+'·'+mnVal(x.r<0?x.l:x.r))+'</div><div><h3>'+prTitle(x)+'</h3><p class="gm-cheer">'+GM_CHEER[stars]+'</p><p class="gm-stars" aria-label="'+stars+' étoile'+(stars>1?'s':'')+' sur 3">'+[0,1,2].map(i=>'<span'+(i<stars?'':' class="off"')+'>★</span>').join('')+'</p>'+
    '<p class="pr-score"><b>'+x.score+'</b> points · '+(isRec?'<span class="new">nouveau record !</span>':'record : '+best)+'</p></div></div>';
  h+='<div class="pr-sec">'+(same.length>1?'<p class="pr-k">Tes '+Math.min(12,same.length)+' derniers scores sur cet exercice</p>'+prSpark(same.slice(-12),{min:0}):'<p class="pr-hint">Première séance sur cet exercice : rejoue-le pour voir ta courbe de progrès.</p>')+'</div>';
  if(sk){
    h+='<div class="pr-sec"><p class="pr-k">'+(up.length?(sk.from===0?'Compétence débloquée':'Niveau gagné'):'Ta compétence')+'</p>'+prSkillCard(sk,true)+
      (up.length>1?'<p class="pr-more">Aussi : '+up.slice(1).map(prUpTxt).join(' · ')+'</p>':'')+'</div>';
  }
  h+='<div class="pr-sec pr-tempo"><div><span class="pr-k">Tempo</span><b>'+x.bpm+'</b><small>BPM</small></div>'+prGauge(x.bpm,next)+
    '<div class="nx"><span class="pr-k">Prochain</span><b>'+next+'</b><small>BPM</small></div></div>';
  h+='<div class="pr-sec"><p class="pr-k">Précision</p><p class="pr-acc">'+acc+'</p><p class="pr-hint">'+
    (minA>=85?'Les deux mains tiennent : on peut monter.':minA<70?'Ça coince : on redescend un peu.':'Encore un essai à ce tempo pour passer à 85 %.')+(x.pf&&minA>=50?' Parmi tes coups justes, '+x.pf+' % tombaient pile sur le temps.':'')+'</p>'+(timing?'<p class="pr-hint">'+timing+'.</p>':'')+'</div>';
  h+='<div class="row pr-btns"><button type="button" class="btn" id="mnResGo">'+(next!==x.bpm?'Continuer à '+next+' BPM':'Rejouer')+'</button>'+
    (next!==x.bpm?'<button type="button" class="btn ghost" id="mnResAgain">Rejouer à '+x.bpm+'</button>':'')+'</div>';
  sheetOpen(h);
  gmConfetti(isRec?Math.max(stars,2):stars);
  const go=b=>{sheetClose();setBpm(b);withCalib(mnSrc(),mnPlay);};
  $('#mnResGo').addEventListener('click',()=>go(next));
  const ag=$('#mnResAgain');if(ag)ag.addEventListener('click',()=>go(x.bpm));
  $('#mnResX').addEventListener('click',sheetClose);
}
function prMains(){
  const st=mn.st;if(!st)return null;
  if(st.l.n+st.r.n<8)return null;
  const sel=mn.walk?null:(mn.pg&&mn.pg.swapped?mn.pg.orig:mn.sel);
  const acc={};['l','r'].forEach(h=>{if(st[h].n)acc[h]=Math.round(mnPct(st[h].ok,st[h].n,st[h].extra));});
  const ok=st.l.ok+st.r.ok,pf=st.l.pf+st.r.pf;
  return prAdd({g:'mains',d:Date.now(),bpm:state.bpm,acc,score:Math.round((ok*10+pf*5)*state.bpm/80),
    k:sel?sel.l+'-'+sel.r:'duos',l:sel?sel.l:null,r:sel?sel.r:null,mode:mn.mode,pf:ok?Math.round(100*pf/ok):0});
}
/* La section « Tes progrès » du Parcours. */
function prRender(){
  const host=$('#prBox');if(!host)return;
  const sk=prSkills(),got=sk.filter(s=>s.lv>0).length;
  let h='<h3>Tes compétences <span class="pr-c">'+got+' / '+sk.length+' débloquées</span></h3><div class="pr-grid">'+sk.map(s=>prSkillCard(s)).join('')+'</div>';
  const vals=pr.s.slice(-20).map(x=>x.g==='mains'?Math.min(...Object.values(x.acc||{0:0})):x.pct||0);
  const week=pr.s.filter(x=>Date.now()-x.d<7*864e5).length;
  const PL=Array.isArray(pr.place)?pr.place:[];
  h+='<h3>Ta forme</h3><div class="card pr-hist">'+(PL.length?'<p class="pr-k">Test du jour · '+PL.length+(PL.length>1?' tests':' test')+'</p>'+(PL.length>1?prSpark(PL.slice(-10).map(x=>x.bpm),{fmt:v=>v+' BPM'}):'<p class="pr-score"><b>'+PL[0].bpm+'</b> BPM en croches</p>'):'<p class="pr-hint">Pas encore de test. Il mesure en 30 secondes jusqu\'où tu suis le tempo aujourd\'hui.</p>')+
    '<div class="row" style="margin-top:8px"><button type="button" class="btn ghost" id="prPlace">'+(PL.length?'Refaire le test':'Faire le test du jour')+'</button></div></div>';
  /* tempos : départ, aujourd'hui, objectif, réussites, et l'historique des derniers passages */
  const PGL=Object.entries(pgS).filter(([,g])=>g&&Array.isArray(g.hist)&&g.hist.length),E=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  if(PGL.length){
    h+='<h3>Tes tempos</h3><div class="card pr-hist" id="prTempo">'+PGL.map(([id,g])=>'<p class="pr-k">'+E(g.name)+'</p><p class="pr-hint">Départ '+g.start+' BPM → maintenant <b>'+g.bpm+' BPM</b>'+(g.n?' (jusqu\'à '+g.n+' coups)':'')+' · objectif '+g.goal+' BPM · '+g.wins+'/'+PG_WINS+' réussites à '+PG_OK+' %</p>'
      +(g.hist.length>1?prSpark(g.hist.slice(-10).map(x=>x.bpm),{fmt:v=>v+' BPM'}):'')).join('');
    const all=PGL.flatMap(([,g])=>g.hist.map(x=>({...x,name:g.name}))).sort((a,b)=>b.d-a.d).slice(0,8);
    h+='<p class="pr-k">Derniers passages</p><ul class="pr-log">'+all.map(x=>'<li>'+new Date(x.d).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+' · '+E(x.name)+' · '+x.bpm+' BPM · '+x.p+' %'
      +(x.ms!=null?' · '+(x.ms<0?'en avance de '+(-x.ms):'en retard de '+x.ms)+' ms à la fin':'')+(x.rel!=null?' · relance '+(x.rel>0?'+':'')+x.rel+' ms':'')+(x.one!=null?' · retombée '+(x.one>0?'+':'')+x.one+' ms':'')+'</li>').join('')+'</ul></div>';
  }
  h+='<h3>Tes séances</h3>';
  if(vals.length)h+='<div class="card pr-hist"><p class="pr-k">Précision des '+vals.length+' dernières séances</p>'+prSpark(vals,{min:0,max:100,fmt:v=>v+' %'})+
    '<p class="pr-hint">'+pr.s.length+(pr.s.length>1?' séances':' séance')+' en tout, dont '+week+' cette semaine.</p></div>';
  else h+='<p class="hint">Joue une séance dans Mains ou « Jouer sur l\'écran » : elle apparaîtra ici, avec ta précision et tes compétences gagnées.</p>';
  host.innerHTML=h;
  const pb=$('#prPlace');if(pb)pb.addEventListener('click',()=>plStart());
}
/* ---------- Jeux : Couloirs, Rebonds, Orbite, Écoute puis rejoue ----------
   La partie suit l'horloge du son, comme le reste : le calage et le délai des écouteurs valent ici aussi.
   Couloirs : des notes descendent dans 4 colonnes. Rebonds : une balle saute de tuile en tuile, une
   tuile par coup, poum à gauche, tchak à droite. */
const GM_KEY='poumtchak.jeux';
const GM_INFO={
  couloirs:{name:'Couloirs',txt:'Des notes descendent dans quatre colonnes : tape chacune quand elle touche la ligne.'},
  rebonds:{name:'Rebonds',txt:'Une balle saute de tuile en tuile : glisse le doigt, incline le téléphone ou frappe. Jauge d\'erreurs vide : elle tombe.'},
  orbite:{name:'Orbite',txt:'Un point tourne, un tour par mesure. Tape n\'importe où sur l\'écran quand il arrive sur la lune entourée.'},
  ecoute:{name:'Écoute puis rejoue',txt:'Écoute un petit motif deux fois, puis rejoue-le de mémoire. Le bilan montre ce que tu as joué.'},
  /* pas dans la liste des jeux : on y entre par « Jouer en VR » */
  vr:{name:'Batterie VR',txt:'Une batterie en 3D : les notes arrivent vers chaque pad, frappe-les avec les baguettes au bon moment.'}
};
const GM_K4={d:0,f:1,j:2,k:3},GM_K8={s:0,d:1,f:2,g:3,h:4,j:5,k:6,l:7};
const GM_KEYS={get couloirs(){return gmWide()?GM_K8:GM_K4;},rebonds:{f:0,j:1,arrowleft:0,arrowright:1},orbite:{' ':0,enter:0,f:0,j:0},ecoute:{f:0,j:1,arrowleft:0,arrowright:1},vr:{b:0,f:1,d:2,h:6,j:3,k:4,l:5}};
const GM_CLICK={coupe:'Se coupe',toujours:'Toujours là'};
const GM_CLICK_HINT={coupe:'Dès la 4e manche, le clic se tait sur la fin du second passage, puis sur tout ce passage à partir de la 7e.',toujours:'Le clic reste sur toutes les mesures : pour apprendre les motifs.'};
/* Écoute puis rejoue : trois aides, choisies au premier lancement puis gardées. */
const GM_EPREF_KEY='poumtchak.jeux.ecoute';
const GM_EPREF={
  guide:{lab:'Pendant l\'écoute',opts:{oui:'Motif dessiné',non:'Rien à l\'écran'}},
  cursor:{lab:'Pendant que tu rejoues',opts:{oui:'Curseur et repères',non:'Rien à l\'écran'}},
  live:{lab:'Où il fallait frapper',opts:{direct:'En direct',fin:'À la fin de la manche'}}
};
const GM_EPREF_HINT='En direct : le curseur avance, et chaque endroit où il fallait frapper apparaît juste après son passage, à côté de tes frappes. À la fin : tout s\'affiche au bilan de la manche.';
let gmEP=null;try{const o=JSON.parse(localStorage.getItem(GM_EPREF_KEY)||'null');if(o&&GM_EPREF.guide.opts[o.guide]&&GM_EPREF.cursor.opts[o.cursor]&&GM_EPREF.live.opts[o.live])gmEP=o;}catch(e){}
const gmEPref=()=>gmEP||{guide:'oui',cursor:'oui',live:'direct'};
function gmEPSave(o){gmEP=o;try{localStorage.setItem(GM_EPREF_KEY,JSON.stringify(o));}catch(e){}}
function gmEPSeg(k,cur){return '<div class="seg" data-ep="'+k+'" role="group" aria-label="'+GM_EPREF[k].lab+'">'+Object.entries(GM_EPREF[k].opts).map(([v,l])=>'<button type="button" data-v="'+v+'" aria-pressed="'+(cur===v)+'">'+l+'</button>').join('')+'</div>';}
function gmEPRows(o){return Object.keys(GM_EPREF).map(k=>'<div><span class="lab">'+GM_EPREF[k].lab+'</span>'+gmEPSeg(k,o[k])+'</div>').join('');}
function gmEPWire(host,o,after){
  host.querySelectorAll('[data-ep]').forEach(g=>g.addEventListener('click',e=>{
    const b=e.target.closest('[data-v]');if(!b)return;o[g.dataset.ep]=b.dataset.v;
    g.querySelectorAll('[data-v]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    if(after)after();
  }));
}
/* au tout premier lancement : on demande, explicitement */
function gmEPAsk(then){
  const o=Object.assign({},gmEPref());
  sheetOpen('<div class="pr-sec"><h3>Tes aides pour Écoute puis rejoue</h3><p class="pr-hint">Choisis ce que tu veux voir. Ton choix est gardé, et tu pourras le changer à tout moment sous le choix du jeu.</p><div class="gm-opts" id="gmEPAsk">'+gmEPRows(o)+'</div><p class="pr-hint">'+GM_EPREF_HINT+'</p></div>'+
    '<div class="row pr-btns"><button type="button" class="btn" id="gmEPOk">C\'est parti</button></div>');
  gmEPWire($('#gmEPAsk'),o);
  $('#gmEPOk').addEventListener('click',()=>{gmEPSave(o);sheetClose();gmRender();if(then)then();});
}
const GM_LV_ECHO={facile:'Peu : une seule zone, seul le rythme compte.',moyen:'Moyen : poum à gauche, tchak à droite.',difficile:'Beaucoup : poum à gauche, tchak à droite, motifs plus chargés.'};
const GM_LV_ORBIT={facile:'Peu : une lune par temps.',moyen:'Moyen : une lune par croche (deux par temps).',difficile:'Beaucoup : une lune par double croche ; des croches si le tempo est trop rapide pour un doigt.'};
const GM_ECHO_SONG={toujours:'Toujours',premier:'1er passage',jamais:'Jamais'};
const GM_ECHO_SONG_HINT={toujours:'Le chant continue de jouer pendant que tu rejoues : tu le suis, batterie d\'origine comprise.',premier:'Le chant joue sur ton premier passage, puis se tait : le second se fait de mémoire.',jamais:'Seul le clic t\'accompagne : tout est de mémoire.'};
const GM_CK_STEP=4,GM_RATE_MIN=0.7,GM_RATE_FF=2;
const GM_HOW={
  couloirs:['Des notes descendent dans quatre colonnes : poum, tchak, tss et les toms.','Tape la bonne colonne à l\'instant où la note touche la ligne blanche. Au clavier : D, F, J, K.','Taper trop ou rater vide la jauge du haut. Quand elle est vide, la partie s\'arrête, et tu peux la reprendre au dernier point de contrôle.'],
  rebonds:['Une balle saute de tuile en tuile : poum à gauche, tchak à droite.','Glisser : touche la prochaine tuile (ou glisse le doigt de son côté), la balle y va tout de suite et le coup sonne tout seul. Incliner : pareil en penchant le téléphone. Frapper : tape à gauche ou à droite au bon moment.','Chaque tuile ratée vide la jauge. Quand elle est vide, la balle tombe, et tu peux reprendre au dernier point de contrôle.'],
  orbite:['Le point blanc tourne autour du soleil : un tour complet dure une mesure.','Les ronds posés sur le cercle sont des lunes. La prochaine à toucher est entourée de blanc.','Tape n\'importe où sur l\'écran à l\'instant où le point arrive dessus. Pas besoin de viser : un seul bouton, c\'est l\'écran entier.','Peu : 4 lunes par tour, une par temps. Moyen : 8. Beaucoup : 16. Commence par Peu, en écoutant le chant : les lunes tombent sur ses temps.'],
  ecoute:['Écoute : un petit motif du chant passe deux fois, avec le clic. Sur Peu et Moyen, il est aussi dessiné.','À toi : après quatre clics, rejoue-le deux fois de suite, de mémoire. Sur Peu, tape n\'importe où : seul le rythme compte. Sur Moyen et Beaucoup, poum à gauche, tchak à droite.','Rien n\'est dessiné pendant que tu joues, et c\'est voulu. Sur un chant, il continue de jouer pour t\'aider (réglable : seulement au 1er passage, ou jamais). À la fin de la manche, le bilan compare : rond creux, ce qu\'il fallait jouer ; rond plein, ce que tu as joué.','À partir de la 4e manche, le clic se coupe sur certaines mesures : garde le tempo dans ta tête. Tu peux le laisser avec « Toujours là ».']
};
const LP_KEY='poumtchak.boucle',LP_LENS=[1,2,4,8];
const lp={id:'',bar:0,len:4,lvl:'moyen'};
try{const o=JSON.parse(localStorage.getItem(LP_KEY)||'null');if(o){
  if(typeof o.id==='string')lp.id=o.id;
  if(Number.isInteger(o.bar)&&o.bar>=0)lp.bar=o.bar;
  if(LP_LENS.includes(o.len))lp.len=o.len;
  if(GM_LEVELS[o.lvl])lp.lvl=o.lvl;
}}catch(e){}
/* La tolérance règle la jauge d'erreurs, pas le nombre de notes : n coups ratés de suite la vident ;
   chaque coup juste en rend rec fois la perte d'un raté ; win élargit ou resserre la fenêtre de frappe. */
const GM_EXO_VIEWS={partition:'Partition',batterie:'Batterie',mains:'Mains',couloirs:'Couloirs'};
/* Jouer de mémoire (chants, Couloirs) : les notes s'effacent avant la ligne, de plus en plus tôt
   d'une partie à l'autre (« S'effacent peu à peu », une étape par chant), ou plus du tout (« De mémoire »).
   Perdu (3 ratés de suite) : les notes reviennent deux mesures. Et comme au culte, on peut jouer à sa façon :
   voir gmMemHit / gmMemOrn / gmMemSimp. */
const GM_MEM={voir:'Toutes les notes',efface:'S\'effacent peu à peu',memoire:'De mémoire'};
const GM_MEM_HINT={voir:'Toutes les notes descendent jusqu\'à la ligne.',
  efface:'Les notes disparaissent avant la ligne, un peu plus tôt à chaque partie réussie (85 % et plus), jusqu\'à jouer le chant de mémoire. Tu peux jouer à ta façon si c\'est juste : une autre cymbale ou un autre tom au bon moment, un coup en plus bien en place, un charley plus simple. La grosse caisse et la caisse claire restent celles du chant.',
  memoire:'Aucune note : tu joues le chant de mémoire, comme au culte. Perdu ? Après 3 ratés de suite, les notes reviennent deux mesures. Tu peux jouer à ta façon si c\'est juste : une autre cymbale ou un autre tom au bon moment, un coup en plus bien en place, un charley plus simple. La grosse caisse et la caisse claire restent celles du chant.'};
const GM_MEM_KEY='poumtchak.memoire',GM_MEM_V=[1,0.6,0.38,0.18,0]; /* par étape : la part de la chute où la note se voit encore */
const GM_MEM_STEP=['','Les notes s\'effacent avant la ligne','Tu ne vois que le début de leur chute','Juste un éclair en haut','Plus aucune note'];
const GM_FAM={poum:'pied',tchak:'cc',tim:'tom',doum:'tom',toum:'tom',tss:'cym',tchaa:'cym',psch:'cym',ding:'cym',pchi:'cym'};
let gmMems={};try{gmMems=JSON.parse(localStorage.getItem(GM_MEM_KEY)||'{}')||{};}catch(e){gmMems={};}
const GM_TOL={indulgent:{label:'Indulgent',n:20,rec:0.6,win:1.3,noExtra:true},normal:{label:'Normal',n:8,rec:0.35,win:1},strict:{label:'Strict',n:5,rec:0.25,win:0.85},sansechec:{label:'Sans échec',n:8,rec:0.35,win:1.15}};
const GM_TOL_HINT={
  indulgent:'Indulgent : il faut 20 coups ratés de suite pour vider la jauge, les coups en trop ne comptent pas, et elle remonte vite quand tu joues juste.',
  normal:'Normal : 8 coups ratés de suite vident la jauge.',
  strict:'Strict : 5 coups ratés de suite vident la jauge, et elle remonte lentement.',
  sansechec:'Sans échec : la partie va toujours jusqu\'au bout. Dans Rebonds, quand tu rates, la balle tombe au ralenti puis repart.'};
const GM_CTL={glisser:'Glisser',incliner:'Incliner',frappe:'Frapper'};
const GM_CTL_HINT={glisser:'Glisse le doigt pour amener la balle sur la tuile. Le coup sonne quand elle atterrit.',
  incliner:'Incline le téléphone à gauche ou à droite. Le coup sonne quand la balle atterrit.',
  frappe:'Tape à gauche (poum) ou à droite (tchak) au bon moment : c\'est le mode qui travaille le placement.'};
/* Alléger : « quand » = combien de ratés sur les 6 derniers coups ; « jusqu'où » = nombre de crans (1 note par temps, par 2 temps, par mesure). */
const GM_THIN_SENS={tot:{n:3,l:'Vite'},normal:{n:4,l:'Normal'},tard:{n:5,l:'Tard'}};
/* Ralentir : sur les w derniers coups, m ratés font perdre 10 % de vitesse ; ok justes sur w les rendent */
const GM_SLOW_SENS={tot:{w:6,m:4,ok:8,l:'Vite'},normal:{w:8,m:5,ok:7,l:'Normal'},tard:{w:8,m:6,ok:6,l:'Tard'}};
const GM_THIN_MAX={1:'Un peu',2:'Moyen',3:'Beaucoup'};
/* Geste de 2 minutes : réglages du jeu gardés le temps de la partie, puis remis comme avant. */
var gmMini=null;
function gmMiniRestore(){
  const p=gmMini;if(!p)return;
  gmMini=null;gm.nBars=0;
  ['game','rh','lvl','bpm','song','curBpm','pl','plSel','pgId','fixRate','j5','loop','slow'].forEach(k=>{gm[k]=p[k];});
  try{gmSave();}catch(e){}
  try{gmRender();}catch(e){}
}
const gm={on:false,mem:'voir',midi:false,lanesMode:'auto',words:'oui',kitMap:'cote',autoCal:'oui',exoView:'partition',exoNotes:'oui',popAt:'pads',ambi:'rien',thin:false,thinSens:'normal',slowSens:'normal',thinMax:2,thinVer:0,missSnd:'pad',mixOn:false,mix:1,cut:0,game:'couloirs',rh:'rock',lvl:'facile',bpm:90,ctl:'glisser',tol:'normal',click:'coupe',echoSong:'toujours',eLen:2,drop:null,hhOn:false,hh:[],hhNext:0,hhPtr:null,hhSc:null,slow:false,rate:1,slowRate:1,minRate:1,g0:0,c0:0,recent:[],ffOn:false,ffTo:0,ffUi:'',startCtx:0,srcGain:null,from:0,firstT:0,sched:[],clipI:0,clipSrcs:[],ckNext:0,ckFrom:null,loop:null,taps:[],sx:0,vx:0,tilt0:null,tiltSeen:false,tiltOk:false,two:false,sx2:0,vx2:0,tA:-9,tB:-9,
  songs:[],song:null,src:null,curBpm:90,count:[],busy:false,chart:null,t0:0,bi:0,cli:0,timer:0,raf:0,sc:null,gauge:1,flash:[],bursts:[],pops:[],nextMiss:0,ended:false,w:0,h:0,dpr:1,col:{}};
try{const o=JSON.parse(localStorage.getItem(GM_KEY)||'null');if(o){
  if(GM_INFO[o.game]&&o.game!=='vr')gm.game=o.game;
  if(typeof o.rh==='string')gm.rh=o.rh;
  if(GM_LEVELS[o.lvl])gm.lvl=o.lvl;
  if(GM_CTL[o.ctl])gm.ctl=o.ctl;
  if(GM_TOL[o.tol])gm.tol=o.tol;
  if(GM_LANES_MODES[o.lanesMode])gm.lanesMode=o.lanesMode;
  if(GM_CLICK[o.click])gm.click=o.click;
  gm.slow=o.slow===true;
  gm.hhOn=o.hhOn===true;
  gm.two=o.two===true;
  if([1,2,4].includes(o.eLen))gm.eLen=o.eLen;
  if(GM_ECHO_SONG[o.echoSong])gm.echoSong=o.echoSong;
  if(+o.bpm>=40&&+o.bpm<=220)gm.bpm=Math.round(+o.bpm);
  if(['oui','noms','non'].includes(o.words))gm.words=o.words;
  if(['cote','couloir','non'].includes(o.kitMap))gm.kitMap=o.kitMap;
  if(['oui','non'].includes(o.autoCal))gm.autoCal=o.autoCal;
  if(GM_EXO_VIEWS[o.exoView])gm.exoView=o.exoView;
  if(['oui','non'].includes(o.exoNotes))gm.exoNotes=o.exoNotes;
  if(['pads','haut','cache'].includes(o.popAt))gm.popAt=o.popAt;
  if(['rien','visuel','sons'].includes(o.ambi))gm.ambi=o.ambi;
  gm.thin=o.thin===true;
  if(GM_THIN_SENS[o.thinSens])gm.thinSens=o.thinSens;
  if(GM_SLOW_SENS[o.slowSens])gm.slowSens=o.slowSens;
  if([1,2,3].includes(o.thinMax))gm.thinMax=o.thinMax;
  if(GM_MISS_SND[o.missSnd])gm.missSnd=o.missSnd;
  gm.mixOn=o.mixOn===true;
  if(GM_MEM[o.mem])gm.mem=o.mem;
}}catch(e){}
function gmSave(){try{localStorage.setItem(GM_KEY,JSON.stringify({game:gm.vr?gm.vrPrev:gm.game,lanesMode:gm.lanesMode,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,ctl:gm.ctl,tol:gm.tol,click:gm.click,slow:gm.slow,echoSong:gm.echoSong,hhOn:gm.hhOn,two:gm.two,eLen:gm.eLen,words:gm.words,kitMap:gm.kitMap,autoCal:gm.autoCal,exoView:gm.exoView,exoNotes:gm.exoNotes,popAt:gm.popAt,ambi:gm.ambi,thin:gm.thin,thinSens:gm.thinSens,slowSens:gm.slowSens,thinMax:gm.thinMax,missSnd:gm.missSnd,mixOn:gm.mixOn,mem:gm.mem}));}catch(e){}}
/* Reprise : par jeu, rythme ou chant, et nombre de notes. Le score d'alors est gardé avec le point de
   contrôle, et la mesure compte en numéro plutôt qu'en secondes pour survivre à un changement de tempo. */
const GM_CK_KEY='poumtchak.jeux.reprises';
let gmCks={};try{const o=JSON.parse(localStorage.getItem(GM_CK_KEY)||'null');if(o&&typeof o==='object')gmCks=o;}catch(e){}
const gmCkKey=()=>gm.game+'|'+gm.rh+'|'+gm.lvl;
function gmCkGet(key){
  const c=gmCks[key],sc=c&&c.sc;
  if(!c||!Number.isInteger(c.at)||c.at<1||!sc||typeof sc!=='object')return null;
  return ['perfect','good','approx','miss','extra','best','pts'].every(k=>typeof sc[k]==='number'&&isFinite(sc[k]))?c:null;
}
function gmCkWrite(){try{localStorage.setItem(GM_CK_KEY,JSON.stringify(gmCks));}catch(e){}}
function gmCkPut(key,at,sc,unit){
  gmCks[key]={at,unit,d:Date.now(),sc:{perfect:sc.perfect,good:sc.good,approx:sc.approx,miss:sc.miss,extra:sc.extra,best:sc.best,pts:sc.pts,offs:sc.offs.slice(-200).map(Math.round)}};
  const old=Object.keys(gmCks).sort((a,b)=>gmCks[a].d-gmCks[b].d);
  while(old.length>60)delete gmCks[old.shift()];
  gmCkWrite();
}
function gmCkDrop(key){if(gmCks[key]){delete gmCks[key];gmCkWrite();}}
const gmCkLabel=c=>(c.unit==='manche'?'manche ':'mesure ')+(c.at+1);
/* Les chants restent sur l'appareil : le son dans un magasin à part, pour lire la liste sans tout charger. */
const gmSongId=()=>gm.rh.startsWith('chant:')?gm.rh.slice(6):null;
const gmAllSongs=()=>FREE_SONGS.concat(gm.songs);
const gmCurSong=()=>gmAllSongs().find(x=>x.id===gmSongId())||null;
function gmDb(){
  return new Promise((ok,ko)=>{
    if(!window.indexedDB){ko(new Error('Stockage indisponible'));return;}
    const r=indexedDB.open('poumtchak.chants',1);
    r.onupgradeneeded=()=>{r.result.createObjectStore('meta',{keyPath:'id'});r.result.createObjectStore('audio');};
    r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error);
  });
}
async function gmDbDo(mode,fn){
  const db=await gmDb();
  try{
    return await new Promise((ok,ko)=>{
      const tx=db.transaction(['meta','audio'],mode);let res;
      const q=fn(tx);if(q)q.onsuccess=()=>{res=q.result;};
      tx.oncomplete=()=>ok(res);tx.onerror=tx.onabort=()=>ko(tx.error);
    });
  }finally{db.close();}
}
async function gmLoadSongs(){
  try{gm.songs=(await gmDbDo('readonly',tx=>tx.objectStore('meta').getAll()))||[];}catch(e){gm.songs=[];}
  gm.songs.sort((a,b)=>a.title.localeCompare(b.title,'fr'));
  if(gm.songs.length){const m=$('#gmMine');if(m)m.open=true;}
  if(gmSongId()&&!gmCurSong())gm.rh='rock';
  gmRender();
  try{dmRender();}catch(e){}
}
async function gmImport(files){
  const say=t=>{$('#gmMsg').textContent=t;$('#lpMsg').textContent=t;};
  let n=0,bad='';const pls=[];
  for(const file of files){
    try{
      say('Import de '+file.name+'…');
      const buf=await file.arrayBuffer();
      const head=new Uint8Array(buf,0,Math.min(2,buf.byteLength));
      const items=head[0]===0x50&&head[1]===0x4b?gmUnzip(buf):[{name:file.name,buf}];
      if(items.playlist)pls.push(items.playlist);
      for(const it of items){
        try{
          const song=gmParseSong(it.buf);
          const {audio,...meta}=song;
          await gmDbDo('readwrite',tx=>{tx.objectStore('meta').put(meta);tx.objectStore('audio').put(audio,song.id);});
          n++;gm.rh='chant:'+song.id;lp.id=song.id;
        }catch(e){bad+=(bad?' · ':'')+it.name.split('/').pop()+' : '+(e&&e.name==='QuotaExceededError'?'plus de place sur cet appareil.':e.message);}
      }
    }catch(e){bad+=(bad?' · ':'')+file.name+' : '+e.message;}
  }
  if(n&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  await gmLoadSongs();
  const plMade=pls.map(gmPlImport).filter(Boolean);
  if(plMade.length)gmRender();
  gmSave();
  say((n?n+(n>1?' chants importés, gardés sur cet appareil.':' chant importé, gardé sur cet appareil.'):'')+(bad?' Non importés : '+bad:'')+' Tu as maintenant '+gm.songs.length+' chant'+(gm.songs.length>1?'s':'')+'.'+plMade.map(t=>' Playlist « '+t+' » prête.').join(''));
}
/* Une playlist livrée dans l'archive : même nom = on la remplace (nouvelle version du culte), sinon on la crée. */
function gmPlImport(j){
  const name=String(j.name||'Playlist').trim().slice(0,60)||'Playlist';
  const items=j.items.filter(x=>typeof x==='string').map(x=>x.indexOf('chant:')===0?x:'chant:'+x).slice(0,200);
  if(!items.length)return '';
  let pl=gmPls.find(p=>p.name===name);
  if(pl)pl.items=items;else{pl=plsNew();pl.name=name;pl.items=items;}
  plsSave();gm.plSel=pl.id;gm.pl=null;
  const L=plsItems(pl);if(L.length)gm.rh=L[0];
  return name;
}
const gmSteers=()=>gm.game==='rebonds'&&gm.ctl!=='frappe';
/* Deux balles : une deuxième balle arrive après quelques tuiles, les tuiles se partagent une sur deux. Un doigt par balle
   (moitié gauche de l'écran = balle blanche, moitié droite = balle dorée). Sans second doigt, elle suit la première. */
const GM_TWO_FROM=8;
const gmTwo=()=>gm.two&&gm.game==='rebonds'&&gm.ctl==='glisser'&&!gm.vr;
const gmBallOf=i=>gmTwo()&&i>=GM_TWO_FROM?(i-GM_TWO_FROM)%2:0;
const gmBallX=(k,now)=>{
  if(k===0)return now-gm.tA>1.5&&now-gm.tB<=1.5?gm.sx2:gm.sx;
  return now-gm.tB>1.5?gm.sx:gm.sx2;
};
const gmKey=()=>gm.game+(gm.game==='couloirs'&&gmWide()?'8':'')+'|'+gm.rh+'|'+gm.lvl+'|'+gm.tol+(gmSteers()?'|'+gm.ctl+(gmTwo()?'|2':''):'')+(gmMemSel()?'|mem':'');
const gmMyGroove=()=>state.bars.some(g=>DRUMS.some(d=>g[d.id].some(v=>v)));
/* un groove enregistré, choisi dans Jeux ou le casque par son nom : 'grv:<nom>' */
const gmGrv=id=>typeof id==='string'&&id.indexOf('grv:')===0?(grooves||[]).find(g=>g.n===id.slice(4))||null:null;
const gmGrvList=()=>(grooves||[]).map(g=>({id:'grv:'+g.n,label:g.n}));
/* un exercice du prof (gardé dans Mots) : 'exo:<nom>' */
const gmExo=id=>typeof id==='string'&&id.indexOf('exo:')===0?(exoSaved().find(e=>e.name===id.slice(4))||null):null;
const gmIsExo=()=>!!gmExo(gm.rh)&&!gmCurSong();
function gmRhLabel(id){const g=gmGrv(id);if(g)return g.n;const x=gmExo(id);if(x)return 'Prof : '+x.name;if(id==='mine')return 'Mon rythme';const p=PATTERNS.find(x=>x.id===id);return p?p.label:'';}
function gmSource(){
  const ex=gmExo(gm.rh);
  if(ex&&METERS[ex.meter]&&Array.isArray(ex.bars)&&ex.bars.length)return {bars:ex.bars,meter:ex.meter,swing:!!ex.swing};
  const grv=gmGrv(gm.rh);
  if(grv){const m=METERS[grv.m],bars=grv.g.map(x=>unpackGrid(x,m)).filter(Boolean);if(bars.length)return {bars,meter:grv.m,swing:grv.s};}
  if(gm.rh==='mine'&&gmMyGroove())return {bars:state.bars,meter:state.meter,swing:state.swing};
  const p=PATTERNS.find(x=>x.id===gm.rh)||PATTERNS[0];
  return {bars:patBars(p),meter:p.meter,swing:p.swing};
}
const gmBest=key=>pr.s.reduce((b,x)=>x.g==='jeux'&&x.k===key&&x.score>b?x.score:b,0);
function gmArt(game){
  const c=a=>'var(--c-'+a+')';
  if(game==='couloirs'){
    const notes=[[14,8,'poum'],[62,8,'poum'],[38,26,'tchak'],[62,40,'tss'],[86,18,'doum']];
    return '<svg class="gm-art" viewBox="0 0 112 68" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g stroke="#39414F"><path d="M28 0v68M56 0v68M84 0v68"/></g><path d="M0 54h112" stroke="#fff" stroke-width="2"/>'+
      notes.map(n=>'<rect x="'+(n[0]-10)+'" y="'+n[1]+'" width="20" height="8" rx="2" fill="'+c(n[2])+'"/>').join('')+'</svg>';
  }
  if(game==='orbite')return '<svg class="gm-art" viewBox="0 0 112 68" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><circle cx="56" cy="34" r="25" fill="none" stroke="#39414F" stroke-width="2"/><circle cx="56" cy="34" r="9" fill="var(--c-tss)"/>'+
    '<circle cx="56" cy="9" r="4.5" fill="var(--c-poum)"/><circle cx="81" cy="34" r="3.5" fill="var(--c-tchak)"/><circle cx="56" cy="59" r="3.5" fill="var(--c-tchak)"/><circle cx="31" cy="34" r="3.5" fill="var(--c-tchak)"/>'+
    '<path d="M38 16.3A25 25 0 0 1 49 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/><circle cx="38" cy="16.3" r="5" fill="#fff"/></svg>';
  if(game==='ecoute')return '<svg class="gm-art" viewBox="0 0 112 68" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M32 25v18"/><path d="M38 19v30" opacity=".75"/><path d="M44 27v14" opacity=".55"/><path d="M50 22v24" opacity=".35"/></g>'+
    '<path d="M57 34h7m-4-4l4 4-4 4" fill="none" stroke="#97A1B2" stroke-width="2"/><g fill="none" stroke-width="2"><circle cx="74" cy="25" r="4.5" stroke="var(--c-poum)"/><circle cx="87" cy="25" r="4.5" stroke="var(--c-poum)"/><circle cx="80.500" cy="43" r="4.5" stroke="var(--c-tchak)"/><circle cx="93" cy="43" r="4.5" stroke="var(--c-tchak)"/></g></svg>';
  return '<svg class="gm-art" viewBox="0 0 112 68" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+
    '<path d="M46 64l5-16h16l5 16z" fill="var(--c-tchak)"/><path d="M38 44l4-11h12l-1 11z" fill="var(--c-poum)"/><path d="M60 29l-1-8h8l3 8z" fill="var(--c-tchak)"/><path d="M48 18l1-5h6v5z" fill="var(--c-poum)"/>'+
    '<path d="M59 53q-8-26-11-20" fill="none" stroke="#fff" stroke-dasharray="2 3"/><circle cx="59" cy="42" r="6" fill="#fff"/></svg>';
}
/* Playlists : une liste de chants (chants libres ou importés), joués l'un après l'autre. Le bilan de
   chaque chant propose le suivant, sur la page comme dans le casque. Gardées sur cet appareil. */
const PL_KEY='poumtchak.playlists';
let gmPls=[];
try{const v=JSON.parse(localStorage.getItem(PL_KEY)||'[]');if(Array.isArray(v))gmPls=v.filter(p=>p&&p.id&&Array.isArray(p.items)).map(p=>({id:String(p.id),name:String(p.name||'Playlist').slice(0,60),items:p.items.filter(x=>typeof x==='string')}));}catch(e){}
gm.pl=null;gm.plSel=gmPls[0]?gmPls[0].id:null;
const plsSave=()=>{try{localStorage.setItem(PL_KEY,JSON.stringify(gmPls));}catch(e){}};
const plsGet=id=>gmPls.find(p=>p.id===id)||null;
/* les chants encore là (un chant retiré de l'appareil est sauté) */
const plsItems=pl=>{if(!pl)return [];const ok=new Set(gmAllSongs().map(x=>'chant:'+x.id));return pl.items.filter(x=>ok.has(x));};
const plsTitle=id=>{const s=gmAllSongs().find(x=>'chant:'+x.id===id);return s?s.title:'';};
function plsNew(){const pl={id:'pl'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:'Playlist '+(gmPls.length+1),items:[]};gmPls.push(pl);plsSave();return pl;}
/* lancer une playlist : on se place sur son premier chant */
function plsStart(id,i=0){const L=plsItems(plsGet(id));if(!L.length)return false;i=Math.max(0,Math.min(L.length-1,i|0));gm.pl={id,i,done:false};gm.rh=L[i];gmSave();return true;}
/* la playlist en cours ; choisir un autre chant à la main la quitte */
function plsCur(){if(!gm.pl)return null;const pl=plsGet(gm.pl.id),L=plsItems(pl);if(!pl||L[gm.pl.i]!==gm.rh){gm.pl=null;return null;}return {pl,L,i:gm.pl.i};}
function plsNext(){const c=plsCur();return c&&c.i+1<c.L.length?c.L[c.i+1]:null;}
/* Précédent / suivant sans limite : après le dernier chant on revient au premier, avant le premier on va au dernier. */
function plsAt(d){const c=plsCur();if(!c||c.L.length<2)return null;return (c.i+d+c.L.length*8)%c.L.length;}
function plsBack(){const c=plsCur(),j=plsAt(-1);if(!c||j==null)return false;gm.pl.i=j;gm.pl.done=false;gm.rh=c.L[j];gmSave();gmRender();return true;}
function plsAdvance(){const c=plsCur(),j=plsAt(1);if(!c||j==null)return false;gm.pl.i=j;gm.pl.done=false;gm.rh=c.L[j];gmSave();gmRender();return true;}
const plsEsc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function plsEdit(id,focus){
  const pl=plsGet(id);if(!pl)return;
  const songs=gmAllSongs().map(x=>({id:'chant:'+x.id,label:x.title})),name=x=>{const s=songs.find(y=>y.id===x);return s?s.label:'(chant retiré de l\'appareil)';};
  let h='<button type="button" class="ib pr-x" id="plX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec"><h3>Playlist</h3><label class="lab" for="plName">Nom</label><input type="text" id="plName" maxlength="60" autocomplete="off" style="width:100%" value="'+plsEsc(pl.name)+'">';
  h+=pl.items.length?'<ol class="pl-list" id="plList">'+pl.items.map((x,i)=>'<li><span>'+plsEsc(name(x))+'</span>'+
    '<button type="button" class="ib" data-a="up" data-i="'+i+'" aria-label="Monter"'+(i?'':' disabled')+'>↑</button>'+
    '<button type="button" class="ib" data-a="down" data-i="'+i+'" aria-label="Descendre"'+(i<pl.items.length-1?'':' disabled')+'>↓</button>'+
    '<button type="button" class="ib" data-a="del" data-i="'+i+'" aria-label="Retirer de la playlist">✕</button></li>').join('')+'</ol>':'<p class="hint">Aucun chant pour l\'instant : ajoute-les dans l\'ordre où tu veux les jouer.</p>';
  h+='<label class="lab" for="plAdd">Ajouter un chant</label>'+(songs.length>6?'<input type="search" id="plQ" placeholder="Chercher un chant…" autocomplete="off" aria-label="Chercher un chant à ajouter" style="width:100%;margin:0 0 6px">':'')+'<select class="sm" id="plAdd" style="width:100%"><option value="">Choisis un chant…</option>'+songs.map(s=>'<option value="'+plsEsc(s.id)+'">'+plsEsc(s.label)+'</option>').join('')+'</select></div>';
  h+='<div class="row pr-btns"><button type="button" class="btn" id="plOk">C\'est prêt</button><button type="button" class="btn ghost" id="plDel">Supprimer la playlist</button></div>';
  sheetOpen(h);
  if(focus)setTimeout(()=>{const f=$(focus);if(f)f.focus({preventScroll:true});},80);
  const done=()=>{sheetClose();gmRender();};
  $('#plX').addEventListener('click',done);$('#plOk').addEventListener('click',done);
  $('#plName').addEventListener('input',e=>{pl.name=e.target.value.trim().slice(0,60)||'Playlist';plsSave();});
  if($('#plQ'))$('#plQ').addEventListener('input',e=>{
    const f=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),ws=f(e.target.value).split(/\s+/).filter(Boolean),sel=$('#plAdd');
    const L=songs.filter(x=>ws.every(w=>f(x.label).includes(w)));
    sel.innerHTML='<option value="">'+(L.length?'Choisis un chant ('+L.length+')…':'Aucun chant trouvé')+'</option>'+L.map(s=>'<option value="'+plsEsc(s.id)+'">'+plsEsc(s.label)+'</option>').join('');
  });
  $('#plAdd').addEventListener('change',e=>{if(!e.target.value)return;pl.items.push(e.target.value);plsSave();plsEdit(id,'#plAdd');});
  if($('#plList'))$('#plList').addEventListener('click',e=>{
    const b=e.target.closest('[data-a]');if(!b)return;
    const i=+b.dataset.i,a=b.dataset.a,j=a==='up'?i-1:i+1;
    if(a==='del')pl.items.splice(i,1);else if(j>=0&&j<pl.items.length)[pl.items[i],pl.items[j]]=[pl.items[j],pl.items[i]];
    plsSave();plsEdit(id,a==='del'?'#plAdd':'#plList [data-a="'+a+'"][data-i="'+(a==='del'?i:j)+'"]');
  });
  $('#plDel').addEventListener('click',()=>{
    const b=$('#plDel');
    if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Sûr ? Touche encore pour supprimer';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Supprimer la playlist';}},4000);return;}
    gmPls=gmPls.filter(p=>p.id!==id);plsSave();if(gm.pl&&gm.pl.id===id)gm.pl=null;if(gm.plSel===id)gm.plSel=gmPls[0]?gmPls[0].id:null;done();
  });
}
function gmRender(){
  gmExoViewMark();
  $('#gmGames').innerHTML=Object.entries(GM_INFO).filter(([id])=>id!=='vr').map(([id,g])=>{
    const best=pr.s.reduce((b,x)=>x.g==='jeux'&&x.game===id&&!x.lent&&x.score>b?x.score:b,0);
    /* une partie perdue (ou ralentie) compte quand même : on ne dit pas « pas encore joué » */
    const nP=pr.s.filter(x=>x.g==='jeux'&&x.game===id).length;
    const rec=best?'Record : '+best:nP?'Joué '+nP+' fois · pas encore de points':'Pas encore joué';
    return '<button type="button" class="gm-game" data-v="'+id+'" aria-pressed="'+(gm.game===id)+'">'+gmArt(id)+'<b>'+g.name+'</b><span>'+g.txt+'</span><small>'+rec+'</small></button>';
  }).join('');
  const rh=$('#gmRh');rh.textContent='';
  const chip=(host,id,label)=>{const b=el('button','chip',label);b.type='button';b.dataset.v=id;b.title=label;b.setAttribute('aria-pressed',String(gm.rh===id));host.appendChild(b);};
  [...PATTERNS.map(p=>({id:p.id,label:p.label})),{id:'mine',label:'Mon rythme'},...gmGrvList(),...exoSaved().map(e=>({id:'exo:'+e.name,label:'Prof : '+e.name}))].forEach(p=>chip(rh,p.id,p.label));
  const ch=$('#gmCh');ch.textContent='';ch.hidden=!gm.songs.length;
  $('#lab-gmCh').textContent=gm.songs.length?'Mes chants':'Mes chants (aucun pour l\'instant)';
  const q=($('#gmChQ').value||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const fold=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const nPerso=gm.songs.filter(gmIsPerso).length;if(!nPerso)gm.chPerso=false;
  const fp=$('#gmChPerso');fp.hidden=!nPerso;fp.setAttribute('aria-pressed',String(!!gm.chPerso));fp.textContent='Mes enregistrements · '+nPerso;
  const shown=gm.songs.filter(x=>(!q||fold(x.title).includes(q))&&(!gm.chPerso||gmIsPerso(x)));
  shown.forEach(x=>{chip(ch,'chant:'+x.id,x.title);if(gmIsPerso(x)){const b=ch.lastChild,d=gmCulte(x);b.appendChild(el('span','gm-badge','Mon culte'));b.title=x.title+' · mon culte'+(d?' du '+d:'');}});
  $('#gmChQ').hidden=!gm.songs.length;$('#gmDelAll').hidden=!gm.songs.length;
  const cn=$('#gmChN');cn.hidden=!gm.songs.length;
  cn.textContent=gm.chPerso?(shown.length?shown.length+' enregistrement'+(shown.length>1?'s':'')+' sur '+gm.songs.length+' chants':'Aucun de tes enregistrements ne correspond à « '+q+' ».'):q?(shown.length?shown.length+' sur '+gm.songs.length+' chants':'Aucun chant ne correspond à « '+q+' ».'):gm.songs.length+' chant'+(gm.songs.length>1?'s':'')+' importé'+(gm.songs.length>1?'s':'');
  const pls=$('#gmPl');pls.textContent='';
  if(!plsGet(gm.plSel))gm.plSel=gmPls[0]?gmPls[0].id:null;
  gmPls.forEach(p=>{const n=plsItems(p).length,b=el('button','chip',p.name+' · '+n+' chant'+(n>1?'s':''));b.type='button';b.dataset.v=p.id;b.title=p.name;b.setAttribute('aria-pressed',String(gm.plSel===p.id));pls.appendChild(b);});
  pls.hidden=!gmPls.length;
  const psel=plsGet(gm.plSel),pc=plsCur();
  $('#gmPlEdit').hidden=!psel;$('#gmPlGo').hidden=!psel||!plsItems(psel).length;
  /* les chants de la playlist choisie : on touche celui qu'on veut jouer (comme dans le casque) */
  const ps=$('#gmPlSongs');ps.textContent='';const PL=psel?plsItems(psel):[];ps.hidden=!PL.length;
  PL.forEach((id,i)=>{const b=el('button','gm-plsong');b.type='button';b.dataset.i=i;const on=!!(pc&&pc.pl.id===psel.id&&pc.i===i);b.setAttribute('aria-pressed',String(on));b.innerHTML='<b>'+(i+1)+'</b> '+plsEsc(plsTitle(id));ps.appendChild(b);});
  $('#gmPlHint').textContent=pc?'En cours : '+pc.pl.name+', chant '+(pc.i+1)+' sur '+pc.L.length+' · '+plsTitle(gm.rh)+'.':gmPls.length?'Choisis une playlist, puis « Jouer la playlist » : à la fin de chaque chant, le bilan propose le suivant.':'Pour enchaîner plusieurs chants : crée une playlist et mets-y tes chants dans l\'ordre.';
  const fr=$('#gmFree');
  if(!fr.options.length){
    const o0=el('option',null,'Choisis un chant…');o0.value='';fr.appendChild(o0);
    FREE_SONGS.forEach(x=>{const o=el('option',null,x.title+' · '+Math.round(x.bpm)+' BPM');o.value='chant:'+x.id;fr.appendChild(o);});
  }
  fr.value=FREE_SONGS.some(x=>'chant:'+x.id===gm.rh)?gm.rh:'';
  const lv=$('#gmLv');lv.textContent='';
  Object.entries(GM_LEVELS).forEach(([id,label])=>{const b=el('button',null,label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.lvl===id));lv.appendChild(b);});
  $('#gmBpm').textContent=gm.bpm+' BPM';
  [['#gmSlowS',GM_SLOW_SENS,'slowSens',t=>t.l],['#gmThinS',GM_THIN_SENS,'thinSens',t=>t.l],['#gmThinM',GM_THIN_MAX,'thinMax',t=>t]].forEach(([q,M,k,lab])=>{const w=$(q);w.textContent='';Object.entries(M).forEach(([id,t])=>{const b=el('button','chip',lab(t));b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(String(gm[k])===id));w.appendChild(b);});});
  const tl=$('#gmTol');tl.textContent='';
  Object.entries(GM_TOL).forEach(([id,t])=>{const b=el('button',null,t.label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.tol===id));tl.appendChild(b);});
  $('#gmTolHint').textContent=GM_TOL_HINT[gm.tol];
  const lm=$('#gmLanes');lm.textContent='';
  Object.entries(GM_LANES_MODES).forEach(([id,t])=>{const b=el('button',null,t);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.lanesMode===id));lm.appendChild(b);});
  $('#gmLanesHint').textContent=GM_LANES_HINT[gm.lanesMode]+(gm.lanesMode==='auto'?(gmWide()?' Batterie branchée : 8 couloirs.':' Pas de batterie : 4 couloirs.'):'');
  $('#gmLanesRow').hidden=gm.game!=='couloirs';
  {const sg=gmCurSong(),mm=$('#gmMem');$('#gmMemRow').hidden=gm.game!=='couloirs'||!sg;mm.textContent='';
   Object.entries(GM_MEM).forEach(([id,t])=>{const b=el('button',null,t);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.mem===id));mm.appendChild(b);});
   $('#gmMemHint').textContent=GM_MEM_HINT[gm.mem]+(sg&&gm.mem==='efface'?' Pour ce chant : étape '+gmMemStepOf(sg.id)+' sur 4.':'');}
  $('#gmCtlRow').hidden=gm.game!=='rebonds';
  const ctl=$('#gmCtl');ctl.textContent='';
  Object.entries(GM_CTL).forEach(([id,label])=>{const b=el('button',null,label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.ctl===id));ctl.appendChild(b);});
  $('#gmCtlHint').textContent=GM_CTL_HINT[gm.ctl];
  $('#gmTwoBtn').hidden=gm.ctl!=='glisser';$('#gmTwoBtn').setAttribute('aria-pressed',String(gm.two));
  $('#gmTwoHint').hidden=!(gm.two&&gm.ctl==='glisser');
  const lvH=gm.game==='orbite'?GM_LV_ORBIT:gm.game==='ecoute'?GM_LV_ECHO:null;
  $('#gmLvHint').hidden=!lvH;$('#gmLvHint').textContent=lvH?lvH[gm.lvl]:'';
  $('#gmHow').textContent='Comment jouer à '+GM_INFO[gm.game].name;
  $('#gmGameTxt').textContent=GM_INFO[gm.game].txt;
  const sumSong=gmCurSong(),sumP=PATTERNS.find(x=>x.id===gm.rh);
  $('#gmSum').textContent=[GM_INFO[gm.game].name,sumSong?sumSong.title:gmRhLabel(gm.rh),GM_LV_TXT[gm.lvl]].filter(Boolean).join(' · ');
  $('#gmPickT').textContent=GM_INFO[gm.game].name;
  $('#gmPickS').textContent=[sumSong?sumSong.title:gmRhLabel(gm.rh),GM_LV_TXT[gm.lvl]].filter(Boolean).join(' · ');
  $('#gmClickRow').hidden=gm.game!=='ecoute';
  $('#gmEPRow').hidden=gm.game!=='ecoute';
  $('#gmELenRow').hidden=gm.game!=='ecoute';
  const el2=$('#gmELen');el2.textContent='';
  [[1,'1 mesure'],[2,'2 mesures'],[4,'4 mesures']].forEach(([v,l])=>{const b=el('button',null,l);b.type='button';b.dataset.v=String(v);b.setAttribute('aria-pressed',String(gm.eLen===v));el2.appendChild(b);});
  if(gm.game==='ecoute'){const o=Object.assign({},gmEPref());$('#gmEPBox').innerHTML=gmEPRows(o);$('#gmEPHint').textContent=GM_EPREF_HINT;gmEPWire($('#gmEPBox'),o,()=>gmEPSave(o));}
  const clk=$('#gmClick');clk.textContent='';
  Object.entries(GM_CLICK).forEach(([id,label])=>{const b=el('button',null,label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.click===id));clk.appendChild(b);});
  $('#gmClickHint').textContent=GM_CLICK_HINT[gm.click];
  $('#gmEchoSongRow').hidden=!(gm.game==='ecoute'&&gmCurSong());
  const es=$('#gmEchoSong');es.textContent='';
  Object.entries(GM_ECHO_SONG).forEach(([id,label])=>{const b=el('button',null,label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(gm.echoSong===id));es.appendChild(b);});
  $('#gmEchoSongHint').textContent=GM_ECHO_SONG_HINT[gm.echoSong];
  const ck=gm.rh==='mine'&&!gmMyGroove()?null:gmCkGet(gmCkKey());
  $('#gmResume').hidden=!ck;
  if(ck)$('#gmResume').textContent='Reprendre à la '+gmCkLabel(ck)+' · '+ck.sc.pts+' points';
  $('#gmGo').textContent=ck?'Recommencer du début':'Jouer';
  $('#gmGo').classList.toggle('ghost',!!ck);
  ['#gmSlowBtn','#lpSlowBtn'].forEach(q=>$(q).setAttribute('aria-pressed',String(gm.slow)));
  $('#gmThinBtn').setAttribute('aria-pressed',String(gm.thin));
  [['#gmWords','words'],['#gmKitMap','kitMap'],['#gmAutoCal','autoCal'],['#gmPopAt','popAt'],['#gmAmbi','ambi']].forEach(([q,k])=>[...$(q).children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===gm[k]))));
  plsNavRender();
  $('#gmHHBtn').setAttribute('aria-pressed',String(gm.hhOn));
  $('#gmHHHint').textContent=gm.ctl==='frappe'?'Le charley se joue en mode Glisser ou Incliner : une main (ou le téléphone) dirige la balle, l\'autre frappe le charley.':
    'Une main dirige la balle, l\'autre frappe le pad du charley, sur chaque temps (Peu) ou chaque croche (Moyen, Beaucoup)'+(gm.ctl==='incliner'?' : en mode Incliner, tape n\'importe où.':'. Pour le déplacer : garde le doigt dessus une demi-seconde, puis glisse. Au clavier : barre d\'espace.');
  lpRender();
  const song=gmCurSong();
  $('#gmTempoRow').hidden=!!song;$('#gmDel').hidden=!song||!!song.free;
  const best=gmBest(gmKey());
  $('#gmMsg').textContent=gm.rh==='mine'&&!gmMyGroove()?'Écris d\'abord un rythme dans la grille de la rubrique Rythme.':(song?'Tempo du chant : '+Math.round(song.bpm)+' BPM. ':'')+(best?'Record sur ce choix : '+best+' points.':'');
  if(gm.whyMsg)$('#gmMsg').textContent=gm.whyMsg+' '+$('#gmMsg').textContent;
  $('#gmMsg').className='msg';
}
$('#gmGames').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.game=b.dataset.v;gmSave();gmRender();});
$('#gmFree').addEventListener('change',e=>{if(e.target.value){gm.rh=e.target.value;gmSave();gmRender();}});
/* choisir un rythme : un rythme intégré qui a son tempo (Hosanna…) le règle aussi */
function gmSetRh(id){gm.rh=id;const p=PATTERNS.find(x=>x.id===id);if(p&&p.bpm)gm.bpm=p.bpm;}
['#gmRh','#gmCh'].forEach(q=>$(q).addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gmSetRh(b.dataset.v);gmSave();gmRender();}));
$('#gmPl').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.plSel=b.dataset.v;gmRender();});
$('#gmPlNew').addEventListener('click',()=>{const p=plsNew();gm.plSel=p.id;gmRender();plsEdit(p.id,'#plName');});
$('#gmPlEdit').addEventListener('click',()=>plsEdit(gm.plSel));
$('#gmPlSongs').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||!gm.plSel)return;if(plsStart(gm.plSel,+b.dataset.i))gmRender();});
$('#gmPlGo').addEventListener('click',()=>{if(plsStart(gm.plSel)){gmRender();gmLaunch(null);}});
$('#gmLv').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.lvl=b.dataset.v;gmSave();gmRender();});
[['#gmSlowS','slowSens'],['#gmThinS','thinSens'],['#gmThinM','thinMax']].forEach(([q,k])=>$(q).addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm[k]=k==='thinMax'?+b.dataset.v:b.dataset.v;gmSave();gmRender();}));
$('#gmLanes').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.lanesMode=b.dataset.v;gmSave();gmRender();});
$('#gmMem').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.mem=b.dataset.v;gmSave();gmRender();});
$('#gmTol').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.tol=b.dataset.v;gmSave();gmRender();});
$('#gmTwoBtn').addEventListener('click',()=>{gm.two=!gm.two;gmSave();gmRender();});
$('#gmHHBtn').addEventListener('click',()=>{gm.hhOn=!gm.hhOn;gmSave();gmRender();});
['#gmSlowBtn','#lpSlowBtn'].forEach(q=>$(q).addEventListener('click',()=>{gm.slow=!gm.slow;gmSave();gmRender();}));
$('#gmThinBtn').addEventListener('click',()=>{gm.thin=!gm.thin;gmSave();gmRender();});
[['#gmWords','words'],['#gmKitMap','kitMap'],['#gmAutoCal','autoCal'],['#gmPopAt','popAt'],['#gmAmbi','ambi']].forEach(([q,k])=>$(q).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;gm[k]=b.dataset.v;gmSave();gmRender();if(k==='words')padNames();if(k==='ambi'&&gm.ambi==='sons'){ensureAudio();gmCheer(1);}}));
/* Playlist : où on en est, et passer au chant d'avant ou d'après. */
function plsGo(d){const c=plsCur(),j=plsAt(d);if(!c||j==null)return false;gm.pl.i=j;gm.pl.done=false;gm.rh=c.L[j];gmSave();gmRender();return true;}
function plsNavRender(){
  const c=plsCur(),nav=$('#gmPlNav');nav.hidden=!c;if(!c)return;
  $('#gmPlPos').innerHTML='Chant '+(c.i+1)+' sur '+c.L.length+'<small>'+plsEsc(c.pl.name)+' · '+plsEsc(plsTitle(c.L[c.i]))+'</small>';
  $('#gmPlPrev').disabled=c.L.length<2;$('#gmPlNext').disabled=c.L.length<2;
  /* la liste des chants : on choisit directement celui qu'on veut jouer */
  const sel=$('#gmPlPick');sel.textContent='';
  c.L.forEach((id,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(i+1)+'. '+plsTitle(id);sel.appendChild(o);});
  sel.value=String(c.i);
}
$('#gmPlPick').addEventListener('change',e=>{const c=plsCur(),j=+e.target.value;if(!c||!(j>=0&&j<c.L.length))return;gm.pl.i=j;gm.pl.done=false;gm.rh=c.L[j];gmSave();gmRender();});
$('#gmPlPrev').addEventListener('click',()=>plsGo(-1));
$('#gmPlNext').addEventListener('click',()=>plsGo(1));
$('#gmPlLive').addEventListener('click',()=>{gmHalt();if(plsGo(1))gmLaunch(null);});
$('#gmPlBack').addEventListener('click',()=>{gmHalt();if(plsGo(-1))gmLaunch(null);});
$('#gmELen').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.eLen=+b.dataset.v;gmSave();gmRender();});
$('#gmEchoSong').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.echoSong=b.dataset.v;gmSave();gmRender();});
$('#gmClick').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.click=b.dataset.v;gmSave();gmRender();});
/* iPhone : le capteur demande une permission, qui ne peut partir que d'un toucher. */
async function gmTiltAsk(){
  const D=window.DeviceOrientationEvent;
  if(!D)return false;
  if(D.requestPermission){try{return await D.requestPermission()==='granted';}catch(e){return false;}}
  return true;
}
$('#gmCtl').addEventListener('click',async e=>{
  const b=e.target.closest('[data-v]');if(!b)return;
  if(b.dataset.v==='incliner'){
    gm.tiltOk=await gmTiltAsk();
    if(!gm.tiltOk){$('#gmMsg').textContent='Le capteur d\'inclinaison n\'est pas disponible ou a été refusé : garde « Glisser ».';return;}
  }
  gm.ctl=b.dataset.v;gmSave();gmRender();
});
window.addEventListener('deviceorientation',e=>{
  if(!gm.on||!gmSteers()||gm.ctl!=='incliner'||e.gamma==null)return;
  if(gm.tilt0==null)gm.tilt0=e.gamma;
  gm.tiltSeen=true;
  gm.sx=Math.max(-1,Math.min(1,(e.gamma-gm.tilt0)/16));
});
const gmSetBpm=v=>{gm.bpm=Math.max(40,Math.min(220,v));gmSave();gmRender();};
$('#gmDown').addEventListener('click',()=>gmSetBpm(gm.bpm-5));
$('#gmUp').addEventListener('click',()=>gmSetBpm(gm.bpm+5));
/* ---------- Relais de la batterie (Réglages › Batterie branchée sur un autre appareil) ----------
   Le Meta Quest coupe tout son son dès qu'un appareil est branché sur sa prise USB-C. La batterie reste donc
   branchée sur l'ordinateur : Poum Tchak y lit le MIDI (« Partager ma batterie ») et envoie chaque coup au
   casque (« Relier », avec le code), en direct par le Wi-Fi de la maison (WebRTC, bibliothèque PeerJS).
   Le service gratuit de PeerJS ne sert qu'à se trouver au départ ; les coups ne passent pas par lui.
   Dans le casque, le relais est une entrée MIDI de plus : tout le reste de l'appli marche comme avec un câble. */
function rlSay(t){const m=$('#rlMsg');if(m)m.textContent=t;}
function rlMark(){
  $('#rlShare').setAttribute('aria-pressed',String(rl.role==='send'));
  $('#rlShare').textContent=rl.role==='send'?'Arrêter le partage':'Partager ma batterie';
  $('#rlJoin').setAttribute('aria-pressed',String(rl.role==='recv'));
  $('#rlJoin').textContent=rl.role==='recv'?'Délier':'Relier';
}
let rlLib=null;
function rlLoad(){
  if(window.peerjs)return Promise.resolve(window.peerjs);
  return rlLib||(rlLib=new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='relais/peerjs.min.js';sc.onload=()=>ok(window.peerjs);sc.onerror=()=>{rlLib=null;ko(new Error('chargement'));};document.head.appendChild(sc);}));
}
function rlStop(){
  clearTimeout(rl.retry);rl.retry=0;
  const was=rl.role;rl.role=null;
  try{rl.conn&&rl.conn.close();}catch(e){}try{rl.peer&&rl.peer.destroy();}catch(e){}
  rl.peer=null;rl.conn=null;rl.conns=[];
  if(was)midiBind();rlMark();if(typeof acMidiSync==='function')acMidiSync();
}
/* Ordinateur : la batterie est ici, on la partage sous un code (le même d'une fois sur l'autre) */
async function rlShare(){
  if(rl.role==='send'){rlStop();localStorage.removeItem(RL_SHARE);rlSay('Partage arrêté.');return;}
  rlStop();
  if(!gm.midi)await midiAll(()=>{});
  if(!gm.midi){rlSay('Allume d\'abord « Ma batterie électronique » : il faut une batterie branchée sur cet appareil, dans Chrome.');return;}
  let code=localStorage.getItem(RL_SHARE);if(!/^\d{6}$/.test(code||''))code=String(Math.floor(100000+Math.random()*900000));
  rlSay('Préparation du partage…');
  let P;try{P=await rlLoad();}catch(e){rlSay('Le relais n\'a pas pu se charger : vérifie le réseau.');return;}
  rl.role='send';rl.code=code;rl.conns=[];rlMark();midiBind();
  const peer=new P.Peer(RL_PRE+code);rl.peer=peer;
  peer.on('open',()=>{localStorage.setItem(RL_SHARE,code);rlSay('Code : '+code+' · dans le casque : Réglages › Relier, avec ce code. Laisse cette page ouverte.');});
  peer.on('connection',c=>{
    c.on('open',()=>{rl.conns.push(c);rl.conn=c;rlSay('Code : '+code+' · casque relié ✓ Tes coups partent vers lui.');});
    c.on('close',()=>{rl.conns=rl.conns.filter(x=>x!==c);if(rl.role==='send')rlSay('Code : '+code+' · '+(rl.conns.length?'casque relié ✓':'en attente du casque…'));});
  });
  peer.on('error',e=>{
    if(e&&e.type==='unavailable-id'){rlSay('Ce code est encore pris, un instant…');rlStop();rl.retry=setTimeout(rlShare,4000);return;}
    rlSay('Relais : '+(e&&e.type==='network'?'pas de réseau':'erreur ('+(e&&e.type||'?')+')')+'.');
  });
}
function rlSend(e){
  const d=e.data;if(!d||d.length>3||!rl.conns||!rl.conns.length)return;
  const a=[...d];for(const c of rl.conns){try{c.send(a);}catch(err){}}
  rl.n++;
}
/* Casque (ou tout autre appareil) : on reçoit la batterie de l'ordinateur */
async function rlJoin(code,auto){
  if(rl.role==='recv'&&!auto){rlStop();localStorage.removeItem(RL_CODE);rlSay('Délié.');return;}
  code=String(code||'').replace(/\D/g,'');
  if(code.length!==6){rlSay('Tape le code à 6 chiffres affiché sur l\'ordinateur.');return;}
  rlStop();rlSay('Connexion à l\'ordinateur…');
  let P;try{P=await rlLoad();}catch(e){rlSay('Le relais n\'a pas pu se charger : vérifie le réseau.');return;}
  rl.role='recv';rl.code=code;rlMark();
  const peer=new P.Peer();rl.peer=peer;
  const again=why=>{if(rl.role!=='recv'||rl.peer!==peer)return;rlSay(why+' · nouvel essai dans 5 s…');clearTimeout(rl.retry);rl.retry=setTimeout(()=>{if(rl.role==='recv'&&rl.peer===peer)rlJoin(code,true);},5000);};
  peer.on('open',()=>{
    const c=peer.connect(RL_PRE+code,{serialization:'json'});
    c.on('open',()=>{
      rl.conn=c;localStorage.setItem(RL_CODE,code);
      if(!gm.midi){gm.midi=true;mn.midi=true;}
      midiBind();midiMark();
      rlSay('Relié à la batterie de l\'ordinateur ✓ Frappe un pad pour essayer.');
    });
    c.on('data',d=>{
      if(!Array.isArray(d)||!rl.input.onmidimessage)return;rl.n++;
      rl.input.onmidimessage({data:new Uint8Array(d),timeStamp:performance.now()});
    });
    c.on('close',()=>{rl.conn=null;midiBind();again('Ordinateur déconnecté');});
  });
  peer.on('error',e=>again(e&&e.type==='peer-unavailable'?'Ordinateur introuvable : le partage est-il lancé, avec ce code ?':'Relais : '+(e&&e.type||'erreur')));
}
$('#rlShare').addEventListener('click',()=>rlShare());
$('#rlJoin').addEventListener('click',()=>rlJoin($('#rlCode').value));
$('#rlCode').addEventListener('keydown',e=>{if(e.key==='Enter')rlJoin($('#rlCode').value);});
/* on retrouve le relais au lancement suivant, sans retaper le code */
{const c=localStorage.getItem(RL_CODE);if(/^\d{6}$/.test(c||'')){$('#rlCode').value=c;setTimeout(()=>rlJoin(c,true),300);}}
/* Un seul interrupteur MIDI pour toute l'appli : Jeux, Boucle, Mains et Réglages allument et éteignent la même chose. */
const midiBtns=()=>['#gmMidi','#lpMidi','#mnMidi','#rgMidi'];
function midiMark(){midiBtns().forEach(q=>{const b=$(q);if(b)b.setAttribute('aria-pressed',String(gm.midi));});midiNoDev();acMidiSync();}
async function midiAll(say){
  bd.manual=Date.now(); /* branchée à la main : pas de bandeau par-dessus ce qu'on est en train de faire */
  if(gm.midi){gm.midi=false;mn.midi=false;midiBind();midiMark();say('Batterie électronique coupée.');return;}
  if(rl.role==='recv'&&rl.conn&&!navigator.requestMIDIAccess){gm.midi=true;mn.midi=true;midiBind();midiMark();say('Batterie électronique : '+rl.input.name+' ✓');return;}
  if(!navigator.requestMIDIAccess){say('Pas de MIDI dans ce navigateur. Sur iPhone : « Web MIDI Browser » ; sinon Chrome (Android, ordinateur).');return;}
  /* tout de suite un retour : le navigateur peut afficher sa demande d'autorisation et attendre la réponse */
  say('Recherche de ta batterie électronique… Si le navigateur demande l\'autorisation (appareils MIDI), accepte.');
  try{if(!midiAcc){midiAcc=await navigator.requestMIDIAccess({sysex:false});midiAcc.onstatechange=()=>{midiBind();midiNoDev();};}}
  catch(err){say('Le navigateur a refusé l\'accès à la batterie électronique (MIDI). Autorise « Appareils MIDI » pour ce site (icône à gauche de l\'adresse), puis réessaie.');prToastTxt('Batterie électronique : accès refusé par le navigateur');return;}
  gm.midi=true;mn.midi=true;midiBind();midiMark();
  const ins=midiInputs();
  if(ins.length){say('Batterie électronique : '+ins.map(i=>i.name||'batterie').join(', ')+' ✓');prToastTxt('Batterie reconnue : '+ins.map(i=>i.name||'batterie').join(', ')+' ✓');}
  else{say('Aucune batterie électronique détectée. Branche-la avec un câble USB (à l\'ordinateur ou au téléphone) et allume-la : elle sera reconnue toute seule. En attendant, tu joues au clavier ou à l\'écran.');prToastTxt('Aucune batterie électronique détectée : branche-la (câble USB), elle sera reconnue toute seule.');}
}
const gmMidiToggle=midiAll;
/* un petit message en bas de l'écran (le même que pour les points gagnés) */
function prToastTxt(t){const b=$('#prToast');if(!b)return;b.innerHTML='';b.appendChild(el('span',null,t));b.hidden=false;b.classList.remove('in');void b.offsetWidth;b.classList.add('in');clearTimeout(prToastT);prToastT=setTimeout(()=>{b.hidden=true;},5200);}
/* batterie allumée mais débranchée : on le dit sur les boutons */
function midiNoDev(){const n=gm.midi&&!midiInputs().length;midiBtns().forEach(q=>{const b=$(q);if(b)b.classList.toggle('nodev',n);});}
/* Accueil : la carte « batterie électronique » (donne envie de brancher, puis test des pads en direct) */
const AC_PADS=[['poum','Grosse caisse'],['tchak','Caisse claire'],['tss','Charley'],['tchaa','Charley ouvert'],['tim','Tom aigu'],['doum','Tom médium'],['toum','Tom basse'],['psch','Cymbale'],['ding','Ride'],['pchi','Splash']];
const acPadsEl=$('#acMidiPads');
AC_PADS.forEach(([id,nm])=>{const c=document.createElement('span');c.className='ac-midi-pad';c.dataset.id=id;c.textContent=nm;acPadsEl.appendChild(c);});
function acMidiSync(){
  const on=!!gm.midi;
  $('#acMidiLive').hidden=!on;$('#acMidiBtn').setAttribute('aria-pressed',String(on));
  $('#acMidiBtn').textContent=on?'Couper la batterie':'Brancher ma batterie';
  $('#acMidi').classList.toggle('on',on);
  if(on){const n=midiInputs().map(i=>i.name||'batterie');$('#acMidiHit').textContent=n.length?'Batterie reconnue : '+n.join(', ')+' ✓ Frappe tes pads, chacun s\'allume ici.':'Branche ta batterie avec un câble USB, puis frappe un pad.';}
}
const acHitT={};
function acMidiHit(e){
  const [st,nt,v]=e.data;if((st&0xf0)!==0x90||!v)return;
  const id=GM_DRUM[nt];if(!id)return;
  ensureAudio();lightIcons([id]);voice(id,ctx.currentTime,midiVel(v),GM_ZONE[nt]);
  const c=acPadsEl.querySelector('[data-id="'+id+'"]');
  if(c){c.classList.add('hit');clearTimeout(acHitT[id]);acHitT[id]=setTimeout(()=>c.classList.remove('hit'),180);}
  $('#acMidiVel').style.width=Math.round(100*v/127)+'%';
  $('#acMidiHit').textContent=(c?c.textContent:id)+' · force '+v+' sur 127'+(v>=110?' : bien appuyé !':v<40?' : tout doux':'');
}
function acMidiMsg(t){const m=$('#acMidiMsg');m.textContent=t||'';m.hidden=!t;}
$('#acMidiBtn').addEventListener('click',()=>{acMidiMsg('');midiAll(t=>{acMidiSync();if(!gm.midi){acMidiMsg(t);}else if(/refus|Pas de MIDI/.test(t))acMidiMsg(t);else acMidiMsg('');});});
if(!navigator.requestMIDIAccess)acMidiMsg('Ce navigateur ne sait pas parler à une batterie électronique. Sur iPhone, ouvre l\'appli dans « Web MIDI Browser » ; sur Android ou ordinateur, utilise Chrome.');
$('#gmMidi').addEventListener('click',()=>gmMidiToggle(t=>{$('#gmMsg').textContent=t;}));
$('#lpMidi').addEventListener('click',()=>gmMidiToggle(t=>{$('#lpMsg').textContent=t;}));
$('#rgMidi').addEventListener('click',()=>midiAll(t=>{$('#rgMidiMsg').textContent=t;}));
/* ---------- Ma vraie batterie : s'y mettre sans effort ----------
   Dès que la batterie électronique est branchée (ou qu'on frappe un pad), un bandeau propose un défi court sur un de
   ses chants. On le lance en frappant la caisse claire, sans toucher la souris ; la crash ferme le bandeau.
   Après une partie réussie à l'écran, « Rejouer sur ma vraie batterie » arme le même bandeau pour ce chant-là.
   Le navigateur ne relie la batterie tout seul qu'une fois l'autorisation MIDI donnée (au premier « Brancher ma batterie ») :
   poumtchak.midi.vu = une batterie a déjà été vue sur cet appareil. */
const BD_SEEN='poumtchak.midi.vu';
const bd={open:false,n:0,later:false,go:null,el:null,why:'',manual:0};
const bdCan=()=>!!navigator.requestMIDIAccess||(rl.role==='recv'&&!!rl.conn);
function bdSeen(ins){
  const n=ins.length;
  if(n){try{localStorage.setItem(BD_SEEN,'1');}catch(e){}}
  /* une batterie vient d'apparaître (branchée maintenant, ou trouvée à l'ouverture de l'appli) */
  if(n>bd.n&&!bd.later&&Date.now()-bd.manual>4000)setTimeout(()=>bdOffer('branchee'),400);
  if(!n&&bd.open&&!bd.go)bdRender();
  if(!n)bd.later=false; /* débranchée : la prochaine fois qu'on la branche, on repropose */
  bd.n=n;
  if(bd.open)bdRender();
}
function bdIdle(e){
  const [st,,v]=e.data;if((st&0xf0)!==0x90||!v)return;
  if(bd.open){bdPad(e);return;}
  if(!bd.later)bdOffer('frappe');
}
/* le défi du moment, le plus utile d'abord. Tout vient de cet appareil (ses parties, ses chants). */
function bdPick(){
  const songs=gmAllSongs(),by=id=>songs.find(x=>x.id===id),now=Date.now();
  const J=pr.s.filter(x=>x.g==='jeux'&&typeof x.rh==='string'&&x.rh.startsWith('chant:'));
  const full=(id,lvl)=>()=>{if(!['couloirs'].includes(gm.game))gm.game='couloirs';gm.rh='chant:'+id;gm.pl=null;if(lvl&&GM_LEVELS[lvl])gm.lvl=lvl;gmSave();gmLaunch(null);};
  /* 1. un chant réussi à l'écran ou en VR ces 14 derniers jours, pas encore rejoué sur la batterie depuis */
  for(let i=J.length-1;i>=0;i--){const x=J[i];
    if(now-(x.d||0)>14*864e5)break;
    if(x.src==='batterie'||!x.src||x.pct<80||x.lent)continue;
    const id=x.rh.slice(6),s=by(id);if(!s)continue;
    if(J.slice(i+1).some(y=>y.rh===x.rh&&y.src==='batterie'))continue;
    return {id,title:s.title,txt:'Tu l\'as réussi à '+x.pct+' % '+(x.src==='vr'?'en VR':'à l\'écran')+' : voyons ce que ça donne pour de vrai.',go:full(id,x.lvl)};
  }
  /* 2. le prochain culte, puis mes chants réguliers : le passage qui coince encore */
  if(typeof dmNext==='function'&&dmOk){
    for(const id of dmNext().concat(dmRegular())){const s=by(id);if(!s)continue;const st=dmStat(id);if(st.ready)continue;
      return {id,title:s.title,txt:st.a!=null?'Les mesures '+(st.a+1)+' à '+(st.z+1)+', celles qui coincent encore.':'Pas encore joué : on le découvre.',go:()=>dmGo(id)};}
  }
  /* 3. le dernier chant joué */
  const last=J[J.length-1],ls=last&&by(last.rh.slice(6));
  if(ls)return {id:ls.id,title:ls.title,txt:'Ton dernier chant ('+last.pct+' % la dernière fois).',go:full(ls.id,last.lvl)};
  /* 4. un chant libre pour s'échauffer */
  const f=FREE_SONGS[0];
  return {id:f.id,title:f.title,txt:'Un chant libre d\'une minute pour s\'échauffer.',go:full(f.id,null)};
}
const bdBusy=()=>kvMidi||state.playing||(typeof kvOpen!=='undefined'&&kvOpen)||(mn.midi&&state.tab==='mains')||cb.on||rt.on;
function bdOffer(why,o){
  if(gm.on||gm.vr||gm.busy||bd.open||document.hidden)return;
  if(!o&&bdBusy())return; /* on joue déjà avec la batterie (vue « Jouer sur l'écran », grille qui tourne, Mains…) */
  if(!$('#mnRes').hidden&&!o)return; /* un bilan est ouvert : on ne le cache pas */
  const p=o||bdPick();if(!p)return;
  bd.open=true;bd.why=why;bd.p=p;bd.go=null;
  if(!bd.el){bd.el=el('div','bd-bar');bd.el.id='bdBar';bd.el.setAttribute('role','dialog');bd.el.setAttribute('aria-label','Ma vraie batterie');document.body.appendChild(bd.el);}
  bd.el.hidden=false;bdRender();
  setTimeout(()=>{const b=$('#bdGo');if(b&&bd.open)b.focus({preventScroll:true});},60);
}
function bdRender(){
  if(!bd.el||!bd.open)return;
  const p=bd.p,ins=midiInputs(),nm=ins.length?ins.map(i=>i.name||'batterie').join(', '):'';
  const head=bd.why==='rejouer'?(ins.length?'Prêt sur ta batterie':'Branche ta batterie'):nm?'🥁 '+nm+' est branchée':'🥁 Ta batterie est là';
  const how=ins.length?'<b>Frappe la caisse claire</b> pour commencer · la crash pour fermer.':'Branche-la avec le câble USB : dès que tu frappes la caisse claire, la partie démarre.';
  bd.el.innerHTML='<p class="bd-h"></p><p class="bd-t"><b class="bd-song"></b> <span class="bd-why"></span></p><p class="bd-how">'+how+'</p><p class="bd-msg" id="bdMsg" hidden></p>'+
    '<div class="row"><button type="button" class="btn" id="bdGo">Commencer</button><button type="button" class="btn ghost" id="bdOther">Un autre chant</button><button type="button" class="btn ghost" id="bdNo">Plus tard</button></div>';
  bd.el.querySelector('.bd-h').textContent=head;
  bd.el.querySelector('.bd-song').textContent='« '+p.title+' »';
  bd.el.querySelector('.bd-why').textContent=p.txt;
  $('#bdGo').addEventListener('click',()=>bdStart(true));
  $('#bdNo').addEventListener('click',()=>{bd.later=true;bdClose();});
  $('#bdOther').addEventListener('click',()=>{bdClose();showTab('jeux');});
}
function bdClose(){bd.open=false;bd.go=null;if(bd.el)bd.el.hidden=true;}
function bdMsg(t){const m=$('#bdMsg');if(m){m.textContent=t;m.hidden=!t;}}
/* un coup de pad pendant que le bandeau est ouvert : caisse claire = go, crash/ride/splash = fermer */
function bdPad(e){
  const [st,nt,v]=e.data;if((st&0xf0)!==0x90||!v)return false;
  const id=GM_DRUM[nt];if(!id)return true;
  if(id==='tchak')bdStart(false);
  else if(id==='psch'||id==='pchi'||id==='ding'){bd.later=true;bdClose();}
  else bdMsg('C\'est la caisse claire qui lance la partie (la crash ferme).');
  return true;
}
function bdStart(clicked){
  /* le son ne peut démarrer qu'après un premier geste sur la page (règle des navigateurs ; une appli installée sur ordinateur en est dispensée) */
  const act=clicked||!navigator.userActivation||navigator.userActivation.hasBeenActive;
  if(!act){bdMsg('Ton navigateur attend un premier clic ou une touche sur la page avant de jouer du son : clique une fois n\'importe où, puis refrappe la caisse claire.');return;}
  ensureAudio();if(ctx&&ctx.state==='suspended')ctx.resume().catch(()=>{});
  if(!gm.midi){gm.midi=true;mn.midi=true;midiBind();midiMark();}
  const p=bd.p;bdClose();
  if(p&&p.go)p.go();
}
/* après une partie réussie à l'écran : le même chant, sur la batterie (on garde le niveau de notes et le tempo) */
/* lvl : le niveau de la partie à l'écran (le niveau a pu monter juste après) : sur la batterie on rejoue le même, pour comparer */
async function bdReplay(title,lvl){
  if(!gm.midi&&navigator.requestMIDIAccess){await midiAll(()=>{});}
  if(lvl&&GM_LEVELS[lvl]&&gm.lvl!==lvl){gm.lvl=lvl;gmSave();gmRender();}
  if(['rebonds','orbite'].includes(gm.game)){gm.game='couloirs';gmSave();}
  bd.later=false;
  bdOffer('rejouer',{title:title||'ce chant',txt:'Le même chant, cette fois sur ta vraie batterie : le coach comparera les deux.',go:()=>gmLaunch(null)});
}
/* à l'ouverture : si la batterie a déjà été autorisée sur cet appareil, on la relie sans rien demander */
function bdBoot(){
  if(midiAcc||!navigator.requestMIDIAccess)return;
  let seen=false;try{seen=!!localStorage.getItem(BD_SEEN);}catch(e){}
  if(!seen)return;
  const go=()=>navigator.requestMIDIAccess({sysex:false}).then(a=>{if(midiAcc)return;midiAcc=a;midiAcc.onstatechange=()=>midiBind();midiBind();}).catch(()=>{});
  if(navigator.permissions&&navigator.permissions.query)navigator.permissions.query({name:'midi'}).then(p=>{if(p.state==='granted')go();}).catch(()=>{});
}
setTimeout(bdBoot,1200);
$('#gmImp').addEventListener('click',()=>$('#gmFile').click());
$('#gmChQ').addEventListener('input',()=>gmRender());
$('#gmChPerso').addEventListener('click',()=>{gm.chPerso=!gm.chPerso;gmRender();});
$('#gmDelAll').addEventListener('click',async()=>{
  const b=$('#gmDelAll');
  if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Sûr ? Touche encore pour tout supprimer';setTimeout(()=>{delete b.dataset.sure;b.textContent='Tout supprimer';},4000);return;}
  delete b.dataset.sure;b.textContent='Tout supprimer';
  try{await gmDbDo('readwrite',tx=>{tx.objectStore('meta').clear();tx.objectStore('audio').clear();});}catch(e){}
  const n=gm.songs.length;await gmLoadSongs();
  $('#gmMsg').textContent=n+' chant'+(n>1?'s':'')+' supprimé'+(n>1?'s':'')+'.';
});
$('#gmFile').addEventListener('change',async e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)await gmImport(fs);});
$('#gmDel').addEventListener('click',async()=>{
  const song=gmCurSong();if(!song||song.free)return;
  try{await gmDbDo('readwrite',tx=>{tx.objectStore('meta').delete(song.id);tx.objectStore('audio').delete(song.id);});}
  catch(e){$('#gmMsg').textContent='Impossible de retirer ce chant.';return;}
  Object.keys(gmCks).forEach(k=>{if(k.split('|')[1]==='chant:'+song.id)delete gmCks[k];});gmCkWrite();
  gm.rh='rock';gmSave();await gmLoadSongs();
  $('#gmMsg').textContent='« '+song.title+' » retiré de cet appareil.';
});
/* Le son du chant est décodé juste avant de jouer : un chant de 4 minutes prend 80 Mo en mémoire. */
/* Le fichier d'un chant libre : téléchargé la première fois, puis gardé pour jouer sans réseau. */
const gmFreeBufs={};
async function gmFreeAudio(song){
  if(gmFreeBufs[song.id])return gmFreeBufs[song.id];
  const r=await fetch('chants/'+song.id+'.poumtchak');
  if(!r.ok)throw new Error('absent');
  const full=gmParseSong(await r.arrayBuffer());
  song.notes=full.notes;
  const buf=gmMono(await ctx.decodeAudioData(full.audio));
  Object.keys(gmFreeBufs).forEach(k=>delete gmFreeBufs[k]);
  gmFreeBufs[song.id]=buf;
  return buf;
}
async function gmDecode(song){
  /* un décodage qui ne répond plus (son bloqué) ne doit pas laisser le bouton Jouer grisé */
  let timer=0,done=false;
  const late=new Promise((ok,ko)=>{timer=setTimeout(()=>{if(!done)ko(new Error('délai'));},20000);});
  try{return await Promise.race([gmDecode0(song),late]);}
  finally{done=true;clearTimeout(timer);}
}
/* Un chant de 5 minutes décodé en stéréo occupe plus de 100 Mo : un iPhone peut alors recharger la page
   en pleine partie. On le garde en mono, et un seul à la fois. */
function gmMono(buf){
  if(buf.numberOfChannels<2)return buf;
  const n=buf.length,out=ctx.createBuffer(1,n,buf.sampleRate),d=out.getChannelData(0),a=buf.getChannelData(0),b=buf.getChannelData(1);
  for(let i=0;i<n;i++)d[i]=(a[i]+b[i])*0.5;
  return out;
}
async function gmDecode0(song){
  if(song.free){if(!ensureAudio())throw new Error('son');return gmFreeAudio(song);}
  if(!ensureAudio())throw new Error('son');
  const data=await gmDbDo('readonly',tx=>tx.objectStore('audio').get(song.id));
  if(!data)throw new Error('absent');
  return gmMono(await ctx.decodeAudioData(data.slice(0)));
}
async function gmGoSong(song,ck){
  const btn=$('#gmGo'),say=t=>{$('#gmMsg').textContent=t;};
  if(gm.busy)return;
  gm.busy=true;btn.disabled=true;$('#gmResume').disabled=true;say('Préparation du chant…');
  try{
    const buffer=await gmDecode(song);
    say('');
    withCalib(gmCalSrc(),()=>gmStart(song,buffer,{ck}));
  }catch(e){say('Impossible de charger ce chant.'+(navigator.onLine?' Vérifie ta connexion la première fois.':' Tu es hors ligne : ce chant n\'a pas encore été gardé sur ton téléphone, il faut une connexion une première fois.')+'');}
  gm.busy=false;btn.disabled=false;$('#gmResume').disabled=false;
}
/* Comment jouer : proposé à la première partie de chaque jeu, et toujours accessible depuis le choix. */
const GM_SEEN_KEY='poumtchak.jeux.vus';
let gmSeen={};try{gmSeen=JSON.parse(localStorage.getItem(GM_SEEN_KEY)||'{}')||{};}catch(e){}
function gmHowOpen(then){
  const g=GM_INFO[gm.game];
  gmSeen[gm.game]=1;try{localStorage.setItem(GM_SEEN_KEY,JSON.stringify(gmSeen));}catch(e){}
  /* Écoute puis rejoue : l'explication et le choix des aides dans une seule fenêtre avant de jouer */
  const ep=gm.game==='ecoute'&&then&&!gmEP?Object.assign({},gmEPref()):null;
  sheetOpen('<div class="pr-sec"><h3>Comment jouer à '+g.name+'</h3>'+gmArt(gm.game)+'<ol class="gm-steps">'+GM_HOW[gm.game].map(x=>'<li>'+x+'</li>').join('')+'</ol>'+
    (ep?'<p class="pr-k">Tes aides (modifiables ensuite sous le choix du jeu)</p><div class="gm-opts" id="gmEPAsk">'+gmEPRows(ep)+'</div>':'')+'</div>'+
    '<div class="row pr-btns"><button type="button" class="btn" id="gmHowOk">'+(then?'Compris, on joue':'Compris')+'</button></div>');
  if(ep)gmEPWire($('#gmEPAsk'),ep);
  $('#gmHowOk').addEventListener('click',()=>{if(ep){gmEPSave(ep);gmRender();}sheetClose();if(then)then();});
}
$('#gmHow').addEventListener('click',()=>gmHowOpen());
async function gmLaunch(ck){
  pmLaunchHook();
  /* tests automatiques : pas d'explication imposée, sauf demande */
  if(!gmSeen[gm.game]&&(!navigator.webdriver||window.__howForce)){gmHowOpen(()=>gmLaunch(ck));return;}
  if(gm.game==='ecoute'&&!gmEP&&(!navigator.webdriver||window.__howForce)){gmEPAsk(()=>gmLaunch(ck));return;}
  if(gmSteers()&&gm.ctl==='incliner'&&!gm.tiltOk){
    ensureAudio();gm.tiltOk=await gmTiltAsk();
    if(!gm.tiltOk){gm.ctl='glisser';gmSave();gmRender();$('#gmMsg').textContent='Capteur refusé : on passe à « Glisser ».';}
  }
  const song=gmCurSong();
  if(song){gmGoSong(song,ck);return;}
  if(gm.rh==='mine'&&!gmMyGroove()){gmRender();return;}
  withCalib(gmCalSrc(),()=>gmStart(null,null,{ck}));
}
$('#gmGo').addEventListener('click',()=>gmLaunch(null));
$('#gmView').addEventListener('click',gmExoViewCycle);
$('#gmArr').addEventListener('click',()=>gmArrSet(!gm.arr));
$('#gmArrReset').addEventListener('click',()=>{gmPlan={};gmPlanSave();});
$('#gmCv').addEventListener('wheel',e=>{if(!gm.arr)return;const p=gmArrHit(e);if(!p)return;e.preventDefault();const b=(gmKitPads().find(q=>q[0]===p.id)||[]).slice(1,4);gmPlan[p.id]=[b[0],b[1],Math.max(0.08,Math.min(0.6,b[2]*(e.deltaY<0?1.08:0.93)))];gmPlanSave();},{passive:false});
$('#gmExoView').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.exoView=b.dataset.v;gmSave();gmExoViewMark();});
$('#gmExoNotes').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;gm.exoNotes=b.dataset.v;gmSave();gmExoViewMark();});
$('#gmResume').addEventListener('click',()=>gmLaunch(gmCkGet(gmCkKey())));
/* La partition du jeu choisi, sur le chant ou le rythme en cours. */
function gmBuild(song){
  if(gm.game==='vr'&&vrMains)return vrMainsChart(vrMains);
  if(gm.game==='vr'&&vrExo)return vrExo.ec?ecVrChart(vrExo):vrExoChart(vrExo);
  if(gm.game==='orbite'){
    if(song){
      const bars=gmSongBars(song),first=song.notes[0][0],last=song.notes[song.notes.length-1][0];
      let a=0;while(a+2<bars.length&&bars[a+1]<=first+0.02)a++;
      let b=bars.length-1;while(b>a+1&&bars[b-1]>last+0.02)b--;
      const barDur=(bars[b]-bars[a])/(b-a),beats=[];
      for(let i=a;i<b;i++)for(let k=0;k<4;k++)beats.push({t:bars[i]+(bars[i+1]-bars[i])*k/4,accent:k===0});
      return {...gmOrbitChart(bars,4,gm.lvl,a,b),backing:[],beats,bars,barDur,dur:bars[b]+0.2,start:Math.max(0,bars[a]-2*barDur)};
    }
    const s=gmSource(),c=gmChart(s.bars,s.meter,gm.bpm,s.swing,'orbite',gm.lvl);
    return {...c,...gmOrbitChart(c.bars,METERS[s.meter].beats,gm.lvl,0,c.bars.length-1)};
  }
  if(gm.game==='ecoute'){
    const keep=gm.click==='toujours';
    if(song){const c=gmSongChart(song,'rebonds',gm.lvl);return gmEchoChart({bars:c.bars,perBar:4,notes:c.notes},gm.lvl,gm.eLen>2?6:10,keep,gm.echoSong,gm.eLen);}
    const s=gmSource(),c=gmChart(s.bars,s.meter,gm.bpm,s.swing,'rebonds',gm.lvl,s.bars.length);
    return gmEchoChart({bars:c.bars,perBar:METERS[s.meter].beats,notes:c.notes,others:c.backing},gm.lvl,6,keep,null,gm.eLen);
  }
  /* casque, « Écoute puis rejoue » : la batterie joue un passage deux fois (les pads s'allument), puis on le rejoue */
  if(gm.game==='vr'&&vrEcho){
    const keep=gm.click==='toujours';
    if(song){const c=gmSongChart(song,'vr',gm.lvl);return gmEchoChart({bars:c.bars,perBar:4,notes:c.notes},gm.lvl,gm.eLen>2?6:10,keep,gm.echoSong,gm.eLen,true);}
    const s=gmSource(),c=gmChart(s.bars,s.meter,gm.bpm,s.swing,'vr',gm.lvl,s.bars.length);
    return gmEchoChart({bars:c.bars,perBar:METERS[s.meter].beats,notes:c.notes,others:c.backing},gm.lvl,6,keep,null,gm.eLen,true);
  }
  if(song)return gmSongChart(song,gm.game,gm.lvl);
  /* un exercice du prof se joue en entier : toutes ses notes, quel que soit le niveau */
  const s=gmSource();return gmChart(s.bars,s.meter,gm.bpm,s.swing,gm.game,gm.game==='couloirs'&&gmIsExo()?'difficile':gm.lvl,gm.nBars||undefined);
}
/* Rebonds avec le charley : une pulsation régulière pendant que la balle demande des déplacements
   variés, pour apprendre à dissocier les deux mains, comme dans Mains. */
const gmHHOn=()=>gm.hhOn&&gm.game==='rebonds'&&gm.ctl!=='frappe'&&!gm.loop;
function gmHHChart(c){
  const ns=c.notes;if(!ns.length||!c.beats||!c.beats.length)return [];
  const a=ns[0].t-0.05,b=ns[ns.length-1].t+0.05,sub=gm.lvl==='facile'?1:2,out=[];
  for(let i=0;i<c.beats.length;i++){
    const t=c.beats[i].t,nx=i+1<c.beats.length?c.beats[i+1].t:t+(c.beats[i].t-(i?c.beats[i-1].t:t-0.5));
    for(let k=0;k<sub;k++){const u=t+(nx-t)*k/sub;if(u>=a&&u<=b)out.push({t:u,done:false,res:''});}
  }
  return out;
}
/* snd : le son à jouer (tss au doigt ou au clavier) ; aucun avec la batterie électronique, qui fait déjà le sien */
function gmHHHit(at,snd){
  const win=gmWin(),L=gm.hh;let best=null,bd=1e9;
  for(let i=gm.hhNext;i<L.length;i++){const n=L[i];if(n.t-at>win)break;if(n.done)continue;const d=at-n.t;if(Math.abs(d)<Math.abs(bd)){bd=d;best=n;}}
  if(snd)voice(snd,ctx.currentTime,0.8*(gm.song?0.75:1));
  gm.hhFlash=gmNow();
  const sc=gm.sc,h=gm.hhSc;
  if(best&&Math.abs(bd)<=win){
    const v=gmVerdict(bd*1000,GM_TOL[gm.tol].win);
    best.done=true;best.res=v.k;sc[v.k]++;sc.offs.push(bd*1000);h.n++;if(v.k!=='approx')h.ok++;
    if(v.k!=='approx')sc.streak++;
    sc.pts+=v.pts*Math.min(4,1+Math.floor(sc.streak/8));if(sc.streak>sc.best)sc.best=sc.streak;
    gm.pops.push({t:gmNow(),lane:'hh',txt:v.txt,sub:v.k==='perfect'?'':(bd<0?'en avance':'en retard')+' de '+Math.round(Math.abs(bd)*1000)+' ms',kind:v.k==='approx'?'warn':'ok'});
    gmGaugeMove(v.k);
  }else{
    if(!L.length||at<L[0].t-win)return;
    sc.extra++;sc.streak=0;h.x++;gmGaugeMove('extra');
    gm.pops.push({t:gmNow(),lane:'hh',txt:'En trop',kind:'bad'});
  }
  if(gm.pops.length>12)gm.pops.shift();
  gmScore();
}
function gmHHMisses(now){
  const win=gmWin(),L=gm.hh;
  while(gm.hhNext<L.length&&L[gm.hhNext].t+win<now){
    const n=L[gm.hhNext++];if(n.done)continue;
    n.done=true;n.res='miss';gm.sc.miss++;gm.sc.streak=0;gm.hhSc.n++;
    gm.pops.push({t:now,lane:'hh',txt:'Raté',kind:'bad'});
    gmGaugeMove('miss');gmScore();
  }
}
/* le pad du charley : en bas à droite en Glisser (l'autre main glisse à gauche), au centre en Incliner */
const GM_HH_KEY='poumtchak.jeux.charley';
let gmHHPos={fx:0.17,fy:0.2};try{const o=JSON.parse(localStorage.getItem(GM_HH_KEY)||'null');if(o&&o.fx>=0&&o.fx<=1&&o.fy>=0&&o.fy<=1)gmHHPos=o;}catch(e){}
function gmHHPad(){
  const r=Math.max(30,Math.min(44,gm.w*0.1));
  return {x:Math.max(r+6,Math.min(gm.w-r-6,gmHHPos.fx*gm.w)),y:Math.max(r+70,Math.min(gm.h-r-6,gmHHPos.fy*gm.h)),r};
}
/* garder le doigt sur le pad une demi-seconde, puis glisser : le pad se déplace, et reste là */
function gmHHHold(e){
  clearTimeout(gm.hhHoldT);
  gm.hhMove=false;
  gm.hhHoldT=setTimeout(()=>{if(gm.hhPtr===e.pointerId){gm.hhMove=true;gm.pops.push({t:gmNow(),lane:'hh',txt:'Déplace',kind:'warn'});}},500);
}
function gmDrawHH(cx,now){
  const P=gmHHPad(),fl=now-(gm.hhFlash||-9),on=fl>=0&&fl<0.12;
  /* les coups qui arrivent : des anneaux qui se resserrent sur le pad */
  for(let i=gm.hhNext;i<gm.hh.length;i++){
    const n=gm.hh[i],d=n.t-now;if(d>0.7)break;if(n.done||d<-0.05)continue;
    cx.strokeStyle=gm.col.tss||'#F2BB4A';cx.globalAlpha=Math.max(0.15,1-d/0.7);cx.lineWidth=3;
    cx.beginPath();cx.arc(P.x,P.y,P.r*(1+Math.max(0,d)/0.7*1.4),0,Math.PI*2);cx.stroke();cx.globalAlpha=1;
  }
  cx.fillStyle=on?'#fff':gm.col.tss||'#F2BB4A';
  cx.beginPath();cx.arc(P.x,P.y,P.r,0,Math.PI*2);cx.fill();
  cx.fillStyle='#0B0E14';cx.font='800 '+Math.round(P.r*0.5)+'px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';
  cx.fillText(singleWord(dict,'tss'),P.x,P.y+1);
  gmDrawPops(cx,now,k=>k==='hh'?P.x:-999,P.y-P.r-26,P.r*2.4);
}
/* Couloirs sur l'écran : on joue avec les deux pouces, donc jamais plus de deux notes à la fois.
   Les notes en trop (au même instant, à 30 ms près) sont jouées par l'accompagnement. On garde
   d'abord la caisse claire et la grosse caisse, puis les toms, puis le charley. Pas avec la batterie MIDI. */
const GM_THUMB_PRIO=[1,0,3,2];
function gmTwoThumbs(notes,backing,song){
  const keep=[],gone=[];
  for(let i=0;i<notes.length;){
    let j=i;while(j<notes.length&&notes[j].t-notes[i].t<0.03)j++;
    const grp=notes.slice(i,j);
    if(grp.length>2){grp.sort((a,b)=>GM_THUMB_PRIO.indexOf(a.lane)-GM_THUMB_PRIO.indexOf(b.lane));grp.slice(2).forEach(n=>gone.push(n));grp.slice(0,2).forEach(n=>keep.push(n));}
    else grp.forEach(n=>keep.push(n));
    i=j;
  }
  keep.sort((a,b)=>a.t-b.t||a.lane-b.lane);
  if(gone.length&&backing&&!song){gone.forEach(n=>backing.push({t:n.t,id:n.id,vel:n.vel}));backing.sort((a,b)=>a.t-b.t);}
  return keep;
}
const gmThumbs=()=>gm.game==='couloirs'&&!gm.midi&&!gmWide();
function gmStart(song,buffer,opt={}){
  gm.midiN=0;
  stop();stopSong();mnStop();
  const say=t=>{$(opt.loop?'#lpMsg':'#gmMsg').textContent=t;};
  if(!ensureAudio()){say('Le son n\'est pas disponible sur cet appareil.');return;}
  gm.song=song||null;gm.curBpm=song?song.bpm:gm.bpm;gm.buffer=buffer||null;
  if(opt.loop){
    gm.chart=gmLoopChart(song,opt.loop.lvl,opt.loop.bar,opt.loop.len);
    if(!gm.chart.src.length){say('Aucune note à ce niveau dans ce passage : prends une boucle plus longue ou « Beaucoup ».');return;}
    gm.loop={game:gm.game,pass:0,gen:0,pcts:[],txt:'',seen:{perfect:0,good:0,approx:0,miss:0,extra:0}};
    gm.game='couloirs';
    gmLoopFeed(gm.chart.A);
  }else{
    gm.loop=null;
    gm.chart=gmBuild(song);
    if(gm.game==='vr'&&vrKick==='auto')vrAutoKick(gm.chart,song);
    if(gmThumbs())gm.chart.notes=gmTwoThumbs(gm.chart.notes,gm.chart.backing,song);
    if(!gm.chart.notes.length){say(gm.game==='ecoute'?'Pas de motif à rejouer à ce niveau : essaie un niveau plus haut ou un autre rythme.':'Rien à jouer à ce niveau dans ce rythme : essaie un niveau plus haut.');return;}
  }
  /* l'Esprit explique : ce passage-là joué tel que dans l'enregistrement, ou dans sa version conseillée (toutes les notes) */
  if(opt.fix&&gm.chart.notes){const f=opt.fix;gm.chart.notes=gm.chart.notes.filter(n=>n.t<f.lo||n.t>=f.hi).concat(f.notes.map(n=>({t:n.t,lane:n.lane,id:n.id,vel:2}))).sort((a,b)=>a.t-b.t);}
  const c=gm.chart,ns=c.notes;
  const st=getComputedStyle(document.documentElement),col=n=>st.getPropertyValue('--c-'+n).trim();
  IDS.forEach(id=>{gm.col[id]=col(id);});
  /* une reprise ne vaut que si la partition a encore des notes après ce point */
  const nCk=c.rounds?c.rounds.length:c.bars.length-1;
  let ck=opt.ck&&opt.ck.at<nCk&&ns[ns.length-1].t>=c.bars[opt.ck.at]?opt.ck:null;
  const from=ck?c.bars[ck.at]:0;
  gm.ckFrom=ck?gmCkLabel(ck):null;
  ns.forEach(n=>{n.done=n.t<from-0.03;n.res=n.done?'old':'';n.at=null;n.light=false;n.lp=0;});
  /* l'Esprit joue : toutes les notes sont à lui (rien n'est noté), jusqu'à la fin du passage s'il y en a une */
  if(gm.watch)ns.forEach(n=>{if(!n.done)n.light=true;});
  gm.until=gm.watch&&opt.until||null;
  gm.thinOn=false;gm.thinR=[];gm.missRun=0;gm.ambiAt=-99;gm.mix=1;gm.mixR=[];gm.cut=0;gm.cutAt=-99;gm.cutR=[];gmPlLiveRender();
  gm.coach=null;gm.srcN={all:0,bat:0};gm.sc={perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]};gm.acN=0;gm.acDone=0;
  if(ck)Object.assign(gm.sc,ck.sc,{streak:0,offs:(ck.sc.offs||[]).slice()});
  gmMemStart();
  gm.sx=0;gm.vx=0;gm.sx2=0;gm.vx2=0;gm.tA=-9;gm.tB=-9;gmSides.clear();gm.tilt0=null;gm.tiltSeen=false;gm.fallAt=null;
  gmGaugeSet(1);gm.flash=new Array(c.nLanes).fill(-9);gm.bursts=[];gm.pops=[];gm.ended=false;gm.taps=[];gm.drop=null;gm.lastDrop=0;
  gm.hh=gmHHOn()?gmHHChart(c).filter(n=>n.t>=from-0.03):[];gm.hhNext=0;gm.hhPtr=null;gm.hhSc={n:0,ok:0,x:0};gm.hhFlash=-9;
  gm.nextMiss=ns.findIndex(n=>!n.done);
  gm.firstT=ns[gm.nextMiss].t;gm.from=from;
  gm.ab=null;gm.seeks=0;
  if(dmLoop&&song&&c.bars){const L=dmLoop,B=c.bars;if(L.j<B.length&&L.j>L.i)gm.ab={A:B[L.i],B:B[L.j],i:L.i,j:L.j,lead:Math.min(1.5,(B[L.j]-B[L.i])/(L.j-L.i)),laps:0};}
  dmLoop=null;
  gm.bi=0;gm.cli=0;gm.clipI=0;gm.count=[];gm.sched=[];gm.countBeat=60/gm.curBpm;
  const step=c.ckStep||GM_CK_STEP;
  gm.ckNext=ck?ck.at+step:0;
  if(!gm.loop)while(gm.ckNext<nCk&&c.bars[gm.ckNext]<=gm.firstT+0.01)gm.ckNext+=step;
  while(gm.bi<c.backing.length&&c.backing[gm.bi].t<from-0.001)gm.bi++;
  if(gm.loop){
    /* quatre clics, puis le passage tourne : le son boucle tout seul, à l'échantillon près */
    const at=ctx.currentTime+0.15+c.barDur,g=ctx.createGain();g.gain.value=0.9;g.connect(master);
    gm.src=ctx.createBufferSource();gm.src.buffer=buffer;gm.src.loop=true;gm.src.loopStart=c.A;gm.src.loopEnd=c.B;gm.src.connect(g);gm.src.start(at,c.A);
    gm.t0=at-c.A;gm.startCtx=at;gm.from=c.A;gm.countBeat=c.barDur/4;
    for(let i=0;i<4;i++)gm.count.push({t:c.A-c.barDur+i*gm.countBeat,accent:i===0});
    gm.sched=gm.count;
  }else if(c.kind==='echo'){
    gm.t0=ctx.currentTime+0.35-from;
    gm.sched=c.beats.filter(b=>b.t>=from-0.001);
    while(gm.clipI<c.clips.length&&c.clips[gm.clipI].t<from-0.001)gm.clipI++;
  }else if(song){
    /* le chant part deux mesures avant la première note : pas de longue intro à attendre */
    const at=ctx.currentTime+0.25,g=ctx.createGain(),start=ck?Math.max(0,from-2*c.barDur):c.start;g.gain.value=0.9*(opt.duck||1);g.connect(master);
    gm.srcGain=g;gm.src=ctx.createBufferSource();gm.src.buffer=buffer;gm.src.connect(g);gm.src.start(at,start);
    gm.t0=at-start;gm.startCtx=at;
  }else{
    gm.t0=ctx.currentTime+0.15+c.barDur-from; /* une mesure de clics pour s'installer */
    for(let i=0;i*60/gm.bpm<c.barDur-1e-6;i++)gm.count.push({t:from+i*60/gm.bpm-c.barDur,accent:i===0});
    gm.sched=gm.count.concat(c.beats.filter(b=>b.t>=from-0.001));
  }
  gm.c0=gm.t0;gm.g0=0;gm.rate=gm.slowRate=gm.minRate=gm.song&&gm.fixRate||1;gm.recent=[];gm.ffOn=false;gm.ffUi='';
  if(!gm.startCtx||gm.startCtx<ctx.currentTime)gm.startCtx=ctx.currentTime+0.2;
  $('#gmSkip').hidden=true;$('#gmFast').hidden=true;
  gm.on=true;gmRecStart();
  try{localStorage.setItem(GM_LIVE_KEY,'1');}catch(e){}
  gm.whyMsg='';
  $('#gmGauge').hidden=!!gm.loop||gmNoFail();
  $('#gm').hidden=false;document.body.classList.add('gm-live');
  /* le titre du chant reste affiché pendant toute la partie */
  {const so=gm.song,nm=so?so.title+(so.artist?' · '+so.artist:''):(gmRhLabel(gm.rh)||'Mon rythme');$('#gmName').textContent=nm;$('#gmName').title=nm;}
  gmSize();gmScore();
  gm.said='';$('#gmSay').textContent='';
  $('#gmCv').setAttribute('aria-label','Zone de jeu, '+GM_INFO[gm.game].name+' : '+GM_INFO[gm.game].txt);
  keepAwake(true);
  $('#gmCv').focus({preventScroll:true});
  gm.timer=setInterval(gmTick,25);gmTick();
  gm.raf=requestAnimationFrame(gmFrame);
  rjReset(song);
  const myChart=gm.chart;
}
/* Boucle : les tours se recopient au fil de la partie ; les plus anciens sont oubliés. */
function gmLoopFeed(now){
  const c=gm.chart,P=gm.loop,want=Math.floor((now-c.A)/c.L)+3;
  while(P.gen<want){
    const k=P.gen++,dt=k*c.L;
    c.src.forEach(n=>c.notes.push({t:n.t+dt,lane:n.lane,id:n.id,vel:n.vel,pass:k,done:false,res:''}));
    c.beatSrc.forEach(b=>c.beats.push({t:b.t+dt,accent:b.accent}));
  }
}
function gmLoopTick(now){
  const c=gm.chart,P=gm.loop;
  gmLoopFeed(now);
  if(now<c.A+(P.pass+1)*c.L+gmWin())return;
  const cur={},sc=gm.sc;
  ['perfect','good','approx','miss','extra'].forEach(k=>{cur[k]=sc[k]-P.seen[k];P.seen[k]=sc[k];});
  const p=gmPct(cur);
  P.pass++;P.pcts.push(p);P.txt='tour '+P.pass+' · '+p+' %';
  const old=c.notes.findIndex(n=>n.pass>=P.pass-1),cut=old<0?0:old;
  if(cut){c.notes.splice(0,cut);gm.nextMiss=Math.max(0,gm.nextMiss-cut);}
  c.beats=c.beats.filter(b=>b.t>=now-c.L);
  gmScore();
}
function gmCkCross(now){
  const c=gm.chart,n=c.rounds?c.rounds.length:c.bars.length-1,step=c.ckStep||GM_CK_STEP,win=gmWin(),last=c.notes[c.notes.length-1].t;
  while(gm.ckNext<n&&now>=c.bars[gm.ckNext]-win){
    const at=gm.ckNext;gm.ckNext+=step;
    if(last>=c.bars[at])gmCkPut(gmCkKey(),at,gm.sc,c.ckUnit||'mesure');
  }
}
/* ---------- Pratique : boucler un passage d'un chant ---------- */
function lpSave(){try{localStorage.setItem(LP_KEY,JSON.stringify(lp));}catch(e){}}
const lpSong=()=>gmAllSongs().find(x=>x.id===lp.id)||gmAllSongs()[0]||null;
const lpTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function lpRender(){
  const song=lpSong(),sel=$('#lpSong'),has=!!song;
  ['#lpStartRow','#lpGo','#lpMidi','#lpSlowBtn'].forEach(q=>{$(q).hidden=!has;});
  $('#lpSong').closest('div').hidden=!has;$('#lpLen').closest('div').hidden=!has;$('#lpLv').closest('div').hidden=!has;
  if(!has){if(!$('#lpMsg').textContent)$('#lpMsg').textContent='Aucun chant sur cet appareil : importe ton fichier de chants pour commencer.';return;}
  lp.id=song.id;
  const all=gmAllSongs();
  if(sel.options.length!==all.length||[...sel.options].some((o,i)=>o.value!==all[i].id)){
    sel.textContent='';
    all.forEach(x=>{const o=el('option',null,x.title);o.value=x.id;sel.appendChild(o);});
  }
  sel.value=song.id;
  const bars=gmSongBars(song),nb=bars.length-1;
  lp.bar=Math.max(0,Math.min(nb-1,lp.bar||0));
  const inp=$('#lpBar');inp.max=String(nb);
  if(document.activeElement!==inp)inp.value=String(lp.bar+1);
  const to=Math.min(nb,lp.bar+lp.len);
  $('#lpWhere').textContent='Mesure '+(lp.bar+1)+' sur '+nb+', à '+lpTime(bars[lp.bar])+'. '+(to-lp.bar>1?'Mesures '+(lp.bar+1)+' à '+to:'Une mesure')+', soit '+Math.max(1,Math.round(bars[to]-bars[lp.bar]))+' s par tour.';
  const len=$('#lpLen');len.textContent='';
  LP_LENS.forEach(n=>{const b=el('button',null,String(n));b.type='button';b.dataset.v=String(n);b.setAttribute('aria-pressed',String(lp.len===n));b.setAttribute('aria-label',n+(n>1?' mesures':' mesure'));len.appendChild(b);});
  const lv=$('#lpLv');lv.textContent='';
  Object.entries(GM_LEVELS).forEach(([id,label])=>{const b=el('button',null,label);b.type='button';b.dataset.v=id;b.setAttribute('aria-pressed',String(lp.lvl===id));lv.appendChild(b);});
}
const lpSet=()=>{lpSave();lpRender();};
$('#lpSong').addEventListener('change',e=>{lp.id=e.target.value;lp.bar=0;$('#lpMsg').textContent='';lpSet();});
$('#lpDown').addEventListener('click',()=>{lp.bar--;lpSet();});
$('#lpUp').addEventListener('click',()=>{lp.bar++;lpSet();});
$('#lpBar').addEventListener('change',e=>{const v=parseInt(e.target.value,10);if(v>=1)lp.bar=v-1;e.target.blur();lpSet();});
$('#lpLen').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;lp.len=+b.dataset.v;lpSet();});
$('#lpLv').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;lp.lvl=b.dataset.v;lpSet();});
$('#lpImp').addEventListener('click',()=>$('#gmFile').click());
$('#lpGo').addEventListener('click',async()=>{
  const song=lpSong(),btn=$('#lpGo'),say=t=>{$('#lpMsg').textContent=t;};
  if(!song||gm.busy)return;
  gm.busy=true;btn.disabled=true;say('Préparation du chant…');
  try{
    const buffer=await gmDecode(song);
    say('');
    withCalib(gmCalSrc(),()=>gmStart(song,buffer,{loop:{bar:lp.bar,len:lp.len,lvl:lp.lvl}}));
  }catch(e){say('Impossible de lire le son de ce chant sur cet appareil.');}
  gm.busy=false;btn.disabled=false;
});
/* Pourquoi la dernière partie s'est arrêtée : gardé pour pouvoir le dire au joueur (et à nous). */
const GM_WHY_KEY='poumtchak.jeux.arret',GM_LIVE_KEY='poumtchak.jeux.enCours';
const GM_WHY={masquee:'l\'appli est passée en arrière-plan (écran verrouillé, appel ou notification ouverte)',son:'le son du téléphone s\'est figé','son-depart':'le son n\'a pas démarré',rechargement:'la page s\'est rechargée en pleine partie, sans doute faute de mémoire sur le téléphone'};
function gmWhySet(r){try{localStorage.setItem(GM_WHY_KEY,JSON.stringify({r,d:Date.now(),game:gm.game,at:gm.chart&&gm.on?Math.round(gmNow()):null}));localStorage.removeItem(GM_LIVE_KEY);}catch(e){}}
function gmWhySay(){
  try{
    if(localStorage.getItem(GM_LIVE_KEY)){localStorage.removeItem(GM_LIVE_KEY);gmWhySet('rechargement');}
    const o=JSON.parse(localStorage.getItem(GM_WHY_KEY)||'null');
    if(!o||!GM_WHY[o.r]||Date.now()-o.d>3600e3||o.shown)return;
    o.shown=1;localStorage.setItem(GM_WHY_KEY,JSON.stringify(o));
    gm.whyMsg='Ta dernière partie s\'est arrêtée'+(o.at!=null?' au bout de '+o.at+' s':'')+' : '+GM_WHY[o.r]+'.';gmRender();
  }catch(e){}
}
function gmHalt(why){
  if(!gm.on)return;
  dmRec(-1);
  if(gm.paused){gm.paused=false;audioHold=false;ctx.resume().catch(()=>{});}
  $('#gmPauseBox').hidden=true;$('#gmPauseB').setAttribute('aria-pressed','false');$('#gmVolPop').hidden=true;$('#gmVolB').setAttribute('aria-expanded','false');
  if(gm.arr){gm.arr=false;gmPlanSave();}
  gmWhySet(typeof why==='string'?why:'quitter');
  gm.on=false;clearInterval(gm.timer);cancelAnimationFrame(gm.raf);
  if(gm.src){try{gm.src.stop();}catch(e){}gm.src=null;}
  gm.clipSrcs.forEach(x=>{try{x.stop();}catch(e){}});gm.clipSrcs=[];gm.buffer=null;
  $('#gm').hidden=true;document.body.classList.remove('gm-live');
  keepAwake(false);
  if(gm.watch){gm.watchEnd=gm.watch;gm.watch=null;}
  const P=gm.loop;
  if(P){gm.game=P.game;gm.loop=null;$('#gmGauge').hidden=false;}
  gmRender();
  if(gmMini&&why!=='fin'&&why!=='jauge')gmMiniRestore();
  if(P)$('#lpMsg').textContent=P.pcts.length?P.pcts.length+(P.pcts.length>1?' tours':' tour')+', dernier à '+P.pcts[P.pcts.length-1]+' %, meilleur à '+Math.max(...P.pcts)+' %.':'Boucle arrêtée avant la fin du premier tour.';
}
/* Programme l'accompagnement et le clic un peu à l'avance. */
function gmTick(){
  const c=gm.chart,lim=ctx.currentTime+0.12;
  while(gm.cli<gm.sched.length&&gmToCtx(gm.sched[gm.cli].t)<lim){const b=gm.sched[gm.cli++];if(!b.mute)clickSound(Math.max(ctx.currentTime,gmToCtx(b.t)),b.accent);}
  while(gm.bi<c.backing.length&&gmToCtx(c.backing[gm.bi].t)<lim){const b=c.backing[gm.bi++];voice(b.id,Math.max(ctx.currentTime,gmToCtx(b.t)),VEL[b.vel]*(gm.mixOn?gm.mix:1));}
  if(gm.watch)for(let i=gm.nextMiss;i<c.notes.length;i++){const n=c.notes[i],ct=gmToCtx(n.t);if(ct>=lim)break;if(n.light&&!n.lp&&!n.done){n.lp=1;voice(n.id,Math.max(ctx.currentTime,ct),(VEL[n.vel]||0.8)*0.7);gm.bursts.push({t:n.t,lane:n.lane,id:n.id,note:n});if(gm.bursts.length>16)gm.bursts.shift();}}
  if(gm.thinOn)for(let i=gm.nextMiss;i<c.notes.length;i++){const n=c.notes[i],ct=gmToCtx(n.t);if(ct>=lim)break;if(n.light&&!n.lp){n.lp=1;if(!gm.song)voice(n.id,Math.max(ctx.currentTime,ct),VEL[n.vel]||0.8);}}
  while(gm.buffer&&c.clips&&gm.clipI<c.clips.length&&gmToCtx(c.clips[gm.clipI].t)<ctx.currentTime+0.2)gmClip(c.clips[gm.clipI++]);
}
/* Écoute puis rejoue : un morceau du chant, avec un fondu très court pour éviter le clac. */
function gmClip(cl){
  const at=Math.max(ctx.currentTime+0.01,gmToCtx(cl.t)),g=ctx.createGain(),src=ctx.createBufferSource(),end=at+cl.dur/gm.rate;
  const v=(cl.vol||0.65)*(gm.mixOn?gm.mix:1);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(v,at+0.015);g.gain.setValueAtTime(v,end-0.03);g.gain.linearRampToValueAtTime(0,end);
  src.buffer=gm.buffer;src.playbackRate.value=gm.rate;src.connect(g);g.connect(master);src.start(at,cl.off,cl.dur);
  gm.clipSrcs.push(src);src.onended=()=>{gm.clipSrcs=gm.clipSrcs.filter(x=>x!==src);};
}
/* L'horloge de la partie : elle avance à gm.rate par rapport à celle du son. */
const gmToGame=T=>gm.g0+(T-gm.c0)*gm.rate;
const gmToCtx=t=>gm.c0+(t-gm.g0)/gm.rate;
const gmNow=()=>gmToGame(ctx.currentTime-Math.max(0,latency()));
const gmTapAt=()=>gmToGame(ctx.currentTime-latency());
/* L'instant réel du toucher, pas celui où le navigateur nous prévient : l'événement peut attendre une
   image (16 ms et plus) avant d'arriver ici. On retire seulement cette attente de l'horloge du son. */
function gmEventAt(e){
  const lag=e&&e.timeStamp>0?performance.now()-e.timeStamp:0;
  return gmToGame(ctx.currentTime-(lag>=0&&lag<150?lag/1000:0)-latency());
}
function gmSetRate(r){
  const T=ctx.currentTime;
  gm.g0=gmToGame(T);gm.c0=T;gm.rate=r;
  if(gm.src)gm.src.playbackRate.setValueAtTime(r,T);
  gm.clipSrcs.forEach(x=>x.playbackRate.setValueAtTime(r,T));
  gmScore();
}
const gmRateNow=()=>gmSetRate(gm.drop?GM_DROP_RATE:gm.ffOn?GM_RATE_FF:gm.slowRate);
/* Ralentir quand ça coince : 5 coups manqués sur les 8 derniers font perdre 10 % de vitesse, et la
   jauge remonte un peu pour laisser le temps de se rattraper. 7 coups justes sur 8 la rendent (10 % à la fois). */
function gmSlower(){
  if(gm.slowRate<=GM_RATE_MIN+1e-6)return false;
  gm.slowRate=Math.round((gm.slowRate-0.1)*10)/10;gm.minRate=Math.min(gm.minRate,gm.slowRate);
  gmRateNow();return true;
}
function gmFaster(){
  if(gm.slowRate>=1)return;
  gm.slowRate=Math.round((gm.slowRate+0.1)*10)/10;gmRateNow();
}
function gmAdapt(kind){
  gmThinCheck(kind);gmCutCheck(kind);gmMixMove(kind);
  if(!gm.slow||gm.chart.kind==='echo'||gm.ended)return;
  const R=gm.recent;R.push(kind==='miss'||kind==='extra'?0:1);
  if(R.length>12)R.shift();
  const ss=GM_SLOW_SENS[gm.slowSens]||GM_SLOW_SENS.normal;
  if(R.slice(-ss.w).length>=ss.w&&R.slice(-ss.w).filter(x=>!x).length>=ss.m){
    R.length=0;
    if(gmSlower())gmGaugeSet(gm.gauge+0.25);
  }else if(gm.slowRate<1&&R.slice(-8).length>=8&&R.slice(-8).filter(Boolean).length>=ss.ok){R.length=0;gmFaster();}
}
/* Écoute puis rejoue : la vitesse ne change qu'entre deux manches, pour ne pas bouger sous les doigts. */
function gmEchoAdapt(now){
  const R=gm.chart.rounds,i=gmEchoRound(now),r=R[i];
  if(!gm.slow||r.judged||now<r.end+0.1)return;
  r.judged=true;
  const p=gmEchoPct(i);
  if(p<50)gmSlower();else if(p>=85)gmFaster();
}
/* Passer et Accélérer : seulement quand il n'y a rien à jouer tout de suite. Renvoie jusqu'où on peut aller. */
function gmFf(now){
  const c=gm.chart;
  if(gm.loop||gm.ended||ctx.currentTime<gm.startCtx)return null;
  if(c.rounds){
    const i=gmEchoRound(now),r=c.rounds[i];
    if(now>=r.listen+0.3&&now<r.count2)return {t:r.count2,only:true};
    if(now>=r.end+0.3)return {t:i+1<c.rounds.length?c.rounds[i+1].t:c.dur,only:true};
    return null;
  }
  const ns=c.notes;let i=gm.nextMiss;
  while(i<ns.length&&ns[i].done)i++;
  if(i>=ns.length)return c.dur-now>2?{t:c.dur}:null;
  const lead=Math.max(1.5,c.barDur);
  return ns[i].t-now>lead+1?{t:ns[i].t-lead}:null;
}
function gmSeek(t){
  const T=ctx.currentTime+0.06,c=gm.chart;
  gm.ffOn=false;gm.rate=gm.slowRate;gm.c0=T;gm.g0=t;
  if(gm.src){
    try{gm.src.stop();}catch(e){}
    gm.src=ctx.createBufferSource();gm.src.buffer=gm.buffer;gm.src.playbackRate.value=gm.rate;gm.src.connect(gm.srcGain);gm.src.start(T,t);
  }
  gm.clipSrcs.forEach(x=>{try{x.stop();}catch(e){}});gm.clipSrcs=[];
  while(gm.cli<gm.sched.length&&gm.sched[gm.cli].t<t-0.001)gm.cli++;
  while(gm.bi<c.backing.length&&c.backing[gm.bi].t<t-0.001)gm.bi++;
  while(c.clips&&gm.clipI<c.clips.length&&c.clips[gm.clipI].t<t-0.001)gm.clipI++;
  gmScore();
}
function gmFfUi(now){
  if(gm.ffOn&&now>=gm.ffTo){gm.ffOn=false;gmRateNow();}
  const f=gmFf(now),st=(f?'s':'')+(f&&!f.only||gm.ffOn?'f':'')+(gm.ffOn?'+':'');
  if(st===gm.ffUi)return;
  gm.ffUi=st;
  $('#gmSkip').hidden=!f;$('#gmFast').hidden=!(f&&!f.only||gm.ffOn);
  $('#gmFast').setAttribute('aria-pressed',String(gm.ffOn));
}
/* Aller n'importe où dans le chant, en avant ou en arrière : les notes à partir de là redeviennent à jouer. */
function gmSeekAny(t){
  const c=gm.chart;t=Math.max(0,Math.min(t,c.dur-0.5));
  if(t<gmNow()){
    gm.cli=0;gm.bi=0;gm.clipI=0;
    for(const n of c.notes)if(n.t>=t-0.001){n.done=false;delete n.res;delete n.at;n.light=false;n.lp=0;}
  }
  const k=c.notes.findIndex(n=>n.t>=t-0.001);gm.nextMiss=k<0?c.notes.length:k;
  gm.ended=false;gm.seeks=(gm.seeks||0)+1;
  gmSeek(t);
}
/* Les mesures du chant (instants de début), et celle où l'on est */
function gmBarsNow(){
  const c=gm.chart;if(!c||!c.dur||c.dur===Infinity)return null;
  let b=c.bars&&c.bars.length>1?c.bars:null;
  if(!b){b=[];for(let t=c.start||0;t<c.dur;t+=c.barDur)b.push(t);b.push(c.dur);}
  const now=gmNow()+0.1;let i=0;while(i<b.length-2&&b[i+1]<=now)i++;
  return {b,i,n:b.length-1};
}
/* reculer ou avancer de quelques mesures (on repart une mesure avant, pour voir venir les notes) */
function gmSeekBars(d){
  const m=gmBarsNow();if(!m)return;
  const j=Math.max(0,Math.min(m.n-1,m.i+d));
  gmSeekAny(m.b[j]);
  if(gm.ab&&(m.b[j]<gm.ab.A-0.01||m.b[j]>=gm.ab.B))gm.ab=null;
}
/* boucle sur len mesures à partir de la mesure en cours ; encore une fois : on arrête la boucle */
function gmLoopHere(len){
  if(gm.ab){gm.ab=null;return;}
  const m=gmBarsNow();if(!m)return;
  const i=m.i,j=Math.min(m.n,i+len),A=m.b[i],B=m.b[j],lead=Math.min(1.5,(B-A)/(j-i));
  gm.ab={A,B,i,j,lead,laps:0};
  gmSeekAny(Math.max(0,A-lead));
}
function gmLoopCheck(now){
  if(gm.ab&&now>=gm.ab.B&&gm.j5&&j5Lap())return true;
  if(gm.ab&&now>=gm.ab.B){gm.ab.laps++;dmRec(gm.ab.B);gmSeekAny(Math.max(0,gm.ab.A-gm.ab.lead));return true;}
  return false;
}
function gmSkipNow(){const f=gmFf(gmNow());if(f)gmSeek(f.t);}
$('#gmSkip').addEventListener('click',gmSkipNow);
$('#gmFast').addEventListener('click',()=>{
  if(gm.ffOn){gm.ffOn=false;gmRateNow();return;}
  const f=gmFf(gmNow());if(!f||f.only)return;
  gm.ffOn=true;gm.ffTo=f.t;gmRateNow();
});
const gmWin=()=>{const c=gm.chart,base=c.spacing?Math.max(0.085,Math.min(0.16,c.spacing*0.5)):Math.min(0.16,c.barDur/8);return base*GM_TOL[gm.tol].win*(c.winK||1);};
function gmScore(){
  $('#gmPts').textContent=gm.sc.pts;
  const combo=Math.min(4,1+Math.floor(gm.sc.streak/8));
  const speed=gm.ffOn?'×'+GM_RATE_FF:gm.slowRate<1?'vitesse '+Math.round(gm.slowRate*100)+' %':'';
  $('#gmCombo').textContent=speed||(gm.loop?gm.loop.txt:combo>1?'×'+combo:gm.sc.streak>=5?'série '+gm.sc.streak:'');
  gmRecTrack();
}
/* ——— Jouer de mémoire ——— */
const gmMemSel=()=>gm.game==='couloirs'&&gm.mem!=='voir'&&!!gmSongId();
function gmMemStepOf(id){if(gm.mem==='memoire')return 4;const o=gmMems[id];return Math.max(1,Math.min(4,o&&+o.s||1));}
function gmMemStart(){
  gm.memOn=!!(gm.song&&gm.game==='couloirs'&&gm.mem!=='voir'&&!gm.watch&&!gm.loop&&gm.chart&&gm.chart.beats&&gm.chart.beats.length>1);
  gm.memS=gm.memOn?gmMemStepOf(gm.song.id):0;gm.memV=GM_MEM_V[gm.memS];
  gm.memHelp=-9;gm.memHelpN=0;gm.memRun=0;gm.memH=[];gm.memQs=[];gm.memOrnT=[];
  Object.assign(gm.sc,{vari:gm.sc.vari||0,orn:gm.sc.orn||0,simp:gm.sc.simp||0});
}
/* la part de la chute où les notes se voient : 1 = toute, 0 = rien */
const gmMemVis=now=>gm.memOn&&!(now<gm.memHelp)?gm.memV:1;
const gmMemFam=(lane,pad)=>GM_FAM[pad&&pad.id||(GM_LANES[gm.game][lane]||{ids:[]}).ids[0]]||'';
/* tient-on le chant ? au moins 6 des 8 dernières notes jouées à temps */
function gmMemQ(v){gm.memQs.push(v);if(gm.memQs.length>8)gm.memQs.shift();}
const gmMemSolid=()=>gm.memQs.length>=6&&gm.memQs.filter(Boolean).length>=Math.ceil(gm.memQs.length*0.75);
function gmMemNote(at,lane,pad,good){gm.memRun=0;gmMemQ(good);gm.memH.push({t:at,f:gmMemFam(lane,pad)});if(gm.memH.length>32)gm.memH.shift();}
/* Une variante : charley, ride ou crash l'un pour l'autre, un tom pour un autre, la caisse claire à la place d'un tom (roulement).
   Jamais pour la grosse caisse ni la caisse claire du chant : c'est le squelette du rythme. */
function gmMemHit(lane,at,pad,win){
  const f=gmMemFam(lane,pad);if(f!=='cym'&&f!=='tom'&&f!=='cc')return null;
  let n0=null,d0=1e9;
  for(const n of gm.chart.notes){
    if(n.t-at>win)break;
    if(n.done||n.light||n.auto||n.lane===lane)continue;
    const d=at-n.t,nf=GM_FAM[n.id];
    if(Math.abs(d)>win)continue;
    if(!((nf===f&&f!=='cc')||(nf==='tom'&&f==='cc')))continue;
    if(Math.abs(d)<Math.abs(d0)){d0=d;n0=n;}
  }
  return n0?{n:n0,d:d0}:null;
}
/* Sur la grille du chant ? double croche (cymbales, toms) ou croche et triolet (grosse caisse, caisse claire), à 30 ms près au plus. */
function gmMemGrid(at,fine){
  const B=gm.chart.beats;let lo=0,hi=B.length-1;
  if(at<B[0].t||at>=B[hi].t)return false;
  while(hi-lo>1){const m=(lo+hi)>>1;if(B[m].t<=at)lo=m;else hi=m;}
  const b0=B[lo].t,d=B[lo+1].t-b0,x=(at-b0)/d,tol=Math.min(0.03,d*0.05)*GM_TOL[gm.tol].win;
  return (fine?[4]:[2,3]).some(k=>Math.abs(x-Math.round(x*k)/k)*d<=tol);
}
function gmMemOrn(lane,at,pad){
  const f=gmMemFam(lane,pad);if(!f||!gmMemSolid()||!gmMemGrid(at,f==='cym'||f==='tom'))return false;
  /* pas plus de 4 ajouts par mesure : au-delà, on ne joue plus le chant */
  const bar=gm.chart.barDur||2;gm.memOrnT=gm.memOrnT.filter(t=>at-t<bar);
  if(gm.memOrnT.length>=4)return false;
  gm.memOrnT.push(at);gm.memH.push({t:at,f});if(gm.memH.length>32)gm.memH.shift();
  return true;
}
/* Une note de cymbale pas jouée alors qu'on tient la pulse aux cymbales (un coup juste dans le temps qui précède),
   ou un tom pas joué pendant qu'on fait son propre roulement : c'est une version plus simple, pas une faute. */
function gmMemSimp(n){
  const f=GM_FAM[n.id];if((f!=='cym'&&f!=='tom')||!gmMemSolid())return false;
  const beat=60/gm.curBpm,lo=n.t-(f==='cym'?1.05:0.5)*beat,hi=n.t+gmWin();
  return gm.memH.some(h=>h.t>=lo&&h.t<=hi&&(h.f===f||(f==='tom'&&h.f==='cc')));
}
function gmMemLost(now){
  gmMemQ(false);
  if(++gm.memRun>=3&&gm.memV<1&&!(now<gm.memHelp)){
    gm.memRun=0;gm.memHelpN++;gm.memHelp=now+2*(gm.chart.barDur||2);
    gm.pops.push({t:now,lane:gm.chart.nLanes>>1,txt:'Je te remontre les notes',kind:'warn'});
  }
}
/* fin de partie : l'étape du chant avance ou recule, et le bilan dit ce qui a été joué à sa façon */
function gmMemEnd(fell,p){
  const sc=gm.sc,parts=[],pl=(k,a,b)=>k+' '+(k>1?b:a);
  if(sc.vari)parts.push(pl(sc.vari,'variante','variantes')+' (un autre fût de la même famille, au bon moment)');
  if(sc.orn)parts.push(pl(sc.orn,'coup ajouté','coups ajoutés')+' bien dans le rythme');
  if(sc.simp)parts.push(pl(sc.simp,'note de cymbale ou de tom laissée','notes de cymbale ou de tom laissées')+' de côté sans perdre le rythme');
  let t=parts.length?'Joué à ta façon, et compté juste : '+parts.join(', ')+'. ':'';
  if(gm.memOn&&gm.song){
    const id=gm.song.id,o=gmMems[id]||{s:1},s=gm.memS;
    o.best=Math.max(o.best||0,fell?0:p);o.d=Date.now();
    if(gm.mem==='efface'){
      if(!fell&&p>=85&&gm.memHelpN<=1){
        if(s<4){o.s=s+1;t+='Bravo ! La prochaine fois, les notes s\'effacent plus tôt (étape '+o.s+' sur 4 : '+GM_MEM_STEP[o.s].toLowerCase()+').';}
        else{o.s=4;t+='Joué sans voir une seule note : ce chant, tu le connais par cœur.';}
      }else if((fell||p<55)&&s>1){o.s=s-1;t+='On remontre un peu plus les notes la prochaine fois (étape '+o.s+' sur 4).';}
      else{o.s=s;t+='Étape '+s+' sur 4 : '+GM_MEM_STEP[s].toLowerCase()+'. À 85 % et plus, on passe à la suivante.';}
    }else t+=!fell&&p>=85?'Joué de mémoire à '+p+' % : ce chant est à toi.':'Joué de mémoire. Pour t\'aider, essaie « S\'effacent peu à peu ».';
    if(gm.memHelpN)t+=' Les notes sont revenues '+pl(gm.memHelpN,'fois','fois')+' quand tu étais perdu.';
    gmMems[id]=o;try{localStorage.setItem(GM_MEM_KEY,JSON.stringify(gmMems));}catch(e){}
  }
  return t?'<div class="gm-mem"><p class="pr-k">'+(gm.memOn?'De mémoire':'À ta façon')+'</p><p>'+t+'</p></div>':'';
}
/* Contre mon record : la meilleure partie de chaque chant garde ses points au fil du chant.
   En rejouant le même chant, dans le même jeu, au même niveau, avec le même droit à l'erreur et à la même vitesse,
   on voit en direct si l'on est devant ou derrière elle. Rien à voir avec le batteur de l'Esprit (VR) :
   ici, on ne voit que des points. Une partie ralentie, reprise en cours ou travaillée en boucle n'est pas comparée. */
const GM_REC_KEY='poumtchak.record',GM_REC_MAX=80;
let gmRecs={};try{gmRecs=JSON.parse(localStorage.getItem(GM_REC_KEY)||'{}')||{};}catch(e){}
const gmRecKey=()=>gmKey()+'|'+Math.round(gm.curBpm*(gm.song&&gm.fixRate||1))+(gmThumbs()?'|2':'');
function gmRecStart(){
  gm.rec=null;
  if(gm.loop||gm.watch||gm.ckFrom||vrMains||vrExo)return;
  const k=gmRecKey(),b=gmRecs[k];
  gm.rec={k,r0:gm.minRate,tl:[0,0],last:0,best:b&&b.tl&&b.tl.length?b:null};
}
/* chaque changement de points, à l'instant de la partie : [t, points, t, points…] */
function gmRecTrack(){
  const r=gm.rec;if(!r||!gm.on||!gm.sc)return;
  const pts=gm.sc.pts;if(pts===r.last)return;r.last=pts;
  r.tl.push(Math.round(gmNow()*100)/100,pts);
}
/* les points du record à l'instant t de la partie */
function gmRecAt(tl,t){
  let lo=0,hi=(tl.length>>1)-1;
  while(lo<hi){const m=(lo+hi+1)>>1;if(tl[2*m]<=t)lo=m;else hi=m-1;}
  return tl[2*lo]<=t?tl[2*lo+1]:0;
}
/* l'écart en direct (null si rien à comparer) ; le record est regardé un dixième de seconde plus tôt,
   pour qu'un coup juste mais un poil plus tard que la dernière fois ne fasse pas clignoter « derrière » */
function gmRecDiff(now){
  const r=gm.rec;if(!r||!r.best||gm.seeks||gm.minRate<r.r0||!gm.sc)return null;
  if(now<gm.firstT-0.1)return null;
  return gm.sc.pts-gmRecAt(r.best.tl,now-0.1);
}
function gmRecLabel(now){
  const r=gm.rec;if(!r||!r.best)return null;
  if(now<gm.firstT-0.1)return {txt:'Record à battre : '+r.best.pts,kind:''};
  const d=gmRecDiff(now);if(d==null)return null;
  return d>0?{txt:'▲ '+d+' devant ton record',kind:'up'}:d<0?{txt:'▼ '+(-d)+' derrière ton record',kind:'down'}:{txt:'= à égalité avec ton record',kind:''};
}
function gmRecShow(now){
  const e=$('#gmRace');if(!e)return;
  const L=gm.on&&!gm.ended?gmRecLabel(now):null,t=L?L.txt:'';
  if(t===e.textContent)return;
  e.textContent=t;e.hidden=!t;e.className='gm-race'+(L&&L.kind?' '+L.kind:'');
}
/* fin de partie : garde la partie si elle bat le record, et dit où l'on en est */
function gmRecEnd(fell,n){
  const r=gm.rec;gm.rec=null;
  if(!r)return '';
  const pts=gm.sc.pts,b=r.best,fair=!fell&&n>0&&!gm.seeks&&gm.minRate>=r.r0;
  if(!fair)return b&&!fell?'<p class="pr-race">Contre ton record : cette partie ne compte pas (ralentie ou reprise).</p>':'';
  if(b&&pts<=b.pts)return '<p class="pr-race">Contre ton record : '+(pts===b.pts?'à égalité !':'il te manquait '+(b.pts-pts)+' points.')+'</p>';
  r.tl.push(Math.round(gmNow()*100)/100,pts);
  gmRecs[r.k]={pts,p:gmPct(gm.sc),d:Date.now(),tl:r.tl};
  const ks=Object.keys(gmRecs);
  if(ks.length>GM_REC_MAX)ks.sort((a,c)=>gmRecs[a].d-gmRecs[c].d).slice(0,ks.length-GM_REC_MAX).forEach(k=>delete gmRecs[k]);
  try{localStorage.setItem(GM_REC_KEY,JSON.stringify(gmRecs));}catch(e){}
  return b?'<p class="pr-race up">Record battu de '+(pts-b.pts)+' points ! La prochaine fois, tu joues contre cette partie.</p>':'<p class="pr-race">Partie gardée : rejoue ce chant pour essayer de la battre.</p>';
}
function gmGaugeSet(v){
  gm.gauge=Math.max(0,Math.min(1,v));
  const pct=Math.round(gm.gauge*100),g=$('#gmGauge');
  $('#gmGaugeFill').style.width=pct+'%';
  g.setAttribute('aria-valuenow',String(pct));
  g.className='gm-gauge'+(gm.gauge<=0.25?' low':gm.gauge<=0.5?' mid':'');
  /* les 3 cœurs de la leçon : la même jauge, en plus lisible */
  const n=gm.gauge>2/3?3:gm.gauge>1/3?2:gm.gauge>0?1:0;
  [...$('#gmHearts').children].forEach((x,i)=>{const was=!x.classList.contains('off'),now=i<n;x.classList.toggle('off',!now);if(was&&!now){x.classList.remove('lost');void x.offsetWidth;x.classList.add('lost');}});
}
/* Recalage en jeu : toutes les 12 notes jouées, si tes coups tombent régulièrement du même côté
   (même écart, peu de dispersion), le retard du son est corrigé tout seul, par petits pas, 3 fois au plus par partie. */
function gmAutoCal(){
  if(gm.autoCal==='non'||gm.watch||gm.loop||!gm.sc)return;
  gm.acN=(gm.acN||0)+1;if(gm.acN<12||(gm.acDone||0)>=3)return;
  gm.acN=0;
  const L=gm.sc.offs.slice(-12).sort((a,b)=>a-b),med=L[6],mad=L.map(x=>Math.abs(x-med)).sort((a,b)=>a-b)[6];
  if(Math.abs(med)<25||mad>45)return;
  const step=Math.max(-60,Math.min(60,Math.round(med*0.8/5)*5));if(!step)return;
  gmOffSet(gmOffCur()+step);gm.acDone=(gm.acDone||0)+1;
  gm.pops.push({t:gmNow(),lane:gm.chart.nLanes>>1,txt:'Je me cale',sub:(step>0?'tu jouais en retard de ':'tu jouais en avance de ')+Math.abs(Math.round(med))+' ms',kind:'warn'});
  $('#gmSay').textContent='Retard du son recalé de '+(step>0?'+':'')+step+' ms.';
}
function gmGaugeMove(kind){
  gmAdapt(kind);
  if(gm.loop||gmNoFail())return; /* une boucle, ou le mode sans échec, ne s'arrête pas tout seul */
  const t=GM_TOL[gm.tol],loss=1/(t.n*(gm.chart.kind==='echo'?3:1));
  gmGaugeSet(gm.gauge+{perfect:t.rec*loss,good:t.rec*loss,approx:t.rec*loss*0.4,miss:-loss,extra:t.noExtra?0:-loss*0.5}[kind]);
  if(gm.gauge<=0&&!gm.ended){gm.ended=true;gm.fallAt=gmNow();setTimeout(()=>gmFinish(true),700);}
}
/* Une frappe : `lane` = colonne ou côté, `at` = l'instant sur l'horloge de la partie. */
/* snd (casque) : la force et la zone du coup du joueur, pour le son ; sans snd, le son suit la force écrite dans la note */
function gmHit(lane,at,withSound,pad,snd){
  if(!gm.on||gm.ended||gm.paused||gmSteers())return;
  if(gm.chart.nLanes===1)lane=0; /* une seule zone : tout pad, toute touche compte */
  gm.flash[lane]=gmNow();
  /* l'Esprit joue : on peut taper avec lui, rien ne compte */
  if(gm.watch){if(withSound)voice((GM_LANES[gm.game][lane]||{ids:[]}).ids[0]||'tss',ctx.currentTime,0.6);return;}
  if(gm.srcN){gm.srcN.all++;if((pad&&pad.src)||gm.micSrc)gm.srcN.bat++;}
  const win=gmWin();let best=null,bd=1e9,autoNear=false;
  for(const n of gm.chart.notes){
    if(n.t-at>win)break;
    if(n.auto&&n.lane===lane&&!n.done&&Math.abs(at-n.t)<=win)autoNear=true;
    if(n.done||n.light||n.auto||n.lane!==lane)continue;
    const d=at-n.t;
    if(Math.abs(d)<Math.abs(bd)){bd=d;best=n;}
  }
  const sc=gm.sc;let ok=best&&Math.abs(bd)<=win,vari=null;
  /* de mémoire : un autre fût de la même famille, au moment d'une note, compte pour elle */
  if(!ok&&gm.memOn){vari=gmMemHit(lane,at,pad,win);if(vari){best=vari.n;bd=vari.d;ok=true;}}
  /* un coup à côté (aucune note à ce moment) : le son du pad, plus doux, un son « raté » ou rien, au choix.
     Avant la première note, ou pendant l'écoute de « Écoute puis rejoue », on entend toujours le pad. */
  const free=!ok&&(at<gm.firstT-win||(gm.chart.rounds&&!gm.chart.rounds.some(x=>at>=x.play-win&&at<=x.end+win)));
  const ms=ok||free?'pad':gm.missSnd;
  rjRec(at,pad?pad.id:ok?best.id:(GM_LANES[gm.game][lane]||{ids:[]}).ids[0]||'tss',pad?pad.v:best?VEL[best.vel]:0.8);
  if(withSound&&ms==='rate')gmMissSound(ctx.currentTime);
  else if(withSound&&ms!=='muet'){
    const sid=ok&&!vari?best.id:GM_LANES[gm.game][lane].ids[0]||'tss';
    const k=snd&&snd.v!=null?Math.max(0.3,Math.min(1.2,snd.v)):best?VEL[best.vel]:0.6;
    voice(sid,ctx.currentTime,k*(gm.song?0.75:1)*(ms==='doux'?0.3:1),snd&&snd.id===sid?snd.zone:null);
  }
  if(ok){
    const v=gmVerdict(bd*1000,GM_TOL[gm.tol].win*(gm.chart.winK||1));
    best.done=true;best.res=v.k;best.at=at;if(vari){best.var=true;sc.vari=(sc.vari||0)+1;}
    if(gm.memOn)gmMemNote(at,lane,pad,v.k!=='approx');
    sc[v.k]++;sc.offs.push(bd*1000);(sc.byLane||(sc.byLane={}))[lane]=(sc.byLane[lane]||[]).concat(bd*1000);gmGaugeMove(v.k);gmAutoCal();
    if(v.k!=='approx')sc.streak++;
    gm.missRun=0;
    if([10,25,50,100].includes(sc.streak)){gmCheer(sc.streak>=25?2:1);}
    if([10,25,50,100].includes(sc.streak))gm.pops.push({t:gmNow()+0.1,lane:gm.chart.nLanes>>1,txt:'Série de '+sc.streak+' !',kind:'ok'});
    const gain=v.pts*Math.min(4,1+Math.floor(sc.streak/8));
    sc.pts+=gain;if(sc.streak>sc.best)sc.best=sc.streak;
    gm.pops.push({t:gmNow(),lane,txt:vari?'Variante juste':v.txt,sub:vari?v.txt:v.k==='perfect'?'':(bd<0?'en avance':'en retard')+' de '+Math.round(Math.abs(bd)*1000)+' ms',kind:v.k==='approx'?'warn':'ok'});
    gm.bursts.push({t:gmNow(),lane,id:best.id,note:best});
  }else{
    /* avant la première note (décompte, intro), taper ne coûte rien */
    if(at<gm.firstT-win)return;
    /* grosse caisse automatique : la frapper quand même ne coûte rien */
    if(autoNear)return;
    if(gm.chart.rounds){
      /* Écoute puis rejoue : taper pendant l'écoute ou le bilan ne coûte rien */
      const r=gm.chart.rounds.find(x=>at>=x.play-win&&at<=x.end+win);
      if(!r)return;
      gm.taps.push({t:at,lane,r:gm.chart.rounds.indexOf(r)});
    }
    if(gm.memOn&&gmMemOrn(lane,at,pad)){
      /* de mémoire : un coup en plus, bien dans le rythme, pendant qu'on tient le chant, est un ajout juste */
      sc.orn=(sc.orn||0)+1;sc.pts+=10;
      gm.pops.push({t:gmNow(),lane,txt:'Ajout juste',kind:'ok'});
    }else{
      sc.extra++;sc.streak=0;gmMissRun();gmGaugeMove('extra');
      if(gm.memOn)gmMemQ(false);
      gm.pops.push({t:gmNow(),lane,txt:'En trop',kind:'bad'});
    }
  }
  if(gm.pops.length>12)gm.pops.shift();
  if(gm.bursts.length>16)gm.bursts.shift();
  gmScore();
}
function gmMisses(now){
  const win=gmWin(),ns=gm.chart.notes;
  while(gm.nextMiss<ns.length&&ns[gm.nextMiss].t+win<now){
    const n=ns[gm.nextMiss++];
    if(n.done)continue;
    if(n.light||n.auto){n.done=true;n.res='auto';continue;}
    /* de mémoire : une cymbale ou un tom laissé de côté sans perdre le rythme n'est pas une faute */
    if(gm.memOn&&gmMemSimp(n)){n.done=true;n.res='auto';n.light=true;n.simp=true;gm.sc.simp=(gm.sc.simp||0)+1;continue;}
    n.done=true;n.res='miss';gm.sc.miss++;gm.sc.streak=0;gmMissRun();
    if(gm.memOn)gmMemLost(now);
    gm.pops.push({t:now,lane:n.lane,txt:'Raté',kind:'bad'});
    if(gm.game==='rebonds')gmDrop(n.lane===0?-0.5:0.5);
    gmGaugeMove('miss');gmScore();
  }
}
/* Glisser et Incliner : le coup est joué pour toi si la balle est au-dessus de la tuile quand elle atterrit. */
function gmLandings(now){
  const ns=gm.chart.notes,sc=gm.sc;
  while(gm.nextMiss<ns.length&&ns[gm.nextMiss].t<=now){
    const idx=gm.nextMiss++,n=ns[idx],tx=n.lane===0?-0.5:0.5,ball=gmBallOf(idx),dx=gmBallX(ball,now)-tx;
    let d=Math.abs(dx);
    n.ball=ball;
    /* indulgent : si l'autre balle est justement au-dessus de la tuile, le coup compte (au mieux « Bien ») */
    const dOther=gmTwo()&&idx>=GM_TWO_FROM?Math.abs(gmBallX(1-ball,now)-tx):9;
    const saved=d>=0.5&&dOther<0.5;
    n.dx=dx;
    n.done=true;
    /* la balle doit toucher la tuile : seul le milieu exact, entre les deux tuiles, est raté */
    if(d<0.5||saved){
      const best=!saved&&d<=0.25;
      sc[best?'perfect':'good']++;sc.streak++;if(sc.streak>sc.best)sc.best=sc.streak;
      n.res=best?'perfect':'good';gmGaugeMove(n.res);
      sc.pts+=(best?100:60)*Math.min(4,1+Math.floor(sc.streak/8));
      voice(n.id,ctx.currentTime,VEL[n.vel]*(gm.song?0.75:1));
      gm.pops.push({t:now,lane:n.lane,txt:best?'Parfait':'Bien',kind:'ok'});
      gm.bursts.push({t:now,lane:n.lane,id:n.id,note:n});
    }else{
      n.res='miss';sc.miss++;sc.streak=0;
      gm.pops.push({t:now,lane:n.lane,txt:'Raté',kind:'bad'});
      gmDrop(ball?gm.vx2:gm.vx,ball);
      gmGaugeMove('miss');
    }
    if(gm.pops.length>12)gm.pops.shift();
    if(gm.bursts.length>16)gm.bursts.shift();
    gmScore();
  }
}
const gmSides=new Map();
function gmSteerTo(e,down){
  /* La balle va droit sur la tuile du côté du doigt : toucher une tuile y pose la balle tout de suite,
     pile au milieu (le coup compte « Parfait ») ; glisser d'un côté à l'autre la fait passer d'une tuile à l'autre. */
  const r=$('#gmCv').getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,now=gmNow();
  if(gmTwo()){
    /* deux balles : chaque doigt garde sa moitié d'écran, et sa moitié se partage en deux tuiles */
    if(down||!gmSides.has(e.pointerId))gmSides.set(e.pointerId,fx<0.5?0:1);
    const k=gmSides.get(e.pointerId),v=(k?fx-0.5:fx)<0.25?-0.5:0.5;
    if(k){gm.sx2=v;gm.tB=now;if(down)gm.vx2=v;}else{gm.sx=v;gm.tA=now;if(down)gm.vx=v;}
    return;
  }
  gm.sx=fx<0.5?-0.5:0.5;
  if(down)gm.vx=gm.sx;
}
/* « Sur le côté » : une grande batterie vue de dessus à droite des couloirs (écran assez large seulement) */
const gmKitSide=()=>gm.game==='couloirs'&&gm.kitMap==='cote'&&window.innerWidth>=700&&!gm.vr&&!gmExoViewOn();
function gmSize(){
  const cv=$('#gmCv'),side=gmKitSide(),kc=$('#gmKit');
  $('#gm').classList.toggle('kit-side',side);kc.hidden=!side;
  $('#gm').style.setProperty('--kitw',Math.round(Math.min(window.innerWidth*0.34,420))+'px');
  if(side){const r=Math.min(2,window.devicePixelRatio||1);kc.width=Math.round(kc.clientWidth*r);kc.height=Math.round(kc.clientHeight*r);}
  gm.dpr=Math.min(2,window.devicePixelRatio||1);
  gm.w=cv.clientWidth;gm.h=cv.clientHeight;
  cv.width=Math.round(gm.w*gm.dpr);cv.height=Math.round(gm.h*gm.dpr);
}
window.addEventListener('resize',()=>{if(gm.on)gmSize();});
function gmLaneAt(x){const n=gm.chart.nLanes;return Math.max(0,Math.min(n-1,Math.floor(x/gm.w*n)));}
$('#gmCv').addEventListener('pointerdown',e=>{
  if(!gm.on)return;
  if(gm.arr){gmArrDown(e);return;}
  e.preventDefault();
  if(gm.hh.length){
    const r0=e.currentTarget.getBoundingClientRect(),P=gmHHPad();
    const onPad=Math.hypot(e.clientX-r0.left-P.x,e.clientY-r0.top-P.y)<=P.r*1.5||gm.ctl==='incliner';
    if(onPad){gm.hhPtr=e.pointerId;gmHHHold(e);gmHHHit(gmEventAt(e),'tss');return;}
  }
  if(gmSteers()){gmSteerTo(e,true);return;}
  const r=e.currentTarget.getBoundingClientRect();
  gmHit(gmLaneAt(e.clientX-r.left),gmEventAt(e),true);
});
$('#gmCv').addEventListener('pointermove',e=>{
  if(!gm.on)return;
  if(e.pointerId===gm.hhPtr){
    if(gm.hhMove){const r=e.currentTarget.getBoundingClientRect();gmHHPos={fx:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),fy:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};}
    return;
  }
  if(gmSteers()&&(e.pointerType!=='mouse'||e.buttons))gmSteerTo(e);
});
['pointerup','pointercancel'].forEach(ev=>$('#gmCv').addEventListener(ev,e=>{
  gmSides.delete(e.pointerId);
  if(e.pointerId!==gm.hhPtr)return;
  clearTimeout(gm.hhHoldT);
  if(gm.hhMove){try{localStorage.setItem(GM_HH_KEY,JSON.stringify(gmHHPos));}catch(err){}}
  gm.hhPtr=null;gm.hhMove=false;
}));
document.addEventListener('keydown',e=>{
  if(!gm.on||e.key==='Tab')return;
  /* le curseur de volume garde ses flèches */
  if(e.target&&e.target.matches&&e.target.matches('[data-vol]')&&e.key!=='Escape')return;
  /* en VR (aperçu), Échap ou P met en pause ; en pause, le menu du casque prend les touches */
  if(gm.vr&&vrMod){
    const v=vrMod.state&&vrMod.state();
    if(e.key==='Escape'||e.key.toLowerCase()==='p'){e.preventDefault();e.stopImmediatePropagation();vrMod.togglePause();return;}
    if(v&&v.paused)return;
  }
  /* pendant la partie, le clavier n'appartient qu'au jeu (pas de lecture à la barre d'espace) */
  /* en pause : Espace, Entrée ou P reprennent, Échap arrête ; les boutons de la pause gardent Tab */
  if(gm.paused&&!gm.vr&&!gm.arr){
    if(e.key===' '||e.key==='Enter'||e.key.toLowerCase()==='p'){
      if(e.key==='Enter'&&e.target&&e.target.id==='gmPauseQuit')return;
      e.preventDefault();e.stopImmediatePropagation();gmPause(false);return;}
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();gmQuitUser();return;}
    e.preventDefault();e.stopImmediatePropagation();return;
  }
  e.preventDefault();e.stopImmediatePropagation();
  if(e.key==='Escape'){gmQuitUser();return;}
  if(!e.repeat&&e.key.toLowerCase()==='p'&&!gm.vr){gmPause(true);return;}
  if(e.repeat)return;
  if(e.key.toLowerCase()==='n'){gmSkipNow();return;}
  if(e.key.toLowerCase()==='v'&&gmIsExo()&&gm.game==='couloirs'){gmExoViewCycle();return;}
  if(e.key===' '&&gm.hh.length){gmHHHit(gmEventAt(e),'tss');return;}
  const lane=GM_KEYS[gm.game][e.key.toLowerCase()];
  if(lane==null)return;
  if(gmSteers()){const v=lane?0.5:-0.5;if(gmTwo()&&e.key.startsWith('Arrow')){gm.sx2=v;gm.tB=gmNow();}else{gm.sx=v;gm.tA=gmNow();}return;}
  gmHit(lane,gmEventAt(e),true);
},true);
/* Quitter une partie (✕, Échap, « Arrêter ») : jamais en silence, une trace dit où on en était */
function gmQuitUser(){
  if(!gm.on)return;
  const loop=!!gm.loop,watch=!!gm.watch,t=gm.chart&&!watch?Math.max(0,Math.round(gmNow()-(gm.chart.start||0))):0,pts=gm.sc?gm.sc.pts:0,game=GM_INFO[gm.game]?GM_INFO[gm.game].name:'';
  if(typeof duo!=='undefined'&&duo&&duo.active&&gm.rh==='chant:'+duo.id)duo=null;
  gmHalt('quitter');if(!gm.vr){gm.fixRate=0;gm.pgId=null;gm.j5=null;}
  if(loop||watch)return;
  const txt='Partie de '+game+' arrêtée au bout de '+(t>=60?Math.floor(t/60)+' min '+String(t%60).padStart(2,'0'):t+' s')+(pts?', '+pts+' points':'')+'. Rejoue quand tu veux.';
  $('#gmMsg').textContent=txt;prToastTxt(txt);
}
$('#gmQuit').addEventListener('click',gmQuitUser);
/* Pause d'une partie (téléphone, ordinateur) : le son et l'horloge du jeu s'arrêtent ensemble, la partie reprend au même endroit. */
function gmPause(on,why){
  if(!gm.on||gm.ended||gm.vr||gm.arr)return;
  on=!!on;if(on===!!gm.paused)return;
  gm.paused=on;audioHold=on;
  if(on)ctx.suspend().catch(()=>{});else{gm.stT=-1;gm.stP=0;ctx.resume().catch(()=>{});}
  $('#gmPauseS').textContent=why==='masquee'?'L\'appli est passée en arrière-plan : la partie s\'est mise en pause, rien n\'est perdu.':'La partie t\'attend : rien n\'est perdu.';
  $('#gmPauseBox').hidden=!on;$('#gmPauseB').setAttribute('aria-pressed',String(on));
  if(on)setTimeout(()=>{if(gm.paused)$('#gmPzGo').focus({preventScroll:true});},30);else $('#gmCv').focus({preventScroll:true});
}
$('#gmPauseB').addEventListener('click',()=>gmPause(!gm.paused));
$('#gmVolB').addEventListener('click',()=>{const p=$('#gmVolPop'),o=p.hidden;p.hidden=!o;$('#gmVolB').setAttribute('aria-expanded',String(o));if(o)$('#volGame').focus({preventScroll:true});else $('#gmCv').focus({preventScroll:true});});
$('#gmPzGo').addEventListener('click',()=>gmPause(false));
$('#gmPauseQuit').addEventListener('click',()=>gmQuitUser());
/* l'appli passe en arrière-plan (appel, écran verrouillé, autre onglet) : pause, au lieu d'arrêter la partie.
   Dans le casque, la page peut passer pour cachée : la partie continue. */
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gm.on&&!gm.vr&&!gm.paused){gmPause(true,'masquee');}});
/* Repli micro pour les jeux (surtout dans le casque) : sans batterie MIDI, le micro entend tes coups.
   Il donne le moment du coup ; le pad est celui que la partie attend à ce moment-là (on juge le rythme).
   Dès qu'une batterie MIDI est branchée, le micro se tait pour ne pas compter deux fois. */
const GMIC_KEY='poumtchak.jeux.micro';
let gmMic=false;try{gmMic=localStorage.getItem(GMIC_KEY)==='1';}catch(e){}
async function gmMicSet(on){
  try{localStorage.setItem(GMIC_KEY,on?'1':'0');}catch(e){}
  if(on&&!state.live){await startLive();if(!state.live){gmMic=false;try{localStorage.setItem(GMIC_KEY,'0');}catch(e){}return false;}}
  if(!on&&state.live&&!kvMic)stopLive();
  gmMic=!!on;if(live)live.pk=0;return gmMic;
}
function gmMicHit(at){
  if(!gm.on||gm.ended||gm.paused||(gm.midi&&midiInputs().length))return;
  const win=gmWin();let best=null;
  for(const n of gm.chart.notes){
    if(n.t-at>win)break;
    if(n.done||n.light||n.auto||Math.abs(at-n.t)>win)continue;
    if(!best||Math.abs(at-n.t)<Math.abs(at-best.t))best=n;
  }
  gm.micN=(gm.micN||0)+1;gm.micSrc=true;
  if(best)gmHit(best.lane,at,false);else gmHit(gm.chart.nLanes>>1,at,false);
  gm.micSrc=false;
}
function gmMidi(e){
  const [st,note,vel]=e.data;
  if((st&0xf0)!==0x90||!vel)return;
  /* la pédale du charley (44) envoie un « coup » à chaque fermeture : en partie, elle ne compte que dans « Avec le charley » */
  const id=note===HH_PEDAL?(gm.hh.length?'tss':null):GM_DRUM[note];if(!id)return;
  let t=ctx.currentTime;
  try{const o=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();if(o&&o.performanceTime)t=o.contextTime+(e.timeStamp-o.performanceTime)/1000;else t=ctx.currentTime-(performance.now()-e.timeStamp)/1000;}catch(err){}
  if(gm.hh.length&&(id==='tss'||id==='tchaa')){const a=gmToGame(t-midiLatency());if(gm.on&&!gm.ended&&!gm.paused&&!gm.watch){rjRec(a,id,vel/127);if(gm.srcN){gm.srcN.all++;gm.srcN.bat++;}}gmHHHit(a,null);return;}
  const lanes=GM_LANES[gm.game];let lane=lanes.findIndex(l=>l.ids.includes(id));
  if(lane<0)lane=lanes.length-1; /* Rebonds : tout ce qui n'est pas la grosse caisse va à droite */
  gmHit(lane,gmToGame(t-midiLatency()),false,{id,v:Math.max(0.15,vel/127),src:'midi'});
}
/* Pendant la partie : si l'horloge du son ne bouge plus (téléphone qui coupe le son), on la relance ;
   si elle reste figée, on arrête proprement et on recrée le son, au lieu d'un écran qui ne bouge plus. */
function gmStallCheck(){
  if(gm.paused)return false; /* pause voulue (VR) : le son est arrêté exprès */
  const T=ctx.currentTime,P=performance.now();
  if(T!==gm.stT){gm.stT=T;gm.stP=P;return false;}
  if(!gm.stP)gm.stP=P;
  const idle=P-gm.stP;
  /* on relance le son s'il s'est mis en pause, sans jamais arrêter la partie ni recréer le son */
  if(idle>600&&ctx.state!=='running'&&(!gm.stTry||P-gm.stTry>1000)){gm.stTry=P;ctx.resume().catch(()=>{});}
  return false;
}
/* La partie avance : notes ratées, reprises, vitesse. Appelée à chaque image, par l'écran ou par le casque. */
function gmUpdate(){
  const now=gmNow();
  if(gm.loop&&!gm.ended)gmLoopTick(now);
  gmDropTick();
  if(gm.chart.rounds&&!gm.ended)gmEchoAdapt(now);
  gmFfUi(now);
  if(!gm.ended){if(gmSteers())gmLandings(now);else gmMisses(now);if(gm.hh.length)gmHHMisses(now);}
  if(!gm.loop&&!gm.ended)gmCkCross(now);
  const prog=gm.loop?((now-gm.chart.A)/gm.chart.L%1+1)%1:now/gm.chart.dur;
  $('#gmProg').style.width=Math.max(0,Math.min(100,prog*100))+'%';
  return now;
}
/* En VR, c'est le casque qui fait avancer la partie, à sa cadence d'images. */
function gmVrStep(){
  if(!gm.on||gm.paused)return;
  gmStallCheck();gmTick();
  const now=gmUpdate();gmRecShow(now);
  if(gmLoopCheck(now))return;
  if(gm.watch&&gm.until&&now>gm.until){gmWatchNext();return;}
  if(gm.on&&!gm.ended&&now>gm.chart.dur+0.6){gm.ended=true;gmFinish(false);}
}
function gmFrame(){
  if(!gm.on)return;
  if(gmStallCheck())return;
  if(gm.vr){gm.raf=requestAnimationFrame(gmFrame);return;}
  const now=gmUpdate();
  const cx=$('#gmCv').getContext('2d');
  cx.setTransform(gm.dpr,0,0,gm.dpr,0,0);
  if(gmExoViewOn())gmDrawExo(cx,now);
  else ({couloirs:gmDrawLanes,rebonds:gmDrawHops,orbite:gmDrawOrbit,ecoute:gmDrawEcho})[gm.game](cx,now);
  gmRecShow(now);
  if(gm.gauge<=0.25&&!gm.ended){
    const gr=cx.createLinearGradient(0,gm.h,0,gm.h*0.72);
    gr.addColorStop(0,'rgba(255,90,60,'+(0.15+0.3*(1-gm.gauge/0.25)).toFixed(2)+')');gr.addColorStop(1,'rgba(255,90,60,0)');
    cx.fillStyle=gr;cx.fillRect(0,gm.h*0.72,gm.w,gm.h*0.28);
  }
  if(!gm.ended&&now>gm.chart.dur+0.6){gm.ended=true;gmFinish(false);return;}
  gm.raf=requestAnimationFrame(gmFrame);
}
const GM_POP={ok:'#7BE3A6',warn:'#F2BB4A',bad:'#FF8A70'};
function gmRound(cx,x,y,w,h,r){cx.beginPath();if(cx.roundRect)cx.roundRect(x,y,w,h,r);else cx.rect(x,y,w,h);}
/* Les mots sur les notes et les pads, si on ne les a pas cachés. */
const gmW=id=>gm.words==='non'?'':gm.words==='noms'?((DRUMS.find(d=>d.id===id)||{}).abbr||id):singleWord(dict,id);
/* « Noms des fûts » vaut aussi pour la batterie du haut, sur tous les écrans */
function padNames(){document.documentElement.toggleAttribute('data-noms',gm.words==='noms');const r=document.getElementById('rgWords');if(r)[...r.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===gm.words)));}
document.getElementById('rgWords').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;gm.words=b.dataset.v;gmSave();gmRender();padNames();});
function gmDrawLanes(cx,now){
  const W=gm.w,H=gm.h,n=gm.chart.nLanes,lw=W/n,hitY=H*0.8,beat=60/gm.curBpm;
  const fall=Math.max(1.1,2.4*beat),speed=(hitY-60)/fall,noteH=Math.max(16,Math.min(26,H*0.03));
  cx.fillStyle='#0B0E14';cx.fillRect(0,0,W,H);
  const lanes=GM_LANES[gm.game];
  for(let i=0;i<n;i++){
    const age=now-gm.flash[i],on=age>=0&&age<0.14;
    if(on){cx.fillStyle='rgba(255,255,255,'+(0.16*(1-age/0.14)).toFixed(3)+')';cx.fillRect(i*lw,0,lw,H);}
    if(i){cx.fillStyle='#262D39';cx.fillRect(i*lw-0.5,0,1,H);}
  }
  /* les temps défilent en filigrane */
  cx.fillStyle='#262D39';
  for(const b of gm.count.concat(gm.chart.beats)){
    const y=hitY-(b.t-now)*speed;
    if(y<0||y>H)continue;
    cx.fillRect(0,y,W,b.accent?2:1);
  }
  cx.font='700 13px "IBM Plex Mono",monospace';cx.textAlign='center';cx.textBaseline='middle';
  const mv=gmMemVis(now);
  for(const nt of gm.chart.notes){
    const y=hitY-(nt.t-now)*speed;
    if(y<-noteH)break;
    if(y>H+noteH||(nt.done&&nt.res!=='miss'))continue;
    const x=nt.lane*lw+5,w=lw-10;
    let ma=1;
    if(mv<1&&nt.res!=='miss'){ma=mv<=0?0:Math.max(0,Math.min(1,((nt.t-now)/fall-(1-mv))/0.12));if(ma<=0)continue;}
    cx.globalAlpha=(nt.res==='miss'?0.28:nt.light?0.22:1)*ma;
    cx.fillStyle=nt.res==='miss'?'#6F7A8C':gm.col[nt.id]||'#fff';
    gmRound(cx,x,y-noteH/2,w,noteH,5);cx.fill();
    if(nt.res!=='miss'){cx.fillStyle='#0B0E14';cx.fillText(gmW(nt.id),x+w/2,y+1,w-4);}
    cx.globalAlpha=1;
  }
  cx.fillStyle='#fff';cx.fillRect(0,hitY-1.5,W,3);
  /* un éclat à l'endroit de la note jouée */
  for(const b of gm.bursts){
    const a=now-b.t;if(a<0||a>0.3)continue;
    const k=a/0.3,x=(b.lane+0.5)*lw;
    cx.strokeStyle=gm.col[b.id]||'#fff';cx.lineWidth=4*(1-k);cx.globalAlpha=1-k;
    cx.beginPath();cx.ellipse(x,hitY,lw*0.3+lw*0.3*k,noteH*(0.6+1.4*k),0,0,Math.PI*2);cx.stroke();cx.globalAlpha=1;
  }
  /* le nom des pads sous la ligne */
  for(let i=0;i<n;i++){
    const id=lanes[i].ids[0],x=(i+0.5)*lw;
    const A=H-hitY,map=gm.kitMap==='couloir'&&A>=70;
    if(map){const sz=Math.min(lw*0.78,A*0.5,78);gmKitMap(cx,x,hitY+A*0.34,sz,lanes[i].ids,gm.bursts.some(b=>b.lane===i&&now-b.t>=0&&now-b.t<0.18));}
    cx.fillStyle=gm.col[id]||'#fff';cx.font='800 '+Math.min(map?14:17,lw*0.19)+'px "Bricolage Grotesque",system-ui,sans-serif';
    cx.fillText(gmW(id),x,hitY+A*(map?0.74:0.42),lw*0.92);
    if(matchMedia('(hover:hover)').matches){cx.fillStyle='#97A1B2';cx.font='500 '+(map?11:12)+'px "IBM Plex Mono",monospace';cx.fillText((n===8?'SDFGHJKL':'DFJK')[i],x,hitY+A*(map?0.92:0.68));}
  }
  if(gm.memOn){cx.textAlign='left';cx.fillStyle=now<gm.memHelp?'#FFD36B':'#97A1B2';cx.font='600 12px "IBM Plex Mono",monospace';
    cx.fillText(now<gm.memHelp?'Je te remontre les notes':gm.memV<=0?'De mémoire':'Les notes s\'effacent · étape '+gm.memS+'/4',8,hitY-14);cx.textAlign='center';}
  gmDrawPops(cx,now,i=>(i+0.5)*lw,hitY-44,lw);
  gmDrawCount(cx,now);
  gmKitSideDraw(now);
}
/* Une batterie vue de derrière (le batteur en bas), en tout petit : le ou les fûts du couloir sont allumés dans leur couleur. */
const GM_KIT_MAP=[ /* id, x, y (de -1 à 1), rayon, cymbale */
  ['poum',0,0.25,0.3,0],['pchi',-0.28,-0.98,0.14,1],['psch',-0.72,-0.72,0.26,1],['ding',0.8,-0.55,0.28,1],
  ['tss',-0.85,0.05,0.22,1],['tim',-0.24,-0.42,0.18,0],['doum',0.24,-0.42,0.2,0],['toum',0.68,0.42,0.26,0],['tchak',-0.46,0.52,0.22,0]];
/* plan de la batterie : celui de base, plus ce que tu as arrangé (déplacé, agrandi), gardé pour toutes les vues */
const GM_PLAN_KEY='poumtchak.kitplan';
let gmPlan={};try{gmPlan=JSON.parse(localStorage.getItem(GM_PLAN_KEY)||'{}')||{};}catch(e){gmPlan={};}
function gmKitPads(){return GM_KIT_MAP.map(([id,x,y,r,c])=>{const o=gmPlan[id];return o?[id,o[0],o[1],o[2],c]:[id,x,y,r,c];});}
function gmPlanSave(){try{localStorage.setItem(GM_PLAN_KEY,JSON.stringify(gmPlan));}catch(e){}}
function gmKitMap(cx,x,y,sz,ids,flash){
  const h=sz/2,on=new Set(ids);if(on.has('tchaa'))on.add('tss');
  cx.save();cx.globalAlpha=flash?1:0.92;
  for(const [id,px,py,r,cym] of gmKitPads()){
    const X=x+px*h,Y=y+py*h*0.8,R=r*h,lit=on.has(id),c=gm.col[id]||'#fff';
    cx.beginPath();
    if(id==='poum')cx.ellipse(X,Y,R,R*0.62,0,0,Math.PI*2);else cx.arc(X,Y,R,0,Math.PI*2);
    if(lit){cx.fillStyle=c;cx.globalAlpha=cym?0.75:1;cx.fill();cx.globalAlpha=1;cx.lineWidth=flash?3:1.6;cx.strokeStyle=flash?'#fff':c;cx.stroke();}
    else{cx.fillStyle='rgba(151,161,178,'+(cym?0.08:0.16)+')';cx.fill();cx.lineWidth=1;cx.strokeStyle='rgba(151,161,178,.45)';cx.stroke();}
    if(cym){cx.beginPath();cx.arc(X,Y,Math.max(1.2,R*0.16),0,Math.PI*2);cx.fillStyle=lit?'#0B0E14':'rgba(151,161,178,.5)';cx.fill();}
  }
  cx.restore();
}
/* La grande batterie : les fûts des prochaines notes s'allument de plus en plus fort à l'approche,
   un anneau se resserre sur le prochain coup, et le fût frappé flashe. */
/* les dessins des fûts (les mêmes que sur les pads du haut), en image pour le canvas : gris ou dans la couleur */
const gmIcoCache={};
function gmIco(id,col){
  const k=id+'|'+col;if(gmIcoCache[k])return gmIcoCache[k].complete?gmIcoCache[k]:null;
  const sym=document.getElementById('i-'+(id==='tchaa'?'tss':id));if(!sym)return null;
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="'+col+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+sym.innerHTML+'</svg>');
  gmIcoCache[k]=img;return null;
}
function gmKitSideDraw(now){
  const kc=$('#gmKit');if(kc.hidden||!kc.width)return;
  const cx=kc.getContext('2d'),r=kc.width/kc.clientWidth,W=kc.clientWidth,H=kc.clientHeight;
  cx.setTransform(r,0,0,r,0,0);cx.clearRect(0,0,W,H);
  const beat=60/gm.curBpm,la=Math.max(0.5,beat*1.5),heat={},next={},lanes=GM_LANES[gm.game]||[];
  const idOf=id=>id==='tchaa'?'tss':id;
  for(const n of gm.chart.notes){
    if(n.t>now+la)break;
    if(n.done||n.auto||n.t<now-0.05)continue;
    const id=idOf(n.id),k=1-Math.max(0,n.t-now)/la;
    heat[id]=Math.max(heat[id]||0,k);if(next[id]==null||n.t<next[id])next[id]=n.t;
  }
  const flash={};for(const b of gm.bursts){const a=now-b.t;if(a>=0&&a<0.2)flash[idOf(b.id)]=1-a/0.2;}
  const sz=Math.min(W*0.78,H*0.72),h=sz/2,x0=W/2,y0=H*0.46;
  cx.textAlign='center';cx.textBaseline='middle';
  for(const [id,px,py,rr,cym] of gmKitPads()){
    const X=x0+px*h,Y=y0+py*h*0.85,R=rr*h,c=gm.col[id]||'#fff',k=heat[id]||0,f=flash[id]||0;
    cx.beginPath();if(id==='poum')cx.ellipse(X,Y,R,R*0.62,0,0,Math.PI*2);else cx.arc(X,Y,R,0,Math.PI*2);
    cx.fillStyle='rgba(151,161,178,'+(cym?0.07:0.13)+')';cx.fill();
    if(k>0||f>0){cx.globalAlpha=Math.min(1,0.25+0.75*Math.max(k,f));cx.fillStyle=c;cx.fill();cx.globalAlpha=1;}
    cx.lineWidth=f>0?4:2;cx.strokeStyle=f>0?'#fff':k>0?c:'rgba(151,161,178,.5)';cx.stroke();
    {const lit=k>0||f>0,im=gmIco(id,lit?'#0B0E14':(gm.col[id]||'#97A1B2')),is=R*(id==='poum'?1.05:1.25);if(im)cx.drawImage(im,X-is/2,Y-is/2,is,is);}
    if(next[id]!=null){const d=Math.max(0,next[id]-now)/la;cx.beginPath();cx.arc(X,Y,R*(1+0.9*d),0,Math.PI*2);cx.lineWidth=2.5;cx.strokeStyle=c;cx.globalAlpha=0.35+0.65*(1-d);cx.stroke();cx.globalAlpha=1;}
    const lab=gm.words==='non'?'':gmW(id);
    if(lab&&lanes.some(l=>l.ids.includes(id))){cx.font='700 '+Math.max(11,Math.min(15,R*0.42))+'px "Hanken Grotesk",system-ui,sans-serif';cx.fillStyle=k>0||f>0?'#fff':'#97A1B2';cx.fillText(lab,X,Y+R+12,R*2.4);}
  }
  cx.font='500 12px "Hanken Grotesk",system-ui,sans-serif';cx.fillStyle='#6B7486';cx.fillText('vue de ton siège',x0,H-14);
}
/* ---------- Exercices du prof sur ordinateur : trois vues sans notes qui tombent ----------
   Le moteur reste celui des Couloirs (tempo, jugement des coups, bilan) : seul le dessin change.
   Partition : la mesure en mots, en gros, curseur au tempo, rythme noté en dessous, mesure suivante en petit.
   Batterie : vue du siège, le prochain fût s'allume, main gauche / main droite en couleur.
   Mains : main gauche en haut, main droite en bas, pied en dessous, coups alignés sur les temps. */
const gmExoViewOn=()=>gm.game==='couloirs'&&!gm.vr&&gm.exoView!=='couloirs'&&gmIsExo();
const GM_HAND_COL={l:'#5AA9FF',r:'#FF9F43',p:'#97A1B2'};
const GM_RIGHT=new Set(['tss','tchaa','ding','psch','pchi','toum']),GM_LEFT=new Set(['tchak','tim']);
/* quelle main (ou le pied) joue chaque fût d'un même instant : charley, cymbales et tom basse à droite,
   caisse claire et tom aigu à gauche ; si deux coups tombent sur la même main, l'un passe à l'autre */
function gmHands(ids){
  const out={},used={l:0,r:0};
  ids.forEach(id=>{if(id==='poum'){out[id]='p';return;}const h=GM_RIGHT.has(id)?'r':GM_LEFT.has(id)?'l':null;if(h){out[id]=h;used[h]++;}});
  ids.forEach(id=>{if(out[id])return;const h=used.r?'l':'r';out[id]=h;used[h]++;});
  if(used.l>1||used.r>1){const full=used.l>1?'l':'r',free=full==='l'?'r':'l';if(!used[free]){const id=ids.find(x=>out[x]===full&&!(full==='r'?GM_RIGHT:GM_LEFT).has(x))||ids.filter(x=>out[x]===full)[1];if(id)out[id]=free;}}
  return out;
}
/* quelle main pour chaque fût, réglable par exercice (Arranger : toucher un pad = G, D, G+D) */
const GM_EXOH_KEY='poumtchak.mainsexo';
function gmExoHandPref(){
  /* Indépendance : chaque pad garde la main de sa boucle (gauche ou droite), même la grosse caisse */
  if(gm.game==='vr'&&vrExo&&vrExo.ind){const L=indLoops(),o={};L.g.forEach(id=>{o[id]='l';});L.d.forEach(id=>{o[id]=o[id]?'lr':'r';});return o;}
  let o={};try{o=JSON.parse(localStorage.getItem(GM_EXOH_KEY)||'{}')||{};}catch(e){}const e=gm.game==='vr'&&vrExo?{name:vrExo.label}:gmExo(gm.rh);return (e&&o[e.name])||{};}
function gmExoHandSet(id,v){let o={};try{o=JSON.parse(localStorage.getItem(GM_EXOH_KEY)||'{}')||{};}catch(e){}const e=gmExo(gm.rh);if(!e)return;o[e.name]=Object.assign(o[e.name]||{},{[id]:v});try{localStorage.setItem(GM_EXOH_KEY,JSON.stringify(o));}catch(err){}if(gm.chart)gm.chart.hp=null;}
const gmPadHand=(id,pref)=>id==='poum'&&!pref[id]?'p':pref[id]||(GM_RIGHT.has(id)?'r':GM_LEFT.has(id)?'l':'r');
/* donne une main à chaque note de la partie ; un fût des deux mains va à la main libre, sinon à celle qui se repose depuis le plus longtemps */
function gmExoPlan(){
  const c=gm.chart;if(!c||c.hp)return;c.hp=1;
  const pref=gmExoHandPref(),last={l:-9,r:-9},N=c.notes;
  /* pour un fût des deux mains : la main qui doit ensuite partir vers un de ses fûts à elle le plus tôt */
  const own={l:[],r:[]};N.forEach(n=>{const h=gmPadHand(n.id,pref);if(h==='l'||h==='r')own[h].push(n.t);});
  const nextOwn=(h,t)=>{const a=own[h];for(let k=0;k<a.length;k++)if(a[k]>t+0.004)return a[k];return 1e9;};
  for(let i=0;i<N.length;){
    let j=i;while(j<N.length&&N[j].t-N[i].t<0.004)j++;
    const G=N.slice(i,j),used={l:0,r:0};
    G.forEach(n=>{const h=gmPadHand(n.id,pref);n.hand=h==='lr'?null:h;if(n.hand&&n.hand!=='p')used[n.hand]++;});
    G.forEach(n=>{if(n.hand)return;const nl=nextOwn('l',n.t),nr=nextOwn('r',n.t);const h=used.l&&!used.r?'r':used.r&&!used.l?'l':nl<nr?'l':nr<nl?'r':last.l<=last.r?'l':'r';n.hand=h;used[h]++;});
    if(used.l>1&&!used.r){const n=G.find(x=>x.hand==='l'&&gmPadHand(x.id,pref)!=='l')||G.filter(x=>x.hand==='l')[1];n.hand='r';}
    else if(used.r>1&&!used.l){const n=G.find(x=>x.hand==='r'&&gmPadHand(x.id,pref)!=='r')||G.filter(x=>x.hand==='r')[1];n.hand='l';}
    G.forEach(n=>{if(n.hand!=='p')last[n.hand]=n.t;});
    i=j;
  }
}
/* les coups d'une mesure, regroupés par instant */
function gmExoBar(b){
  const c=gm.chart,t0=c.bars[b],t1=c.bars[b+1];if(t0==null||t1==null)return null;
  const G=[];
  for(const n of c.notes){
    if(n.t<t0-1e-4)continue;if(n.t>=t1-1e-4)break;
    let g=G.find(x=>Math.abs(x.t-n.t)<0.004);if(!g){g={t:n.t,ns:[]};G.push(g);}
    g.ns.push(n);
  }
  G.sort((a,b2)=>a.t-b2.t);
  gmExoPlan();
  G.forEach((g,i)=>{const ids=g.ns.map(n=>n.id);g.ids=ids;const hh=gmHands(ids);g.hands={};g.ns.forEach(n=>{g.hands[n.id]=n.hand||hh[n.id];});g.dur=(i+1<G.length?G[i+1].t:t1)-g.t;
    g.word=gm.words==='noms'?ids.map(id=>(DRUMS.find(d=>d.id===id)||{}).abbr||id).join(' + '):comboWord(dict,ids);
    g.done=g.ns.every(n=>n.done);g.miss=g.ns.some(n=>n.res==='miss');g.ok=g.done&&!g.miss;});
  return {t0,t1,G};
}
const gmExoBarAt=now=>{const B=gm.chart.bars;let b=0;while(b+2<B.length&&B[b+1]<=now)b++;return b;};
function gmExoState(g,now){return g.ok?'ok':g.miss?'miss':g.t<now-0.12?'past':'todo';}
function gmExoCol(st,base){return st==='ok'?'#7BE3A6':st==='miss'?'#FF8A70':base;}
/* le curseur et les temps de la mesure */
function gmExoGrid(cx,x0,w,y0,y1,bar,now,beats){
  const d=bar.t1-bar.t0;
  cx.font='600 14px "IBM Plex Mono",monospace';cx.textAlign='center';cx.textBaseline='bottom';
  for(let k=0;k<beats;k++){const x=x0+w*k/beats;cx.strokeStyle=k?'rgba(151,161,178,.18)':'rgba(151,161,178,.4)';cx.lineWidth=k?1:2;cx.beginPath();cx.moveTo(x,y0);cx.lineTo(x,y1);cx.stroke();cx.fillStyle='rgba(151,161,178,.7)';cx.fillText(String(k+1),x+w/beats*0.5,y0-4);}
  const p=Math.max(0,Math.min(1,(now-bar.t0)/d)),x=x0+w*p;
  cx.strokeStyle='#F2BB4A';cx.lineWidth=4;cx.globalAlpha=now<bar.t0?0.3:1;cx.beginPath();cx.moveTo(x,y0);cx.lineTo(x,y1);cx.stroke();cx.globalAlpha=1;
}
/* portée de batterie : 5 lignes, chaque fût à sa hauteur (0 = ligne du bas, 1 = 1er interligne…), croix pour les cymbales */
const GM_STAFF={poum:[1],toum:[3],tchak:[5],doum:[6],tim:[7],ding:[8,'x'],tss:[9,'x'],tchaa:[9,'o'],psch:[10,'x'],pchi:[-1,'x']};
function gmExoNotes(cx,bar,x0,w,yMid,beatDur,now){
  const d=bar.t1-bar.t0,X=t=>x0+w*(t-bar.t0)/d,gap=Math.max(12,Math.min(22,gm.h*0.03)),yB=yMid+2*gap,Y=p=>yB-p*gap/2,yBeam=yMid-2*gap-3.2*gap;
  cx.strokeStyle='rgba(201,209,222,.55)';cx.lineWidth=1.5;
  for(let k=0;k<5;k++){cx.beginPath();cx.moveTo(x0-34,yB-k*gap);cx.lineTo(x0+w,yB-k*gap);cx.stroke();}
  /* clé de percussion : deux barres épaisses */
  cx.fillStyle='rgba(201,209,222,.8)';cx.fillRect(x0-28,Y(6),5,gap*2);cx.fillRect(x0-20,Y(6),5,gap*2);
  const hx=gap*0.42,hy=gap*0.32;
  bar.G.forEach(g=>{const x=X(g.t),st=gmExoState(g,now),col=gmExoCol(st,st==='past'?'#8A93A3':'#EEF1F6');
    cx.strokeStyle=col;cx.fillStyle=col;cx.lineWidth=2.4;let lo=-99;
    g.ids.forEach(id=>{const [p,k]=GM_STAFF[id]||[5],y=Y(p),hc=gm.col[id]||col;lo=Math.max(lo,y);
      cx.strokeStyle=hc;cx.fillStyle=hc;cx.globalAlpha=st==='past'?0.5:1;
      if(p>=10){cx.lineWidth=1.5;cx.beginPath();cx.moveTo(x-hx*1.8,Y(10));cx.lineTo(x+hx*1.8,Y(10));cx.stroke();cx.lineWidth=2.4;}
      if(k){cx.lineWidth=3.4;cx.beginPath();cx.moveTo(x-hx,y-hx);cx.lineTo(x+hx,y+hx);cx.moveTo(x+hx,y-hx);cx.lineTo(x-hx,y+hx);cx.stroke();
        if(k==='o'){cx.lineWidth=1.6;cx.beginPath();cx.arc(x,Y(11.4),gap*0.28,0,Math.PI*2);cx.stroke();cx.lineWidth=2.4;}}
      else{cx.beginPath();cx.ellipse(x,y,hx*1.25,hy*1.25,-0.35,0,Math.PI*2);cx.fill();}
      cx.globalAlpha=1;
    });
    cx.strokeStyle=col;cx.fillStyle=col;cx.lineWidth=2.4;
    g.sx=x+hx;cx.beginPath();cx.moveTo(g.sx,lo-1);cx.lineTo(g.sx,yBeam);cx.stroke();g.col=col;
  });
  /* croches : une barre, doubles croches : deux, regroupées par temps ; seule : crochet */
  const beams=g=>g.dur>=beatDur*0.95?0:g.dur>=beatDur*0.45?1:2;
  const byBeat={};bar.G.forEach(g=>{const k=Math.floor((g.t-bar.t0)/beatDur+1e-3);(byBeat[k]=byBeat[k]||[]).push(g);});
  Object.values(byBeat).forEach(L=>{
    L.forEach((g,i)=>{const nb=beams(g),x=g.sx;cx.fillStyle=g.col;cx.strokeStyle=g.col;for(let k=0;k<nb;k++){const yy=yBeam+k*7;
      if(L.length>1){const j=i<L.length-1?i+1:i-1,x2=L[j].sx;
        if(i<L.length-1)cx.fillRect(x,yy,x2-x,4.5);else if(nb>beams(L[i-1]))cx.fillRect(x-12,yy,12,4.5);}
      else{cx.beginPath();cx.moveTo(x,yy);cx.quadraticCurveTo(x+12,yy+8,x+9,yy+20);cx.stroke();}}});
  });
}
function gmExoPartition(cx,now,bar,next,W,H,beats,beatDur){
  const x0=90,w=W-180,yW=gm.exoNotes!=='non'?H*0.30:H*0.40,d=bar.t1-bar.t0,X=t=>x0+w*(t-bar.t0)/d;
  gmExoGrid(cx,x0,w,H*0.16,H*0.72,bar,now,beats);
  /* chaque mot tient dans sa place : la moitié de l'écart avec ses voisins, de chaque côté */
  const room=(L,X0,ww,t0,dd)=>L.map((g,i)=>{const x=X0+ww*(g.t-t0)/dd,a=i?x-(X0+ww*(L[i-1].t-t0)/dd):2*x-20,b=i<L.length-1?(X0+ww*(L[i+1].t-t0)/dd)-x:2*(W-x)-20;return Math.min(a,b);});
  const fit=(L,rm,max,font)=>{let f=max;L.forEach((g,i)=>{cx.font=font(max);const tw=cx.measureText(g.word).width;if(tw>0)f=Math.min(f,max*rm[i]*0.9/tw);});return f;};
  const F=f=>'800 '+Math.round(f)+'px "Bricolage Grotesque",system-ui,sans-serif';
  const rm=room(bar.G,x0,w,bar.t0,d),fs=Math.max(20,fit(bar.G,rm,Math.min(80,H*0.12),F));
  cx.textAlign='center';cx.textBaseline='middle';
  const nextG=bar.G.find(g=>!g.done&&g.t>=now-0.12);
  bar.G.forEach(g=>{const st=gmExoState(g,now),isN=g===nextG;
    cx.font=F(fs*(isN?1.08:1));
    cx.fillStyle=gmExoCol(st,isN?'#FFFFFF':st==='past'?'#6B7486':'#C9D1DE');
    cx.fillText(g.word,X(g.t),yW);
    if(isN){cx.fillStyle='#F2BB4A';cx.beginPath();cx.arc(X(g.t),yW+fs*0.72,6,0,Math.PI*2);cx.fill();}
  });
  if(gm.exoNotes!=='non')gmExoNotes(cx,bar,x0,w,H*0.62,beatDur,now);
  if(next){
    cx.fillStyle='#6B7486';cx.font='600 15px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='left';cx.fillText('Mesure suivante',x0,H*0.78);
    const nd=next.t1-next.t0,F2=f=>'700 '+Math.round(f)+'px "Bricolage Grotesque",system-ui,sans-serif';
    const fs2=Math.max(13,fit(next.G,room(next.G,x0,w,next.t0,nd),Math.min(32,fs*0.45),F2));
    cx.font=F2(fs2);cx.fillStyle='#97A1B2';cx.textAlign='center';
    next.G.forEach(g=>cx.fillText(g.word,x0+w*(g.t-next.t0)/nd,H*0.86));
  }
}
function gmExoHandsRows(cx,now,bar,W,H,beats){
  const x0=210,w=W-250,d=bar.t1-bar.t0,X=t=>x0+w*(t-bar.t0)/d;
  const rows={l:H*0.32,r:H*0.56,p:H*0.76};
  gmExoGrid(cx,x0,w,H*0.16,H*0.86,bar,now,beats);
  cx.textAlign='right';cx.textBaseline='middle';
  [['l','Main gauche'],['r','Main droite'],['p','Pied']].forEach(([h,lab])=>{
    cx.strokeStyle=GM_HAND_COL[h];cx.globalAlpha=0.35;cx.lineWidth=2;cx.beginPath();cx.moveTo(x0,rows[h]);cx.lineTo(x0+w,rows[h]);cx.stroke();cx.globalAlpha=1;
    cx.fillStyle=GM_HAND_COL[h];cx.font='800 '+(h==='p'?18:22)+'px "Hanken Grotesk",system-ui,sans-serif';cx.fillText(lab,x0-40,rows[h]);
  });
  const R=Math.max(12,Math.min(26,w/Math.max(8,bar.G.length*2)));
  const nextG=bar.G.find(g=>!g.done&&g.t>=now-0.12);
  bar.G.forEach(g=>{const st=gmExoState(g,now),x=X(g.t);
    g.ids.forEach(id=>{const h=g.hands[id],y=rows[h],r=h==='p'?R*0.8:R;
      cx.beginPath();cx.arc(x,y,r*(g===nextG?1.2:1),0,Math.PI*2);
      cx.fillStyle=st==='ok'?'#7BE3A6':st==='miss'?'#FF8A70':gm.col[id]||GM_HAND_COL[h];cx.globalAlpha=st==='past'?0.4:1;cx.fill();
      if(g===nextG){cx.lineWidth=3;cx.strokeStyle='#fff';cx.stroke();}
      cx.globalAlpha=1;cx.fillStyle='#EEF1F6';cx.font='700 13px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.fillText(gmW(id)||'',x,y+r+13,r*3);
    });
  });
}
/* vue Batterie : une petite batterie par main, avec seulement les fûts de cette main ;
   le coup à jouer est plein, le suivant à 60 %, celui d'après à 30 % ; trajet fléché pendant le décompte */
function gmExoKit(cx,now,bar,W,H){
  gmExoPlan();
  const N=gm.chart.notes,pads=gmKitPads(),P={};pads.forEach(p=>{P[p[0]]=p;});
  const own={l:new Set(),r:new Set()};N.forEach(n=>{if(n.hand==='l'||n.hand==='r')own[n.hand].add(n.id==='tchaa'?'tss':n.id);});
  const first=N.length?N[0].t:0,pre=now<first-0.05;
  const flash={};for(const b of gm.bursts){const a=now-b.t;if(a>=0&&a<0.5){const k=1-a/0.5;const h=b.note&&b.note.hand||'';flash[h+(b.id==='tchaa'?'tss':b.id)]=Math.max(flash[h+b.id]||0,k);}}
  gm.exoHits=[];
  const top=124,bot=H-(gm.arr?96:104),ph=bot-top,pw=W/2-30;
  [['l','Main gauche',15],['r','Main droite',W/2+15]].forEach(([h,lab,x0])=>{
    const hc=GM_HAND_COL[h],ids=[...own[h]].filter(id=>P[id]);
    cx.font='800 '+Math.round(Math.min(30,H*0.045))+'px "Hanken Grotesk",system-ui,sans-serif';cx.fillStyle=hc;cx.textAlign='center';cx.textBaseline='alphabetic';cx.fillText(lab,x0+pw/2,top-14);
    cx.strokeStyle=hc;cx.globalAlpha=0.25;cx.lineWidth=2;cx.beginPath();cx.roundRect?cx.roundRect(x0,top-4,pw,ph+8,18):cx.rect(x0,top-4,pw,ph+8);cx.stroke();cx.globalAlpha=1;
    if(!ids.length){cx.fillStyle='#6B7486';cx.font='600 16px "Hanken Grotesk",system-ui,sans-serif';cx.fillText('rien pour cette main',x0+pw/2,top+ph/2);return;}
    /* cadrage : les fûts de cette main remplissent le cadre */
    let bx0=9,bx1=-9,by0=9,by1=-9;ids.forEach(id=>{const [,px,py,r]=P[id];bx0=Math.min(bx0,px-r);bx1=Math.max(bx1,px+r);by0=Math.min(by0,py*0.85-r);by1=Math.max(by1,py*0.85+r);});
    const sc=Math.min((pw-40)/Math.max(0.3,bx1-bx0),(ph-56)/Math.max(0.3,by1-by0),Math.min(pw,ph)*0.9),ox=x0+pw/2-(bx0+bx1)/2*sc,oy=top+(ph-24)/2-(by0+by1)/2*sc;
    const XY=id=>{const [,px,py,r]=P[id];return [ox+px*sc,oy+py*0.85*sc,r*sc];};
    /* les prochains coups de cette main */
    const nx=[];for(const n of N){if(n.hand!==h||n.done||n.t<now-0.1)continue;const id=n.id==='tchaa'?'tss':n.id;if(!nx.length||nx[nx.length-1].t!==n.t)nx.push({t:n.t,id});if(nx.length>=3)break;}
    const lvl={};nx.forEach((x,k)=>{if(lvl[x.id]==null)lvl[x.id]=[1,0.6,0.3][k];});
    /* trajet : pendant le décompte en clair, ensuite en léger pour la mesure en cours */
    const seq=[],from=pre?first:bar.t0,to=pre?first+(gm.chart.barDur||2):bar.t1;
    for(const n of N){if(n.t<from-1e-3)continue;if(n.t>=to-1e-3)break;if(n.hand!==h)continue;const id=n.id==='tchaa'?'tss':n.id;if(!seq.length||seq[seq.length-1]!==id)seq.push(id);}
    if(seq.length>1){cx.save();cx.strokeStyle=hc;cx.fillStyle=hc;cx.globalAlpha=pre?0.95:0.22;cx.lineWidth=pre?4:3;
      for(let k=0;k+1<seq.length;k++){const [ax,ay,ar]=XY(seq[k]),[bx,by,br]=XY(seq[k+1]),d=Math.hypot(bx-ax,by-ay);if(d<1)continue;const ux=(bx-ax)/d,uy=(by-ay)/d,sx=ax+ux*(ar+6),sy=ay+uy*(ar+6),ex=bx-ux*(br+8),ey=by-uy*(br+8);
        cx.beginPath();cx.moveTo(sx,sy);cx.lineTo(ex,ey);cx.stroke();cx.beginPath();cx.moveTo(ex+ux*8,ey+uy*8);cx.lineTo(ex-uy*7-ux*4,ey+ux*7-uy*4);cx.lineTo(ex+uy*7-ux*4,ey-ux*7-uy*4);cx.fill();
        if(pre){const mx=(sx+ex)/2-uy*16,my=(sy+ey)/2+ux*16;cx.beginPath();cx.arc(mx,my,12,0,Math.PI*2);cx.fill();cx.fillStyle='#0B0E14';cx.font='900 14px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(String(k+1),mx,my+1);cx.fillStyle=hc;}}
      cx.restore();}
    ids.forEach(id=>{
      const [X,Y,R]=XY(id),c=gm.col[id]||'#fff',k=lvl[id]||0,f=flash[h+id]||0,cym=P[id][4];
      cx.beginPath();if(id==='poum')cx.ellipse(X,Y,R,R*0.62,0,0,Math.PI*2);else cx.arc(X,Y,R,0,Math.PI*2);
      cx.fillStyle=c;cx.globalAlpha=0.12+0.88*Math.max(k,f*0.8);cx.fill();cx.globalAlpha=1;
      cx.lineWidth=k===1?5:2;cx.strokeStyle=k===1?hc:f>0?'#fff':c;cx.globalAlpha=k===1||f>0?1:0.55;cx.stroke();cx.globalAlpha=1;
      if(gm.arr){cx.setLineDash([6,5]);cx.strokeStyle='#fff';cx.lineWidth=1.5;cx.beginPath();cx.arc(X,Y,R+5,0,Math.PI*2);cx.stroke();cx.setLineDash([]);
        cx.fillStyle='#fff';cx.beginPath();cx.arc(X+R*0.71,Y+R*0.71,7,0,Math.PI*2);cx.fill();}
      if(k===1&&nx.length&&!gm.arr){const dd=Math.max(0,Math.min(1,(nx[0].t-now)/Math.max(0.4,60/gm.curBpm)));cx.beginPath();cx.arc(X,Y,R*(1.08+0.5*dd),0,Math.PI*2);cx.lineWidth=4;cx.strokeStyle=hc;cx.globalAlpha=0.35+0.65*(1-dd);cx.stroke();cx.globalAlpha=1;}
      const lit=k>0.5||f>0.3,im=gmIco(id,lit?'#0B0E14':c),is=R*1.15;if(im)cx.drawImage(im,X-is/2,Y-is/2,is,is);
      cx.font='700 '+Math.round(Math.max(14,Math.min(20,R*0.38)))+'px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='top';cx.fillStyle=k>0?'#fff':'#97A1B2';
      const pref=gmExoHandPref()[id];cx.fillText((gmW(id)||'')+(pref==='lr'?' (G+D)':''),X,Y+R+6);
      gm.exoHits.push({id,h,X,Y,R,sc});
    });
    if(nx.length&&!gm.arr){cx.font='700 '+Math.round(Math.min(22,H*0.032))+'px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='alphabetic';cx.fillStyle='#EEF1F6';
      cx.fillText('Maintenant : '+(gmW(nx[0].id)||nx[0].id)+(nx[1]?'  ·  ensuite : '+(gmW(nx[1].id)||nx[1].id):''),x0+pw/2,bot+34);}
  });
  /* le pied : un rappel en bas au milieu */
  const kick=N.find(n=>n.id==='poum'&&!n.done&&n.t>=now-0.1);
  if(kick&&kick.t-now<Math.max(0.5,60/gm.curBpm)){cx.fillStyle=gm.col.poum||'#5A7BFF';cx.font='800 20px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='alphabetic';cx.fillText('pied : '+(gmW('poum')||'poum'),W/2,gm.arr?H-70:bot+34);}
  if(pre&&!gm.arr){cx.fillStyle='#F2BB4A';cx.font='800 22px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.fillText('Le trajet de la 1re mesure, avant de commencer',W/2,H-22);}
  if(gm.arr){cx.fillStyle='#F2BB4A';cx.font='700 16px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='alphabetic';
    cx.fillText('Arranger : glisse un pad pour le déplacer, tire le point blanc (ou la molette) pour sa taille.',W/2,H-46);
    cx.fillText('Touche un pad sans le bouger pour changer de main : G, D, puis G+D. Rappuie sur « Arranger » pour reprendre.',W/2,H-22);}
}
/* Arranger : la partie est en pause, on déplace et redimensionne les pads, c'est gardé */
function gmArrSet(on){
  if(!gm.on)return;gm.arr=!!on;
  gm.paused=gm.arr;if(gm.arr)ctx.suspend().catch(()=>{});else{gmPlanSave();ctx.resume().catch(()=>{});}
  gmExoViewMark();
}
function gmArrHit(e){const r=$('#gmCv').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null;
  (gm.exoHits||[]).forEach(p=>{const d=Math.hypot(x-p.X,y-p.Y);if(d<=p.R+12&&(!best||d<best.d))best=Object.assign({d,x,y},p);});return best;}
function gmArrDown(e){
  const p=gmArrHit(e);if(!p)return;e.preventDefault();
  const base=(gmKitPads().find(q=>q[0]===p.id)||[]).slice(1,4),hx=p.X+p.R*0.71,hy=p.Y+p.R*0.71,size=Math.hypot(p.x-hx,p.y-hy)<16;
  const st={x:p.x,y:p.y,moved:false};
  const mv=ev=>{const r=$('#gmCv').getBoundingClientRect(),dx=ev.clientX-r.left-st.x,dy=ev.clientY-r.top-st.y;if(Math.hypot(dx,dy)>4)st.moved=true;if(!st.moved)return;
    if(size){const d0=Math.hypot(st.x-p.X,st.y-p.Y),d1=Math.hypot(ev.clientX-r.left-p.X,ev.clientY-r.top-p.Y);gmPlan[p.id]=[base[0],base[1],Math.max(0.08,Math.min(0.6,base[2]*d1/Math.max(8,d0)))];}
    else gmPlan[p.id]=[Math.max(-1.6,Math.min(1.6,base[0]+dx/p.sc)),Math.max(-1.6,Math.min(1.6,base[1]+dy/(p.sc*0.85))),base[2]];};
  const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);
    if(!st.moved){const cur=gmExoHandPref()[p.id]||gmPadHand(p.id,{});gmExoHandSet(p.id,cur==='l'?'r':cur==='r'?'lr':'l');}else gmPlanSave();};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);
}
function gmDrawExo(cx,now){
  const W=gm.w,H=gm.h;
  cx.fillStyle='#0B0E14';cx.fillRect(0,0,W,H);
  const e=gmExo(gm.rh),m=METERS[e&&e.meter]||METERS['44'],beats=m.beats,beatDur=60/gm.curBpm;
  const b=gmExoBarAt(now),bar=gmExoBar(b),next=gmExoBar(b+1);
  if(!bar){gmDrawCount(cx,now);return;}
  cx.fillStyle='#6B7486';cx.font='600 14px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='left';cx.textBaseline='top';
  cx.fillText((e?e.name+' · ':'')+'mesure '+(b+1)+' sur '+(gm.chart.bars.length-1)+' · vue '+GM_EXO_VIEWS[gm.exoView].toLowerCase()+' (touche V pour changer)',16,64);
  if(gm.exoView==='partition')gmExoPartition(cx,now,bar,next,W,H,beats,beatDur);
  else if(gm.exoView==='mains')gmExoHandsRows(cx,now,bar,W,H,beats);
  else gmExoKit(cx,now,bar,W,H);
  gmDrawPops(cx,now,()=>W/2,H*0.93,240,true);
  gmDrawCount(cx,now);
}
function gmExoViewCycle(){if(gm.arr)gmArrSet(false);const K=Object.keys(GM_EXO_VIEWS);gm.exoView=K[(K.indexOf(gm.exoView)+1)%K.length];gmSave();gmExoViewMark();if(gm.on)gmSize();}
function gmExoViewMark(){
  const b=$('#gmView');if(b){b.hidden=!(gm.game==='couloirs'&&gmIsExo()&&!gm.vr);b.textContent='Vue : '+GM_EXO_VIEWS[gm.exoView]+' ›';}
  const ar=$('#gmArr'),kitV=!!(b&&!b.hidden&&gm.exoView==='batterie');if(ar){ar.hidden=!kitV;ar.setAttribute('aria-pressed',String(!!gm.arr));ar.textContent=gm.arr?'Reprendre ▶':'Arranger';}
  const rs=$('#gmArrReset');if(rs)rs.hidden=!(kitV&&gm.arr);
  const sg=$('#gmExoView');if(sg)[...sg.children].forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===gm.exoView)));
  const nt=$('#gmExoNotes');if(nt)[...nt.children].forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===gm.exoNotes)));
  const row=$('#gmExoRow');if(row)row.hidden=!(gm.game==='couloirs'&&gmIsExo());
}
function gmDrawPops(cx,now,xOf,y,lw,one){
  if(gm.popAt==='cache')return;
  if(gm.popAt==='haut'){xOf=()=>gm.w/2;y=gm.h*0.24;lw=Math.max(lw,110);one=true;}
  cx.textAlign='center';
  for(const p of one?gm.pops.slice(-1):gm.pops){
    const a=now-p.t,life=p.sub?0.9:0.55;if(a<0||a>life)continue;
    cx.globalAlpha=1-a/life;cx.fillStyle=GM_POP[p.kind];
    cx.font='800 '+Math.min(19,lw*0.24)+'px "Bricolage Grotesque",system-ui,sans-serif';
    const x0=xOf(p.lane);if(x0===-999)continue;
    const x=Math.max(60,Math.min(gm.w-60,x0)),yy=y-a*40;
    cx.fillText(p.txt,x,yy);
    /* pourquoi « Bien » et pas « Parfait » : le sens et l'écart */
    if(p.sub){cx.font='600 12px "Hanken Grotesk",system-ui,sans-serif';cx.fillStyle='#D5DBE5';cx.fillText(p.sub,x,yy+17);}
  }
  cx.globalAlpha=1;
}
function gmDrawCount(cx,now){
  if(now>=gm.from||!gm.count.length)return;
  const left=Math.ceil((gm.from-now)/gm.countBeat);
  cx.fillStyle='#fff';cx.textAlign='center';cx.textBaseline='middle';
  cx.font='800 64px "Bricolage Grotesque",system-ui,sans-serif';
  cx.fillText(String(left),gm.w/2,gm.h*0.36);
}
/* Rebonds : la piste en perspective. La balle reste au même endroit de l'écran, les tuiles arrivent. */
function gmDrawHops(cx,now){
  const W=gm.w,H=gm.h,ns=gm.chart.notes,beat=60/gm.curBpm;
  const hor=H*0.26,ground=H*0.74,S=1/Math.max(0.42,beat*0.8); /* S : profondeur parcourue par seconde */
  const unit=W*0.42,proj=(z,X)=>{const p=1/(1+Math.max(-0.55,z)*1.15);return {y:hor+(ground-hor)*p,x:W/2+X*unit*p,p};};
  const skyT=Math.max(0,Math.min(1,now/gm.chart.dur));
  const g=cx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'hsl('+Math.round(235-70*skyT)+',45%,13%)');g.addColorStop(1,'#07090E');
  cx.fillStyle=g;cx.fillRect(0,0,W,H);
  /* anneaux au rythme, au fond */
  const phase=((now%beat)+beat)%beat/beat;
  cx.strokeStyle='rgba(255,255,255,.12)';cx.lineWidth=2;
  for(let i=0;i<3;i++){cx.beginPath();cx.arc(W/2,hor,(phase+i)*W*0.14,Math.PI,0);cx.stroke();}
  /* rails */
  cx.strokeStyle='rgba(255,255,255,.14)';cx.lineWidth=1;
  [-1,1].forEach(s=>{const a=proj(8,s),b=proj(-0.5,s);cx.beginPath();cx.moveTo(a.x,a.y);cx.lineTo(b.x,b.y);cx.stroke();});
  const Xof=n=>n.lane===0?-0.5:0.5,hopLen=Math.min(0.24,Math.max(0.1,0.3*S*beat/2)),hw=0.46;
  /* du plus loin au plus près */
  let idx=ns.length-1;
  for(;idx>=0;idx--){
    const n=ns[idx],z=(n.t-now)*S;
    if(z>8)continue;
    if(z<-0.55||n.res==='old')break;
    const X=Xof(n),a=proj(z+hopLen,X),b=proj(z-hopLen,X);
    const col=n.res==='miss'?'#3A4250':gm.col[n.id]||'#fff';
    const lit=n.done&&n.res&&n.res!=='miss';
    cx.globalAlpha=Math.min(1,(8-z)/2);
    cx.fillStyle=col;
    cx.beginPath();
    cx.moveTo(b.x-hw*unit*b.p,b.y);cx.lineTo(b.x+hw*unit*b.p,b.y);
    cx.lineTo(a.x+hw*unit*a.p,a.y);cx.lineTo(a.x-hw*unit*a.p,a.y);cx.closePath();cx.fill();
    if(lit){cx.fillStyle='rgba(255,255,255,.55)';cx.fill();}
    /* l'épaisseur de la tuile, et son mot quand elle approche */
    const edge=Math.max(2,10*b.p);
    cx.fillStyle=col;cx.fillRect(b.x-hw*unit*b.p,b.y,2*hw*unit*b.p,edge);
    cx.fillStyle='rgba(0,0,0,.38)';cx.fillRect(b.x-hw*unit*b.p,b.y,2*hw*unit*b.p,edge);
    if(n.res!=='miss'&&b.p>0.4&&b.y-a.y>16){cx.fillStyle='#0B0E14';cx.font='800 '+Math.round(11+9*Math.min(1,b.p))+'px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(gmW(n.id),(a.x+b.x)/2,(a.y+b.y)/2);}
    /* Glisser, Incliner : le point où la balle a rebondi, en couleur (vert centré, ambre à côté, rouge raté) */
    if(n.dx!=null){
      const q=proj(z,X+Math.max(-0.75,Math.min(0.75,n.dx))),ad=Math.abs(n.dx);
      cx.globalAlpha=Math.min(1,(8-z)/2);
      cx.fillStyle=ad<=0.25?GM_POP.ok:ad<0.5?GM_POP.warn:GM_POP.bad;
      cx.strokeStyle='#0B0E14';cx.lineWidth=2;
      cx.beginPath();cx.ellipse(q.x,q.y,Math.max(4,11*q.p),Math.max(2.5,6*q.p),0,0,Math.PI*2);cx.fill();cx.stroke();
      cx.globalAlpha=1;
    }
    if(n.res==='miss'){cx.strokeStyle='#0B0E14';cx.lineWidth=2;cx.beginPath();cx.moveTo(a.x-8*a.p,a.y);cx.lineTo(b.x+6*b.p,(a.y+b.y)/2);cx.lineTo(b.x-4*b.p,b.y);cx.stroke();}
    cx.globalAlpha=1;
  }
  /* la balle (ou les deux) : entre la dernière tuile et la suivante de la même balle */
  const i=gmIdx(now),r=Math.max(14,Math.min(26,W*0.05));
  /* la balle rejoint le doigt en un dixième de seconde, quelle que soit la cadence de l'écran */
  const pn=performance.now(),dt=Math.max(0,Math.min(0.1,(pn-(gm.vt||pn))/1000)),f=1-Math.exp(-dt*28);gm.vt=pn;
  gm.vx+=(gm.sx-gm.vx)*f;
  gm.vx2+=(gmBallX(1,now)-gm.vx2)*f;
  const balls=[0];
  if(gmTwo()&&i>=GM_TWO_FROM-2)balls.push(1);
  balls.forEach(k=>{
    let pi=-1,ni=-1;
    for(let q=i-1;q>=0&&pi<0;q--)if(gmBallOf(q)===k)pi=q;
    for(let q=i;q<ns.length&&ni<0;q++)if(gmBallOf(q)===k)ni=q;
    const A=ns[pi],B=ns[ni];
    const ta=A?A.t:B?B.t-beat*(k?2:1):0,tb=B?B.t:ta+beat;
    const span=Math.max(0.05,tb-ta),u=Math.max(0,Math.min(1,(now-ta)/span));
    const xa=A?Xof(A):B?Xof(B):0,xb=B?Xof(B):xa,su=u*u*(3-2*u);
    let bx=W/2+(gmSteers()?(k?gm.vx2:gm.vx):xa+(xb-xa)*su)*unit;
    const hopMax=H*0.2,hop=hopMax*Math.min(1,0.35+span/0.8)*4*u*(1-u);
    let fall=0,fade=1;
    if(gm.ended&&gm.fallAt!=null){const q=now-gm.fallAt;fall=q*q*1400;}
    if(gm.drop&&gm.drop.k===k){const e=ctx.currentTime-gm.drop.real,kk=e/GM_DROP;fall=e*e*gm.h*0.55;bx=W/2+gm.drop.x*unit;fade=Math.max(0,1-kk*kk);}
    if(!fall){
      cx.fillStyle='rgba(0,0,0,'+(0.55-0.3*hop/hopMax).toFixed(3)+')';
      cx.beginPath();cx.ellipse(bx,ground+r*0.2,r*(1.2-0.4*hop/hopMax),r*0.32,0,0,Math.PI*2);cx.fill();
    }
    const by=ground-r-hop+fall,squash=u<0.1||u>0.92?0.86:1;
    const bg=cx.createRadialGradient(bx-r*0.3,by-r*0.3,r*0.1,bx,by,r);
    bg.addColorStop(0,'#fff');bg.addColorStop(1,k?'#E0A92E':'#B9C4D8');
    cx.globalAlpha=fade;cx.fillStyle=bg;cx.beginPath();cx.ellipse(bx,by,r/squash,r*squash,0,0,Math.PI*2);cx.fill();cx.globalAlpha=1;
  });
  if(gmTwo()&&i>=GM_TWO_FROM-2&&i<GM_TWO_FROM+3){cx.fillStyle='#FFD479';cx.font='800 18px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText('Une deuxième balle !',W/2,H*0.14);}
  /* un anneau sur la tuile qu'on vient de jouer */
  for(const b of gm.bursts){
    const a=now-b.t;if(a<0||a>0.3)continue;
    const k=a/0.3,x=W/2+(b.lane===0?-0.5:0.5)*unit;
    cx.strokeStyle=gm.col[b.id]||'#fff';cx.lineWidth=5*(1-k);cx.globalAlpha=1-k;
    cx.beginPath();cx.ellipse(x,ground,W*0.08+W*0.14*k,12+22*k,0,0,Math.PI*2);cx.stroke();cx.globalAlpha=1;
  }
  /* les deux côtés de l'écran */
  const zone=H*0.86;
  if(gmSteers()){
    cx.fillStyle='#B7C0CF';cx.font='700 16px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';
    const mute=gm.ctl==='incliner'&&!gm.tiltSeen&&now>gm.chart.start+1.5;
    cx.fillText(gm.ctl==='glisser'||mute?(mute?'Capteur muet : glisse le doigt':gmTwo()?'Un doigt par balle : moitié gauche, moitié droite':'Touche ou glisse : gauche ou droite'):'Incline le téléphone',W/2,zone);
  }else{
    /* Frapper : deux zones de frappe dessinées (gauche poum, droite tchak), celle de la prochaine tuile s'allume */
    const nx=ns.find(n=>!n.done&&n.t>=now-0.05),soon=nx?Math.max(0,1-(nx.t-now)/Math.max(0.25,beat)):0;
    [['poum',0],['tchak',1]].forEach(([id,k])=>{
      const x0=k*W/2+12,y0=Math.max(ground+18,zone-56),w=W/2-24,h=Math.min(H-12,zone+46)-y0;
      const on=nx&&nx.lane===k?soon:0;
      cx.save();cx.beginPath();if(cx.roundRect)cx.roundRect(x0,y0,w,h,18);else cx.rect(x0,y0,w,h);
      cx.globalAlpha=0.07+0.16*on;cx.fillStyle=gm.col[id]||'#fff';cx.fill();
      cx.globalAlpha=0.35+0.55*on;cx.lineWidth=2+2*on;cx.strokeStyle=gm.col[id]||'#fff';cx.setLineDash(on?[]:[8,6]);cx.stroke();
      cx.restore();
    });
  }
  if(!gmSteers())[['poum',0],['tchak',1]].forEach(([id,k])=>{
    const age=now-gm.flash[k],x=k*W/2;
    if(age>=0&&age<0.14){cx.fillStyle='rgba(255,255,255,'+(0.16*(1-age/0.14)).toFixed(3)+')';cx.fillRect(x,0,W/2,H);}
    cx.fillStyle=gm.col[id];cx.font='800 21px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';
    cx.fillText(gmW(id),x+W/4,zone);
    if(matchMedia('(hover:hover)').matches){cx.fillStyle='#97A1B2';cx.font='500 12px "IBM Plex Mono",monospace';cx.fillText('FJ'[k],x+W/4,zone+24);}
  });
  if(!gmSteers()){cx.fillStyle='rgba(255,255,255,.14)';cx.fillRect(W/2-0.5,zone-24,1,48);}
  gmDrawPops(cx,now,k=>k==='hh'?-999:W/2+(k===0?-0.5:0.5)*W*0.42,ground-70,W/4);
  if(gm.hh.length)gmDrawHH(cx,now);
  gmDrawCount(cx,now);
}
/* Orbite : le point fait un tour par mesure, en suivant les mesures réelles du chant. Chaque lune
   apparaît un tour à l'avance, là où le point la touchera. */
function gmLap(t){
  const b=gm.chart.bars,n=b.length-1;
  if(t<b[0])return (t-b[0])/gm.chart.barDur;
  if(t>=b[n])return n+(t-b[n])/gm.chart.barDur;
  let lo=0,hi=n;while(hi-lo>1){const m=(lo+hi)>>1;if(b[m]<=t)lo=m;else hi=m;}
  return lo+(t-b[lo])/(b[lo+1]-b[lo]);
}
function gmDrawOrbit(cx,now){
  const W=gm.w,H=gm.h,c=gm.chart,mx=W/2,my=H*0.5,R=Math.min(W*0.4,H*0.3),TAU=Math.PI*2;
  const pos=l=>{const a=(l%1)*TAU-Math.PI/2;return {x:mx+Math.cos(a)*R,y:my+Math.sin(a)*R,a};};
  cx.fillStyle='#090B14';cx.fillRect(0,0,W,H);
  /* un ciel fixe, tiré d'une suite régulière : rien à garder en mémoire */
  cx.fillStyle='rgba(255,255,255,.28)';
  for(let i=1;i<=46;i++)cx.fillRect((i*0.618034%1)*W,(i*0.754877%1)*H,i%5?1:2,i%5?1:2);
  const lapNow=gmLap(now),beatPos=lapNow*c.perBar,sinceBeat=(beatPos%1+1)%1;
  const flash=now-gm.flash[0];
  /* le soleil bat la mesure */
  const pulse=1+0.1*Math.max(0,1-sinceBeat*3.2),sun=R*0.27*pulse;
  const sg=cx.createRadialGradient(mx,my,sun*0.1,mx,my,sun*1.9);
  sg.addColorStop(0,gm.col.tss||'#F2BB4A');sg.addColorStop(0.5,gm.col.tss||'#F2BB4A');sg.addColorStop(1,'rgba(0,0,0,0)');
  cx.fillStyle=sg;cx.beginPath();cx.arc(mx,my,sun*1.9,0,TAU);cx.fill();
  const combo=Math.min(4,1+Math.floor(gm.sc.streak/8));
  if(combo>1){cx.fillStyle='#0B0E14';cx.font='800 '+Math.round(sun*0.8)+'px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText('×'+combo,mx,my+1);}
  /* l'orbite et ses temps */
  cx.strokeStyle=flash>=0&&flash<0.12?'rgba(255,255,255,.6)':'rgba(255,255,255,.2)';cx.lineWidth=2;
  cx.beginPath();cx.arc(mx,my,R,0,TAU);cx.stroke();
  cx.fillStyle='rgba(255,255,255,.4)';
  const base=Math.max(6,Math.min(13,R*0.08));
  for(let k=0;k<c.perBar;k++){const p=pos(k/c.perBar),L=k?5:10;cx.save();cx.translate(p.x,p.y);cx.rotate(p.a);cx.fillRect(base*1.6,-1,L,2);cx.restore();}
  /* les lunes du prochain tour */
  const nxt=c.notes.slice(gm.nextMiss,gm.nextMiss+4).find(n=>!n.done);
  for(const n of c.notes){
    if(n.t<now-0.5)continue;
    const l=gmLap(n.t),ahead=l-lapNow;
    if(ahead>=1)break;
    if(n.done&&n.res!=='miss')continue;
    const p=pos(l),big=n.id==='poum'?1.25:n.id==='tchak'?1:0.68,near=Math.max(0,1-ahead);
    cx.globalAlpha=n.res==='miss'?0.3:Math.min(1,0.38+near*near*0.9);
    cx.fillStyle=n.res==='miss'?'#6F7A8C':gm.col[n.id]||'#fff';
    cx.beginPath();cx.arc(p.x,p.y,base*big*(n.res==='miss'?0.7:1),0,TAU);cx.fill();
    cx.globalAlpha=1;
    if(n===nxt){cx.strokeStyle='#fff';cx.lineWidth=2.5;cx.beginPath();cx.arc(p.x,p.y,base*big+5,0,TAU);cx.stroke();}
  }
  /* la traîne s'allonge avec la série, et le point */
  const dot=pos(lapNow),tail=Math.min(0.32,0.05+gm.sc.streak*0.008);
  for(let i=0;i<12;i++){
    const a1=dot.a-tail*TAU*i/12,a2=dot.a-tail*TAU*(i+1)/12;
    cx.strokeStyle='rgba(255,255,255,'+(0.5*(1-i/12)).toFixed(3)+')';cx.lineWidth=Math.max(1,base*0.8*(1-i/12));
    cx.beginPath();cx.arc(mx,my,R,a2,a1);cx.stroke();
  }
  cx.fillStyle='#fff';cx.beginPath();cx.arc(dot.x,dot.y,base*0.95,0,TAU);cx.fill();
  for(const b of gm.bursts){
    const a=now-b.t;if(a<0||a>0.35)continue;
    const k=a/0.35,p=pos(gmLap(b.note.t));
    cx.strokeStyle=gm.col[b.id]||'#fff';cx.lineWidth=4*(1-k);cx.globalAlpha=1-k;
    cx.beginPath();cx.arc(p.x,p.y,base+base*2.5*k,0,TAU);cx.stroke();cx.globalAlpha=1;
  }
  cx.textBaseline='middle';
  gmDrawPops(cx,now,()=>mx,my-R-34,W/2,true);
  cx.fillStyle='#B7C0CF';cx.font='700 16px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';
  cx.fillText(matchMedia('(hover:hover)').matches?'Tape, ou barre d\'espace, quand le point arrive sur la lune entourée':'Tape quand le point touche la lune entourée',mx,Math.min(H-34,my+R+60));
  /* le décompte des quatre derniers temps avant la première lune, sur un chant aussi */
  const beatT=c.spacing*c.sub,left=Math.ceil((gm.firstT-now)/beatT);
  if(now<gm.firstT&&left<=c.perBar){cx.fillStyle='#090B14';cx.beginPath();cx.arc(mx,my,sun*1.2,0,TAU);cx.fill();cx.fillStyle='#fff';cx.font='800 '+Math.round(sun*1.1)+'px "Bricolage Grotesque",system-ui,sans-serif';cx.fillText(String(left),mx,my+1);}
}
/* Écoute puis rejoue : pendant qu'on rejoue, rien d'autre que les deux zones. Le verdict vient après. */
function gmEchoRound(now){
  const R=gm.chart.rounds;let i=0;
  while(i+1<R.length&&R[i+1].t<=now)i++;
  return i;
}
function gmEchoPct(i){
  const ns=gm.chart.notes.filter(n=>n.r===i&&!n.auto),x=gm.taps.filter(t=>t.r===i).length;
  const tot=ns.length+x;
  return tot?Math.round(100*ns.reduce((v,n)=>v+(n.res==='perfect'||n.res==='good'?1:n.res==='approx'?0.5:0),0)/tot):0;
}
function gmDrawEcho(cx,now){
  const W=gm.w,H=gm.h,c=gm.chart,i=gmEchoRound(now),r=c.rounds[i],beatOf=(a,b)=>(b-a)/c.perBar;
  cx.fillStyle='#0B0E14';cx.fillRect(0,0,W,H);
  const zones=c.nLanes;
  for(let k=0;k<zones;k++){
    const age=now-gm.flash[k],zw=W/zones,x=k*zw;
    if(age>=0&&age<0.14){cx.fillStyle='rgba(255,255,255,'+(0.16*(1-age/0.14)).toFixed(3)+')';cx.fillRect(x,0,zw,H);}
  }
  if(zones>1){cx.fillStyle='#262D39';cx.fillRect(W/2-0.5,H*0.72,1,H*0.2);}
  cx.textAlign='center';cx.textBaseline='middle';
  cx.fillStyle='#97A1B2';cx.font='600 15px "IBM Plex Mono",monospace';
  cx.fillText((i+1)+' / '+c.rounds.length,W/2,H*0.13);
  const big=(t,y)=>{cx.fillStyle='#fff';cx.font='800 '+Math.min(46,W*0.11)+'px "Bricolage Grotesque",system-ui,sans-serif';cx.fillText(t,W/2,y);};
  const small=(t,y,col)=>{cx.fillStyle=col||'#B7C0CF';cx.font='600 16px "Hanken Grotesk",system-ui,sans-serif';cx.fillText(t,W/2,y);};
  const digit=(end,start)=>{cx.fillStyle='#fff';cx.font='800 64px "Bricolage Grotesque",system-ui,sans-serif';cx.fillText(String(Math.max(1,Math.ceil((end-now)/beatOf(start,end)))),W/2,H*0.42);};
  const say=t=>{if(gm.said!==t){gm.said=t;$('#gmSay').textContent=t;}};
  /* peu de texte pendant la manche : un mot (Écoute, À toi), le décompte, et le motif */
  if(now<r.listen){say('Manche '+(i+1)+' : écoute.');big('Écoute',H*0.28);digit(r.listen,r.t);}
  else if(now<r.count2){
    const guide=gmEPref().guide==='oui',y=guide?H*0.26:H*0.4;
    big('Écoute',y);
    if(guide)gmDrawEchoGuide(cx,r,(now-r.listen)%r.L);
  }
  else if(now<r.play){say('À toi, après quatre clics.');big('À toi',H*0.28);digit(r.play,r.count2);}
  else if(now<r.end){
    const p=now<r.passes[1].t?0:1,P=r.passes[p];
    let bar=0;const off=now-P.t;while(bar+1<r.n&&off>=r.barsAt[bar+1])bar++;
    const ep=gmEPref(),cur=ep.cursor==='oui',ty=cur?H*0.26:H*0.4;
    big('À toi',ty);
    if(P.cuts[bar])small('Clic coupé : garde le tempo',ty+40,'#F2BB4A');
    if(cur)gmDrawEchoPlay(cx,r,i,p,off,ep.live==='direct');
  }else{say('Manche '+(i+1)+' : '+gmEchoPct(i)+' %.');gmDrawEchoRes(cx,i,r);}
  if(zones===1){if(i===0)small(matchMedia('(hover:hover)').matches?'Tape partout, ou F et J':'Tape partout : seul le rythme compte',H*0.82);return;}
  [['poum',0],['tchak',1]].forEach(([id,k])=>{
    const x=k*W/2+W/4,y=H*0.82;
    cx.fillStyle=gm.col[id];cx.font='800 21px "Bricolage Grotesque",system-ui,sans-serif';cx.fillText(gmW(id),x,y);
    if(matchMedia('(hover:hover)').matches){cx.fillStyle='#97A1B2';cx.font='500 12px "IBM Plex Mono",monospace';cx.fillText('FJ'[k],x,y+24);}
  });
}
/* Pendant l'écoute seulement : le motif dessiné, et un curseur qui le parcourt. */
function gmDrawEchoGuide(cx,r,off){
  const W=gm.w,H=gm.h,x0=28,w=W-56,y=H*0.48,one=gm.chart.nLanes===1,gapY=one?0:44;
  for(let l=0;l<gm.chart.nLanes;l++){cx.fillStyle='#262D39';cx.fillRect(x0,y+l*gapY,w,2);}
  r.barsAt.forEach(a=>{cx.fillStyle='#39414F';cx.fillRect(x0+a/r.L*w-0.5,y-14,1,28+gapY);});
  r.motif.forEach(n=>{
    const x=x0+n.off/r.L*w,ly=y+1+n.lane*gapY,past=off>=n.off&&off<n.off+0.2;
    cx.fillStyle=gm.col[n.id]||'#fff';
    cx.beginPath();cx.arc(x,ly,past?13:9,0,Math.PI*2);cx.fill();
  });
  cx.fillStyle='#fff';cx.fillRect(x0+off/r.L*w-1,y-20,2,40+gapY);
}
/* Quand c'est à toi : le curseur et les repères de mesure, sans le motif. Tes frappes s'ajoutent ; en
   direct, l'endroit où il fallait frapper apparaît juste après le passage du curseur. */
function gmDrawEchoPlay(cx,r,i,p,off,live){
  const W=gm.w,H=gm.h,x0=28,w=W-56,y=H*0.48,one=gm.chart.nLanes===1,gapY=one?0:44,P=r.passes[p];
  const X=t=>x0+Math.max(0,Math.min(1,(t-P.t)/r.L))*w;
  for(let l=0;l<gm.chart.nLanes;l++){cx.fillStyle='#262D39';cx.fillRect(x0,y+l*gapY,w,2);}
  r.barsAt.forEach(a=>{cx.fillStyle='#39414F';cx.fillRect(x0+a/r.L*w-0.5,y-14,1,28+gapY);});
  const now=P.t+off;
  gm.chart.notes.forEach(n=>{
    if(n.r!==i||n.p!==p)return;
    const ly=y+1+n.lane*gapY;
    if(live&&n.t<now-0.02){
      const col=n.res==='perfect'||n.res==='good'?GM_POP.ok:n.res==='approx'?GM_POP.warn:n.res?GM_POP.bad:'#97A1B2';
      cx.globalAlpha=Math.min(1,(now-n.t)/0.25);cx.strokeStyle=col;cx.lineWidth=2;cx.beginPath();cx.arc(X(n.t),ly,8,0,Math.PI*2);cx.stroke();cx.globalAlpha=1;
    }
    if(n.at!=null){cx.fillStyle=live?(n.res==='approx'?GM_POP.warn:GM_POP.ok):'#EEF1F6';cx.beginPath();cx.arc(X(n.at),ly,5,0,Math.PI*2);cx.fill();}
  });
  gm.taps.forEach(t=>{if(t.r!==i||t.t<P.t-0.2||t.t>=P.t+r.L)return;cx.fillStyle=live?GM_POP.bad:'#EEF1F6';cx.fillRect(X(t.t)-1.5,y+t.lane*gapY-7,3,14);});
  cx.fillStyle='#fff';cx.fillRect(x0+Math.min(1,off/r.L)*w-1,y-20,2,40+gapY);
}
/* Le bilan de la manche : ce qu'il fallait jouer (rond creux), ce que tu as joué (rond plein). */
function gmDrawEchoRes(cx,i,r){
  const W=gm.w,H=gm.h,ns=gm.chart.notes.filter(n=>n.r===i&&!n.auto),x0=62,w=W-84;
  const pct=gmEchoPct(i);
  cx.fillStyle=pct>=80?GM_POP.ok:pct>=50?GM_POP.warn:GM_POP.bad;cx.font='800 '+Math.min(38,W*0.09)+'px "Bricolage Grotesque",system-ui,sans-serif';cx.textAlign='center';
  cx.fillText(pct+' %',W/2,H*0.21);
  r.passes.forEach((P,p)=>{
    const y=H*0.3+p*H*0.2;
    cx.fillStyle='#97A1B2';cx.font='600 13px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='left';
    cx.fillText(p?(P.cuts.some(Boolean)?'Second passage, clic coupé':'Second passage'):'Premier passage',14,y-2);
    (gm.chart.nLanes===1?[['',0]]:[['poum',0],['tchak',1]]).forEach(([id,lane])=>{
      cx.fillStyle='#262D39';cx.fillRect(x0,y+18+lane*26,w,1);
      if(id){cx.fillStyle=gm.col[id];cx.font='700 12px "Hanken Grotesk",system-ui,sans-serif';cx.fillText(gmW(id),14,y+18+lane*26);}
    });
    const X=t=>x0+Math.max(0,Math.min(1,(t-P.t)/r.L))*w;
    ns.filter(n=>n.p===p).forEach(n=>{
      const ly=y+18+n.lane*26,col=n.res==='miss'||!n.res?GM_POP.bad:n.res==='approx'?GM_POP.warn:GM_POP.ok;
      cx.strokeStyle=n.res==='miss'||!n.res?col:'#97A1B2';cx.lineWidth=1.5;
      cx.beginPath();cx.arc(X(n.t),ly,6,0,Math.PI*2);cx.stroke();
      if(n.at!=null){cx.fillStyle=col;cx.beginPath();cx.arc(X(n.at),ly,4.5,0,Math.PI*2);cx.fill();}
    });
    gm.taps.filter(t=>t.r===i&&t.t>=P.t-0.2&&t.t<P.t+r.L-0.1).forEach(t=>{
      const ly=y+18+t.lane*26;
      cx.fillStyle=GM_POP.bad;cx.fillRect(X(t.t)-1.5,ly-7,3,14);
    });
  });
  cx.fillStyle='#97A1B2';cx.font='500 13px "Hanken Grotesk",system-ui,sans-serif';cx.textAlign='center';
  cx.fillText('Rond creux : attendu · plein : joué · trait : en trop',W/2,H*0.7);
}
/* Sans échec : la jauge ne se vide jamais. Dans Rebonds, une tuile ratée fait tomber la balle au
   ralenti (le jeu et le son ralentissent un instant), puis elle revient sur la piste. */
const GM_DROP=0.9,GM_DROP_RATE=0.3,GM_DROP_GAP=2.5;
const gmNoFail=()=>gm.tol==='sansechec';
function gmDrop(x,k){
  if(!gmNoFail()||gm.drop||gm.loop)return;
  /* pas de ralenti en chaîne : une chute au plus toutes les 2,5 s */
  if(gm.lastDrop&&ctx.currentTime-gm.lastDrop<GM_DROP_GAP)return;
  gm.drop={real:ctx.currentTime,x,k:k||0};gm.lastDrop=ctx.currentTime;gmRateNow();
}
function gmDropTick(){
  if(gm.drop&&ctx.currentTime-gm.drop.real>GM_DROP){gm.drop=null;gmRateNow();}
}
function gmIdx(now){const ns=gm.chart.notes;let lo=0,hi=ns.length;while(lo<hi){const m=(lo+hi)>>1;if(ns[m].t<=now)lo=m+1;else hi=m;}return lo;}
/* Quand c'est réussi, les mots de la batterie tombent du ciel. Purement décoratif. */
function gmConfetti(n){
  if(n<2||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const box=el('div','gm-confetti');box.setAttribute('aria-hidden','true');
  const ids=['poum','tchak','tss','doum'];
  for(let i=0;i<(n>=3?26:14);i++){
    const F=typeof rwReady!=='undefined'&&rwReady&&rw.eq.fete&&rwHas('fete-'+rw.eq.fete)?RW_FETES[rw.eq.fete]:null;
    const id=ids[i%4],b=el('span',null,F?F[i%F.length]:singleWord(dict,id));
    b.style.cssText='left:'+(3+Math.random()*88)+'%;--c:var(--c-'+id+');--z:'+Math.round(15+Math.random()*12)+'px;--d:'+(1.1+Math.random()*0.9).toFixed(2)+'s;--w:'+(Math.random()*0.5).toFixed(2)+'s;--r:'+Math.round(Math.random()*360-180)+'deg';
    box.appendChild(b);
  }
  document.body.appendChild(box);setTimeout(()=>box.remove(),2800);
}
/* Ambiance : un public qui applaudit les séries et soupire quand ça rate. Rien ne change dans le jeu. */
function gmAmbiFx(kind,txt){
  const fx=$('#gmAmbiFx');fx.className='gm-ambi';void fx.offsetWidth;fx.className='gm-ambi '+kind;$('#gmAmbiTxt').textContent=txt||'';
}
let gmClapBuf=null;
/* Des applaudissements : des centaines de claquements de mains très courts, à des instants au hasard,
   sur un léger souffle de foule. C'est la recette classique des bruitages, sans fichier à télécharger. */
function gmApplause(){
  if(gmClapBuf)return gmClapBuf;
  const sr=ctx.sampleRate,dur=2.6,N=Math.floor(sr*dur),L=new Float32Array(N),R=new Float32Array(N);
  for(let c=0;c<420;c++){
    const u=Math.random(),t=dur*(u<0.25?u*1.2:0.3+Math.pow(Math.random(),1.6)*2.1),i0=Math.floor(t*sr),len=Math.floor(sr*(0.006+Math.random()*0.012));
    const amp=(0.25+Math.random()*0.5)*Math.min(1,t/0.25),pan=Math.random(),f=0.55+Math.random()*0.35;
    let y=0,prev=0;
    for(let k=0;k<len&&i0+k<N;k++){const x=Math.random()*2-1;y=f*(x-prev)+(1-f)*y;prev=x;const v=y*amp*Math.exp(-k/(len*0.35));L[i0+k]+=v*(1-pan*0.6);R[i0+k]+=v*(0.4+pan*0.6);}
  }
  let lp=0;for(let i=0;i<N;i++){const t=i/sr,env=Math.min(1,t/0.3)*Math.max(0,1-Math.max(0,t-1.4)/1.2);lp+=0.02*((Math.random()*2-1)-lp);L[i]+=lp*1.4*env;R[i]+=lp*1.4*env;}
  gmClapBuf=ctx.createBuffer(2,N,sr);gmClapBuf.copyToChannel(L,0);gmClapBuf.copyToChannel(R,1);
  return gmClapBuf;
}
function gmCheer(size){
  if(gm.ambi==='rien'||!ctx)return;
  gmAmbiFx('yay',size>1?'Le public est debout !':'Bravo !');
  if(gm.ambi!=='sons')return;
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=gmApplause();
  g.gain.value=size>1?0.5:0.32;src.connect(g);g.connect(master||ctx.destination);src.start(ctx.currentTime+0.02);
}
/* Une déception, discrète : deux notes douces qui descendent, comme dans les jeux télé. */
function gmAww(){
  if(gm.ambi==='rien'||!ctx)return;
  gmAmbiFx('oh','Oh…');
  if(gm.ambi!=='sons')return;
  const t=ctx.currentTime+0.02;
  [[392,0],[311.1,0.22]].forEach(([f,d])=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t+d);o.frequency.linearRampToValueAtTime(f*0.97,t+d+0.35);
    g.gain.setValueAtTime(0.0001,t+d);g.gain.exponentialRampToValueAtTime(0.16,t+d+0.03);g.gain.exponentialRampToValueAtTime(0.0001,t+d+0.42);o.connect(g);g.connect(master||ctx.destination);o.start(t+d);o.stop(t+d+0.45);});
}
function gmMissRun(){
  gm.missRun=(gm.missRun||0)+1;
  if(gm.missRun===4&&gmNow()-gm.ambiAt>8){gm.ambiAt=gmNow();gmAww();}
}
/* Alléger quand ça coince (Couloirs) : 4 ratés sur les 6 derniers coups, et dans les 4 mesures
   suivantes, chaque couloir ne garde qu'une note par temps. Les autres sont jouées par l'appli. */
function gmThinCheck(kind){
  if(!gm.thin||gm.game!=='couloirs'||gm.chart.kind==='echo'||gm.loop)return;
  const R=gm.thinR||(gm.thinR=[]);R.push(kind==='miss'||kind==='extra'?0:1);if(R.length>8)R.shift();
  if(R.slice(-6).filter(x=>!x).length<GM_THIN_SENS[gm.thinSens].n)return;
  R.length=0;
  const now=gmNow(),from=now+0.9,to=from+4*gm.chart.barDur,beat=60/gm.curBpm*0.98,last={};
  let k=0;
  for(const n of gm.chart.notes){
    if(n.t<from||n.done)continue;if(n.t>to)break;
    if(last[n.lane]!=null&&n.t-last[n.lane]<beat){if(!n.light){n.light=true;k++;}}else last[n.lane]=n.t;
  }
  if(k){gm.thinVer++;gm.thinOn=true;gm.pops.push({t:now,lane:gm.chart.nLanes>>1,txt:'Moins de notes',kind:'warn'});}
}
/* Le son d'un coup à côté : un « toc » sourd et court, comme une baguette sur le bord en bois. */
const GM_MISS_SND={pad:'Son du pad',doux:'Plus doux',rate:'Son « raté »',muet:'Muet'};
function gmMissSound(t){
  if(!ctx)return;
  const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
  o.type='square';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(90,t+0.09);
  f.type='lowpass';f.frequency.value=700;
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.35,t+0.004);g.gain.exponentialRampToValueAtTime(0.0001,t+0.12);
  o.connect(f);f.connect(g);g.connect(master||ctx.destination);o.start(t);o.stop(t+0.14);
}
/* La musique suit mon jeu : sur les 10 derniers coups, la part de coups justes règle le volume de
   l'accompagnement (le chant, ou la batterie d'accompagnement) entre 35 % et 100 %. Rien ne change au score. */
function gmMixMove(kind){
  if(!gm.mixOn)return;
  const R=gm.mixR||(gm.mixR=[]);R.push(kind==='miss'||kind==='extra'?0:kind==='approx'?0.6:1);if(R.length>10)R.shift();
  if(R.length<4)return;
  const form=R.reduce((a,b)=>a+b,0)/R.length;
  gm.mix=0.35+0.65*Math.max(0,Math.min(1,(form-0.3)/0.55));
  if(gm.srcGain&&ctx)gm.srcGain.gain.setTargetAtTime(0.9*gm.mix,ctx.currentTime,0.5);
}
/* Moins de notes quand ça coince (VR) : plusieurs ratés sur les 6 derniers coups (le seuil se règle), et sur chaque
   pad les notes trop serrées sont jouées par l'appli : d'abord une note par temps, puis une par deux temps, puis
   une par mesure. Tous les pads restent là. 11 coups justes sur 12 (et 2 mesures au moins) rendent un cran.
   Indépendant du niveau de notes et de la tolérance : marche aussi en « Sans échec ». */
function gmCutApply(step){
  const from=gmNow()+0.9,beat=60/gm.curBpm,gap=step?beat*[0,1,2,4][step]*0.98:0,last={};let k=0;
  for(const n of gm.chart.notes){
    if(n.t<from||n.done)continue;
    const off=gap>0&&last[n.lane]!=null&&n.t-last[n.lane]<gap;
    if(!off)last[n.lane]=n.t;
    if(off&&!n.light){n.light=true;n.cut=true;n.lp=0;k++;}
    else if(!off&&n.cut){n.light=false;n.cut=false;k++;}
  }
  if(k)gm.thinVer++;
  return k;
}
function gmCutCheck(kind){
  if(!gm.thin||gm.game!=='vr'||gm.chart.kind==='echo'||gm.loop||gm.chart.mains||gm.chart.exo)return;
  const R=gm.cutR||(gm.cutR=[]);R.push(kind==='miss'||kind==='extra'?0:1);if(R.length>12)R.shift();
  const now=gmNow(),lane=gm.chart.nLanes>>1,max=gm.thinMax;
  if(now-gm.cutAt<2*gm.chart.barDur)return;
  if(gm.cut<max&&R.slice(-6).filter(x=>!x).length>=GM_THIN_SENS[gm.thinSens].n){
    /* un cran qui n'enlève rien (le chant est déjà clairsemé) : on passe au suivant */
    let s=gm.cut,k=0;while(!k&&s<max){s++;k=gmCutApply(s);}
    R.length=0;gm.cutAt=now;
    if(k){gm.cut=s;gm.thinOn=true;gm.pops.push({t:now,lane,txt:s>1?'Encore moins de notes':'Moins de notes',kind:'warn'});}
  }else if(gm.cut>0&&R.length>=12&&R.filter(Boolean).length>=11){
    R.length=0;gm.cutAt=now;gm.cut--;gmCutApply(gm.cut);
    gm.pops.push({t:now,lane,txt:gm.cut?'Des notes reviennent !':'Toutes les notes reviennent !',kind:'ok'});gmCheer(gm.cut?1:2);
  }
}
function gmPlLiveRender(){
  const c=plsCur();$('#gmPlTop').hidden=!c;$('#gmPlLive').hidden=!c||c.L.length<2||gm.game==='vr';$('#gmPlBack').hidden=$('#gmPlLive').hidden;
  if(c)$('#gmPlTop').textContent='Playlist · chant '+(c.i+1)+'/'+c.L.length;
}
/* Mon coach, branché sur la partie qui vient de finir (voir gmCoach) : les parties d'avant sur le même chant,
   même jeu, même niveau. Gardé dans gm.coach pour le casque. */
/* avec quoi la partie a été jouée : la moitié des coups au moins venus de la batterie (MIDI) ou du micro = vraie batterie */
function gmSrc(){const s=gm.srcN;if(s&&s.all>=4&&s.bat>=s.all*0.5)return 'batterie';return gm.vr?'vr':'ecran';}
/* les parties d'avant sur ce chant (même rythme, même niveau de notes, pas au ralenti), rangées par écran / VR / batterie */
function gmSrcCmp(rh,lvl){
  const out={};
  pr.s.forEach(x=>{if(x.g!=='jeux'||x.rh!==rh||x.lvl!==lvl||x.lent||!x.src||typeof x.pct!=='number')return;
    const o=out[x.src]||(out[x.src]={best:0,last:0,n:0,d:0});o.best=Math.max(o.best,x.pct);o.last=x.pct;o.n++;o.d=x.d||0;});
  return out;
}
function gmCoachNow(key,p,src){
  const c=gm.chart||{},song=gm.song;
  /* les progrès se mesurent avec le même outil : une partie au doigt ne se compare pas à une partie sur la batterie */
  const prev=pr.s.filter(x=>x.g==='jeux'&&x.k===key&&(!src||!x.src||x.src===src)).slice(-20);
  const loopable=!!(song&&!gm.vr&&c.kind!=='echo'&&c.kind!=='loop'&&(song.notes||[]).length);
  const cmp=c.kind==='echo'||gm.seeks?{}:gmSrcCmp(gm.rh,gm.lvl);
  gm.coach=gmCoach({notes:c.notes,bars:c.kind==='echo'?null:c.bars,pct:p,bpm:Math.round(gm.curBpm),extra:gm.sc.extra,prev,loopable,src,cmp});
  return gm.coach;
}
const CO_ICON={bien:'👍',travail:'🎯',progres:'📈',batt:'🥁',ensuite:'➡️',info:'ℹ️'};
const CO_LABEL={bien:'Réussi',travail:'À travailler',progres:'Tes progrès',batt:'Vraie batterie',ensuite:'Ensuite',info:''};
function gmCoachHtml(co){
  return '<div class="gm-coach" id="gmCoach"><p class="pr-k">Mon coach</p><ul>'+co.lines.map(l=>'<li class="co-'+l.k+'"><span aria-hidden="true">'+CO_ICON[l.k]+'</span><span>'+
    (CO_LABEL[l.k]?"<b>"+CO_LABEL[l.k]+" :</b> "+plsEsc(l.t.charAt(0).toLowerCase()+l.t.slice(1)):plsEsc(l.t))+'</span></li>').join('')+'</ul>'+
    (co.loop?'<button type="button" class="btn" id="gmCoLoop">Travailler ce passage en boucle</button>':'')+'</div>';
}
/* le passage à travailler, en boucle (la page Boucle du chant), au même niveau de notes */
function gmCoachLoop(L){
  if(!gm.song)return;
  lp.id=gm.song.id;lp.bar=L.bar;lp.len=LP_LENS.includes(L.len)?L.len:2;lp.lvl=gm.lvl;lpSave();
  try{lpSet();}catch(e){}
  $('#lpGo').click();
}
function gmFinish(fell){
  if(!gm.on)return;
  if(gm.watch){gmWatchNext();return;}
  gmHalt(fell?'jauge':'fin');
  const sc=gm.sc,p=gmPct(sc),n=sc.perfect+sc.good+sc.approx+sc.miss+sc.extra,slowed=gm.minRate<1,key=gmKey()+(slowed?'|lent':'')+(gm.seeks?'|travail':''),ckKey=gmCkKey();
  if(!fell)gmCkDrop(ckKey);
  const ck=fell?gmCkGet(ckKey):null;
  const before=gmBest(key);
  const bw=rwGameBonus(gm.song,fell||!n,!fell&&before&&sc.pts>before);
  const src=gmSrc();
  const co=gmCoachNow(key,p,src);
  const rec=prAdd({g:'jeux',d:Date.now(),game:gm.game,k:key,rh:gm.rh,lvl:gm.lvl,pct:p,n,score:sc.pts,bpm:Math.round(gm.curBpm),lent:slowed||undefined,wk:co.wk||undefined,src,vr:gm.vr&&src==='batterie'?1:undefined});
  prToast(rec.up);
  const raceH=gmRecEnd(fell,n);gmRecShow(0);
  if(!pc.active){j5After(p,fell);const sk=ssCur();if(!j5On()||!j5Bad((ss.res||[])[ss.i]))ssDone(['prof','chant','defi'].includes(sk)?sk:'jeux');else ssDone(sk,true);}
  exmAfter();
  {const ps=pc.active&&pcStep(pc.active);if(ps&&bw.pts&&(gm.vr?pcVrSave&&(ps.type==='jeu'||(ps.type==='mains'&&vrMains)||(ps.type==='trad'&&vrExo)):ps.type==='jeu')){ser.xp+=bw.pts;try{localStorage.setItem(SER_KEY,JSON.stringify(ser));}catch(e){}}
   if(ps&&(gm.vr?pcVrSave&&(ps.type==='jeu'||(ps.type==='mains'&&vrMains)||(ps.type==='trad'&&vrExo)):ps.type==='jeu')){pcGameDone(ps,fell?0:pcStars(p),p,fell);gmMiniRestore();return;}}
  gmRender();
  const stars=fell?0:gmStars(p),offs=sc.offs.slice().sort((a,b)=>a-b),med=offs.length?offs[offs.length>>1]:0;
  const next=gm.song?gm.bpm:fell||p<60?Math.max(40,gm.bpm-5):p>=90?Math.min(220,gm.bpm+5):gm.bpm;
  /* difficulté adaptée : 90 % et plus, une marche de notes en plus ; jauge vide ou moins de 55 %, une en moins */
  const LV=Object.keys(GM_LEVELS),li=LV.indexOf(gm.lvl),lvNext=LV[Math.max(0,Math.min(LV.length-1,li+(!fell&&p>=90?1:fell||p<55?-1:0)))];
  let lvMsg='';
  if(lvNext&&lvNext!==gm.lvl&&gm.game!=='vr'){lvMsg=' Prochaine partie : '+GM_LV_TXT[lvNext]+(LV.indexOf(lvNext)>li?', tu as le niveau !':', pour reprendre confiance.');gm.lvl=lvNext;gmSave();gmRender();}
  const lb=el('span',null,gm.song?gm.song.title:gmRhLabel(gm.rh)||'Mon rythme'),label=lb.innerHTML;
  const plc=plsCur(),plN0=plsNext(),plN=plc&&plsAt(1)!=null?plc.L[plsAt(1)]:null,plP=plc&&plsAt(-1)!=null?plc.L[plsAt(-1)]:null;if(plc)gm.pl.done=true;
  if(plc)lvMsg+=' Playlist « '+plsEsc(plc.pl.name)+' » : chant '+(plc.i+1)+' sur '+plc.L.length+(plN0?'.':', c\'était le dernier ! On peut recommencer la playlist.');
  const name=GM_INFO[gm.game].name;
  const cheer='<p class="gm-cheer">'+(fell?'Boum ! Pas grave, ça repart quand tu veux.':GM_CHEER[stars])+'</p>';
  const star=cheer+'<p class="gm-stars" aria-label="'+stars+' étoile'+(stars>1?'s':'')+' sur 3">'+[0,1,2].map(i=>'<span'+(i<stars?'':' class="off"')+'>★</span>').join('')+'</p>';
  let h='<button type="button" class="ib pr-x" id="gmResX" aria-label="Fermer le bilan"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec pr-top"><div><h3>'+name+' · '+label+'</h3>'+star+
    '<p class="pr-score"><b>'+sc.pts+'</b> points · '+(before&&sc.pts>before?'<span class="new">nouveau record !</span>':'record : '+Math.max(before,sc.pts))+'</p>'+raceH+'</div></div>';
  h+=gmCoachHtml(co);
  h+=gmMemEnd(fell,p);
  h+='<div class="pr-sec"><p class="pr-k">Précision</p><p class="pr-score"><b>'+p+' %</b> à '+Math.round(gm.curBpm)+' BPM · '+GM_LV_TXT[gm.lvl]+' · droit à l\'erreur : '+GM_TOL[gm.tol].label.toLowerCase()+(gm.game==='rebonds'?' · '+GM_CTL[gm.ctl]:'')+'</p><p class="pr-hint">'+
    (fell?(gm.game==='rebonds'?'La balle est tombée : ':'')+'la jauge d\'erreurs est vide. ':'')+sc.perfect+' parfaits, '+sc.good+' bien, '+sc.approx+' approximatifs, '+sc.miss+' ratés, '+sc.extra+' en trop. Meilleure série : '+sc.best+'.'+
    (offs.length>=8?' '+gmTiming(offs)+'.':'')+gmLaneTip(sc)+
    (slowed?' Ralenti jusqu\'à '+Math.round(gm.minRate*100)+' % : record à part.':'')+(gm.hhSc&&gm.hhSc.n?' Charley : '+Math.round(100*gm.hhSc.ok/(gm.hhSc.n+gm.hhSc.x))+' % de coups justes.':'')+(gm.ckFrom?' Partie reprise à la '+gm.ckFrom+'.':'')+lvMsg+'</p>'+(bw.txt?'<p class="pr-hint rw-bonus">'+bw.txt+'</p>':'')+'</div>';
  const toBatt=!fell&&p>=60&&src!=='batterie'&&!gm.vr&&gm.game!=='ecoute'&&bdCan();
  const toMem=!fell&&p>=80&&gm.song&&gm.game==='couloirs'&&gm.mem==='voir'&&!gm.vr;
  h+='<div class="row pr-btns">'+(toMem?'<button type="button" class="btn" id="gmResMem">🧠 Rejouer en effaçant les notes</button>':'')+(toBatt?'<button type="button" class="btn" id="gmResBatt">🥁 Rejouer sur ma vraie batterie</button>':'')+(plN?'<button type="button" class="btn" id="gmResNext">Chant suivant : '+plsEsc(plsTitle(plN))+'</button>':'')+(plP?'<button type="button" class="btn ghost" id="gmResPrev">Chant précédent : '+plsEsc(plsTitle(plP))+'</button>':'')+(ck?'<button type="button" class="btn" id="gmResCk">Reprendre à la '+gmCkLabel(ck)+'</button>':'')+'<button type="button" class="btn'+(ck?' ghost':'')+'" id="gmResGo">'+(next!==gm.bpm?'Rejouer à '+next+' BPM':ck?'Rejouer du début':'Rejouer')+'</button><button type="button" class="btn ghost" id="gmResBack">Choisir un autre</button>'+(rjOk()?'<button type="button" class="btn ghost" id="gmResEar">🎧 Réécouter ma partie</button>':'')+'</div>';
  const fixMs=offs.length>=8&&Math.abs(med)>=30&&Math.abs(med)<=200?Math.round(med/5)*5:0;
  if(fixMs)h=h.replace('<div class="row pr-btns">','<div class="row pr-btns"><button type="button" class="btn" id="gmResFix">Corriger le décalage ('+(fixMs<0?'−':'+')+Math.abs(fixMs)+' ms)</button>');
  sheetOpen(h);
  pmAfterGame(pmLast);
  if(gmIsExo())defiAfter(gm.rh.slice(4),fell?0:p,slowed);
  if(fixMs)$('#gmResFix').addEventListener('click',()=>{gmOffSet(gmOffCur()+fixMs);$('#gmResFix').textContent='Décalage corrigé : rejoue pour voir';$('#gmResFix').disabled=true;});
  if(!fell)gmConfetti(before&&sc.pts>before?Math.max(stars,2):stars);
  if(!fell&&stars>=2)gmCheer(stars>=3?2:1);
  if(!fell&&n)serAdd(5+5*stars+bw.pts);
  if(ck)$('#gmResCk').addEventListener('click',()=>{sheetClose();gmLaunch(ck);});
  if(toBatt){const t=gm.song?gm.song.title:gmRhLabel(gm.rh)||'Mon rythme';$('#gmResBatt').addEventListener('click',()=>{sheetClose();bdReplay(t,rec.x.lvl);});}
  if(co.loop&&$('#gmCoLoop'))$('#gmCoLoop').addEventListener('click',()=>{sheetClose();gmCoachLoop(co.loop);});
  $('#gmResGo').addEventListener('click',()=>{sheetClose();gmSetBpm(next);$('#gmGo').click();});
  $('#gmResBack').addEventListener('click',sheetClose);
  if(toMem)$('#gmResMem').addEventListener('click',()=>{sheetClose();gm.mem='efface';gmSave();gmRender();$('#gmGo').click();});
  if(plN)$('#gmResNext').addEventListener('click',()=>{sheetClose();if(plsAdvance())gmLaunch(null);});
  if(plP)$('#gmResPrev').addEventListener('click',()=>{sheetClose();if(plsBack())gmLaunch(null);});
  $('#gmResX').addEventListener('click',sheetClose);
  if(rjOk())$('#gmResEar').addEventListener('click',rjOpen);
  duoAfter(p,fell);
  gmMiniRestore();
}
/* Réécouter ma partie : pendant la partie, chaque coup est noté tel qu'il a été joué (moment dans le chant,
   fût, force). À la fin, on réentend le chant avec sa batterie dedans, et on peut l'envoyer en fichier son.
   gm.take = {v:1,key,title,bpm,start,end,hits:[{t,id,v}]} : t en secondes dans le chant (ou le rythme),
   déjà corrigé du retard du son, comme les notes de gm.chart.notes ; v = force de 0 à 1.
   Envoi : un chant importé (YouTube…) n'est jamais diffusé, on envoie la batterie seule ;
   un chant libre part avec le nom de ses auteurs et sa licence. */
const rj={on:false,timer:0,src:null,i:0,t0:0,ev:[],end:0,song:true,busy:false};
function rjReset(song){
  rjStop();
  const c=gm.chart;
  gm.take=null;
  if(gm.watch||gm.loop||!c||c.kind==='echo')return;
  const start=song&&gm.buffer?gm.startCtx-gm.t0:gm.from-c.barDur;
  gm.take={v:1,key:gmKey(),title:song?song.title:gmRhLabel(gm.rh)||'Mon rythme',bpm:Math.round(gm.curBpm),start,end:start,hits:[],
    song:song?{id:song.id,free:song.free||null}:null,buf:song?gm.buffer:null,backing:song?[]:c.backing.slice()};
}
function rjRec(t,id,v){
  const T=gm.take;if(!T||!id)return;
  T.hits.push({t,id,v:Math.round(Math.min(1.3,v||0.8)*100)/100});
}
const rjOk=()=>!!(gm.take&&gm.take.hits.length);
const rjFree=T=>!T.song||!!T.song.free; /* chant libre ou rythme : on peut l'envoyer en entier */
/* tout ce qu'on entend, trié : les coups, et pour un rythme l'accompagnement de l'appli */
function rjEvents(T){
  const ev=T.hits.map(h=>({t:h.t,id:h.id,v:h.v}));
  T.backing.forEach(b=>ev.push({t:b.t,id:b.id,v:(VEL[b.vel]||0.8)*0.6}));
  ev.sort((a,b)=>a.t-b.t);
  const last=Math.max(T.hits[T.hits.length-1].t,T.backing.length?T.backing[T.backing.length-1].t:0)+1.8;
  const end=T.buf?Math.min(T.buf.duration,last):last;
  return {ev:ev.filter(e=>e.t>=T.start-0.01&&e.t<=end),end};
}
const rjClock=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
function rjStop(){
  if(rj.timer)clearInterval(rj.timer);rj.timer=0;
  if(rj.src){try{rj.src.stop();}catch(e){}rj.src=null;}
  if(rj.on){rj.on=false;const b=$('#rjPlay');if(b){b.textContent='▶ Écouter';b.setAttribute('aria-pressed','false');}}
}
function rjPlay(){
  const T=gm.take;if(!T||!ensureAudio())return;
  rjStop();
  if(ctx.state==='suspended')ctx.resume();
  const {ev,end}=rjEvents(T),at=ctx.currentTime+0.15;
  rj.ev=ev;rj.end=end;rj.i=0;rj.t0=at-T.start;rj.on=true;
  if(T.buf&&rj.song){const g=ctx.createGain();g.gain.value=0.9;g.connect(master);rj.src=ctx.createBufferSource();rj.src.buffer=T.buf;rj.src.connect(g);rj.src.start(at,Math.max(0,T.start));}
  const b=$('#rjPlay');if(b){b.textContent='■ Arrêter';b.setAttribute('aria-pressed','true');}
  const tick=()=>{
    const lim=ctx.currentTime+0.2;
    while(rj.i<rj.ev.length&&rj.t0+rj.ev[rj.i].t<lim){const e=rj.ev[rj.i++];voice(e.id,Math.max(ctx.currentTime,rj.t0+e.t),e.v);}
    const now=ctx.currentTime-rj.t0,tm=$('#rjTime');
    if(tm)tm.textContent=rjClock(now-T.start)+' / '+rjClock(rj.end-T.start);
    if(now>=rj.end)rjStop();
  };
  rj.timer=setInterval(tick,25);tick();
}
/* le fichier : le son rendu hors ligne (plus rapide que le temps réel), en WAV mono avec le titre et les crédits dedans */
async function rjRender(withSong){
  const T=gm.take;if(!T||!ensureAudio())return null;
  const {ev,end}=rjEvents(T),sr=24000,dur=Math.max(0.5,end-T.start+0.5);
  const keep=[ctx,master,noiseBuf];
  const oc=new OfflineAudioContext(1,Math.ceil(sr*dur),sr);
  try{
    ctx=oc;master=oc.createGain();master.gain.value=0.7;master.connect(oc.destination);
    noiseBuf=oc.createBuffer(1,sr,sr);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    if(withSong&&T.buf){const g=oc.createGain();g.gain.value=0.9;g.connect(master);const s=oc.createBufferSource();s.buffer=T.buf;s.connect(g);s.start(Math.max(0,-T.start),Math.max(0,T.start));}
    ev.forEach(e=>voice(e.id,Math.max(0,e.t-T.start),e.v));
  }finally{[ctx,master,noiseBuf]=keep;}
  return oc.startRendering();
}
function rjWav(buf,info){
  const x=buf.getChannelData(0),sr=buf.sampleRate,enc=new TextEncoder();
  let peak=0;for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]));
  const k=peak>0.98?0.98/peak:1; /* jamais de son qui sature */
  const parts=Object.entries(info).filter(([,v])=>v).map(([id,v])=>{const b=enc.encode(v+'\0');return {id,b,n:b.length+(b.length&1)};});
  const listN=parts.length?4+parts.reduce((a,p)=>a+8+p.n,0):0;
  const dataN=x.length*2,total=44+dataN+(listN?8+listN:0);
  const ab=new ArrayBuffer(total),dv=new DataView(ab),u8=new Uint8Array(ab);
  const str=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i));};
  str(0,'RIFF');dv.setUint32(4,total-8,true);str(8,'WAVE');
  str(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,sr,true);dv.setUint32(28,sr*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);
  str(36,'data');dv.setUint32(40,dataN,true);
  for(let i=0;i<x.length;i++)dv.setInt16(44+i*2,Math.max(-1,Math.min(1,x[i]*k))*32767,true);
  if(listN){let o=44+dataN;str(o,'LIST');dv.setUint32(o+4,listN,true);str(o+8,'INFO');o+=12;
    for(const p of parts){str(o,p.id);dv.setUint32(o+4,p.b.length,true);u8.set(p.b,o+8);o+=8+p.n;}}
  return new Blob([ab],{type:'audio/wav'});
}
const RJ_APP='https://vbelleton.github.io/poum-tchak/';
/* ce qui accompagne le fichier : d'où vient la musique, et qui l'a faite */
function rjCredits(T){
  const f=T.song&&T.song.free;
  if(f)return 'Musique : « '+f.title+' » de '+f.artist+' ('+f.url+'), licence CC '+f.lic.toUpperCase().replace('/',' ')+' ('+f.licUrl+'). Batterie jouée avec Poum Tchak : '+RJ_APP;
  if(T.song)return 'Batterie seule, jouée avec Poum Tchak sur « '+T.title+' » : '+RJ_APP;
  return 'Rythme « '+T.title+' » joué avec Poum Tchak : '+RJ_APP;
}
async function rjSend(){
  const T=gm.take,b=$('#rjSend'),note=$('#rjMsg');if(!T||rj.busy)return;
  rj.busy=true;if(b){b.disabled=true;b.textContent='Préparation du fichier…';}
  try{
    const withSong=rjFree(T);
    const buf=await rjRender(withSong);if(!buf)throw new Error('son');
    const cred=rjCredits(T);
    const blob=rjWav(buf,{INAM:(T.song&&!withSong?'Ma batterie · ':'')+T.title,IART:'Poum Tchak',ICMT:cred});
    const name='poum-tchak-'+(T.title||'partie').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)+(withSong?'':'-batterie')+'.wav';
    const file=new File([blob],name,{type:'audio/wav'});
    window.__rjLast={name,size:blob.size,dur:buf.duration,withSong,cred};
    const txt='Écoute ce que j\'ai joué ! '+cred;
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:'Ma partie de batterie',text:txt});if(note)note.textContent='Envoyé.';}
      catch(e){if(e&&e.name!=='AbortError')throw e;}
    }else{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      if(note)note.textContent='Fichier « '+name+' » enregistré : tu peux le joindre à un message. Pense à recopier les crédits ci-dessus.';
    }
  }catch(e){if(note)note.textContent='Le fichier n\'a pas pu être préparé sur cet appareil.';}
  finally{rj.busy=false;if(b){b.disabled=false;b.textContent='📤 Envoyer';}}
}
function rjOpen(){
  const T=gm.take,btn=$('#gmResEar');if(!T||!btn)return;
  let box=$('#rjBox');
  if(!box){
    const f=T.song&&T.song.free,dur=rjEvents(T).end-T.start;
    const why=!T.song?'':f?'Le chant est sous licence libre : il part avec le nom de ses auteurs.':'Pour respecter les droits du chant, on envoie seulement ta batterie (tu l\'entends ici avec le chant).';
    box=el('div','rj');box.id='rjBox';
    box.innerHTML='<p class="pr-k">Ta partie, telle que tu l\'as jouée · '+T.hits.length+' coups</p>'+
      '<div class="row rj-row"><button type="button" class="btn" id="rjPlay" aria-pressed="false">▶ Écouter</button>'+
      (T.buf?'<button type="button" class="btn ghost" id="rjMix" aria-pressed="true">Avec le chant</button>':'')+
      '<span class="rj-t" id="rjTime" aria-live="off">0:00 / '+rjClock(dur)+'</span></div>'+
      '<div class="row rj-row"><button type="button" class="btn ghost" id="rjSend">📤 Envoyer</button></div>'+
      (why?'<p class="pr-hint">'+why+'</p>':'')+'<p class="pr-hint rj-cred"></p><p class="pr-hint" id="rjMsg" aria-live="polite"></p>';
    box.querySelector('.rj-cred').textContent=rjCredits(T);
    btn.closest('.pr-btns').after(box);
    $('#rjPlay').addEventListener('click',()=>{rj.on?rjStop():rjPlay();});
    if(T.buf)$('#rjMix').addEventListener('click',e=>{rj.song=!rj.song;e.currentTarget.setAttribute('aria-pressed',String(rj.song));e.currentTarget.textContent=rj.song?'Avec le chant':'Batterie seule';if(rj.on)rjPlay();});
    $('#rjSend').addEventListener('click',rjSend);
  }
  rj.song=true;const m=$('#rjMix');if(m){m.setAttribute('aria-pressed','true');m.textContent='Avec le chant';}
  box.scrollIntoView({block:'nearest',behavior:'smooth'});
  rjPlay();
}
if(navigator.webdriver)window.__rj={take:()=>gm.take&&{...gm.take,buf:!!gm.take.buf,backing:gm.take.backing.length},on:()=>rj.on,
  render:async w=>{const b=await rjRender(w);const x=b.getChannelData(0);let p=0;for(let i=0;i<x.length;i++)p=Math.max(p,Math.abs(x[i]));return {dur:b.duration,peak:p,size:rjWav(b,{ICMT:'x'}).size};},
  last:()=>window.__rjLast||null};
gmRender();padNames();gmLoadSongs().then(gmWhySay).then(()=>exmFill());
/* Réalité virtuelle : « Jouer en VR » ouvre la partie dans un casque (Meta Quest…), avec le jeu « vr » :
   un pad par fût, les manettes comme baguettes, la gâchette pour la grosse caisse, et la batterie MIDI si
   elle est allumée. Le dessin 3D et les manettes sont dans vr/vr.js, chargé seulement si le casque est là.
   ?vr=apercu montre la scène sur un écran d'ordinateur, pour essayer sans casque. */
gm.vr=false;gm.vrPrev='couloirs';gm.paused=false;
/* La grosse caisse sans batterie : à la gâchette, jouée toute seule, ou d'un coup de tête. */
const VR_KICK_KEY='poumtchak.vr.grossecaisse',VR_ECHO_KEY='poumtchak.vr.ecoute';
let vrEcho=false;try{vrEcho=localStorage.getItem(VR_ECHO_KEY)==='1';}catch(e){}
/* la gâchette gauche en charleston au pied se cumule avec n'importe quelle grosse caisse (gâchette, automatique, tête).
   L'ancien choix « charley » (exclusif) devient : gâchette + charleston au pied. */
const VR_HHF_KEY='poumtchak.vr.charleypied';
let vrKick='gachette',vrHHFoot=false;
try{const k=localStorage.getItem(VR_KICK_KEY);if(['gachette','auto','tete'].includes(k))vrKick=k;else if(k==='charley'){vrHHFoot=true;localStorage.setItem(VR_KICK_KEY,'gachette');localStorage.setItem(VR_HHF_KEY,'1');}
  if(localStorage.getItem(VR_HHF_KEY)==='1')vrHHFoot=true;}catch(e){}
function vrAutoKick(c,song){
  const k=c.notes.filter(n=>n.lane===0);if(!k.length)return;
  /* un chant a déjà sa grosse caisse dans le son ; un rythme la joue avec l'accompagnement */
  if(!song)c.backing=c.backing.concat(k.map(n=>({t:n.t,id:n.id,vel:n.vel}))).sort((a,b)=>a.t-b.t);
  /* les notes de grosse caisse restent affichées (elle joue toute seule : `auto`, jamais ratée, aucune pénalité),
     sauf s'il ne reste rien d'autre à jouer */
  if(c.notes.some(n=>n.lane!==0))k.forEach(n=>{n.auto=true;});
  else c.notes=c.notes.filter(n=>n.lane!==0);
}
/* Mains, dans le casque : la feuille du prof, deux colonnes, 1, 2, 3 ou 4 coups par temps pour chaque main.
   La main gauche joue le pad de gauche (caisse claire), la droite le pad de droite (tom basse). */
let vrMains=null;
const VR_MAINS_KEY='poumtchak.vr.mains';
let vrMainsCfg={l:1,r:2,chain:false};
try{const v=JSON.parse(localStorage.getItem(VR_MAINS_KEY)||'null');if(v&&v.l>=1&&v.l<=4&&v.r>=1&&v.r<=4)vrMainsCfg={l:v.l,r:v.r,chain:!!v.chain};}catch(e){}
function vrMainsChart(cfg){
  const beat=60/gm.bpm,barDur=4*beat,notes=[],beats=[],segs=[];
  const duos=[];
  if(cfg.chain){for(let l=1;l<=4;l++)for(let r=1;r<=4;r++)duos.push([l,r]);}else duos.push([cfg.l,cfg.r]);
  const per=cfg.bars||(cfg.chain?2:8); /* mesures par duo */
  let b=0;
  /* 0 = « 1 → 4 » : cette main fait 1, 2, 3 puis 4 coups, un nombre par temps (leçons du parcours) */
  for(const [l0,r0] of duos){
    segs.push({t:b*barDur,l:l0===0?'1 → '+(cfg.upto||4):l0,r:r0===0?'1 → '+(cfg.upto||4):r0});
    for(let k=0;k<per;k++,b++)for(let i=0;i<4;i++){
      const up=cfg.upto||4,cnt=(b*4+i)%up+1,tb=b*barDur+i*beat,l=l0===0?(cfg.upto?cnt:i+1):l0,r=r0===0?(cfg.upto?cnt:i+1):r0;
      beats.push({t:tb,accent:i===0});
      for(let j=0;j<l;j++)notes.push({t:tb+j*beat/l,lane:1,id:'tchak',vel:j===0?3:2});
      for(let j=0;j<r;j++)notes.push({t:tb+j*beat/r,lane:4,id:'toum',vel:j===0?3:2});
    }
  }
  notes.sort((a,c)=>a.t-c.t||a.lane-c.lane);
  const bars=[];for(let i=0;i<=b;i++)bars.push(i*barDur);
  return {notes,backing:[],beats,barDur,dur:b*barDur,nLanes:GM_LANES.vr.length,bars,mains:segs};
}
/* Exercices d'onomatopées pour le casque : une ou deux mesures écrites en mots, comme les consignes
   du prof, qu'on rejoue en boucle. Ceux de l'appli, une consigne au hasard (comme dans Mots), « Mon rythme »,
   et ceux gardés depuis la rubrique Mots (« Garder pour le casque »). */
let vrExo=null,vrExoRand={};
const VR_EXO_KEY='poumtchak.vr.exo',EXOS_KEY='poumtchak.exos';
let vrExoCfg={id:'b1',rep:4};
try{const v=JSON.parse(localStorage.getItem(VR_EXO_KEY)||'null');if(v&&typeof v.id==='string')vrExoCfg={id:v.id,rep:[2,4,8].includes(v.rep)?v.rep:4};}catch(e){}
const X44=spec=>mk(METERS['44'],spec);
const ROCK={poum:[0,8],tchak:[4,12],tss:EVEN16};
/* Les exercices de Victor, écrits en mots : chaque mot est une croche, et la boucle recommence au premier mot.
   Les mots sont ceux de l'appli (tsoum = grosse caisse + charley, tsah = caisse claire + charley, pschoum = crash + grosse caisse,
   toum = grosse caisse, tah = caisse claire, dim / dam / doum = tom aigu / médium / basse). Deux lignes = deux mains en parallèle. */
const BOUCLE_MOTS={tsoum:['poum','tss'],ts:['tss'],tsah:['tchak','tss'],pschoum:['psch','poum'],toum:['poum'],tah:['tchak'],poum:['poum'],tchak:['tchak'],dim:['tim'],dam:['doum'],doum:['toum']};
const VR_BOUCLES=[
  ['c1','Tsoum ts tsah (boucle)',['tsoum ts tsah ts tsoum ts tsah pschoum ts tsoum tsah ts']],
  ['c2','Deux mains : poum tchak et les toms',['poum tchak poum tchak','dim dim dim dam dam dam doum doum doum']],
  ['c3','Contretemps : tsoum tsah ts toum',['tsoum tsah ts toum tsah tsoum tsah toum ts toum tsah']],
  ['c4','Tsoum tsoum tsah (boucle)',['tsoum tsoum tsah tsoum tah tsoum tah tsoum tsah ts']]
];
/* chaque ligne se répète en boucle ; la mesure revient au départ quand toutes les lignes retombent ensemble */
function boucleBars(voix){
  const L=voix.map(s=>s.split(/\s+/).filter(Boolean));
  const g=(x,y)=>y?g(y,x%y):x,lcm=(x,y)=>x*y/g(x,y);
  const n=L.reduce((t,l)=>lcm(t,l.length),8),bars=[];
  for(let b=0;b<n/8;b++){
    const spec={};
    for(let i=0;i<8;i++)L.forEach(l=>(BOUCLE_MOTS[l[(b*8+i)%l.length]]||[]).forEach(id=>{(spec[id]=spec[id]||[]);if(!spec[id].includes(i*2))spec[id].push(i*2);}));
    bars.push(X44(spec));
  }
  return bars;
}
const VR_EXOS=[
  {id:'b1',label:'Poum et tchak',bars:[X44({poum:[0,8],tchak:[4,12]})]},
  {id:'b2',label:'Croches au charley',bars:[X44({tss:EVEN16})]},
  {id:'b3',label:'Le rythme de base',bars:[X44(ROCK)]},
  {id:'b4',label:'Deux poum',bars:[X44({poum:[0,8,10],tchak:[4,12],tss:EVEN16})]},
  {id:'b5',label:'Charley à contretemps',bars:[X44({poum:[0,4,8,12],tss:[2,6,10,14]})]},
  {id:'b6',label:'Les toms descendent',bars:[X44({tchak:[0,2],tim:[4,6],doum:[8,10],toum:[12],poum:[12]})]},
  {id:'b7',label:'Rythme puis roulement',bars:[X44(ROCK),X44({poum:[0],tss:[0,2],tim:[4,6],doum:[8,10],toum:[12,14]})]},
  {id:'b8',label:'Crash, puis le rythme',bars:[X44({psch:[0],poum:[0,8],tchak:[4,12],tss:[2,4,6,8,10,12,14]}),X44(ROCK)]},
  ...VR_BOUCLES.map(([id,label,voix])=>({id,label,bars:boucleBars(voix)})),
  {id:'r1',label:'Au hasard · facile',rand:1},
  {id:'r2',label:'Au hasard · moyen',rand:2},
  {id:'r3',label:'Au hasard · difficile',rand:3}
].map(e=>({meter:'44',swing:false,...e}));
function exoSaved(){
  try{
    const L=JSON.parse(localStorage.getItem(EXOS_KEY)||'[]');
    /* un exercice gardé avant l'arrivée du tom aigu n'a pas sa ligne : elle est vide */
    return Array.isArray(L)?L.filter(e=>e&&typeof e.name==='string'&&METERS[e.meter]&&Array.isArray(e.bars)&&e.bars.length&&
      e.bars.every(g=>g&&IDS.every(id=>(LATE.has(id)&&g[id]===undefined)||Array.isArray(g[id])&&g[id].length===METERS[e.meter].steps)))
      .map(e=>({...e,bars:e.bars.map(g=>{const o={...g};LATE.forEach(id=>{if(!o[id])o[id]=new Array(METERS[e.meter].steps).fill(0);});return o;})})):[];
  }catch(e){return [];}
}
/* Indépendance (casque) : la boucle de pads de chaque main, un pad par temps, jouées en même temps (réglées dans la page Indépendance) */
/* ---------- Tempo stable pour la louange ----------
   Les pièges du dimanche : accélérer en fin de chant, presser (ou traîner) la relance après un passage doux,
   accélérer en montant le volume, perdre le tempo quand le clic se tait, rater le 1 après un fill.
   Chaque exercice a une longueur fixe ; le clic se tait sur certaines mesures (clk) ; à la fin, tsAnalyse
   mesure la dérive (BPM gagnés ou perdus), la relance ou la retombée des fills. */
const tsV=(spec,lv)=>Object.fromEntries(Object.entries(spec).map(([id,a])=>[id,a.map(x=>[x,lv])]));
const TS_R=X44(ROCK),TS_C=X44({...ROCK,psch:[0]}),TS_LOUD=X44(tsV({...ROCK,psch:[0]},3)),TS_SOFT=X44(tsV({poum:[0],tss:[0,4,8,12]},1));
const TS_F1=X44({poum:[0,8],tchak:[4,12],tss:[0,2,4,6,8,10],tim:[13],doum:[14],toum:[15]});
const TS_F2=X44({poum:[0],tchak:[4,8,9],tss:[0,2,4,6],tim:[10,11],doum:[12,13],toum:[14,15]});
const tsRep=(g,n)=>new Array(n).fill(g);
const TS_EXOS=[
  {id:'t1',label:'Tenir jusqu\'au bout',kind:'derive',bars:[TS_C,...tsRep(TS_R,7),...tsRep(TS_R,4),TS_LOUD,...tsRep(X44(tsV(ROCK,3)),3)],clk:b=>b>=8&&b!==12,
   tip:'La fin du chant : ça monte, le clic se tait. Garde le même tempo jusqu\'au bout.'},
  {id:'t2',label:'Relance après passage doux',kind:'relance',bars:[TS_C,...tsRep(TS_R,3),...tsRep(TS_SOFT,4),TS_LOUD,...tsRep(TS_R,3)],soft:[4,8],
   tip:'4 mesures douces (charley et un poum), puis la relance : ni pressée, ni en retard.'},
  {id:'t3',label:'Crescendo sans accélérer',kind:'derive',bars:[...tsRep(X44(tsV(ROCK,1)),2),...tsRep(TS_R,2),TS_LOUD,X44(tsV(ROCK,3)),...tsRep(TS_R,2),...tsRep(X44(tsV(ROCK,1)),2)],
   tip:'Doux, moyen, fort, puis on redescend. Le volume change, le tempo non.'},
  {id:'t4',label:'Clic 1 mesure sur 2',kind:'derive',bars:[TS_C,...tsRep(TS_R,11)],clk:b=>b>=2&&b%2===1,tip:'Le clic joue une mesure, se tait la suivante. Tiens le tempo tout seul.'},
  {id:'t5',label:'Clic 1 mesure sur 4',kind:'derive',bars:[TS_C,...tsRep(TS_R,15)],clk:b=>b>=4&&b%4!==0,tip:'Le clic ne revient qu\'une mesure sur 4 : es-tu encore avec lui ?'},
  {id:'t6',label:'Fill d\'1 temps, pile sur le 1',kind:'fill',bars:[...[0,1,2,3].flatMap(()=>[TS_C,TS_R,TS_R,TS_F1]),TS_C],
   tip:'3 mesures de rythme, un fill sur le 4e temps (tim, doum, toum), et la cymbale pile sur le 1.'},
  {id:'t7',label:'Fill de 2 temps, pile sur le 1',kind:'fill',bars:[...[0,1,2,3].flatMap(()=>[TS_C,TS_R,TS_R,TS_F2]),TS_C],
   tip:'Le fill dure les temps 3 et 4, puis cymbale et grosse caisse ensemble sur le 1.'}
].map(e=>({meter:'44',swing:false,fixed:true,tempo:true,rep:1,...e}));
function tsBarOf(c,t){let i=0;while(i+1<c.bars.length&&c.bars[i+1]<=t+1e-6)i++;return i;}
/* l'exercice de tempo du jour : un par jour, à tour de rôle (ou celui que vise le point faible) */
function tsToday(){const id=tsTarget();if(id)return TS_EXOS.find(e=>e.id===id);return TS_EXOS[Math.floor(Date.now()/864e5)%TS_EXOS.length];}
function tsTarget(){const f=anFocus();return f?f.ids[Math.floor(Date.now()/864e5)%f.ids.length]:null;}
/* après la partie : la dérive, la relance ou la retombée des fills, en mots simples */
function tsAnalyse(e){
  const c=gm.chart;if(!c||!e||!e.tempo)return null;
  const byBar={};c.notes.forEach(n=>{if(n.at==null)return;const b=tsBarOf(c,n.t);(byBar[b]=byBar[b]||[]).push(n.at-n.t);});
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,bars=Object.keys(byBar).map(Number).filter(b=>byBar[b].length>=2);
  if(bars.length<4)return {kind:e.kind,msg:'Pas assez de coups pour juger le tempo.'};
  const pts=bars.map(b=>[b,mean(byBar[b])]),mx=mean(pts.map(p=>p[0])),my=mean(pts.map(p=>p[1]));
  let sxy=0,sxx=0;pts.forEach(([x,y])=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)*(x-mx);});
  const slope=sxx?sxy/sxx:0,bd=c.barDur,end=Math.round(gm.bpm*bd/(bd+slope)*10)/10,drift=Math.round((end-gm.bpm)*10)/10;
  const out={kind:e.kind,bpm:gm.bpm,end,drift};
  if(e.kind==='relance'){
    const s0=e.soft[0],s1=e.soft[1],soft=pts.filter(p=>p[0]>=s0&&p[0]<s1).map(p=>p[1]),rel=pts.filter(p=>p[0]>=s1&&p[0]<s1+2).map(p=>p[1]);
    if(soft.length&&rel.length){const d=Math.round((mean(rel)-mean(soft))*1000);out.rel=d;
      out.msg=d<-25?'Relance pressée : '+(-d)+' ms en avance. Attends le 1.':d>25?'Relance qui traîne : '+d+' ms en retard. Ose repartir.':'Relance propre ✓ ('+(d>0?'+':'')+d+' ms)';return out;}
  }
  if(e.kind==='fill'){
    const ones=c.notes.filter(n=>n.at!=null&&n.id==='psch').map(n=>Math.round((n.at-n.t)*1000)).slice(1);
    if(ones.length){const m=Math.round(mean(ones));out.one=m;
      out.msg=Math.abs(m)<=40?'Tes fills retombent pile sur le 1 ✓':m<0?'Après le fill, tu arrives '+(-m)+' ms trop tôt sur le 1 : le fill presse.':'Après le fill, tu arrives '+m+' ms en retard sur le 1.';return out;}
  }
  /* le début contre la fin : de combien on est en avance (ou en retard) sur la grille, en ms */
  const k3=Math.max(1,Math.floor(pts.length/3)),d=Math.round((mean(pts.slice(-k3).map(p=>p[1]))-mean(pts.slice(0,k3).map(p=>p[1])))*1000);out.ms=d;
  out.msg=Math.abs(d)<30?'Tempo tenu ✓ (écart '+(d>0?'+':'')+d+' ms du début à la fin)':d<0?'Tu as poussé : à la fin tu arrives '+(-d)+' ms en avance (≈ '+gm.bpm+' → '+end+' BPM). Pense « posé ».':'Tu as traîné : à la fin tu arrives '+d+' ms en retard (≈ '+gm.bpm+' → '+end+' BPM).';
  return out;
}
/* ---------- Progression visible ----------
   Chaque exercice suivi a un tempo de départ, un tempo actuel et un objectif. 3 réussites à 85 % ou plus
   au même tempo = niveau suivant (+5 BPM ; pour Mains 1 → N, un coup de plus une fois l'objectif atteint).
   L'historique garde chaque passage (date, tempo, %), pour les graphes de Mes progrès. */
const PG_KEY='poumtchak.prog',PG_OK=85,PG_WINS=3,PG_STEP=5;
let pgS={};try{const o=JSON.parse(localStorage.getItem(PG_KEY)||'{}');if(o&&typeof o==='object')pgS=o;}catch(e){}
function pgSave(){try{localStorage.setItem(PG_KEY,JSON.stringify(pgS));}catch(e){}}
const PG_DEF={'ss:mains':['Échauffement des mains',70,110],'ss:defi':['Défi du jour',70,130],'ss:rythme':['Le rythme du jour',70,110],'ss:mains14':['Mains 1 → N',60,100],'ss:duos':['16 duos',60,96],'ss:indep':['Indépendance 3 contre 4',60,96]};
TS_EXOS.forEach(e=>{PG_DEF[e.id]=[e.label,75,120];});
function pgOf(id,name,start,goal){
  const d=PG_DEF[id]||[name||id,start||70,goal||110];
  if(!pgS[id]){pgS[id]={name:d[0],start:d[1],bpm:d[1],goal:d[2],wins:0,hist:[]};if(id==='ss:mains14')pgS[id].n=4;}
  /* exercices de tempo : l'objectif devient le tempo de ton dernier culte */
  const ct=/^t\d$/.test(id)&&anTempo();if(ct&&ct>pgS[id].start)pgS[id].goal=ct;
  return pgS[id];
}
const pgTxt=g=>g.bpm+' BPM'+(g.n?' · jusqu\'à '+g.n+' coups':'')+' · objectif '+g.goal+' · '+g.wins+'/'+PG_WINS+' réussites';
function pgEnd(id,p,ts,src,need){
  const g=pgS[id];if(!g)return '';
  g.hist.push({d:Date.now(),bpm:g.bpm,p,...(ts&&ts.drift!=null?{dr:ts.drift}:{}),...(ts&&ts.ms!=null?{ms:ts.ms}:{}),...(ts&&ts.rel!=null?{rel:ts.rel}:{}),...(ts&&ts.one!=null?{one:ts.one}:{})});
  if(g.hist.length>80)g.hist.shift();
  let t;
  const ok=need||PG_OK;if(p>=ok){g.wins++;
    if(g.wins>=PG_WINS){g.wins=0;
      if(g.bpm<g.goal){g.bpm=Math.min(g.goal,g.bpm+PG_STEP);t='3 réussites : niveau suivant, '+g.bpm+' BPM !';}
      else if(g.n&&g.n<6){g.n++;g.bpm=g.start;t='Objectif atteint : maintenant jusqu\'à '+g.n+' coups, on repart à '+g.bpm+' BPM.';}
      else t='Objectif de '+g.goal+' BPM atteint 🎉';
    }else t='Réussi à '+g.bpm+' BPM : '+g.wins+'/'+PG_WINS+' pour passer au niveau suivant.';
  }else t=p+' % à '+g.bpm+' BPM : il faut '+ok+' % ('+g.wins+'/'+PG_WINS+').';
  /* aussi dans les séances de Mes progrès (poumtchak.progres) : l'outil d'analyse de l'ordinateur les relit dans la
     sauvegarde ; « an » = l'exercice conseillé par l'analyse que ce passage travaille (même mesure visée) */
  try{const M={t1:'derive_moyenne',t4:'derive_moyenne',t5:'derive_moyenne',t2:'relance_moyenne',t3:'regularite_doux_ms'}[id],r=M&&anLast(),e=r&&(r.ex||[]).find(x=>x.mesure===M);
    pr.s.push({d:Date.now(),g:src||'vr',ex:id,nom:g.name,bpm:g.bpm,pct:p,...(e&&e.id?{an:e.id}:{}),...(ts&&ts.ms!=null?{ms:ts.ms}:{}),...(ts&&ts.rel!=null?{rel:ts.rel}:{}),...(ts&&ts.one!=null?{one:ts.one}:{})});
    if(pr.s.length>400)pr.s.shift();prSave();}catch(err){}
  pgSave();try{prRender();}catch(e){}
  return (ts&&ts.msg?ts.msg+'  ·  ':'')+t;
}
/* ---------- Mon culte : les résultats de l'outil d'analyse de l'ordinateur ----------
   On ne refait pas l'analyse : on lit ce que l'outil écrit dans le dossier « … - bilan batterie » :
   poum-tchak.json (chiffres clés + exercices conseillés), rapport.md (chaque plage : tempo début → fin, dérive ;
   chaque passage doux : relance avant → après) et, si on veut tout l'historique, outil/historique.csv.
   Tout est rangé par enregistrement (fichier) dans poumtchak.analyse, donc dans la sauvegarde. */
const AN_KEY='poumtchak.analyse';
let anS={runs:[]};
try{const o=JSON.parse(localStorage.getItem(AN_KEY)||'null');
  if(o&&Array.isArray(o.runs))anS={runs:o.runs.filter(r=>r&&r.fichier)};
  else if(o&&Array.isArray(o.exercices))anS={runs:[{fichier:o.fichier||'analyse',date:o.date||'',r:{},ex:o.exercices}]};}catch(e){}
function anSave(){try{if(anS.runs.length)localStorage.setItem(AN_KEY,JSON.stringify(anS));else localStorage.removeItem(AN_KEY);}catch(e){}}
const anNum=v=>v===''||v==null||isNaN(+v)?null:+v;
/* la date de l'enregistrement : R_20261129…, « Culte 0811_2026 … », sinon la date de l'analyse */
function anRecDate(f,fallback){
  let m=String(f).match(/(20\d\d)(\d\d)(\d\d)/);if(m)return m[1]+'-'+m[2]+'-'+m[3];
  m=String(f).match(/(\d\d)(\d\d)_(20\d\d)/);if(m)return m[3]+'-'+m[2]+'-'+m[1];
  return fallback||'';
}
function anRun(f){const k=String(f||'').trim().slice(0,140);let r=anS.runs.find(x=>x.fichier===k);if(!r){r={fichier:k,date:'',r:{},ex:[],plages:[],rel:[]};anS.runs.push(r);}return r;}
const AN_FIELDS=['minutes_batterie','nb_plages','tempo_moyen','derive_moyenne','plages_qui_derivent','regularite_ms','sauts_par_10min','nb_relances','relance_moyenne','regularite_doux_ms','remplissages_par_min','backbeat_pct'];
function anParse(name,txt){
  const t=String(txt);
  if(/^\s*\{/.test(t)){
    const o=JSON.parse(t);if(!o||o.format!=='analyse-batterie/poum-tchak')return 0;
    const r=anRun(o.fichier||name);r.date=anRecDate(r.fichier,String(o.date||'').slice(0,10));
    AN_FIELDS.forEach(k=>{const v=anNum(o.resume&&o.resume[k]);if(v!=null)r.r[k]=v;});
    r.ex=(Array.isArray(o.exercices)?o.exercices:[]).slice(0,8).map(e=>({id:String(e.id||'').slice(0,40),exercice:String(e.exercice||'').slice(0,80),bpm:anNum(e.bpm),
      pourquoi:String(e.pourquoi||'').slice(0,300),mesure:e.cible&&String(e.cible.mesure||'').slice(0,40)||''}));
    return 1;
  }
  if(/date_analyse\s*,\s*fichier/.test(t)){
    const L=t.trim().split(/\r?\n/),H=L[0].split(',').map(x=>x.trim());let n=0;
    L.slice(1).forEach(line=>{const c=line.split(',');if(c.length<4)return;const o={};H.forEach((h,i)=>{o[h]=c[i];});
      const r=anRun(o.fichier);r.date=anRecDate(r.fichier,o.date_analyse);AN_FIELDS.forEach(k=>{const v=anNum(o[k]);if(v!=null&&r.r[k]==null)r.r[k]=v;});n++;});
    return n;
  }
  if(/Tempo début → fin/.test(t)){
    const m=t.match(/^#\s*Chiffres détaillés\s*:\s*(.+)$/m),r=anRun(m?m[1]:name);r.date=r.date||anRecDate(r.fichier,'');
    r.plages=[];t.replace(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*→\s*(\d+)\s*\|\s*([+-]?[\d.]+)\s*%\s*\|\s*([\d.]+)\s*ms\s*\|\s*([^|]+?)\s*\|/gm,(_,n,h,a,b,d,g,v)=>{r.plages.push({n:+n,h,a:+a,b:+b,dr:+d,reg:+g,v});return _;});
    r.rel=[];t.replace(/Plage (\d+), ([^,]+), relance (\d+) → (\d+) BPM \(([+-]?[\d.]+) %\)/g,(_,n,h,a,b,pc)=>{r.rel.push({n:+n,h,a:+a,b:+b,pc:+pc});return _;});
    return r.plages.length?1:0;
  }
  return 0;
}
async function anImport(files){
  let n=0,bad=0;
  for(const f of files){try{const k=anParse(f.name,await f.text());if(k)n++;else bad++;}catch(e){bad++;}}
  anS.runs.sort((a,b)=>String(a.date).localeCompare(String(b.date)));anSave();anRender();
  $('#anFileMsg').textContent=n?'Analyse importée ✓ ('+anS.runs.length+' enregistrement'+(anS.runs.length>1?'s':'')+'). Regarde l\'accueil.'+(bad?' '+bad+' fichier(s) ignoré(s).':''):'Ces fichiers ne viennent pas de l\'outil d\'analyse (il faut poum-tchak.json, rapport.md ou historique.csv).';
}
const anLast=()=>{const L=anS.runs.filter(r=>r.r&&Object.keys(r.r).length||r.plages&&r.plages.length);return L[L.length-1]||null;};
function anTempo(){const r=anLast();if(!r)return 0;const t=r.r.tempo_moyen||(r.plages&&r.plages.length?r.plages.reduce((a,p)=>a+p.a,0)/r.plages.length:0);return t?Math.round(t/5)*5:0;}
const anJour=iso=>{const t=Date.parse(iso);return isNaN(t)?'':new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});};
/* le point faible du dernier culte, et les exercices de tempo qui le travaillent */
function anFocus(){
  const r=anLast();if(!r)return null;const R=r.r||{},P=r.plages||[],RL=r.rel||[];
  const worst=P.slice().sort((a,b)=>Math.abs(b.dr)-Math.abs(a.dr))[0];
  const der=Math.max(R.derive_moyenne||0,worst?Math.abs(worst.dr):0);
  const badRel=RL.filter(x=>Math.abs(x.pc)>=3),relW=RL.slice().sort((a,b)=>Math.abs(b.pc)-Math.abs(a.pc))[0];
  const ex=m=>(r.ex||[]).find(e=>e.mesure===m);
  const L=[
    {k:'derive',s:der/4,ids:['t1','t5','t4'],why:(ex('derive_moyenne')||{}).pourquoi||(worst?'un chant passe de '+worst.a+' à '+worst.b+' BPM ('+(worst.dr>0?'+':'')+worst.dr+' %).':'le tempo dérive de '+der+' %.')},
    {k:'relance',s:Math.max((R.relance_moyenne||0)/2.5,badRel.length/3),ids:['t2'],why:(ex('relance_moyenne')||{}).pourquoi||(relW?'après un passage doux, relance '+relW.a+' → '+relW.b+' BPM ('+(relW.pc>0?'+':'')+relW.pc+' %).':'tes relances après les passages doux bougent.')},
    {k:'doux',s:R.regularite_doux_ms&&R.regularite_ms?R.regularite_doux_ms/(R.regularite_ms*1.3):0,ids:['t3'],why:(ex('regularite_doux_ms')||{}).pourquoi||'le jeu doux est moins serré que le jeu fort.'},
    {k:'sauts',s:(R.sauts_par_10min||0)/18,ids:['t4','t5'],why:'des sauts de tempo ('+(R.sauts_par_10min||0)+' pour 10 min).'}
  ].sort((a,b)=>b.s-a.s);
  return L[0].s>=1?{...L[0],date:r.date}:null;
}
/* la tendance : une ligne par semaine (lundi), la plus récente en haut */
function anWeeks(){
  const W=new Map();
  anS.runs.forEach(r=>{const t=Date.parse(r.date);if(isNaN(t))return;const d=new Date(t);d.setDate(d.getDate()-((d.getDay()+6)%7));const k=serDay(d);
    if(!W.has(k))W.set(k,[]);W.get(k).push(r);});
  const avg=(L,f)=>{const v=L.map(f).filter(x=>x!=null&&!isNaN(x));return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null;};
  return [...W.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([k,L])=>({k,n:L.length,
    tempo:avg(L,r=>r.r.tempo_moyen),der:avg(L,r=>r.r.derive_moyenne!=null?r.r.derive_moyenne:r.plages&&r.plages.length?avg(r.plages,p=>Math.abs(p.dr)):null),
    rel:avg(L,r=>r.r.relance_moyenne!=null?r.r.relance_moyenne:r.rel&&r.rel.length?avg(r.rel,x=>Math.abs(x.pc)):null),reg:avg(L,r=>r.r.regularite_ms)}));
}
function anRender(){
  const card=$('#anCard');if(!card)return;
  const r=anLast();card.hidden=!r;if(!r)return;
  $('#anS').textContent='Dernier enregistrement : '+(anJour(r.date)||r.fichier)+(r.r.tempo_moyen?' · tempo moyen '+r.r.tempo_moyen+' BPM':'');
  const f=anFocus();
  $('#anFocus').textContent=f?'À travailler : '+(f.k==='derive'?'garder le tempo jusqu\'à la fin du chant':f.k==='relance'?'les relances après un passage doux':f.k==='doux'?'la précision en jouant doux':'les sauts de tempo')+' — '+f.why+' La séance du casque te propose « '+TS_EXOS.find(e=>e.id===f.ids[0]).label+' ».':'Pas de point faible net : la séance fait tourner tous les exercices de tempo. 👍';
  const W=anWeeks().slice(0,8),host=$('#anWeeks');host.textContent='';
  if(W.length){
    const fl=(v,p,low,u)=>v==null?'—':v+u+(p==null?'':v>p+0.2?(low?' <span class="an-up">↑</span>':' ↑'):v<p-0.2?(low?' <span class="an-ok">↓</span>':' ↓'):' =');
    host.innerHTML='<table class="an-weeks"><tr><th>Semaine</th><th>Tempo</th><th>Accélération</th><th>Relances</th></tr>'+W.map((w,i)=>{const p=W[i+1]||{};
      return '<tr><td>'+anJour(w.k)+'</td><td>'+(w.tempo!=null?Math.round(w.tempo):'—')+'</td><td>'+fl(w.der,p.der,1,' %')+'</td><td>'+fl(w.rel,p.rel,1,' %')+'</td></tr>';}).join('')+'</table>'
      +'<p class="hint">Accélération : de combien le tempo monte entre le début et la fin d\'un chant. Relances : de combien il bouge quand on repart après un passage doux. Plus petit = mieux. Tempo en BPM.</p>';
  }
  const ul=$('#anPlages');ul.textContent='';
  (r.plages||[]).forEach(p=>{const rl=(r.rel||[]).filter(x=>x.n===p.n);
    ul.appendChild(el('li',null,'Chant '+p.n+' ('+p.h+') : '+p.a+' → '+p.b+' BPM ('+(p.dr>0?'+':'')+p.dr+' %, '+p.v+')'+(rl.length?' · relances : '+rl.map(x=>x.a+' → '+x.b).join(', '):'')));});
  if(!(r.plages||[]).length)ul.appendChild(el('li',null,'Importe aussi rapport.md pour voir chaque chant (tempo début → fin, relances).'));
}
$('#anLoad').addEventListener('click',()=>$('#anFile').click());
$('#anFile').addEventListener('change',e=>{const L=[...(e.target.files||[])];e.target.value='';if(L.length)anImport(L);});
$('#anDel').addEventListener('click',()=>{anS={runs:[]};anSave();anRender();$('#anFileMsg').textContent='Analyse retirée.';});
/* un chant : d'abord à 80 % de son tempo, +5 BPM à chaque palier, jusqu'au tempo normal */
function pgSong(s){const b=Math.round(s.bpm||90);return pgOf('ch:'+s.id,s.title,Math.round(b*0.8/5)*5,b);}
const gcd=(x,y)=>y?gcd(y,x%y):x;
function indepExo(){
  const {g,d}=indLoops(),n=g.length*d.length/gcd(g.length,d.length),len=n*4/gcd(n,4),nb=len/4,bars=[];
  for(let b=0;b<nb;b++){const spec={};
    for(let i=0;i<4;i++){const j=b*4+i;[g[j%g.length],d[j%d.length]].forEach(id=>{(spec[id]=spec[id]||[]).push(i*4);});}
    bars.push(X44(spec));}
  return {id:'indep',label:'Indépendance '+g.length+' contre '+d.length,meter:'44',swing:false,bars,ind:true};
}
function exoList(){
  const L=VR_EXOS.slice();
  L.splice(L.findIndex(x=>x.id==='r1'),0,indepExo(),...TS_EXOS);
  if(gmMyGroove())L.push({id:'mine',label:'Mon rythme',mine:true});
  exoSaved().forEach((e,i)=>L.push({id:'u'+i+':'+e.name,label:e.name,meter:e.meter,swing:!!e.swing,bars:e.bars}));
  return L;
}
/* une consigne au hasard : la même fabrique que dans Mots (8 croches), mise sur la grille de 16 cases */
function exoRandBars(lvl){
  const g8=trMake(lvl),g=emptyGrid(METERS['44']);
  IDS.forEach(id=>g8[id].forEach((v,i)=>{if(v)g[id][2*i]=2;}));
  return [g];
}
function exoFind(id){
  const e=exoList().find(x=>x.id===id);if(!e)return null;
  if(e.mine)return {...e,meter:state.meter,swing:state.swing,bars:state.bars.map(g=>({...g}))};
  if(e.rand){if(!vrExoRand[e.id])vrExoRand[e.id]=exoRandBars(e.rand);return {...e,bars:vrExoRand[e.id]};}
  return e;
}
/* les mots de chaque mesure : un par croche si l'exercice n'a pas de double croche, sinon un par case */
function exoTokens(e){
  e=e.bars?e:exoFind(e.id);if(!e)return [];
  const m=METERS[e.meter],half=m.perBeat===4&&e.bars.every(g=>IDS.every(id=>g[id].every((v,s)=>!v||s%2===0)));
  return e.bars.map(g=>{
    const out=[];
    for(let s=0;s<m.steps;s+=half?2:1){
      const ids=IDS.filter(id=>g[id][s]);
      out.push({s,w:ids.length?showLevel(comboWord(dict,ids),levelOf(g,ids,s)):'.'});
    }
    return out;
  });
}
function vrExoChart(e){
  const m=METERS[e.meter],n=e.fixed?e.bars.length:e.bars.length*e.rep;
  const c=gmChart(e.bars,e.meter,gm.bpm,e.swing,'vr','difficile',n);
  if(e.clk)c.beats.forEach(b=>{b.mute=!!e.clk(tsBarOf(c,b.t));});
  const tk=exoTokens(e),exo=[];
  for(let b=0;b<n;b++)tk[b%tk.length].forEach(x=>exo.push({t:c.bars[b]+stepOffset(x.s,m,gm.bpm,e.swing),w:x.w,bar:b}));
  return {...c,exo,read:!!e.read};
}
let vrMod=null;
const vrPreview=/[?&]vr=apercu\b/.test(location.search);
/* L'Esprit sur les chants de mes enregistrements (étiquette « enregistrement-perso » ou « culte… ») :
   « Regarder » : il joue tout le chant, on le regarde (rien n'est noté) ;
   « Il explique » : après une partie, il rejoue les 3 passages les plus ratés et dit en mots simples ce qu'il fallait jouer. */
const gmIsRec=s=>!!(s&&Array.isArray(s.tags)&&s.tags.some(t=>t==='enregistrement-perso'||/^culte/.test(String(t))));
gm.watch=null;gm.watchEnd=null;
/* L'Esprit lit la partition tirée de mon enregistrement (rien à jouer avant) et repère les passages discutables :
   - des coups décalés par rapport à la pulsation (hors de la grille des doubles croches ou des triolets) ;
   - une mesure qui s'écarte du groove des mesures voisines sans être un break : charley qui saute,
     grosse caisse en plus ou en moins, caisse claire qui manque.
   Pour chacun, sa version conseillée : les coups remis en place, le groove des voisines rétabli. */
const ESP_NOM={poum:'la grosse caisse',tchak:'la caisse claire',tss:'le charley',tchaa:'le charley',tim:'le tom aigu',doum:'le tom médium',toum:'le tom basse',psch:'la cymbale',ding:'la ride',pchi:'le splash'};
const espNom=id=>ESP_NOM[id]||id;
const espDe=id=>'de '+espNom(id).replace(/^(le|la) /,'');
const ESP_CORE=[0,1,2,7]; /* le groove : grosse caisse, caisse claire, charley, ride */
const ESP_TOMS=[3,4,6];
const espLane=id=>GM_LANES.vr.findIndex(L=>L.ids.includes(id));
const espId=l=>((GM_LANES.vr[l]||{ids:[]}).ids[0])||'tss';
function gmRecBars(song){
  const B=gmSongBars(song),all=song.notes.map(([t,,id])=>({t,id,lane:espLane(id)})).filter(n=>n.lane>=0),out=[];
  for(let i=0;i+1<B.length;i++){
    const b0=B[i],d=B[i+1]-b0,lo=b0-d/32,hi=B[i+1]-d/32,s16=d/16,s12=d/12;
    const ns=all.filter(n=>n.t>=lo&&n.t<hi).map(n=>{
      const q16=Math.round((n.t-b0)/s16),q12=Math.round((n.t-b0)/s12),e16=n.t-(b0+q16*s16),e12=n.t-(b0+q12*s12);
      const tri=Math.abs(e12)<Math.abs(e16)*0.6,slot=tri?'t'+q12:'s'+q16,tq=tri?b0+q12*s12:b0+q16*s16,dev=tri?e12:e16;
      return {...n,slot,tq,off:Math.abs(dev)>Math.max(0.045,s16*0.35)};});
    const core=new Set(ns.filter(n=>ESP_CORE.includes(n.lane)).map(n=>n.slot+':'+n.lane));
    out.push({i,b0,b1:B[i+1],d,lo,hi,ns,core,sig:[...core].sort().join(' '),toms:ns.filter(n=>ESP_TOMS.includes(n.lane)).length});
  }
  return {B,bars:out};
}
function gmRecAnalyse(song){
  const {B,bars}=gmRecBars(song);if(bars.length<3)return [];
  const fill=b=>b.toms>=2||!b.ns.length;
  const res=bars.map(b=>{
    const r={b,fix:[],moved:[],add:[],rem:[],score:0};
    /* le groove des voisines : la forme la plus fréquente sur 6 mesures de chaque côté */
    let dom=null;
    if(!fill(b)){const cnt=new Map();
      for(let j=Math.max(0,b.i-6);j<=Math.min(bars.length-1,b.i+6);j++){const x=bars[j];if(j===b.i||fill(x)||!x.core.size)continue;cnt.set(x.sig,(cnt.get(x.sig)||{n:0,x}));cnt.get(x.sig).n++;}
      /* si les voisines jouent aussi cette mesure-là, c'est une variante voulue ; sinon, la forme répétée la plus proche */
      let best=null;
      /* mieux vaut rater un passage qu'accuser à tort : un groove répété au moins 3 fois, 1 ou 2 différences seulement,
         et un pad qui gagne un coup ici et en perd un là joue une variante, pas une faute */
            if(!cnt.has(b.sig))for(const v of cnt.values()){if(v.n<3)continue;const A=v.x.core;let add=[...A].filter(k=>!b.core.has(k)),rem=[...b.core].filter(k=>!A.has(k));
        const ln=k=>k.split(':')[1],both=new Set(add.map(ln).filter(l=>rem.some(r=>ln(r)===l)));add=add.filter(a=>!both.has(ln(a)));rem=rem.filter(r=>!both.has(ln(r)));
        const d=add.length+rem.length;
        if(d>=1&&d<=2&&(!best||d<best.d||d===best.d&&v.n>best.n))best={d,n:v.n,add,rem,ref:v.x};}
      if(best)dom=best;}
    const remK=new Set(dom?dom.rem:[]);
    for(const n of b.ns){
      if(remK.has(n.slot+':'+n.lane)&&ESP_CORE.includes(n.lane)){r.rem.push(n);continue;}
      if(n.off)r.moved.push(n);
      r.fix.push({t:n.off?n.tq:n.t,lane:n.lane,id:n.id,k:n.off?'moved':'ok'});
    }
    if(dom)for(const k of dom.add){const [slot,l]=k.split(':'),lane=+l,ref=dom.ref.ns.find(n=>n.slot+':'+n.lane===k);
      const t=b.b0+(ref?ref.tq-dom.ref.b0:0)*(b.d/dom.ref.d);const n={t,lane,id:ref?ref.id:espId(lane),slot,k:'add'};r.add.push(n);r.fix.push(n);}
    r.fix.sort((a,c)=>a.t-c.t);
    /* le plus grave : la caisse claire qui manque sur 2 ou 4, puis le charley qui saute ; la grosse caisse varie souvent exprès */
    const w=n=>n.lane===1&&/^s(4|12)$/.test(n.slot)?3:n.lane===2||n.lane===7?2:1;
    r.score=r.moved.length+r.add.reduce((a,n)=>a+w(n),0)+r.rem.reduce((a,n)=>a+w(n),0);
    return r;
  });
  const bad=res.filter(r=>r.score>=3).sort((a,c)=>c.score-a.score||a.b.i-c.b.i).slice(0,3).sort((a,c)=>a.b.i-c.b.i);
  const out=[];
  for(const r of bad){const last=out[out.length-1];if(last&&r.b.i===last.to+1){last.to=r.b.i;last.rs.push(r);}else out.push({from:r.b.i,to:r.b.i,rs:[r]});}
  return out.map(p=>{
    const rs=p.rs,first=rs[0].b,lastB=rs[rs.length-1].b,lo=first.lo,hi=lastB.hi;
    const recN=rs.flatMap(r=>r.b.ns),fixN=rs.flatMap(r=>r.fix),moved=rs.flatMap(r=>r.moved),add=rs.flatMap(r=>r.add),rem=rs.flatMap(r=>r.rem);
    const remS=new Set(rem),movS=new Set(moved);
    const lines=[],by=a=>{const m=new Map();a.forEach(n=>m.set(n.id==='tchaa'?'tss':n.id,(m.get(n.id==='tchaa'?'tss':n.id)||0)+1));return m;};
    for(const [id,c] of by(add)){
      if(id==='tss'||id==='ding')lines.push(espNom(id)[0].toUpperCase()+espNom(id).slice(1)+' saute : l\'Esprit le garde régulier, comme aux mesures voisines.');
      else if(id==='tchak'&&add.some(n=>n.id==='tchak'&&/^s(4|12)$/.test(n.slot)))lines.push('Il manque la caisse claire sur le temps 2 ou 4 : l\'Esprit la remet.');
      else lines.push('Il manque '+(c>1?c+' coups ':'un coup ')+espDe(id)+' par rapport aux mesures voisines.');}
    for(const [id,c] of by(rem))lines.push((c>1?c+' coups':'Un coup')+' '+espDe(id)+' en plus : les mesures voisines ne l\'ont pas.');
    for(const [id,c] of by(moved))lines.push((c>1?c+' coups décalés':'Un coup décalé')+' sur '+espNom(id)+' : l\'Esprit '+(c>1?'les remet':'le remet')+' sur la pulsation.');
    const rows=[...new Set([...recN,...fixN].map(n=>n.lane))].sort((a,c)=>a-c);
    return {ck:Math.max(0,p.from-1),end:hi+0.1,
      title:p.from===p.to?'Mesure '+(p.from+1):'Mesures '+(p.from+1)+(p.to-p.from>1?' à ':' et ')+(p.to+1),lines:[...new Set(lines)].slice(0,3),
      rec:{lo,hi,notes:recN.map(n=>({t:n.t,lane:n.lane,id:n.id}))},fix:{lo,hi,notes:fixN.map(n=>({t:n.t,lane:n.lane,id:n.id}))},
      cmp:{t0:first.b0,t1:lastB.b1,bars:B.filter(x=>x>first.b0+0.01&&x<lastB.b1-0.01),rows:rows.map(l=>({lane:l,id:espId(l),w:singleWord(dict,espId(l))})),
        mine:recN.map(n=>({t:n.t,lane:n.lane,k:remS.has(n)?'extra':movS.has(n)?'off':'ok'})),want:fixN.map(n=>({t:n.t,lane:n.lane,k:n.k}))}};
  });
}
function gmWatchPassage(){
  const w=gm.watch,P=w.list[w.i];
  /* 1er passage : ce que j'ai joué ; 2e : la version de l'Esprit, le son d'origine (ma batterie) baissé */
  gmStart(w.song,w.buf,{ck:{at:P.ck,sc:{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]}},until:P.end,fix:w.pass?P.fix:P.rec,duck:w.pass?0.25:1});
}
/* fin d'un passage (ou du chant) : le passage suivant, ou c'est fini */
function gmWatchNext(){
  const w=gm.watch;if(!w)return;
  /* chaque passage passe deux fois : on lit, puis on regarde */
  if(w.kind==='explique'&&(w.pass<1||w.i+1<w.list.length)){gmHalt('esprit');gm.watch=w;gm.watchEnd=null;if(w.pass<1)w.pass++;else{w.i++;w.pass=0;}gmWatchPassage();if(gm.on)return;gm.watch=w;}
  w.done=true;gm.ended=true;if(gm.on)gmHalt('fin');else{gm.watchEnd=w;gm.watch=null;}
}
async function gmWatchGo(){
  if(gm.on||gm.busy)return '';
  vrMains=null;vrExo=null;gm.watch={kind:'regarder'};
  const m=await vrLaunch();
  if(!gm.on)gm.watch=null;
  return m;
}
async function gmExplainGo(){
  if(gm.on||gm.busy)return '';
  const s=gmCurSong();
  if(!gmIsRec(s))return 'L\'Esprit explique seulement les chants de tes enregistrements.';
  if(!ensureAudio())return 'Le son n\'est pas disponible.';
  sheetClose();gm.busy=true;let buf;
  try{buf=await gmDecode(s);}catch(e){return 'Impossible de charger ce chant.';}finally{gm.busy=false;}
  const list=gmRecAnalyse(s);
  if(!list.length)return 'L\'Esprit n\'a rien trouvé à redire dans cet enregistrement : bravo !';
  vrMains=null;vrExo=null;gm.game='vr';
  gm.watch={kind:'explique',list,i:0,pass:0,song:s,buf};
  gmWatchPassage();
  if(!gm.on){gm.watch=null;return $('#gmMsg').textContent||'Impossible de rejouer ce passage.';}
  return '';
}
/* Tests : marquer un chant comme venant de mes enregistrements, le choisir, lire les explications */
if(navigator.webdriver)window.__esp={tag(id){const x=gmAllSongs().find(y=>y.id===id);if(x)x.tags=['enregistrement-perso'];return !!x;},pick:id=>gmSetRh('chant:'+id),list:()=>{const x=gmCurSong();return x?gmRecAnalyse(x):null;},song:id=>gmAllSongs().find(y=>y.id===id)||null,load:async id=>{const x=gmAllSongs().find(y=>y.id===id);if(x)await gmDecode(x);return !!(x&&x.notes.length);},watch:()=>gm.watch&&gm.watch.kind};
const vrApi={
  gm,
  /* Contre mon record : « ▲ 120 devant ton record »… (null s'il n'y a rien à comparer) */
  race:now=>gmRecLabel(now),
  word:id=>singleWord(dict,id),
  now:()=>gmNow(),
  /* l'instant d'un geste, donné sur l'horloge de la page (ms), ramené sur l'horloge de la partie */
  /* même règle qu'une frappe sur l'écran (gmEventAt) : l'horloge du son moins le temps écoulé depuis le geste */
  atPerf(ms){return gmToGame(ctx.currentTime-Math.max(-0.05,Math.min(0.15,(performance.now()-ms)/1000))-latency());},
  hit:(lane,at,v,z,id)=>gmHit(lane,at,true,undefined,v==null?undefined:{v,zone:z,id}),
  /* où la baguette est tombée sur le pad (la ride : corps, cloche, bord), juste avant le coup */
  play:(id,v,z)=>{if(ensureAudio())voice(id,ctx.currentTime,v||1,z);recHit(id,v);if(ec.vr&&!gm.on)ecHit(id);},
  /* le mode Écrit : choisir une suite gardée, au tempo (les notes tombent) ou sans tempo (seul l'ordre compte) */
  ecOpts(){const L=ecVrList(),t=ec.text.trim(),i=Math.max(0,L.findIndex(x=>x.text.trim()===t)),x=L[i];
    const p=ecParse(x.text),lines=[];
    p.toks.forEach(k=>{const b=Math.floor(k.at/8+1e-6);(lines[b]=lines[b]||[]).push(k.w);});
    return {label:x.name,i,n:L.length,rh:ec.rh,rep:ec.vrRep,bass:ec.bass,lines:lines.filter(Boolean).map(l=>l.join(' ')),bad:p.bad.length};},
  setEc(k,v){
    if(gm.on)return;
    if(k==='step'){const L=ecVrList(),t=ec.text.trim();let i=L.findIndex(x=>x.text.trim()===t);i=((i<0?0:i)+v+L.length)%L.length;ec.text=L[i].text;}
    else if(k==='rh')ec.rh=v==='tempo'?'tempo':'libre';
    else if(k==='rep'&&[1,2,4].includes(+v))ec.vrRep=+v;
    ecSave();ecHalt();ec.vr=false;
    if($('#ecText'))$('#ecText').value=ec.text;
  },
  launchEc(){
    gm.watch=null;vrMains=null;ec.vr=false;
    const p=ecParse(ec.text);
    if(!p.toks.some(t=>t.ids.length))return Promise.resolve('Cette suite n\'a aucun mot à jouer.');
    const nm=(ecVrList().find(x=>x.text.trim()===ec.text.trim())||{name:ecName(ec.text)}).name.replace(/^En cours : /,'');
    vrExo={ec:true,label:'Écrit : '+nm,toks:p.toks,len:p.len,rep:ec.vrRep};
    return vrLaunch();
  },
  ecFree(on){ecHalt();ecSetCompose(false);ec.vr=!!on;if(on){ec.rh='libre';ecSave();ecLoad();}},
  ecNow(){if(!ec.vr)return null;const cur=ec.done?-1:ec.i;return {line:ecBarLine(cur,true),msg:$('#ecRes').textContent,done:ec.done,
    n:ec.toks.filter(t=>t.ids.length).length,ok:ec.res.filter(r=>r==='ok').length};},
  rec:()=>!!vrRec,
  recToggle:()=>vrRec?recStop():recStart(),
  step:()=>gmVrStep(),
  stop:()=>gmHalt(),
  launch:()=>{gm.watch=null;vrMains=null;vrExo=null;return vrLaunch();},
  /* l'Esprit : seulement sur les chants de mes enregistrements */
  isRec:()=>gmIsRec(gmCurSong()),
  canExplain:()=>gmIsRec(gmCurSong()),
  launchWatch:()=>gmWatchGo(),
  launchExplain:()=>gmExplainGo(),
  watchNow(){const w=gm.watch;if(!w||!gm.on)return null;if(w.kind==='regarder')return {kind:w.kind};const P=w.list[w.i];return {kind:w.kind,i:w.i,n:w.list.length,pass:w.pass,title:P.title,lines:P.lines,cmp:P.cmp,now:gmNow()};},
  watchEnd(){const w=gm.watchEnd;gm.watchEnd=null;if(!w)return null;
    return w.kind==='regarder'?(w.done?'L\'Esprit a joué tout le chant. À toi, avec « Jouer » !':'L\'Esprit s\'est arrêté.'):(w.done?'L\'Esprit a fini ses explications. Rejoue le chant pour essayer !':'Explications arrêtées.');},
  launchMains:()=>{gm.watch=null;vrExo=null;vrMains={...vrMainsCfg};return vrLaunch();},
  launchExo(){gm.watch=null;vrMains=null;if(vrExoPc&&pcVrSave){vrExo={...vrExoPc};return vrLaunch();}const e=exoFind(vrExoCfg.id);if(!e)return Promise.resolve('Choisis un exercice.');if(e.tempo){gm.bpm=pgOf(e.id).bpm;gm.pgId=e.id;}vrExo={...e,rep:vrExoCfg.rep};return vrLaunch();},
  progEnd(p,fell,quit){const id=gm.pgId;gm.pgId=null;gm.fixRate=0;if(!id||quit)return '';const ts=vrExo&&vrExo.tempo?tsAnalyse(vrExo):null;return pgEnd(id,fell?0:p,ts);},
  exoOpts(){const L=exoList(),i=Math.max(0,L.findIndex(x=>x.id===vrExoCfg.id)),e=L[i]||null;
    return {id:e?e.id:'',rep:vrExoCfg.rep,label:e?e.label:'—',i,n:L.length,rand:!!(e&&e.rand),
      prog:e&&e.tempo?e.tip+' '+pgTxt(pgOf(e.id)):'',
      lines:e?(e.ind?['Gauche : '+indLoops().g.map(id=>DRUMS.find(x=>x.id===id).short).join(', '),'Droite : '+indLoops().d.map(id=>DRUMS.find(x=>x.id===id).short).join(', ')]:exoTokens(e).map(b=>b.map(x=>x.w).join(' '))):[],
      ind:e&&e.ind?{g:indLoops().g.length,d:indLoops().d.length}:null};},
  setExo(k,v){
    if(gm.on)return;
    const L=exoList();
    if(k==='step'){let i=L.findIndex(x=>x.id===vrExoCfg.id);i=(i+v+L.length)%L.length;vrExoCfg.id=L[i<0?0:i].id;}
    else if(k==='rep'&&[2,4,8].includes(+v))vrExoCfg.rep=+v;
    else if(k==='new')vrExoRand={};
    else if(k==='ind'){const t=v[0],L=ind.a[t],o=ind.a[t==='g'?'d':'g'];
      if(v[1]==='-'&&L.length>1)L.pop();
      else if(v[1]==='+'&&L.length<IND_MAX){const free=DRUMS.map(x=>x.id).find(id=>!L.includes(id)&&!o.includes(id));if(free)L.push(free);}
      indSave();}
    try{localStorage.setItem(VR_EXO_KEY,JSON.stringify(vrExoCfg));}catch(e){}
  },
  /* la consigne en cours, au-dessus de la batterie : la mesure en mots, le mot à jouer entre crochets */
  exoNow(){
    if(!vrExo||!gm.on||!gm.chart||!gm.chart.exo)return null;
    const t=gmNow(),T=gm.chart.exo;let k=-1;
    for(let i=0;i<T.length;i++){if(T[i].t<=t+0.06)k=i;else break;}
    const bar=k<0?0:T[k].bar;
    return T.filter(x=>x.bar===bar).map(x=>x===T[k]?'['+x.w+']':x.w).join(' ');
  },
  /* casque : la mesure en cours pour le pupitre (coups groupés par instant, avec leur main)
     et les prochains coups de chaque main pour allumer les pads */
  exoView(){
    if(!vrExo||vrExo.ec||!gm.on||!gm.chart||!gm.chart.exo)return null;
    const c=gm.chart,now=gmNow(),B=c.bars;if(!B||B.length<2)return null;
    const b=now<B[0]?0:gmExoBarAt(now),bar=gmExoBar(b);if(!bar)return null;
    const m=METERS[vrExo.meter]||METERS['44'];
    const g=bar.G.map(x=>({t:x.t,ids:x.ids,h:x.hands,st:gmExoState(x,now)}));
    const next=[];
    for(let i=Math.max(0,gm.nextMiss-1);i<c.notes.length&&next.length<10;i++){const n=c.notes[i];if(n.done||n.t<now-0.05)continue;next.push({t:n.t,id:n.id,lane:n.lane,h:n.hand||'r'});}
    return {b,t0:bar.t0,t1:bar.t1,beats:m.beats||4,g,next,now,first:gm.firstT,read:!!c.read};
  },
  mainsOpts:()=>({...vrMainsCfg}),
  setMains(k,v){
    if(gm.on)return;
    if((k==='l'||k==='r')&&+v>=1&&+v<=4)vrMainsCfg[k]=+v;
    else if(k==='chain')vrMainsCfg.chain=!!v;
    try{localStorage.setItem(VR_MAINS_KEY,JSON.stringify(vrMainsCfg));}catch(e){}
  },
  /* le duo en cours (enchaîné, il change toutes les deux mesures) */
  mainsNow(){if(!vrMains||!gm.on||!gm.chart.mains)return null;const t=gmNow();let d=gm.chart.mains[0];for(const x of gm.chart.mains)if(x.t<=t+0.05)d=x;return d;},
  /* chaque main : la part de ses coups joués à temps */
  hands(){
    if(!vrMains||!gm.chart||!gm.chart.mains)return null;
    const pc=lane=>{const ns=gm.chart.notes.filter(n=>n.lane===lane&&n.done&&n.res!=='old'&&n.res!=='auto');return ns.length?Math.round(100*ns.filter(n=>n.res!=='miss').length/ns.length):0;};
    return {l:pc(1),r:pc(4)};
  },
  pct:()=>gmPct(gm.sc),
  stars:p=>pcVrSave?pcStars(p):gmStars(p),
  noFail:()=>gmNoFail(),
  title(){if(pcVrSave&&pc.active)return 'Parcours · '+pcTitle(pcStep(pc.active));if(vrExo)return vrExo.ec?vrExo.label:'Exercice : '+vrExo.label;if(vrMains)return vrMains.chain?'Mains : les 16 duos':'Mains : gauche '+vrMains.l+', droite '+vrMains.r;const s=gmCurSong(),p=PATTERNS.find(x=>x.id===gm.rh);return [s?s.title:gmRhLabel(gm.rh),GM_LV_TXT[gm.lvl]].filter(Boolean).join(' · ');},
  midiText(){
    if(!gm.midi)return 'Batterie MIDI : coupée (à allumer dans Jeux, avant d\'entrer)';
    const ins=midiInputs();return ins.length?'Batterie MIDI : '+ins.map(i=>i.name||'batterie').join(', ')+' ✓':'Batterie MIDI : allumée, aucune batterie branchée';
  },
  /* le menu du casque : tout ce qu'on peut choisir dans Jeux, sans retirer le casque */
  /* playlists : choisies dans la liste des chants ; à la fin d'un chant, « Suivant › » lance le prochain */
  plNow(){const c=plsCur(),n=plsNext();return c?{name:c.pl.name,i:c.i,n:c.L.length,title:plsTitle(gm.rh),next:c.L.length>1?plsTitle(c.L[plsAt(1)]):'',prev:c.L.length>1?plsTitle(c.L[plsAt(-1)]):'',last:c.i+1>=c.L.length,done:!!gm.pl.done}:null;},
  /* « Passer » : sauter un long moment sans rien à jouer (A/X dans le casque) */
  ff(){const f=gm.on&&gm.chart&&gmFf(gmNow());return f?{sec:Math.round(f.t-gmNow())}:null;},
  skip(){if(gm.on&&gmFf(gmNow())){gmSkipNow();return true;}return false;},
  plBack:()=>!gm.on&&plsBack(),
  plGo:()=>!gm.on&&plsAdvance(),
  sources(){
    const L=gmPls.filter(p=>plsItems(p).length).map(p=>({id:'pl:'+p.id,label:'Playlist : '+p.name+' · '+plsItems(p).length+' chants'}));
    L.push(...FREE_SONGS.map(x=>({id:'chant:'+x.id,label:x.title+' · '+Math.round(x.bpm)+' BPM'})));
    gm.songs.forEach(x=>L.push({id:'chant:'+x.id,label:x.title}));
    PATTERNS.forEach(x=>L.push({id:x.id,label:'Rythme : '+x.label}));
    if(gmMyGroove())L.push({id:'mine',label:'Mon rythme'});
    gmGrvList().forEach(x=>L.push({id:x.id,label:'Mon groove : '+x.label}));
    return L;
  },
  /* les dernières parties de ce chant (même jeu, même niveau de notes), la plus récente à la fin */
  /* Mon coach de la partie qui vient de finir (gmCoach) : les phrases, pour le panneau du casque */
  coach(){return gm.coach&&!gm.on?gm.coach.lines.filter(l=>l.k!=='progres'||!/^Première/.test(l.t)):null;},
  history(){
    return pr.s.filter(x=>x.g==='jeux'&&x.game===gm.game&&x.rh===gm.rh&&x.lvl===gm.lvl).slice(-12)
      .map(x=>({pct:x.pct,score:x.score,d:x.d,lent:!!x.lent}));
  },
  /* y a-t-il, tout près de cet instant, une note attendue (pas encore jouée) sur ce couloir ? sert à départager deux pads voisins */
  expects(lane,at,win){
    if(!gm.on||!gm.chart||!gm.chart.notes)return false;
    const ns=gm.chart.notes,w=win||0.18;
    for(let i=Math.max(0,gm.nextMiss-2);i<ns.length&&ns[i].t<at+w;i++)if(!ns[i].done&&!ns[i].auto&&ns[i].lane===lane&&ns[i].t>at-w)return true;
    return false;
  },
  /* Écoute puis rejoue : où en est-on ? écoute (la batterie joue) ou à toi, manche i sur n */
  echoNow(){
    const c=gm.chart;if(!gm.on||!c||c.kind!=='echo')return null;
    const now=gmNow(),k=c.rounds.findIndex(r=>now>=r.t-0.05&&now<r.end+0.3);
    if(k<0)return {phase:'pause',i:0,of:c.rounds.length};
    const r=c.rounds[k];return {phase:now<r.count2?'listen':now<r.play?'count':'play',n:r.n,i:k+1,of:c.rounds.length};
  },
  bars(){const m=gm.on&&gmBarsNow();return m?{i:m.i,n:m.n,ab:gm.ab?{i:gm.ab.i,j:gm.ab.j,laps:gm.ab.laps}:null}:null;},
  seekBars(d){if(gm.on)gmSeekBars(d);},
  loopHere(len){if(gm.on)gmLoopHere(len);},
  pause(on){
    if(!gm.on)return;
    gm.paused=!!on;
    if(on)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{});
  },
  opts(){const s=gmCurSong(),c=plsCur();return {sound:state.sound,sounds:SOUNDS,kick:vrKick,hhFoot:vrHHFoot,rh:c?'pl:'+c.pl.id:gm.rh,lvl:gm.lvl,tol:gm.tol,bpm:gm.bpm,slow:gm.slow,echo:vrEcho,ambi:gm.ambi,thin:gm.thin,mixOn:gm.mixOn,missSnd:gm.missSnd,missSnds:GM_MISS_SND,cut:gm.cut,thinSens:gm.thinSens,slowSens:gm.slowSens,thinMax:gm.thinMax,thinVer:gm.thinVer,mix:gm.mix,songBpm:s?Math.round(s.bpm):0,levels:GM_LEVELS,tols:Object.fromEntries(Object.entries(GM_TOL).map(([k,v])=>[k,v.label]))};},
  set(k,v){
    if(gm.on)return;
    if(k==='rh'&&typeof v==='string'){if(v.startsWith('pl:'))plsStart(v.slice(3));else{gmSetRh(v);gm.pl=null;}}
    else if(k==='lvl'&&GM_LEVELS[v])gm.lvl=v;
    else if(k==='tol'&&GM_TOL[v])gm.tol=v;
    else if(k==='bpm')gm.bpm=Math.max(40,Math.min(220,Math.round(+v)||gm.bpm));
    else if(k==='slow')gm.slow=!!v;
    else if(k==='echo'){vrEcho=!!v;try{localStorage.setItem(VR_ECHO_KEY,vrEcho?'1':'0');}catch(e){}}
    else if(k==='sound'&&SOUNDS[v])setSound(v,true);
    else if(k==='kick'&&['gachette','charley','auto','tete'].includes(v)){if(v==='charley'){v='gachette';vrHHFoot=true;}vrKick=v;try{localStorage.setItem(VR_KICK_KEY,v);localStorage.setItem(VR_HHF_KEY,vrHHFoot?'1':'0');}catch(e){}}
    else if(k==='ambi'&&['rien','visuel','sons'].includes(v))gm.ambi=v;
    else if(k==='thin')gm.thin=!!v;
    else if(k==='thinSens'&&GM_THIN_SENS[v])gm.thinSens=v;
    else if(k==='slowSens'&&GM_SLOW_SENS[v])gm.slowSens=v;
    else if(k==='thinMax'&&GM_THIN_MAX[+v])gm.thinMax=+v;
    else if(k==='mixOn')gm.mixOn=!!v;
    else if(k==='missSnd'&&GM_MISS_SND[v])gm.missSnd=v;
    else if(k==='hhFoot'){vrHHFoot=!!v;try{localStorage.setItem(VR_HHF_KEY,vrHHFoot?'1':'0');}catch(e){}}
    gmSave();
  },
  /* « + Mes chants » dans le casque : on sort de la VR et la page montre où ajouter les chants */
  importPrompt(){
    const b=$('#gmImp');if(!b)return;
    b.scrollIntoView({block:'center'});
    $('#gmMsg').textContent='Ajoute tes chants avec « Importer des chants » (le zip chants-poumtchak.zip ou des fichiers audio), puis appuie sur « Jouer en VR » pour revenir dans le casque.';
    b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash');
    setTimeout(()=>b.classList.remove('flash'),4000);
  },
  /* le parcours dans le casque : le chemin, lancer une leçon, le bilan de fin, rendre les réglages */
  get tchaki(){return PC_TCHAKI;},
  pcPath(){
    return {cur:pc.cur,streak:serStreak(),xp:ser.xp,
      ch:PC_CH.map((c,ci)=>({t:c.t,d:c.d,steps:PC_STEPS.filter(x=>x.ch===ci).map(x=>({id:x.id,n:pcIdx(x.id)+1,t:pcTitle(x),tip:x.tip,ico:pcIcon(x),
        done:!!pc.done[x.id],stars:pc.cr[x.id]||0,lock:pcLocked(x),boss:!!x.boss,vr:pcVrOk(x),bpm:x.bpm,cur:x.id===pc.cur}))}))};
  },
  pcGo(id,bpm){const st=pcStep(id);if(!st||!pcVrOk(st))return null;pcVrPrep(st,bpm||st.bpm);return pc.vrKind;},
  pcActive:()=>!!(pcVrSave&&pc.active),
  /* le bilan d'une leçon finie dans le casque, une seule fois */
  pcEnd(){
    const b=pc.vrBack;if(!b||!b.fresh)return null;b.fresh=false;
    const sug=pcStep(b.sug);
    return {ok:b.ok,stars:b.stars,p:b.p,fell:b.fell,bpm:b.bpm,why:b.why,id:b.st.id,stBpm:b.stBpm,t:pcTitle(b.st),boss:!!b.st.boss,
      xp:b.ok&&pc.win?pc.win.xp:0,streak:serStreak(),sug:{id:sug.id,t:pcTitle(sug),vr:pcVrOk(sug),same:sug.id===b.st.id}};
  },
  /* on quitte le parcours sans quitter le casque : les réglages des Jeux reviennent (sauf le jeu « vr ») */
  pcLeave(){
    if(!pcVrSave)return;
    vrEcho=pcVrSave.echo;vrMainsCfg=pcVrSave.mains;pcVrSave=null;vrExoPc=null;
    if(pc.gmPrev){const g=gm.game;Object.assign(gm,pc.gmPrev);gm.game=g;pc.gmPrev=null;gmSave();}
    pc.active=null;pcSave();
  },
  /* la séance du jour dans le casque */
  micOn:()=>gmMic&&!!state.live,micSet:on=>gmMicSet(on),midiOk:()=>!!(gm.midi&&midiInputs().length),midiTry:async()=>{if(!gm.midi)await midiAll(()=>{});return !!(gm.midi&&midiInputs().length);},
  ssVr:()=>ssVrData(),ssStart:d=>ssVrStart(d),ssGo:()=>ssVrGo(),ssEnd:r=>ssVrEnd(r),ssSkip:()=>ssVrSkip(),ssPick:j=>ssVrPick(j),ssReset:()=>{ssVrDay().keys=null;ssSave();},
  ssLeave(){const v=ss.vr;if(v)v.run=null;gm.pgId=null;gm.fixRate=0;vrApi.pcLeave();},
  setVR(on){
    if(!on&&vrRec)recStop();
    if(on){if(!gm.vr){gm.vrPrev=gm.game;gm.vr=true;}gm.game='vr';}
    else if(gm.vr){gm.vr=false;gm.game=gm.vrPrev;if(pcVrSave)pcVrRestore();pcVrBackOpen();gmRender();}
  }
};
/* Écrire un rythme en le jouant dans le casque : un clic par temps (une mesure pour compter),
   chaque frappe est calée à la double croche, puis le rythme est gardé dans « Mes grooves »
   sous un nom qu'on peut changer, et se modifie ensuite sur la grille. */
let vrRec=null;
function recStart(){
  if(gm.on||!ensureAudio())return false;
  const bpm=gm.bpm,beat=60/bpm,t0=ctx.currentTime+0.15;
  vrRec={bpm,beat,start:t0+4*beat,hits:[],n:0};
  const r=vrRec;
  r.timer=setInterval(()=>{while(t0+r.n*beat<ctx.currentTime+0.2){clickSound(t0+r.n*beat,r.n%4===0);r.n++;}},40);
  return true;
}
function recHit(id,v){
  if(!vrRec||gm.on||!IDS.includes(id))return;
  vrRec.hits.push({id,t:ctx.currentTime-latency(),v:v||1});
}
function recStop(){
  const r=vrRec;if(!r)return null;
  clearInterval(r.timer);vrRec=null;
  const m=METERS['44'],step=r.beat/4,bars=[];
  r.hits.forEach(h=>{
    const k=Math.round((h.t-r.start)/step);if(k<0)return;
    const b=Math.floor(k/m.steps);
    while(bars.length<=b)bars.push(emptyGrid(m));
    bars[b][h.id][k%m.steps]=h.v<0.5?1:h.v>1.1?3:2;
  });
  while(bars.length&&!DRUMS.some(d=>bars[bars.length-1][d.id].some(x=>x)))bars.pop();
  if(!bars.length)return null;
  const d=new Date(),z=x=>String(x).padStart(2,'0');
  let n='Casque '+z(d.getDate())+'/'+z(d.getMonth()+1)+' '+z(d.getHours())+'h'+z(d.getMinutes());
  if(grooves.some(g=>g.n===n))n+=':'+z(d.getSeconds());
  grooves.unshift({n,m:'44',s:false,b:r.bpm,g:bars.map(g=>packGrid(g,m))});
  if(grooves.length>200)grooves.length=200;
  saveStore();renderGrooves();
  gm.rh='grv:'+n;gmSave();
  return n;
}
/* Une partie dans le casque : pas d'explication ni de calibration à l'écran (personne ne le voit). */
async function vrLaunch(){
  if(gm.on||gm.busy)return '';
  sheetClose();
  if(!ensureAudio())return 'Le son n\'est pas disponible.';
  gm.game='vr';
  const song=vrMains||vrExo?null:gmCurSong();
  if(!vrMains&&!vrExo&&!song&&gm.rh==='mine'&&!gmMyGroove())return 'Écris d\'abord un rythme dans la rubrique Rythme.';
  $('#gmMsg').textContent='';
  if(song){
    gm.busy=true;
    try{const buffer=await gmDecode(song);gmStart(song,buffer,{});}
    catch(e){return 'Impossible de charger ce chant.';}
    finally{gm.busy=false;}
  }else gmStart(null,null,{});
  return gm.on?'':($('#gmMsg').textContent||'Rien à jouer à ce niveau : essaie « Beaucoup ».');
}
function vrShow(){$('#gmVR').hidden=false;$('#gmVRHint').hidden=false;try{pcRender();}catch(e){}}
async function vrLoad(){if(!vrMod)vrMod=await import('./vr/vr.js');return vrMod;}
/* ?vr=simulateur : un Meta Quest 2 simulé sur l'ordinateur (IWER, de Meta), avec ses manettes qu'on
   bouge à la souris et au clavier. Chargé seulement à la demande, depuis le CDN. */
const vrSim=/[?&]vr=simulateur\b/.test(location.search);
function vrScript(src){return new Promise((ok,ko)=>{const e=document.createElement('script');e.src=src;e.crossOrigin='anonymous';e.onload=ok;e.onerror=ko;document.head.appendChild(e);});}
async function vrDetect(){
  if(vrPreview){vrShow();$('#gmVR').textContent='Aperçu VR (sans casque)';return;}
  if(vrSim&&!window.__vrDevice){
    try{
      await vrScript('https://cdn.jsdelivr.net/npm/iwer@2.7.0/build/iwer.min.js');
      await vrScript('https://cdn.jsdelivr.net/npm/@iwer/devui@2.7.0/build/iwer-devui.min.js');
      const d=new IWER.XRDevice(IWER.metaQuest2);d.installRuntime({forceInstall:true});d.installDevUI(IWER_DevUI.DevUI);window.__vrDevice=d;
    }catch(e){$('#gmMsg').textContent='Simulateur VR indisponible (pas de réseau ?).';return;}
  }
  if(!navigator.xr||!navigator.xr.isSessionSupported)return;
  try{if(await navigator.xr.isSessionSupported('immersive-vr')){vrShow();if(vrSim)$('#gmVR').textContent='Jouer en VR (casque simulé)';vrLoad().catch(()=>{});}}catch(e){}
}
vrDetect();
$('#gmVR').addEventListener('click',async()=>{
  const say=t=>{$('#gmMsg').textContent=t;};
  ensureAudio();
  try{
    /* le module est déjà là sur un casque : la session part dans le geste, sans attente */
    /* le micro (si pas de batterie) démarre APRÈS la demande de session : une demande d'autorisation
       du micro pendant celle de la VR la fait échouer dans le navigateur du casque */
    const m=vrMod||await vrLoad();
    const micAfter=gmMic&&!state.live&&!midiInputs().length;
    await m.enter(vrApi,{preview:vrPreview});
    if(micAfter)gmMicSet(true);
  }catch(e){say('Impossible d\'entrer en VR'+(e&&e.message?' : '+e.message:'')+'.');}
});
/* Tests automatiques : lire la partie en cours. */
if(navigator.webdriver)window.__gm={exoHits:()=>(gm.exoHits||[]).map(p=>({id:p.id,h:p.h,X:p.X,Y:p.Y,R:p.R})),pause:()=>!!gm.paused,micHit:dt=>{const n=gm.chart.notes.find(x=>!x.done&&!x.auto&&!x.light&&x.t>gmNow());if(n)gmMicHit(n.t+(dt||0));return n?{lane:n.lane,t:n.t}:null;},relais:()=>({role:rl.role,code:rl.code,linked:!!rl.conn||!!(rl.conns&&rl.conns.length),n:rl.n}),laneTip:(g,sc)=>{gm.game=g;return gmLaneTip(sc);},coach:o=>gmCoach(o),legeres:()=>gm.on?gm.chart.notes.filter(n=>n.light).length:0,now:()=>gm.on?gmNow():null,balle:()=>({sx:gm.sx,vx:gm.vx,sx2:gm.sx2,vx2:gm.vx2}),notes:()=>gm.on?gm.chart.notes.map(n=>({t:n.t,lane:n.lane})):[],on:()=>gm.on,sc:()=>gm.sc,gauge:()=>gm.gauge,voies:()=>gm.chart.nLanes,loop:()=>gm.loop,reste:()=>gm.on?gm.chart.notes.filter(n=>!n.done).length:0,
  debut:()=>gm.from,chart:()=>gm.chart,taps:()=>gm.taps,clics:()=>gm.chart.beats.map(b=>({t:b.t,mute:!!b.mute})),sons:()=>gm.clipSrcs.length,crete:()=>{const d=gm.buffer?gm.buffer.getChannelData(0):[];let m=0;for(let i=0;i<d.length;i+=50)m=Math.max(m,Math.abs(d[i]));return m;},vitesse:()=>gm.rate,pops:()=>gm.pops,bloquerSon:(figé)=>{if(figé)ctx.resume=()=>Promise.resolve();return ctx.suspend();},charley:()=>gm.hh.map(n=>n.t),aides:()=>gmEPref(),impacts:()=>gm.chart.notes.filter(n=>n.dx!=null).map(n=>n.dx),padCharley:()=>gmHHPad(),hhSc:()=>gm.hhSc,chute:()=>!!gm.drop,vr:()=>vrMod,vrApi,
  mem:{st:()=>({on:!!gm.memOn,s:gm.memS,v:gm.memV,vis:gm.on?gmMemVis(gmNow()):1,sc:gm.sc}),notes:()=>gm.chart.notes.map(n=>({t:n.t,lane:n.lane,id:n.id,res:n.res,var:!!n.var,simp:!!n.simp})),lanes:()=>GM_LANES[gm.game].map(l=>l.ids[0]),pad:(lane,at,id)=>gmHit(lane,at,false,{id,v:0.8}),first:()=>gm.firstT},
  pls:{start:id=>plsStart(id),fin:()=>gmFinish(false),end:()=>{gm.ended=true;gmFinish(false);},rh:()=>gm.rh,sel:()=>gm.plSel,render:()=>gmRender()}};
/* ---------- Test du jour : ta forme, pour régler la séance ----------
   Croches main droite. Départ à 50 BPM, +8 à chaque mesure tant que tu suis.
   Deux mesures de suite sous 85 % : c'est fini. Ta forme = le tempo le plus rapide tenu à 85 %. */
const PL_START=50,PL_STEP=8,PL_MAX=200,PL_RATIO=0.8;
const plDay=d=>{const x=new Date(d);return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate();};
function plList(){return Array.isArray(pr.place)?pr.place:(pr.place=[]);}
function plToday(){const L=plList(),t=plDay(Date.now());return L.find(x=>plDay(x.d)===t)||null;}
function plSkipped(){try{return localStorage.getItem('poumtchak.test.passe')===plDay(Date.now());}catch(e){return false;}}
const plStartBpm=f=>Math.max(40,Math.min(200,Math.round(f*PL_RATIO/5)*5));
function plBanners(){
  const show=!plToday()&&!plSkipped();
  document.querySelectorAll('.pl-ban').forEach(b=>{b.hidden=!show;});
}
function plStart(){
  mnStop();
  if(state.tab!=='mains')showTab('mains');
  sheetClose();
  mn.place={ev:0,fail:0,lead:0,best:0,orig:{sel:{l:mn.sel.l,r:mn.sel.r},mode:mn.mode,walk:mn.walk}};
  mn.barBpm=[];
  mn.mode='ensemble';mn.walk=false;$('#mnWalk').checked=false;mn.sel={l:-1,r:2};mnRender();
  setBpm(PL_START);
  mn.goal={place:true,cb:()=>plDone(),abort:()=>plAbort()};
  $('#mnMsg').textContent='Test du jour : tape des croches (« ti-ti », 2 coups par temps) sur un pad. Le tempo monte à chaque mesure une fois que tu as trouvé le rythme.';
  withCalib(mnSrc(),mnPlay);
}
function plRestore(){
  const P=mn.place;mn.place=null;if(!P)return;
  mn.sel=P.orig.sel;mn.mode=P.orig.mode;mn.walk=P.orig.walk;$('#mnWalk').checked=!!mn.walk;mnRender();
}
function plAbort(){plRestore();$('#mnMsg').textContent='Test arrêté. Tu peux le refaire quand tu veux.';}
/* Une mesure finie depuis assez longtemps pour être notée : on la juge. */
function plEval(k){
  const P=mn.place;if(!P)return;
  while(P.ev<=k-2){
    const j=P.ev++,o=mn.bs[j],h=o&&o.r;
    const p=h&&h.n?mnPct(h.ok,h.n,h.x):0;
    if(p>=85){P.best=Math.max(P.best,mn.barBpm[j]||0);P.fail=0;}else if(P.best>0)P.fail++;else P.lead++;
  }
}
function plTick(){
  plEval(mn.bar);
  const P=mn.place;
  if(P.fail>=2||(!P.best&&P.lead>=4)||mn.bar>=40){mn.goalEnd=mn.nextT;return;}
  /* le tempo ne monte qu'une fois que tu as trouvé le rythme */
  if(mn.bar>0&&P.best>0&&state.bpm<PL_MAX){setBpm(Math.min(PL_MAX,state.bpm+PL_STEP));mn.q.push({t:mn.nextT,say:state.bpm+' BPM'});}
  mn.barBpm[mn.bar]=state.bpm;
}
function plDone(){
  const P=mn.place;plRestore();
  if(!P||!P.best){
    setBpm(PL_START);
    sheetOpen('<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">?</div><div><h3>Test du jour</h3><p class="pr-score">Pas assez de coups justes pour mesurer.</p></div></div>'+
      '<div class="pr-sec"><p class="pr-hint">Tape sur un pad, n\'importe lequel, en même temps que les croches (2 coups par temps), dès la fin du décompte ; le tempo ne monte qu\'une fois que tu as trouvé le rythme. Si le calage te semble faux, touche « Caler ».</p></div>'+
      '<div class="row pr-btns"><button type="button" class="btn" id="plAgain">Refaire le test</button><button type="button" class="btn ghost" id="plLater">Plus tard</button></div>');
    $('#plAgain').addEventListener('click',plStart);
    $('#plLater').addEventListener('click',sheetClose);
    return;
  }
  const L=plList(),prev=L.length?L[L.length-1]:null;
  L.push({d:Date.now(),bpm:P.best});if(L.length>120)L.shift();prSave();
  const start=plStartBpm(P.best);setBpm(start);
  const diff=prev?P.best-prev.bpm:null;
  const vals=L.slice(-10).map(x=>x.bpm);
  let h='<button type="button" class="ib pr-x" id="plX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">'+P.best+'</div><div><h3>Ta forme du jour</h3><p class="pr-score"><b>'+P.best+'</b> BPM en croches'+
    (diff==null?' · premier test':' · '+(diff>0?'<span class="new">+'+diff+' depuis la dernière fois</span>':diff<0?diff+' depuis la dernière fois':'comme la dernière fois'))+'</p></div></div>';
  h+='<div class="pr-sec">'+(vals.length>1?'<p class="pr-k">Tes '+vals.length+' derniers tests</p>'+prSpark(vals,{fmt:v=>v+' BPM'}):'<p class="pr-hint">Refais le test les prochains jours : tu verras ta forme évoluer.</p>')+'</div>';
  h+='<div class="pr-sec pr-tempo"><div><span class="pr-k">Forme</span><b>'+P.best+'</b><small>BPM</small></div>'+prGauge(P.best,start)+
    '<div class="nx"><span class="pr-k">On part à</span><b>'+start+'</b><small>BPM</small></div></div>';
  h+='<div class="pr-sec"><p class="pr-hint">'+(diff!=null&&diff<=-16?'Moins en forme qu\'avant : c\'est normal certains jours. On part plus doucement, ça viendra.':'Pour bien travailler, on démarre un peu sous ta forme : '+Math.round(PL_RATIO*100)+' %, soit '+start+' BPM.')+'</p></div>';
  h+='<div class="row pr-btns"><button type="button" class="btn" id="plPlay">Jouer à '+start+' BPM</button><button type="button" class="btn ghost" id="plPc">Parcours</button></div>';
  sheetOpen(h);
  $('#plPlay').addEventListener('click',()=>{sheetClose();withCalib(mnSrc(),mnPlay);});
  $('#plPc').addEventListener('click',()=>{sheetClose();showTab('parcours');});
  $('#plX').addEventListener('click',sheetClose);
  plBanners();prRender();
}
document.querySelectorAll('.pl-go').forEach(b=>b.addEventListener('click',plStart));
document.querySelectorAll('.pl-no').forEach(b=>b.addEventListener('click',()=>{try{localStorage.setItem('poumtchak.test.passe',plDay(Date.now()));}catch(e){}plBanners();}));
plBanners();
/* ---------- Calage avant de jouer ----------
   2 clics pour écouter, puis 5 clics sur lesquels tu frappes. Le retard médian de tes frappes
   devient le décalage de l'entrée utilisée (écran, batterie MIDI ou micro). Demandé une fois par
   séance et par entrée, et de nouveau si le délai du son change (écouteurs Bluetooth branchés…). */
const CB_BPM=100,CB_LISTEN=2,CB_TAPS=5,CB_MIN=4;
const CB_KEY='poumtchak.calib';
let cbMem={};try{cbMem=JSON.parse(localStorage.getItem(CB_KEY)||'{}')||{};}catch(e){}
const cb={on:false,src:'screen',go:null,t0:0,clicks:[],taps:[],raf:0,done:{},lat:{},endT:0,lastK:-9};
Object.keys(cbMem).forEach(k=>{if(typeof cbMem[k]==='number'){cb.done[k]=true;cb.lat[k]=cbMem[k];}});
function cbRemember(src){cb.done[src]=true;cb.lat[src]=outLat();cbMem[src]=cb.lat[src];try{localStorage.setItem(CB_KEY,JSON.stringify(cbMem));}catch(e){}}
const CB_WHERE={screen:'sur le grand bouton',midi:'sur ta batterie MIDI',mic:'sur ta batterie'};
/* sans batterie vraiment branchée, on cale l'écran : allumer « batterie électronique » sans appareil ne redemande pas un calage */
const gmCalSrc=()=>gm.midi&&midiInputs().length?'midi':'screen';
const mnSrc=()=>mn.midi&&midiInputs().length?'midi':'screen';
const kvSrc=()=>kvMidi?'midi':kvMic?'mic':'screen';
function cbNeeded(src){
  let force=window.__calibForce===true;
  /* tests automatiques : pas de calage imposé, sauf demande */
  if(navigator.webdriver&&!force)return false;
  if(!cb.done[src])return true;
  return Math.abs(outLat()-(cb.lat[src]||0))>0.03;
}
/* Écouteurs branchés ou débranchés : le délai du son a changé, même si le navigateur ne le dit pas (Safari, beaucoup d'Android).
   Le prochain jeu redemande donc un calage au lieu de garder l'ancien. */
try{navigator.mediaDevices&&navigator.mediaDevices.addEventListener&&navigator.mediaDevices.addEventListener('devicechange',()=>{cb.done={};cb.lat={};cbMem={};try{localStorage.removeItem(CB_KEY);}catch(e){}});}catch(e){}
function withCalib(src,go){ensureAudio();if(cbNeeded(src))cbOpen(src,go);else go();}
function cbOpen(src,go){
  if(!ensureAudio()){if(go)go();return;}
  cb.src=src;cb.go=go||null;
  $('#calib').hidden=false;document.body.classList.add('cb-open');
  $('#cbTap').hidden=src!=='screen';
  $('#cbGo').textContent=cb.go?'Jouer':'OK';
  cbRun();
  setTimeout(()=>{const t=src==='screen'?$('#cbTap'):$('#cbSkip');if(t)t.focus({preventScroll:true});},50);
}
function cbClose(){
  cb.on=false;cancelAnimationFrame(cb.raf);
  $('#calib').hidden=true;document.body.classList.remove('cb-open');
}
function cbRun(){
  cb.on=true;cb.taps=[];cb.lastK=-9;
  const iv=60/CB_BPM;cb.t0=ctx.currentTime+0.3;cb.clicks=[];
  for(let k=0;k<CB_LISTEN+CB_TAPS;k++){const t=cb.t0+k*iv;cb.clicks.push(t);clickSound(t,k%4===0);}
  cb.endT=cb.clicks[cb.clicks.length-1]+0.45;
  const d=$('#cbDots');d.innerHTML='';for(let i=0;i<CB_TAPS;i++)d.appendChild(document.createElement('i'));
  $('#cbLine').hidden=true;$('#cbRes').textContent='';
  $('#cbSkip').hidden=false;$('#cbAgain').hidden=true;$('#cbGo').hidden=true;
  /* le son bloqué ne laisse pas le calage figé : on le recrée et on relance les clics */
  
  $('#cbDo').textContent='Écoute le clic…';
  cancelAnimationFrame(cb.raf);cb.raf=requestAnimationFrame(cbFrame);
}
function cbFrame(){
  if(!cb.on)return;
  const heard=ctx.currentTime-outLat(),iv=60/CB_BPM;
  const k=Math.floor((heard-cb.t0)/iv+0.0001);
  if(k!==cb.lastK){
    cb.lastK=k;
    const tap=$('#cbTap');
    if(k>=0&&k<CB_LISTEN+CB_TAPS){tap.classList.add('beat');setTimeout(()=>tap.classList.remove('beat'),110);}
    tap.classList.toggle('go',k>=CB_LISTEN-1);
    const where=CB_WHERE[cb.src];
    if(k<0)$('#cbDo').textContent='Écoute le clic…';
    else if(k<CB_LISTEN)$('#cbDo').textContent='Écoute : '+(k+1)+' / '+CB_LISTEN+'. Ensuite, tape '+where+' en même temps que chaque clic.';
    else if(k<CB_LISTEN+CB_TAPS)$('#cbDo').textContent='À toi : tape '+where+' avec le clic ('+(k-CB_LISTEN+1)+' / '+CB_TAPS+').';
    [...$('#cbDots').children].forEach((n,i)=>n.classList.toggle('now',i===k-CB_LISTEN));
  }
  if(ctx.currentTime>cb.endT){cbEnd();return;}
  cb.raf=requestAnimationFrame(cbFrame);
}
/* raw : l'instant de la frappe, ramené sur l'horloge du son, délai de sortie déjà retiré. */
function cbTap(src,raw){
  if(!cb.on||src!==cb.src)return;
  let bi=-1,bd=1e9;
  cb.clicks.forEach((t,i)=>{const d=raw-t;if(Math.abs(d)<Math.abs(bd)){bd=d;bi=i;}});
  if(bi<CB_LISTEN||Math.abs(bd)>0.32||cb.taps.some(x=>x.i===bi))return;
  cb.taps.push({i:bi,d:bd});
  const dot=$('#cbDots').children[bi-CB_LISTEN];if(dot)dot.classList.add('on');
}
function cbScreenTap(){
  if(!cb.on||cb.src!=='screen'||!ctx)return;
  const tap=$('#cbTap');tap.classList.add('hit');setTimeout(()=>tap.classList.remove('hit'),90);
  cbTap('screen',ctx.currentTime-outLat());
}
function cbMidi(e){
  const [st,note,vel]=e.data;
  if((st&0xf0)!==0x90||!vel||!GM_DRUM[note])return;
  ensureAudio();
  let t=ctx.currentTime;
  try{const o=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();if(o&&o.performanceTime)t=o.contextTime+(e.timeStamp-o.performanceTime)/1000;else t=ctx.currentTime-(performance.now()-e.timeStamp)/1000;}catch(err){}
  lightIcons([GM_DRUM[note]]);
  cbTap('midi',t-outLat());
}
const cbMed=a=>{const b=a.slice().sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2;};
function cbSet(src,ms){
  if(src==='screen')setOff(ms);
  else{state.kvl[src==='midi'?'midiOff':'micOff']=Math.max(-200,Math.min(500,Math.round(ms)));save();offShowAll();}
}
/* Les 5 derniers calages comptent, par entrée, tant que le son sort au même endroit : changer
   d'écouteurs change le délai, et les anciennes mesures ne valent plus. */
const CB_HIST_KEY='poumtchak.calib.hist',CB_HIST=5;
let cbHist={};try{const o=JSON.parse(localStorage.getItem(CB_HIST_KEY)||'{}');if(o&&typeof o==='object')cbHist=o;}catch(e){}
function cbHistSave(){try{localStorage.setItem(CB_HIST_KEY,JSON.stringify(cbHist));}catch(e){}}
function cbAverage(src,ms){
  const now=outLat(),old=Array.isArray(cbHist[src])?cbHist[src]:[];
  const L=old.filter(x=>x&&typeof x.ms==='number'&&isFinite(x.ms)&&Math.abs((x.lat||0)-now)<=0.03);
  L.push({ms:Math.round(ms),lat:now});
  cbHist[src]=L.slice(-CB_HIST);cbHistSave();
  return {ms:cbHist[src].reduce((a,x)=>a+x.ms,0)/cbHist[src].length,n:cbHist[src].length};
}
function cbEnd(){
  cb.on=false;cancelAnimationFrame(cb.raf);
  [...$('#cbDots').children].forEach(n=>n.classList.remove('now'));
  $('#cbTap').classList.remove('go');
  $('#cbSkip').hidden=true;$('#cbAgain').hidden=false;$('#cbGo').hidden=false;$('#cbForget').hidden=true;
  const n=cb.taps.length;
  if(n<CB_MIN){
    $('#cbDo').textContent='Pas assez de frappes ('+n+' sur '+CB_TAPS+').';
    $('#cbRes').textContent='Recommence en tapant en même temps que chaque clic, ou joue sans caler.';
    if(cb.go)$('#cbGo').textContent='Jouer sans caler';
    return;
  }
  const ds=cb.taps.map(x=>x.d*1000),med=cbMed(ds),mad=cbMed(ds.map(d=>Math.abs(d-med)));
  const avg=cbAverage(cb.src,med);
  cbSet(cb.src,Math.round(avg.ms));
  cbRemember(cb.src);
  const tot=Math.max(0,Math.round(outLat()*1000+avg.ms));
  $('#cbDo').textContent='C\'est calé !';
  $('#cbForget').hidden=avg.n<2;
  $('#cbRes').textContent='Délai compensé : '+tot+' ms'+(avg.n>1?', moyenne de tes '+avg.n+' derniers réglages':'')+'. '+(mad<=25?'Tes frappes étaient très régulières.':mad<=50?'Tes frappes étaient assez régulières.':'Tes frappes étaient un peu irrégulières : recommence si tu veux un calage plus précis.');
  const g=$('#cbG');g.querySelectorAll('b').forEach(b=>b.remove());
  ds.forEach(d=>{const b=document.createElement('b');b.style.left=(50+Math.max(-48,Math.min(48,(d-med)/2)))+'%';g.appendChild(b);});
  $('#cbLine').hidden=false;
  $('#cbGo').focus({preventScroll:true});
}
function cbFinish(){
  /* « Jouer sans caler » après un calage raté : le choix est gardé, la fenêtre ne revient pas à chaque jeu */
  if(!cb.done[cb.src])cbRemember(cb.src);
  const go=cb.go;cb.go=null;cbClose();
  if(go)go();
}
$('#cbTap').addEventListener('pointerdown',e=>{e.preventDefault();cbScreenTap();});
$('#cbTap').addEventListener('click',e=>{if(e.detail===0)cbScreenTap();});
$('#cbTap').addEventListener('contextmenu',e=>e.preventDefault());
$('#cbForget').addEventListener('click',()=>{
  const L=cbHist[cb.src]||[],last=L[L.length-1];
  cbHist[cb.src]=last?[last]:[];cbHistSave();
  if(last)cbSet(cb.src,last.ms);
  $('#cbForget').hidden=true;
  $('#cbRes').textContent='Anciens réglages oubliés : seul le dernier compte.';
});
$('#cbAgain').addEventListener('click',()=>{$('#cbGo').textContent=cb.go?'Jouer':'OK';cbRun();});
$('#cbGo').addEventListener('click',cbFinish);
$('#cbSkip').addEventListener('click',()=>{cbRemember(cb.src);cbFinish();});
document.addEventListener('keydown',e=>{
  if($('#calib').hidden)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cbRemember(cb.src);cbFinish();return;}
  if(!cb.on||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(k===' '||k==='f'||k==='j'||k==='enter'){e.preventDefault();e.stopImmediatePropagation();cbScreenTap();}
},true);
/* Jeu en cours : pas de sélection de texte, pas de menu au toucher long. */
['selectstart','contextmenu','dragstart'].forEach(ev=>document.addEventListener(ev,e=>{
  if(document.body.classList.contains('mn-live')||document.body.classList.contains('cb-open')||(kvOpen&&state.playing)){
    const t=e.target;if(t&&t.closest&&t.closest('input,textarea,select'))return;
    e.preventDefault();
  }
}));
/* pour les tests */
window.__cb=()=>({on:cb.on,clicks:cb.clicks.slice(),now:ctx?ctx.currentTime-outLat():0});
$('#offCal').addEventListener('click',()=>cbOpen(kvSrc(),null));
$('#mnCal').addEventListener('click',()=>{if(mn.on)mnStop();cbOpen(mnSrc(),null);});
/* Revenir aux valeurs par défaut : les réglages seulement (jamais la progression, les chants, les exercices, les playlists) */
const RG_RESET_KEYS=['poumtchak.volume','poumtchak.jeux','poumtchak.jeux.plus','poumtchak.plis','poumtchak.calib','poumtchak.calib.hist','poumtchak.jeux.ecoute','poumtchak.jeux.micro','poumtchak.jeux.charley','poumtchak.mains','poumtchak.kitplan','poumtchak.simple','poumtchak.rythme.tous','poumtchak.mainsexo'];
$('#rgReset').addEventListener('click',()=>{
  const b=$('#rgReset');
  if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Sûr ? Touche encore pour tout remettre';$('#rgResetMsg').textContent='Ta progression et tes chants sont gardés.';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Revenir aux valeurs par défaut';}},5000);return;}
  try{RG_RESET_KEYS.forEach(k=>localStorage.removeItem(k));sessionStorage.removeItem('poumtchak.plis');sessionStorage.removeItem('poumtchak.jeux.plus');}catch(e){}
  state.sound='synth';state.click=true;state.kvl.off=0;state.kvl.midiOff=0;state.kvl.micOff=0;state.bpm=100;
  flushSave();saveStore();
  $('#rgResetMsg').textContent='Réglages remis à zéro. L\'appli redémarre…';
  setTimeout(()=>location.reload(),600);
});
$('#rgCal').addEventListener('click',()=>{if(mn.on)mnStop();cbOpen(midiInputs().length?'midi':'screen',null);});
/* Réglage fin du retard : deux curseurs (batterie, écran) et un essai sur des clics.
   Chaque coup est gardé brut ; le curseur ne fait que le redécaler, donc les points bougent en direct. */
const RT_BPM=80,RT_N=24;
var rt={on:false,t0:0,clicks:[],hits:[],raf:0,end:0};
function rtStop(){rt.on=false;cancelAnimationFrame(rt.raf);$('#rtGo').textContent='Essayer';}
function rtStart(){
  if(!ensureAudio())return;
  if(cb.on||gm.on)return;
  rt.on=true;rt.hits=[];rt.clicks=[];
  const iv=60/RT_BPM;rt.t0=ctx.currentTime+0.4;
  for(let k=0;k<RT_N;k++){const t=rt.t0+k*iv;rt.clicks.push(t);clickSound(t,k%4===0);}
  rt.end=rt.clicks[RT_N-1]+0.5;
  $('#rtTry').hidden=false;$('#rtGo').textContent='Arrêter';
  $('#rtDo').textContent=(midiInputs().length&&gm.midi?'Frappe sur ta batterie':'Tape sur le rond ou la barre d\'espace')+' en même temps que chaque clic.';
  rtDraw();
  const tick=()=>{if(!rt.on)return;if(ctx.currentTime>rt.end){rtStop();rtDraw(true);return;}rt.raf=requestAnimationFrame(tick);};
  rt.raf=requestAnimationFrame(tick);
}
function rtAdd(src,raw){
  if(!rt.on)return;
  let bd=1e9;rt.clicks.forEach(t=>{const d=raw-t;if(Math.abs(d)<Math.abs(bd))bd=d;});
  if(Math.abs(bd)>0.45)return;
  rt.hits.push({src,raw});rt.hits=rt.hits.slice(-16);rtDraw();
}
/* l'écart d'un coup avec le clic le plus proche, une fois le réglage actuel appliqué (ms) */
function rtDev(h){
  const off=(h.src==='midi'?state.kvl.midiOff:state.kvl.off)||0,at=h.raw-off/1000;
  let bd=1e9;rt.clicks.forEach(t=>{const d=at-t;if(Math.abs(d)<Math.abs(bd))bd=d;});
  return bd*1000;
}
function rtDraw(done){
  const g=$('#rtG');if(!g)return;
  g.querySelectorAll('b').forEach(b=>b.remove());
  const ds=rt.hits.map(rtDev);
  ds.forEach(d=>{const b=document.createElement('b');b.className='rt-p';b.style.left=(50+Math.max(-48,Math.min(48,d/4)))+'%';g.appendChild(b);});
  const r=$('#rtRes');if(!r)return;
  if(ds.length<4){r.textContent=done?'Pas assez de coups : appuie sur « Essayer » et frappe avec les clics.':'';return;}
  const m=Math.round(cbMed(ds)),src=rt.hits[rt.hits.length-1].src,which=src==='midi'?'« Avec ma batterie branchée »':'« À l\'écran ou au clavier »';
  r.textContent=Math.abs(m)<=15?'Tes coups tombent au milieu (écart '+msTxt(m)+') : c\'est bien réglé.':
    m>0?'Tes coups sont comptés en retard de '+m+' ms : pousse le curseur '+which+' vers la droite (+'+m+' ms environ).':
    'Tes coups sont comptés en avance de '+(-m)+' ms : pousse le curseur '+which+' vers la gauche ('+m+' ms environ).';
}
function rtMidi(e){
  const [st,note,vel]=e.data;
  if((st&0xf0)!==0x90||!vel||!GM_DRUM[note])return;
  let t=ctx.currentTime;
  try{const o=ctx.getOutputTimestamp&&ctx.getOutputTimestamp();if(o&&o.performanceTime)t=o.contextTime+(e.timeStamp-o.performanceTime)/1000;else t=ctx.currentTime-(performance.now()-e.timeStamp)/1000;}catch(err){}
  lightIcons([GM_DRUM[note]]);
  rtAdd('midi',t-outLat());
}
function rtScreenTap(e){
  if(!rt.on||!ctx)return;
  const lag=e&&e.timeStamp>0?performance.now()-e.timeStamp:0;
  const tap=$('#rtTap');tap.classList.add('hit');setTimeout(()=>tap.classList.remove('hit'),90);
  rtAdd('screen',ctx.currentTime-(lag>=0&&lag<150?lag/1000:0)-outLat());
}
$('#rtGo').addEventListener('click',()=>{if(rt.on)rtStop();else rtStart();});
$('#rtTap').addEventListener('pointerdown',e=>{e.preventDefault();rtScreenTap(e);});
$('#rtTap').addEventListener('click',e=>{if(e.detail===0)rtScreenTap(e);});
document.addEventListener('keydown',e=>{
  if(!rt.on||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key===' '||e.key==='Enter'){if(e.target&&e.target.closest&&e.target.closest('#rtGo'))return;e.preventDefault();e.stopImmediatePropagation();rtScreenTap(e);}
},true);
$('#rtMidi').addEventListener('input',e=>setMidiOff(+e.target.value));
$('#rtScreen').addEventListener('input',e=>setOff(+e.target.value));
offShowAll();
window.__rt=()=>({on:rt.on,clicks:rt.clicks.slice(),hits:rt.hits.length,devs:rt.hits.map(rtDev)});
window.__rtAdd=(src,raw)=>rtAdd(src,raw);
$('#pzB').addEventListener('click',()=>pzSet(!pzOn()));
/* Rythme, M'entraîner et Mains : Espace = lecture, puis pause / reprise (il ne réactive plus le bouton qui a le focus) */
document.addEventListener('keydown',e=>{
  if(e.key!==' '||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(!['rythme','pratique','mains'].includes(state.tab)||gm.on||kvOpen||cb.on||rt.on)return;
  if(!$('#mnRes').hidden||!$('#fsBox').hidden||!$('#calib').hidden)return;
  const t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"]'))return;
  e.preventDefault();e.stopImmediatePropagation();
  const run=state.tab==='mains'?mn.on:state.playing;
  if(run)pzSet(!pzOn());else $('#play').click();
},true);
$('#play').addEventListener('click',()=>{
  if(kvOpen&&state.kvl.mode==='ecrit'){$('#ecGo').click();return;}
  if(state.tab==='mains'){if(mn.on)mnStop();else withCalib(mnSrc(),mnPlay);return;}
  if(state.tab==='rythme'&&!state.playing&&state.bars.some(b=>Object.values(b).some(a=>a.some(Boolean))))ssDone('rythme');
  const wasDrill=drill;
  drill=null;state.mute=false;
  if(wasDrill==='mic'&&state.live)stopLive();
  if(state.playing)stop();else if(kvOpen)withCalib(kvSrc(),play);else play();
  if(wasDrill)$('#drillMsg').textContent='';
  updateDrillUI();
});

const taps=[];
function tapTempo(){
  const now=performance.now();
  if(taps.length&&now-taps[taps.length-1]>2000)taps.length=0;
  taps.push(now);if(taps.length>6)taps.shift();
  if(taps.length>=2){
    let sum=0;for(let i=1;i<taps.length;i++)sum+=taps[i]-taps[i-1];
    setBpm(60000/(sum/(taps.length-1)));
  }
  const b=$('#tap');b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),90);
}
$('#tap').addEventListener('pointerdown',e=>{e.preventDefault();tapTempo();});
$('#tap').addEventListener('click',e=>{if(e.detail===0)tapTempo();});

const PLAY_ICON='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg><span>Jouer</span>';
const STOP_ICON='<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/></svg><span>Stop</span>';
function updateControls(){
  const m=M();
  [...meterSeg.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.meter)));
  [...$('#swingSeg').children].forEach(b=>{
    b.setAttribute('aria-pressed',String((b.dataset.v==='1')===state.swing));
    b.disabled=m.perBeat!==4;
  });
  [...$('#solfSeg').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.solf)));
  [...$('#brushSeg').children].forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===state.brush)));
  $('#sndBtnT').textContent=SOUNDS[state.sound]||'Son';
  /* sur un petit écran, le texte se cache à côté du bouton Retour : le nom du bouton reste */
  $('#sndBtn').setAttribute('aria-label','Son : '+(SOUNDS[state.sound]||'Son'));
  [...$('#soundSeg').children,...$('#rgSound').children,...$('#sndPop').querySelectorAll('button[data-v]')].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.sound)));
  [...$('#kvSound').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.sound)));
  if(kvOpen&&$('#kvPat').value!==(state.pattern||''))fillKitPat();
  [...patHost.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===state.pattern)));
  $('#clic').setAttribute('aria-pressed',String(state.click));
  const pb=$('#play');
  pb.innerHTML=(state.tab==='mains'?mn.on:state.playing)?STOP_ICON:PLAY_ICON;
  {const run=state.tab==='mains'?mn.on:state.playing&&!kvOpen,z=$('#pzB');z.hidden=!run;z.setAttribute('aria-pressed',String(run&&pzOn()));z.textContent=run&&pzOn()?'Reprendre':'Pause';}
  refreshTempoRead();
  updateDrillUI();
  save();
}
function refreshTempoRead(){
  const m=M();
  let t=state.bpm+' BPM · '+m.label+(state.swing?' · ternaire':'');
  if(state.live&&res&&res.from==='live'&&res.bpm!=null&&res.clarity>=0.12)t='écoute ≈ '+Math.round(effBpm(res))+' BPM';
  $('#tempoRead').textContent=t;
}
function renderAll(){refreshLabels();refreshPads();renderBars();renderGrid();refreshText();updateControls();renderRhAll();rhUndoBtn();}

/* ---------- Travailler ---------- */
var grooves=[];
let workTimer=null;
function setWork(t){
  $('#workMsg').textContent=t;
  clearTimeout(workTimer);workTimer=setTimeout(()=>{$('#workMsg').textContent='';},6000);
}
function updateWork(){
  $('#rampOn').checked=state.ramp.on;
  $('#rampAdd').value=String(state.ramp.add);
  $('#rampEvery').value=String(state.ramp.every);
  $('#silOn').checked=state.sil.on;
  $('#silEvery').value=String(state.sil.every);
}
$('#rampOn').addEventListener('change',e=>{
  state.ramp.on=e.target.checked;
  if(state.playing)rampBase=state.ramp.on?state.bpm:null;
  save();
});
$('#rampAdd').addEventListener('change',e=>{state.ramp.add=+e.target.value;save();});
$('#rampEvery').addEventListener('change',e=>{state.ramp.every=+e.target.value;save();});
$('#silOn').addEventListener('change',e=>{
  state.sil.on=e.target.checked;
  if(!state.sil.on)$('#silFlag').hidden=true;
  save();
});
$('#silEvery').addEventListener('change',e=>{state.sil.every=+e.target.value;save();});

/* ---------- Mes grooves ---------- */
const b64=str=>{
  const u=new TextEncoder().encode(str);let bin='';
  u.forEach(c=>{bin+=String.fromCharCode(c);});
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const unb64=str=>{
  const bin=atob(str.replace(/-/g,'+').replace(/_/g,'/'));
  const u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  return new TextDecoder().decode(u);
};
function currentGroove(name){
  const m=M();
  return {n:name||'Sans nom',m:state.meter,s:state.swing,b:state.bpm,g:state.bars.map(g=>packGrid(g,m))};
}
function loadGroove(gr){
  stop();
  state.meter=gr.m;state.swing=gr.s&&M().perBeat===4;
  const m=M();
  const bars=gr.g.map(x=>unpackGrid(x,m)).filter(Boolean);
  if(!bars.length)return false;
  state.bars=bars;state.bar=0;state.pattern=null;
  setBpm(gr.b);renderAll();
  $('#grooveName').value=gr.n;
  return true;
}
function gmsg(t,err){const e=$('#grooveMsg');e.textContent=(err?'Erreur : ':'')+t;e.className='msg'+(err?' err':'');}
function renderGrooves(){
  const host=$('#grooveList');host.innerHTML='';
  if(!grooves.length){host.appendChild(el('p','hint','Aucun groove enregistré pour l\'instant.'));return;}
  grooves.forEach((gr,i)=>{
    const row=el('div','grv');
    row.append(el('span','gn',gr.n),el('span','gm',METERS[gr.m].label+' · '+gr.b+' BPM · '+gr.g.length+(gr.g.length>1?' mesures':' mesure')+(gr.s?' · ternaire':'')));
    const sp=el('div','sp');
    const load=el('button','btn','Charger');load.type='button';
    load.setAttribute('aria-label','Charger le groove '+gr.n);
    load.addEventListener('click',()=>{loadGroove(gr)?gmsg('« '+gr.n+' » chargé.'):gmsg('Ce groove est illisible.',true);});
    const del=el('button','btn ghost','Supprimer');del.type='button';
    del.setAttribute('aria-label','Supprimer le groove '+gr.n);
    del.addEventListener('click',()=>{grooves.splice(i,1);saveStore();renderGrooves();gmsg('« '+gr.n+' » supprimé.');$('#grooveSave').focus();});
    const ren=el('button','btn ghost','Renommer');ren.type='button';
    ren.setAttribute('aria-label','Renommer le groove '+gr.n);
    ren.addEventListener('click',()=>{
      const nn=($('#grooveName').value||'').trim().slice(0,40);
      if(!nn||nn===gr.n){gmsg('Écris le nouveau nom dans la case « Nom du groove », puis Renommer.',true);$('#grooveName').focus();return;}
      if(grooves.some(x=>x!==gr&&x.n.toLowerCase()===nn.toLowerCase())){gmsg('Ce nom est déjà pris.',true);return;}
      const old=gr.n;gr.n=nn;if(gm.rh==='grv:'+old){gm.rh='grv:'+nn;gmSave();}
      saveStore();renderGrooves();gmsg('« '+old+' » s\'appelle maintenant « '+nn+' ».');
    });
    sp.append(load,ren,del);row.appendChild(sp);
    host.appendChild(row);
  });
}
$('#grooveSave').addEventListener('click',()=>{
  const name=$('#grooveName').value.trim().slice(0,40);
  if(!name){gmsg('Donne un nom au groove.',true);$('#grooveName').focus();return;}
  const gr=currentGroove(name);
  const i=grooves.findIndex(x=>x.n.toLowerCase()===name.toLowerCase());
  if(i>=0)grooves[i]=gr;else grooves.unshift(gr);
  if(grooves.length>200)grooves.length=200;
  saveStore();renderGrooves();
  gmsg(i>=0?'« '+name+' » remplacé.':'« '+name+' » enregistré.');
});
$('#grooveLink').addEventListener('click',()=>{
  const name=$('#grooveName').value.trim().slice(0,40)||'Groove';
  const url=location.origin+location.pathname+'#g='+b64(JSON.stringify(currentGroove(name)));
  if(url.length>8000){gmsg('L\'enchaînement est trop long pour un lien.',true);return;}
  if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(url).then(()=>gmsg('Lien copié.'),()=>gmsg('Lien : '+url));
  else gmsg('Lien : '+url);
});
function readHash(){
  const h=location.hash||'';
  if(h.indexOf('#x=')===0){history.replaceState(null,'',location.pathname+location.search);return exoReceive(h.slice(3));}
  if(h.indexOf('#poum=')===0){const raw=h;history.replaceState(null,'',location.pathname+location.search);return pmReceive(raw);}
  if(h.indexOf('#r=')===0){history.replaceState(null,'',location.pathname+location.search);return defiReply(h.slice(3));}
  if(h.indexOf('#g=')!==0)return false;
  let gr=null;
  try{gr=sanitizeGroove(JSON.parse(unb64(h.slice(3))));}catch(e){}
  history.replaceState(null,'',location.pathname+location.search);
  if(!gr){gmsg('Ce lien ne contient pas de groove lisible.',true);return false;}
  if(!loadGroove(gr))return false;
  showTab('rythme');
  gmsg('Groove reçu par le lien : « '+gr.n+' ». Enregistre-le pour le garder.');
  return true;
}

/* ---------- Traduire ---------- */
const msgEl=$('#msg');
function msg(text,err){msgEl.textContent=(err?'Erreur : ':'')+text;msgEl.className='msg'+(err?' err':'');}
function fillDrumSelect(){
  const sel=$('#solfDrum');const cur=sel.value||'poum';sel.innerHTML='';
  DRUMS.forEach(d=>{const o=el('option',null,W(d.id)+' · '+d.name);o.value=d.id;sel.appendChild(o);});
  sel.value=cur;
}
$('#applyPhrase').addEventListener('click',()=>{
  const m=M();const r=parsePhrase($('#txtPhrase').value,m,dict);
  if(r.bad.length){msg('Mot inconnu : « '+[...new Set(r.bad)].join(' », « ')+' ». Ajoute-le au dictionnaire, rien n\'a été changé.',true);return;}
  state.bars[state.bar]=r.grid;state.pattern=null;renderAll();
  msg(r.extra?'Mis dans la grille. '+r.extra+' mot(s) en trop ignoré(s) : la mesure compte '+m.steps+' cases.':'Mis dans la grille : '+m.steps+' cases.');
});
/* jouer un exercice du prof sur l'ordinateur : le jeu Couloirs, avec la vue choisie (partition par défaut) */
function exoPlay(name){
  gm.game='couloirs';gm.rh='exo:'+name;gm.pl=null;gmSave();
  showTab('jeux');gmRender();gmLaunch(null);
}
function exoRender(){
  const host=$('#exoList');if(!host)return;host.textContent='';
  exoSaved().forEach((e,i)=>{
    const li=document.createElement('li'),d=document.createElement('div');
    const b=el('b',null,e.name),sm=el('small',null,exoTokens(e).map(x=>x.map(y=>y.w).join(' ')).join('  |  '));
    d.appendChild(b);d.appendChild(sm);li.appendChild(d);
    const df=defiAll()[e.name],dl=df&&defiLine(df);
    if(dl){const p=el('small','defi-l',dl);d.appendChild(p);}
    if(df&&df.by){const go=el('button','btn','Relever le défi');go.type='button';go.setAttribute('aria-label','Relever le défi de '+df.by+' sur '+e.name);go.addEventListener('click',()=>defiPlay(e.name));li.appendChild(go);}
    const pl=el('button','btn','Jouer sur l\'ordi');pl.type='button';pl.setAttribute('aria-label','Jouer l\'exercice '+e.name+' sur l\'ordinateur');
    pl.addEventListener('click',()=>exoPlay(e.name));li.appendChild(pl);
    const sh=el('button','btn ghost','Envoyer');sh.type='button';sh.setAttribute('aria-label','Envoyer l\'exercice '+e.name+' par un lien');
    sh.addEventListener('click',()=>exoShare(e));li.appendChild(sh);
    const x=el('button','btn ghost','Retirer');x.type='button';x.setAttribute('aria-label','Retirer l\'exercice '+e.name);
    x.addEventListener('click',()=>{const L=exoSaved();L.splice(i,1);try{localStorage.setItem(EXOS_KEY,JSON.stringify(L));}catch(err){}exoRender();});
    li.appendChild(x);host.appendChild(li);
  });
  exmFill();
  if(typeof exosDoor==='function'&&$('#acDoorProf'))exosDoor();
}
/* ---------- Un exercice du prof, et le passage d'un chant qui lui ressemble ----------
   Chaque mesure devient un ensemble de frappes (famille de fût + double croche). Les fûts proches comptent ensemble
   (charley/ride, les trois toms, crash/splash) car la transcription d'un chant les confond souvent, et on ne regarde
   dans le chant que les familles que l'exercice utilise. Ressemblance = F1 des frappes, moyenne sur les mesures.
   Testé sur les chants libres : 0 lien sur 400 exercices au hasard (médiane 0,38), les vrais rythmes trouvés à 0,9-1,
   même avec 15 % de notes perdues et 10 % ajoutées. Sous EXM_OK, ou avec une seule famille, l'appli ne dit rien. */
const EXM_FAM={poum:'K',tchak:'S',tim:'T',doum:'T',toum:'T',tss:'H',tchaa:'H',ding:'H',psch:'C',pchi:'C'};
const EXM_OK=0.8,exmCache=new Map();
let exmNext=null;
function exmSongBars(song){
  const bars=gmSongBars(song),nb=bars.length-1,out=[];for(let b=0;b<nb;b++)out.push(new Set());
  let b=0;
  song.notes.forEach(([t,,id])=>{
    while(b<nb-1&&t>=bars[b+1]-(bars[b+2]-bars[b+1])/32)b++;
    const x=(t-bars[b])/(bars[b+1]-bars[b])*16;if(x<-0.5)return;
    const st=Math.round(x);if(Math.abs(x-st)>0.3||st>15||!EXM_FAM[id])return;
    out[b].add(EXM_FAM[id]+st);
  });
  return out;
}
function exmExoBars(e){
  if(!METERS[e.meter]||METERS[e.meter].steps!==16)return null;
  const fams=new Set();
  const bars=e.bars.map(g=>{const s=new Set();Object.keys(g).forEach(id=>{const f=EXM_FAM[id];if(f&&Array.isArray(g[id]))g[id].forEach((v,i)=>{if(v){s.add(f+i);fams.add(f);}});});return s;});
  return {bars,fams};
}
function exmScore(a,b,fams){
  let n=0,inter=0;
  b.forEach(k=>{if(fams.has(k[0])){n++;if(a.has(k))inter++;}});
  return a.size+n?2*inter/(a.size+n):0;
}
/* le passage le plus proche d'un chant : {score, bar, len, n = mesures où ce rythme revient} ; null si pas comparable */
function exmMatch(e,song){
  const X=exmExoBars(e);if(!X||X.fams.size<2)return null;
  if(X.bars.reduce((t,s)=>t+s.size,0)<4)return null;
  let S=exmCache.get(song.id);if(!S){S=exmSongBars(song);exmCache.set(song.id,S);}
  const L=X.bars.length;if(S.length<L)return null;
  let best=null,n=0;
  for(let i=0;i+L<=S.length;i++){
    let s=0;for(let k=0;k<L;k++)s+=exmScore(X.bars[k],S[i+k],X.fams);s/=L;
    if(s>=EXM_OK)n++;
    if(!best||s>best.score+1e-9)best={score:s,bar:i,len:L};
  }
  return best&&{...best,n};
}
/* les chants qui comptent le plus : ceux du prochain culte, puis les réguliers (fil « dimanche »), puis ceux des playlists */
function exmRank(song){
  const id=song.id,nx=typeof dmNext==='function'?dmNext()||[]:[],rg=typeof dmRegular==='function'?dmRegular()||[]:[];
  const inPl=gmPls.filter(p=>(p.items||[]).includes('chant:'+id)).length;
  return (nx.includes(id)?100:0)+(rg.includes(id)?50:0)+Math.min(inPl,10)*2+(gmCulte(song)?1:0)+(song.free?0:1);
}
async function exmNotes(song){
  if(song.notes.length||!song.free)return song;
  const r=await fetch('chants/'+song.id+'.poumtchak');if(!r.ok)throw new Error('absent');
  song.notes=gmParseSong(await r.arrayBuffer()).notes;return song;
}
/* le meilleur lien pour un exercice, ou null : on n'affirme rien sous le seuil */
async function exmFind(e){
  let best=null;
  for(const song of gmAllSongs()){
    try{await exmNotes(song);}catch(err){continue;}
    const m=exmMatch(e,song);if(!m||m.score<EXM_OK)continue;
    const c={song,...m,rank:exmRank(song)};
    if(!best||c.rank>best.rank||c.rank===best.rank&&(c.score>best.score+0.02||Math.abs(c.score-best.score)<=0.02&&c.n>best.n))best=c;
  }
  return best;
}
let exmGen=0;
async function exmFill(){
  const gen=++exmGen,host=$('#exoList');if(!host)return;
  const L=exoSaved();
  for(let i=0;i<L.length;i++){
    const m=await exmFind(L[i]);
    if(gen!==exmGen)return;
    const li=host.children[i];if(!li||!m)continue;
    const e=L[i],to=m.bar+m.len,where=m.len>1?'mesures '+(m.bar+1)+' à '+to:'mesure '+(m.bar+1);
    const box=el('div','exm');
    box.appendChild(el('span',null,'Te sert pour « '+m.song.title+' », '+where+(m.n>1?' : ce rythme revient '+m.n+' fois dans le chant.':'.')));
    const go=el('button','btn','Exercice puis passage ›');go.type='button';go.setAttribute('aria-label','Jouer l\'exercice '+e.name+' puis le passage du chant '+m.song.title);
    go.addEventListener('click',()=>{exmNext={exo:e.name,id:m.song.id,bar:m.bar,len:LP_LENS.find(x=>x>=Math.max(2,m.len))||8};exoPlay(e.name);});
    box.appendChild(go);li.appendChild(box);
  }
}
/* fin de l'exercice : le passage du chant tout de suite (Pratique, en boucle) */
function exmAfter(){
  const x=exmNext;if(!x||gm.rh!=='exo:'+x.exo)return;
  setTimeout(()=>{
    const box=$('#mnRes');if(box.hidden||box.querySelector('#exmGo'))return;
    const host=box.querySelector('.pr-btns')||box.querySelector('.pr-in');if(!host)return;
    const b=el('button','btn ss-cont','Maintenant, le passage du chant ›');b.type='button';b.id='exmGo';
    b.addEventListener('click',()=>{exmNext=null;sheetClose();lp.id=x.id;lp.bar=x.bar;lp.len=x.len;lpSave();showTab('pratique');lpRender();$('#lpGo').click();});
    host.prepend(b);
  },120);
}
/* Le prof écrit l'exercice sur son appareil et l'envoie par un lien (message, mail) : l'élève l'ouvre et l'exercice est gardé chez lui. */
function exoShare(e,d,say){
  if(d===undefined){const me=(defiAll()[e.name]||{}).me;if(me){defiAsk(e,me);return;}}
  const url=location.origin+location.pathname+'#x='+b64(JSON.stringify({name:e.name,meter:e.meter,swing:!!e.swing,bars:e.bars,...(d?{d}:{})}));
  const txt=d?d.by+' te lance un défi de batterie « '+e.name+' » : '+d.s+' % à '+d.b+' BPM. Ouvre ce lien et essaie de faire mieux !':'Exercice de batterie « '+e.name+' » : ouvre ce lien pour le garder dans Poum Tchak.';
  linkShare(url,'Poum Tchak : '+e.name,txt,say||msg,'L\'exercice est trop long pour un lien.');
}
function linkShare(url,title,text,say,tooLong){
  if(url.length>8000){say(tooLong,true);return;}
  if(navigator.share){navigator.share({title,text,url}).catch(()=>{});return;}
  if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(url).then(()=>say('Lien copié : colle-le dans un message pour l\'envoyer.'),()=>say('Lien : '+url));
  else say('Lien : '+url);
}
function exoFromLink(raw){
  let o=null;try{o=JSON.parse(unb64(raw));}catch(err){}
  if(!o||typeof o.name!=='string'||!METERS[o.meter]||!Array.isArray(o.bars)||!o.bars.length||o.bars.length>64)return null;
  const n=METERS[o.meter].steps,name=o.name.trim().slice(0,40)||'Exercice reçu';
  const bars=o.bars.map(g=>{const c={};IDS.forEach(id=>{const a=g&&Array.isArray(g[id])?g[id]:[];c[id]=Array.from({length:n},(_,k)=>{const v=Math.round(+a[k]||0);return v<0?0:v>3?3:v;});});return c;});
  return {name,meter:o.meter,swing:!!o.swing,bars,defi:defiClean(o.d)};
}
function exoReceive(raw){
  const e=exoFromLink(raw);
  if(!e){msg('Ce lien ne contient pas d\'exercice lisible.',true);return false;}
  const dfi=e.defi,on=e.name;delete e.defi;
  const L=exoSaved(),same=L.find(x=>x.name===e.name);
  if(same&&JSON.stringify(same.bars)===JSON.stringify(e.bars)&&same.meter===e.meter){showTab('mots');if(dfi){defiKeep(e.name,dfi,on);exoRender();defiInvite(e.name);}else msg('« '+e.name+' » est déjà dans tes exercices.');return true;}
  if(same){let k=2;while(L.some(x=>x.name===e.name+' ('+k+')'))k++;e.name=(e.name.slice(0,34)+' ('+k+')');}
  L.push(e);if(L.length>40)L.shift();
  try{localStorage.setItem(EXOS_KEY,JSON.stringify(L));}catch(err){msg('Impossible de garder l\'exercice sur cet appareil.',true);return false;}
  if(dfi)defiKeep(e.name,dfi,on);
  exoRender();showTab('mots');
  msg('Exercice reçu : « '+e.name+' ». Tu le trouves ici, dans Jeux et dans le casque (menu Exercices).');
  if(dfi)defiInvite(e.name);
  return true;
}
/* Le défi du prof : le lien d'un exercice peut porter un score à battre (d:{s,b,by}). L'élève joue,
   puis renvoie son score par un autre lien (#r=). Tout est gardé dans poumtchak.defis, par nom d'exercice :
   {by,s,b,on} = défi reçu (on : son nom chez le prof), me = mon meilleur score, rep = scores reçus des élèves.
   Ce qui vient d'un lien n'est jamais sûr : on garde des nombres bornés et du texte court, affiché comme du texte. */
const DEFI_KEY='poumtchak.defis',DEFI_NOM='poumtchak.defi.nom';
function defiAll(){try{const o=JSON.parse(localStorage.getItem(DEFI_KEY)||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch(e){return {};}}
function defiPut(name,f){
  const A=defiAll(),o=A[name]&&typeof A[name]==='object'?A[name]:{};f(o);
  delete A[name];A[name]=o;const K=Object.keys(A);if(K.length>60)K.slice(0,K.length-60).forEach(k=>delete A[k]);
  try{localStorage.setItem(DEFI_KEY,JSON.stringify(A));}catch(e){}
}
const defiTxt=(x,n)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,n):'';
function defiClean(d){
  if(!d||typeof d!=='object')return null;
  const s=Math.round(+d.s),b=Math.round(+d.b);
  if(!(s>=0&&s<=100)||!(b>=40&&b<=220))return null;
  return {s,b,by:defiTxt(d.by,30)||'Ton prof'};
}
const defiBeat=(me,df)=>!!me&&me.s>=df.s&&me.b>=df.b;
function defiLine(df){
  const r=Array.isArray(df.rep)&&df.rep.length?df.rep[df.rep.length-1]:null,out=[];
  if(df.by)out.push('Défi de '+df.by+' : '+df.s+' % à '+df.b+' BPM'+(df.me?' · ton meilleur : '+df.me.s+' % à '+df.me.b+' BPM'+(defiBeat(df.me,df)?', défi relevé ✓':''):''));
  else if(df.me)out.push('Ton score à battre : '+df.me.s+' % à '+df.me.b+' BPM');
  if(r)out.push('Score reçu de '+r.by+' : '+r.s+' % à '+r.b+' BPM');
  return out.join(' · ');
}
function defiKeep(name,d,on){defiPut(name,o=>{o.by=d.by;o.s=d.s;o.b=d.b;o.on=on;});}
function defiNameGet(){try{return defiTxt(localStorage.getItem(DEFI_NOM)||'',30);}catch(e){return '';}}
function defiNameSet(v){const n=defiTxt(v,30);try{if(n)localStorage.setItem(DEFI_NOM,n);}catch(e){}return n;}
function defiPlay(name){const df=defiAll()[name];if(df&&df.b)gmSetBpm(df.b);exoPlay(name);}
/* une petite fenêtre : le texte qui vient d'un lien est mis avec textContent, jamais en HTML */
function defiSheet(title,lines,btns){
  sheetOpen('<button type="button" class="ib pr-x" id="defiX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button><div class="pr-sec defi"><h3></h3></div><div class="row pr-btns"></div>');
  const sec=$('#mnRes .defi'),row=$('#mnRes .pr-btns');sec.querySelector('h3').textContent=title;
  lines.forEach(t=>{if(typeof t==='string')sec.appendChild(el('p','pr-hint',t));else sec.appendChild(t);});
  btns.forEach(([t,f,ghost])=>{const b=el('button','btn'+(ghost?' ghost':''),t);b.type='button';b.addEventListener('click',f);row.appendChild(b);});
  $('#defiX').addEventListener('click',sheetClose);
  return sec;
}
function defiNameBox(id){
  const w=el('div','defi-nom'),lb=el('label','f','Ton prénom'),i=el('input');
  lb.htmlFor=id;i.id=id;i.type='text';i.maxLength=30;i.autocomplete='given-name';i.value=defiNameGet();i.placeholder='Par exemple Alexis';
  w.append(lb,i);return w;
}
function defiSay(sec){const p=el('p','msg');p.setAttribute('role','status');sec.appendChild(p);return (t,err)=>{p.textContent=(err?'Erreur : ':'')+t;p.className='msg'+(err?' err':'');};}
function defiInvite(name){
  const df=defiAll()[name];if(!df||!df.by)return;
  defiSheet('Défi de '+df.by,['« '+name+' » : '+df.by+' a fait '+df.s+' % à '+df.b+' BPM. À toi de faire au moins aussi bien, au même tempo !','L\'exercice est gardé dans Mots : tu peux le relever plus tard.'],
    [['Relever le défi',()=>{sheetClose();defiPlay(name);}],['Plus tard',sheetClose,true]]);
}
/* le prof a joué son exercice : il l'envoie avec son score comme score à battre */
function defiAsk(e,me){
  const sec=defiSheet('Lancer un défi',['Ton meilleur score sur « '+e.name+' » : '+me.s+' % à '+me.b+' BPM. Il sera le score à battre.',defiNameBox('defiNom')],[]);
  const say=defiSay(sec),row=$('#mnRes .pr-btns');
  const go=el('button','btn','Envoyer le défi'),plain=el('button','btn ghost','Envoyer sans score');go.type=plain.type='button';
  go.addEventListener('click',()=>{const by=defiNameSet($('#defiNom').value);if(!by){say('Écris ton prénom : l\'élève saura qui le défie.',true);$('#defiNom').focus();return;}exoShare(e,{s:me.s,b:me.b,by},say);});
  plain.addEventListener('click',()=>exoShare(e,null,say));
  row.append(go,plain);
}
/* fin d'une partie sur un exercice : meilleur score, et le défi s'il y en a un */
function defiAfter(name,p,slowed){
  const bpm=Math.round(gm.curBpm),A=defiAll(),df0=A[name]||{},me0=df0.me;
  const counts=p>0&&!slowed,better=counts&&(!me0||p>me0.s||(p===me0.s&&bpm>me0.b));
  if(better)defiPut(name,o=>{o.me={s:p,b:bpm};});
  const df=defiAll()[name]||{},inn=$('#mnRes .pr-in'),top=inn&&inn.querySelector('.pr-top');if(!top)return;
  const sec=el('div','pr-sec defi');
  if(df.by){
    sec.appendChild(el('p','pr-k','Défi de '+df.by));
    const ok=counts&&bpm>=df.b&&p>=df.s;
    sec.appendChild(el('p','pr-score',ok?'Défi relevé ! '+p+' % contre '+df.s+' %.':'À battre : '+df.s+' % à '+df.b+' BPM. Toi : '+p+' % à '+bpm+' BPM.'));
    sec.appendChild(el('p','pr-hint',slowed?'Partie ralentie : elle ne compte pas pour le défi.':bpm<df.b?'Tu as joué plus lentement : rejoue à '+df.b+' BPM pour que ça compte.':ok?'Envoie ton score à '+df.by+' :':'Encore un effort : il te manque '+(df.s-p)+' %. Tu peux quand même envoyer ton score.'));
    if(!slowed&&p>0){
      sec.appendChild(defiNameBox('defiNomR'));const say=defiSay(sec);
      const b=el('button','btn'+(ok?'':' ghost'),'Envoyer mon score à '+df.by);b.type='button';
      b.addEventListener('click',()=>{const by=defiNameSet($('#defiNomR').value);if(!by){say('Écris ton prénom : '+df.by+' saura qui a joué.',true);$('#defiNomR').focus();return;}
        const url=location.origin+location.pathname+'#r='+b64(JSON.stringify({n:df.on||name,s:p,b:bpm,by}));
        linkShare(url,'Poum Tchak : '+(df.on||name),'Mon score au défi « '+(df.on||name)+' » : '+p+' % à '+bpm+' BPM. Ouvre ce lien pour le voir dans Poum Tchak.',say,'Lien trop long.');});
      sec.appendChild(b);
    }
  }else if(df.me){
    const e=exoSaved().find(x=>x.name===name);if(!e)return;
    sec.appendChild(el('p','pr-k','Défier un élève'));
    sec.appendChild(el('p','pr-hint',(better?'Nouveau score à battre : ':'Ton score à battre : ')+df.me.s+' % à '+df.me.b+' BPM. Envoie cet exercice avec ton score.'));
    const b=el('button','btn ghost','Lancer un défi');b.type='button';b.addEventListener('click',()=>defiAsk(e,df.me));sec.appendChild(b);
  }else return;
  top.after(sec);exoRender();
}
if(navigator.webdriver)window.__defi={bpm:()=>gm.bpm,fin:(sc,bpm)=>{Object.assign(gm.sc,sc);gm.curBpm=bpm;gmFinish(false);}};
/* le prof reçoit le score d'un élève */
function defiReply(raw){
  let o=null;try{o=JSON.parse(unb64(raw));}catch(e){}
  const n=o&&defiTxt(o.n,40),r=o&&defiClean(o);
  if(!n||!r){showTab('mots');msg('Ce lien ne contient pas de score lisible.',true);return false;}
  const by=defiTxt(o.by,30)||'Ton élève';
  defiPut(n,x=>{const L=Array.isArray(x.rep)?x.rep.filter(y=>y&&typeof y==='object'):[];L.push({by,s:r.s,b:r.b,d:Date.now()});x.rep=L.slice(-10);});
  showTab('mots');exoRender();
  const me=(defiAll()[n]||{}).me,has=exoSaved().some(e=>e.name===n);
  const lines=[by+' a fait '+r.s+' % à '+r.b+' BPM sur « '+n+' ».'];
  if(me)lines.push('Ton score : '+me.s+' % à '+me.b+' BPM. '+(defiBeat(r,me)?by+' a relevé ton défi !':'Ton score tient toujours.'));
  if(!has)lines.push('Cet exercice n\'est pas sur cet appareil.');
  defiSheet('Score reçu',lines,[['Fermer',sheetClose]]);
  return true;
}
/* Défi à deux sur un chant du culte, sur le même appareil : chacun son tour, puis comparaison des scores. */
let duo=null;
function duoPlay(id){
  if(gm.game==='ecoute'||gm.game==='vr')gm.game='couloirs';
  gm.rh='chant:'+id;gm.pl=null;gmSave();dmLoop=null;gmLaunch(null);
}
function duoAsk(id){
  const song=dmSongs().find(x=>x.id===id);if(!song)return;
  const w=el('div','defi-nom'),lb=el('label','f','Prénom de ton ami'),inp=el('input');
  lb.htmlFor='duoNomAmi';inp.id='duoNomAmi';inp.type='text';inp.maxLength=20;inp.autocomplete='off';inp.placeholder='Par exemple Jonathan';w.append(lb,inp);
  const sec=defiSheet('Défi à deux',['« '+song.title+' » : chacun son tour, en entier. Tu joues le premier, ton score est gardé, puis ton ami joue sur cet appareil.',w],[]);
  const say=defiSay(sec),row=$('#mnRes .pr-btns');
  const go=el('button','btn','Lancer mon tour'),plain=el('button','btn ghost','Annuler');go.type=plain.type='button';
  go.addEventListener('click',()=>{const name=defiTxt(inp.value,20);if(!name){say('Écris le prénom de ton ami.',true);inp.focus();return;}duo={id,name,stage:1,s1:null,active:true,b:gm.bpm};sheetClose();duoPlay(id);});
  plain.addEventListener('click',sheetClose);row.append(go,plain);
}
function duoAfter(p,fell){
  if(!duo||!duo.active||gm.rh!=='chant:'+duo.id)return;
  const inn=$('#mnRes .pr-in'),top=inn&&inn.querySelector('.pr-top');if(!top)return;
  const sec=el('div','pr-sec defi duo');top.after(sec);
  if(duo.stage===1){
    duo.s1=p;duo.stage=2;duo.active=false;
    sec.appendChild(el('p','pr-k','Défi à deux · premier tour'));
    sec.appendChild(el('p','pr-score','Ton score : '+p+' %'+(fell?' (jauge vide)':'')));
    sec.appendChild(el('p','pr-hint','À '+duo.name+' de jouer le même chant en entier, sur cet appareil.'));
    const id=duo.id,nb=el('button','btn','Au tour de '+duo.name+' ›');nb.type='button';
    nb.addEventListener('click',()=>{if(!duo||duo.id!==id)return;duo.active=true;if(duo.b)gmSetBpm(duo.b);sheetClose();duoPlay(id);});
    sec.appendChild(nb);
  }else{
    const s1=duo.s1,s2=p,name=duo.name;
    sec.appendChild(el('p','pr-k','Défi à deux · résultat'));
    const verdict=s2>s1?name+' gagne : '+s2+' % contre '+s1+' %.' : s1>s2?'Tu gagnes : '+s1+' % contre '+s2+' % pour '+name+'.' : 'Égalité : '+s1+' % partout.';
    sec.appendChild(el('p','pr-score',verdict));
    sec.appendChild(el('p','pr-hint','Toi : '+s1+' % · '+name+' : '+s2+' %. Rejouez quand vous voulez pour la revanche.'));
    duo=null;
  }
}
$('#exoSave').addEventListener('click',()=>{
  if(!gmMyGroove()){msg('La grille est vide : écris d\'abord la consigne ci-dessus.',true);return;}
  const L=exoSaved(),name=($('#exoName').value.trim()||'Exercice '+(L.length+1)).slice(0,40);
  const j=L.findIndex(e=>e.name===name),e={name,meter:state.meter,swing:state.swing,bars:state.bars.map(g=>{const c={};IDS.forEach(id=>{c[id]=g[id].slice();});return c;})};
  if(j>=0)L[j]=e;else L.push(e);
  if(L.length>40)L.shift();
  try{localStorage.setItem(EXOS_KEY,JSON.stringify(L));}catch(err){msg('Impossible de garder l\'exercice sur cet appareil.',true);return;}
  $('#exoName').value='';exoRender();
  msg('« '+name+' » est gardé : tu le trouves dans le casque, menu Exercices.');
});
exoRender();
$('#applySolf').addEventListener('click',()=>{
  const m=M();const r=parseSolfege($('#txtSolf').value,m);
  if(r.bad.length){msg('Solfège inconnu : « '+r.bad.join(' », « ')+' ». Rien n\'a été changé.',true);return;}
  const id=$('#solfDrum').value;
  applySolfegeToDrum(G(),m,id,r.bits);state.pattern=null;renderAll();
  msg(W(id)+' joue maintenant ce rythme sur '+Math.min(r.bits.length,m.beats)+' temps.');
});

/* ---------- Mots : s'entraîner à traduire une consigne ---------- */
const TR_KEY='poumtchak.trad';
const TR_LVL={1:['tchak','poum'],2:['tss','tchak','poum'],3:['psch','tss','tchak','tim','doum','toum','poum']};
const tr={lvl:1,ans:null,me:null,seen:false,last:'',view:'grille',step:0,res:null,mode:'lire'};
try{const v=+localStorage.getItem(TR_KEY);if(TR_LVL[v])tr.lvl=v;const w=localStorage.getItem(TR_KEY+'.vue');if(w==='kit'||w==='grille')tr.view=w;
  if(localStorage.getItem(TR_KEY+'.mode')==='dictee')tr.mode='dictee';}catch(e){}
/* Dictée : on entend le rythme sans voir les mots, et on l'écrit. La consigne est cachée jusqu'à la bonne réponse. */
const trDict=()=>tr.mode==='dictee'&&!tr.goal;
const trHidden=()=>trDict()&&!tr.seen&&!(tr.res&&tr.ok);
function trMyWord(st){const ids=IDS.filter(id=>tr.me[id][st]);return ids.length?comboWord(dict,ids):'.';}
function trSetMode(m,keep){
  tr.mode=m==='dictee'?'dictee':'lire';
  if(!keep)try{localStorage.setItem(TR_KEY+'.mode',tr.mode);}catch(e){}
  [...$('#trMode').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===tr.mode)));
  $('#trHint').hidden=tr.mode==='dictee';$('#trHintD').hidden=tr.mode!=='dictee';
  $('#trHear').textContent=tr.mode==='dictee'?'Réécouter':'Écouter';
}
const rnd=p=>Math.random()<p;
function trMake(lvl){
  const g={};IDS.forEach(id=>{g[id]=new Array(8).fill(0);});
  g.poum[0]=1;g.tchak[2]=1;g.tchak[6]=1;
  [1,3,4,5,7].forEach(i=>{if(rnd(lvl===1?0.35:0.3))g.poum[i]=1;});
  if(lvl>=2){
    const croches=rnd(0.6);
    for(let i=0;i<8;i++)if(croches||i%2===0)g.tss[i]=1;
  }
  if(lvl===3){
    if(rnd(0.6)){g.psch[0]=1;g.tss[0]=0;}
    if(rnd(0.5))g.tchak[7]=1;
    if(rnd(0.7)){
      /* un petit roulement sur le dernier temps */
      const f=[[['doum'],['toum']],[['tchak'],['doum']],[['tim'],['doum']],[['tim'],['toum']]][Math.floor(Math.random()*4)];
      [6,7].forEach((st,k)=>{['tss','tchak','poum','tim','doum','toum'].forEach(id=>{g[id][st]=0;});f[k].forEach(id=>{g[id][st]=1;});});
    }
    if(rnd(0.4)){g.poum[5]=1;}
  }
  return g;
}
const trIds=(g,st)=>IDS.filter(id=>g[id][st]);
function trWord(g,st){const ids=trIds(g,st);return ids.length?comboWord(dict,ids):'.';}
function trKey(g){return IDS.map(id=>g[id].join('')).join('|');}
function trNew(){
  let g,k,n=0;
  do{g=trMake(tr.lvl);k=trKey(g);n++;}while(k===tr.last&&n<20);
  tr.last=k;tr.ans=g;tr.seen=false;tr.tries=0;tr.counted=false;tr.ssDone=false;
  tr.me={};IDS.forEach(id=>{tr.me[id]=new Array(8).fill(0);});
  tr.res=null;tr.ok=false;tr.step=0;
  trSay();trDraw();$('#trMsg').textContent='';$('#trPlay').hidden=true;
  if(trDict()&&tr.auto)setTimeout(trHear,250);
}
function trSay(){
  const host=$('#trSay');host.innerHTML='';
  const hid=trHidden();host.classList.toggle('dictee',trDict());
  for(let b=0;b<4;b++){
    const d=document.createElement('div');
    if(trDict()){
      /* la dictée : ce que tu as écrit, et sous la bonne réponse une fois trouvée */
      const mine=trMyWord(2*b)+' '+trMyWord(2*b+1);
      d.innerHTML='<i>temps '+(b+1)+'</i><b>'+mine+'</b>'+(hid?'':'<small>'+trWord(tr.ans,2*b)+' '+trWord(tr.ans,2*b+1)+'</small>');
    }else d.innerHTML='<i>temps '+(b+1)+'</i><b>'+trWord(tr.ans,2*b)+' '+trWord(tr.ans,2*b+1)+'</b>';
    host.appendChild(d);
  }
  host.setAttribute('aria-label',trDict()?'Ta dictée : '+[...Array(8)].map((_,i)=>trMyWord(i)).join(' '):'La consigne : '+[...Array(8)].map((_,i)=>trWord(tr.ans,i)).join(' '));
}
function trGrid(){
  const host=$('#trGrid');host.innerHTML='';
  host.appendChild(document.createElement('span'));
  for(let i=0;i<8;i++){const h=document.createElement('span');h.className='hd';h.textContent=i%2?'et':String(i/2+1);host.appendChild(h);}
  const rows=ROWS.filter(id=>TR_LVL[tr.lvl].includes(id));
  rows.forEach(id=>{
    const d=DRUMS.find(x=>x.id===id);
    const l=document.createElement('span');l.className='rl';l.innerHTML=W(id)+'<small>'+d.abbr+'</small>';host.appendChild(l);
    for(let i=0;i<8;i++){
      const c=document.createElement('button');c.type='button';c.className='tr-c'+(i%2===0&&i?' b2':'');
      c.dataset.id=id;c.dataset.s=i;c.style.setProperty('--c','var(--c-'+id+')');
      c.setAttribute('aria-label',d.name+', temps '+(Math.floor(i/2)+1)+(i%2?' et':''));
      c.setAttribute('aria-pressed',String(!!tr.me[id][i]));
      if(tr.res&&tr.res[id][i])c.classList.add(tr.res[id][i]);
      c.addEventListener('click',()=>{trToggle(id,i);trDraw();});
      host.appendChild(c);
    }
  });
}
/* Batterie branchée dans Mots : chaque coup remplit la case du coup en cours, comme un clic. */
function trMidi(e){
  const [st,nt,v]=e.data;if((st&0xf0)!==0x90||!v)return;
  const id=GM_DRUM[nt];if(!id||!tr.me||!tr.me[id])return;
  tr.me[id][tr.step]=1;tr.res=null;
  if(ensureAudio())voice(id,ctx.currentTime,midiVel(v),GM_ZONE[nt]);
  trDraw();
}
function trToggle(id,i){
  tr.me[id][i]=tr.me[id][i]?0:1;tr.res=null;
  if(ensureAudio()&&tr.me[id][i])voice(id,ctx.currentTime,0.8);
}
function trDraw(){
  const kit=tr.view==='kit';
  $('#trGrid').hidden=kit;$('#trKitWrap').hidden=!kit;
  [...$('#trView').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===tr.view)));
  if(kit)trKit();else trGrid();
  if(trDict())trSay();
}
/* Vue batterie : on choisit un coup (un mot de la consigne), puis on touche ses fûts. */
function trKit(){
  const steps=$('#trSteps');steps.innerHTML='';
  const used=TR_LVL[tr.lvl];
  for(let i=0;i<8;i++){
    const c=document.createElement('button');c.type='button';c.className='tr-step'+(i%2===0&&i?' b2':'');
    const mine=IDS.filter(id=>tr.me[id][i]);
    const sw=trHidden()?(mine.length?trMyWord(i):'?'):trWord(tr.ans,i);
    c.innerHTML='<i>'+(i%2?'et':String(i/2+1))+'</i><b>'+sw+'</b><span class="dots">'+mine.map(id=>'<span style="--c:var(--c-'+id+')"></span>').join('')+'</span>';
    c.setAttribute('aria-pressed',String(i===tr.step));
    c.setAttribute('aria-label','Coup '+(i+1)+(trHidden()?'':' : « '+trWord(tr.ans,i)+' »')+(mine.length?', tu joues '+mine.map(id=>W(id)).join(' + '):''));
    if(tr.res){const bad=IDS.some(id=>tr.res[id][i]==='bad'||tr.res[id][i]==='miss');c.classList.add(bad?'bad':'good');}
    c.addEventListener('click',()=>{tr.step=i;trKit();});
    steps.appendChild(c);
  }
  const kit=$('#trKit');
  if(!kit.children.length){
    PAD_ORDER.forEach(id=>{
      const d=DRUMS.find(x=>x.id===id);
      const b=document.createElement('button');b.type='button';b.className='pad';b.dataset.id=id;
      b.style.setProperty('--c','var(--c-'+id+')');
      b.innerHTML='<span class="pw"></span><span class="pdn">'+d.name+'</span>';
      b.addEventListener('click',()=>{trToggle(id,tr.step);trKit();if(trDict())trSay();});
      kit.appendChild(b);
    });
  }
  [...kit.children].forEach(b=>{
    const id=b.dataset.id,on=!!tr.me[id][tr.step];
    b.hidden=!used.includes(id);
    b.querySelector('.pw').textContent=W(id);
    b.setAttribute('aria-pressed',String(on));
    b.setAttribute('aria-label',W(id)+', '+DRUMS.find(x=>x.id===id).name+(on?' : joué sur ce coup':''));
    b.classList.remove('good','bad','miss');
    if(tr.res&&tr.res[id][tr.step])b.classList.add(tr.res[id][tr.step]);
  });
  const w=trWord(tr.ans,tr.step);
  $('#trCur').textContent=trHidden()?'Coup '+(tr.step+1)+' sur 8 : tu écris « '+trMyWord(tr.step)+' »':'Coup '+(tr.step+1)+' sur 8 : « '+w+' »';
  $('#trPrev').disabled=tr.step===0;$('#trNext').disabled=tr.step===7;
}
function trCheck(){
  tr.tries=(tr.tries||0)+1;
  let bad=0,miss=0;const wrongSteps=new Set();
  tr.res={};
  IDS.forEach(id=>{
    tr.res[id]=new Array(8).fill('');
    for(let i=0;i<8;i++){
      const want=!!tr.ans[id][i],got=!!tr.me[id][i];
      if(got&&want)tr.res[id][i]='good';
      else if(got){tr.res[id][i]='bad';bad++;wrongSteps.add(i);}
      else if(want){tr.res[id][i]='miss';miss++;wrongSteps.add(i);}
    }
  });
  trDraw();
  const m=$('#trMsg');
  /* le verdict doit se voir sans chercher */
  requestAnimationFrame(()=>{const r=m.getBoundingClientRect();if(r.bottom>innerHeight-20||r.top<0)m.scrollIntoView({block:'center',behavior:'smooth'});});
  if(!bad&&!miss){
    tr.ok=true;if(trDict())trDraw();
    if(ssCur()==='mots'&&!tr.ssDone){tr.ssDone=true;ss.trOk=(ss.trOk||0)+1;if(ss.trOk>=2){ss.trOk=0;ssDone('mots');}}
    m.textContent=tr.seen?'C\'est la bonne grille.':trDict()?'Bravo, dictée juste ! Tu peux la jouer, ou passer à une autre.':'Juste ! Écoute-la, joue-la, puis Autre consigne.';
    m.className='msg';$('#trPlay').hidden=false;
    if(!tr.seen&&tr.tries===1&&!tr.counted){tr.counted=true;prTrad(tr.lvl);}
    if(tr.goal){
      if(!tr.seen&&tr.tries===1)tr.goal.count++;
      const g=tr.goal;
      if(g.count>=g.need){tr.goal=null;if(tr.prevMode){trSetMode(tr.prevMode,true);tr.prevMode=null;}g.cb(g.count);}
      else{
        m.textContent=(tr.seen||tr.tries>1?'Juste, mais pas du premier coup : celle-ci ne compte pas. ':'Juste du premier coup ! ')+g.count+' sur '+g.need+'. Consigne suivante…';
        if(g.tick)g.tick();
        clearTimeout(tr.nextT);tr.nextT=setTimeout(()=>{if(tr.goal===g)trNew();},1600);
      }
    }
    return;
  }
  /* explique un ou deux mots mal lus */
  const why=[];const done=new Set();
  [...wrongSteps].sort((a,b)=>a-b).forEach(i=>{
    const w=trWord(tr.ans,i);if(done.has(w)||why.length>=2)return;done.add(w);
    const ids=trIds(tr.ans,i);
    if(trDict()){why.push('coup '+(i+1)+' : tu as écrit « '+trMyWord(i)+' »');return;}
    why.push(w==='.'?'« . » = silence, on ne joue rien':'« '+w+' » = '+ids.map(id=>DRUMS.find(x=>x.id===id).name.toLowerCase()).join(' + '));
  });
  if(trDict())why.push('réécoute ce passage');
  const where=tr.view==='kit'?' (coups soulignés en rouge ; sur la batterie : rouge = en trop, pointillés = manquant).':' (rouge : en trop, hachuré : manquant).';
  m.textContent=(bad+miss)+(bad+miss>1?' cases à revoir':' case à revoir')+where+' '+why.join(' ; ')+'.';
  m.className='msg err';
  if(tr.view==='kit'&&wrongSteps.size){tr.step=Math.min(...wrongSteps);trKit();}
}
$('#trView').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  tr.view=b.dataset.v;try{localStorage.setItem(TR_KEY+'.vue',tr.view);}catch(err){}
  trDraw();
});
$('#trPrev').addEventListener('click',()=>{if(tr.step>0){tr.step--;trKit();}});
$('#trNext').addEventListener('click',()=>{if(tr.step<7){tr.step++;trKit();}});
let trTimer=null;
function trHear(){
  if(!ensureAudio())return;
  const g=tr.ans,step=60/state.bpm/2,t0=ctx.currentTime+0.08;
  for(let i=0;i<8;i++){
    const t=t0+i*step;
    if(state.click&&i%2===0)clickSound(t,i===0);
    trIds(g,i).forEach(id=>voice(id,t,0.9));
  }
  /* la consigne suit le son */
  const words=[...$('#trSay').querySelectorAll('b')];
  clearTimeout(trTimer);
  words.forEach((w,b)=>{setTimeout(()=>{words.forEach(x=>x.style.color='');w.style.color='var(--c-tchak)';},(0.08+2*b*step)*1000);});
  trTimer=setTimeout(()=>words.forEach(x=>x.style.color=''),(0.08+8*step)*1000);
}
$('#trLvl').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  tr.lvl=+b.dataset.v;try{localStorage.setItem(TR_KEY,String(tr.lvl));}catch(err){}
  [...$('#trLvl').children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  tr.auto=true;trNew();
});
$('#trNew').addEventListener('click',()=>{tr.auto=true;trNew();});
$('#trMode').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  trSetMode(b.dataset.v);
  /* en dictée, la batterie est plus simple que la grille pour écrire */
  if(tr.mode==='dictee'&&tr.view!=='kit'){tr.view='kit';try{localStorage.setItem(TR_KEY+'.vue',tr.view);}catch(err){}}
  tr.auto=true;trNew();
});
$('#trCheck').addEventListener('click',trCheck);
$('#trHear').addEventListener('click',trHear);
$('#trShow').addEventListener('click',()=>{
  IDS.forEach(id=>{tr.me[id]=tr.ans[id].slice();});tr.seen=true;trCheck();
});
$('#trPlay').addEventListener('click',()=>{
  /* la consigne devient la mesure en cours, en 4/4 */
  if(state.meter!=='44')setMeter('44');
  const m=METERS['44'],g=emptyGrid(m);
  IDS.forEach(id=>{for(let i=0;i<8;i++)if(tr.ans[id][i])g[id][i*2]=2;});
  state.bars=[g];state.bar=0;state.pattern=null;renderAll();
  showTab('pratique');
  $('#kitBtn').click();
});
[...$('#trLvl').children].forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.v===tr.lvl)));
trSetMode(tr.mode,true);
trNew();

/* ---------- Mots : un mot pour plusieurs fûts joués ensemble ---------- */
/* Un mot se coupe en attaque (consonnes du début), voyelle, et fin : « tch|a|k ».
   Les mots sans voyelle (tss, psch) sont des souffles : ils se collent à la fin (« pou » + « ts »). */
const FD_V=/[aeiouyàâäéèêëîïôöùûüœ]+/i;
function fdCut(w){
  const m=w.match(FD_V);
  if(!m)return {on:w,nu:'',co:'',souffle:true};
  return {on:w.slice(0,m.index),nu:m[0],co:w.slice(m.index+m[0].length),souffle:false};
}
const fdSouffle=w=>w==='tss'||w==='ts'?'ts':w==='psch'||w==='psh'?'ch':w.replace(/^p(?=s)/,'').slice(-2);
function fdSuggest(d,ids){
  const words=ids.map(id=>singleWord(d,id).toLowerCase());
  const cuts=words.map(fdCut),voy=cuts.filter(c=>!c.souffle),sf=words.filter((w,i)=>cuts[i].souffle).map(fdSouffle);
  const out=[];
  const add=w=>{if(w&&w.length>=2&&w.length<=12&&WORD_RE.test(w)&&!out.includes(w))out.push(w);};
  if(voy.length>=2){
    const A=voy[0],B=voy[voy.length-1];
    add(A.on+B.nu+B.co);                       /* p + ak = pak */
    add(B.on+A.nu+A.co);                       /* tch + oum = tchoum */
    if(!/r/.test(A.on))add(A.on+'r'+B.nu+B.co);/* d + r + oum = droum */
    add(A.on+A.nu+B.co);
  }
  if(voy.length&&sf.length){
    const A=voy[0];
    add(A.on+A.nu+sf.join(''));                /* pou + ts = pouts */
    add(A.on+A.nu+A.co+sf[sf.length-1]);
    add(sf[0]+A.nu+A.co);                    /* ch + ing = ching */
    if(voy.length>=2){const B=voy[voy.length-1];add(A.on+B.nu+B.co+sf[0]);}
  }
  if(!voy.length&&words.length>=2){
    add(words[words.length-1].slice(0,1)+words[0]);
    add(fdSouffle(words[1])+'a'+fdSouffle(words[0]).slice(0,1));
    add(words.map(fdSouffle).join(''));
  }
  /* les mots déjà pris par un autre son ne sont pas proposés */
  return out.filter(w=>!checkWord(d,w,ids,-1)).slice(0,4);
}
var fdSel=null;
function fdRender(){
  const pick=$('#fdPick');if(!pick)return;
  if(!fdSel)fdSel=new Set();
  pick.innerHTML='';
  PAD_ORDER.forEach(id=>{
    const b=el('button','chip',W(id));b.type='button';b.style.setProperty('--c','var(--c-'+id+')');
    b.setAttribute('aria-pressed',String(fdSel.has(id)));
    b.setAttribute('aria-label',W(id)+', '+DRUMS.find(x=>x.id===id).name);
    b.addEventListener('click',()=>{
      if(fdSel.has(id))fdSel.delete(id);else fdSel.add(id);
      fdRender();const again=[...$('#fdPick').children].find(x=>x.getAttribute('aria-label').startsWith(W(id)+','));if(again)again.focus();
      fdHear();
    });
    pick.appendChild(b);
  });
  const res=$('#fdRes'),sug=$('#fdSug');res.innerHTML='';sug.innerHTML='';
  const ids=IDS.filter(id=>fdSel.has(id));
  if(!ids.length){res.appendChild(el('p','hint','Touche deux fûts ou plus.'));return;}
  const key=keyOf(ids),word=primaryWord(dict,key);
  const big=el('b','fd-w',word||(ids.length===1?W(ids[0]):ids.map(W).join('+')));
  res.appendChild(big);
  const what=el('small',null,ids.map(id=>DRUMS.find(x=>x.id===id).name.toLowerCase()).join(' + '));res.appendChild(what);
  if(ids.length===1){res.appendChild(el('p','hint','Ajoute un deuxième fût.'));return;}
  if(word){res.appendChild(el('p','hint','Ce mot existe déjà. Tu peux en préférer un autre :'));}
  else res.appendChild(el('p','hint','Pas encore de mot fondu pour ce mélange. Lequel te plaît ?'));
  fdSuggest(dict,ids).forEach(w=>{
    const b=el('button','chip',w);b.type='button';b.setAttribute('aria-label','Garder « '+w+' » pour '+ids.map(W).join(' + '));
    b.addEventListener('click',()=>{
      /* le mot choisi devient le mot affiché ; l'ancien reste compris quand on écrit */
      const i=dict.findIndex(e=>keyOf(e.ids)===key&&!e.plus);
      const e={w,ids,src:'Trouvé dans Mots'};
      if(i>=0)dict.splice(i,0,e);else dict.push(e);
      dmsg('« '+w+' » gardé pour '+ids.map(W).join(' + ')+'.',false,'combos');
      commit();
      $('#fdRes').prepend(el('p','msg','« '+w+' » est gardé : il s\'affiche maintenant partout.'));
    });
    sug.appendChild(b);
  });
  if(!sug.children.length&&!word)res.appendChild(el('p','hint','Aucune idée de mot ici : écris le tien dans Mots fondus, plus bas.'));
}
function fdHear(){
  if(!fdSel||!fdSel.size||!ensureAudio())return;
  const t=ctx.currentTime+0.03;[...fdSel].forEach(id=>voice(id,t,0.85));
}
fdRender();
if(navigator.webdriver)window.__tr={ans:()=>[...Array(8)].map((_,i)=>IDS.filter(id=>tr.ans[id][i])),suggest:fdSuggest,base:()=>defaultEntries().filter(e=>e.ids.length===1)};

/* ---------- Parcours : une étape à la fois ---------- */
const PC_KEY='poumtchak.parcours',PC_OK=50;
const PC_CH=[
  {t:'Le temps',d:'Une frappe par clic, bien en place.',sk:['Jouer sur le clic','Compter 1, 2, 3, 4','Les deux mains ensemble']},
  {t:'Poum-tchak',d:'Grosse caisse et caisse claire : le cœur de tous les rythmes.',sk:['Poum sur 1 et 3, tchak sur 2 et 4','Rejouer un motif entendu','Lire une consigne simple']},
  {t:'Les croches',d:'Deux coups par temps : « ti-ti », « 1 et ».',sk:['Deux coups par temps','Une main garde le temps, l\'autre double','Le charley en croches']},
  {t:'Premier vrai rythme',d:'Charley, grosse caisse et caisse claire ensemble.',sk:['Le rythme rock complet','Le garder longtemps','Le rejouer d\'oreille']},
  {t:'Lire',d:'Comprendre la consigne du prof et la jouer.',sk:['Les mots du charley','Les mots fondus : « tsoum », « tsah »']},
  {t:'Triolets et shuffle',d:'Trois coups égaux par temps : « tri-o-let ».',sk:['Trois coups par temps','Le shuffle qui balance']},
  {t:'Doubles croches',d:'Quatre coups par temps : « ti-ri-ti-ri ».',sk:['Quatre coups par temps','Croches contre doubles','Funk et disco']},
  {t:'Toms et roulements',d:'Faire le tour de la batterie.',sk:['Lire les toms et le crash','Les petits roulements']},
  {t:'Les styles',d:'Valse, 6/8, bossa : d\'autres façons de compter.',sk:['La valse à 3 temps','Le 6/8','La bossa']},
  {t:'Indépendance',d:'Chaque main garde sa vitesse.',sk:['Deux contre trois','Une main qui change de vitesse','Trois contre quatre']}
];
const PM=(id,ch,l,r,bpm,tip)=>({id,ch,type:'mains',l,r,bpm,tip});
const PT=(id,ch,lvl,tip,need,boss)=>({id,ch,type:'trad',lvl,need:need||3,tip,boss:!!boss});
/* une partie de jeu : Couloirs (les notes descendent) ou Écoute puis rejoue, réussie à 2 étoiles */
const PJ=(id,ch,game,rh,lvl,bpm,tip,boss)=>({id,ch,type:'jeu',game,rh,lvl,bpm,tip,boss:!!boss});
const PC_STEPS=[
  PM('d1',0,-1,1,50,'Main droite seule, une frappe sur chaque clic. Compte « 1, 2, 3, 4 » à voix haute.'),
  PM('g1',0,1,-1,50,'Même chose avec la main gauche. Elle est souvent en retard : écoute bien le clic.'),
  PM('gd1',0,1,1,50,'Les deux mains ensemble, comme si elles n\'en faisaient qu\'une.'),
  PJ('c0j',0,'couloirs','rock','facile',60,'Ton premier jeu : tape chaque note quand elle touche la ligne. Prends ton temps.'),
  PJ('c0m',0,'couloirs','rock','moyen',70,'Deux pads cette fois : la grosse caisse et la caisse claire. Pas de panique, la jauge est généreuse.'),
  PJ('c0b',0,'couloirs','disco','moyen',70,'Le boss du chapitre : la grosse caisse sur chaque temps, la caisse claire entre. Réussi, le chapitre suivant s\'ouvre.',1),
  PJ('c1j',1,'couloirs','rock','moyen',75,'Poum sur 1 et 3, tchak sur 2 et 4. Dis-le en jouant : « poum, tchak, poum, tchak ».'),
  PJ('c1e',1,'ecoute','rock','moyen',75,'Écoute le motif deux fois, puis rejoue-le de mémoire.'),
  PT('t1',1,1,'Lis la consigne comme ton prof la dirait : grosse caisse et caisse claire.'),
  PJ('c1b',1,'couloirs','rock','moyen',85,'Le boss : poum-tchak un peu plus vite.',1),
  PM('d2',2,-1,2,50,'Main droite, deux coups par temps. Dis « ti-ti » en jouant.'),
  PM('g2',2,2,-1,50,'Main gauche, deux coups par temps.'),
  PM('g1d2',2,1,2,50,'La gauche garde le temps, la droite fait le double. Le premier coup tombe ensemble.'),
  PM('g2d1',2,2,1,50,'On inverse : la droite garde le temps, la gauche double.'),
  PM('g2d2',2,2,2,60,'Les deux mains en croches, ensemble, un peu plus vite.'),
  PJ('c2j',2,'couloirs','rock','moyen',80,'Le rock à deux pads, un peu plus vite : de quoi te chauffer avant le charley.'),
  PJ('c2b',2,'couloirs','rock','difficile',75,'Le boss : le charley entre, en croches. Trois pads en même temps !',1),
  PJ('c3j',3,'couloirs','rock','difficile',85,'Le rythme rock, un peu plus vite. Garde le charley régulier.'),
  PJ('c3e',3,'ecoute','rock','difficile',80,'Écoute et rejoue le rythme rock.'),
  PJ('c3b',3,'couloirs','rock','difficile',90,'Le boss : le rythme rock complet, toutes les notes.',1),
  PT('t2',4,2,'Le charley arrive, et avec lui les mots fondus : « tsoum », « tsah ».'),
  PT('c4b',4,2,'Le boss : 5 consignes justes du premier coup.',5,1),
  PM('d3',5,-1,3,45,'Trois coups bien égaux par temps : « tri-o-let ». Ne te presse pas sur le dernier.'),
  PM('g3',5,3,-1,45,'Les triolets à la main gauche.'),
  PM('g1d3',5,1,3,45,'La gauche garde le temps, la droite fait les triolets.'),
  PM('g3d1',5,3,1,45,'On inverse : triolets à gauche.'),
  PJ('c5j',5,'couloirs','shuffle','moyen',75,'Le shuffle : ça balance, « pa-dam, pa-dam ».'),
  PJ('c5b',5,'couloirs','shuffle','difficile',80,'Le boss : le shuffle complet.',1),
  PM('d4',6,-1,4,45,'Quatre coups par temps : « ti-ri-ti-ri ». Garde les baguettes basses.'),
  PM('g4',6,4,-1,45,'Les doubles croches à gauche.'),
  PM('g1d4',6,1,4,45,'La gauche garde le temps, la droite en doubles.'),
  PM('g2d4',6,2,4,45,'Croches à gauche, doubles à droite : la gauche tombe sur 1 coup sur 2 de la droite.'),
  PM('g4d2',6,4,2,45,'On inverse.'),
  PJ('c6j',6,'couloirs','disco','difficile',95,'Le disco : la grosse caisse sur chaque temps.'),
  PJ('c6e',6,'ecoute','funk','difficile',75,'Écoute et rejoue un bout de funk.'),
  PJ('c6b',6,'couloirs','funk','difficile',80,'Le boss : le funk complet.',1),
  PT('t3',7,3,'Consignes avec toms, crash et petit roulement.'),
  PT('c7b',7,3,'Le boss : 5 consignes difficiles justes du premier coup.',5,1),
  PJ('c8v',8,'couloirs','valse','difficile',90,'La valse : « poum, tchak, tchak », trois temps.'),
  PJ('c8s',8,'couloirs','68','difficile',75,'Le 6/8 : six petits coups, deux grands temps.'),
  PJ('c8e',8,'ecoute','bossa','difficile',75,'Écoute et rejoue la bossa.'),
  PJ('c8b',8,'couloirs','bossa','difficile',80,'Le boss : la bossa complète.',1),
  PM('g2d3',9,2,3,40,'Deux contre trois : seul le premier coup de chaque temps tombe ensemble. Écoute d\'abord, puis joue.'),
  PM('g3d2',9,3,2,40,'Trois contre deux.'),
  PM('g1dv',9,1,0,40,'La droite change à chaque temps : 1, 2, 3 puis 4 coups. La gauche reste sur le temps.'),
  PM('gvd1',9,0,1,40,'On inverse : c\'est la gauche qui change.'),
  PM('g3d4',9,3,4,40,'Le plus dur : trois contre quatre. Très lentement, en mode Modèle + clic d\'abord.'),
  PJ('c9b',9,'couloirs','funk','difficile',95,'Le grand boss final : le funk complet, plus vite. Bravo d\'être arrivé là !',1)
];
const pc={done:{},cr:{},chest:{},cur:PC_STEPS[0].id,active:null,bpm:0,nf:false};
try{
  const o=JSON.parse(localStorage.getItem(PC_KEY)||'null');
  if(o&&o.done&&typeof o.done==='object')Object.keys(o.done).forEach(k=>{if(PC_STEPS.some(x=>x.id===k))pc.done[k]=+o.done[k]||1;});
  if(o&&PC_STEPS.some(x=>x.id===o.cur))pc.cur=o.cur;
  if(o&&o.cr&&typeof o.cr==='object')Object.keys(o.cr).forEach(k=>{if(pc.done[k])pc.cr[k]=Math.max(2,Math.min(3,+o.cr[k]||2));});
  Object.keys(pc.done).forEach(k=>{if(!pc.cr[k])pc.cr[k]=2;});
  if(o&&o.chest&&typeof o.chest==='object')Object.assign(pc.chest,o.chest);
  if(o&&o.nf)pc.nf=true;
  /* ancien parcours : la leçon en cours n'est plus forcément la première à faire */
  if(o&&!o.cr){const f=PC_STEPS.find(x=>!pc.done[x.id]);if(f)pc.cur=f.id;}
}catch(e){}
const pcSave=()=>{try{localStorage.setItem(PC_KEY,JSON.stringify({done:pc.done,cr:pc.cr,chest:pc.chest,cur:pc.cur,nf:pc.nf}));}catch(e){}};
const pcStep=id=>PC_STEPS.find(x=>x.id===id);
const pcIdx=id=>PC_STEPS.findIndex(x=>x.id===id);
function pcHand(v){return v===-1?'au repos':v===0?'1 → 4 coups':v+(v>1?' coups':' coup');}
const PC_RH={rock:'le rock',disco:'le disco',funk:'le funk',shuffle:'le shuffle',valse:'la valse','68':'le 6/8',bossa:'la bossa'};
function pcTitle(st){
  if(st.type==='jeu')return (st.boss?'Boss · ':'')+(st.game==='ecoute'?'Écoute puis rejoue : ':'Jeu : ')+PC_RH[st.rh]+(st.game==='ecoute'?'':' ('+GM_LV_TXT[st.lvl]+')');
  if(st.type==='trad')return (st.boss?'Boss · ':'')+'Traduire '+st.need+' consignes ('+['','facile','moyen','difficile'][st.lvl]+')';
  if(st.l===-1)return 'Main droite seule : '+pcHand(st.r)+' par temps';
  if(st.r===-1)return 'Main gauche seule : '+pcHand(st.l)+' par temps';
  return 'Gauche '+pcHand(st.l)+', droite '+pcHand(st.r);
}
/* la vitesse en mots simples, le nombre (BPM) entre parenthèses pour ceux qui le connaissent */
const pcSpeed=b=>(b<=60?'🐢 lente':b<=90?'🚶 tranquille':b<=120?'🏃 rapide':'🐇 très rapide')+' ('+b+')';
function pcGoal(st){
  const v=' Vitesse : '+pcSpeed(st.bpm)+'.';
  if(st.type==='jeu')return 'Tape chaque note quand elle touche la ligne. La moitié de justes suffit pour valider.'+v;
  return st.type==='trad'?'Trouve '+st.need+' consignes du premier coup, sur la grille ou la batterie.'
    :(st.l!==-1&&st.r!==-1
      ?'Comme sur le papier : une main seule d\'abord, puis l\'autre entre, puis on joue sans le clic. Si ça coince, ça ralentit tout seul.'+v
      :'Réussis '+MN_CONSEC+' mesures de suite. Si ça coince, ça ralentit tout seul.'+v);
}
/* ---------- Série, points et objectif du jour ---------- */
/* Plus grand progrès de justesse sur les 7 derniers jours, à partir des résultats enregistrés. */
function serRecLabel(x){
  if(x.g==='pratique')return 'Jeu sur la batterie';
  const info=GM_INFO[x.game],r=x.rh?gmRhLabel(x.rh):'',l=x.lvl?GM_LV_TXT[x.lvl]:'';
  return [info?info.name:'Jeu',r,l].filter(Boolean).join(' · ');
}
function serWeekBest(){
  const now=Date.now(),W=7*864e5,since=now-W,by={};
  pr.s.forEach(x=>{
    if(!x||typeof x.pct!=='number'||!isFinite(x.d))return;
    if(x.g!=='jeux'&&x.g!=='pratique')return;
    const key=x.g==='jeux'?(x.k||[x.game,x.rh,x.lvl].join(':')):'pratique';
    (by[key]=by[key]||[]).push(x);
  });
  let best=null;
  Object.keys(by).forEach(key=>{
    const all=by[key].filter(x=>x.d<=now).sort((p,q)=>p.d-q.d),inW=all.filter(x=>x.d>=since);
    if(!inW.length)return;
    const before=all.filter(x=>x.d<since);let from,to,rec=false;
    if(before.length){
      from=Math.max.apply(null,before.map(x=>x.pct));to=Math.max.apply(null,inW.map(x=>x.pct));
      if(to<=from)return;rec=true;
    }else{
      if(inW.length<2)return;
      from=inW[0].pct;to=Math.max.apply(null,inW.map(x=>x.pct));
      if(to<=from)return;
    }
    const d=to-from;
    if(!best||d>best.d||(d===best.d&&to>best.to))best={d,from,to,rec,label:serRecLabel(inW[inW.length-1])};
  });
  return best;
}
const SER_KEY='poumtchak.serie';
const ser={streak:0,last:'',xp:0,day:'',n:0,goal:2};
try{Object.assign(ser,JSON.parse(localStorage.getItem(SER_KEY)||'{}'));}catch(e){}
const serDay=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
/* Série douce : un jour de repos entre deux jours joués ne la casse pas (on n'ajoute rien ce jour-là). */
const serRecent=()=>[0,1,2].map(k=>serDay(new Date(Date.now()-k*864e5)));
function serStreak(){return serRecent().includes(ser.last)?ser.streak:0;}
function serToday(){return ser.day===serDay()?ser.n:0;}
/* une activité réussie (leçon, partie) : des points, la série du jour, l'objectif */
function serAdd(xp){
  const t=serDay();
  if(ser.last!==t){ser.streak=serRecent().includes(ser.last)?ser.streak+1:1;ser.last=t;}
  if(ser.day!==t){ser.day=t;ser.n=0;}
  ser.n++;ser.xp+=xp;
  try{localStorage.setItem(SER_KEY,JSON.stringify(ser));}catch(e){}
  if(typeof rwReady!=='undefined'&&rwReady){rwDay();rwCheck(false);}
  serRender();
  return {xp,streak:ser.streak,n:ser.n,goal:ser.goal,goalNow:ser.n===ser.goal};
}
function serRender(){
  const st=serStreak(),n=serToday(),g=ser.goal;
  /* compteurs à zéro cachés : on ne décourage pas un nouveau venu */
  const fresh=!st&&!ser.xp&&!n;
  document.querySelectorAll('[data-ser]').forEach(b=>{
    b.hidden=fresh;
    b.innerHTML='<div class="'+(st?'on':'')+'"><b>🔥 '+st+'</b><span>'+(st>1?'jours de suite':'jour de suite')+'</span></div>'
      +'<div><b>⭐ '+ser.xp+'</b><span>points</span></div>'
      +'<div><b>🎯 '+Math.min(n,g)+'/'+g+'</b><span>'+(n>=g?'objectif atteint !':'objectif du jour')+'</span><i style="--p:'+Math.min(100,Math.round(100*n/g))+'%"></i></div>';
    if(st&&ser.last!==serDay())b.insertAdjacentHTML('beforeend','<div class="ser-warn" role="status">🌱 Ta série de '+st+' jour'+(st>1?'s':'')+' t\'attend : 5 minutes aujourd\'hui ou demain suffisent. Un jour de repos ne la casse pas.</div>');
    b.setAttribute('aria-label','Série : '+st+' jour'+(st>1?'s':'')+'. '+ser.xp+' points. Objectif du jour : '+Math.min(n,g)+' sur '+g+'.');
    b.setAttribute('role','group');
    b.insertAdjacentHTML('beforeend',rwBarHtml());
    const wk=serWeekBest();
    if(wk)b.insertAdjacentHTML('beforeend','<p class="ser-week" role="status">📈 Ta plus belle progression cette semaine : '+wk.label+' — '+(wk.rec?'tu as battu ton record, '+wk.to+' % contre '+wk.from+' % avant (+'+wk.d+' points).':'de '+wk.from+' % à '+wk.to+' % de justesse (+'+wk.d+' points).')+'</p>');
  });
}
const PC_COL=['--c-poum','--c-doum','--c-toum','--c-tchak','--c-psch'];
const PC_DX=[0,46,70,46,0,-46,-70,-46];
/* première leçon pas encore réussie : tout ce qui est avant est ouvert */
function pcFirstTodo(){const i=PC_STEPS.findIndex(x=>!pc.done[x.id]);return i<0?PC_STEPS.length:i;}
const pcLocked=x=>!pc.done[x.id]&&pcIdx(x.id)>pcFirstTodo();
/* Raccourci : réussir la dernière leçon d'un chapitre, un peu plus vite, valide tout jusque-là. */
function pcSkipTo(ci){
  const b=PC_STEPS.find(x=>x.ch===ci&&x.boss);if(!b)return;
  pcStart(b.id,b.type==='trad'?0:b.bpm+5);pc.skip=ci;
}
function pcLevelOpen(){
  let h='<button type="button" class="ib pr-x" id="lvX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec"><h3>Test de niveau</h3><p class="pr-txt">Choisis jusqu\'où tu penses savoir jouer. Tu affrontes le boss du chapitre, un peu plus vite : réussie, tout ce qui est avant est validé.</p><div class="lv-list">'
    +PC_CH.map((c,i)=>'<button type="button" class="btn ghost" data-ch="'+i+'">Jusqu\'à : '+(i+1)+'. '+c.t+'</button>').join('')+'</div></div>';
  sheetOpen(h);
  $('#lvX').addEventListener('click',sheetClose);
  document.querySelectorAll('.lv-list [data-ch]').forEach(b=>b.addEventListener('click',()=>{sheetClose();pcSkipTo(+b.dataset.ch);pc.lv=+b.dataset.ch;}));
}
/* Tchaki, la petite caisse claire qui donne les conseils */
const PC_TCHAKI='<svg viewBox="0 0 48 48" width="44" height="44"><ellipse cx="24" cy="16" rx="17" ry="6" fill="#fff" stroke="#140F2A" stroke-width="2"/><path d="M7 16v16c0 3.3 7.6 6 17 6s17-2.7 17-6V16" fill="#E8453C" stroke="#140F2A" stroke-width="2"/><circle cx="18" cy="25" r="2.4" fill="#140F2A"/><circle cx="30" cy="25" r="2.4" fill="#140F2A"/><path d="M19 30q5 4 10 0" fill="none" stroke="#140F2A" stroke-width="2" stroke-linecap="round"/><path d="M38 4l-8 9M44 8l-10 7" stroke="#8A5A2B" stroke-width="2.6" stroke-linecap="round"/></svg>';
const PC_CHEERS=['Tu assures !','Ça groove !','Super, on continue ?','Je le savais !','Quel batteur !'];
function pcIcon(x){return x.boss?'🏆':x.type==='trad'?'Aa':x.type==='jeu'?(x.game==='ecoute'?'👂':'🎮'):'🖐';}
function pcChest(ci){
  const all=PC_STEPS.filter(x=>x.ch===ci).every(x=>pc.done[x.id]);
  if(!all){sheetOpen('<div class="pr-sec pc-masc"><span class="pc-tchaki" aria-hidden="true">'+PC_TCHAKI+'</span><p class="tip">Ce coffre s\'ouvre quand tu as battu le boss du chapitre « '+PC_CH[ci].t+' ».</p></div><div class="row pr-btns"><button type="button" class="btn" id="pcChX">D\'accord</button></div>');$('#pcChX').addEventListener('click',sheetClose);return;}
  let w=null;
  if(!pc.chest[ci]){pc.chest[ci]=1;pcSave();w=serAdd(25);}
  sheetOpen('<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">🎁</div><div><h3>Coffre du chapitre '+(ci+1)+'</h3><p class="pr-txt">'+(w?'⭐ +25 points bonus !':'Déjà ouvert : tu as eu tes 25 points.')+'</p></div></div>'
    +'<div class="pr-sec"><p class="pr-k">Ce que tu sais faire maintenant</p><ul class="pc-sk">'+PC_CH[ci].sk.map(k=>'<li class="ok">'+k+'</li>').join('')+'</ul></div><div class="row pr-btns"><button type="button" class="btn" id="pcChX">Continuer</button></div>');
  $('#pcChX').addEventListener('click',sheetClose);
  if(w){gmConfetti(2);if(gm.ambi!=='rien')gmCheer(1);}
  pcRender();
}
/* Mes compétences : tout ce qu'on apprend, chapitre par chapitre */
function pcSkillsOpen(){
  let h='<button type="button" class="ib pr-x" id="skX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button><div class="pr-sec"><h3>Mes compétences</h3>';
  let got=0,tot=0;
  PC_CH.forEach((c,ci)=>{
    const L=PC_STEPS.filter(x=>x.ch===ci),d=L.filter(x=>pc.done[x.id]).length,ok=d===L.length,cr=L.reduce((a,x)=>a+(pc.cr[x.id]||0),0);
    tot+=c.sk.length;if(ok)got+=c.sk.length;
    h+='<p class="pr-k">'+(ci+1)+'. '+c.t+' · '+(ok?'✓ acquis':d?d+'/'+L.length+' leçons':'à venir')+' · ★ '+cr+'/'+3*L.length+'</p><ul class="pc-sk">'+c.sk.map(k=>'<li class="'+(ok?'ok':d?'mid':'')+'">'+k+'</li>').join('')+'</ul>';
  });
  sheetOpen(h.replace('<h3>Mes compétences</h3>','<h3>Mes compétences</h3><p class="pr-txt">'+got+' sur '+tot+' acquises. Rejoue une leçon pour viser ★★★ (90 %).</p>')+'</div>');
  $('#skX').addEventListener('click',sheetClose);
}
function pcRender(){
  serRender();
  const n=Object.keys(pc.done).length;
  $('#pcMeter').style.width=Math.round(100*n/PC_STEPS.length)+'%';
  $('#pcProgTxt').textContent=n+' sur '+PC_STEPS.length+' étapes';
  const st=pcStep(pc.cur),i=pcIdx(pc.cur);
  const box=$('#pcNext');
  box.innerHTML='<div class="ch">Étape '+(i+1)+' · '+PC_CH[st.ch].t+(pc.done[st.id]?' · réussie'+(st.type==='trad'?'':', vitesse '+pc.done[st.id]):'')+'</div>'
    +'<h3></h3><div class="pc-masc"><span class="pc-tchaki" aria-hidden="true">'+PC_TCHAKI+'</span><p class="tip"></p></div><p class="goal"></p><div class="row"><button type="button" class="btn" id="pcGo">'+(pc.done[st.id]?'Rejouer':'Commencer')+'</button>'+(!$('#gmVR').hidden&&pcVrOk(st)?'<button type="button" class="btn ghost" id="pcVr">Jouer en VR 🥽</button>':'')+'</div>';
  box.querySelector('h3').textContent=pcTitle(st);
  box.querySelector('.tip').textContent=st.tip;
  box.querySelector('.goal').textContent=pcGoal(st);
  if(pcLocked(st))box.querySelector('.goal').insertAdjacentHTML('afterend','<p class="lockmsg">🔒 Pas encore débloquée : tu peux l\'essayer quand même.</p>');
  $('#pcGo').addEventListener('click',()=>pcStart(st.id));
  if($('#pcVr'))$('#pcVr').addEventListener('click',()=>pcVr(st));
  const list=$('#pcList');list.innerHTML='';
  PC_CH.forEach((c,ci)=>{
    const ban=document.createElement('div');ban.className='pc-chb';ban.style.setProperty('--chc','var('+PC_COL[ci%PC_COL.length]+')');
    const h=document.createElement('h3');h.className='pc-ch';h.textContent='Chapitre '+(ci+1)+' · '+c.t;ban.appendChild(h);
    const dp=document.createElement('p');dp.textContent=c.d;ban.appendChild(dp);
    const all=PC_STEPS.filter(x=>x.ch===ci).every(x=>pc.done[x.id]);
    if(all)ban.insertAdjacentHTML('beforeend','<span class="pc-chok">✓ Chapitre réussi</span>');
    else{const sk=document.createElement('button');sk.type='button';sk.className='btn';sk.textContent='Sauter ce chapitre ⏩';sk.setAttribute('aria-label','Sauter le chapitre '+(ci+1)+' avec une épreuve');sk.addEventListener('click',()=>pcSkipTo(ci));ban.appendChild(sk);}
    list.appendChild(ban);
    const ol=document.createElement('ol');ol.className='pc-steps';ol.style.setProperty('--chc','var('+PC_COL[ci%PC_COL.length]+')');let k=0;
    PC_STEPS.forEach((x,xi)=>{
      if(x.ch!==ci)return;
      const li=document.createElement('li'),b=document.createElement('button');
      b.type='button';b.className='pc-st'+(pc.done[x.id]?' done':pcLocked(x)?' lock':'');li.style.setProperty('--dx',PC_DX[k++%PC_DX.length]+'px');
      if(x.id===pc.cur)b.setAttribute('aria-current','step');
      if(x.boss)b.classList.add('boss');
      const cr=pc.cr[x.id]||0,ico=pcIcon(x);
      b.innerHTML='<span class="n">'+(pcLocked(x)?'🔒':ico)+'</span><span class="t"></span><span class="b"></span>';
      b.querySelector('.t').textContent=pcTitle(x);
      b.querySelector('.b').textContent=pc.done[x.id]?pcStarTxt(cr)+(x.type==='trad'?'':' '+pc.done[x.id]+' BPM'):x.type==='trad'?'':x.bpm+' BPM';
      b.setAttribute('aria-label','Étape '+(xi+1)+' : '+pcTitle(x)+(pc.done[x.id]?', réussie'+(x.type==='trad'?'':' à '+pc.done[x.id]+' BPM')+', '+cr+' étoile'+(cr>1?'s':'')+' sur 3':pcLocked(x)?', pas encore débloquée':''));
      b.addEventListener('click',()=>{pc.cur=x.id;pcSave();pcRender();pcScrollCur('nearest');$('#pcGo').focus({preventScroll:true});});
      li.appendChild(b);ol.appendChild(li);
      /* la bulle « Commencer » s'ouvre juste sous la leçon choisie, comme une bulle de BD */
      if(x.id===pc.cur){li.classList.add('pc-here');box.classList.add('pc-pop');box.style.setProperty('--chc','var('+PC_COL[ci%PC_COL.length]+')');li.appendChild(box);}
    });
    /* le coffre du chapitre : s'ouvre une fois le boss battu */
    {const li=document.createElement('li'),b=document.createElement('button');li.style.setProperty('--dx',PC_DX[k%PC_DX.length]+'px');
      b.type='button';b.className='pc-st pc-chest'+(pc.chest[ci]?' done':all?' ready':' lock');
      b.innerHTML='<span class="n">'+(pc.chest[ci]?'✨':'🎁')+'</span><span class="t">'+(pc.chest[ci]?'Coffre ouvert':all?'Coffre à ouvrir !':'Coffre du chapitre')+'</span><span class="b"></span>';
      b.setAttribute('aria-label','Coffre du chapitre '+(ci+1)+(pc.chest[ci]?', déjà ouvert':all?', à ouvrir':', s\'ouvre quand le chapitre est réussi'));
      b.addEventListener('click',()=>pcChest(ci));li.appendChild(b);ol.appendChild(li);}
    list.appendChild(ol);
  });
}
/* ===== Leçon en plein écran, façon Duolingo : une croix pour sortir, une barre qui avance à chaque
   bonne mesure, 3 cœurs, et un bandeau vert ou orange après chaque mesure, avec un petit son.
   Jamais d'échec : les 3 cœurs perdus, le tempo baisse de 5 et les cœurs reviennent. */
const PC_HEARTS=3;
const pcLesOn=()=>document.body.classList.contains('pc-les');
function pcLesMode(on){
  document.body.classList.toggle('pc-les',!!on);$('#pcLes').hidden=!on;
  if(on){pcLesProg(0);pcHearts(PC_HEARTS);}
  else{$('#pcFb').hidden=true;clearTimeout(pcFbT);}
}
function pcLesProg(f){
  const p=Math.round(100*Math.max(0,Math.min(1,f)));
  $('#pcLesFill').style.width=p+'%';$('#pcLesBar').setAttribute('aria-valuenow',String(p));
}
function pcHearts(n){
  const h=$('#pcLesH');if(!h)return;
  [...h.children].forEach((x,i)=>{const was=!x.classList.contains('off'),now=i<n;x.classList.toggle('off',!now);if(was&&!now){x.classList.remove('lost');void x.offsetWidth;x.classList.add('lost');}});
  h.setAttribute('aria-label',n+' cœur'+(n>1?'s':''));
}
const PC_BRAVO=['Bien !','Super !','Bravo !','En plein dans le temps !','Ça groove !'];
/* ce qu'on dit après une mesure : bravo, ou le conseil le plus utile (en avance, en retard, oublis, en trop) */
function pcFbFor(o,act,good,weak){
  if(good)return {k:'ok',t:PC_BRAVO[Math.floor(Math.random()*PC_BRAVO.length)],s:mn.goal&&mn.goal.consec?Math.min(mn.goal.consec,mn.gr)+' sur '+mn.goal.consec+' mesures de suite':''};
  let e=0,l=0,miss=0,x=0;
  act.forEach(h=>{const r=o[h];e+=r.early||0;l+=r.late||0;x+=r.x||0;miss+=r.n-r.ok-(r.early||0)-(r.late||0);});
  const top=Math.max(e,l,miss,x);
  const s=top===0?'':top===e?'Un peu en avance : attends le clic.':top===l?'Un peu en retard : écoute bien le clic.':top===x?'Des coups en trop : une frappe par note.':'Des coups oubliés : garde le rythme.';
  return weak?{k:'ko',t:'Oups, un cœur en moins',s:s||'Écoute le clic et reprends.',lost:true}:{k:'mid',t:'Presque !',s};
}
let pcFbT=0;
function pcFbShow(f){
  const b=$('#pcFb');
  b.className='pc-fb '+f.k;$('#pcFbT').textContent=f.t;$('#pcFbS').textContent=f.s||'';
  b.hidden=false;b.classList.remove('in');void b.offsetWidth;b.classList.add('in');
  clearTimeout(pcFbT);pcFbT=setTimeout(()=>{b.hidden=true;},Math.max(1400,60/state.bpm*3000));
  pcChime(f.k);
}
/* petit son de réponse, discret pour ne pas couvrir le clic ; et une vibration courte */
function pcChime(k){
  try{if(navigator.vibrate)navigator.vibrate(k==='ok'?12:k==='ko'?[25,40,25]:0);}catch(e){}
  if(!ctx)return;
  const t=ctx.currentTime,notes=k==='ok'?[880,1320]:k==='ko'?[330,262]:k==='mid'?[660]:[];
  notes.forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;
    g.gain.setValueAtTime(0.0001,t+i*0.07);g.gain.exponentialRampToValueAtTime(0.07,t+i*0.07+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+i*0.07+0.18);
    o.connect(g);g.connect(master||ctx.destination);o.start(t+i*0.07);o.stop(t+i*0.07+0.2);});
}
$('#pcLesX').addEventListener('click',()=>{pcQuit();showTab('parcours');});
/* Échap ferme aussi la fiche d'étape du Parcours (ou la leçon plein écran), comme le ✕ ; une fenêtre ouverte passe avant */
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||gm.on)return;
  if(!$('#mnRes').hidden||!$('#fsBox').hidden||!$('#calib').hidden||kvOpen)return;
  if(!pc.active&&$('#pcBar').hidden)return;
  if(!$('#sndPop').hidden||!$('#zbBox').hidden&&!document.body.classList.contains('zb-pin'))return;
  e.preventDefault();pcQuit();showTab('parcours');
},true);
/* « ? » pendant la leçon : comment ça marche, en 4 phrases ; la séance est mise en pause */
$('#pcLesHelp').addEventListener('click',()=>{
  const st=pc.active&&pcStep(pc.active);if(!st)return;
  if(mn.on)$('#play').click();
  sheetOpen('<div class="pr-sec pc-masc"><span class="pc-tchaki" aria-hidden="true">'+PC_TCHAKI+'</span><div><h3>Comment ça marche</h3></div></div>'
    +'<ol class="gm-steps">'+(st.type==='trad'?'<li>Lis la consigne.</li><li>Tape le rythme sur la grille ou la batterie.</li><li>Juste du premier coup : la barre avance.</li>'
      :'<li>Écoute les 4 clics du début : « 1, 2, 3, 4 ».</li><li>Tape quand le point arrive sur la ligne, au même moment que le clic.</li><li>Une mesure bien jouée : bandeau vert, la barre avance.</li><li>Une mesure ratée : un cœur en moins. Plus de cœurs ? Ça ralentit, et ils reviennent.</li>')
    +'</ol><div class="row pr-btns"><button type="button" class="btn" id="pcHelpOk">J\'ai compris</button></div>');
  $('#pcHelpOk').addEventListener('click',sheetClose);
});
/* amène la leçon choisie (et sa bulle) au milieu de l'écran */
function pcScrollCur(block){
  const li=document.querySelector(block==='nearest'?'.pc-here':'.pc-here>.pc-st');if(!li||$('#p-parcours').hidden)return;
  /* en ouvrant la page : on ne bouge que si la leçon est hors de vue */
  if(!block){const r=li.getBoundingClientRect();if(r.top>=0&&r.bottom<=innerHeight-90)return;}
  li.scrollIntoView({block:block||'start',behavior:block==='nearest'&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'});
}
$('#pcSkills').addEventListener('click',pcSkillsOpen);
function pcBar(txt,kind,btns){
  const bar=$('#pcBar');bar.hidden=false;
  $('#p-mains').classList.toggle('pc-on',!!pc.active&&pcStep(pc.active).type==='mains');bar.className='pc-bar'+(kind?' '+kind:'');
  $('#pcBarTxt').innerHTML=txt;
  const host=$('#pcBarBtns');host.innerHTML='';
  btns.forEach(([lab,fn,ghost])=>{const b=document.createElement('button');b.type='button';b.className='btn'+(ghost?' ghost':'');b.textContent=lab;b.addEventListener('click',fn);host.appendChild(b);});
  if(kind==='ok'||kind==='ko'){
    const w=kind==='ok'&&pc.win;
    pcLesMode(false);
    if(pc.lv==null&&pc.skip==null)ssDone('parcours');
    const pct=pc.winPct!=null?pc.winPct:null;
    sheetOpen('<div class="pc-end'+(kind==='ok'?' ok':' ko')+'"><div class="pc-end-top"><span class="pc-tchaki big" aria-hidden="true">'+PC_TCHAKI+'</span>'
      +'<h3>'+(kind==='ok'?(pc.skipped!=null?'Raccourci réussi !':'Leçon réussie !'):'Pas encore')+'</h3>'
      +(w?'<p class="gm-stars" aria-label="'+w.stars+' étoiles sur 3">'+[0,1,2].map(k=>'<span'+(k<w.stars?'':' class="off"')+'>★</span>').join('')+'</p>':'')
      +'<p class="tip">'+(kind==='ok'?PC_CHEERS[Math.floor(Math.random()*PC_CHEERS.length)]:'On y est presque. Un peu plus lent, et ça passe !')+'</p></div>'
      +(w?'<div class="pc-end-tiles"><div class="t-xp"><small>Points</small><b>⭐ +'+w.xp+'</b></div>'+(pct!=null?'<div class="t-ok"><small>Justesse</small><b>🎯 '+pct+' %</b></div>':'')+'<div class="t-fire"><small>Série</small><b>🔥 '+w.streak+' jour'+(w.streak>1?'s':'')+'</b></div></div>'
        +'<p class="pc-win"><span>🎯 '+Math.min(w.n,w.goal)+'/'+w.goal+(w.goalNow?' : objectif du jour atteint !':' aujourd\'hui')+'</span></p>'
        +(pc.skipped!=null?'<p class="pr-txt">Tout jusqu\'au chapitre « '+PC_CH[pc.skipped].t+' » est validé.</p>':''):'')
      +'<details class="pc-end-more"><summary>Le détail</summary><p class="pr-txt">'+txt+'</p></details>'
      +'<div class="pr-btns pc-end-btns" id="pcSheetBtns"></div></div>');
    if(w){gmConfetti(w.goalNow?3:2);if(gm.ambi!=='rien')gmCheer(w.goalNow?2:1);pcChime('ok');}
    const sh=$('#pcSheetBtns');
    const add=(lab,fn,ghost)=>{const b=document.createElement('button');b.type='button';b.className='btn'+(ghost?' ghost':'');b.textContent=lab;b.addEventListener('click',()=>{sheetClose();fn();});sh.appendChild(b);};
    if(kind==='ok'){
      /* un seul gros bouton : retour au chemin, sur la leçon suivante ; le reste en petit */
      add('Continuer',()=>{pcQuit();if(ssNext())return;showTab('parcours');pcScrollCur();const n=document.querySelector('.pc-here>.pc-st');if(n){n.classList.add('pc-new');setTimeout(()=>n.classList.remove('pc-new'),1200);}});
      btns.filter(([lab])=>!/^Étape suivante|^Quitter/.test(lab)).forEach(([lab,fn])=>add(lab,fn,true));
    }else btns.forEach(([lab,fn,ghost])=>add(lab,fn,ghost));
  }
}
function pcRestoreMode(){if(pc.mode!=null){mn.mode=pc.mode;pc.mode=null;mnRender();}}
/* un jeu du parcours emprunte les réglages des Jeux : on les rend après */
function pcRestoreGm(){if(pc.gmPrev){Object.assign(gm,pc.gmPrev);pc.gmPrev=null;gmSave();gmRender();}}
/* Le parcours devient plus dur par ses notes (pads, densité, vitesse), jamais par le chrono : le droit à l'erreur est
   toujours « Indulgent » (fenêtre de timing large, jauge lente à vider), ou « Sans échec » si on l'a choisi. */
const pcTolFor=()=>pc.nf||gm.tol==='sansechec'?'sansechec':'indulgent';
function pcQuit(){
  pcRestoreMode();pcRestoreGm();if(gm.on)gmHalt();
  pc.active=null;pcLiveClear();$('#pcBar').hidden=true;$('#p-mains').classList.remove('pc-on');pcLesMode(false);
  if(mn.goal){mn.goal=null;mnStop(true);}
  tr.goal=null;clearTimeout(tr.nextT);
  if(tr.prevMode){trSetMode(tr.prevMode,true);tr.prevMode=null;}
}
const pcQuitBtn=['Quitter l\'étape',()=>{pcQuit();showTab('parcours');},true];
/* Une leçon en cours est notée : si la page se recharge en pleine leçon, l'appli propose de la reprendre. */
const PC_LIVE_KEY='poumtchak.parcours.enCours';
function pcLiveSet(id,bpm){try{localStorage.setItem(PC_LIVE_KEY,JSON.stringify({id,bpm:bpm||null,t:Date.now()}));}catch(e){}}
function pcLiveClear(){try{localStorage.removeItem(PC_LIVE_KEY);}catch(e){}}
function pcLiveOffer(){
  let o=null;try{o=JSON.parse(localStorage.getItem(PC_LIVE_KEY)||'null');}catch(e){}
  pcLiveClear();
  if(!o||!o.id||Date.now()-o.t>6*3600e3||!PC_STEPS.some(x=>x.id===o.id))return;
  const st=pcStep(o.id),i=pcIdx(o.id);
  sheetOpen('<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">⏯</div><div><h3>Reprendre ta leçon ?</h3><p class="pr-txt">La page s\'est rechargée pendant l\'étape '+(i+1)+' du Parcours : « '+plsEsc(pcTitle(st))+' ».</p></div></div>'+
    '<div class="row pr-btns"><button type="button" class="btn" id="pcLiveGo">Reprendre la leçon</button><button type="button" class="btn ghost" id="pcLiveNo">Plus tard</button></div>');
  $('#pcLiveGo').addEventListener('click',()=>{sheetClose();showTab('parcours');pcStart(o.id,o.bpm||undefined);});
  $('#pcLiveNo').addEventListener('click',()=>{sheetClose();});
}
function pcStart(id,bpm){
  pc.skip=null;pc.lv=null;pc.win=null;
  const st=pcStep(id),i=pcIdx(id);
  pc.cur=id;pc.active=id;pcSave();pcLiveSet(id,bpm);
  const head='<b>Étape '+(i+1)+'/'+PC_STEPS.length+'</b> · '+pcTitle(st)+'. ';
  pcLesMode(st.type!=='jeu');
  if(st.type==='mains'){
    pc.bpm=bpm||st.bpm;
    /* le tempo de la leçon ne doit pas rester dans Rythme : on garde celui d'avant pour le rendre en sortant */
    if(pc.bpmPrev==null)pc.bpmPrev=state.bpm;
    mnStop(true);
    showTab('mains');
    tabFrom='parcours';document.querySelectorAll('.grp').forEach(g=>{if(g.dataset.t==='parcours')g.setAttribute('aria-current','page');else g.removeAttribute('aria-current');});
    mn.walk=false;$('#mnWalk').checked=false;
    const two=st.l!==-1&&st.r!==-1;
    if(pc.mode==null)pc.mode=mn.mode;
    mn.mode=two?'empiler':'ensemble';
    mn.sel={l:st.l,r:st.r};mnRender();
    setBpm(pc.bpm);
    const f=two?mnFirst(mn.sel):'';
    pcBar(head+(two?'D\'abord la '+mnName(f)+' seule, la '+mnName(mnOther(f))+' entre quand elle tient.':'Écoute le décompte, puis joue : il faut '+MN_CONSEC+' bonnes mesures de suite.')+' Le tempo ralentit tout seul si ça coince.','',[pcQuitBtn]);
    mn.goal={ok:PC_OK,consec:two?0:MN_CONSEC,cb:(r,x)=>pcMainsDone(st,r,x),abort:()=>pcRestoreMode()||pcBar(head+'Pas de souci, on s\'arrête là. Tu peux reprendre quand tu veux'+(state.bpm<pc.bpm?', à '+state.bpm+' BPM, un peu plus lent.':'.'),'',[['Reprendre'+(state.bpm<pc.bpm?' à '+state.bpm+' BPM':''),()=>pcStart(id,state.bpm)],pcQuitBtn])};
    withCalib(mnSrc(),mnPlay);
  }else if(st.type==='jeu'){
    if(!pc.gmPrev)pc.gmPrev={game:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,pl:gm.pl,tol:gm.tol};
    showTab('jeux');
    tabFrom='parcours';document.querySelectorAll('.grp').forEach(g=>{if(g.dataset.t==='parcours')g.setAttribute('aria-current','page');else g.removeAttribute('aria-current');});
    gm.tol=pcTolFor();gm.game=st.game;gm.rh=st.rh;gm.lvl=st.lvl;gm.bpm=bpm||st.bpm;gm.pl=null;gmRender();
    pcBar(head+'Il faut 1 étoile (50 %). Bonne partie !','',[['Jouer',()=>gmLaunch(null)],pcQuitBtn]);
    gmLaunch(null);
  }else{
    showTab('mots');
    tabFrom='parcours';document.querySelectorAll('.grp').forEach(g=>{if(g.dataset.t==='parcours')g.setAttribute('aria-current','page');else g.removeAttribute('aria-current');});
    tr.lvl=st.lvl;try{localStorage.setItem(TR_KEY,String(tr.lvl));}catch(e){}
    [...$('#trLvl').children].forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.v===tr.lvl)));
    const g={need:st.need,count:0,cb:()=>pcTradDone(st),tick:()=>{pcLesProg(g.count/g.need);pcFbShow({k:'ok',t:PC_BRAVO[Math.floor(Math.random()*PC_BRAVO.length)],s:g.count+' sur '+g.need});pcBar(head+g.count+' sur '+g.need+' justes du premier coup.','',[pcQuitBtn]);}};
    tr.goal=g;tr.prevMode=tr.mode;trSetMode('lire',true);trNew();
    pcBar(head+'0 sur '+g.need+' justes du premier coup.','',[pcQuitBtn]);
    $('#trSay').scrollIntoView({block:'center'});
  }
}
function pcNextId(id){const i=pcIdx(id);return PC_STEPS[Math.min(i+1,PC_STEPS.length-1)].id;}
/* étoiles (gardées sous la clé « cr ») : selon le pourcentage, comme dans les Jeux ;
   un jeu en donne autant que d'étoiles ; une traduction, une par réussite */
function pcCrowns(st,bpm,cr){
  if(cr)return Math.max(PC_STARS_OK,cr);
  return st.type==='trad'?3:PC_STARS_OK;
}
/* étoiles d'une leçon : 1 à 50 % (validée), 2 à 75 %, 3 à 90 % */
const PC_STARS_OK=1;
const pcStars=p=>p>=90?3:p>=75?2:p>=PC_OK?1:0;
const pcStarTxt=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function pcSucceed(st,bpm,cr){
  pc.done[st.id]=Math.max(pc.done[st.id]||0,bpm||1);
  pc.cr[st.id]=Math.max(pc.cr[st.id]||0,pcCrowns(st,bpm,cr));
  let gain=st.boss?20:10;
  if(pc.skip!=null&&st.ch===pc.skip){
    /* épreuve du raccourci réussie : tout jusqu'à ce chapitre est validé */
    PC_STEPS.forEach(x=>{if(x.ch<=pc.skip&&!pc.done[x.id]){pc.done[x.id]=x.type==='trad'?1:x.bpm;pc.cr[x.id]=2;}});
    const nx=PC_STEPS.find(x=>!pc.done[x.id]);pc.cur=nx?nx.id:st.id;gain=30;pc.skipped=pc.skip;
  }else{pc.cur=pcNextId(st.id);pc.skipped=null;}
  pc.skip=null;pc.lv=null;
  pc.win=serAdd(gain);pc.win.stars=pc.lastStars=pcCrowns(st,bpm,cr);
  pcSave();pcRender();
}
function pcShowBar(){requestAnimationFrame(()=>$('#pcBar').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));}
function pcMainsDone(st,r,x){
  pcLiveClear();
  pcRestoreMode();
  const i=pcIdx(st.id),head='<b>Étape '+(i+1)+'/'+PC_STEPS.length+'</b> · ';
  const hands=Object.keys(r);
  let txt=hands.map(h=>(h==='l'?'gauche ':'droite ')+r[h]+' %').join(', ');
  const ok=x&&x.prog?x.reached:hands.length&&hands.every(h=>r[h]>=PC_OK);
  if(x&&x.free){const fh=Object.keys(x.free);if(fh.length)txt+=' ; sans clic : '+fh.map(h=>mnName(h)+' '+x.free[h]+' %').join(', ');}
  if(x&&!x.reached)txt=(x.waiting?'la '+mnName(mnOther(x.waiting))+' seule n\'a pas encore tenu 2 mesures de suite ('+(txt||'pas de coup')+')':'les deux mains n\'ont pas encore tenu 2 mesures de suite ('+txt+')');
  const last=pcIdx(st.id)===PC_STEPS.length-1;
  const mp=hands.length?Math.min(...hands.map(h=>r[h])):0,stars=pcStars(mp);
  pc.winPct=hands.length?Math.round(mp):null;
  if(ok){
    pcSucceed(st,state.bpm,stars);
    const nx=pcStep(pc.cur);
    pcBar(head+pcStarTxt(Math.max(PC_STARS_OK,stars))+' Réussi à '+state.bpm+' BPM : '+txt+'.','ok',[
      ...(last?[]:[['Étape suivante : '+pcTitle(nx),()=>pcStart(nx.id)]]),
      ['Plus vite (+5)',()=>pcStart(st.id,Math.min(220,state.bpm+5)),true],
      ['Refaire',()=>pcStart(st.id,state.bpm),true],pcQuitBtn]);
  }else{
    if(pcLvFail(head,hands.length?Math.min(...hands.map(h=>r[h])):0))return pcShowBar();
    const weak=hands.filter(h=>r[h]<PC_OK).map(h=>h==='l'?'gauche':'droite');
    const slow=Math.max(40,state.bpm-5);
    const need=x&&x.prog?'':'Il faut '+PC_OK+' % '+(weak.length>1?'aux deux mains':'à la main '+(weak[0]||''))+'. ';
    pcBar(head+pcStarTxt(Math.min(stars,PC_STARS_OK-1))+' Pas encore : '+txt+'. '+need+(state.bpm>slow?'Essaie un peu plus lent.':''),'ko',[
      ['Recommencer',()=>pcStart(st.id,state.bpm)],
      ...(state.bpm>slow?[['Plus lent (−5)',()=>pcStart(st.id,slow),true]]:[]),pcQuitBtn]);
  }
  pcShowBar();
}
/* Test de niveau raté : l'app estime le bon niveau. Plus le score est bas, plus on descend
   (60 % et plus : un chapitre, 30 % : deux, moins : trois), et on propose l'épreuve de ce chapitre.
   Réussie, tout ce qui est avant est validé : c'est le niveau trouvé. */
function pcLvFail(head,p){
  if(pc.lv==null)return false;
  const ci=pc.lv,ch=ci-(p>=60?1:p>=30?2:3);
  pc.lv=null;pc.skip=null;
  const at=c=>{const f=PC_STEPS.find(x=>x.ch===c&&!pc.done[x.id])||PC_STEPS.find(x=>x.ch===c);pcQuit();pc.cur=f.id;pcSave();pcRender();showTab('parcours');};
  if(ch<0){
    const f=PC_STEPS.find(x=>!pc.done[x.id])||PC_STEPS[0];
    pcBar(head+'Test de niveau : '+p+' %. Le plus sûr, c\'est de partir du début : avec les raccourcis, tu iras vite.','ko',[['Commencer : '+pcTitle(f),()=>pcStart(f.id)],pcQuitBtn]);
    return true;
  }
  pcBar(head+'Test de niveau : '+p+' %. Ton niveau est sans doute autour du chapitre '+(ch+1)+' « '+PC_CH[ch].t+' ». Essaie son épreuve : réussie, tout ce qui est avant est validé.','ko',[
    ['Épreuve du chapitre '+(ch+1),()=>{pcSkipTo(ch);pc.lv=ch;}],
    ['Commencer au chapitre '+(ch+1),()=>at(ch),true],pcQuitBtn]);
  return true;
}
/* Le parcours dans le casque : les leçons de jeu et de mains (pas « 1 → 4 », ni les traductions).
   Les réglages des Jeux et de la VR sont empruntés le temps de la séance, puis rendus en sortant. */
const pcVrOk=st=>st.type==='jeu'||st.type==='mains'||st.type==='trad';
/* une leçon de lecture dans le casque : « need » consignes au hasard (comme dans Mots), chacune deux fois,
   écrites en mots au-dessus de la batterie ; les notes ne tombent pas, on lit */
const PC_TRAD_BPM={1:70,2:70,3:66};
let vrExoPc=null;
function pcTradExo(st){
  const bars=[];for(let i=0;i<st.need;i++){const g=exoRandBars(st.lvl)[0];bars.push(g,g);}
  return {id:'pc:'+st.id,label:'Lecture',meter:'44',swing:false,bars,rep:1,read:true};
}
let pcVrSave=null;
function pcVrPrep(st,bpm){
  if(!pc.gmPrev)pc.gmPrev={game:gm.vr?gm.vrPrev:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,pl:gm.pl,tol:gm.tol};
  if(!pcVrSave)pcVrSave={echo:vrEcho,mains:{...vrMainsCfg}};
  pc.cur=st.id;pc.active=st.id;pc.skip=null;pc.lv=null;pc.win=null;pcSave();
  gm.pl=null;gm.bpm=bpm||st.bpm;gm.tol=pcTolFor();
  if(st.type==='jeu'){gm.rh=st.rh;gm.lvl=st.lvl;vrEcho=st.game==='ecoute';pc.vrKind='jeu';}
  else if(st.type==='trad'){gm.bpm=bpm||PC_TRAD_BPM[st.lvl]||70;vrExoPc=pcTradExo(st);vrEcho=false;pc.vrKind='exo';}
  else{vrMainsCfg={l:st.l,r:st.r,chain:false};vrEcho=false;pc.vrKind='mains';}
}
function pcVrRestore(){vrExoPc=null;if(pcVrSave){vrEcho=pcVrSave.echo;vrMainsCfg=pcVrSave.mains;pcVrSave=null;}pcRestoreGm();}
async function pcVr(st,bpm){
  pcVrPrep(st,bpm);ensureAudio();
  const head='<b>Étape '+(pcIdx(st.id)+1)+'/'+PC_STEPS.length+'</b> · '+pcTitle(st)+'. ';
  pcBar(head+'Mets le casque : la leçon démarre dès que la batterie est placée.','',[pcQuitBtn]);
  try{const m=vrMod||await vrLoad();await m.enter(vrApi,{preview:vrPreview,autostart:pc.vrKind});}
  catch(e){pcVrRestore();pcBar(head+'Impossible d\'entrer en VR'+(e&&e.message?' : '+e.message:'')+'.','',[pcQuitBtn]);}
}
/* Fin d'une leçon dans le casque : le casque montre le bilan et la suite ; en sortant, le téléphone la repropose : la leçon suivante (validée), la même un peu plus lente (35 à 49 %),
   ou celle d'avant (moins de 35 %). */
function pcVrDone(st,stars,bpm,fell,p){
  const ok=!fell&&stars>=PC_STARS_OK,i=pcIdx(st.id);
  let sug=st,sb=bpm,why='';
  if(ok){const nx=pcStep(pc.cur);if(nx&&nx.id!==st.id){sug=nx;sb=nx.bpm;why='Leçon validée ! La suite :';}else why='Tu as fini le parcours ! Rejoue pour viser ★★★ :';}
  else if(!fell&&p>=35){sb=Math.max(40,bpm-5);why='Presque ! La même, un peu plus lente :';}
  else{sug=PC_STEPS[Math.max(0,i-1)];sb=sug.bpm;why=i>0?'On consolide avec la leçon d\'avant :':'On la reprend tranquillement :';}
  /* on reste dans le casque : il montre le bilan et propose la suite (fresh = pas encore montré) */
  pc.vrBack={st,stars,ok,sug:sug.id,bpm:sb,why,p,fell,stBpm:bpm,fresh:true};
}
function pcVrBackOpen(){
  const b=pc.vrBack;pc.vrBack=null;if(!b)return;
  const sug=pcStep(b.sug),vr=!$('#gmVR').hidden&&pcVrOk(sug);
  showTab('parcours');
  sheetOpen('<div class="pr-sec pr-top"><div class="pr-hex'+(b.ok?'':' ko')+'" aria-hidden="true">🥽</div><div><h3>Retour du casque</h3><p class="gm-stars" aria-label="'+b.stars+' étoile'+(b.stars>1?'s':'')+' sur 3">'+[0,1,2].map(k=>'<span'+(k<b.stars?'':' class="off"')+'>★</span>').join('')+'</p><p class="pr-txt" id="pcBackTxt"></p></div></div>'
    +'<div class="pr-sec pc-masc"><span class="pc-tchaki" aria-hidden="true">'+PC_TCHAKI+'</span><p class="tip" id="pcBackTip"><b></b><br><span></span></p></div>'
    +'<div class="row pr-btns" id="pcBackBtns"></div>');
  $('#pcBackTxt').textContent=pcTitle(b.st)+(b.ok?' : validée.':' : pas encore validée.');
  const tip=$('#pcBackTip');tip.querySelector('b').textContent=b.why;tip.querySelector('span').textContent=pcTitle(sug)+(sug.type==='trad'?'':' · '+b.bpm+' BPM');
  const host=$('#pcBackBtns'),add=(lab,fn,ghost)=>{const x=document.createElement('button');x.type='button';x.className='btn'+(ghost?' ghost':'');x.textContent=lab;x.addEventListener('click',()=>{sheetClose();fn();});host.appendChild(x);};
  if(vr)add('Jouer en VR 🥽',()=>pcVr(sug,b.bpm));
  add(vr?'Sur l\'écran':'Jouer',()=>pcStart(sug.id,sug.type==='trad'?0:b.bpm),vr);
  add('Plus tard',()=>{pc.cur=sug.id;pcSave();pcRender();},true);
}
function pcGameDone(st,stars,p,fell){
  pcLiveClear();
  if(!gm.vr)pcRestoreGm();
  const i=pcIdx(st.id),head='<b>Étape '+(i+1)+'/'+PC_STEPS.length+'</b> · ',bpm=Math.round(gm.curBpm)||st.bpm;
  const sts='★'.repeat(stars)+'☆'.repeat(3-stars);
  pc.winPct=fell?null:p;
  if(!fell&&stars>=PC_STARS_OK){
    pcSucceed(st,bpm,stars);
    const last=i===PC_STEPS.length-1,nx=pcStep(pc.cur);
    pcBar(head+sts+' Réussi : '+p+' % à '+bpm+' BPM.'+(st.boss?' Boss battu, le chapitre suivant est ouvert !':'')+(last?' Tu as fini le parcours !':''),'ok',[
      ...(last?[]:[['Étape suivante : '+pcTitle(nx),()=>pcStart(nx.id)]]),
      ...(stars<3?[['Viser 3 étoiles',()=>pcStart(st.id,bpm),true]]:[['Plus vite (+5)',()=>pcStart(st.id,Math.min(220,bpm+5)),true]]),pcQuitBtn]);
  }else{
    if(pcLvFail(head,fell?0:p))return pcShowBar();
    const slow=Math.max(40,bpm-5);pc.skip=null;
    pcBar(head+(fell?'La jauge s\'est vidée. ':sts+' '+p+' %. ')+'Il faut 1 étoile (50 %). '+(bpm>slow?'Essaie un peu plus lent.':''),'ko',[
      ['Recommencer',()=>pcStart(st.id,bpm)],...(pc.nf||gm.tol==='sansechec'?[]:[['Recommencer sans échec',()=>{pc.nf=true;pcSave();pcStart(st.id,bpm);},true]]),...(bpm>slow?[['Plus lent (−5)',()=>pcStart(st.id,slow),true]]:[]),pcQuitBtn]);
  }
  if(gm.vr&&pcVrSave)pcVrDone(st,stars,bpm,fell,p);
  pcShowBar();
}
function pcTradDone(st){
  pcLiveClear();
  const i=pcIdx(st.id),head='<b>Étape '+(i+1)+'/'+PC_STEPS.length+'</b> · ';
  pc.winPct=null;pcSucceed(st,1);
  const last=i===PC_STEPS.length-1,nx=pcStep(pc.cur);
  pcBar(head+'Réussi : '+st.need+' consignes justes du premier coup.'+(last?' Tu as fini le parcours !':''),'ok',[
    ...(last?[]:[['Étape suivante : '+pcTitle(nx),()=>pcStart(nx.id)]]),pcQuitBtn]);
}
/* La Séance du jour dans le casque : les étapes qui se jouent en VR (échauffement, leçon du parcours,
   lecture, écoute puis rejoue, jeu), l'une après l'autre sans enlever le casque.
   Les réglages sont empruntés comme pour le parcours ; le bonus du jour est le même que sur le téléphone. */
/* 5 min : échauffement, tempo stable, un exercice qui tourne. 10 min : + la leçon du parcours et un chant.
   15 min : + un 2e exercice qui tourne, et Drumstick Spin en bonus (5 min au plus). Les exercices qui tournent
   changent chaque jour, pour garder tous tes exercices en rotation. */
const SS_VR_D=[5,10,15],SS_ROT=['indep','duos','mains14','lire','rebond','ecoute'];
function ssVrPlan(d){
  const day=Math.floor(Date.now()/864e5),r=k=>SS_ROT[(day+k)%SS_ROT.length];
  /* 5 minutes : échauffement, l'exercice du prof s'il y en a un (sinon tempo stable), un chant, le défi */
  const ex=exoSaved().length>0,mid=ex?'prof':'tempo';
  return d===5?['mains',mid,'chant','defi']:d===10?['mains','tempo','parcours',ex?'prof':r(0),'chant','defi']:['mains','tempo','parcours',r(0),...(ex?['prof']:[r(1)]),'chant','defi','spin'];
}
const SS_VR={};SS_VR_D.forEach(d=>{Object.defineProperty(SS_VR,d,{enumerable:true,get:()=>ssVrPlan(d)});});
const SS_VR_T={
  mains:['🖐','Échauffement','4 mesures pour réveiller les mains : la gauche sur le pad de gauche, la droite sur celui de droite, un coup sur chaque temps.'],
  parcours:['🚩','La leçon du jour',''],
  lire:['Aa','Lire les mots','Les mots du rythme s\'écrivent au-dessus de la batterie : lis-les et joue-les. Chaque consigne passe deux fois.'],
  ecoute:['👂','Écoute puis rejoue','L\'Esprit joue le rythme du jour, puis c\'est à toi de le rejouer.'],
  jeux:['🎮','Jouer','Pour finir, le rythme du jour en couloirs. Garde tes cœurs jusqu\'au bout !'],
  tempo:['⏱','Tempo stable',''],
  indep:['≠','Indépendance','La boucle de pads de gauche contre celle de droite (réglées dans la page Indépendance).'],
  duos:['🖐','16 duos','Les 16 duos des deux mains à la suite : 1 contre 1, 1 contre 2… jusqu\'à 4 contre 4.'],
  mains14:['✋','Mains 1 → N','Un coup par temps, puis 2, 3, 4… sur chaque pad. Propre avant d\'être rapide.'],
  rebond:['⤴','Rebonds','Laisse la baguette rebondir : main ouverte, puis les doigts. Pose les manettes (mains nues). 3 minutes.'],
  chant:['🎵','Un chant de louange','Un de tes chants, un peu plus lent. Il revient vers son tempo normal à chaque palier réussi.'],
  spin:['🌀','Bonus : Drumstick Spin','Pour le plaisir, 5 minutes au plus. Pose les manettes (mains nues).'],
  prof:['👨‍🏫','Exercice du prof',''],
  defi:['🏁','Défi du jour','']
};
/* le chant de la séance : un chant importé, celui joué il y a le plus longtemps */
function ssVrSong(){
  const L=gm.songs.filter(x=>x&&x.id);if(!L.length)return null;
  const last=id=>{const g=pgS['ch:'+id];return g&&g.hist.length?g.hist[g.hist.length-1].d:0;};
  return L.slice().sort((a,b)=>last(a.id)-last(b.id))[0];
}
/* ce que dit chaque étape (tempo, objectif, réussites) */
function ssVrDesc(k){
  if(k==='parcours'){const st=pcStep(pc.cur);return pcTitle(st)+'. '+(st.tip||'');}
  if(k==='tempo'){const e=tsToday(),f=anFocus(),why=f&&f.ids.includes(e.id)?'Choisi d\'après ton culte : '+f.why+' ':'';return why+e.label+'. '+e.tip+' '+pgTxt(pgOf(e.id))+'.';}
  if(k==='prof'){const e=j5Exo();return e?'« '+e.name+' », un exercice de ton prof. '+pgTxt(pgOf('exo:'+e.name,e.name,60,100))+'.':'';}
  if(k==='defi'){const g=pgOf('ss:defi');return 'Le rythme du jour en couloirs, court : tiens '+J5_DEFI+' % à '+g.bpm+' BPM. '+g.wins+'/'+PG_WINS+' réussites pour monter de 5.';}
  if(k==='chant'){const sg=ssVrSong();return sg?SS_VR_T.chant[2]+' Aujourd\'hui : '+sg.title+' · '+pgTxt(pgSong(sg))+'.':'Pas encore de chant importé : à la place, le rythme du jour en couloirs.';}
  const id={mains:'ss:mains',mains14:'ss:mains14',duos:'ss:duos',indep:'ss:indep'}[k];
  return SS_VR_T[k][2]+(id?' '+pgTxt(pgOf(id))+'.':'');
}
/* une séance commencée et pas finie se reprend le lendemain là où on s'était arrêté (carried) */
function ssVrDay(){ssToday();const o=ss.vr;
  if(!o||o.day!==ss.day){
    const keep=o&&o.keys&&!o.fin&&o.done&&o.done.some(Boolean)&&SS_VR_D.includes(o.dur)&&o.keys.every(k=>SS_VR_T[k]);
    ss.vr=keep?{...o,day:ss.day,run:null,last:null,xp:0,carried:true}:{day:ss.day,dur:0,keys:null,done:[],i:0,run:null,last:null,fin:false,xp:0};
  }
  return ss.vr;}
/* le jeu et la lecture suivent le chapitre en cours du parcours */
function ssVrOf(type){const ch=pcStep(pc.cur).ch;for(let c=ch;c>=0;c--){const j=PC_STEPS.find(x=>x.ch===c&&x.type===type);if(j)return j;}return PC_STEPS.find(x=>x.type===type);}
function ssVrData(){
  const v=ssVrDay(),st=pcStep(pc.cur);
  return {dur:v.dur,fin:v.fin,i:v.i,last:v.last,xp:v.xp||0,streak:serStreak(),paid:!!ss.paid,def:SS_VR_D.includes(ss.vrDur)?ss.vrDur:5,carried:!!v.carried,started:!!(v.keys&&v.done.some(Boolean)),
    plans:SS_VR_D.map(d=>{const L=ssVrPlan(d);return {d,n:L.length,t:L.map(k=>SS_VR_T[k][1]).join(', ')};}),
    keys:(v.keys||[]).map((k,j)=>({k,ico:SS_VR_T[k][0],t:SS_VR_T[k][1],d:ssVrDesc(k),done:v.done[j]||false}))};
}
function ssVrStart(dur){const v=ssVrDay();v.dur=SS_VR_D.includes(dur)?dur:10;ss.vrDur=v.dur;v.carried=false;v.keys=ssVrPlan(v.dur);v.done=v.keys.map(()=>false);v.i=0;v.fin=false;v.last=null;v.xp=0;ssSave();return ssVrData();}
function ssVrPick(j){const v=ssVrDay();if(v.keys&&j>=0&&j<v.keys.length){v.i=j;v.fin=false;v.last=null;ssSave();}return ssVrData();}
/* prépare l'étape en cours ; renvoie ce que le casque doit lancer (mains, exo ou jeu) */
function ssVrGo(){
  const v=ssVrDay();if(!v.keys||v.fin)return null;const k=v.keys[v.i];
  if(k==='parcours'){const st=pcStep(pc.cur);if(!pcVrOk(st))return null;pcVrPrep(st,st.bpm);v.run=k;v.last=null;ssSave();return pc.vrKind;}
  if(!pc.gmPrev)pc.gmPrev={game:gm.vr?gm.vrPrev:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,pl:gm.pl,tol:gm.tol};
  if(!pcVrSave)pcVrSave={echo:vrEcho,mains:{...vrMainsCfg}};
  pc.active=null;vrExoPc=null;vrEcho=false;gm.pl=null;gm.tol=pcTolFor();v.run=k;v.last=null;ssSave();
  gm.pgId=null;gm.fixRate=0;
  const pgGo=id=>{const g=pgOf(id);gm.bpm=g.bpm;gm.pgId=id;return g;};
  if(k==='mains'){pgGo('ss:mains');vrMainsCfg={l:1,r:1,chain:false,bars:4};return 'mains';}
  if(k==='mains14'){const g=pgGo('ss:mains14');vrMainsCfg={l:0,r:0,chain:false,bars:4,upto:g.n||4};return 'mains';}
  if(k==='duos'){pgGo('ss:duos');vrMainsCfg={l:1,r:1,chain:true,bars:1};return 'mains';}
  if(k==='indep'){pgGo('ss:indep');vrExoPc={...indepExo(),rep:4};return 'exo';}
  if(k==='tempo'){const e=tsToday();pgGo(e.id);vrExoPc={...e};return 'exo';}
  if(k==='rebond'||k==='spin')return 'spin:'+k;
  if(k==='prof'){const e=j5Exo();if(e){const g=pgOf('exo:'+e.name,e.name,60,100);gm.bpm=g.bpm;gm.pgId='exo:'+e.name;j5S.exo[e.name]=Date.now();j5Save();vrExoPc={id:'u:'+e.name,label:e.name,meter:e.meter,swing:!!e.swing,bars:e.bars,rep:2};return 'exo';}}
  if(k==='defi'){const j=ssVrOf('jeu')||{lvl:'moyen'};pgGo('ss:defi');gm.rh=ssRh();gm.lvl=j.lvl;vrEcho=false;return 'jeu';}
  if(k==='chant'){const sg=ssVrSong();if(sg){const g=pgSong(sg);gm.pgId='ch:'+sg.id;gm.rh='chant:'+sg.id;gm.pl=null;gm.fixRate=Math.min(1,g.bpm/(sg.bpm||g.bpm));vrEcho=false;return 'jeu';}}
  if(k==='lire'){const lvl=(ssVrOf('trad')||{lvl:1}).lvl;gm.bpm=PC_TRAD_BPM[lvl]||70;vrExoPc=pcTradExo({id:'seance',need:2,lvl});return 'exo';}
  const j=ssVrOf('jeu')||{rh:'rock',lvl:1,bpm:80};gm.rh=j.rh;gm.lvl=j.lvl;gm.bpm=j.bpm;vrEcho=k==='ecoute';return 'jeu';
}
function ssVrNext(v){
  let n=v.done.findIndex((d,j)=>!d&&j>v.i);if(n<0)n=v.done.findIndex(d=>!d);
  if(n<0)ssVrFinish(v);else v.i=n;
}
/* fin d'une étape dans le casque (r : pourcentage, étoiles, jauge vide, quittée) ; null hors séance */
function ssVrEnd(r){
  const v=ss.vr;if(!v||!v.run)return null;
  const k=v.run;v.run=null;r=r||{};
  const pe=k==='parcours'?vrApi.pcEnd():null;
  const ok=!r.quit;
  v.last={k,t:SS_VR_T[k][1],ok,fell:!!r.fell,p:r.p||0,prog:r.prog||'',stars:pe?pe.stars:(r.stars||0),pcOk:pe?pe.ok:null,xp:pe?pe.xp:0};
  if(ok&&v.keys&&v.keys[v.i]===k){v.done[v.i]=true;ssVrNext(v);}
  ssSave();if(typeof ssRender==='function')ssRender();
  return ssVrData();
}
function ssVrSkip(){const v=ssVrDay();if(!v.keys||v.fin)return ssVrData();if(!v.done[v.i])v.done[v.i]='skip';v.last=null;ssVrNext(v);ssSave();return ssVrData();}
function ssVrFinish(v){
  v.fin=true;v.xp=0;
  if(!ss.paid){serAdd(20);ss.paid=true;v.xp=20;}
  ssSave();pcChime('ok');
}
pcRender();prRender();anRender();
if(navigator.webdriver)window.__pc={ok:(id,bpm,cr)=>{pcRestoreGm();pcSucceed(pcStep(id||pc.active),bpm,cr);},game:(stars,p)=>pcGameDone(pcStep(pc.active),stars,p,false),gm:()=>({game:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,on:gm.on,tol:gm.tol}),steps:()=>PC_STEPS.map(x=>({id:x.id,ch:x.ch,type:x.type,lvl:x.lvl,bpm:x.bpm})),skip:()=>pc.skip,lv:()=>pc.lv,active:()=>pc.active,xp:()=>ser.xp};

/* ---------- Dictionnaire éditable ---------- */
let lastD=null,refocus=null;
const openDet=new Set();
function dmsg(text,err,key){
  const t=(err?'Erreur : ':'')+text;
  lastD={text:t,err:!!err,key};
  const live=$('#dmsg');live.textContent='';
  setTimeout(()=>{live.textContent=t;},40);
  const box=document.querySelector('.dm[data-k="'+key+'"]');
  if(box){box.textContent=t;box.className='msg dm'+(err?' err':'');}
}
function commit(){saveStore();refreshLabels();refreshPads();fillDrumSelect();renderGrid();refreshText();renderDict();renderPick();renderCal();fdRender();restoreFocus();}
function restoreFocus(){
  const r=refocus;refocus=null;if(!r)return;
  let t=null;
  if(r.e)t=[...document.querySelectorAll('#dictDrums input,#dictDrums button,#dictCombos input,#dictCombos button')].find(n=>n._e===r.e&&n.dataset.role===r.role);
  else if(r.k)t=document.querySelector('summary[data-k="'+r.k+'"]');
  else if(r.add)t=document.querySelector('input[data-add="'+r.add+'"]');
  if(t)t.focus();
}
const SVG_STAR='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.9 4.2 4.6.5-3.4 3.1 1 4.5L8 11.4 3.9 13.8l1-4.5L1.5 6.2l4.6-.5z"/></svg>';
const SVG_X='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>';
function iconBtn(svg,label){const b=el('button','ib');b.type='button';b.innerHTML=svg;b.setAttribute('aria-label',label);return b;}
function fitTA(t){t.style.height='auto';if(t.scrollHeight)t.style.height=t.scrollHeight+'px';}
function fitAll(root){(root||document).querySelectorAll('textarea.src').forEach(fitTA);}
function srcInput(value,label){
  const t=el('textarea','src');t.rows=1;t.value=value;t.placeholder='Ex. : mon prof';t.maxLength=60;
  t.setAttribute('aria-label',label);t.autocomplete='off';t.autocapitalize='none';t.spellcheck=false;
  t.addEventListener('input',()=>fitTA(t));
  t.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();t.blur();}});
  return t;
}
function textInput(value,placeholder,label,max){
  const i=el('input');i.type='text';i.value=value;i.placeholder=placeholder;i.maxLength=max;
  i.setAttribute('aria-label',label);i.autocomplete='off';i.autocapitalize='none';i.spellcheck=false;return i;
}
const drumNames=ids=>ids.map(id=>DRUMS.find(d=>d.id===id).name).join(' + ');
const kOf=e=>e.ids.length===1?e.ids[0]:'combos';
function entryRow(e,i,showIds){
  const row=el('div','ent');
  const key=keyOf(e.ids),k=kOf(e);
  if(showIds)row.appendChild(el('div','el',key.split('+').map(W).join(' + ')+' = '+drumNames(e.ids).toLowerCase()));
  const first=dict.findIndex(x=>keyOf(x.ids)===key);
  const isPrimary=first===i&&!e.plus;
  const isCombo=e.ids.length>1;
  const w=textInput(e.w,'Mot','Mot pour '+drumNames(e.ids)+', actuellement « '+e.w+' »',12);
  const s=srcInput(e.src,'Origine de « '+e.w+' » (facultatif)');
  const plusForm=key.split('+').map(x=>singleWord(dict,x)).join('+');
  const alone=!isCombo&&dict.filter(x=>keyOf(x.ids)===key).length===1;
  const star=iconBtn(SVG_STAR,alone?'« '+e.w+' » est le seul mot, rien à choisir':isPrimary?'« '+e.w+' » est le mot affiché'+(isCombo?' ; touche pour afficher « '+plusForm+' » à la place':''):'Afficher « '+e.w+' » à la place'+(e.plus?' de « '+plusForm+' »':''));
  star.title=alone?'Seul mot : pas de choix possible':isPrimary?(isCombo?'Mot affiché : touche pour afficher « '+plusForm+' »':'Mot affiché partout'):'Afficher ce mot à la place';
  star.setAttribute('aria-pressed',String(isPrimary));
  if(alone){star.setAttribute('aria-disabled','true');star.classList.add('off');}
  const del=iconBtn(SVG_X,'Retirer « '+e.w+' »');del.title='Retirer ce mot';
  [[w,'w'],[s,'s'],[star,'star'],[del,'del']].forEach(([n,role])=>{n._e=e;n.dataset.role=role;});
  w.addEventListener('change',()=>{
    const err=checkWord(dict,w.value,e.ids,i);
    if(err){dmsg(err,true,k);w.value=e.w;return;}
    e.w=w.value.trim().toLowerCase();refocus={e,role:'w'};dmsg('Mot enregistré : « '+e.w+' ».',false,k);commit();
  });
  s.addEventListener('change',()=>{e.src=s.value.trim();saveStore();dmsg('Origine notée.',false,k);});
  star.addEventListener('click',()=>{
    if(alone){dmsg('« '+e.w+' » est le seul mot de ce fût : ajoute un autre mot plus bas si tu veux choisir lequel afficher.',false,k);return;}
    if(isCombo&&isPrimary){
      e.plus=true;refocus={e,role:'star'};
      dmsg('Étoile retirée : cette frappe s\'affiche maintenant « '+plusForm+' ». Retouche l\'étoile pour réafficher « '+e.w+' ».',false,k);commit();return;
    }
    if(isCombo&&first===i&&e.plus){
      delete e.plus;refocus={e,role:'star'};
      dmsg('« '+e.w+' » est de nouveau le mot affiché pour cette frappe.',false,k);commit();return;
    }
    if(isPrimary){dmsg('« '+e.w+' » est déjà le mot affiché. Pour en changer, touche l\'étoile d\'un autre mot : celui-ci passera automatiquement en second.',false,k);return;}
    const old=dict[first];if(old&&old.plus)delete old.plus;
    dict.splice(i,1);dict.splice(first,0,e);refocus={e,role:'star'};dmsg('« '+e.w+' » est maintenant le mot affiché.',false,k);commit();
  });
  del.addEventListener('click',()=>{
    const siblings=dict.filter(x=>keyOf(x.ids)===key).length;
    if(e.ids.length===1&&siblings===1){dmsg('Chaque fût garde au moins un mot.',true,k);return;}
    dict.splice(i,1);refocus={k};dmsg('« '+e.w+' » retiré.',false,k);commit();
  });
  const lw=el('label','fl');lw.append(el('span',null,'Mot'),w);
  const ls=el('label','fl fl-src');ls.append(el('span',null,'Origine (facultatif)'),s);
  row.append(lw,star,del,ls);
  return row;
}
const REF={
  poum:{txt:'Coup grave et plein, le temps fort de « poum-tchak ». Se dit aussi « toum ».',src:[['Usage français','poum-tchak'],['Cours de batterie','toum'],['Taiko','don'],['Beatbox','B']]},
  tchak:{txt:'Coup sec et brillant, le contretemps de « poum-tchak ».',src:[['Usage français','poum-tchak'],['Darbouka','tek'],['Tombak','bak'],['Beatbox','Pf']]},
  tim:{txt:'Le i rend le son plus aigu que dam et doum : le petit tom, en haut à gauche de la grosse caisse.',src:[['Voyelle aiguë','i'],['Darbouka','tek (aigu)']]},
  doum:{txt:'Le tom médium s\'écrit « dam » : un son rond entre le petit tom et le tom basse.',src:[['Taiko','don']]},
  toum:{txt:'Le tom basse s\'écrit « doum » : un son rond et grave, tout à droite.',src:[['Darbouka','dum'],['Tombak','tom']]},
  tss:{txt:'Bruit court et aigu du charleston fermé.',src:[['Beatbox','ts / tss']]},
  tchaa:{txt:'Un tss qui dure : le charleston ouvert.',src:[['Beatbox','tsss']]},
  psch:{txt:'Souffle large qui s\'éteint : la crash.',src:[['Beatbox','psh / kssh']]},
  ding:{txt:'Un son clair qui sonne longtemps : la ride, la grande cymbale à droite.',src:[['Cloche','ding'],['Nom de la cymbale','ride']]},
  pchi:{txt:'Une petite cymbale qui fait « pchi » et s\'éteint vite : la splash, au-dessus du charley.',src:[['Beatbox','pchi / tchi'],['Nom de la cymbale','splash']]}
};
function addSingle(id,wIn,sIn){
  const err=checkWord(dict,wIn.value,[id],-1);
  if(err){dmsg(err,true,id);return;}
  const word=wIn.value.trim().toLowerCase();
  dict.push({w:word,ids:[id],src:sIn.value.trim()});
  refocus={add:id};dmsg('« '+word+' » ajouté.',false,id);commit();
}
function renderDict(){
  const host=$('#dictDrums');host.innerHTML='';
  DRUMS.forEach(d=>{
    const r=REF[d.id];
    const det=el('details','ref');det.style.setProperty('--c','var(--c-'+d.id+')');
    det.open=openDet.has(d.id);
    det.addEventListener('toggle',()=>{if(det.open){openDet.add(d.id);fitAll(det);}else openDet.delete(d.id);});
    const count=dict.filter(e=>keyOf(e.ids)===d.id).length;
    const sum=el('summary');sum.dataset.k=d.id;
    sum.append(el('span','rw',W(d.id)),el('span','rn',d.name),el('span','rc',count+(count>1?' mots':' mot')));
    det.appendChild(sum);det.appendChild(el('p',null,r.txt));
    const ul=el('ul','src');
    r.src.forEach(pair=>{const li=el('li');li.append(el('span',null,pair[0]),el('b',null,pair[1]));ul.appendChild(li);});
    det.appendChild(ul);
    const list=el('div','ents');
    dict.forEach((e,i)=>{if(keyOf(e.ids)===d.id)list.appendChild(entryRow(e,i,false));});
    det.appendChild(list);
    const add=el('div','addrow');
    const wi=textInput('','Nouveau mot','Nouveau mot pour '+d.name,12);wi.dataset.add=d.id;
    const si=srcInput('','Origine du nouveau mot pour '+d.name+' (facultatif)');
    const ab=el('button','btn','Ajouter');ab.type='button';
    ab.setAttribute('aria-label','Ajouter le mot à '+d.name);
    ab.addEventListener('click',()=>addSingle(d.id,wi,si));
    wi.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addSingle(d.id,wi,si);}});
    add.append(wi,si,ab);det.appendChild(add);
    const box=el('p','msg dm');box.dataset.k=d.id;
    if(lastD&&lastD.key===d.id){box.textContent=lastD.text;if(lastD.err)box.classList.add('err');}
    det.appendChild(box);
    host.appendChild(det);
  });
  const ch=$('#dictCombos');ch.innerHTML='';
  const combos=dict.map((e,i)=>({e,i})).filter(x=>x.e.ids.length>1);
  combos.sort((a,b)=>IDS.indexOf(a.e.ids[0])-IDS.indexOf(b.e.ids[0])||a.e.ids.length-b.e.ids.length);
  combos.forEach(x=>ch.appendChild(entryRow(x.e,x.i,true)));
  if(!combos.length)ch.appendChild(el('p','hint','Aucune frappe simultanée nommée pour l\'instant.'));
  fitAll($('#dictDrums'));fitAll($('#dictCombos'));
  $('#comboCount').textContent=combos.length+(combos.length>1?' mots':' mot');
}
const comboSel=new Set();
const pickHost=$('#comboPick');
function renderPick(){
  pickHost.innerHTML='';
  DRUMS.forEach(d=>{
    const b=el('button','chip',W(d.id));b.type='button';
    b.setAttribute('aria-pressed',String(comboSel.has(d.id)));
    b.addEventListener('click',()=>{if(comboSel.has(d.id))comboSel.delete(d.id);else comboSel.add(d.id);renderPick();
      const again=[...pickHost.children][DRUMS.indexOf(d)];if(again)again.focus();});
    pickHost.appendChild(b);
  });
}
$('#comboAdd').addEventListener('click',()=>{
  const ids=IDS.filter(id=>comboSel.has(id));
  if(ids.length<2){dmsg('Choisis au moins deux fûts.',true,'combos');return;}
  const wi=$('#comboWord'),si=$('#comboSrc');
  const err=checkWord(dict,wi.value,ids,-1);
  if(err){dmsg(err,true,'combos');return;}
  const word=wi.value.trim().toLowerCase();
  dict.push({w:word,ids,src:si.value.trim()});
  wi.value='';si.value='';comboSel.clear();
  dmsg('« '+word+' » ajouté pour '+ids.map(W).join(' + ')+'.',false,'combos');commit();
});
$('#dictExport').addEventListener('click',()=>{
  const txt=JSON.stringify({app:'poum-tchak',wv:WORDS_V,entries:dict},null,1);
  $('#dictJson').value=txt;
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(()=>dmsg('Dictionnaire copié.',false,'tools'),()=>dmsg('Dictionnaire affiché, copie-le depuis la zone de texte.',false,'tools'));
  }else dmsg('Dictionnaire affiché, copie-le depuis la zone de texte.',false,'tools');
});
$('#dictImport').addEventListener('click',()=>{
  let raw=null;
  try{raw=JSON.parse($('#dictJson').value);}catch(e){dmsg('Ce texte n\'est pas un dictionnaire valide.',true,'tools');return;}
  let d=sanitizeDict(raw);
  if(d&&raw.wv!==WORDS_V)d=migrateWords(d);
  if(!d){dmsg('Aucun mot lisible dans ce texte.',true,'tools');return;}
  dict=d;dmsg('Dictionnaire chargé : '+d.length+' mots.',false,'tools');commit();
});
/* Le dictionnaire dans un fichier, comme la sauvegarde de progression. À l'ouverture, les mots du fichier
   s'ajoutent aux miens (rien n'est effacé) ; un mot déjà pris pour d'autres fûts est laissé de côté. */
$('#dictFileSave').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify({app:'poum-tchak',kind:'mots',v:1,date:new Date().toISOString(),entries:dict},null,1)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='poumtchak-mots-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  dmsg('Fichier prêt : '+dict.length+' mots. Envoie-le ou garde-le, puis « Ajouter depuis un fichier » sur l\'autre appareil.',false,'tools');
});
function dictMerge(d){
  let add=0;const skip=[];
  d.forEach(e=>{
    const i=dict.findIndex(x=>x.w===e.w);
    if(i<0){dict.push(e);add++;}
    else if(keyOf(dict[i].ids)!==keyOf(e.ids))skip.push(e.w);
  });
  return {add,skip};
}
async function dictFileRead(file){
  let o=null;
  try{o=JSON.parse(await file.text());}catch(e){}
  /* une sauvegarde complète de l'appli marche aussi : on y prend le dictionnaire */
  if(o&&o.data&&typeof o.data['poumtchak.v2']==='string'){try{o=JSON.parse(o.data['poumtchak.v2']);}catch(e){o=null;}}
  const d=o&&sanitizeDict(o);
  if(!d){dmsg('Ce fichier n\'est pas un dictionnaire de Poum Tchak.',true,'tools');return;}
  const r=dictMerge(d);
  dmsg((r.add?r.add+' mot'+(r.add>1?'s':'')+' ajouté'+(r.add>1?'s':''):'Aucun mot nouveau : tu les as déjà tous')+'.'+
    (r.skip.length?' Laissé'+(r.skip.length>1?'s':'')+' de côté (déjà pris pour d\'autres fûts) : '+r.skip.slice(0,6).join(', ')+(r.skip.length>6?'…':'')+'.':''),false,'tools');
  if(r.add)commit();
}
$('#dictFileLoad').addEventListener('click',()=>$('#dictFile').click());
$('#dictFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)dictFileRead(f);e.target.value='';});
let resetArmed=false;
$('#dictReset').addEventListener('click',()=>{
  const b=$('#dictReset');
  if(!resetArmed){resetArmed=true;b.textContent='Confirmer : tout remettre';setTimeout(()=>{resetArmed=false;b.textContent='Remettre l\'original';},4000);return;}
  resetArmed=false;b.textContent='Remettre l\'original';
  dict=defaultEntries();dmsg('Dictionnaire d\'origine rétabli.',false,'tools');commit();
});

/* ---------- Calibration du micro ---------- */
let cal={},calW=null,learnId=null,learnBuf=[],learnBands=[];
const calCount=()=>IDS.filter(id=>cal[id]).length;
const calOn=()=>calCount()>=2;
/* Les frappes se ressemblent toutes un peu : une attaque fait monter tout le spectre.
   On retire ce qu'elles ont en commun pour ne garder que ce qui les distingue. */
function calRecalc(){
  const ids=IDS.filter(i=>cal[i]);
  if(ids.length<2){calW=null;return;}
  const mu=new Float32Array(NB);
  ids.forEach(i=>{for(let k=0;k<NB;k++)mu[k]+=cal[i].v[k];});
  for(let k=0;k<NB;k++)mu[k]/=ids.length;
  const w={mu};
  ids.forEach(i=>{
    const v=new Float32Array(NB);
    for(let k=0;k<NB;k++)v[k]=cal[i].v[k]-mu[k];
    w[i]=normVec(v);
  });
  calW=w;
}
function whiten(vec){
  if(!calW)return vec;
  const v=new Float32Array(NB);
  for(let k=0;k<NB;k++)v[k]=vec[k]-calW.mu[k];
  return normVec(v);
}
const simTo=(q,id)=>calW&&calW[id]?cosSim(q,calW[id]):-2;
function cmsg(t,err){const e=$('#calMsg');e.textContent=(err?'Erreur : ':'')+t;e.className='msg'+(err?' err':'');}
function renderCal(){
  const host=$('#calPick');host.innerHTML='';
  DRUMS.forEach(d=>{
    const learning=learnId===d.id;
    const known=!!cal[d.id];
    const txt=W(d.id)+(learning?' · '+learnBuf.length+'/3':known?' · appris':'');
    const b=el('button','chip',txt);b.type='button';
    b.setAttribute('aria-pressed',String(learning));
    b.setAttribute('aria-label',txt+', '+d.name+' : '+(learning?'frappe encore, ou touche pour arrêter'
      :known?'déjà appris, touche pour recommencer':'touche puis frappe trois fois'));
    b.addEventListener('click',()=>startLearn(d.id));
    host.appendChild(b);
  });
  $('#calForget').disabled=!calCount();
}
async function startLearn(id){
  if(learnId===id){learnId=null;learnBuf=[];learnBands=[];renderCal();cmsg('Apprentissage arrêté.');return;}
  if(!state.live){
    await startLive();
    if(!state.live)return;
  }
  learnId=id;learnBuf=[];learnBands=[];renderCal();
  cmsg('Frappe '+DRUMS.find(d=>d.id===id).name.toLowerCase()+' trois fois.');
}
function domBand(g){
  if(!g.f)return g.bands&&g.bands.length?g.bands[0]:-1;
  let k=-1,best=0;
  g.bands.forEach(b=>{if(g.f[b]>best){best=g.f[b];k=b;}});
  return k;
}
function collectLearn(vec,bnd){
  learnBuf.push(Float32Array.from(vec));
  if(bnd>=0)learnBands.push(bnd);
  if(learnBuf.length<3){renderCal();cmsg(learnBuf.length+' frappe'+(learnBuf.length>1?'s':'')+' sur 3.');return;}
  const v=new Float32Array(NB);
  learnBuf.forEach(x=>{for(let i=0;i<NB;i++)v[i]+=x[i];});
  normVec(v);
  const votes=[0,0,0];
  learnBands.forEach(k=>{votes[k]++;});
  let band=-1;
  for(let k=0;k<3;k++)if(votes[k]>(band<0?0:votes[band]))band=k;
  if(band<0)band=bandOf(v);
  const id=learnId;
  cal[id]={v:Array.from(v),band};
  learnId=null;learnBuf=[];learnBands=[];calRecalc();saveStore();renderCal();
  const n=calCount();
  let close=null;
  IDS.forEach(o=>{if(o!==id&&cal[o]&&cal[o].band===cal[id].band&&cosSim(cal[id].v,cal[o].v)>0.85)close=o;});
  const name=DRUMS.find(d=>d.id===id).name;
  if(close)cmsg(name+' appris, mais son son est très proche de '+W(close)+' : l\'appli risque de les confondre.');
  else cmsg(name+' appris'+(n<2?'. Apprends-en un deuxième pour que la reconnaissance s\'en serve.':'. '+n+' fûts appris.'));
}
/* Avec la calibration, chaque frappe est nommée par le fût appris dont l'attaque
   ressemble le plus. Une frappe donne un seul fût : si deux fûts sont joués
   ensemble, c'est le plus fort qui est retenu. Sans ressemblance nette, on
   retombe sur les trois familles graves, médiums, aigus. */
function classify(rawVec,bands){
  const vec=whiten(rawVec);
  let best=null,bs=-2;
  IDS.forEach(id=>{if(cal[id]){const sc=simTo(vec,id);if(sc>bs){bs=sc;best=id;}}});
  if(best&&bs>=0.25)return [best];
  return bands.map(k=>BAND_IDS[k]).filter((x,i,a)=>a.indexOf(x)===i);
}
$('#calForget').addEventListener('click',()=>{
  cal={};calW=null;learnId=null;learnBuf=[];saveStore();renderCal();
  cmsg('Calibration oubliée, retour aux trois familles de sons.');
});

/* ---------- Écouter : résultat commun ---------- */
let res=null,octave=1;
const effBpm=r=>r.bpm*octave;
const listenMsg=$('#listenMsg');
function setListen(text,err){listenMsg.textContent=text&&err?'Erreur : '+text:text;listenMsg.className='msg'+(err?' err':'');}
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function showResult(){
  const r=$('#result');r.hidden=false;
  const has=res.bpm!=null;
  $('#resBpm').textContent=has?'≈ '+Math.round(effBpm(res))+' BPM':'Tempo introuvable';
  if(has)ssDone('ecoute');
  $('#octDown').disabled=!has;$('#octUp').disabled=!has;
  const q=!has?'Aucun pouls net':res.clarity>=0.25?'Pouls net':res.clarity>=0.12?'Pouls peu net, tempo approximatif':'Aucun pouls net';
  $('#resSub').textContent=res.from==='live'?q+' · en direct, mis à jour toutes les 2 secondes':q+' · extrait de '+fmt(res.startS)+' à '+fmt(res.startS+res.dur)+' · '+res.name;
  $('#keepTempo').disabled=!has||res.clarity<0.12;
  $('#applyRhythm').disabled=!res.grid;
  $('#songPlay').hidden=res.from!=='file';
  refreshTempoRead();
}
function shiftOctave(up){
  if(!res||res.bpm==null)return;
  octave=Math.max(0.25,Math.min(4,octave*(up?2:0.5)));
  showResult();
  if(state.live&&$('#follow').checked&&res.clarity>=0.25)setBpm(effBpm(res));
}
$('#octDown').addEventListener('click',()=>shiftOctave(false));
$('#octUp').addEventListener('click',()=>shiftOctave(true));
$('#keepTempo').addEventListener('click',()=>{if(res&&res.bpm!=null){setBpm(effBpm(res));setListen('Tempo réglé sur '+state.bpm+' BPM.');}});
$('#applyRhythm').addEventListener('click',()=>{
  if(!res||!res.grid)return;
  stop();state.meter='44';state.swing=false;
  oneBar(copyGrid(res.grid));state.pattern=null;
  setBpm(effBpm(res));renderAll();
  setListen('Rythme appliqué sur 16 pas, à '+state.bpm+' BPM. C\'est une lecture approchée : corrige dans la grille.');
});

/* ---------- Écouter un fichier ---------- */
let song=null;
async function bandEnvelope(seg,chain,sr){
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(1,seg.length,sr);
  const s=oc.createBufferSource();s.buffer=seg;
  let node=s;
  chain.forEach(([type,f,q])=>{const b=oc.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;node.connect(b);node=b;});
  node.connect(oc.destination);s.start();
  const r=await oc.startRendering();
  const d=r.getChannelData(0);const hop=512;const n=Math.floor(d.length/hop);
  const e=new Float32Array(n);
  for(let i=0;i<n;i++){let sum=0;for(let j=0;j<hop;j++){const v=d[i*hop+j];sum+=v*v;}e[i]=Math.sqrt(sum/hop);}
  return e;
}
async function analyze(file){
  stop();stopSong();stopLive();
  $('#result').hidden=true;song=null;res=null;octave=1;
  setListen('Analyse en cours…');
  let ac;
  try{ac=ensureAudio();}catch(e){setListen('Le son n\'est pas disponible sur cet appareil.',true);return;}
  let buf;
  try{buf=await ac.decodeAudioData(await file.arrayBuffer());}
  catch(e){setListen('Ce fichier ne peut pas être lu. Essaie un mp3, wav ou m4a.',true);return;}
  try{
    const sr=buf.sampleRate;
    const startS=Math.min(2,buf.duration*0.05);
    const dur=Math.min(45,buf.duration-startS);
    if(dur<6){setListen('Le morceau est trop court pour trouver un pouls.',true);return;}
    const len=Math.floor(dur*sr),off=Math.floor(startS*sr);
    const seg=ac.createBuffer(1,len,sr);const out=seg.getChannelData(0);
    for(let c=0;c<buf.numberOfChannels;c++){
      const ch=buf.getChannelData(c);
      for(let i=0;i<len;i++)out[i]+=ch[off+i]/buf.numberOfChannels;
    }
    const env={
      low:await bandEnvelope(seg,[['lowpass',140,0.7]],sr),
      mid:await bandEnvelope(seg,[['highpass',250,0.7],['lowpass',4000,0.7]],sr),
      high:await bandEnvelope(seg,[['highpass',7000,0.7]],sr)
    };
    const fl={low:flux(env.low),mid:flux(env.mid),high:flux(env.high)};
    const ons={low:pickOnsets(fl.low,5),mid:pickOnsets(fl.mid,5),high:pickOnsets(fl.high,4)};
    const n=fl.low.length;const tot=new Float32Array(n);
    for(let i=0;i<n;i++)tot[i]=fl.low[i]+0.8*fl.mid[i]+0.4*fl.high[i];
    const hopS=512/sr;
    const tempo=estimateTempo(tot,hopS);
    let grid=null,bpm=null,clarity=0;
    if(tempo){
      bpm=tempo.bpm;clarity=tempo.clarity;
      if(clarity>=0.12){
        const phase=findPhase(tot,fl.low,tempo.lag);
        grid=extractRhythm(ons,tempo.lag,phase,n);
      }
    }
    const names={low:'poum',mid:'tchak',high:'tss'};
    const raw=[];
    ['low','mid','high'].forEach(k=>ons[k].forEach(i=>raw.push({t:i*hopS,id:names[k]})));
    raw.sort((a,b)=>a.t-b.t);
    const events=[];
    raw.forEach(e=>{
      const g=events[events.length-1];
      if(g&&e.t-g.t<=0.05){if(!g.ids.includes(e.id))g.ids.push(e.id);}
      else events.push({t:e.t,ids:[e.id]});
    });
    song={buf,startS,dur,events,src:null,t0:0,i:0,raf:0};
    res={from:'file',name:file.name,startS,dur,bpm,clarity,grid};
    showResult();updateSongButton();
    setListen('');
  }catch(e){setListen('L\'analyse a échoué. Essaie un autre fichier.',true);}
}
function updateSongButton(){$('#songPlay').textContent=state.song?'Arrêter l\'extrait':'Écouter l\'extrait';}
function playSong(){
  if(!song)return;
  stop();stopSong();stopLive();ensureAudio();
  const src=ctx.createBufferSource();src.buffer=song.buf;src.connect(ctx.destination);
  song.t0=ctx.currentTime+0.05;song.i=0;song.src=src;
  src.start(song.t0,song.startS,song.dur);
  src.onended=()=>{if(song&&song.src===src)stopSong();};
  state.song=true;updateSongButton();
  song.raf=requestAnimationFrame(songFrame);
}
function songFrame(){
  if(!song||!state.song)return;
  const t=ctx.currentTime-song.t0;
  while(song.i<song.events.length&&song.events[song.i].t<=t){flash(song.events[song.i].ids);song.i++;}
  song.raf=requestAnimationFrame(songFrame);
}
function stopSong(){
  if(!state.song)return;
  state.song=false;
  if(song){try{song.src.stop();}catch(e){}cancelAnimationFrame(song.raf);song.src=null;}
  updateSongButton();
}
$('#file').addEventListener('change',e=>{
  const f=e.target.files&&e.target.files[0];
  if(f)analyze(f);
  e.target.value='';
});
$('#songPlay').addEventListener('click',()=>{state.song?stopSong():playSong();});

/* ---------- Écouter en direct (micro) ---------- */
const HOP=512;
let live=null;
const BAND_IDS=['poum','tchak','tss'];
const BAND_KEYS=['low','mid','high'];
function updateLiveButton(){
  const b=$('#liveBtn');
  b.setAttribute('aria-pressed',String(state.live));
  b.textContent=state.live?'Arrêter l\'écoute':'Écouter';
  $('#lv').hidden=!state.live;
  $('#followRow').hidden=!state.live;
  updateDrillUI();
}
async function startLive(){
  if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){
    setListen('Le micro n\'est pas disponible ici. Ouvre la page en https dans un navigateur récent.',true);return;
  }
  stop();stopSong();ensureAudio();
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  }catch(e){
    setListen('Micro refusé ou introuvable. Autorise-le dans le navigateur puis réessaie.',true);return;
  }
  const src=ctx.createMediaStreamSource(stream);
  const mono=ctx.createGain();mono.channelCount=1;mono.channelCountMode='explicit';
  src.connect(mono);
  const merger=ctx.createChannelMerger(3);
  const chains=[[['lowpass',140]],[['highpass',250],['lowpass',4000]],[['highpass',7000]]];
  const nodes=[];
  chains.forEach((chain,k)=>{
    let node=mono;
    chain.forEach(([type,f])=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=0.7;node.connect(b);node=b;nodes.push(b);});
    node.connect(merger,0,k);
  });
  const an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=0;mono.connect(an);
  const proc=ctx.createScriptProcessor(HOP,3,1);
  proc.channelCount=3;proc.channelCountMode='explicit';proc.channelInterpretation='discrete';
  const mute=ctx.createGain();mute.gain.value=0;
  merger.connect(proc);proc.connect(mute);mute.connect(ctx.destination);
  const evD={};IDS.forEach(id=>{evD[id]=[];});
  live={on:true,stream,src,mono,merger,proc,mute,nodes,an,n:0,base:0,
    fbuf:new Float32Array(an.frequencyBinCount),edges:bandEdges(ctx.sampleRate,an.frequencyBinCount),ring:new Array(RING),
    prev:[0,0,0],d1:[0,0,0],d2:[0,0,0],m:[0,0,0],last:[-99,-99,-99],
    tot:[],low:[],ev:[[],[],[]],evD,grp:null,lv:[0,0,0],timer:0,raf:0,tH:new Float64Array(RING),pk:0};
  proc.onaudioprocess=liveProcess;
  live.timer=setInterval(liveAnalyze,2000);
  live.raf=requestAnimationFrame(liveLevels);
  state.live=true;keepAwake(true);updateLiveButton();
  res=null;octave=1;$('#result').hidden=true;
  setListen('Écoute en cours. Joue ou lance de la musique près du micro, il faut environ 6 secondes pour estimer le tempo.');
}
/* Une frappe peut déborder sur les bandes voisines. On ne garde que les bandes
   dont l'attaque fait au moins 35 % de la plus forte. */
function strongBands(g){
  if(!g.f)return g.bands;
  let mx=0;g.bands.forEach(k=>{if(g.f[k]>mx)mx=g.f[k];});
  const keep=g.bands.filter(k=>g.f[k]>=0.35*mx);
  return keep.length?keep:g.bands;
}
function flushGroup(){
  const L=live;if(!L||!L.grp)return;
  const g=L.grp;L.grp=null;
  const vec=attackVec(L.ring,g.h0,L.n-1);
  const bands=strongBands(g);
  if(vec&&learnId){collectLearn(vec,domBand(g));}
  const ids=(vec&&calOn())?classify(vec,bands):bands.map(k=>BAND_IDS[k]).filter((x,i,a)=>a.indexOf(x)===i);
  ids.forEach(id=>{if(L.evD[id])L.evD[id].push(g.h0);});
  flash(ids);
  if(kvMic||gmMic)micHits(ids,L.tH[g.h0%RING],Math.max(g.f[0],g.f[1],g.f[2]));
}
function liveProcess(e){
  const L=live;if(!L||!L.on)return;
  const n=L.n++;
  /* L'heure (horloge audio) du début de ce bloc de son : sert à dater les coups entendus. */
  L.tH[n%RING]=ctx.currentTime-HOP/ctx.sampleRate;
  try{L.an.getFloatFrequencyData(L.fbuf);L.ring[n%RING]=bandRaw(L.fbuf,L.edges);}catch(err){}
  const w=[1,0.8,0.4];
  let totF=0,lowF=0;
  for(let k=0;k<3;k++){
    const x=e.inputBuffer.getChannelData(k);
    let sum=0;for(let i=0;i<x.length;i++)sum+=x[i]*x[i];
    const rms=Math.sqrt(sum/x.length);
    L.lv[k]=Math.min(1,Math.log1p(100*rms)/3);
    const c=Math.log1p(100*rms);
    const d=Math.max(0,c-L.prev[k]);L.prev[k]=c;
    const cand=L.d1[k];
    const thr=Math.max(0.12,L.m[k]*2.2);
    if(cand>thr&&cand>=L.d2[k]&&cand>d&&(n-1)-L.last[k]>=(k===2?4:5)){
      L.last[k]=n-1;L.ev[k].push(n-1);
      if(!L.grp||(n-1)-L.grp.h0>5){flushGroup();L.grp={h0:n-1,ids:[],bands:[],f:[0,0,0]};}
      if(cand>L.grp.f[k])L.grp.f[k]=cand;
      if(!L.grp.ids.includes(BAND_IDS[k])){L.grp.ids.push(BAND_IDS[k]);L.grp.bands.push(k);}
    }
    L.m[k]=0.97*L.m[k]+0.03*d;
    L.d2[k]=L.d1[k];L.d1[k]=d;
    totF+=w[k]*d;if(k===0)lowF=d;
  }
  L.tot.push(totF);L.low.push(lowF);
  if(L.grp&&n-L.grp.h0>5)flushGroup();
  if(L.tot.length>3000){
    L.tot.splice(0,1500);L.low.splice(0,1500);L.base+=1500;
    for(let k=0;k<3;k++)L.ev[k]=L.ev[k].filter(h=>h>=L.base);
    IDS.forEach(id=>{L.evD[id]=L.evD[id].filter(h=>h>=L.base);});
  }
}
function liveLevels(){
  const L=live;if(!L||!L.on)return;
  $('#lvLow').style.width=Math.round(L.lv[0]*100)+'%';
  $('#lvMid').style.width=Math.round(L.lv[1]*100)+'%';
  $('#lvHigh').style.width=Math.round(L.lv[2]*100)+'%';
  L.raf=requestAnimationFrame(liveLevels);
}
function liveAnalyze(){
  const L=live;if(!L||!L.on)return;
  const have=L.tot.length,need=500;
  const hopS=HOP/ctx.sampleRate;
  if(have<need){
    setListen('Écoute en cours, encore '+Math.ceil((need-have)*hopS)+' s pour estimer le tempo.');
    if(kvMic)hear('J\'écoute… tempo dans '+Math.ceil((need-have)*hopS)+' s');
    if(drill==='mic')$('#drillMsg').textContent='Micro allumé, joue la mesure en boucle : résultat dans '+Math.ceil((need-have)*hopS)+' s.';
    return;
  }
  const Wn=Math.min(have,1300),off=have-Wn,absStart=L.base+off;
  const tot=Float32Array.from(L.tot.slice(off)),low=Float32Array.from(L.low.slice(off));
  const tempo=estimateTempo(tot,hopS);
  let bpm=null,clarity=0,grid=null;
  if(tempo){
    bpm=tempo.bpm;clarity=tempo.clarity;
    if(clarity>=0.12){
      const phase=findPhase(tot,low,tempo.lag);
      if(calOn()){
        const byId={};IDS.forEach(id=>{byId[id]=L.evD[id].map(h=>h-absStart).filter(r=>r>=0&&r<Wn);});
        grid=extractGrid(byId,tempo.lag,phase,Wn);
      }else{
        const ons={low:[],mid:[],high:[]};
        BAND_KEYS.forEach((k,ki)=>L.ev[ki].forEach(h=>{const r=h-absStart;if(r>=0&&r<Wn)ons[k].push(r);}));
        grid=extractRhythm(ons,tempo.lag,phase,Wn);
      }
    }
  }
  res={from:'live',bpm,clarity,grid};
  showResult();setListen('');
  if(kvMic)showHeard();
  if(drill==='mic')scoreTap(grid);
  if(bpm!=null&&clarity>=0.25&&$('#follow').checked)setBpm(effBpm(res));
}
function stopLive(){
  const L=live;if(!L)return;
  res=res&&res.from==='live'?null:res;if(!res)$('#result').hidden=true;
  L.on=false;flushGroup();
  clearInterval(L.timer);cancelAnimationFrame(L.raf);
  try{L.proc.onaudioprocess=null;L.proc.disconnect();L.merger.disconnect();L.an.disconnect();L.mono.disconnect();L.src.disconnect();L.mute.disconnect();L.nodes.forEach(n=>n.disconnect());}catch(e){}
  if(learnId){learnId=null;learnBuf=[];learnBands=[];renderCal();}
  L.stream.getTracks().forEach(t=>t.stop());
  live=null;state.live=false;if(!state.playing)keepAwake(false);updateLiveButton();
  if(kvMic){kvMic=false;kvMicStarted=false;micUI();}
}
$('#liveBtn').addEventListener('click',()=>{
  if(state.live){stopLive();setListen('Écoute arrêtée.');}
  else startLive();
});

document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();stopSong();stopLive();}});

/* ---------- Démarrage ---------- */
const restored=loadStore();
/* On ouvre toujours sur l'accueil, sauf si l'adresse demande une page précise. */
state.tab='accueil';
{const q=new URLSearchParams(location.search).get('rubrique');if(q&&TABS.includes(q))state.tab=q;}
{const h=location.hash.slice(1);showTab(TAB_NAMES.includes(h)?h:state.tab);}
tabHist=true;
/* le numéro de version, visible sur l'accueil et dans Réglages, pour savoir quelle version on teste */
function verShow(){
  const base='Version '+APP_V+' du '+APP_DATE;
  const put=t=>document.querySelectorAll('[data-ver]').forEach(e=>{e.textContent=t;});put(base);
  try{if(window.caches)caches.keys().then(K=>{const v=K.map(k=>(/^poum-tchak-v(\d+)$/.exec(k)||[])[1]).filter(Boolean).map(Number);if(!v.length)return;const c=Math.max(...v);put(base+(c===APP_V?' · hors ligne à jour':' · hors ligne : version '+c+' (recharge la page pour finir la mise à jour)'));}).catch(()=>{});}catch(e){}
}
verShow();
/* une leçon interrompue par un rechargement : on propose de la reprendre */
setTimeout(pcLiveOffer,300);
window.addEventListener('hashchange',()=>{
  const h=location.hash.slice(1);if(!TAB_NAMES.includes(h))return;
  /* « Précédent » pendant une partie : pause, on reste sur la partie (rien n'est perdu) */
  if(gm.on&&!gm.vr){gmPause(true);try{history.pushState(null,'','#'+state.tab);}catch(e){}return;}
  if(!$('#mnRes').hidden)sheetClose();
  if(!$('#fsBox').hidden)fsClose(true);
  if(h!==state.tab)showTab(h);
});
$('#solfWhat').addEventListener('click',()=>{showTab('mots');$('#h-solf').scrollIntoView();});
/* Mode simple : un attribut sur <html> que le CSS lit (clé poumtchak.simple). */
{
  const KEY='poumtchak.simple';
  const set=on=>{
    document.documentElement.toggleAttribute('data-simple',on);$('#rgSimple').setAttribute('aria-pressed',String(on));
    try{localStorage.setItem(KEY,on?'1':'0');}catch(e){}
    if(on&&['mains','pratique','mots','rythme','ecoute'].includes(state.tab))showTab('accueil');
  };
  let on=false;try{on=localStorage.getItem(KEY)==='1';}catch(e){}
  document.documentElement.toggleAttribute('data-simple',on);$('#rgSimple').setAttribute('aria-pressed',String(on));
  $('#rgSimple').addEventListener('click',()=>set(!document.documentElement.hasAttribute('data-simple')));
}
/* La première visite : dire ce qu'est l'appli et par où commencer. */
{
  let seen=false;try{seen=!!localStorage.getItem('poumtchak.bienvenue');}catch(e){}
  const done=()=>{$('#welcome').hidden=true;try{localStorage.setItem('poumtchak.bienvenue','1');}catch(e){}};
  $('#welcome').hidden=seen;
  $('#welcomeNo').addEventListener('click',done);
  $('#welcomeGo').addEventListener('click',()=>{done();j5Start();});
  $('#rgHello').addEventListener('click',()=>{try{localStorage.removeItem('poumtchak.bienvenue');}catch(e){}$('#welcome').hidden=false;showTab('accueil');});
}
/* ===== La séance du jour : un fil rouge qui passe par tous les écrans ======================
   Accueil → (la 1re fois : Réglages) → Mains (échauffement) → Exercice du prof (ou rythme du jour)
   → Parcours (la leçon) → Mots (comprendre) → Rythme (créer) → Pratique (le rejouer)
   → Écoute (le taper au micro) → Jeux (pour finir) → bilan. 5, 10, 15 ou 20 minutes :
   plus c'est court, moins il y a d'étapes. Les cinq minutes vont à l'essentiel : échauffement,
   exercice conseillé par le prof, puis un jeu.
   Chaque étape s'annonce (une carte), se valide toute seule quand c'est fait, et chaque écran de fin
   propose « Continuer ma séance ». */
var ssReady=false;
const SS_KEY='poumtchak.seance';
const SS={
  setup:{tab:'reglages',ico:'🔊',t:'Ton instrument',d:'Choisis le son qui te plaît. Tu as une batterie électronique ? Branche-la ici. Sinon, ton téléphone suffit. Puis « C\'est bon ».',manual:true},
  mains:{tab:'mains',ico:'🖐',t:'Échauffement',d:'4 mesures pour réveiller les mains : gauche et droite ensemble, un coup sur chaque temps. Pas envie ? « Passer » en haut à droite.'},
  parcours:{tab:'parcours',ico:'🚩',t:'La leçon du jour'},
  mots:{tab:'mots',ico:'Aa',t:'Comprendre',d:'L\'appli te dit un rythme en « poum » et « tchak » : coche ce que tu jouerais, puis Vérifier. 2 justes et c\'est bon.'},
  rythme:{tab:'rythme',ico:'✏️',t:'Créer',d:'Voici le rythme du jour. Touche une ou deux cases pour le rendre à toi, puis écoute-le avec ▶.'},
  pratique:{tab:'pratique',ico:'🎯',t:'Rejouer ton rythme',d:'L\'appli joue ton rythme une fois, puis c\'est à toi : tape-le sur les pads. Appuie sur ▶ pour commencer.'},
  ecoute:{tab:'ecoute',ico:'👂',t:'Écouter',d:'Le micro s\'allume : tape le rythme du jour sur une table ou un coussin, l\'appli trouve ton tempo.'},
  jeux:{tab:'jeux',ico:'🎮',t:'Jouer',d:'Pour finir, un jeu sur le rythme du jour. Tu peux choisir une autre musique, puis Jouer.'},
  prof:{tab:'jeux',ico:'👨‍🏫',get t(){return exoSaved().length?'Exercice du prof':'Le rythme du jour';},get d(){const e=j5Exo();return e?'Ton exercice « '+e.name+' » en boucle. Commence doucement, puis répète-le jusqu\'à ce qu\'il reste régulier.':'Pas encore d\'exercice enregistré : voici le rythme du jour à jouer en boucle.';}},
  chant:{tab:'jeux',ico:'🎵',t:'Un chant en boucle'},
  defi:{tab:'jeux',ico:'🏁',t:'Défi du jour'}
};
const SS_PLANS={5:['mains','prof','jeux'],10:['mains','prof','parcours','jeux'],15:['mains','prof','parcours','pratique','jeux'],20:['mains','prof','parcours','mots','rythme','pratique','ecoute','jeux']};
const SS_DISCOVER=['mots','rythme','ecoute'];
let ss={day:'',dur:5,keys:null,done:[],i:0,on:false,fin:false,setup:false};
try{Object.assign(ss,JSON.parse(localStorage.getItem(SS_KEY)||'{}'));}catch(e){}
function ssSave(){try{localStorage.setItem(SS_KEY,JSON.stringify(ss));}catch(e){}}
function ssToday(){if(ss.day!==serDay()){ss.day=serDay();ss.keys=null;ss.done=[];ss.i=0;ss.on=false;ss.fin=false;ss.paid=false;ss.prev=null;ss.best=null;ssSave();}return ss;}
/* le rythme du jour : celui des jeux du chapitre en cours (ou du dernier chapitre qui en a) */
function ssRh(){
  const ch=pcStep(pc.cur).ch;
  for(let c=ch;c>=0;c--){const j=PC_STEPS.find(x=>x.ch===c&&x.type==='jeu');if(j)return j.rh;}
  return 'rock';
}
function ssPlan(dur){
  const d=Math.floor(Date.now()/864e5);
  const k=(SS_PLANS[dur]||SS_PLANS[5]).map(x=>x==='*'?SS_DISCOVER[d%SS_DISCOVER.length]:x);
  return ss.setup?k:['setup'].concat(k);
}
const ssCur=()=>ss.on&&ss.keys&&!ss.fin?ss.keys[ss.i]:null;
function ssStart(dur){
  ssToday();
  if(dur)ss.dur=dur;
  if(!ss.keys||ss.fin||ss.quick){ss.quick=false;ss.res=[];ss.keys=ssPlan(ss.dur);ss.done=ss.keys.map(()=>false);ss.i=0;ss.fin=false;ss.paid=false;ss.prev=null;}
  ss.on=true;ssSave();ssGo(ss.i);
}
function ssStepTxt(k){
  if(k==='parcours'){const st=pcStep(pc.cur);return pcTitle(st)+'. '+st.tip;}
  return SS[k].d;
}
/* la carte qui annonce l'étape, puis l'écran qui va avec */
function ssGo(i){
  ssUnprev(i);ss.i=i;ssSave();const k=ss.keys[i],S=SS[k];
  if(ss.quick){j5Keep();ssRender();j5Act(k);return;}
  showTab(S.tab);ssRender();
  sheetOpen('<div class="ss-intro"><div class="ss-dots-big" id="ssIntroDots" role="group" aria-label="Les étapes : touche-en une pour la jouer">'+ssDotsHtml(null,null,null,true)+'</div>'
    +'<div class="pr-sec pc-masc"><span class="pc-tchaki" aria-hidden="true">'+PC_TCHAKI+'</span><div><p class="ss-k">Étape '+(i+1)+' sur '+ss.keys.length+'</p><h3>'+S.ico+' '+S.t+'</h3></div></div>'
    +'<p class="pr-txt" id="ssIntroTxt"></p><div class="row pr-btns"><button type="button" class="btn" id="ssIntroGo">C\'est parti !</button><button type="button" class="btn ghost" id="ssIntroSkip">Passer cette étape</button></div></div>');
  $('#ssIntroTxt').textContent=ssStepTxt(k);
  $('#ssIntroGo').addEventListener('click',()=>{sheetClose();ssAct(k);});
  $('#ssIntroSkip').addEventListener('click',()=>{sheetClose();ssNext(true);});
  $('#ssIntroDots').addEventListener('click',e=>{const b=e.target.closest('[data-j]');if(!b)return;const j=+b.dataset.j;if(j===ss.i&&ss.done[j]!==true)return;sheetClose();ssReplay(j);});
}
function ssAct(k){
  if(k==='mains'){mn.walk=false;$('#mnWalk').checked=false;mn.mode='ensemble';mn.sel={l:1,r:1};mn.ssLim=4;mnRender();withCalib(mnSrc(),mnPlay);}
  else if(k==='parcours')pcStart(pc.cur);
  else if(k==='mots')trNew();
  else if(k==='rythme'){const p=PATTERNS.find(x=>x.id===ssRh());if(p)applyPattern(p);}
  else if(k==='pratique')$('#chalBtn').click();
  else if(k==='ecoute'){if(!state.live)$('#liveBtn').click();}
  else if(k==='prof'){const e=j5Exo();gm.game='couloirs';gm.rh=e?'exo:'+e.name:ssRh();gm.pl=null;gmRender();}
  else if(k==='jeux'){gm.game='couloirs';gm.rh=ssRh();gm.pl=null;gmRender();}
}
/* Rejouer une étape déjà faite (ou passée) : on la touche dans la barre ou sur la carte de l'accueil.
   Si on la quitte sans la refaire, elle garde son état d'avant. */
function ssUnprev(keep){
  const p=ss.prev;if(!p||p.j===keep)return;
  if(!ss.done[p.j])ss.done[p.j]=p.v;
  ss.prev=null;
}
function ssReplay(j){
  if(!ss.keys||j<0||j>=ss.keys.length)return;
  ss.fin=false;ss.on=true;
  if(ss.done[j]){ssUnprev(j);ss.prev={j,v:ss.done[j]};ss.done[j]=false;}
  ssGo(j);
}
/* une étape est faite : la barre passe au vert, et l'écran de fin ouvert propose la suite */
function ssDone(k,bad){
  if(ssCur()!==k||ss.done[ss.i])return;
  if(!bad){ss.done[ss.i]=true;ss.prev=null;}
  ssSave();ssRender();if(!bad)pcChime('ok');
  setTimeout(()=>{
    const box=$('#mnRes');if(box.hidden||box.querySelector('#ssCont'))return;
    if(box.querySelector('.pc-end.ok:not(.pc-end-like)'))return; /* le « Continuer » du parcours mène déjà à la suite */
    const host=box.querySelector('.pr-btns')||box.querySelector('.pr-in');if(!host)return;
    if(ss.quick){j5Btns(host);return;}
    if(bad)return;
    const b=document.createElement('button');b.type='button';b.className='btn ss-cont';b.id='ssCont';b.textContent='Continuer ma séance ›';
    b.addEventListener('click',()=>{sheetClose();ssNext();});host.prepend(b);
  },80);
}
/* étape suivante (ou bilan) ; renvoie false hors séance */
function ssNext(skip){
  if(!ssCur())return false;
  if(skip===true){if(ss.prev&&ss.prev.j===ss.i){ss.done[ss.i]=ss.prev.v;ss.prev=null;}if(!ss.done[ss.i])ss.done[ss.i]='skip';}
  else if(!ss.done[ss.i]){if(j5On()&&ss.res&&ss.res[ss.i])ss.done[ss.i]='skip';else return false;}
  let n=ss.done.findIndex((d,j)=>!d&&j>ss.i);
  if(n<0)n=ss.done.findIndex(d=>!d);
  if(n<0){ssFinish();return true;}
  ssGo(n);return true;
}
function ssFinish(){
  if(ss.quick){j5Finish();return;}
  ss.fin=true;ss.on=false;ssSave();
  /* le bonus ne se gagne qu'une fois par séance, même si on y revient pour rejouer une étape */
  const n=ss.done.filter(d=>d===true).length,paid=!!ss.paid,w=paid?{streak:ser.streak}:serAdd(20);ss.paid=true;ssSave();
  /* la meilleure séance du jour est gardée : en refaire une moins complète ne l'efface pas */
  const b=ss.best,better=!b||n>b.n;
  if(better)ss.best={n,of:ss.keys.length,keys:ss.keys.slice(),done:ss.done.slice()},ssSave();
  if(ss.keys.includes('setup'))ss.setup=true,ssSave();
  if(state.tab!=='accueil')showTab('accueil');
  ssRender();
  sheetOpen('<div class="pc-end ok"><div class="pc-end-top"><span class="pc-tchaki big" aria-hidden="true">'+PC_TCHAKI+'</span><h3>Séance terminée !</h3>'
    +'<p class="ss-dots-big" aria-hidden="true">'+ssDotsHtml()+'</p><p class="tip">'+(n===ss.keys.length?'Tout fait, bravo ! À demain pour la suite.':'Belle séance. À demain !')+(!better?' Ta meilleure séance du jour reste gardée : '+b.n+'/'+b.of+' étapes.':'')+'</p></div>'
    +'<div class="pc-end-tiles"><div class="t-ok"><small>Étapes</small><b>✓ '+n+'/'+ss.keys.length+'</b></div><div class="t-xp"><small>Bonus</small><b>⭐ '+(paid?'déjà gagné':'+20')+'</b></div><div class="t-fire"><small>Série</small><b>🔥 '+w.streak+' jour'+(w.streak>1?'s':'')+'</b></div></div>'
    +'<div class="pr-btns pc-end-btns"><button type="button" class="btn" id="ssBye">À demain !</button></div></div>');
  gmConfetti(3);pcChime('ok');
  $('#ssBye').addEventListener('click',sheetClose);
}
function ssStop(){ssUnprev();ss.on=false;ssSave();j5Restore();ssRender();}
/* ===== Jouer 5 minutes : la séance quotidienne en un appui ======================================
   Échauffement facile (gagné dans les 30 premières secondes), un exercice du prof (à tour de rôle),
   un passage de chant en boucle (ralenti puis remonté), et un mini-défi à la mesure du niveau.
   Pas de carte entre les étapes : chaque bilan propose la suite, ou de recommencer plus lentement.
   Le casque d'abord : si l'appareil a la VR, le même bouton y entre et la séance démarre toute seule. */
const J5_KEY='poumtchak.j5';
let j5S={days:[],last:{},exo:{}};try{const o=JSON.parse(localStorage.getItem(J5_KEY)||'null');if(o&&typeof o==='object')j5S=Object.assign(j5S,o);}catch(e){}
let j5Prev=null;
function j5Save(){try{localStorage.setItem(J5_KEY,JSON.stringify(j5S));}catch(e){}}
const J5_PLAN=['mains','prof','chant','defi'],J5_DEFI=80;
/* l'exercice du prof du jour : celui joué il y a le plus longtemps (un défi d'Alexis pas encore réussi passe devant) */
function j5Exo(){
  const L=exoSaved();if(!L.length)return null;
  const D=defiAll(),pend=e=>{const d=D[e.name];return d&&d.s&&!(d.me&&d.me.s>=d.s);};
  return L.slice().sort((a,b)=>(pend(b)-pend(a))||((j5S.exo[a.name]||0)-(j5S.exo[b.name]||0)))[0];
}
/* le passage du chant : le plus faible déjà joué, sinon les 8 premières mesures */
function j5Song(){
  const h=acPick();if(!h||!h.song)return null;
  const st=h.st,s=h.song,loop=st.a!=null&&st.played?{i:st.a,j:st.z+1}:{i:0,j:8};
  return {id:h.id,song:s,t:s.free?s.free.title:s.title,loop,k:h.k};
}
function j5StepT(k){
  if(k==='prof'){const e=j5Exo();return e?'Exercice « '+e.name+' »':'Le rythme du jour';}
  if(k==='chant'){const c=j5Song();return c?'« '+c.t+' » en boucle':'Un chant';}
  if(k==='defi'){const g=pgOf('ss:defi');return 'Défi : '+J5_DEFI+' % à '+g.bpm+' BPM';}
  return 'Échauffement';
}
function j5On(){return !!(ss.quick&&ssCur());}
/* garder les réglages de jeu et le tempo : la séance ne les change pas pour la suite */
function j5Keep(){if(!j5Prev)j5Prev={game:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,pl:gm.pl,bpmG:state.bpm,sel:{...mn.sel},mode:mn.mode};}
function j5Restore(){
  const p=j5Prev;if(!p)return;j5Prev=null;
  Object.assign(gm,{game:p.game,rh:p.rh,lvl:p.lvl,bpm:p.bpm,pl:p.pl});gm.pgId=null;gm.fixRate=0;gm.j5=null;gmSave();
  if(state.bpm!==p.bpmG)setBpm(p.bpmG);mn.sel=p.sel;mn.mode=p.mode;
  try{gmRender();mnRender();}catch(e){}
}
function j5Start(){
  ensureAudio();ssToday();
  /* VR d'abord : sur le casque, le même bouton y entre et lance la séance de 5 minutes */
  if(!$('#gmVR').hidden&&(!navigator.webdriver||vrPreview)){j5Vr();return;}
  if(!(ss.quick&&ss.keys&&!ss.fin)){ss.quick=true;ss.keys=J5_PLAN.slice();ss.done=ss.keys.map(()=>false);ss.i=0;ss.fin=false;ss.prev=null;ss.res=[];ss.slow={};}
  ss.on=true;ssSave();j5Keep();ssGo(ss.i);
}
async function j5Vr(){
  try{const m=vrMod||await vrLoad();await m.enter(vrApi,{preview:vrPreview,autostart:'ss5'});}
  catch(e){prToastTxt('Impossible d\'entrer en VR : la séance se joue ici.');$('#gmVR').hidden=true;j5Start();}
}
/* lance l'étape tout de suite (le petit mot en haut suffit) */
function j5Act(k){
  const i=ss.i,f=(ss.slow&&ss.slow[i])||1;gm.j5=null;gm.pgId=null;gm.fixRate=0;gm.pl=null;
  prToastTxt('Étape '+(i+1)+' sur '+ss.keys.length+' · '+j5StepT(k)+(f<1?' · plus lent':''));
  if(k==='mains'){
    const g=pgOf('ss:mains');setBpm(Math.round(g.bpm*f));mn.pgJ5=true;
    mn.walk=false;$('#mnWalk').checked=false;mn.mode='ensemble';mn.sel={l:1,r:1};mn.ssLim=4;showTab('mains');mnRender();withCalib(mnSrc(),mnPlay);return;
  }
  showTab('jeux');
  if(gm.game==='ecoute'||gm.game==='vr'||k!=='chant')gm.game='couloirs';
  if(k==='prof'){
    const e=j5Exo();
    if(e){const g=pgOf('exo:'+e.name,e.name,60,100);gm.rh='exo:'+e.name;gm.bpm=Math.max(40,Math.round(g.bpm*f));gm.pgId='exo:'+e.name;j5S.exo[e.name]=Date.now();j5Save();}
    else{const g=pgOf('ss:rythme','Le rythme du jour',70,110),j=ssVrOf('jeu');gm.rh=ssRh();gm.lvl=j?j.lvl:gm.lvl;gm.bpm=Math.round(g.bpm*f);gm.pgId='ss:rythme';}
    gmSave();gmRender();gmLaunch(null);return;
  }
  if(k==='chant'){
    const c=j5Song();if(!c){ssNext(true);return;}
    const g=pgSong(c.song),base=c.song.bpm||g.bpm;
    gm.rh='chant:'+c.id;gm.pgId='ch:'+c.id;gm.fixRate=Math.max(0.5,Math.min(1,g.bpm/base*f));
    gm.j5={laps:0,max:f<1?2:4,ok:0,top:gm.fixRate,start:gm.fixRate};gmSave();
    dmLoop=c.loop;gmLaunch({at:c.loop.i,unit:'mesure',sc:{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]}});return;
  }
  if(k==='defi'){
    const g=pgOf('ss:defi','Défi du jour',70,130),j=ssVrOf('jeu');
    gm.rh=ssRh();gm.lvl=j?j.lvl:gm.lvl;gm.bpm=Math.round(g.bpm*f);gm.pgId='ss:defi';gmSave();gmRender();gmLaunch(null);
  }
}
/* chant en boucle : chaque tour réussi (80 %) remonte le tempo de 10 %, jusqu'au vrai tempo ; au bout de 4 tours, le bilan */
function j5Lap(){
  const J=gm.j5,ab=gm.ab;if(!J||!ab||!gm.chart)return false;
  let n=0,ok=0;gm.chart.notes.forEach(x=>{if(x.auto||x.light||x.t<ab.A-1e-3||x.t>=ab.B)return;n++;if(x.res==='perfect'||x.res==='good')ok++;else if(x.res==='approx')ok+=0.5;});
  const p=n?ok/n*100:0;J.laps++;
  if(p>=80){J.ok++;if(gm.slowRate<1){gmFaster();J.top=Math.max(J.top,gm.slowRate);prToastTxt('Tour réussi : on remonte à '+Math.round(gm.slowRate*100)+' % du tempo');}}
  if(J.laps>=J.max){gm.ab=null;setTimeout(()=>gmFinish(false),0);return true;}
  return false;
}
/* fin d'une étape jouée : progression (tempo qui monte après 3 réussites) et résultat gardé pour le bilan */
function j5After(p,fell){
  if(!j5On())return;
  const k=ssCur(),id=gm.pgId||(k==='mains'?'ss:mains':null),g=id&&pgS[id];
  const prev=j5S.last[k]&&j5S.last[k].id===id?j5S.last[k]:null;
  const was=g?g.hist.filter(h=>h.p>=PG_OK).length:0;
  const bpm=k==='mains'?state.bpm:Math.round(gm.curBpm||gm.bpm);
  const msg=id&&g&&!gm.vr?pgEnd(id,fell?0:p,null,'j5',id==='ss:defi'?J5_DEFI:null):'';
  const r={k,id,p:fell?0:p,fell:!!fell,bpm,prev:prev&&prev.p,first:!!(g&&p>=PG_OK&&!was&&g.hist.length>1),msg,t:j5StepT(k)};
  if(k==='chant'&&gm.j5){r.top=Math.round((gm.j5.top||1)*100);r.up=gm.j5.top>gm.j5.start+1e-3;r.laps=gm.j5.laps;}
  if(k==='defi')r.win=p>=J5_DEFI&&!fell;
  ss.res=ss.res||[];ss.res[ss.i]=r;ssSave();
  j5S.last[k]={id,p:r.p,d:Date.now()};j5Save();
  gm.pgId=null;gm.fixRate=0;gm.j5=null;
}
const j5Bad=r=>!r||r.fell||r.p<50||(r.k==='defi'&&!r.win);
/* dans le bilan de l'étape : la suite en grand ; si ça n'a pas marché, recommencer plus lentement (et plus court) */
function j5Btns(host){
  const r=(ss.res||[])[ss.i],n=ss.done.findIndex((d,j)=>!d&&j>ss.i),last=n<0&&ss.done.every((d,j)=>d||j===ss.i);
  const go=document.createElement('button');go.type='button';go.className='btn ss-cont';go.id='ssCont';
  go.textContent=last?'Voir mon bilan ›':'Suite : '+j5StepT(ss.keys[n<0?ss.done.findIndex(d=>!d):n])+' ›';
  go.addEventListener('click',()=>{sheetClose();ssNext();});
  if(j5Bad(r)){
    const p=el('p','j5-soft',r&&r.k==='defi'&&!r.fell&&r.p>=50?'Presque ! On le retente un peu plus lentement, ou on passe à la suite.':'Pas grave, c\'était dur aujourd\'hui. On le refait plus lentement'+(r&&r.k==='chant'?' et plus court':'')+', ou on passe.');
    const a=document.createElement('button');a.type='button';a.className='btn ss-cont';a.id='j5Again';a.textContent='Encore, plus lentement';
    a.addEventListener('click',()=>{sheetClose();j5Again();});
    go.className='btn ghost';j5Top(host,[p,a,go]);
  }else j5Top(host,[go]);
}
/* la suite tout de suite sous les étoiles, pas en bas d'un long bilan */
function j5Top(host,els){
  const box=$('#mnRes'),st=box.querySelector('.gm-stars')||box.querySelector('.pc-end-top')||box.querySelector('h3');
  const d=el('div','j5-top');els.forEach(x=>d.appendChild(x));
  if(st&&st.parentNode)st.parentNode.insertBefore(d,st.nextSibling);else host.prepend(d);
}
function j5Again(){
  const i=ss.i;ss.slow=ss.slow||{};ss.slow[i]=Math.max(0.7,((ss.slow[i]||1)-0.1));
  ss.done[i]=false;ss.on=true;ss.fin=false;ssSave();ssRender();j5Act(ss.keys[i]);
}
/* le bilan de la séance : des progrès précis, la régularité, le lien avec dimanche, et le prochain petit pas */
function j5Lines(){
  const R=(ss.res||[]).filter(Boolean),L=[];
  R.forEach(r=>{
    let t='';
    if(r.k==='mains')t='Échauffement : '+r.p+' % à '+r.bpm+' BPM'+(r.prev!=null?' (la dernière fois '+r.prev+' %)':'');
    else if(r.k==='chant')t=r.t+' : '+r.p+' %'+(r.top?(r.up?', tu es remonté jusqu\'à '+r.top+' % du tempo':', joué à '+r.top+' % du tempo'):'')+'.';
    else if(r.k==='defi')t=r.win?'Défi réussi : '+r.p+' % à '+r.bpm+' BPM !':'Défi : '+r.p+' % à '+r.bpm+' BPM (il faut '+J5_DEFI+' %).';
    else t=r.t+' : '+(r.first?'enfin réussi, '+r.p+' % ! 🎉':r.p+' %'+(r.prev!=null&&r.p!==r.prev?' ('+(r.p>r.prev?'+':'')+(r.p-r.prev)+' points depuis la dernière fois)':''));
    L.push({t,ok:!j5Bad(r)});
  });
  return L;
}
function j5Week(){const now=Date.now(),D=j5S.days.filter(d=>now-new Date(d+'T12:00').getTime()<7*864e5);return D.length;}
function j5Next(){
  const R=(ss.res||[]).filter(Boolean);
  const bad=R.filter(j5Bad).sort((a,b)=>a.p-b.p)[0];
  if(bad){const g=bad.id&&pgS[bad.id];return 'Demain : '+bad.t.replace(/^Défi : .*/,'le défi')+(g?' à '+g.bpm+' BPM':'')+', tranquillement. C\'est en le rejouant que ça rentre.';}
  const up=R.find(r=>/^3 réussites|^Objectif atteint/.test(r.msg||''));
  if(up&&pgS[up.id])return 'Palier gagné ! Demain : '+up.t.replace(/^Défi : .*/,'le défi')+' passe à '+pgS[up.id].bpm+' BPM.';
  const d=pgOf('ss:defi'),w=PG_WINS-d.wins;return 'Demain : le défi à '+d.bpm+' BPM. Encore '+w+' réussite'+(w>1?'s':'')+' et il monte à '+Math.min(d.goal,d.bpm+PG_STEP)+' BPM.';
}
function j5Sunday(){
  const f=anFocus();if(!f)return '';
  const e=TS_EXOS.find(x=>x.id===f.ids[0]);
  const R=anS.runs.filter(r=>r.r&&r.r.derive_moyenne!=null),a=R[R.length-2],b=R[R.length-1];
  const tr=a&&b?' D\'un dimanche à l\'autre, la dérive de tempo est passée de '+a.r.derive_moyenne+' % à '+b.r.derive_moyenne+' %.':'';
  return 'Dimanche : '+f.why+' L\'exercice de la semaine, « '+(e?e.label:'')+' », t\'attend dans le casque.'+tr;
}
function j5Finish(){
  ss.fin=true;ss.on=false;ssSave();
  const day=serDay(),firstToday=!j5S.days.includes(day);if(firstToday){j5S.days.push(day);if(j5S.days.length>60)j5S.days.shift();j5Save();}
  const paid=!!ss.paid,w=paid?{streak:ser.streak}:serAdd(20);ss.paid=true;ssSave();
  j5Restore();
  if(state.tab!=='accueil')showTab('accueil');
  ssRender();
  const L=j5Lines(),wk=j5Week(),sun=j5Sunday();
  sheetOpen('<div class="pc-end ok j5-end"><div class="pc-end-top"><span class="pc-tchaki big" aria-hidden="true">'+PC_TCHAKI+'</span><h3>Tes 5 minutes, c\'est fait !</h3>'
    +'<p class="tip">Tu es venu jouer : c\'est ça qui compte.</p></div>'
    +'<div class="pc-end-tiles"><div class="t-fire"><small>Série</small><b>🔥 '+w.streak+' jour'+(w.streak>1?'s':'')+'</b></div><div class="t-ok"><small>Cette semaine</small><b>'+wk+' séance'+(wk>1?'s':'')+'</b></div><div class="t-xp"><small>Régularité</small><b>⭐ '+(paid?'déjà gagné':'+20')+'</b></div></div>'
    +'<ul class="j5-lines" id="j5Lines"></ul><p class="j5-sun" id="j5Sun"></p><p class="j5-next" id="j5Next"></p>'
    +'<div class="pr-btns pc-end-btns"><button type="button" class="btn" id="ssBye">À demain !</button><button type="button" class="btn ghost" id="j5More">Encore 5 minutes</button></div></div>');
  const ul=$('#j5Lines');L.forEach(x=>{const li=el('li',x.ok?'ok':'',(x.ok?'✓ ':'• ')+x.t);ul.appendChild(li);});
  $('#j5Sun').textContent=sun;$('#j5Sun').hidden=!sun;
  $('#j5Next').textContent=j5Next();
  gmConfetti(3);pcChime('ok');
  $('#ssBye').addEventListener('click',sheetClose);
  $('#j5More').addEventListener('click',()=>{sheetClose();ss.keys=null;ss.fin=false;ss.quick=false;j5Start();});
}
if(navigator.webdriver)window.__j5={fin:p=>{if(gm.on){Object.assign(gm.sc,{perfect:p,good:0,approx:0,miss:100-p,extra:0});gmFinish(false);return 'jeu';}if(mn.on){const ok=Math.round(16*p/100);mn.st.l={...mn.st.l,n:16,ok,extra:0,pf:ok};mn.st.r={...mn.st.r,n:16,ok,extra:0,pf:ok};mnStop();return 'mains';}return null;},state:()=>JSON.parse(JSON.stringify(j5S)),exo:()=>{const e=j5Exo();return e&&e.name;},song:()=>{const c=j5Song();return c&&{id:c.id,loop:c.loop};},res:()=>ss.res||[],lap:()=>gm.j5&&gm.on&&{...gm.j5,ab:gm.ab&&[gm.ab.i,gm.ab.j]},perfectLap:()=>{const ab=gm.ab;if(!ab)return null;gm.chart.notes.forEach(x=>{if(x.t>=ab.A&&x.t<ab.B)x.res='perfect';});const before=gm.slowRate;j5Lap();return {before,after:gm.slowRate,laps:gm.j5&&gm.j5.laps};}};

/* btn : chaque étape est un bouton (on la touche pour la jouer ou la rejouer) */
function ssDotsHtml(keys,done,cur,btn){
  keys=keys||ss.keys;done=done||ss.done;if(cur==null)cur=ss.fin?-1:ss.i;
  return keys.map((k,j)=>{
    const c=(done[j]===true?'ok':done[j]?'sk':'')+(j===cur?' cur':''),ico=done[j]===true?'✓':SS[k].ico;
    if(!btn)return '<span class="'+c+'" title="'+SS[k].t+'">'+ico+'</span>';
    const what=done[j]===true?'faite, la rejouer':done[j]?'passée, la jouer':j===cur?'en cours, revoir la consigne':'la jouer maintenant';
    return '<button type="button" class="'+c+'" data-j="'+j+'" title="'+SS[k].t+'" aria-label="Étape '+(j+1)+' : '+SS[k].t+' ('+what+')">'+ico+'</button>';
  }).join('');
}
function ssRender(){
  if(!ssReady)return;
  ssToday();
  const k=ssCur(),bar=$('#ssBar');
  document.body.classList.toggle('ss-on',!!k);bar.hidden=!k;
  if(k){
    $('#ssDots').innerHTML=ssDotsHtml(null,null,null,true);
    $('#ssDots').setAttribute('aria-label','Séance : étape '+(ss.i+1)+' sur '+ss.keys.length+', '+SS[k].t+'. Touche une étape pour la jouer.');
    const nx=$('#ssNx'),here=state.tab===SS[k].tab,done=ss.done[ss.i];
    nx.textContent=done===true?'Continuer ›':!here?'Reprendre':SS[k].manual?'C\'est bon ✓':'Passer ›';
    nx.setAttribute('aria-label',done===true||!here||SS[k].manual?nx.textContent:'Passer cette étape');
    nx.className='btn ss-nx'+(done===true||SS[k].manual&&here?' go':' ghost')+(done===true?' pulse':'');
  }
  /* la carte de l'accueil */
  const c=$('#ssCard');if(!c)return;
  const started=!!(ss.keys&&!ss.fin);
  c.classList.toggle('fin',!!ss.fin);
  $('#ssCardDur').hidden=started||!!ss.fin;
  [...$('#ssCardDur').children].forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.d===ss.dur)));
  const keys=ss.keys||ssPlan(ss.dur);
  /* séance du jour finie : on montre la meilleure (refaire une séance ne l'efface pas) */
  const B=ss.best;
  if(ss.fin&&B&&B.n>ss.done.filter(d=>d===true).length)$('#ssCardDots').innerHTML=ssDotsHtml(B.keys,B.done,-1);
  else $('#ssCardDots').innerHTML=ss.keys?ssDotsHtml(null,null,null,true):ssDotsHtml(keys,keys.map(()=>false),-1);
  $('#ssCardDots').classList.toggle('live',!!ss.keys);
  $('#ssCardT').textContent=ss.fin?'Séance du jour terminée ✓':started?'Continuer ma séance':'Ta séance du jour';
  $('#ssCardS').textContent=ss.fin?(B?'Meilleure séance du jour : '+B.n+'/'+B.of+' étapes. ':'')+'Reviens demain pour la suite, ou refais une séance.':started?(B?'Meilleure du jour : '+B.n+'/'+B.of+' étapes, elle reste gardée. ':'')+'Étape '+(ss.i+1)+' sur '+ss.keys.length+' : '+SS[ss.keys[ss.i]].t:keys.length+' étapes, environ '+ss.dur+' minutes : '+keys.map(x=>SS[x].t.toLowerCase()).join(', ')+'.';
  $('#ssCardGo').textContent=ss.fin?'Refaire une séance':started?'Continuer ›':'Commencer la séance';
  {const a=$('#acSeance');if(a)a.textContent=ss.quick?'Ou une séance plus longue, 10, 15 ou 20 min ›':ss.fin?'Séance du jour faite ✓ · en refaire une ›':started?'Ou continuer ma séance du jour ('+(ss.i+1)+'/'+ss.keys.length+') ›':'Ou ma séance du jour, '+ss.dur+' min ›';}
  if(typeof acHero==='function')acHero();
}
$('#ssCardDur').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ss.dur=+b.dataset.d;ssSave();ssRender();});
$('#ssCardGo').addEventListener('click',()=>{if(ss.fin){ss.fin=false;ss.keys=null;}ssStart();});
/* Accueil : le gros bouton lance tout de suite un passage d'un chant (voir acPick) ; la séance du jour reste à côté */
/* Un seul geste de 2 minutes par jour : un groove court, à 80 BPM, qui se lance en un appui. */
const AC_MINI=[
  {rh:'rock',t:'Le rock',d:'Grosse caisse, caisse claire, charley : le poum-tchak de base.'},
  {rh:'disco',t:'Le disco',d:'Le charley ouvert sur les contretemps.'},
  {rh:'shuffle',t:'Le shuffle',d:'Un balancement ternaire, pour le charley.'},
  {rh:'bossa',t:'La bossa',d:'Des croches légères et une grosse caisse syncopée.'},
  {rh:'funk',t:'Le funk',d:'Des accents et des notes fantômes, à petit tempo.'}
];
function acMiniToday(){const d=new Date();return AC_MINI[Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)%AC_MINI.length];}
function acMiniShow(){
  const b=$('#acMini');if(!b)return;
  const m=acMiniToday();
  $('#acMiniT').textContent='2 minutes : '+m.t.charAt(0).toLowerCase()+m.t.slice(1);
  $('#acMiniS').textContent=m.d+' Un appui, c\'est parti.';
  b.hidden=false;
  b.setAttribute('aria-label','Geste de 2 minutes : '+m.t+'. '+m.d+' Lancer l\'exercice en un appui.');
}
function acMiniGo(){
  if(gm.on)return;
  const m=acMiniToday();
  gmMini={game:gm.game,rh:gm.rh,lvl:gm.lvl,bpm:gm.bpm,song:gm.song,curBpm:gm.curBpm,pl:gm.pl,plSel:gm.plSel,pgId:gm.pgId,fixRate:gm.fixRate,j5:gm.j5,loop:gm.loop,slow:gm.slow};
  gm.game='couloirs';gm.rh=m.rh;gm.lvl='facile';gm.bpm=80;gm.slow=false;
  gm.pl=null;gm.plSel=null;gm.pgId=null;gm.fixRate=0;gm.j5=null;gm.loop=null;gm.nBars=40;
  showTab('jeux');gmRender();gmLaunch(null);
}
$('#acMini').addEventListener('click',acMiniGo);
$('#acPlay').addEventListener('click',()=>{if(ss.quick&&ss.fin){ss.keys=null;ss.fin=false;ss.quick=false;}j5Start();});
$('#acSong').addEventListener('click',()=>{const h=acPick();if(h)dmGo(h.id);});
$('#acSeance').addEventListener('click',()=>$('#ssCardGo').click());
$('#acImport').addEventListener('click',()=>{$('#g-jeux').click();setTimeout(()=>{const b=$('#gmQImp')||$('#gmImp');if(b)b.click();},60);});
$('#acDoorLearn').addEventListener('click',()=>$('#g-parcours').click());
$('#acDoorSongs').addEventListener('click',()=>{$('#g-jeux').click();const m=$('#gmMine');if(m){m.open=true;setTimeout(()=>m.scrollIntoView({behavior:'smooth',block:'center'}),60);}});
/* Les exercices du prof : une porte sur l'accueil, une tuile, et la recherche (« prof », son prénom, le nom d'un exercice) */
function exosGo(){showTab('mots');const h=$('#h-exos');if(h)requestAnimationFrame(()=>{h.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});h.classList.remove('fs-hit');void h.offsetWidth;h.classList.add('fs-hit');setTimeout(()=>h.classList.remove('fs-hit'),3200);});}
function exosDoor(){const n=exoSaved().length,by=[...new Set(Object.values(defiAll()).map(d=>d&&d.by).filter(Boolean))];const t=$('#acDoorProfS');if(t)t.textContent=n?(n+(n>1?' exercices':' exercice')+(by.length?' de '+by.slice(0,2).join(', '):'')):'Les exercices de ton prof';}
$('#acDoorProf').addEventListener('click',exosGo);
exosDoor();
$('#acDoorEx').addEventListener('click',()=>{const a=$('#acAll');a.open=true;const h=a.querySelector('.ac-more');if(h)setTimeout(()=>h.scrollIntoView({behavior:'smooth',block:'start'}),60);});
$('#ssNx').addEventListener('click',()=>{
  const k=ssCur();if(!k)return;
  if(ss.done[ss.i]===true)return ssNext();
  if(state.tab!==SS[k].tab){showTab(SS[k].tab);return;}
  if(SS[k].manual){ss.done[ss.i]=true;ss.setup=true;ssSave();return ssNext();}
  ssNext(true);
});
$('#ssDots').addEventListener('click',e=>{
  const b=e.target.closest('[data-j]');if(!b||!ssCur())return;
  const j=+b.dataset.j;
  if(j===ss.i&&ss.done[j]!==true)ssGo(j);else ssReplay(j);
});
$('#ssCardDots').addEventListener('click',e=>{const b=e.target.closest('[data-j]');if(b)ssReplay(+b.dataset.j);});
$('#ssX').addEventListener('click',()=>{ssStop();showTab('accueil');});
if(navigator.webdriver)window.__ss={state:()=>JSON.parse(JSON.stringify(ss)),done:k=>ssDone(k),cur:()=>ssCur(),rh:()=>ssRh(),plan:d=>ssPlan(d).slice(),exo:()=>{const e=j5Exo();return e?e.name:null;},game:()=>({rh:gm.rh,game:gm.game})};
ssReady=true;ssRender();
/* Accueil : la leçon à reprendre et quatre grandes portes. */
/* ---------- Prêt pour dimanche ----------
   Les chants du prochain culte (une playlist) et mes chants réguliers (ceux qui reviennent souvent), avec pour
   chacun où j'en suis. Chaque mesure garde le score de la dernière fois qu'elle a été jouée en entier (au ralenti :
   70 au plus). Le % d'un chant = la moyenne de ses mesures qui ont des notes (jamais jouée = 0) ; le passage à
   travailler = les 4 mesures de suite les plus faibles. Tout vient de parties vraiment jouées.
   Donnée partagée (lue aussi par le lien exercices du prof → chants) : poumtchak.dimanche
   {pl: playlist du prochain culte, reg: [ids des chants réguliers], s: {id: {n, w: [mesures avec notes], b: {mesure: score}}}} */
var dmOk=false;/* var : l'accueil peut se dessiner avant ce bloc */
const DM_KEY='poumtchak.dimanche',DM_OK=80,DM_LEN=4;
let dm={pl:null,reg:null,s:{}};
try{const o=JSON.parse(localStorage.getItem(DM_KEY)||'null');if(o&&typeof o==='object')dm={pl:o.pl||null,reg:Array.isArray(o.reg)?o.reg.filter(x=>typeof x==='string'):null,s:o.s&&typeof o.s==='object'?o.s:{},date:typeof o.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.date)?o.date:''};}catch(e){}
const dmSave=()=>{try{localStorage.setItem(DM_KEY,JSON.stringify(dm));}catch(e){}};
let dmLoop=null;
/* lim : dans une boucle, les notes du passage pas encore jugées au moment de repartir comptent comme ratées */
function dmRec(lim){
  const c=gm.chart,song=gm.song;if(!c||!song||gm.watch||!Array.isArray(c.bars)||c.bars.length<2||!c.notes)return;
  const B=c.bars,nb=B.length-1,slow=(gm.rate||1)<0.95,acc={};
  let k=0;
  for(const n of c.notes){
    if(n.auto||n.light||n.t<B[0]-0.001)continue;
    while(k<nb-1&&B[k+1]<=n.t+0.001)k++;
    const a=acc[k]||(acc[k]={v:0,t:0,ok:true});a.t++;
    const r=n.res||(n.t<lim?'miss':'');
    if(r==='perfect'||r==='good')a.v++;else if(r==='approx')a.v+=0.5;else if(r!=='miss')a.ok=false;
  }
  const w=Object.keys(acc).map(Number).sort((x,y)=>x-y);if(!w.length)return;
  const o=dm.s[song.id]||(dm.s[song.id]={b:{}});o.n=nb;o.w=w;let got=false;
  for(const i of w){const a=acc[i];if(!a.ok)continue;let v=Math.round(100*a.v/a.t);if(slow)v=Math.min(70,v);o.b[i]=v;got=true;}
  if(got){o.d=Date.now();dmSave();}
}
function dmStat(id){
  const o=dm.s[id];if(!o||!Array.isArray(o.w)||!o.w.length)return {pct:0,played:false,ready:false,a:null,z:null};
  const W=o.w,V=W.map(i=>typeof o.b[i]==='number'?o.b[i]:-1),val=v=>Math.max(0,v);
  const pct=Math.round(V.reduce((t,v)=>t+val(v),0)/V.length),ready=V.every(v=>v>=DM_OK);
  let best=null;
  if(!ready){const L=Math.min(DM_LEN,W.length);
    for(let i=0;i+L<=W.length;i++){const sl=V.slice(i,i+L);if(sl.every(v=>v>=DM_OK))continue;const m=sl.reduce((t,v)=>t+val(v),0)/L;if(!best||m<best.m)best={m,i,L};}}
  return {pct,played:V.some(v=>v>=0),ready,a:best?W[best.i]:null,z:best?W[best.i+best.L-1]:null};
}
const dmSongs=()=>gmAllSongs();
const dmHas=id=>dmSongs().some(x=>x.id===id);
/* le prochain culte : seulement s'il a été choisi (une vieille playlist n'est pas le prochain culte) */
function dmPlaylist(){return dm.pl&&plsGet(dm.pl)||null;}
function dmNext(){const p=dmPlaylist();return p?plsItems(p).map(x=>x.slice(6)):[];}
/* Date du prochain culte : celle choisie, sinon le dimanche qui vient. */
function dmDateParse(v){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');if(!m)return null;
  const d=new Date(+m[1],+m[2]-1,+m[3],12);
  return d.getFullYear()==+m[1]&&d.getMonth()==+m[2]-1&&d.getDate()==+m[3]?d:null;
}
function dmDateLong(v){const d=dmDateParse(v);return d?d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'';}
function dmNextSunday(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+((7-d.getDay())%7));return serDay(d);}
function dmWhen(v){const d=dmDateParse(v);if(!d)return '';const t=new Date();t.setHours(12,0,0,0);const n=Math.round((d-t)/864e5);return n===0?'aujourd’hui':n===1?'demain':n>1?'dans '+n+' jours':'passé';}
/* chants réguliers : ceux que Victor a marqués (reg: null tant qu'il n'a rien touché) ; à défaut, ceux de 2 playlists ou plus, ou d'un enregistrement de culte */
function dmRegular(){
  if(dm.reg)return dm.reg.filter(dmHas);
  const cnt={};gmPls.forEach(p=>new Set(plsItems(p)).forEach(x=>{cnt[x]=(cnt[x]||0)+1;}));
  return dmSongs().filter(x=>cnt['chant:'+x.id]>=2||(x.tags||[]).some(t=>/^culte-/.test(t))).map(x=>x.id);
}
function dmGo(id){
  const st=dmStat(id);
  if(gm.game==='ecoute'||gm.game==='vr')gm.game='couloirs';
  gm.rh='chant:'+id;gm.pl=null;gmSave();
  dmLoop=st.a!=null?{i:st.a,j:st.z+1}:null;
  gmLaunch(dmLoop?{at:st.a,unit:'mesure',sc:{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]}}:null);
}
/* Objectif par chant du culte : savoir jouer un refrain en entier. Si le chant en a plusieurs, le meilleur compte. */
function dmGoal(id){
  const c=cmParts(id);if(!c||!c.parts||!c.parts.length)return null;
  const names=cmLabels(c.parts),refs=[];
  c.parts.forEach((p,i)=>{if(p.k==='refrain')refs.push({p,i});});
  let text='savoir jouer le refrain en entier',cand=refs;
  if(!cand.length){
    let bi=-1,bl=0;c.parts.forEach((p,i)=>{const L=p.z-p.a;if(p.k!=='calme'&&L>bl){bl=L;bi=i;}});
    if(bi<0)return null;cand=[{p:c.parts[bi],i:bi}];text='savoir jouer « '+names[bi]+' » en entier';
  }
  let best=null;
  cand.forEach(o=>{const lv=cmLevel(id,o.p),sc=(lv.ready?1000:0)+lv.pct;if(!best||sc>best.sc)best={sc,pct:lv.pct,ready:lv.ready,played:lv.played};});
  return {pct:best.pct,ready:best.ready,played:best.played,text};
}
function dmRow(x,reg,goal){
  const st=dmStat(x.id),li=el('li'),b=el('button','dm-row');b.type='button';
  b.innerHTML='<span class="dm-t"></span><span class="dm-p">'+st.pct+' %</span><span class="dm-bar"><i style="width:'+st.pct+'%"></i></span><small></small>';
  b.querySelector('.dm-t').textContent=x.title;
  b.querySelector('small').textContent=st.ready?'Prêt ✓ Appuie pour le rejouer en entier.':!st.played?'Pas encore joué : appuie pour le jouer en entier.':
    'À travailler : '+cmPassage(x.id,st.a,st.z)+'. Appuie pour le jouer en boucle.';
  if(st.ready)b.classList.add('ok');
  b.addEventListener('click',()=>dmGo(x.id));
  const s=el('button','dm-star'+(reg?' on':''),reg?'★':'☆');s.type='button';
  s.setAttribute('aria-label',(reg?'Retirer de':'Ajouter à')+' mes chants réguliers : '+x.title);s.setAttribute('aria-pressed',reg?'true':'false');
  s.addEventListener('click',()=>{if(!dm.reg)dm.reg=dmRegular();const i=dm.reg.indexOf(x.id);if(i<0)dm.reg.push(x.id);else dm.reg.splice(i,1);dmSave();dmRender();});
  li.append(b,s);
  if(goal){
    const g=dmGoal(x.id);
    if(g){
      const d=el('div','dm-goal'+(g.ready?' ok':''));
      d.innerHTML='<span class="dm-gt"></span><span class="dm-gp"></span><span class="dm-bar"><i style="width:'+g.pct+'%"></i></span><small></small>';
      d.querySelector('.dm-gt').textContent='Objectif : '+g.text;
      d.querySelector('.dm-gp').textContent=g.pct+' %';
      d.querySelector('small').textContent=g.ready?'Objectif atteint ✓':g.played?'En cours':'Pas encore joué';
      li.appendChild(d);
    }
  }
  if(goal){
    const db=el('button','btn ghost dm-duo','⚔️ Défi à deux');db.type='button';
    db.setAttribute('aria-label','Lancer un défi à deux sur '+x.title);
    db.addEventListener('click',()=>duoAsk(x.id));li.appendChild(db);
  }
  const m=cmStrip(x.id);if(m)li.appendChild(m);
  return li;
}
function dmRender(){
  const card=$('#dmCard');if(!card||!dmOk)return;
  const songs=dmSongs(),by=id=>songs.find(x=>x.id===id);
  /* rien d'importé : la carte n'aurait qu'un conseil ; le lien « Importer mes chants du culte » sous le gros bouton suffit */
  card.hidden=!songs.some(x=>!x.free);
  const sel=$('#dmPl'),p=dmPlaylist();sel.textContent='';
  sel.appendChild(new Option(p?'Pas de culte prévu':'Je joue au prochain culte…',''));
  gmPls.forEach(q=>sel.appendChild(new Option(q.name,q.id)));
    sel.value=p?p.id:'';sel.hidden=!gmPls.length;
  const next=dmNext().map(by).filter(Boolean),regIds=dmRegular(),reg=regIds.filter(id=>!dmNext().includes(id)).map(by).filter(Boolean);
  const picked=dmDateParse(dm.date),today0=new Date();today0.setHours(12,0,0,0);
  const showDate=!!(p&&next.length),dt=picked&&picked>=today0?dm.date:dmNextSunday();
  $('#dmDateL').hidden=!showDate;if(showDate)$('#dmDate').value=dt;
  const L=$('#dmList');L.textContent='';
  const head=t=>{const h=el('li','dm-sec',t);L.appendChild(h);};
  if(next.length){head('Au prochain culte : '+p.name);next.forEach(x=>L.appendChild(dmRow(x,regIds.includes(x.id),true)));}
  if(reg.length){head('Mes chants réguliers');reg.forEach(x=>L.appendChild(dmRow(x,true)));}
  const all=next.concat(reg),mean=all.length?Math.round(all.reduce((t,x)=>t+dmStat(x.id).pct,0)/all.length):0;
  let msg;
  if(!songs.some(x=>!x.free)&&!all.length)msg='Importe les chants du culte, puis choisis-les ici : tu verras où tu en es sur chacun.';
  else if(!all.length)msg=gmPls.length?'Ajoute ci-dessous les chants qui reviennent souvent. Si tu joues au prochain culte, choisis sa playlist en haut.':'Fais une playlist avec les chants du culte (Jeux › Mes chants et playlists), ou ajoute ci-dessous les chants qui reviennent souvent.';
  else if(p&&next.length){
    const ok=next.filter(x=>dmStat(x.id).ready).length,tot=next.length,wn=dmWhen(dt);
    msg='Prochain culte : '+dmDateLong(dt)+(wn?' ('+wn+')':'')+'. '+(ok===tot?'Prêt pour dimanche ✓ ('+ok+' chant'+(tot>1?'s':'')+' prêt'+(tot>1?'s':'')+' sur '+tot+').':'En préparation : '+ok+' chant'+(ok>1?'s':'')+' prêt'+(ok>1?'s':'')+' sur '+tot+'.')+' Moyenne : '+mean+' %.';
  }else msg='Prêt à '+mean+' % sur '+all.length+' chant'+(all.length>1?'s':'')+'. Chaque partie jouée compte.';
  $('#dmS').textContent=msg;
  /* pour ajouter un chant régulier qui n'est dans aucune liste */
  const rest=songs.filter(x=>!x.free&&!all.some(y=>y.id===x.id));
  if(rest.length){const li=el('li','dm-add'),s=document.createElement('select');s.setAttribute('aria-label','Ajouter un chant régulier');
    s.appendChild(new Option('☆ Ajouter un chant qui revient souvent…',''));rest.forEach(x=>s.appendChild(new Option(x.title,x.id)));
    s.addEventListener('change',()=>{if(!s.value)return;if(!dm.reg)dm.reg=dmRegular();dm.reg.push(s.value);dmSave();dmRender();});
    li.appendChild(s);L.appendChild(li);}
  acHero();
}
/* ---------- La carte du chant (intro, couplets, refrain, pont) ----------
   L'estimation (cmEstimate, plus haut) sert tant que l'élève n'a rien corrigé. Une correction remplace toute la
   carte du chant : poumtchak.carte {id: [[1re mesure, sorte], …]} (mesures comptées depuis 0, comme dm.s).
   Le niveau d'une partie = la moyenne des scores de ses mesures qui ont des notes (jamais jouée = 0). */
const CM_KEY='poumtchak.carte';
let cm={};try{const o=JSON.parse(localStorage.getItem(CM_KEY)||'null');if(o&&typeof o==='object')cm=o;}catch(e){}
const cmSave=()=>{try{localStorage.setItem(CM_KEY,JSON.stringify(cm));}catch(e){}};
const cmCache=new Map();
function cmSong(id){const s=dmSongs().find(x=>x.id===id);return s&&Array.isArray(s.notes)&&s.notes.length?s:null;}
function cmParts(id){
  const song=cmSong(id);if(!song)return null;
  const nb=gmBarCount(song),own=cm[id];
  if(Array.isArray(own)&&own.length){
    const st=own.filter(x=>Array.isArray(x)&&Number.isInteger(x[0])&&x[0]>=0&&x[0]<nb&&CM_NAME[x[1]]).sort((a,b)=>a[0]-b[0]);
    if(st.length){st[0]=[0,st[0][1]];
      const P=[];st.forEach((x,i)=>{if(P.length&&P[P.length-1].a===x[0])return;P.push({a:x[0],z:0,k:x[1]});});
      P.forEach((p,i)=>{p.z=i+1<P.length?P[i+1].a:nb;});return {parts:P,own:true,nb};}
  }
  const key=id+':'+song.notes.length+':'+nb;
  if(!cmCache.has(key))cmCache.set(key,cmEstimate(song,gmSongBars(song)));
  return {parts:cmCache.get(key).map(p=>({...p})),own:false,nb};
}
function cmLevel(id,p){
  const o=dm.s[id],W=o&&Array.isArray(o.w)?o.w.filter(i=>i>=p.a&&i<p.z):[];
  if(!o||!W.length){
    /* jamais jouée : on ne sait pas encore quelles mesures ont des notes ; une partie « Sans batterie » n'a rien à jouer */
    return {pct:0,played:false,ready:false,none:p.k==='calme'||!!(o&&Array.isArray(o.w))};
  }
  const V=W.map(i=>typeof o.b[i]==='number'?o.b[i]:-1);
  return {pct:Math.round(V.reduce((t,v)=>t+Math.max(0,v),0)/V.length),played:V.some(v=>v>=0),ready:V.every(v=>v>=DM_OK),none:false};
}
/* « Refrain 2 » : la partie où tombe une mesure (pour dire « le refrain » plutôt que « la mesure 34 ») */
function cmWhere(id,bar){
  const c=cmParts(id);if(!c)return '';
  const i=c.parts.findIndex(p=>bar>=p.a&&bar<p.z);return i<0?'':cmLabels(c.parts)[i];
}
function cmPassage(id,a,z){
  const w=cmWhere(id,a),m=a===z?'mesure '+(a+1):'mesures '+(a+1)+' à '+(z+1);
  return w&&w!=='Sans batterie'?w+' ('+m+')':m.charAt(0).toUpperCase()+m.slice(1);
}
function cmPlay(id,p){
  if(gm.game==='ecoute'||gm.game==='vr')gm.game='couloirs';
  gm.rh='chant:'+id;gm.pl=null;gmSave();sheetClose();
  dmLoop=p?{i:p.a,j:p.z}:null;
  gmLaunch(p?{at:p.a,unit:'mesure',sc:{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]}}:null);
}
/* le petit ruban de couleurs, sur la ligne du chant */
function cmStrip(id){
  const c=cmParts(id);if(!c)return null;
  const b=el('button','cm-strip');b.type='button';
  const lab=cmLabels(c.parts);
  c.parts.forEach((p,i)=>{const lv=cmLevel(id,p),s=el('i','cm-k-'+p.k+(lv.ready?' ok':lv.played?' half':''));s.style.flexGrow=p.z-p.a;s.title=lab[i];b.appendChild(s);});
  b.setAttribute('aria-label','Carte du chant : '+lab.join(', ')+'. Appuie pour choisir une partie à travailler.');
  b.addEventListener('click',()=>cmOpen(id));
  return b;
}
let cmEdit=false;
function cmOpen(id,edit){
  const song=cmSong(id),c=cmParts(id);if(!song||!c)return;
  cmEdit=!!edit;
  const title=song.title;
  sheetOpen('<div class="pr-sec cm-sheet"><h3>Carte du chant</h3><p class="cm-song"></p><p class="pr-hint" id="cmHint"></p>'+
    '<div class="cm-map" id="cmMap" aria-hidden="true"></div><ol class="cm-parts" id="cmParts"></ol></div>'+
    '<div class="row pr-btns"><button type="button" class="btn ghost" id="cmFix"></button><button type="button" class="btn" id="cmAll"></button></div>');
  $('.cm-song').textContent=title;
  $('#cmFix').addEventListener('click',()=>{
    if(cmEdit&&cm[id]){delete cm[id];cmSave();cmEdit=false;try{dmRender();}catch(e){}}else cmEdit=!cmEdit;
    cmDraw(id);});
  $('#cmAll').addEventListener('click',()=>{if(cmEdit){cmEdit=false;cmDraw(id);}else cmPlay(id,null);});
  cmDraw(id);
}
/* une correction : on garde toute la carte telle qu'elle est maintenant */
function cmKeep(id,parts){cm[id]=parts.map(p=>[p.a,p.k]);cmSave();cmDraw(id);try{dmRender();}catch(e){}}
function cmDraw(id){
  const c=cmParts(id),host=$('#cmParts');if(!c||!host)return;
  const P=c.parts,lab=cmLabels(P),map=$('#cmMap');
  $('#cmHint').textContent=cmEdit?'Renomme une partie, ou déplace son début d\'une mesure avec ◀ ▶. ✂ la coupe en deux, ⤒ la réunit à la précédente.':
    (c.own?'Ta carte. ':'L\'appli a deviné les parties d\'après la batterie : si un nom ou une limite est faux, appuie sur « Corriger ». ')+'Appuie sur une partie pour la jouer en boucle.';
  $('#cmFix').textContent=cmEdit?(c.own?'Revenir à l\'estimation':'Annuler'):'Corriger la carte';
  $('#cmAll').textContent=cmEdit?'Terminé':'Jouer tout le chant';
  map.textContent='';P.forEach(p=>{const s=el('i','cm-k-'+p.k);s.style.flexGrow=p.z-p.a;map.appendChild(s);});
  host.textContent='';
  P.forEach((p,i)=>{
    const li=el('li','cm-part cm-k-'+p.k),lv=cmLevel(id,p),m=p.z-p.a===1?'Mesure '+(p.a+1):'Mesures '+(p.a+1)+' à '+p.z;
    if(!cmEdit){
      const b=el('button','cm-go');b.type='button';
      b.innerHTML='<b></b><span class="cm-p"></span><span class="cm-m"></span><span class="cm-bar"><i></i></span>';
      b.querySelector('b').textContent=lab[i];b.querySelector('.cm-m').textContent=m;
      b.querySelector('.cm-p').textContent=lv.none?'rien à jouer':lv.ready?lv.pct+' % ✓':lv.played?lv.pct+' %':'pas encore jouée';
      b.querySelector('.cm-bar i').style.width=lv.pct+'%';if(lv.ready)li.classList.add('ok');
      b.setAttribute('aria-label',lab[i]+', '+m.toLowerCase()+', '+b.querySelector('.cm-p').textContent+'. Jouer en boucle.');
      if(lv.none&&p.k==='calme')b.disabled=true;
      b.addEventListener('click',()=>cmPlay(id,p));
      li.appendChild(b);
    }else{
      const sel=document.createElement('select');sel.setAttribute('aria-label','Nom de la partie '+(i+1));
      CM_KINDS.forEach(([k,n])=>sel.appendChild(new Option(n,k)));sel.value=p.k;
      sel.addEventListener('change',()=>{p.k=sel.value;cmKeep(id,P);});
      const sp=el('span','cm-m',m);
      const btn=(t,lbl,ok,fn)=>{const x=el('button','cm-ed',t);x.type='button';x.setAttribute('aria-label',lbl);x.disabled=!ok;x.addEventListener('click',fn);return x;};
      const prev=P[i-1];
      li.append(sel,sp,
        btn('◀','Commencer une mesure plus tôt',i>0&&p.a-1>prev.a,()=>{p.a--;cmKeep(id,P);}),
        btn('▶','Commencer une mesure plus tard',i>0&&p.a+1<p.z,()=>{p.a++;cmKeep(id,P);}),
        btn('✂','Couper en deux',p.z-p.a>=2,()=>{const L=p.z-p.a;P.splice(i+1,0,{a:p.a+(L>=8?4*Math.floor(L/8):Math.floor(L/2)),z:p.z,k:p.k});cmKeep(id,P);}),
        btn('⤒','Réunir à la partie d\'avant',i>0,()=>{P.splice(i,1);cmKeep(id,P);}));
    }
    host.appendChild(li);
  });
}
/* ---------- Accueil : une seule proposition, jouer tout de suite ----------
   Ce qui motive, ce sont les chants du culte : le gros bouton lance directement le passage le plus utile.
   Ordre : chants du prochain culte, chants réguliers, mes autres chants importés, puis un chant libre
   (rien à importer). Dans chaque groupe : d'abord un chant déjà joué qui a un passage faible (lancé en boucle),
   le plus faible en premier ; sinon un chant jamais joué (en entier). Si tout est prêt : le culte joué il y a le plus longtemps. */
function acPick(){
  const songs=dmSongs();if(!songs.length)return null;
  const by=id=>songs.find(x=>x.id===id),next=dmNext().filter(dmHas),reg=dmRegular().filter(id=>!next.includes(id));
  const mine=songs.filter(x=>!x.free&&!next.includes(x.id)&&!reg.includes(x.id)).map(x=>x.id);
  const day=Math.floor(Date.now()/864e5),fr=FREE_SONGS.map(x=>x.id),off=fr.length?day%fr.length:0;
  const free=fr.slice(off).concat(fr.slice(0,off));
  const p=dmPlaylist(),G=[[next,'Pour le culte'+(p?' · '+p.name:'')],[reg,'Un chant qui revient au culte'],[mine,'Un de mes chants'],[free,'Un chant libre, prêt à jouer']];
  for(const [ids,k] of G){
    const L=ids.map(id=>({id,st:dmStat(id)})).filter(x=>!x.st.ready);
    const w=L.filter(x=>x.st.a!=null&&x.st.played).sort((a,b)=>a.st.pct-b.st.pct)[0]||L.find(x=>!x.st.played)||L[0];
    if(w)return {id:w.id,st:w.st,k,song:by(w.id)};
  }
  const cu=next.concat(reg);
  if(cu.length){const id=cu.slice().sort((a,b)=>((dm.s[a]||{}).d||0)-((dm.s[b]||{}).d||0))[0];return {id,st:dmStat(id),k:'Tous tes chants du culte sont prêts',song:by(id)};}
  return null;
}
function acHero(){
  if(!$('#acPlayT')||!dmOk)return;
  const h=acPick(),bar=$('#acPlayBar');
  $('#acImport').hidden=dmSongs().some(x=>!x.free);
  /* le gros bouton : « Jouer 5 minutes », la séance du jour déjà choisie (on voit ce qui t'attend) */
  ssToday();
  const run=ss.quick&&ss.keys&&!ss.fin,fin=ss.quick&&ss.fin,vr=!$('#gmVR').hidden;
  const n=run?ss.done.filter(d=>d===true).length:0;
  $('#acPlayK').textContent=fin?'Séance du jour faite ✓'+(serStreak()?' · 🔥 '+serStreak()+' jour'+(serStreak()>1?'s':''):''):run?'Ta séance · étape '+(ss.i+1)+' sur '+ss.keys.length:'Ta séance du jour'+(vr?' · dans le casque':'');
  $('#acPlayT').textContent=fin?'Encore 5 minutes':run?'Continuer mes 5 minutes':'Jouer 5 minutes'+(vr?' 🥽':'');
  $('#acPlayS').textContent=(run?ss.keys.slice(ss.i):J5_PLAN).map(j5StepT).join(' · ');
  bar.hidden=!run;bar.firstElementChild.style.width=(run?Math.round(n/ss.keys.length*100):0)+'%';
  $('#acPlay').setAttribute('aria-label',$('#acPlayT').textContent+'. '+$('#acPlayS').textContent);
  /* jouer un chant en un appui reste à côté */
  const sg=$('#acSong');
  if(h&&h.song){const t=h.song.free?h.song.free.title:h.song.title;sg.textContent='Ou juste jouer « '+t+' » ›';sg.hidden=false;}else sg.hidden=true;
  acMiniShow();
}
$('#dmPl').addEventListener('change',e=>{dm.pl=e.target.value||null;dm.date='';dmSave();dmRender();});
$('#dmDate').addEventListener('change',e=>{dm.date=dmDateParse(e.target.value)?e.target.value:'';dmSave();dmRender();});
dmOk=true;dmRender();
if(navigator.webdriver)window.__dm={stat:dmStat,ab:()=>gm.ab&&[gm.ab.i,gm.ab.j],addPl:(id,name,items)=>{gmPls.push({id,name,items});plsSave();},
  jouer:(ok,rate)=>{const B=gm.chart.bars;gm.chart.notes.forEach(n=>{n.res=n.t<B[ok]?'perfect':n.t<B[ok+1]?'miss':'';});if(rate)gm.rate=rate;dmRec(-1);}};
function acRender(){
  const st=pcStep(pc.cur),i=pcIdx(pc.cur),n=Object.keys(pc.done).length;
  $('#acCont').querySelector('.ac-k').textContent=n?'Continuer ma leçon':'Ma première leçon';
  $('#acContT').textContent=pcTitle(st);
  $('#acContS').textContent='Leçon '+(i+1)+' sur '+PC_STEPS.length+(n?' · '+n+' réussie'+(n>1?'s':''):'');
  serRender();
  $('#acLevel').hidden=n>=PC_STEPS.length;
  if(ssReady)ssRender();
  dmRender();
}
$('#acCont').addEventListener('click',()=>pcStart(pc.cur));
$('#acLevel').addEventListener('click',pcLevelOpen);
document.querySelectorAll('.ac-tile').forEach(b=>b.addEventListener('click',()=>{
  const v=b.dataset.go;
  if(v==='kit'){showTab('pratique');$('#kitBtn').click();}else if(v==='exos')exosGo();else showTab(v);
}));
{
  /* Jeux : la musique d'abord (chants libres, mes chants, playlists, rythmes), puis le jeu. */
  const mu=$('#gmMusic');
  /* Mes chants et playlists : repliés tant qu'on n'en a pas (ça allège le premier écran). */
  const mine=document.createElement('details');mine.className='gm-mine';mine.id='gmMine';
  mine.innerHTML='<summary>Mes chants et playlists</summary>';
  const blk=q=>$(q).closest('.gm-opts>div');
  mu.appendChild(blk('#gmFree'));
  mine.appendChild(blk('#lab-gmCh'));mine.appendChild(blk('#lab-gmPl'));
  mu.appendChild(mine);mu.appendChild(blk('#lab-gmRh'));
  /* plis ouverts : gardés le temps de la session (onglet), pas d'un jour à l'autre ; « 1 » posé à la main dans la mémoire locale reste un réglage voulu */
  const more=$('#gmMore');let o=false;try{const v=sessionStorage.getItem('poumtchak.jeux.plus');o=v!=null?v==='1':localStorage.getItem('poumtchak.jeux.plus')==='1';}catch(e){}
  mine.open=o||gmPls.length>0;
  more.open=o;
  more.addEventListener('toggle',()=>{try{sessionStorage.setItem('poumtchak.jeux.plus',more.open?'1':'0');}catch(e){}});
}
/* Plis qui se souviennent : chaque details[data-mem] garde son état ouvert/fermé (fermé au début, pour un écran court). */
{
  /* les plis ouverts ou fermés valent pour la session en cours (onglet ouvert), pas d'un jour à l'autre ;
     seul « tout ouvert » ({"*":1}) peut être demandé durablement */
  let m={},all=0;
  try{const L=JSON.parse(localStorage.getItem('poumtchak.plis')||'{}')||{};all=L['*']?1:0;if(Object.keys(L).some(k=>k!=='*'))localStorage.setItem('poumtchak.plis',JSON.stringify(all?{'*':1}:{}));}catch(e){}
  try{m=JSON.parse(sessionStorage.getItem('poumtchak.plis')||'{}')||{};}catch(e){}
  document.querySelectorAll('details[data-mem]').forEach(d=>{
    const k=d.dataset.mem;
    if(m[k]!=null?m[k]:all)d.open=true;
    d.addEventListener('toggle',()=>{if((d.open?1:0)===all)delete m[k];else m[k]=d.open?1:0;try{sessionStorage.setItem('poumtchak.plis',JSON.stringify(m));}catch(e){}});
  });
}
/* Bulles d'aide : chaque [data-help] reçoit un petit « ? » qui explique le mot en une phrase. */
document.querySelectorAll('[data-help]').forEach(e=>{
  const b=document.createElement('button');b.type='button';b.className='qm';b.textContent='?';b.setAttribute('aria-expanded','false');
  b.setAttribute('aria-label','Explication : '+(e.getAttribute('aria-label')||e.textContent.trim()));
  const inside=e.tagName==='H3'||e.classList.contains('lab');
  if(inside)e.appendChild(b);else e.after(b);
  const p=document.createElement('p');p.className='qm-txt';p.setAttribute('role','note');p.hidden=true;p.textContent=e.dataset.help;
  (inside?e:b).after(p);
  b.addEventListener('click',()=>{p.hidden=!p.hidden;b.setAttribute('aria-expanded',String(!p.hidden));});
});
$('#rgSound').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setSound(b.dataset.v);});
/* Bilan pour le professeur : un fichier HTML lisible, généré avec les résultats déjà enregistrés sur l'appareil. */
const BILAN_ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const bilanEsc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>BILAN_ESC[c]);
function bilanDate(d){const t=typeof d==='number'?d:Date.parse(d);if(!isFinite(t))return '';return new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});}
function bilanToday(){return new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}
function bilanRec(x){
  if(!x||typeof x!=='object')return '';
  if(x.g==='jeux'){
    const info=GM_INFO[x.game],rh=x.rh?gmRhLabel(x.rh):'',lv=x.lvl&&GM_LV_TXT[x.lvl]?GM_LV_TXT[x.lvl]:'';
    const p=typeof x.pct==='number'&&isFinite(x.pct)?Math.round(x.pct):null;
    return [info?info.name:'Jeu',rh,lv].filter(Boolean).join(' · ')+(p!=null?' — '+p+' %'+(x.bpm?' à '+Math.round(x.bpm)+' BPM':''):'');
  }
  if(x.g==='mains'){
    const a=x.acc||{},hs=['l','r'].filter(h=>typeof a[h]==='number'&&isFinite(a[h]));
    return 'Mains'+(hs.length?' — '+hs.map(h=>(h==='l'?'gauche ':'droite ')+Math.round(a[h])+' %').join(', '):'')+(x.bpm?' à '+Math.round(x.bpm)+' BPM':'');
  }
  if(x.g==='pratique')return 'Jeu sur la batterie — '+(typeof x.pct==='number'&&isFinite(x.pct)?Math.round(x.pct):0)+' %'+(x.bpm?' à '+Math.round(x.bpm)+' BPM':'')+(x.n?' ('+Math.round(x.n)+' frappes)':'');
  return '';
}
function bilanHtml(){
  const rows=pr.s.filter(x=>x&&typeof x.d==='number'&&isFinite(x.d));
  const dayKey=d=>serDay(new Date(d));
  const days=new Set(rows.map(x=>dayKey(x.d)));
  const now=Date.now(),d30=new Set(rows.filter(x=>x.d>=now-30*864e5).map(x=>dayKey(x.d)));
  const t=new Date(),mon=new Date(t.getFullYear(),t.getMonth(),t.getDate()-((t.getDay()+6)%7)).getTime();
  const week=new Set(rows.filter(x=>x.d>=mon).map(x=>dayKey(x.d)));
  const last=rows.length?Math.max.apply(null,rows.map(x=>x.d)):null;
  const streak=typeof serStreak==='function'?serStreak():0;
  const skills=prSkills().filter(s=>s.v>0);
  const df=defiAll();
  const prof=exoSaved().map(e=>{const me=(df[e.name]||{}).me;return {name:e.name,s:me&&typeof me.s==='number'?Math.round(me.s):null,b:me&&typeof me.b==='number'?Math.round(me.b):null};});
  const recs=rows.slice().sort((x,y)=>y.d-x.d).slice(0,8).map(x=>({d:x.d,t:bilanRec(x)})).filter(r=>r.t);
  const esc=bilanEsc;
  let h='<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bilan de batterie — Poum Tchak</title><style>';
  h+='body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#20263a;background:#f4f2fb;margin:0;padding:24px;line-height:1.5}';
  h+='main{max-width:720px;margin:0 auto;background:#fff;border-radius:18px;padding:28px 30px;box-shadow:0 8px 30px rgba(40,30,90,.08)}';
  h+='header{border-bottom:3px solid #6C4CF1;padding-bottom:12px;margin-bottom:8px}.k{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#5B3DF5;margin:0 0 2px}';
  h+='h1{font-size:30px;line-height:1.1;margin:0 0 6px}h2{font-size:17px;margin:22px 0 8px;color:#35256f}.date{margin:0;color:#687086;font-size:14px}';
  h+='p{margin:6px 0}.kpis{display:flex;gap:10px;list-style:none;padding:0;margin:8px 0 0;flex-wrap:wrap}.kpis li{flex:1 1 150px;background:#f4f2fb;border-radius:12px;padding:10px 12px}.kpis b{display:block;font-size:26px;line-height:1.1;color:#5B3DF5}.kpis span{font-size:13px;color:#535b70}';
  h+='ul.plain{list-style:none;padding:0;margin:6px 0}ul.plain li{padding:6px 0;border-bottom:1px solid #eceaf5}ul.plain li:last-child{border-bottom:0}.lvl{display:inline-block;margin-left:4px;padding:1px 8px;border-radius:999px;background:#ece8ff;color:#4530a3;font-size:12px;font-weight:700}';
  h+='.rec .d{display:inline-block;min-width:122px;color:#687086;font-size:13px}.empty{color:#687086;font-style:italic}footer{margin-top:24px;padding-top:12px;border-top:1px solid #eceaf5;color:#687086;font-size:12px}';
  h+='@media print{body{background:#fff;padding:0}main{box-shadow:none;padding:0;max-width:none}section{break-inside:avoid}}'; 
  h+='</style></head><body><main>';
  h+='<header><p class="k">Poum Tchak</p><h1>Bilan de batterie</h1><p class="date">Édité le '+esc(bilanToday())+'</p></header>';
  h+='<section><h2>En bref</h2><ul class="kpis"><li><b>'+rows.length+'</b><span>résultat'+(rows.length>1?'s':'')+' enregistré'+(rows.length>1?'s':'')+'</span></li><li><b>'+days.size+'</b><span>jour'+(days.size>1?'s':'')+' de pratique</span></li><li><b>'+streak+'</b><span>jour'+(streak>1?'s':'')+' de suite</span></li></ul></section>';
  h+='<section><h2>Régularité</h2><p>'+week.size+' '+(week.size>1?'jours joués':'jour joué')+' cette semaine, '+d30.size+' sur les 30 derniers jours.'+(last?' Dernier résultat le '+esc(bilanDate(last))+'.':'')+'</p></section>';
  h+='<section><h2>Points travaillés</h2>';
  h+=skills.length?'<ul class="plain">'+skills.map(s=>'<li><b>'+esc(s.name)+'</b> : '+esc(prUnit(s,s.v))+' <span class="lvl">'+(s.lv?esc(PR_LV[s.lv]):'en cours')+'</span></li>').join('')+'</ul>':'<p class="empty">Aucun point travaillé enregistré pour l\'instant.</p>';
  h+='</section>';
  if(prof.length)h+='<section><h2>Exercices de mon prof</h2><ul class="plain">'+prof.map(e=>'<li><b>'+esc(e.name)+'</b> : '+(e.s!=null?e.s+' % à '+e.b+' BPM':'pas encore de score enregistré')+'</li>').join('')+'</ul></section>';
  h+='<section><h2>Derniers résultats</h2>';
  h+=recs.length?'<ul class="plain">'+recs.map(r=>'<li class="rec"><span class="d">'+esc(bilanDate(r.d))+'</span> '+esc(r.t)+'</li>').join('')+'</ul>':'<p class="empty">Aucun résultat enregistré pour l\'instant : joue une première fois et reviens générer ce bilan.</p>';
  h+='</section><footer>Bilan généré sur cet appareil par Poum Tchak, le '+esc(bilanToday())+'.</footer></main></body></html>';
  return h;
}
function bilanExport(){
  const blob=new Blob([bilanHtml()],{type:'text/html;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='poum-tchak-bilan-'+serDay()+'.html';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  try{prToastTxt('Bilan prêt : ouvre le fichier pour le montrer à ton prof.');}catch(e){}
}
$('#acBilan').addEventListener('click',bilanExport);
/* Sauvegarde : toutes les clés poumtchak.* dans un fichier JSON, pour les retrouver après un effacement ou sur un autre appareil. */
const bk={pending:null};
function bkCollect(){const d={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf('poumtchak.')===0)d[k]=localStorage.getItem(k);}}catch(e){}return d;}
function bkSave(){
  const data=bkCollect(),n=Object.keys(data).length;
  const blob=new Blob([JSON.stringify({app:'poum-tchak',v:1,date:new Date().toISOString(),data})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='poumtchak-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  $('#bkMsg').textContent=n?'Fichier prêt : garde-le en lieu sûr (Drive, mail, ordinateur).':'Rien à sauvegarder pour l\'instant : joue d\'abord un peu !';
}
async function bkRead(file){
  bk.pending=null;$('#bkAsk').hidden=true;
  try{
    const o=JSON.parse(await file.text());
    if(!o||o.app!=='poum-tchak'||!o.data||typeof o.data!=='object')throw new Error();
    const keys=Object.keys(o.data).filter(k=>k.indexOf('poumtchak.')===0&&typeof o.data[k]==='string');
    if(!keys.length)throw new Error();
    bk.pending={data:o.data,keys};$('#bkAsk').hidden=false;
    $('#bkMsg').textContent='Sauvegarde du '+(o.date?new Date(o.date).toLocaleDateString('fr-FR'):'?')+' trouvée. Elle va remplacer tes progrès et réglages actuels sur cet appareil.';
  }catch(e){$('#bkMsg').textContent='Ce fichier n\'est pas une sauvegarde de Poum Tchak.';}
}
function bkApply(){
  if(!bk.pending)return;
  clearTimeout(saveTimer);saveTimer=null;window.__bkDone=true;
  try{Object.keys(bkCollect()).forEach(k=>localStorage.removeItem(k));bk.pending.keys.forEach(k=>localStorage.setItem(k,bk.pending.data[k]));}
  catch(e){window.__bkDone=false;$('#bkMsg').textContent='Impossible d\'écrire sur cet appareil (plus de place ?).';return;}
  $('#bkMsg').textContent='Progression restaurée. L\'appli redémarre…';
  setTimeout(()=>location.reload(),600);
}
$('#bkSave').addEventListener('click',bkSave);
$('#bkLoad').addEventListener('click',()=>$('#bkFile').click());
$('#bkFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)bkRead(f);e.target.value='';});
$('#bkYes').addEventListener('click',bkApply);
$('#bkNo').addEventListener('click',()=>{bk.pending=null;$('#bkAsk').hidden=true;$('#bkMsg').textContent='';});
/* ---------- Mes autres appareils : chants importés et progression d'un appareil à l'autre ----------
   Un appareil affiche un code à 6 chiffres, l'autre le tape. Les deux se parlent en direct (WebRTC, la même
   bibliothèque PeerJS que le relais de la batterie : son service gratuit ne sert qu'à se trouver, les chants
   ne passent pas par lui et ne sont jamais mis en ligne). Chacun envoie sa progression et la liste de ses
   chants ; chacun demande les chants qui lui manquent. La progression est fusionnée sans jamais rien baisser :
   on garde le meilleur des deux. Un chant déjà présent n'est ni renvoyé ni remplacé. */
const SY_PRE='poumtchak-appareils-',SY_CHUNK=131072,SY_WAIT=10*60*1000;
/* propres à l'appareil : on ne les envoie pas (calage du son, relais, partie en cours, volets ouverts…) */
const SY_SKIP=/^poumtchak\.(calib|relais\.|install|plis$|jeux\.enCours$|jeux\.arret$|bienvenue$)/;
const sy={role:null,peer:null,conn:null,code:'',timer:0,hi:false,peerWant:null,sentAll:false,want:new Set(),got:0,sent:0,toSend:0,inc:{},finSent:false,peerFin:false,merged:null,bad:''};
const syJ=s=>{try{return JSON.parse(s);}catch(e){return undefined;}};
const syObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const syNum=v=>typeof v==='number'&&isFinite(v)?v:(+v||0);
/* Fusion d'une clé présente des deux côtés. Rend la nouvelle valeur, ou null pour garder celle de l'appareil. */
const SY_MERGE={
  /* Parcours : une leçon faite d'un côté est faite ; on garde les meilleures étoiles et la leçon la plus avancée */
  'poumtchak.parcours'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a};
    o.done={...(syObj(a.done)?a.done:{})};if(syObj(b.done))for(const k in b.done)o.done[k]=Math.max(syNum(o.done[k]),syNum(b.done[k]))||1;
    o.cr={...(syObj(a.cr)?a.cr:{})};if(syObj(b.cr))for(const k in b.cr)o.cr[k]=Math.max(syNum(o.cr[k]),syNum(b.cr[k]));
    o.chest={...(syObj(b.chest)?b.chest:{}),...(syObj(a.chest)?a.chest:{})};
    o.nf=!!(a.nf||b.nf);
    const ix=id=>typeof PC_STEPS!=='undefined'?PC_STEPS.findIndex(x=>x.id===id):-1;
    if(ix(b.cur)>ix(a.cur))o.cur=b.cur;
    return o;
  },
  /* Série : les points les plus hauts, la série du jour joué le plus récent */
  'poumtchak.serie'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a};
    o.xp=Math.max(syNum(a.xp),syNum(b.xp));
    const la=String(a.last||''),lb=String(b.last||'');
    if(lb>la){o.last=lb;o.streak=syNum(b.streak);}else if(lb===la)o.streak=Math.max(syNum(a.streak),syNum(b.streak));
    const da=String(a.day||''),db=String(b.day||'');
    if(db>da){o.day=db;o.n=syNum(b.n);}else if(db===da)o.n=Math.max(syNum(a.n),syNum(b.n));
    return o;
  },
  /* Historique des progrès : les séances des deux appareils, sans doublon */
  'poumtchak.progres'(a,b){
    if(!syObj(a)||!syObj(b))return null;
    const uni=(x,y,max)=>{const m=new Map();[...(Array.isArray(x)?x:[]),...(Array.isArray(y)?y:[])].forEach(e=>{const k=JSON.stringify(e);if(!m.has(k))m.set(k,e);});
      return [...m.values()].sort((p,q)=>syNum(p&&p.d)-syNum(q&&q.d)).slice(-max);};
    const o={...a,s:uni(a.s,b.s,400),place:uni(a.place,b.place,120),trad:{...(syObj(a.trad)?a.trad:{})}};
    if(syObj(b.trad))for(const k in b.trad)o.trad[k]=Math.max(syNum(o.trad[k]),syNum(b.trad[k]));
    return o;
  },
  /* Tempos qui montent : par exercice, celui qui est allé le plus loin */
  'poumtchak.prog'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a};
    for(const k in b){const x=o[k],y=b[k];if(!syObj(y))continue;
      if(!syObj(x)||syNum(y.bpm)>syNum(x.bpm)||(syNum(y.bpm)===syNum(x.bpm)&&syNum(y.wins)>syNum(x.wins)))o[k]=y;}
    return o;
  },
  /* Records : par partie, le meilleur score */
  'poumtchak.record'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a};
    for(const k in b){if(!syObj(b[k]))continue;if(!syObj(o[k])||syNum(b[k].pts)>syNum(o[k].pts))o[k]=b[k];}
    const ks=Object.keys(o);if(ks.length>80)ks.sort((p,q)=>syNum(o[p].d)-syNum(o[q].d)).slice(0,ks.length-80).forEach(k=>delete o[k]);
    return o;
  },
  /* Playlists : on ajoute celles qui manquent, et les chants qui manquent à une même playlist */
  'poumtchak.playlists'(a,b){
    if(!Array.isArray(a)||!Array.isArray(b))return null;const o=a.map(p=>({...p,items:Array.isArray(p.items)?p.items.slice():[]}));
    for(const p of b){if(!p||!p.id||!Array.isArray(p.items))continue;
      const m=o.find(x=>x.id===p.id)||o.find(x=>x.name===p.name);
      if(m)p.items.forEach(i=>{if(typeof i==='string'&&!m.items.includes(i)&&m.items.length<200)m.items.push(i);});else o.push(p);}
    return o;
  },
  /* Exercices gardés (du prof) : on ajoute ceux qui manquent, par nom */
  'poumtchak.exos'(a,b){
    if(!Array.isArray(a)||!Array.isArray(b))return null;const o=a.slice(),n=new Set(a.map(e=>e&&e.name));
    b.forEach(e=>{if(e&&typeof e.name==='string'&&!n.has(e.name)){o.push(e);n.add(e.name);}});return o;
  },
  /* Récompenses : ce qui est gagné d'un côté est gagné ; compteurs au plus haut ; ce qui est porté reste celui de l'appareil */
  'poumtchak.recompenses'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a,got:{...(syObj(b.got)?b.got:{}),...(syObj(a.got)?a.got:{})}};
    for(const k of ['midi','days','lv'])o[k]=Math.max(syNum(a[k]),syNum(b[k]));
    if(String(b.dl||'')>String(a.dl||''))o.dl=b.dl;
    return o;
  },
  'poumtchak.mainsexo'(a,b){return syObj(a)&&syObj(b)?{...b,...a}:null;},
  'poumtchak.jeux.vus'(a,b){return syObj(a)&&syObj(b)?{...b,...a}:null;},
  /* Reprises et chants du dimanche : par chant, la plus récente */
  'poumtchak.jeux.reprises'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a};
    for(const k in b)if(syObj(b[k])&&(!syObj(o[k])||syNum(b[k].d)>syNum(o[k].d)))o[k]=b[k];
    return o;
  },
  'poumtchak.dimanche'(a,b){
    if(!syObj(a)||!syObj(b))return null;const o={...a,s:{...(syObj(a.s)?a.s:{})}};
    if(syObj(b.s))for(const k in b.s)if(syObj(b.s[k])&&(!syObj(o.s[k])||syNum(b.s[k].d)>syNum(o.s[k].d)))o.s[k]=b.s[k];
    if(!o.pl&&b.pl)o.pl=b.pl;if(!Array.isArray(o.reg)&&Array.isArray(b.reg))o.reg=b.reg;
    return o;
  },
  /* Cartes des chants corrigées : celle de l'appareil reste, celles qui manquent s'ajoutent */
  'poumtchak.carte'(a,b){return syObj(a)&&syObj(b)?{...b,...a}:null;},
  /* Réglages et rythmes : les réglages restent ceux de l'appareil ; seuls les grooves enregistrés s'ajoutent */
  'poumtchak.v2'(a,b){
    if(!syObj(a)||!syObj(b)||!Array.isArray(b.grooves))return null;
    const g=Array.isArray(a.grooves)?a.grooves.slice():[],n=new Set(g.map(x=>x&&x.n));
    b.grooves.forEach(x=>{if(x&&typeof x.n==='string'&&!n.has(x.n)&&g.length<200){g.push(x);n.add(x.n);}});
    return g.length===(Array.isArray(a.grooves)?a.grooves.length:0)?null:{...a,grooves:g};
  }
};
/* La progression de l'autre appareil fusionnée dans la mienne : rend {clé: valeur} à écrire (seulement ce qui change) */
function syMergeAll(mine,theirs){
  const out={};
  for(const k of Object.keys(theirs||{})){
    const v=theirs[k];if(k.indexOf('poumtchak.')!==0||typeof v!=='string'||SY_SKIP.test(k))continue;
    const cur=mine[k];
    if(cur==null){out[k]=v;continue;}        // absent ici : on le prend
    if(cur===v||!SY_MERGE[k])continue;        // ailleurs : ce qui est sur l'appareil reste
    const a=syJ(cur),b=syJ(v);if(a===undefined||b===undefined)continue;
    let r=null;try{r=SY_MERGE[k](a,b);}catch(e){r=null;}
    if(r!=null){const s=JSON.stringify(r);if(s!==cur)out[k]=s;}
  }
  return out;
}
const syDevice=()=>/OculusBrowser|Quest/i.test(navigator.userAgent)?'du casque':/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?'du téléphone':'de l\'ordinateur';
function sySay(t){const m=$('#syMsg');if(m)m.textContent=t;}
/* un chant gardé ici, remis dans le format d'un fichier .poumtchak : l'autre appareil le vérifie comme un import */
function syPack(meta,audio){
  const drums=IDS.slice();
  const hb=new TextEncoder().encode(JSON.stringify({id:meta.id,title:meta.title,bpm:meta.bpm,dur:meta.dur,drums,
    notes:meta.notes.map(n=>[n[0],n[1],drums.indexOf(n[2])]),downbeats:meta.downbeats||[],tags:meta.tags||[]}));
  const out=new Uint8Array(9+hb.length+audio.byteLength);
  out.set([0x50,0x54,0x43,0x48,1]);new DataView(out.buffer).setUint32(5,hb.length,true);
  out.set(hb,9);out.set(new Uint8Array(audio),9+hb.length);
  return out.buffer;
}
function syReset(){
  clearTimeout(sy.timer);
  try{sy.conn&&sy.conn.close();}catch(e){}try{sy.peer&&sy.peer.destroy();}catch(e){}
  Object.assign(sy,{role:null,peer:null,conn:null,code:'',timer:0,hi:false,peerWant:null,sentAll:false,want:new Set(),got:0,sent:0,toSend:0,inc:{},finSent:false,peerFin:false,merged:null,bad:'',dev:'',ended:false});
  $('#syBig').hidden=true;$('#syShow').textContent='Afficher un code';$('#syJoin').textContent='Relier';
}
function syStatus(){
  const parts=[];
  if(sy.want.size+sy.got)parts.push('chants reçus : '+sy.got+'/'+(sy.want.size+sy.got));
  if(sy.toSend)parts.push('chants envoyés : '+sy.sent+'/'+sy.toSend);
  sySay('Relié à l\'autre appareil ✓ '+(parts.length?parts.join(' · ')+'. Garde les deux écrans allumés.':'On compare…'));
}
/* les messages sont écoutés dès la liaison : un « bonjour » arrivé avant notre ouverture attend son tour */
function syListen(c){const q=[];c.on('data',d=>{if(sy.conn===c){while(q.length)syOnData(q.shift()).catch(()=>{});syOnData(d).catch(()=>{});}else if(q.length<50)q.push(d);});c.__syQ=q;}
/* attendre que le canal se vide un peu avant d'envoyer la suite (un chant fait plusieurs Mo) */
const syDrain=c=>new Promise(ok=>{const f=()=>{const dc=c.dataChannel;if(!sy.conn)return ok();if((dc&&dc.bufferedAmount>2e6)||(c.bufferSize||0)>4)setTimeout(f,40);else ok();};f();});
async function syStart(c){
  sy.conn=c;clearTimeout(sy.timer);$('#syBig').hidden=true;
  c.on('close',()=>{if(sy.conn===c&&!(sy.finSent&&sy.peerFin))syEnd(false);});
  const q=c.__syQ||[];while(q.length)syOnData(q.shift()).catch(()=>{});
  const mine=bkCollect();Object.keys(mine).forEach(k=>{if(SY_SKIP.test(k))delete mine[k];});
  c.send({t:'hi',v:1,dev:syDevice(),data:mine,songs:gm.songs.map(s=>({id:s.id,title:s.title}))});
  syStatus();
}
async function syOnData(d){
  if(!d||typeof d!=='object'||!sy.conn)return;
  const c=sy.conn;
  if(d.t==='hi'&&!sy.hi){
    sy.hi=true;sy.dev=['du casque','du téléphone','de l\'ordinateur'].includes(d.dev)?d.dev:'de l\'autre appareil';
    sy.merged=syObj(d.data)?syMergeAll(bkCollect(),d.data):{};
    const have=new Set(gm.songs.map(s=>s.id));
    const want=(Array.isArray(d.songs)?d.songs:[]).map(s=>s&&s.id).filter(id=>typeof id==='string'&&!have.has(id)).slice(0,500);
    sy.want=new Set(want);c.send({t:'want',ids:want});syStatus();syCheck();
  }else if(d.t==='want'&&sy.peerWant===null){
    const have=new Set(gm.songs.map(s=>s.id));
    sy.peerWant=(Array.isArray(d.ids)?d.ids:[]).filter(id=>have.has(id));sy.toSend=sy.peerWant.length;syStatus();
    for(const id of sy.peerWant){
      if(sy.conn!==c)return;
      let buf;
      try{
        const meta=gm.songs.find(s=>s.id===id);
        const audio=await gmDbDo('readonly',tx=>tx.objectStore('audio').get(id));
        if(!meta||!audio)throw new Error();buf=syPack(meta,audio);
      }catch(e){c.send({t:'song',id,i:0,n:0});sy.sent++;continue;}
      const n=Math.ceil(buf.byteLength/SY_CHUNK);
      for(let i=0;i<n;i++){await syDrain(c);if(sy.conn!==c)return;c.send({t:'song',id,i,n,b:buf.slice(i*SY_CHUNK,(i+1)*SY_CHUNK)});}
      sy.sent++;syStatus();
    }
    sy.sentAll=true;syCheck();
  }else if(d.t==='song'&&typeof d.id==='string'&&sy.want.has(d.id)){
    const n=d.n|0;
    if(n<=0){sy.want.delete(d.id);sy.bad+=(sy.bad?', ':'')+d.id;syStatus();syCheck();return;}
    const p=sy.inc[d.id]||(sy.inc[d.id]={n,parts:[],k:0});
    if(d.i>=0&&d.i<n&&!p.parts[d.i]&&d.b){p.parts[d.i]=d.b instanceof ArrayBuffer?d.b:(d.b.buffer?d.b.buffer.slice(d.b.byteOffset,d.b.byteOffset+d.b.byteLength):d.b);p.k++;}
    if(p.k<p.n)return;
    delete sy.inc[d.id];
    const len=p.parts.reduce((a,b)=>a+b.byteLength,0),u=new Uint8Array(len);let o=0;p.parts.forEach(b=>{u.set(new Uint8Array(b),o);o+=b.byteLength;});
    try{
      const song=gmParseSong(u.buffer);const {audio,...meta}=song;
      if(!gm.songs.some(s=>s.id===song.id))await gmDbDo('readwrite',tx=>{tx.objectStore('meta').put(meta);tx.objectStore('audio').put(audio,song.id);});
      sy.got++;
    }catch(e){sy.bad+=(sy.bad?', ':'')+(e&&e.name==='QuotaExceededError'?'plus de place sur cet appareil':d.id);}
    sy.want.delete(d.id);  // seulement une fois le chant rangé : la fin ne doit pas passer avant
    syStatus();syCheck();
  }else if(d.t==='fin'){sy.peerFin=true;syCheck();}
}
function syCheck(){
  if(!sy.conn||!sy.hi||!sy.sentAll||sy.want.size)return;
  if(!sy.finSent){sy.finSent=true;sy.conn.send({t:'fin'});}
  if(sy.peerFin)syEnd(true);
}
/* fin (réussie ou coupée) : ce qui est arrivé est gardé ; si la progression a changé, l'appli redémarre pour la lire */
async function syEnd(ok){
  const merged=sy.merged||{},got=sy.got,bad=sy.bad,dev=sy.dev||'de l\'autre appareil';
  if(sy.ended)return;sy.ended=true;
  sy.merged=null;
  setTimeout(syReset,ok?800:0);
  if(got&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if(got){await gmLoadSongs();gmSave();}
  const ks=Object.keys(merged);
  let txt=(ok?'Terminé ✓ ':'La liaison a été coupée. Ce qui est arrivé est gardé ; relie à nouveau pour finir. ')+
    (got?got+(got>1?' chants reçus ':' chant reçu ')+dev+'. ':ok?'Aucun chant à recevoir. ':'')+
    (bad?'Non reçus : '+bad+'. ':'');
  if(ks.length){
    clearTimeout(saveTimer);saveTimer=null;window.__bkDone=true;
    try{ks.forEach(k=>localStorage.setItem(k,merged[k]));}
    catch(e){window.__bkDone=false;sySay(txt+'Impossible d\'écrire la progression sur cet appareil (plus de place ?).');return;}
    sySay(txt+'Progression mise à jour, l\'appli redémarre…');
    setTimeout(()=>location.reload(),2500);
  }else sySay(txt+(ok?'Ta progression était déjà à jour.':''));
}
async function syShow(){
  if(sy.role){syReset();sySay('Arrêté.');return;}
  sySay('Préparation…');
  let P;try{P=await rlLoad();}catch(e){sySay('La liaison n\'a pas pu se charger : vérifie le réseau.');return;}
  const code=String(Math.floor(100000+Math.random()*900000));
  sy.role='show';sy.code=code;$('#syShow').textContent='Arrêter';
  const peer=new P.Peer(SY_PRE+code);sy.peer=peer;
  peer.on('open',()=>{
    if(sy.peer!==peer)return;
    const b=$('#syBig');b.textContent=code.slice(0,3)+' '+code.slice(3);b.hidden=false;
    sySay('Sur l\'autre appareil : Réglages › Mes autres appareils, tape ce code puis « Relier ». Garde cette page ouverte.');
    sy.timer=setTimeout(()=>{if(sy.peer===peer&&!sy.conn){syReset();sySay('Code expiré : appuie à nouveau sur « Afficher un code ».');}},SY_WAIT);
  });
  peer.on('connection',c=>{if(sy.peer!==peer||sy.conn){try{c.close();}catch(e){}return;}syListen(c);c.on('open',()=>{if(!sy.conn)syStart(c);});});
  peer.on('error',e=>{
    if(sy.peer!==peer)return;
    if(e&&e.type==='unavailable-id'){syReset();syShow();return;}
    if(!sy.conn){syReset();sySay('Liaison : '+(e&&e.type==='network'?'pas de réseau':'erreur ('+(e&&e.type||'?')+')')+'.');}
  });
}
async function syJoin(){
  if(sy.role){syReset();sySay('Arrêté.');return;}
  const code=String($('#syCode').value||'').replace(/\D/g,'');
  if(code.length!==6){sySay('Tape le code à 6 chiffres affiché sur l\'autre appareil.');return;}
  sySay('Connexion à l\'autre appareil…');
  let P;try{P=await rlLoad();}catch(e){sySay('La liaison n\'a pas pu se charger : vérifie le réseau.');return;}
  sy.role='join';sy.code=code;$('#syJoin').textContent='Arrêter';
  const peer=new P.Peer();sy.peer=peer;
  peer.on('open',()=>{
    if(sy.peer!==peer)return;
    const c=peer.connect(SY_PRE+code,{reliable:true});syListen(c);
    c.on('open',()=>{if(sy.peer===peer&&!sy.conn)syStart(c);});
  });
  peer.on('error',e=>{
    if(sy.peer!==peer||sy.conn)return;
    syReset();sySay(e&&e.type==='peer-unavailable'?'Appareil introuvable : vérifie le code, et que l\'autre appareil l\'affiche encore.':'Liaison : '+(e&&e.type==='network'?'pas de réseau':'erreur ('+(e&&e.type||'?')+')')+'.');
  });
}
$('#syShow').addEventListener('click',()=>syShow());
$('#syJoin').addEventListener('click',()=>syJoin());
$('#syCode').addEventListener('keydown',e=>{if(e.key==='Enter')syJoin();});
$('#gmSyGo').addEventListener('click',()=>fsGo('#syShow'));
window.__sy={merge:syMergeAll,state:sy};
acRender();
fillDrumSelect();renderPick();renderDict();renderGrooves();updateWork();renderCal();
setBpm(state.bpm);
if(restored)renderAll();else applyPattern(PATTERNS[0]);
/* ---------- Poum, mon assistante ----------
   Pont explicite et privé avec Poum (assistante Muse de Victor), sans serveur ni clé :
   - chaque partie notée (prAdd) va dans un journal local ; « Envoyer à Poum » montre le texte exact (JSON poumtchak.journal v1) puis le partage ou le copie ;
     ce qui n'a pas été envoyé attend et part avec l'envoi suivant ;
   - Poum répond par un lien #poum=<JSON en base64url> ou un JSON collé (poumtchak.seance v1) : la séance du jour, prête en un bouton.
   Le même JSON pourra passer plus tard par un dépôt privé ou une petite API sans rien changer. Rien d'autre ne sort : ni nom, ni appareil, ni son, ni chant. */
const PM_KEY='poumtchak.poum',PM_GAP=30*60000;
let pm={j:[],env:0,plan:null,run:null};
try{const v=JSON.parse(localStorage.getItem(PM_KEY)||'null');if(v&&Array.isArray(v.j))pm={j:v.j,env:+v.env||0,plan:v.plan||null,run:v.run||null};}catch(e){}
let pmT0=0,pmArm=null,pmLast=null;
function pmSave(){try{localStorage.setItem(PM_KEY,JSON.stringify(pm));}catch(e){}}
const pmNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
function pmIso(t){const d=new Date(t),z=-d.getTimezoneOffset(),p=n=>String(Math.floor(Math.abs(n))).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':00'+(z<0?'-':'+')+p(z/60)+':'+p(z%60);}
const pmMode=()=>gm.vr?'vr':matchMedia('(pointer:coarse)').matches?'telephone':'ordinateur';
/* une partie notée -> une activité du journal */
function pmLog(x){
  const now=x.d||Date.now(),a={};
  if(x.g==='jeux'){
    const sc=gm.sc||{},offs=sc.offs||[],song=gm.song;
    if(song){a.type='chant';a.titre=song.title;
      if(dmLoop&&dmLoop.i!=null){try{a.passage=cmPassage(song.id,dmLoop.i,Math.max(dmLoop.i,dmLoop.j-1));}catch(e){}}
      a.tempo={original:Math.round(song.bpm||0)||undefined,joue:x.bpm};
      try{const st=dmStat(song.id);if(st.a!=null)a.rates=[cmPassage(song.id,st.a,st.z)];}catch(e){}
      if(x.pct>=80)a.reussis=[a.passage||'chant entier'];
      try{if(dmNext().includes(song.id))a.dimanche='prochain culte';}catch(e){}
    }else{const ex=gmExo(gm.rh);a.type='exercice';a.source=ex?'alexis':'rythme';a.titre=ex?ex.name:(gmRhLabel(gm.rh)||'Mon rythme');a.tempo={joue:x.bpm};}
    a.jeu=x.game;a.precision_pct=x.pct;
    if(offs.length>=8)a.regularite_pct=Math.round(100*offs.filter(o=>Math.abs(o)<=50).length/offs.length);
    a.batterie=x.src==='batterie'?'electronique':'ecran';
  }else if(x.g==='mains'){a.type='exercice';a.source='mains';a.titre='Mains '+(x.k||'');a.tempo={joue:x.bpm};
    const v=Object.values(x.acc||{});if(v.length)a.precision_pct=Math.round(v.reduce((s,n)=>s+n,0)/v.length);}
  else if(x.g==='pratique'){a.type='exercice';a.source='pratique';a.titre=gmRhLabel&&gmRhLabel(state.pattern)||'Rythme';a.tempo={joue:x.bpm};a.precision_pct=x.pct;}
  else return;
  const r=pm.run&&pmPlanOk()&&pm.run.live;
  if(r){a.seance_poum=pm.plan.id;const st=pm.plan.etapes[pm.run.i];if(st&&st.type==='defi'){a.type='defi';a.defi=st.titre;a.reussi=pmCrit(st,a);}}
  else if(a.type==='exercice'&&a.precision_pct!=null)a.reussi=a.precision_pct>=80;
  const start=pmT0&&now-pmT0<3*3600000?pmT0:now;pmT0=0;
  let s=pm.j[pm.j.length-1];
  if(!s||now-s.fin>PM_GAP){s={id:'s-'+pmIso(start).slice(0,16).replace(/\D/g,''),debut:start,fin:now,mode:pmMode(),activites:[]};pm.j.push(s);if(pm.j.length>120)pm.j.shift();}
  s.fin=now;if(gm.vr)s.mode='vr';s.activites.push(a);if(s.activites.length>40)s.activites.shift();
  pmSave();setTimeout(pmRender,0);
  return a;
}
function pmCrit(st,a){const c=st.critere||{};return (c.precision_pct==null||(a.precision_pct||0)>=c.precision_pct)&&(c.regularite_pct==null||(a.regularite_pct||0)>=c.regularite_pct);}
const pmPending=()=>pm.j.filter(s=>s.fin>pm.env);
/* le texte exact qui part chez Poum */
function pmText(all){
  const L=all?pm.j.filter(s=>s.fin>Date.now()-7*864e5):pmPending();
  const o={type:'poumtchak.journal',v:1,exporte:pmIso(Date.now()),depuis:pm.env?pmIso(pm.env):undefined,
    seances:L.map(s=>({id:s.id,debut:pmIso(s.debut),duree_min:Math.max(1,Math.round((s.fin-s.debut)/60000)),mode:s.mode,activites:s.activites}))};
  return {n:L.length,txt:'Poum Tchak → Poum : mes séances '+(all?'des 7 derniers jours':'depuis le dernier envoi')+'.\n'+JSON.stringify(o,null,1)};
}
function pmSend(all){
  const {n,txt}=pmText(all);
  const h='<button type="button" class="ib pr-x" id="pmX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>'+
    '<div class="pr-sec"><h3>Envoyer à Poum</h3>'+(n?'<p class="hint">Voici exactement ce qui part : '+n+' séance'+(n>1?'s':'')+'. Ni ton nom, ni ton appareil, ni le son, ni les chants : seulement les titres et les mesures.</p><pre class="pm-pre" id="pmPre"></pre>'+
    '<div class="row pr-btns">'+(navigator.share?'<button type="button" class="btn" id="pmShare">Partager avec Poum</button>':'')+'<button type="button" class="btn'+(navigator.share?' ghost':'')+'" id="pmCopy">Copier le texte</button></div>':
    '<p class="hint">Rien de nouveau depuis le dernier envoi.</p><div class="row pr-btns"><button type="button" class="btn ghost" id="pmAll">Renvoyer les 7 derniers jours</button></div>')+
    '<p class="hint" id="pmSent" role="status" aria-live="polite"></p></div>';
  sheetOpen(h);
  const pre=$('#pmPre');if(pre)pre.textContent=txt;
  $('#pmX').addEventListener('click',sheetClose);
  const done=m=>{pm.env=Date.now();pmSave();pmRender();$('#pmSent').textContent=m;};
  const b=$('#pmShare');if(b)b.addEventListener('click',()=>navigator.share({title:'Poum Tchak',text:txt}).then(()=>done('Envoyé. Les prochaines séances attendront le prochain envoi.'),()=>{}));
  const c=$('#pmCopy');if(c)c.addEventListener('click',()=>{const ok=()=>done('Copié : colle-le dans ta conversation avec Poum.');
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(ok,()=>{pmSel(pre);});else pmSel(pre);});
  const a=$('#pmAll');if(a)a.addEventListener('click',()=>pmSend(true));
  window.__pmLast=txt;
}
function pmSel(pre){const r=document.createRange();r.selectNodeContents(pre);const s=getSelection();s.removeAllRanges();s.addRange(r);$('#pmSent').textContent='Texte sélectionné : copie-le.';}
/* ---- réception ---- */
const pmStr=(v,n)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):undefined;
const pmNum=(v,a,b)=>typeof v==='number'&&isFinite(v)?Math.max(a,Math.min(b,Math.round(v))):undefined;
function pmClean(o){
  if(!o||o.type!=='poumtchak.seance'||!Array.isArray(o.etapes))return null;
  const T={chant:1,exercice:1,defi:1};
  const et=o.etapes.slice(0,6).filter(s=>s&&T[s.type]).map(s=>{
    const t=s.tempo,c=s.critere||{};
    return {type:s.type,titre:pmStr(s.titre,80),chant:pmStr(s.chant,80),exercice:pmStr(s.exercice,80),source:pmStr(s.source,20),passage:pmStr(s.passage,60),
      boucle:s.boucle===true||undefined,min:pmNum(s.min,1,30),
      tempo:typeof t==='number'?pmNum(t,30,240):t&&typeof t==='object'?{depart:pmNum(t.depart,30,240),cible:pmNum(t.cible,30,240),pas:pmNum(t.pas,1,20)}:undefined,
      critere:s.type==='defi'?{precision_pct:pmNum(c.precision_pct,0,100),regularite_pct:pmNum(c.regularite_pct,0,100),fois:pmNum(c.fois,1,5)}:undefined};
  }).filter(s=>s.titre||s.chant||s.exercice);
  if(!et.length)return null;
  const w=o.exercice_semaine;
  return {id:pmStr(o.id,40)||'p-'+Date.now(),pour:pmStr(o.pour,10),expire:pmStr(o.expire,10),message:pmStr(o.message,280),duree_min:pmNum(o.duree_min,1,30)||5,
    mode:o.mode==='vr'?'vr':'ecran',etapes:et,exercice_semaine:w&&pmStr(w.titre,80)?{titre:pmStr(w.titre,80),source:pmStr(w.source,60)}:undefined,prochain_pas:pmStr(o.prochain_pas,200),recu:Date.now()};
}
function pmParse(raw){
  raw=String(raw||'').trim();
  const m=raw.match(/#poum=([A-Za-z0-9_-]+)/);
  try{if(m)return pmClean(JSON.parse(unb64(m[1])));}catch(e){return null;}
  const a=raw.indexOf('{'),b=raw.lastIndexOf('}');if(a<0||b<a)return null;
  try{return pmClean(JSON.parse(raw.slice(a,b+1)));}catch(e){return null;}
}
function pmReceive(raw){
  const p=pmParse(raw);
  if(!p){showTab('accueil');pmFlash('Ce message de Poum n\'est pas lisible. Demande-lui de renvoyer la séance au format poumtchak.seance.');return false;}
  pm.plan=p;pm.run={i:0,res:[],live:false,n:0};pmSave();showTab('accueil');pmRender();
  const c=$('#pmCard');if(c)c.scrollIntoView({block:'nearest'});
  return true;
}
function pmFlash(t){const e=$('#pmMsg');if(e){e.textContent=t;e.hidden=false;}}
const pmToday=()=>pmIso(Date.now()).slice(0,10);
function pmPlanOk(){const p=pm.plan;return !!(p&&(!p.expire||p.expire>=pmToday()));}
/* trouver sur l'appareil */
function pmSong(t){const n=pmNorm(t);if(!n)return null;const L=dmSongs();return L.find(s=>pmNorm(s.title)===n)||L.find(s=>{const m=pmNorm(s.title);return m.includes(n)||n.includes(m);})||null;}
function pmExo(t){const n=pmNorm(t);if(!n)return null;const L=exoSaved();return L.find(e=>pmNorm(e.name)===n)||L.find(e=>{const m=pmNorm(e.name);return m.includes(n)||n.includes(m);})||null;}
function pmPart(song,pas){
  const n=pmNorm(pas);if(!n)return null;
  const mm=n.match(/(\d+)\D+(\d+)/)||n.match(/(\d+)/);
  const cp=cmParts(song.id);
  if(cp){const lab=cmLabels(cp.parts);const i=cp.parts.findIndex((p,j)=>pmNorm(lab[j])===n||pmNorm(CM_NAME[p.k])===n);
    if(i<0){const k=cp.parts.findIndex((p,j)=>pmNorm(lab[j]).includes(n)||n.includes(pmNorm(CM_NAME[p.k])));if(k>=0&&!mm)return cp.parts[k];}
    else return cp.parts[i];}
  if(mm){const a=Math.max(0,+mm[1]-1),z=+(mm[2]||mm[1]);return {a,z:Math.max(a+1,z)};}
  return null;
}
/* chaque étape : ce qu'on joue vraiment, ou pourquoi on ne peut pas */
function pmResolve(st){
  const ct=st.type==='chant'?st.titre:st.chant,et=st.type==='exercice'?st.titre:st.exercice;
  if(ct){const s=pmSong(ct);if(!s)return {miss:'« '+ct+' » n\'est pas sur cet appareil : importe-le (Mes chants) ou relie tes appareils dans Réglages.'};
    const p=st.passage?pmPart(s,st.passage):null;return {song:s,part:p,missPart:st.passage&&!p?'passage « '+st.passage+' » introuvable, chant entier':''};}
  if(et){const e=pmExo(et);if(!e)return {miss:'L\'exercice « '+et+' » n\'est pas sur cet appareil : garde-le depuis Mots ou relie tes appareils.'};return {exo:e};}
  /* défi sans cible : il porte sur l'étape d'avant */
  const i=pm.plan.etapes.indexOf(st);for(let j=i-1;j>=0;j--){const r=pmResolve(pm.plan.etapes[j]);if(!r.miss)return r;}
  return {miss:'Ce défi n\'a rien à jouer sur cet appareil.'};
}
function pmTempo(st){const t=st.tempo;if(!t)return 0;if(typeof t==='number')return t;const r=pm.run&&pm.run.t&&pm.run.t[pm.plan.etapes.indexOf(st)];return r||t.depart||0;}
function pmNextIdx(from){const E=pm.plan.etapes;for(let i=from;i<E.length;i++)if(!pmResolve(E[i]).miss)return i;return -1;}
/* lance l'étape en cours ; vr=true : dans le casque */
async function pmGo(vr){
  if(!pmPlanOk())return;
  const i=pmNextIdx(pm.run.i);if(i<0){pmRender();return;}
  pm.run.i=i;pm.run.live=true;pmSave();
  const st=pm.plan.etapes[i],r=pmResolve(st),bpm=pmTempo(st);
  sheetClose();
  if(gm.game==='ecoute'||gm.game==='vr')gm.game='couloirs';
  gm.pl=null;dmLoop=null;
  if(r.song){gm.rh='chant:'+r.song.id;pmArm={rate:bpm&&r.song.bpm?Math.min(1,bpm/r.song.bpm):0};if(r.part)dmLoop={i:r.part.a,j:r.part.z};}
  else{gm.rh='exo:'+r.exo.name;pmArm={rate:0};if(bpm&&typeof gmSetBpm==='function')gmSetBpm(bpm);}
  gmSave();
  if(vr){ensureAudio();gm.fixRate=pmArm.rate;pmArm=null;try{const m=vrMod||await vrLoad();await m.enter(vrApi,{preview:vrPreview,autostart:'jeu'});}catch(e){pmFlash('Impossible d\'entrer en VR'+(e&&e.message?' : '+e.message:'')+'.');}return;}
  gmLaunch(dmLoop?{at:dmLoop.i,unit:'mesure',sc:{perfect:0,good:0,approx:0,miss:0,extra:0,streak:0,best:0,pts:0,offs:[]}}:null);
}
/* appelé au début de chaque partie */
function pmLaunchHook(){pmT0=Date.now();if(pmArm){gm.fixRate=pmArm.rate;pmArm=null;}else if(pm.run&&pm.run.live&&!gm.vr){pm.run.live=false;pmSave();}}
/* fin d'une partie de la séance de Poum : on avance, et le bilan propose la suite */
function pmAfterGame(a){
  if(!pm.run||!pm.run.live||!pmPlanOk()||!a)return;
  gm.fixRate=0;pm.run.live=false;
  const E=pm.plan.etapes,i=pm.run.i,st=E[i];
  const ok=st.type==='defi'?pmCrit(st,a):(a.precision_pct||0)>=60;
  pm.run.res[i]=pm.run.res[i]||{n:0,ok:0,p:[]};const R=pm.run.res[i];R.n++;if(ok)R.ok++;R.p.push(a.precision_pct||0);
  let again='';
  const t=st.tempo;
  if(ok&&t&&typeof t==='object'&&t.cible&&pmTempo(st)<t.cible){pm.run.t=pm.run.t||{};pm.run.t[i]=Math.min(t.cible,pmTempo(st)+(t.pas||5));again='Remonter à '+pm.run.t[i]+' BPM';}
  else if(!ok&&st.type!=='defi'&&a.tempo&&a.tempo.joue){pm.run.t=pm.run.t||{};pm.run.t[i]=Math.max(40,(pmTempo(st)||a.tempo.joue)-5);again='Encore, un peu plus lent ('+pm.run.t[i]+' BPM)';}
  else if(st.type==='defi'&&st.critere&&st.critere.fois>1&&R.ok<st.critere.fois)again='Encore une fois ('+R.ok+'/'+st.critere.fois+')';
  else if(st.type==='defi'&&!ok)again='Retenter le défi';
  const nx=again?i:pmNextIdx(i+1);
  if(!again)pm.run.i=nx<0?E.length:nx;
  pmSave();pmRender();
  setTimeout(()=>{
    const box=$('#mnRes');if(box.hidden||box.querySelector('#pmNext'))return;
    const host=box.querySelector('.pr-btns')||box.querySelector('.pr-in');if(!host)return;
    const sec=document.createElement('div');sec.className='pr-sec pm-end';
    const k=E.length,fin=!again&&nx<0;
    let h='<p class="pr-k">Séance de Poum · étape '+(i+1)+' sur '+k+'</p>';
    if(st.type==='defi')h+='<p>'+(ok?'Défi réussi ✓':'Pas encore : le défi reste là, sans pression.')+'</p>';
    const prev=pmPrev(a);if(prev!=null)h+='<p>'+esc(a.titre)+' : '+prev+' % la dernière fois, '+a.precision_pct+' % aujourd\'hui'+(a.precision_pct>prev?' ↑':'')+'.</p>';
    if(fin){h+='<p><b>Séance finie ✓</b> Merci d\'avoir pris ce moment.</p>'+(pm.plan.prochain_pas?'<p>Prochain petit pas : '+esc(pm.plan.prochain_pas)+'</p>':'');}
    sec.innerHTML=h;host.parentNode.insertBefore(sec,host);
    const b=document.createElement('button');b.type='button';b.className='btn';b.id='pmNext';
    b.textContent=fin?'Envoyer le bilan à Poum':again||('Étape suivante : '+pmStepName(E[nx])+' ›');
    b.addEventListener('click',()=>{if(fin){sheetClose();pmSend();}else pmGo(false);});host.prepend(b);
  },120);
}
function pmPrev(a){for(let j=pm.j.length-1;j>=0;j--){const L=pm.j[j].activites;for(let k=L.length-1;k>=0;k--){const b=L[k];if(b!==a&&b.titre===a.titre&&b.precision_pct!=null&&b.passage==a.passage)return b.precision_pct;}}return null;}
function pmStepName(st){const r=pmResolve(st);const n=r.song?r.song.title:r.exo?r.exo.name:(st.titre||st.chant||st.exercice);return st.type==='defi'?'défi':n;}
/* carte de l'Accueil */
function pmRender(){
  const c=$('#pmCard');if(!c)return;
  const n=pmPending().length,ok=pmPlanOk(),p=pm.plan;
  $('#pmQ').textContent=n?n+' séance'+(n>1?'s':'')+' à envoyer à Poum':'Tout est envoyé à Poum.';
  $('#rgPmQ').textContent=$('#pmQ').textContent;
  $('#pmSendA').hidden=!n;
  c.hidden=!ok&&!n;
  const box=$('#pmPlan');box.hidden=!ok;if(!ok)return;
  const E=p.etapes,R=E.map(pmResolve),i=pmNextIdx(pm.run.i),fin=i<0;
  $('#pmSay').textContent=p.message||'Ta séance du jour est prête.';
  const ul=$('#pmSteps');ul.textContent='';
  E.forEach((st,j)=>{const li=el('li',R[j].miss?'miss':j<pm.run.i||(fin&&!R[j].miss)?'done':j===i?'cur':'');
    const nm=st.type==='defi'?'Défi : '+(st.titre||''):(R[j].song?R[j].song.title:R[j].exo?R[j].exo.name:st.titre);
    const t=pmTempo(st);
    li.appendChild(el('b',null,nm));
    li.appendChild(el('small',null,R[j].miss||[st.passage&&R[j].part?st.passage:'',R[j].missPart,st.boucle?'en boucle':'',t?t+' BPM':'',st.min?st.min+' min':''].filter(Boolean).join(' · ')));
    ul.appendChild(li);});
  const w=$('#pmWeek');w.hidden=!p.exercice_semaine;if(p.exercice_semaine)w.textContent='Exercice de la semaine : '+p.exercice_semaine.titre+(p.exercice_semaine.source?' ('+p.exercice_semaine.source+')':'');
  const go=$('#pmGo'),vr=$('#pmGoVR'),canVR=!$('#gmVR').hidden;
  go.hidden=fin;vr.hidden=fin||!canVR;
  const lbl=(pm.run.i>0||pm.run.res.length?'Continuer':'Jouer')+' '+p.duree_min+' min';
  if(canVR&&p.mode==='vr'){vr.className='btn';go.className='btn ghost';vr.textContent='🥽 '+lbl+' dans le casque';go.textContent='Sur l\'écran';}
  else{go.className='btn';vr.className='btn ghost';go.textContent='▶ '+lbl;vr.textContent='🥽 Dans le casque';}
  $('#pmDone').hidden=!fin;
  $('#pmDone').textContent=fin?(R.every(r=>r.miss)?'Rien de cette séance n\'est sur cet appareil.':'Séance finie ✓'+(p.prochain_pas?' Prochain petit pas : '+p.prochain_pas:'')):'';
}
$('#pmGo').addEventListener('click',()=>pmGo(false));
$('#pmGoVR').addEventListener('click',()=>pmGo(true));
$('#pmSendA').addEventListener('click',()=>pmSend());
$('#rgPmSend').addEventListener('click',()=>pmSend());
$('#rgPmOpen').addEventListener('click',()=>{const v=$('#rgPmIn').value;if(pmReceive(v))$('#rgPmIn').value='';else $('#rgPmMsg').textContent='Je ne trouve pas de séance dans ce texte.';});
pmRender();
if(navigator.webdriver)window.__pm={get s(){return pm;},log:pmLog,text:pmText,parse:pmParse,receive:pmReceive,render:pmRender};
readHash();
window.addEventListener('hashchange',readHash);
updateLiveButton();
/* Les sons de batterie sont dans un script placé après celui-ci : on attend qu'il soit lu. */
if(SAMPLED[state.sound]){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setSound(state.sound,true));
  else setSound(state.sound,true);
}
/* ---------- Chercher une fonction ----------
   Comme « Rechercher » dans Excel : on écrit ce qu'on veut faire, avec ses mots,
   et l'appli emmène au bon endroit (page, plis ouverts) et le montre en couleur.
   Une liste écrite à la main (avec des synonymes) passe d'abord, puis tout ce qui
   a un titre dans les pages (étiquettes, boutons, plis), indexé à l'ouverture. */
const FS_NORM=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
/* t : titre affiché, k : autres mots qui mènent ici, go : '#id', 'tab:page' ou '?texte' (titre h3/pli/étiquette qui commence par ce texte) */
const FS_STOP=new Set('le la les l un une des de du d au aux a et ou en dans sur pour par avec sans je j me m mon ma mes ton ta tes son sa ses comment ou quoi quel quelle est c ca ce cette faire fait trouver trouve veux voudrais peux puis on y il elle se s qui que qu ne pas plus'.split(' '));
const FS_STEM=w=>w.length<5?w:w.replace(/(ations?|ements?|ages?|eurs?|euses?|ions?|ees?|ers?|ez|es|e|s)$/,'');
function FS_ONE(a,b){
  if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i);
}
const FS_LIST=[
  {t:'Importer des chants',k:'ajouter mes chants chanson musique morceau fichier zip mp3 poumtchak telecharger charger nouveau chant louange',go:'#gmImp'},
  {t:'Créer une playlist',k:'nouvelle playlist liste enchainer plusieurs chants a la suite programme setlist',go:'#gmPlNew'},
  {t:'Jouer une playlist',k:'playlists mes listes enchainer chant suivant',go:'#lab-gmPl'},
  {t:'Mes chants',k:'chants importes choisir un chant supprimer retirer chanson partition partitions louange culte',go:'#lab-gmCh'},
  {t:'Chants libres, prêts à jouer',k:'chanson gratuite musique sans importer',go:'#gmFree'},
  {t:'Choisir un jeu',k:'couloirs rebonds orbite ecoute puis rejoue changer de jeu partie',go:'#gmGames'},
  {t:'Choisir la musique ou le rythme',k:'rythmes rock musique changer ma partie',go:'#gmMusic'},
  {t:'Vitesse du jeu',k:'tempo bpm ralentir accelerer plus lent plus vite',go:'#lab-gmBpm'},
  {t:'Difficulté : nombre de notes',k:'facile difficile niveau moins de notes',go:'#lab-gmLv'},
  {t:'Droit à l\'erreur',k:'sans echec tolerance perdre jauge erreurs',go:'#lab-gmTol'},
  {t:'Métronome',k:'clic tic tac battement metronome tempo',go:'#lab-gmClick'},
  {t:'Jouer en VR',k:'casque quest meta realite virtuelle 3d vr voir ma piece passthrough',go:'#gmVR'},
  {t:'Ma batterie électronique',k:'midi usb cable alesis nitro brancher e drum electronique vraie batterie pedale grosse caisse charley pads module ordinateur',go:'#rgMidi'},
  {t:'Régler le retard du son',k:'latence decalage bluetooth retard calage caler synchro synchroniser en retard en avance casque ecouteurs son decale',go:'#rgCal'},
  {t:'Noms des fûts sur les pads',k:'nom noms fut futs pads onomatopees mots ecrits etiquettes grosse caisse claire',go:'#rgWordsH'},
  {t:'Quand ralentir',k:'ralentir ralenti trop tot tard coince vitesse lent ralentissement',go:'#lab-gmSlowS'},
  {t:'Calage du son pendant le jeu',k:'latence decalage retard caler synchro bluetooth plus tot plus tard',go:'#lab-gmOff'},
  {t:'Partager ma batterie (casque VR)',k:'relais quest batterie sur l ordinateur code 6 chiffres partager midi autre appareil',go:'#rlShare'},
  {t:'Mon analyse du culte',k:'analyse culte enregistrement rapport bilan importer json',go:'#anLoad'},
  {t:'Son de la batterie',k:'sons kit synthe rock jazz electro timbre volume bruit pads grosse caisse caisse claire charley toms cymbale',go:'?Son de la batterie'},
  {t:'Revenir aux valeurs par défaut',k:'reinitialiser remettre a zero reset defaut parametres usine reglages origine',go:'#rgReset'},
  {t:'Volume général',k:'son fort moins fort volume audio baisser monter couper',go:'#rgVol'},
  {t:'Mode simple',k:'simplifier moins de boutons facile interface',go:'#rgSimple'},
  {t:'Mes chants sur mes autres appareils',k:'synchroniser transferer envoyer recevoir code 6 chiffres telephone ordinateur casque quest chants progression appareil changer de telephone',go:'#syShow'},
  {t:'Sauvegarder ma progression',k:'sauvegarde restaurer exporter fichier changer de telephone backup',go:'#bkSave'},
  {t:'Message de bienvenue',k:'accueil tuto revoir aide debut',go:'#rgHello'},
  {t:'Séance du jour',k:'seance programme entrainement quotidien 5 10 15 20 minutes',go:'#ssCard'},
  {t:'Test de niveau',k:'niveau evaluer je sais deja jouer',go:'#acLevel'},
  {t:'Parcours : leçons pas à pas',k:'lecons apprendre etapes chapitres etoiles debutant',go:'tab:parcours'},
  {t:'Mains : gauche et droite',k:'main gauche droite rudiments coups doigts baguettes',go:'tab:mains'},
  {t:'Boucler un passage d\'un chant',k:'boucle repeter mesures difficiles passage',go:'#h-lp'},
  {t:'Jouer sur l\'écran',k:'batterie tactile taper ecran pads kit',go:'#kitBtn'},
  {t:'Défi : écoute, puis joue',k:'defi ecoute repeter',go:'#chalBtn'},
  {t:'Créer un rythme',k:'grille composer ecrire rythme cases groove',go:'tab:rythme'},
  {t:'Mes grooves',k:'enregistrer sauvegarder rythme partager lien grooves',go:'?Mes grooves'},
  {t:'Écouter une musique et trouver son tempo',k:'micro ecouter tempo bpm reconnaitre',go:'#liveBtn'},
  {t:'Reconnaître mes fûts',k:'calibration micro futs reconnaitre',go:'?Reconnaître mes fûts'},
  {t:'Traduire les mots en rythme',k:'mots onomatopees poum tchak traduire consigne',go:'tab:mots'},
  {t:'Dictionnaire des mots',k:'dictionnaire mots fondus',go:'?Dictionnaire'},
  {t:'Exercices de mon prof',k:'exercices prof professeur prof de batterie cours consignes devoirs maitre enseignant defi casque vr jouer sur l ordi',go:'#h-exos'},
  {t:'Solfège rythmique',k:'solfege kodaly ta ti lire',go:'#h-solf'},
  {t:'Installer Poum Tchak',k:'installer icone ecran d accueil application',go:'#inst'},
  {t:'Crédits des chants libres',k:'credits licences auteurs',go:'?Crédits des chants libres'},
];
const FS_EX=['Importer des chants','Créer une playlist','Vitesse du jeu','Ma batterie électronique','Sauvegarder ma progression'];
function fsFind(go){
  if(go.startsWith('#'))return $(go);
  if(go.startsWith('?')){const w=FS_NORM(go.slice(1));return [...document.querySelectorAll('.panel h3, .panel summary, .panel .lab')].find(e=>FS_NORM(e.textContent).startsWith(w))||null;}
  return null;
}
/* Caché pour de bon (pas seulement dans une page ou un pli fermé) : on ne le propose pas. */
function fsGone(el){
  for(let e=el;e&&e!==document.body;e=e.parentElement){
    if(e.classList.contains('panel'))return false;
    if(e.hidden||(e.tagName!=='DETAILS'&&e.tagName!=='SUMMARY'&&e.style&&e.style.display==='none'))return true;
  }
  return false;
}
function fsSumLabel(s){
  const k=s.querySelector('.gm-pick-k');if(k)return k.textContent.trim();
  const sp=s.querySelector('span');
  return ((sp&&sp.firstChild?sp.firstChild.textContent:s.textContent)||'').trim();
}
function fsPath(el,tab){
  const parts=[];
  for(let d=el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details')){
    const s=d.querySelector(':scope>summary');if(s&&!s.contains(el))parts.unshift(fsSumLabel(s));
  }
  return [TAB_MAIN.includes(tab)?'':'Accueil',TAB_TITLE[tab],...parts].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' › ');
}
function fsIndex(){
  const out=[],seen=new Set();
  const add=(t,k,go,el,tab,prio)=>{
    const key=FS_NORM(t)+'|'+tab;if(seen.has(key))return;seen.add(key);
    out.push({t,k:k||'',go,tab,prio,path:el?fsPath(el,tab):[TAB_MAIN.includes(tab)?'':'Accueil',TAB_TITLE[tab]].filter(Boolean).join(' › '),n:FS_NORM(t),nk:FS_NORM(k)});
  };
  FS_LIST.forEach(x=>{
    if(x.go.startsWith('tab:')){const tab=x.go.slice(4);if(TABS.includes(tab))add(x.t,x.k,x.go,null,tab,2);return;}
    const el=fsFind(x.go);if(!el||fsGone(el))return;
    const p=el.closest('.panel');if(!p)return;
    add(x.t,x.k,x.go,el,p.id.slice(2),2);
  });
  TABS.forEach(tab=>add(TAB_TITLE[tab],'page',('tab:'+tab),null,tab,1));
  /* sans casque, le bouton « Jouer en VR » est caché : la recherche explique où il apparaît, au lieu de mener ailleurs */
  if($('#gmVR')&&$('#gmVR').hidden&&TABS.includes('jeux'))add('Jouer en VR (casque Meta Quest)','casque quest meta realite virtuelle 3d vr oculus','vrinfo',null,'jeux',2);
  /* chaque exercice gardé se trouve par son nom, et par le prénom du prof qui l'a envoyé */
  {const h=$('#h-exos'),D=defiAll();if(h)exoSaved().forEach(e=>{const by=(D[e.name]&&D[e.name].by)||'';add('Exercice : '+e.name,'exercices prof professeur '+by,'#h-exos',h,'mots',3);});
   const bys=[...new Set(Object.values(D).map(d=>d&&d.by).filter(Boolean))];if(h&&bys.length)add('Exercices de '+bys.join(', '),'exercices prof professeur defi','#h-exos',h,'mots',3);}
  document.querySelectorAll('.panel h3, .panel .lab, .panel details>summary, .panel button.btn, .panel button.tog, .panel .ac-tile b').forEach(el=>{
    if(fsGone(el))return;
    let t=el.tagName==='SUMMARY'?fsSumLabel(el):el.textContent.replace(/\s+/g,' ').trim();
    if(el.closest('.ac-tile'))el=el.closest('.ac-tile');
    if(t.length<4||t.length>70||/^[^a-zA-ZÀ-ÿ]/.test(t))return;
    /* mots-clés : la bulle d'aide, sinon le petit texte d'explication juste après le titre */
    let k=el.getAttribute('data-help')||'';
    if(!k&&(el.tagName==='H3'||el.classList.contains('lab'))){const n=el.nextElementSibling;if(n&&n.classList.contains('hint'))k=n.textContent;}
    const p=el.closest('.panel');add(t,k,el,el,p.id.slice(2),0);
  });
  return out;
}
let fsAll=[];
/* Recherche tolérante : synonymes, son des mots (« batri », « tenpo »), une ou deux fautes selon la longueur. */
const FS_SYN={son:['volume','sons','audio','bruit'],volume:['son','fort','bas','audio'],fort:['volume'],vitesse:['tempo','bpm','rapide','lent'],tempo:['vitesse','bpm'],
  rapide:['vitesse','accelerer'],lent:['ralentir','vitesse'],chanson:['chant','chants'],morceau:['chant','chants'],musique:['chant','chants'],titre:['chant'],
  prof:['professeur','exercices'],professeur:['prof','exercices'],cours:['prof','lecons','exercices'],devoirs:['exercices','prof'],lecon:['parcours','lecons'],
  casque:['vr','quest','ecouteurs'],oculus:['quest','vr'],vr:['casque','quest'],midi:['batterie','electronique'],edrum:['batterie','electronique','midi'],
  latence:['retard','calage'],decalage:['retard','calage'],synchro:['retard','calage'],enregistrer:['sauvegarder','garder'],effacer:['supprimer','retirer'],
  reinitialiser:['defaut','valeurs'],remettre:['defaut','valeurs'],reset:['defaut','valeurs'],pause:['arreter','reprendre'],arreter:['pause','stop'],
  aide:['comment','bienvenue','tuto'],tuto:['bienvenue','aide'],metronome:['clic'],clic:['metronome'],micro:['ecouter','microphone'],version:['mise','jour']};
function FS_PHON(w){
  return w.replace(/ph/g,'f').replace(/qu/g,'k').replace(/c(?=[eiy])/g,'s').replace(/g(?=[eiy])/g,'j').replace(/gu(?=[eiy])/g,'g').replace(/[ck]/g,'k')
    .replace(/y/g,'i').replace(/eau|au/g,'o').replace(/ai|ei/g,'e').replace(/en|em|am/g,'an').replace(/ch/g,'§').replace(/h/g,'').replace(/§/g,'ch').replace(/w/g,'v')
    .replace(/(.)\1+/g,'$1').replace(/(er|ez|et)$/,'e').replace(/[stdx]$/,'').replace(/e$/,'');
}
function FS_DIST(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  let p=Array.from({length:b.length+1},(_,j)=>j),pp=null;
  for(let i=1;i<=a.length;i++){const c=[i];let lo=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(pp&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,pp[j-2]+1);c[j]=v;if(v<lo)lo=v;}if(lo>max)return max+1;pp=p;p=c;}
  return p[b.length];
}
const FS_TOL=w=>w.length>=8?2:w.length>=4?1:0;
/* un mot de la question contre un mot d'un résultat : 3 exact ou même famille, 2 synonyme, 1 son ou faute */
function fsWordHit(w,v){
  if(w.length<3)return v===w?3:0;
  const sw=FS_STEM(w);
  if(v.startsWith(w)||(sw.length>=3&&FS_STEM(v)===sw))return 3;
  if((FS_SYN[w]||[]).some(y=>v===y||v.startsWith(y)&&y.length>=4))return 2;
  if(v.length>=4&&w.length>=4){const pw=FS_PHON(w),pv=FS_PHON(v);if(pw===pv)return 1;const t=FS_TOL(w);if(t&&(FS_DIST(w,v,t)<=t||Math.abs(pw.length-pv.length)===1&&FS_DIST(pw,pv,1)<=1))return 1;}
  return 0;
}
/* « Tu voulais dire… » : chaque mot inconnu remplacé par le mot connu le plus proche */
function fsDidYouMean(q){
  const vocab=new Set();fsAll.forEach(x=>{(x.n+' '+x.nk).split(' ').forEach(v=>{if(v.length>=3)vocab.add(v);});});
  let changed=false;
  const out=FS_NORM(q).split(' ').filter(Boolean).map(w=>{
    if(w.length<3||FS_STOP.has(w)||vocab.has(w))return w;
    let best=null,bd=9;const pw=FS_PHON(w);
    vocab.forEach(v=>{const d=FS_PHON(v)===pw?0.5:FS_DIST(w,v,2);if(d<bd||(d===bd&&best&&v.length<best.length)){bd=d;best=v;}});
    if(best&&bd<=2){changed=true;return best;}
    return w;
  });
  return changed?out.join(' '):null;
}
function fsSearch(q){
  /* les petits mots d'une question (« comment je règle le son ») ne comptent pas */
  const all=FS_NORM(q).split(' ').filter(Boolean);
  const ws=all.filter(w=>!FS_STOP.has(w));if(!ws.length)return [];
  const need=Math.ceil(ws.filter(w=>w.length>=3).length*0.6);
  const res=[];
  fsAll.forEach(x=>{
    const tw=x.n.split(' '),kw=x.nk.split(' ');let s=0,hit=0;
    for(const w of ws){
      const short=w.length<3;
      const bt=Math.max(0,...tw.map(v=>fsWordHit(w,v))),bk=Math.max(0,...kw.map(v=>fsWordHit(w,v)));
      if(bt>=2)s+=bt;else if(bk>=2)s+=bk-(bk===3?1:0);else if(bt||bk)s+=1;else continue;
      if(!short)hit++;
    }
    /* plusieurs mots : bonus quand ils se suivent dans le titre */
    if(ws.length>1&&x.n.includes(ws.join(' ')))s+=2;
    if(!s||hit<need)return;
    if(x.n.startsWith(ws[0]))s+=1;
    res.push({x,s:s+x.prio});
  });
  res.sort((a,b)=>b.s-a.s||a.x.t.length-b.x.t.length);
  return res.slice(0,12).map(r=>r.x);
}
function fsRender(){
  const q=$('#fsQ').value,ul=$('#fsRes');
  const L=fsSearch(q);
  $('#fsEx').hidden=!!q.trim();$('#fsTip').hidden=!!q.trim();
  ul.innerHTML='';
  const dy=$('#fsDym');dy.hidden=true;dy.textContent='';
  const sug=q.trim()?fsDidYouMean(q):null;
  if(sug&&FS_NORM(sug)!==FS_NORM(q)&&fsSearch(sug).length&&(!L.length||fsSearch(sug)[0]!==L[0])){
    dy.hidden=false;dy.append('Tu voulais dire ');const b=document.createElement('button');b.type='button';b.textContent='« '+sug+' »';
    b.addEventListener('click',()=>{$('#fsQ').value=sug;fsRender();$('#fsQ').focus();});dy.append(b,' ?');
  }
  if(q.trim()&&!L.length){ul.innerHTML='<li class="fs-none">Rien trouvé. Essaie un autre mot, par exemple « chant », « vitesse » ou « playlist ».</li>';return;}
  L.forEach(x=>{
    const li=document.createElement('li'),b=document.createElement('button');b.type='button';
    const t=document.createElement('b');t.textContent=x.t;const s=document.createElement('small');s.textContent=x.path;
    b.append(t,s);b.addEventListener('click',()=>{fsClose(true);fsGo(x.go);});
    li.appendChild(b);ul.appendChild(li);
  });
}
let fsFrom=null;
function fsOpen(q){
  gmHalt();
  fsAll=fsIndex();
  fsFrom=document.activeElement;
  const box=$('#fsBox');box.hidden=false;document.body.classList.add('fs-on');
  [...document.body.children].forEach(c=>{if(c!==box&&c.tagName!=='SCRIPT'&&c.id!=='prToast'&&!c.classList.contains('bnav')&&!c.classList.contains('navbar'))c.inert=true;});
  $('#g-cherche').setAttribute('aria-current','page');$('#g-cherche').setAttribute('aria-expanded','true');
  $('#fsQ').value=q||'';fsRender();
  setTimeout(()=>$('#fsQ').focus(),30);
}
function fsClose(going){
  const box=$('#fsBox');if(box.hidden)return;
  box.hidden=true;document.body.classList.remove('fs-on');
  [...document.body.children].forEach(c=>{c.inert=false;});
  $('#g-cherche').removeAttribute('aria-current');$('#g-cherche').setAttribute('aria-expanded','false');
  if(!going&&fsFrom&&fsFrom.isConnected)fsFrom.focus({preventScroll:true});
}
/* Emmène vers un élément : sa page, ses plis ouverts, puis il clignote en couleur. */
function fsGo(go){
  if(go==='vrinfo'){showTab('jeux',true);const t='Le bouton « Jouer en VR » apparaît ici, dans Jeux, quand tu ouvres Poum Tchak dans le navigateur de ton casque (Meta Quest Browser).';$('#gmMsg').textContent=t;prToastTxt(t);return;}
  if(typeof go==='string'&&go.startsWith('tab:')){showTab(go.slice(4),true);return;}
  const el=typeof go==='string'?fsFind(go):go;if(!el)return;
  const p=el.closest('.panel');if(p&&state.tab!==p.id.slice(2))showTab(p.id.slice(2));
  for(let d=el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details'))d.open=true;
  const tgt=el.matches('.lab,h3')?(el.closest('.gm-opts>div,.card,.kv-row')||el.parentElement):el;
  requestAnimationFrame(()=>{
    tgt.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    tgt.classList.remove('fs-hit');void tgt.offsetWidth;tgt.classList.add('fs-hit');
    setTimeout(()=>tgt.classList.remove('fs-hit'),3200);
    const f=el.matches('button,input,select,summary,[tabindex]')?el:tgt.querySelector('button,input,select,summary');
    if(f)f.focus({preventScroll:true});
  });
}
$('#g-cherche').addEventListener('click',()=>{if($('#fsBox').hidden)fsOpen();else fsClose();});
$('#acFind').addEventListener('click',()=>fsOpen());
$('#fsX').addEventListener('click',()=>fsClose());
$('#fsQ').addEventListener('input',fsRender);
$('#fsQ').addEventListener('keydown',e=>{if(e.key==='Enter'){const b=$('#fsRes button');if(b){e.preventDefault();b.click();}}});
$('#fsBox').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();fsClose();}});
FS_EX.forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',()=>{$('#fsQ').value=t;fsRender();$('#fsQ').focus();});$('#fsEx').appendChild(b);});
/* Ctrl+K ou « / » sur un ordinateur */
document.addEventListener('keydown',e=>{
  if(!$('#fsBox').hidden)return;
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName||'');
  if((e.key==='k'&&(e.ctrlKey||e.metaKey))||(e.key==='/'&&!typing)){e.preventDefault();fsOpen();}
});
/* Jeux : importer et les playlists, sans chercher dans les plis */
$('#gmQImp').addEventListener('click',()=>$('#gmFile').click());
$('#gmQPl').addEventListener('click',()=>fsGo('#lab-gmPl'));
/* ---------- Barre de côté « Aller à… » : les parties de la page en cours ----------
   Téléphone : un bouton « Plan » l'ouvre par-dessus la page. Ordinateur et tablette en largeur : elle reste ouverte à gauche. */
const ZB_MOTION=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
const ZB_WIDE=matchMedia('(min-width:1100px)');
function zbVisible(el){return !!el&&el.getClientRects().length>0&&!el.closest('[hidden],.sr')&&getComputedStyle(el).visibility!=='hidden';}
function zbLabel(el){
  if(el.dataset.zone)return el.dataset.zone;
  const c=el.cloneNode(true);c.querySelectorAll('small,em,i,svg,button,.sr').forEach(n=>n.remove());
  const t=c.textContent.replace(/\s+/g,' ').trim();
  return t.length>44?t.slice(0,42).trim()+'…':t;
}
/* Hauteur cachée par le bandeau du haut (et les pads ou la barre de progrès quand ils restent collés). */
function zbTopGap(){
  let h=0;
  ['.navbar','.stage','.pc-top'].forEach(sel=>{const el=$(sel);if(el&&zbVisible(el)&&getComputedStyle(el).position==='sticky')h+=el.offsetHeight;});
  return h+10;
}
function zbZones(){
  const panel=$('#p-'+state.tab);if(!panel)return [];
  const out=[];
  const stage=$('.stage');
  const stuck=stage&&zbVisible(stage)&&getComputedStyle(stage).position==='sticky';
  out.push({t:stage&&zbVisible(stage)&&!stuck?'Les pads, tout en haut':'Tout en haut',el:null});
  const cands=[...panel.querySelectorAll('[data-zone],h3,details.more>summary,details.gm-more>summary')];
  cands.forEach(el=>{
    if(el.dataset.zone==='-')return;
    const box=el.matches('summary')?el.parentElement:el;
    if(box!==el&&box.dataset.zone)return; /* déjà listé sous son nom */
    if(!el.dataset.zone){
      /* on garde les grandes parties : pas ce qui est plié dans une autre, ni dans une zone déjà nommée */
      if(box.parentElement.closest('details'))return;
      const z=box.parentElement.closest('[data-zone]');if(z&&panel.contains(z))return;
    }
    if(!zbVisible(el))return;
    const t=zbLabel(el);if(!t)return;
    out.push({t,el:box});
  });
  return out;
}
function zbGo(z){
  if(!z.el){window.scrollTo({top:0,behavior:ZB_MOTION()});$('#pgT').focus({preventScroll:true});return;}
  const el=z.el;
  if(el.matches('details')&&!el.open)el.open=true;
  requestAnimationFrame(()=>{
    const y=el.getBoundingClientRect().top+window.scrollY-zbTopGap();
    window.scrollTo({top:Math.max(0,y),behavior:ZB_MOTION()});
    /* le clavier et les lecteurs d'écran arrivent au même endroit */
    const f=el.matches('button,summary')?el:el.matches('details')?el.querySelector('summary'):null;
    if(f)f.focus({preventScroll:true});
    else{if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');el.focus({preventScroll:true});}
    el.classList.remove('fs-hit');void el.offsetWidth;el.classList.add('fs-hit');
    setTimeout(()=>el.classList.remove('fs-hit'),2000);
  });
}
let zbList=[],zbPinned=false,zbFrom=null;
/* la partie où l'on se trouve : la dernière dont le haut est passé sous le bandeau */
function zbCur(){
  const gap=zbTopGap();let cur=0;
  if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4&&zbList.length>1){
    zbList.forEach((z,i)=>{if(z.el&&z.el.getBoundingClientRect().top<window.innerHeight-60)cur=i;});return cur;
  }
  zbList.forEach((z,i)=>{if(z.el&&z.el.getBoundingClientRect().top-gap<=40)cur=i;});
  return cur;
}
function zbMark(){
  const cur=zbCur();
  $('#zbList').querySelectorAll('button').forEach((b,i)=>{if(i===cur)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
  return cur;
}
function zbRender(){
  zbList=zbZones();const ul=$('#zbList');
  const keep=ul.contains(document.activeElement)?[...ul.querySelectorAll('button')].indexOf(document.activeElement):-1;
  ul.textContent='';
  zbList.forEach(z=>{
    const li=document.createElement('li'),b=document.createElement('button');
    b.type='button';b.textContent=z.t;
    b.addEventListener('click',()=>{if(!zbPinned)zbClose(true);zbGo(z);});
    li.appendChild(b);ul.appendChild(li);
  });
  if(keep>=0){const b=ul.querySelectorAll('button')[Math.min(keep,zbList.length-1)];if(b)b.focus({preventScroll:true});}
  return zbMark();
}
/* Une page courte (tout tient à l'écran, ou rien à choisir) n'a pas besoin du plan. */
function zbUseful(){return zbZones().length>2&&document.documentElement.scrollHeight>window.innerHeight*1.4;}
function zbOpen(){
  if(zbPinned)return;
  if(!$('#fsBox').hidden)fsClose(true);
  const cur=zbRender();
  zbFrom=document.activeElement;
  const box=$('#zbBox');box.hidden=false;document.body.classList.add('zb-on');
  [...document.body.children].forEach(c=>{if(c!==box&&c.tagName!=='SCRIPT')c.inert=true;});
  $('#zbBtn').setAttribute('aria-expanded','true');
  const btns=$('#zbList').querySelectorAll('button');(btns[cur]||$('#zbX')).focus();
}
function zbClose(going){
  if(zbPinned)return;
  const box=$('#zbBox');if(box.hidden)return;
  box.hidden=true;document.body.classList.remove('zb-on');
  [...document.body.children].forEach(c=>{c.inert=false;});
  $('#zbBtn').setAttribute('aria-expanded','false');
  if(!going)$('#zbBtn').focus({preventScroll:true});
}
/* Ordinateur : barre fixe à gauche (une navigation, pas une fenêtre). Téléphone : fenêtre qui s'ouvre. */
function zbLayout(){
  const wide=ZB_WIDE.matches,box=$('#zbBox');
  if(wide!==zbPinned){
    if(!wide&&!box.hidden){box.hidden=true;}
    if(wide&&!box.hidden)zbClose(true);
    zbPinned=wide;document.body.classList.toggle('zb-pin',wide);
    if(wide){box.setAttribute('role','navigation');box.removeAttribute('aria-modal');box.hidden=false;}
    else{box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.hidden=true;}
  }
  if(zbPinned)zbRender();
  $('#zbBtn').hidden=zbPinned||!zbUseful();
}
let zbRaf=0;
const zbSoon=()=>{cancelAnimationFrame(zbRaf);zbRaf=requestAnimationFrame(()=>requestAnimationFrame(zbLayout));};
new MutationObserver(zbSoon).observe(document.body,{attributes:true,attributeFilter:['data-tab']});
document.addEventListener('toggle',zbSoon,true);
window.addEventListener('resize',zbSoon);
ZB_WIDE.addEventListener('change',zbSoon);
let zbScrollRaf=0;
window.addEventListener('scroll',()=>{if(!zbPinned||zbScrollRaf)return;zbScrollRaf=requestAnimationFrame(()=>{zbScrollRaf=0;zbMark();});},{passive:true});
zbLayout();
$('#zbBtn').addEventListener('click',()=>{if($('#zbBox').hidden)zbOpen();else zbClose();});
$('#zbX').addEventListener('click',()=>zbClose());
$('#zbBack').addEventListener('click',()=>zbClose());
$('#zbBox').addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!zbPinned){e.preventDefault();zbClose();return;}
  const li=[...$('#zbList').querySelectorAll('button')],j=li.indexOf(document.activeElement);
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&li.length){e.preventDefault();li[j<0?0:(j+(e.key==='ArrowDown'?1:li.length-1))%li.length].focus();}
  else if(e.key==='Home'&&j>=0){e.preventDefault();li[0].focus();}
  else if(e.key==='End'&&j>=0){e.preventDefault();li[li.length-1].focus();}
  else if(e.key==='Tab'&&!zbPinned){/* le focus reste dans la fenêtre */
    const all=[...$('#zbBox').querySelectorAll('button')],i=all.indexOf(document.activeElement);
    if(e.shiftKey&&i<=0){e.preventDefault();all[all.length-1].focus();}
    else if(!e.shiftKey&&i===all.length-1){e.preventDefault();all[0].focus();}
  }
});
window.__zb={zones:()=>zbZones().map(z=>z.t),refresh:zbLayout};
window.__fs={search:q=>{fsAll=fsIndex();return fsSearch(q).map(x=>({t:x.t,path:x.path}));}};
if(navigator.webdriver)window.__exm={halt:()=>gmHalt('fin'),sheet:h=>sheetOpen(h),notes:s=>exmNotes(s),findSong:async e=>{const m=await exmFind(e);return m&&m.song.id;},addSong:s=>gm.songs.push(s),songs:()=>gmAllSongs(),next:()=>exmNext,after:exmAfter,find:async e=>{const m=await exmFind(e);return m&&{id:m.song.id,bar:m.bar,score:m.score,n:m.n};}};
/* ---------- Récompenses : jouer ouvre des nouveautés ----------
   Rien de ce qui existe n'est jamais fermé : on gagne des choses EN PLUS (sons, couleurs de l'appli, fêtes,
   batteries du casque, titres). Deux chemins :
   - les niveaux, avec les points déjà gagnés partout (leçons, parties, coffres, séances) : niveau n à 25·n·(n+1) points ;
   - les trophées, pour ce qui compte le plus : la vraie batterie, les chants du culte prêts, les jours joués, le Parcours.
   Ce qui a été joué avant compte (points, chants prêts, jours de l'historique). Aucun reproche si on manque un jour.
   rw.got = {id: date}, rw.eq = ce qu'on utilise (theme, fete), rw.midi = parties finies sur la vraie batterie,
   rw.days / rw.dl = jours joués / dernier jour compté. */
var RW_KEY='poumtchak.recompenses';
var RW_ITEMS=[
  {id:'son-percus',k:'son',v:'percus',ic:'🪘',t:'Sons Percus',d:'Djembé, cajón, shaker et cloche.',lv:1},
  {id:'theme-aube',k:'theme',v:'aube',ic:'🌅',t:'Couleurs Aube',d:'L\'appli en orange et rose.',lv:2},
  {id:'fete-notes',k:'fete',v:'notes',ic:'🎶',t:'Pluie de notes',d:'Des ♪ ♫ tombent quand tu réussis une partie.',lv:3},
  {id:'vr-violet',k:'vr',v:'violet',ic:'🟣',t:'Batterie violette',d:'Dans le casque : Ma batterie › Style.',lv:4},
  {id:'son-gospel',k:'son',v:'gospel',ic:'🙌',t:'Sons Gospel',d:'Grosse caisse ample et claquements de mains.',lv:5},
  {id:'theme-nuit',k:'theme',v:'nuit',ic:'🌌',t:'Couleurs Nuit étoilée',d:'L\'appli en bleu nuit et or.',lv:6},
  {id:'vr-nacre',k:'vr',v:'nacre',ic:'🤍',t:'Batterie nacrée',d:'Dans le casque : des fûts blancs brillants.',lv:7},
  {id:'son-bit8',k:'son',v:'bit8',ic:'👾',t:'Sons 8-bit',d:'Ta batterie comme dans un vieux jeu vidéo.',lv:8},
  {id:'theme-foret',k:'theme',v:'foret',ic:'🌿',t:'Couleurs Forêt',d:'L\'appli en vert.',lv:9},
  {id:'vr-arcenciel',k:'vr',v:'arcenciel',ic:'🌈',t:'Batterie arc-en-ciel',d:'Dans le casque : chaque fût de sa couleur.',lv:10},
  {id:'vr-or',k:'vr',v:'or',ic:'🥇',t:'Batterie dorée',d:'Dans le casque : des fûts en or.',tr:'vraie1'},
  {id:'theme-vitrail',k:'theme',v:'vitrail',ic:'⛪',t:'Couleurs Vitrail',d:'L\'appli en bleu, rouge et or, comme un vitrail.',tr:'culte1'},
  {id:'fete-etoiles',k:'fete',v:'etoiles',ic:'✨',t:'Pluie d\'étoiles',d:'Des étoiles tombent quand tu réussis.',tr:'parcours3'},
  {id:'son-lofi',k:'son',v:'lofi',ic:'📻',t:'Sons Lo-fi',d:'Une batterie douce et feutrée.',tr:'jours10'},
  {id:'theme-scene',k:'theme',v:'scene',ic:'🎤',t:'Couleurs Scène',d:'L\'appli en rouge et noir, comme sous les projecteurs.',tr:'vraie10'},
  {id:'fete-coeurs',k:'fete',v:'coeurs',ic:'💛',t:'Pluie de cœurs',d:'Des cœurs tombent quand tu réussis.',tr:'culte3'}
];
/* les trophées : ce qu'il faut faire, et où on en est (n sur goal) */
var RW_TR={
  vraie1:{t:'Joue une partie entière sur ta vraie batterie',goal:1,n:()=>rw.midi},
  vraie10:{t:'Joue 10 parties sur ta vraie batterie',goal:10,n:()=>rw.midi},
  culte1:{t:'Un chant du culte prêt (toutes ses mesures réussies)',goal:1,n:()=>rwCulteReady()},
  culte3:{t:'3 chants du culte prêts',goal:3,n:()=>rwCulteReady()},
  jours10:{t:'Joue 10 jours (pas besoin qu\'ils se suivent)',goal:10,n:()=>rw.days},
  parcours3:{t:'Finis 3 chapitres du Parcours',goal:3,n:()=>PC_CH.filter((c,ci)=>PC_STEPS.filter(x=>x.ch===ci).every(x=>pc.done[x.id])).length}
};
var RW_TITRES=['Nouveau batteur','Apprenti batteur','Batteur en herbe','Batteur du dimanche','Groove régulier','Pilier du rythme','Batteur de louange','Main sûre','Batteur confirmé','Maître du tempo','Batteur inspiré','Pilier de la louange','Légende du groove'];
var RW_THEMES={aube:'Aube',nuit:'Nuit étoilée',foret:'Forêt',vitrail:'Vitrail',scene:'Scène'};
var RW_FETES={notes:['♪','♫','♬','♩'],etoiles:['★','✦','✧','⭐'],coeurs:['♥','💛','♡','💜']};
var rw={got:{},eq:{theme:'',fete:''},midi:0,days:0,dl:'',lv:0};
var rwFirst=false;
try{const o=JSON.parse(localStorage.getItem(RW_KEY)||'null');if(o&&typeof o==='object')Object.assign(rw,o,{eq:Object.assign({theme:'',fete:''},o.eq||{}),got:o.got&&typeof o.got==='object'?o.got:{}});else rwFirst=true;}catch(e){rwFirst=true;}
/* la première fois : les jours déjà joués d'après l'historique (Mes progrès) */
if(rwFirst){const ds=new Set();(pr.s||[]).forEach(x=>{if(x&&x.d)ds.add(serDay(new Date(x.d)));});if(ser.last)ds.add(ser.last);rw.days=ds.size;rw.dl=ser.last||'';}
function rwSave(){try{localStorage.setItem(RW_KEY,JSON.stringify(rw));}catch(e){}}
const rwLvPts=n=>25*n*(n+1);
function rwLevel(xp){let n=0;while(rwLvPts(n+1)<=xp)n++;return n;}
const rwTitre=n=>n<RW_TITRES.length?RW_TITRES[n]:RW_TITRES[RW_TITRES.length-1]+' · niveau '+n;
function rwCulteReady(){try{return dmRegular().filter(id=>dmStat(id).ready).length;}catch(e){return 0;}}
const rwEarned=x=>x.lv?rwLevel(ser.xp)>=x.lv:(()=>{const T=RW_TR[x.tr];return T.n()>=T.goal;})();
const rwHas=id=>!!rw.got[id];
/* la prochaine chose à gagner : le prochain niveau, et les trophées les plus proches */
function rwNext(){
  const lv=rwLevel(ser.xp),a=rwLvPts(lv),b=rwLvPts(lv+1),item=RW_ITEMS.find(x=>x.lv===lv+1)||null;
  const trs=Object.keys(RW_TR).map(k=>{const T=RW_TR[k],it=RW_ITEMS.find(x=>x.tr===k);return {k,t:T.t,n:Math.min(T.goal,T.n()),goal:T.goal,it,done:!!(it&&rwHas(it.id))};}).filter(x=>!x.done).sort((x,y)=>y.n/y.goal-x.n/x.goal);
  return {lv,titre:rwTitre(lv),pts:ser.xp,from:a,to:b,left:b-ser.xp,p:Math.round(100*(ser.xp-a)/(b-a)),item,trs};
}
/* compter les nouveautés gagnées ; silent = sans annonce */
function rwCheck(silent){
  const fresh=RW_ITEMS.filter(x=>!rwHas(x.id)&&rwEarned(x)),lv=rwLevel(ser.xp),up=lv>rw.lv;
  fresh.forEach(x=>{rw.got[x.id]=serDay();if(x.k==='son'){SOUNDS[x.v]=RW_SOUNDS[x.v];rwSoundBtns();}});
  rw.lv=lv;
  if(fresh.length||up)rwSave();
  if(!silent&&(fresh.length||up))rwAnnounce(fresh,up?lv:0);
  return fresh;
}
/* annonce : un petit bandeau (téléphone, ordinateur), un message dans le casque */
let rwToastT=0;
function rwAnnounce(fresh,lv){
  const t=$('#rwToast');if(!t)return;
  const what=fresh.map(x=>x.ic+' '+x.t).join(' · ');
  const head=lv?'Niveau '+lv+' : '+rwTitre(lv):'Nouvelle récompense';
  t.innerHTML='<span class="rw-gift" aria-hidden="true">🎁</span><span class="rw-tx"><b></b><span></span></span><button type="button" class="btn">'+(fresh.length?'Voir':'Ok')+'</button>';
  t.querySelector('b').textContent=head;
  t.querySelector('.rw-tx span').textContent=what||'Continue : la prochaine récompense approche.';
  t.querySelector('button').addEventListener('click',()=>{t.hidden=true;if(fresh.length)rwOpen();});
  t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in');
  clearTimeout(rwToastT);rwToastT=setTimeout(()=>{t.hidden=true;},9000);
  if(gm.vr&&vrMod&&vrMod.notice)vrMod.notice('🎁 '+head+(what?' · '+what:''));
}
/* les boutons de son gagnés, dans les trois endroits où on choisit le son */
function rwSoundBtns(){
  ['#rgSound','#sndPop','#soundSeg'].forEach(sel=>{const box=$(sel);if(!box)return;
    for(const k in RW_SOUNDS){if(!SOUNDS[k]||box.querySelector('[data-v="'+k+'"]'))continue;
      const b=el('button',null,RW_SOUNDS[k]);b.type='button';b.dataset.v=k;b.dataset.rw='1';b.setAttribute('aria-pressed',String(state.sound===k));box.appendChild(b);}});
}
function rwApply(){
  const h=document.documentElement;
  if(rw.eq.theme&&RW_THEMES[rw.eq.theme]&&rwHas('theme-'+rw.eq.theme))h.dataset.acc=rw.eq.theme;else delete h.dataset.acc;
}
function rwUse(x){
  if(x.k==='son'){setSound(x.v);}
  else if(x.k==='theme'){rw.eq.theme=rw.eq.theme===x.v?'':x.v;rwSave();rwApply();}
  else if(x.k==='fete'){rw.eq.fete=rw.eq.fete===x.v?'':x.v;rwSave();gmConfetti(3);}
  else if(x.k==='vr'){let cur='';try{cur=localStorage.getItem('poumtchak.vr.style')||'';}catch(e){}try{localStorage.setItem('poumtchak.vr.style',cur===x.v?'pads':x.v);}catch(e){}}
  rwOpen(true);
}
function rwInUse(x){
  if(x.k==='son')return state.sound===x.v;
  if(x.k==='theme')return rw.eq.theme===x.v;
  if(x.k==='fete')return rw.eq.fete===x.v;
  try{return localStorage.getItem('poumtchak.vr.style')===x.v;}catch(e){return false;}
}
/* la barre de progression vers le prochain niveau, sous la série (Accueil, Parcours) */
function rwBarHtml(){
  if(typeof rwReady==='undefined'||!rwReady)return '';
  const N=rwNext(),it=N.item,tr=N.trs[0];
  const nxt=it?it.ic+' '+it.t:tr&&tr.it?tr.it.ic+' '+tr.it.t:rwTitre(N.lv+1);
  return '<button type="button" class="rw-bar" data-rw-open><span class="rw-lv">Niv. '+N.lv+'</span><span class="rw-mid"><b>🎁 '+esc(nxt)+'</b><small>encore '+N.left+' point'+(N.left>1?'s':'')+(tr&&!it?' · ou '+esc(tr.t.toLowerCase()):'')+'</small><i style="--p:'+N.p+'%"></i></span><span class="rw-go" aria-hidden="true">›</span></button>';
}
function rwItemHtml(x){
  const got=rwHas(x.id),use=got&&rwInUse(x);
  const how=x.lv?'Niveau '+x.lv+' ('+rwLvPts(x.lv)+' points)':RW_TR[x.tr].t+' : '+Math.min(RW_TR[x.tr].goal,RW_TR[x.tr].n())+'/'+RW_TR[x.tr].goal;
  return '<li class="rw-it'+(got?' got':'')+'"><span class="rw-ic" aria-hidden="true">'+(got?x.ic:'🔒')+'</span><span class="rw-txt"><b>'+esc(x.t)+'</b><small>'+esc(got?x.d:how)+'</small></span>'
    +(got?'<button type="button" class="btn'+(use?'':' ghost')+'" data-rw-use="'+x.id+'" aria-pressed="'+use+'">'+(use?'✓ Utilisé':x.k==='son'?'Écouter':'Utiliser')+'</button>':'')+'</li>';
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function rwOpen(keep){
  const N=rwNext(),n=RW_ITEMS.filter(x=>rwHas(x.id)).length;
  let h='<button type="button" class="ib pr-x" id="rwX" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>';
  h+='<div class="pr-sec pr-top"><div class="pr-hex" aria-hidden="true">🎁</div><div><h3>Mes récompenses</h3><p class="pr-txt">Niveau '+N.lv+' · '+esc(N.titre)+' · '+n+' sur '+RW_ITEMS.length+' gagnées</p></div></div>';
  h+='<div class="pr-sec"><p class="pr-k">Prochain niveau</p><div class="rw-prog"><i style="--p:'+N.p+'%"></i></div><p class="pr-hint">⭐ '+N.pts+' points · encore '+N.left+' pour le niveau '+(N.lv+1)+(N.item?' : '+N.item.ic+' '+esc(N.item.t):' : '+esc(rwTitre(N.lv+1)))+'.</p>';
  if(N.trs.length)h+='<p class="pr-k">Trophées les plus proches</p><ul class="rw-trs">'+N.trs.slice(0,3).map(x=>'<li><span>'+esc(x.t)+(x.it?' → '+x.it.ic+' '+esc(x.it.t):'')+'</span><b>'+x.n+'/'+x.goal+'</b><i style="--p:'+Math.round(100*x.n/x.goal)+'%"></i></li>').join('')+'</ul>';
  h+='<p class="pr-hint">Points en plus : <b>+10</b> pour une partie sur ta vraie batterie, <b>+10</b> pour un chant du culte joué, <b>+5</b> pour un nouveau record.</p></div>';
  h+='<div class="pr-sec"><p class="pr-k">Gagnées et à gagner</p><ul class="rw-list">'+RW_ITEMS.filter(x=>rwHas(x.id)).concat(RW_ITEMS.filter(x=>!rwHas(x.id))).map(rwItemHtml).join('')+'</ul></div>';
  sheetOpen(h);
  $('#rwX').addEventListener('click',sheetClose);
  document.querySelectorAll('[data-rw-use]').forEach(b=>b.addEventListener('click',()=>{const x=RW_ITEMS.find(i=>i.id===b.dataset.rwUse);if(x)rwUse(x);}));
  if(keep){const f=document.querySelector('[data-rw-use][aria-pressed="true"]');if(f)f.focus();}
}
/* une partie finie : les points en plus pour ce qui compte (vraie batterie, chant du culte, record) */
function rwGameBonus(song,fell,rec){
  const b=[];if(fell)return {pts:0,txt:''};
  if((gm.midiN||0)>=16){b.push(['vraie batterie',10]);rw.midi++;rwSave();}
  if(song&&(()=>{try{return dmRegular().includes(song.id);}catch(e){return false;}})())b.push(['chant du culte',10]);
  if(rec)b.push(['nouveau record',5]);
  const pts=b.reduce((a,x)=>a+x[1],0);
  return {pts,txt:pts?'🎁 Bonus : '+b.map(x=>'+'+x[1]+' '+x[0]).join(', ')+'.':''};
}
/* un jour joué de plus (jamais de reproche pour ceux d'avant) */
function rwDay(){const t=serDay();if(rw.dl!==t){rw.dl=t;rw.days++;rwSave();}}
var rwReady=true;
rwSoundBtns();rwApply();
/* ce qui a été gagné avant (points, chants prêts…) : ouvert tout de suite, annoncé une fois */
{const fr=rwCheck(true);if(rwFirst)rwSave();if(fr.length)setTimeout(()=>rwAnnounce(fr,0),1500);}
serRender();
document.addEventListener('click',e=>{if(e.target.closest('[data-rw-open]'))rwOpen();});
if(navigator.webdriver)window.__rw={state:()=>JSON.parse(JSON.stringify(rw)),next:()=>{const N=rwNext();return {lv:N.lv,left:N.left,item:N.item&&N.item.id,trs:N.trs.map(x=>x.k)};},add:xp=>serAdd(xp),midi:n=>{gm.midiN=n;},bonus:(fell,rec)=>rwGameBonus(null,fell,rec),sounds:()=>Object.keys(SOUNDS)};
})();
