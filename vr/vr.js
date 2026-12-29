/* Poum Tchak en réalité virtuelle (casque Meta Quest, navigateur du casque).
   Le jeu reste celui de la page : mêmes partitions, même notation, même son, même jauge.
   Ce module ne fait que trois choses : dessiner la batterie et les couloirs en 3D,
   transformer les coups de baguette des manettes en frappes, et montrer le score.
   Une batterie MIDI branchée passe par le chemin habituel de la page (vraie pédale de grosse caisse).

   Repère de la batterie (groupe `kit`) : origine au sol sous la tête du joueur, -z devant lui,
   y vers le haut. Tout ce qui bouge (pads, notes, panneaux) est dans ce repère. */
import * as THREE from './three.module.min.js';
import * as SPIN from './spin.js';
import { SALLES, chapelleExtras, chapelleUpdate } from './salles.js';
import { mergeGeometries } from './addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from './addons/loaders/GLTFLoader.js';

const COL={poum:'#8D9CFF',tchak:'#FF8A70',tim:'#5CC8F2',doum:'#46D2AB',toum:'#CA9CF5',tss:'#F2BB4A',tchaa:'#BCD64A',psch:'#FF84B8',ding:'#7FD6E0',pchi:'#F59E5B'};
const POP={ok:'#7BE3A6',warn:'#F2BB4A',bad:'#FF8A70'};
const BG=0x0B0E14;
const FONT='"Bricolage Grotesque",system-ui,sans-serif';
/* Les pads, un par couloir du jeu « vr » de la page (même ordre que GM_LANES.vr).
   x, z : position devant le joueur ; y : hauteur au-dessus de la caisse claire ; r : rayon.
   La grosse caisse (couloir 0) se joue à la gâchette ou à la pédale MIDI : c'est un fût debout.
   Les trois toms comme sur une vraie batterie : tom aigu (tim) à gauche au-dessus de la grosse caisse,
   tom médium (doum) à droite, tom basse (toum) plus bas à droite. Le tom aigu est venu après :
   couloir 6, à la fin de la liste, pour que les numéros des autres couloirs ne changent pas.
   La ride aussi (couloir 7) : la grande cymbale à droite, au-dessus et au-delà du tom basse.
   Puis la splash (couloir 8) : petite cymbale à gauche, au-dessus du charley. */
const PADS=[
  {lane:0,id:'poum',kick:true,x:0.0,y:0,z:-1.9,r:0.32},
  {lane:1,id:'tchak',x:-0.16,y:0,z:-0.40,r:0.15},
  {lane:2,id:'tss',x:-0.46,y:0.10,z:-0.36,r:0.15},
  {lane:3,id:'doum',x:0.14,y:0.13,z:-0.67,r:0.115},
  {lane:4,id:'toum',x:0.32,y:-0.04,z:-0.42,r:0.15},
  {lane:5,id:'psch',x:0.46,y:0.30,z:-0.62,r:0.18},
  {lane:6,id:'tim',x:-0.17,y:0.15,z:-0.70,r:0.105},
  {lane:7,id:'ding',x:0.66,y:0.16,z:-0.36,r:0.19},
  {lane:8,id:'pchi',x:-0.40,y:0.33,z:-0.66,r:0.12}
];
const FAR=4.6;
/* Réglage avant le jeu : fenêtres flottantes et point d'horizon des couloirs (verrouillés pendant l'exercice). */
const FRAME_X_KEY='poumtchak.vr.fenetres.cote',FRAME_Y_KEY='poumtchak.vr.fenetres.haut';
const HZ_UP_KEY='poumtchak.vr.horizon.haut',HZ_SIDE_KEY='poumtchak.vr.horizon.cote',HZ_FAR_KEY='poumtchak.vr.horizon.loin';
const HZ_LIM={hzUp:[-3.4,4],hzSide:[-4,4],hzFar:[-0.4,8]}; /* le point de fuite peut aller presque partout : bas et loin, haut, sur les côtés */
function loadSigned(k,max){try{const v=+localStorage.getItem(k);if(Number.isFinite(v)&&Math.abs(v)<=max)return v;}catch(e){}return 0;}
const KICK_W=0.95;        /* largeur du couloir de la grosse caisse : une grande barre bien visible, loin devant, hors de la vue cachée par les pads */            /* distance d'où partent les notes, en mètres */
const STICK=0.40;         /* longueur de la baguette */
const MIN_VY=-0.35;       /* vitesse verticale minimale d'un coup (m/s) */
/* Contre les fausses frappes (pads proches, baguette qui traverse un pad pour aller sur un autre) :
   - HIT_R : la zone de frappe d'un pad = son rayon × 1,15, et un point entre deux pads va au plus proche
     (en rayons), jamais aux deux ;
   - SLOPE : un coup descend plus qu'il ne glisse (vitesse verticale ≥ 0,5 × vitesse horizontale) ;
   - REARM : la baguette doit remonter de 3 cm au-dessus du pad avant de le refrapper,
     et au moins SAME_MS entre deux coups d'une baguette sur le même pad ;
   - OTHER_MS : une baguette ne frappe pas deux pads différents en moins de 60 ms
     (en VR rien n'arrête la baguette : après le tom elle peut traverser la caisse claire en dessous). */
const HIT_R=1.15,SLOPE=0.5,REARM=0.03,SAME_MS=45,OTHER_MS=60;

let S=null; /* l'état de la session en cours, null hors VR */
const TILT_KEY='poumtchak.vr.angle';
function loadTilt(){try{const v=+localStorage.getItem(TILT_KEY);if(v>=0.2&&v<=1.3)return v;}catch(e){}return 0.7;}
const H_KEY='poumtchak.vr.hauteur';
function loadHeight(){try{const v=+localStorage.getItem(H_KEY);if(Math.abs(v)<=0.5)return v;}catch(e){}return 0;}
/* replacer la batterie après un réglage, sans changer la direction choisie */
function replace(){if(S.head)place(S.head,S.yawH||0,S.preview);}
function setHeight(v){
  S.hOff=Math.max(-0.5,Math.min(0.5,Math.round(v*100)/100));
  try{localStorage.setItem(H_KEY,String(S.hOff));}catch(e){}
  replace();
}
const D_KEY='poumtchak.vr.distance';
function loadDist(){try{const v=+localStorage.getItem(D_KEY);if(v>=-1.5&&v<=1.5)return v;}catch(e){}return 0;}
/* Décalage sur le côté et rotation de toute la batterie, choisis en la saisissant à deux mains (« Installer »). */
const SIDE_KEY='poumtchak.vr.cote',YAW_KEY='poumtchak.vr.tourne';
function loadNum(k,max){try{const v=+localStorage.getItem(k);if(Math.abs(v)<=max)return v;}catch(e){}return 0;}
function saveOffsets(){
  const r=(v,k)=>Math.round(v*k)/k;S.hOff=r(S.hOff,100);S.dOff=r(S.dOff,100);S.sOff=r(S.sOff,100);S.yOff=r(S.yOff,1000);
  try{localStorage.setItem(H_KEY,String(S.hOff));localStorage.setItem(D_KEY,String(S.dOff));
      localStorage.setItem(SIDE_KEY,String(S.sOff));localStorage.setItem(YAW_KEY,String(S.yOff));}catch(e){}
}
function setDist(v){
  S.dOff=Math.max(-1.5,Math.min(1.5,Math.round(v*10)/10));
  try{localStorage.setItem(D_KEY,String(S.dOff));}catch(e){}
  replace();
}
/* Dispositions : où sont les pads. Styles : à quoi ressemble la batterie. */
for(const P of PADS){P.bx=P.x;P.by=P.y;P.bz=P.z;P.br=P.r;}
const LAYOUTS={standard:'Standard',gaucher:'Gaucher',compacte:'Compacte',large:'Large',perso:'Perso'};
/* « Perso » : chaque pad posé à la main (Installer). Par pad : [x, y, z, rayon] dans le repère de la batterie. */
const PERSO_KEY='poumtchak.vr.kitperso';
function loadPerso(){try{const o=JSON.parse(localStorage.getItem(PERSO_KEY)||'null');if(o&&typeof o==='object')return o;}catch(e){}return null;}
function savePerso(){
  const o={};for(const p of S.pads){const q=p.g.quaternion;o[p.P.id]=[p.P.x,p.P.y,p.P.z,p.P.r,q.x,q.y,q.z,q.w].map(v=>Math.round(v*1000)/1000);}
  try{localStorage.setItem(PERSO_KEY,JSON.stringify(o));}catch(e){}
}
const STYLES={pads:'Pads',noir:'Noir',rouge:'Rouge',bleu:'Bleu',bois:'Bois'};
/* les batteries gagnées avec les récompenses (téléphone : Mes récompenses), en plus des cinq de base */
const STYLES_X={violet:'Violet',nacre:'Nacre',arcenciel:'Arc-en-ciel',or:'Or'};
function stylesNow(){let g={};try{g=JSON.parse(localStorage.getItem('poumtchak.recompenses')||'{}').got||{};}catch(e){}
  const o={...STYLES};for(const k in STYLES_X)if(g['vr-'+k])o[k]=STYLES_X[k];return o;}
const FINISH={noir:0x1B1C21,rouge:0x9A1E26,bleu:0x1F4596,bois:0x8F5D2C,violet:0x5B3DF5,nacre:0xEDE6DA,or:0xC9A23A,arcenciel:0xFFFFFF};
const CYMBALS=new Set(['tss','psch','ding','pchi']);
const L_KEY='poumtchak.vr.disposition',ST_KEY='poumtchak.vr.style';
function loadPick(key,set,def){try{const v=localStorage.getItem(key);if(set[v])return v;}catch(e){}return def;}
/* l'orientation d'un pad (null : à plat). p.tilted évite les calculs pour un pad à plat. */
function padTurn(p,q){
  if(q)p.g.quaternion.copy(q);else p.g.quaternion.identity();
  p.tilted=!!q&&Math.abs(p.g.quaternion.w)<0.99995;
}
function applyLayout(){
  if(realOn()){applyReal();return;}
  const L=S.layout,f=L==='large'?1.2:1,pp=L==='perso'?loadPerso():null;
  for(const p of S.pads){
    const P=p.P;let x=P.bx,z=P.bz;
    const q=pp&&pp[P.id];
    if(q){P.x=q[0];P.y=q[1];P.z=q[2];P.r=q[3];const k=P.r/P.br;p.g.scale.setScalar(k);p.lane.scale.x=k;padTurn(p,q.length>=8&&!P.kick?new THREE.Quaternion(q[4],q[5],q[6],q[7]).normalize():null);continue;}
    P.y=P.by;padTurn(p,null);
    if(L==='compacte'){x*=0.8;z*=0.85;}
    else if(L==='large'){x*=1.18;z*=1.1;}
    if(L==='gaucher')x=-x;
    P.x=x;P.z=z;P.r=P.br*f;
    p.g.scale.setScalar(f);p.lane.scale.x=f;
  }
}
function applyStyle(){
  const ac=S.style!=='pads',fin=FINISH[S.style]||0,rb=S.style==='arcenciel',shiny=S.style==='or'||S.style==='nacre';
  S.shellMat.color.set(fin);S.shellMat.metalness=S.style==='or'?0.85:S.style==='nacre'?0.35:0.2;S.shellMat.roughness=shiny?0.22:0.35;S.shellMat.needsUpdate=true;
  for(const p of S.pads){
    const id=p.P.id,m=p.padMat;
    if(p.shell){p.shell.visible=ac;
      /* arc-en-ciel : chaque fût prend la couleur de son couloir */
      if(rb){if(!p.rbMat)p.rbMat=new THREE.MeshStandardMaterial({color:p.color,roughness:0.3,metalness:0.3,side:THREE.DoubleSide});p.shell.material=p.rbMat;}
      else p.shell.material=S.shellMat;}
    if(p.P.kick)m.color.set(ac?(rb?p.color:fin):0x1D232E);
    else if(CYMBALS.has(id)){m.color.set(ac?0xC9A23A:0x1D232E);m.metalness=ac?0.8:0;m.roughness=ac?0.3:0.6;}
    else m.color.set(ac?0xE9E5DA:0x1D232E);
    m.needsUpdate=true;
  }
}
/* Les décors. Ils changent avec la partie :
   - Chapelle : les vitraux s'éclairent au fil du chant, une bougie s'allume tous les 4 coups justes de suite,
     la croix brille quand la série est longue, et des rayons de lumière entrent quand la jauge est pleine.
   - Colline : la nuit laisse place à l'aube au fil du chant, le soleil se lève derrière les trois croix,
     les étoiles s'effacent, et des colombes s'envolent pendant les longues séries.
   - Nuit : la scène sobre du début.
   Les autres salles (Louange, Plage, Forêt, Espace) sont dans salles.js, construites au premier choix. */
const DECORS={chapelle:'Chapelle',colline:'Colline',...Object.fromEntries(Object.entries(SALLES).map(([k,v])=>[k,v.name])),nuit:'Nuit'};
const DECOR_SAY={chapelle:'Les vitraux s\'éclairent au fil du chant, une bougie par 4 coups justes.',colline:'L\'aube se lève derrière les trois croix, des colombes pendant les séries.',nuit:'La scène sobre : rien ne bouge, le plus léger pour le casque.'};
const DC_KEY='poumtchak.vr.decor';
function box(w,h,d,mat,x,y,z,parent){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;}
function glassTexture(seed){
  const cv=document.createElement('canvas');cv.width=64;cv.height=160;const cx=cv.getContext('2d');
  const cols=['#2F5BD0','#C9302C','#F2BB4A','#3E9E5A','#8E44AD','#E8E2C8'];let r=seed*9301+49297;
  const rnd=()=>{r=(r*9301+49297)%233280;return r/233280;};
  cx.fillStyle='#14110E';cx.fillRect(0,0,64,160);
  for(let y=0;y<10;y++)for(let x=0;x<4;x++){cx.fillStyle=cols[Math.floor(rnd()*cols.length)];cx.fillRect(x*16+1.5,y*16+1.5,13,13);}
  /* une croix claire au milieu du vitrail */
  cx.fillStyle='#FFF4D0';cx.fillRect(28,30,8,90);cx.fillRect(14,55,36,8);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;
}
/* La chapelle et la colline se construisent, comme les autres salles, seulement quand on les choisit.
   Leurs matériaux sont « Lambert » (lumière calculée par sommet) : bien moins cher que « Standard »
   pour les grands murs et sols qui remplissent l'écran du casque. */
function buildDecors(){
  S.decors={};S.decorK={prog:0.3,gauge:1,streak:0};
  buildCalm();
}
const BUILTIN={
  chapelle(g){
    const D={g};
    const stone=new THREE.MeshLambertMaterial({color:0x5E554A});
    const wood=new THREE.MeshLambertMaterial({color:0x3B2A1D});
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(10,22),wood);floor.rotation.x=-Math.PI/2;floor.position.set(0,0.001,-5);g.add(floor);
    box(10.4,0.3,22,new THREE.MeshLambertMaterial({color:0x2A221B}),0,7,-5,g);
    /* les murs et les colonnes en pierre : une seule géométrie fusionnée (un appel de dessin au lieu de douze) */
    {const st=[new THREE.BoxGeometry(0.4,7,22).translate(-5,3.5,-5),new THREE.BoxGeometry(0.4,7,22).translate(5,3.5,-5),
       new THREE.BoxGeometry(10.4,7,0.4).translate(0,3.5,-14.5),new THREE.BoxGeometry(10.4,7,0.4).translate(0,3.5,4)];
     for(const x of [-3.8,3.8])for(let z=2;z>-14;z-=4)st.push(new THREE.CylinderGeometry(0.22,0.26,7,12).translate(x,3.5,z));
     g.add(new THREE.Mesh(mergeGeometries(st,false),stone));st.forEach(c=>c.dispose());}
    /* les vitraux, de chaque côté */
    D.glass=[];
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(1.1,2.8),new THREE.MeshBasicMaterial({map:glassTexture(i*2+(side>0)),color:0x333333}));
      m.position.set(side*4.78,3.6,0.5-i*4);m.rotation.y=-side*Math.PI/2;g.add(m);D.glass.push(m);
    }
    /* l'autel, la croix et les bougies, au fond */
    box(3,1,0.8,new THREE.MeshLambertMaterial({color:0xE8E2D2}),0,0.5,-13.6,g);
    const gold=new THREE.MeshLambertMaterial({color:0xC9A23A,emissive:0xF2BB4A,emissiveIntensity:0.1});
    box(0.22,3.2,0.12,gold,0,3.9,-14.2,g);box(1.6,0.22,0.12,gold,0,4.6,-14.2,g);D.cross=gold;
    D.flames=[];
    const wax=new THREE.MeshLambertMaterial({color:0xF4EEDC}),flameM=new THREE.MeshBasicMaterial({color:0xFFC861});
    const cs=[];
    for(let i=0;i<12;i++){
      const x=-1.35+i*(2.7/11);
      cs.push(new THREE.CylinderGeometry(0.035,0.035,0.28,8).translate(x,1.14,-13.45));
      const f=new THREE.Mesh(new THREE.SphereGeometry(0.03,8,6),flameM);f.scale.y=1.8;f.position.set(x,1.33,-13.45);f.visible=false;g.add(f);
      D.flames.push(f);
    }
    g.add(new THREE.Mesh(mergeGeometries(cs,false),wax));cs.forEach(c=>c.dispose());
    /* les rayons de lumière qui entrent par les vitraux */
    D.beams=[];
    const beamM=new THREE.MeshBasicMaterial({color:0xFFF1C8,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    {const bs=[];for(const side of [-1,1])for(let i=0;i<4;i++)bs.push(new THREE.CylinderGeometry(0.5,1.1,6,12,1,true).rotateZ(side*0.95).translate(side*2.6,2.2,0.5-i*4));
     const b=new THREE.Mesh(mergeGeometries(bs,false),beamM);g.add(b);D.beams.push(b);bs.forEach(c=>c.dispose());}
    D.beamM=beamM;D.bg=new THREE.Color(0x120D0A);D.bgHi=new THREE.Color(0x3A2C20);
    D.extras=chapelleExtras(g);
    return D;
  },
  /* --- la colline à l'aube --- */
  colline(g){
    const D={g};
    const grass=new THREE.MeshLambertMaterial({color:0x22301C});
    const ground=new THREE.Mesh(new THREE.CircleGeometry(40,48),grass);ground.rotation.x=-Math.PI/2;ground.position.y=0.001;g.add(ground);
    const hill=new THREE.Mesh(new THREE.SphereGeometry(9,32,16,0,Math.PI*2,0,Math.PI/2),grass);hill.scale.y=0.45;hill.position.set(0,0,-26);g.add(hill);
    const dark=new THREE.MeshBasicMaterial({color:0x0E0B0A});
    {const cr=[];for(const [x,h] of [[-2.6,2.6],[0,3.4],[2.6,2.6]])cr.push(new THREE.BoxGeometry(0.22,h,0.22).translate(x,4+h/2-0.3,-26),new THREE.BoxGeometry(h*0.5,0.2,0.22).translate(x,4+h*0.72,-26));
     g.add(new THREE.Mesh(mergeGeometries(cr,false),dark));cr.forEach(c=>c.dispose());}
    const sun=new THREE.Mesh(new THREE.SphereGeometry(2.2,24,16),new THREE.MeshBasicMaterial({color:0xFFD27A,fog:false}));sun.position.set(0,-1,-36);g.add(sun);D.sun=sun;
    const sp=[];for(let i=0;i<300;i++){const a=Math.random()*Math.PI*2,e=0.15+Math.random()*1.2,r=30;sp.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r);}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
    const starM=new THREE.PointsMaterial({color:0xffffff,size:0.12,transparent:true,fog:false});
    g.add(new THREE.Points(sg,starM));D.starM=starM;
    /* les colombes : de petites ailes blanches qui tournent au-dessus */
    D.doves=[];
    const wingG=new THREE.BufferGeometry();wingG.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0.12,-0.3,0.04,-0.05,0,0,-0.12, 0,0,0.12,0.3,0.04,-0.05,0,0,-0.12],3));
    const doveM=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});
    for(let i=0;i<5;i++){const d=new THREE.Mesh(wingG,doveM);d.visible=false;g.add(d);D.doves.push(d);}
    D.night=new THREE.Color(0x0A0D1A);D.dawn=new THREE.Color(0xE8A066);
    return D;
  }
};
/* Le fond calme derrière les notes qui tombent : une grande tache sombre aux bords fondus, posée au bout des
   couloirs. Quelle que soit la salle (claire comme Louange, chargée comme la Forêt), les notes se lisent sur
   la même couleur que dans la scène « Nuit ». Son liseré, très doux, suit la partie : bleu calme, doré pendant
   une série, corail quand la jauge baisse. Deux appels de dessin, aucune lumière. */
const CALM_BG=0x0B0E14,CALM_C={calme:new THREE.Color(0x8D9CFF),serie:new THREE.Color(0xF2BB4A),bas:new THREE.Color(0xFF8A70)};
function calmTex(ring){
  /* un rectangle aux coins ronds, aux bords très flous : un panneau sombre plutôt qu'une tache */
  const cv=document.createElement('canvas');cv.width=256;cv.height=128;const cx=cv.getContext('2d');
  cx.filter='blur('+(ring?6:14)+'px)';
  cx.beginPath();if(cx.roundRect)cx.roundRect(30,22,196,84,26);else cx.rect(30,22,196,84);
  if(ring){cx.strokeStyle='#fff';cx.lineWidth=5;cx.stroke();}else{cx.fillStyle='#fff';cx.fill();}
  return new THREE.CanvasTexture(cv);
}
function buildCalm(){
  const m=new THREE.MeshBasicMaterial({map:calmTex(false),color:CALM_BG,transparent:true,opacity:0,depthWrite:false,fog:false});
  const r=new THREE.MeshBasicMaterial({map:calmTex(true),color:0x8D9CFF,transparent:true,opacity:0,depthWrite:false,fog:false,blending:THREE.AdditiveBlending});
  const geo=new THREE.PlaneGeometry(7.2,3.6);
  S.calm=new THREE.Mesh(geo,m);S.calmRim=new THREE.Mesh(geo,r);
  /* juste au-delà du bout des couloirs (FAR = 4,6 m), devant la foule de Louange (5 m), à la hauteur des couloirs */
  for(const x of [S.calm,S.calmRim]){x.position.set(0,1.25,-4.8);x.renderOrder=-1;x.frustumCulled=false;S.kit.add(x);}
  S.calmRim.position.z+=0.01;
}
const _cc=new THREE.Color();
function updateCalm(K){
  const on=S.decor!=='nuit';S.calm.visible=S.calmRim.visible=on;if(!on)return;
  const gm=S.api.gm,play=gm.on&&!S.paused;
  const m=S.calm.material,r=S.calmRim.material;
  m.opacity+=((play?0.8:0.5)-m.opacity)*0.06;
  const ser=Math.min(1,K.streak/24),low=Math.max(0,(0.4-K.gauge)/0.4);
  _cc.copy(CALM_C.calme).lerp(CALM_C.serie,ser).lerp(CALM_C.bas,low);r.color.lerp(_cc,0.08);if(Math.abs(r.color.r-_cc.r)+Math.abs(r.color.g-_cc.g)+Math.abs(r.color.b-_cc.b)<0.006)r.color.copy(_cc);
  const want=play?0.08+0.22*ser+0.18*low+0.12*(K.pulse||0):0.05;
  r.opacity+=(want-r.opacity)*0.1;
}
function applyDecor(){
  if(S.ar){for(const k of Object.keys(S.decors))S.decors[k].g.visible=false;S.grid.visible=false;S.stage.visible=false;return;}
  const SL=SALLES[S.decor];
  if(SL&&!S.decors[S.decor]){const g=new THREE.Group();S.kit.add(g);S.decors[S.decor]={g,...SL.build(g)};}
  if(BUILTIN[S.decor]&&!S.decors[S.decor]){const g=new THREE.Group();S.kit.add(g);S.decors[S.decor]=BUILTIN[S.decor](g);}
  for(const k of Object.keys(S.decors))S.decors[k].g.visible=k===S.decor;
  S.grid.visible=S.decor==='nuit';S.stage.visible=S.decor==='nuit';
  if(S.decor==='nuit'){S.scene.background.set(BG);S.scene.fog.color.set(BG);S.scene.fog.near=3.5;S.scene.fog.far=9;}
  else if(SL){S.scene.fog.near=SL.fog[0];S.scene.fog.far=SL.fog[1];}
  else{S.scene.fog.near=8;S.scene.fog.far=S.decor==='colline'?60:30;}
  S.renderer.setClearColor(S.scene.background,1);
}
function setDecor(v){
  if(!DECORS[v])return;
  S.decor=v;try{localStorage.setItem(DC_KEY,v);}catch(e){}
  applyDecor();
}
/* À chaque image : les indicateurs du jeu (avancée du chant, jauge, série) font vivre le décor. */
function updateDecor(t){
  if(S.ar)return;
  const gm=S.api.gm,K=S.decorK,R=S.result;
  if(S.decor==='nuit'){updateCalm(K);return;}
  const dur=gm.on&&gm.chart?gm.chart.dur:0;
  let prog=gm.on&&dur?Math.max(0,Math.min(1,S.api.now()/dur)):R&&!R.quit&&!R.fell?1:0.3;
  let gauge=gm.on?Math.max(0,Math.min(1,gm.gauge==null?1:gm.gauge)):R&&R.fell?0.2:1;
  let streak=gm.on&&gm.sc?gm.sc.streak:0;
  /* pour les tests : forcer l'avancée, la jauge et la série */
  const F=S.decorForce;if(F){prog=F.prog??prog;gauge=F.gauge??gauge;streak=F.streak??streak;}
  K.prog+=(prog-K.prog)*0.03;K.gauge+=(gauge-K.gauge)*0.05;
  /* un petit sursaut à chaque coup juste, qui retombe tout seul */
  K.pulse=streak>K.streak?1:(K.pulse||0)*0.9;K.streak=streak;
  /* le temps de la musique, pour que les salles bougent en rythme (hors partie : 84 au métronome) */
  {const bt=gm.on&&gm.chart&&gm.chart.beats,bd=bt&&bt.length>1?bt[1].t-bt[0].t:gm.on&&gm.chart&&gm.chart.bpm?60/gm.chart.bpm:60/84,x=gm.on?(S.api.now()-(bt&&bt.length?bt[0].t:0))/bd:t/1000/bd;
   K.beatN=Math.floor(x);K.beat=x-K.beatN;}
  updateCalm(K);
  if(SALLES[S.decor]){SALLES[S.decor].update(S.decors[S.decor],K,t,S.scene);S.renderer.setClearColor(S.scene.background,1);return;}
  if(S.decor==='chapelle'){
    const D=S.decors.chapelle,lit=0.2+0.8*K.prog*(0.4+0.6*K.gauge);
    for(const m of D.glass)m.material.color.setScalar(lit);
    const n=Math.min(12,Math.floor(K.streak/4))+(gm.on?0:4);
    D.flames.forEach((f,i)=>{f.visible=i<n;if(f.visible)f.scale.y=1.6+0.3*Math.sin(t/90+i*1.7);});
    D.cross.emissiveIntensity=0.1+Math.min(1,K.streak/32)*1.2;
    chapelleUpdate(D.extras,K,t);
    D.beamM.opacity=Math.max(0,(K.gauge-0.6)/0.4)*K.prog*0.16;D.beams[0].visible=D.beamM.opacity>0.003;
    S.scene.background.copy(D.bg).lerp(D.bgHi,K.prog*K.gauge);S.scene.fog.color.copy(S.scene.background);
  }else if(S.decor==='colline'){
    const D=S.decors.colline,a=K.prog*(0.5+0.5*K.gauge);
    S.scene.background.copy(D.night).lerp(D.dawn,a);S.scene.fog.color.copy(S.scene.background);
    D.sun.position.y=-2.5+a*9;D.starM.opacity=Math.max(0,1-a*1.6);
    const fly=K.streak>=12,nd=Math.min(D.doves.length,Math.floor(K.streak/8));
    D.doves.forEach((d,i)=>{
      d.visible=fly&&i<nd;if(!d.visible)return;
      const w=t/1000*0.5+i*1.26,r=4+i*0.7;
      d.position.set(Math.cos(w)*r,4.5+i*0.4+0.2*Math.sin(t/300+i),-8+Math.sin(w)*r);
      d.rotation.set(0,-w,0.5*Math.sin(t/120+i));
    });
  }
  S.renderer.setClearColor(S.scene.background,1);
}
/* Mains visibles en jouant : un poing simple (paume, quatre doigts enroulés, pouce) autour de chaque baguette.
   Le Quest 2 ne suit pas les doigts quand on tient les manettes : le poing est dessiné, pas suivi. */
const HV_KEY='poumtchak.vr.mainsvisibles',HANDVIS={non:'Non',oui:'Oui'};
let fistMat=null;
/* Un poing qui tient la baguette : paume arrondie, quatre doigts enroulés avec leurs jointures, pouce posé
   sur la baguette, poignet et avant-bras. mat : la matière (peau, ou celle du fantôme). */
function buildFistShape(side,mat){
  fistMat=fistMat||new THREE.MeshStandardMaterial({color:0xE2B99C,roughness:0.65});
  const m=mat||fistMat,g=new THREE.Group();g.name='poing-dessine';
  /* la baguette suit -z dans le support ; le dos de la main est vers l'extérieur (x), en miroir pour la gauche */
  if(side==='left')g.scale.x=-1;
  const cap=(r,l,x,y,z,rx,ry,rz,sx,sy,sz)=>{const c=new THREE.Mesh(new THREE.CapsuleGeometry(r,l,6,12),m);c.position.set(x,y,z);c.rotation.set(rx||0,ry||0,rz||0);if(sx)c.scale.set(sx,sy,sz);g.add(c);return c;};
  /* paume : une capsule couchée le long de la baguette, aplatie */
  cap(0.024,0.055,0.026,-0.006,0.006,Math.PI/2,0,0,0.75,1,1);
  /* doigts : un anneau par doigt autour de la baguette (ouvert au-dessus, où se pose le pouce), une jointure ronde */
  const ring=new THREE.TorusGeometry(0.0165,0.0088,10,18,Math.PI*1.35),kn=new THREE.SphereGeometry(0.0098,12,10);
  [0.032,0.012,-0.008,-0.026].forEach((z,i)=>{
    const sc=[1,1.04,1,0.86][i];
    const f=new THREE.Mesh(ring,m);f.position.set(0,0,z);f.rotation.z=Math.PI*0.825;f.scale.setScalar(sc);g.add(f);
    const k=new THREE.Mesh(kn,m);k.position.set(0.021*sc,-0.012*sc,z);k.scale.setScalar(sc);g.add(k);
  });
  /* pouce : couché sur la baguette, vers l'avant */
  cap(0.0092,0.036,0.007,0.018,-0.022,Math.PI/2,0,0.15);
  /* poignet et avant-bras, vers l'arrière et un peu vers le bas */
  cap(0.024,0.03,0.03,-0.012,0.07,Math.PI/2+0.25,0,0);
  cap(0.028,0.17,0.034,-0.05,0.19,Math.PI/2+0.35,0,0,1,1,0.85);
  return g;
}
const FISTS=new Set();
/* après Spin › Ma prise : les mains déjà là reprennent la nouvelle prise */
function refreshFists(){for(const g of FISTS){if(!g.parent){FISTS.delete(g);continue;}if(g.userData.apply)g.userData.apply();}fistsVis();}
/* Les mains (les tiennes, celles du fantôme) ne se montrent qu'avec ta vraie prise, enregistrée dans Spin › Ma prise :
   sans elle, une main devinée est laide. Il reste alors les baguettes seules. */
function fistShown(g){return !!SPIN.loadPrise()&&(g.userData.ghost||S.handVis==='oui');}
function fistsVis(){
  for(const st of S.sticks)if(st.fist)st.fist.visible=fistShown(st.fist);
  if(S.ghost)for(const h of S.ghost.hands)if(h.fist)h.fist.visible=fistShown(h.fist);
}
function buildFist(holder,side,mat){
  const g=new THREE.Group();g.name='poing';
  const fb=buildFistShape(side,mat);g.add(fb);
  g.userData.ghost=!!mat;g.visible=fistShown(g);holder.add(g);
  /* la vraie main de Spin (doigts articulés), dès qu'elle est chargée ; le poing dessiné reste en repli */
  new GLTFLoader().load('./vr/hands/'+(side==='left'?'left':'right')+'.glb',gl=>{
    if(!g.parent)return;
    const m=gl.scene,B={};
    /* opaque (ou, pour le fantôme, qui écrit sa profondeur) : sinon les doigts transparents se recouvrent et scintillent */
    const hm=mat?mat.clone():handSkin();if(mat){hm.depthWrite=true;}
    m.traverse(o=>{if(o.isMesh){o.material=hm;o.frustumCulled=false;}if(o.name)B[o.name]=o;});
    const w=new THREE.Group();w.matrixAutoUpdate=false;
    g.userData.gripErr=gripPose(m,B,side,w.matrix);
    w.add(m);fb.visible=false;g.add(w);
    /* ta vraie prise, enregistrée dans Spin › Ma prise : elle remplace la prise calculée */
    g.userData.apply=()=>{
      const cap=SPIN.loadPrise(),cp=cap&&cap[side];if(!cp)return;
      for(const n in cp){const b=B[n],v=cp[n];if(!b)continue;b.position.set(v[0],v[1],v[2]);b.quaternion.set(v[3],v[4],v[5],v[6]);}
      m.position.set(0,0,0);m.quaternion.identity();m.scale.set(1,1,1);w.matrix.identity();
      g.userData.prise=true;
    };
    g.userData.apply();FISTS.add(g);
  },undefined,()=>{});
  return g;
}
/* La prise : la baguette traverse la paume en diagonale (de l'index au talon de la main), les doigts se referment
   autour, le pouce se pose dessus. Les angles ne sont pas devinés : pour chaque doigt on cherche celui qui colle
   le mieux les phalanges à la baguette. M reçoit la place de la main dans le support de la baguette (-z = vers le bout). */
const GRIP={r:0.0085,fing:0.0085,off:0.02,scale:1.05,z:0.005};
function gripPose(m,B,side,M){
  m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.updateMatrixWorld(true);
  for(const k in B){B[k].userData.q0=B[k].quaternion.clone();B[k].userData.p0=B[k].position.clone();}
  /* le côté paume se vérifie : on essaie les deux et on garde la prise la plus serrée */
  const tries=[1,-1].map(sg=>{const T=new THREE.Matrix4(),r=gripTry(B,side,T,sg);return {e:r.e,T,set:r.set};});
  const best=tries[0].e<=tries[1].e?tries[0]:tries[1];
  for(const [nm,p,q] of best.set){B[nm].position.copy(p);B[nm].quaternion.copy(q);}
  M.copy(best.T);
  return best.e;
}
/* Les articulations du modèle sont toutes au même niveau (le suivi des mains WebXR place chacune directement) :
   plier un doigt, c'est donc tourner nous-mêmes les phalanges suivantes autour de l'articulation. */
function gripTry(B,side,M,sg){
  const arm=B['wrist'].parent,A=arm.matrixWorld,Ai=A.clone().invert();
  const V=()=>new THREE.Vector3(),toM=p=>p.clone().applyMatrix4(A),L=nm=>B[nm].userData.p0;
  const W=toM(L('wrist')),IK=toM(L('index-finger-phalanx-proximal')),PK=toM(L('pinky-finger-phalanx-proximal')),PM=toM(L('pinky-finger-metacarpal'));
  const n=V().subVectors(IK,W).cross(V().subVectors(PK,W)).normalize().multiplyScalar((side==='left'?-1:1)*sg);
  const heel=V().lerpVectors(W,PM,0.55),d=V().subVectors(IK,heel).normalize();
  n.addScaledVector(d,-n.dot(d)).normalize();
  const P0=V().lerpVectors(heel,IK,0.5).addScaledVector(n,GRIP.off);
  const dist=pl=>{const q=toM(pl).sub(P0);return q.addScaledVector(d,-q.dot(d)).length();};
  const want=GRIP.r+GRIP.fing;
  /* pose d'une chaîne : on plie aux articulations js, d'angles angs, autour de l'axe ax (repère du modèle) */
  const pose=(ch,js,ax,angs)=>{
    const p=ch.map(nm=>L(nm).clone()),q=ch.map(nm=>B[nm].userData.q0.clone());
    const a=ax.clone().transformDirection(Ai);
    js.forEach((j,i)=>{const R=new THREE.Quaternion().setFromAxisAngle(a,angs[i]);
      for(let k=j;k<ch.length;k++){q[k].premultiply(R);if(k>j)p[k].sub(p[j]).applyQuaternion(R).add(p[j]);}
      a.applyQuaternion(R);});
    return {p,q};
  };
  const cost=(p,ks)=>{let c=0;for(const k of ks){const e=dist(p[k])-want;c+=e<0?e*e*9:e*e;}return c/ks.length;};
  const set=[];let err=0;
  const solve=(ch,js,ks,axes,lo,hi,k)=>{
    let best=null;
    for(const ax of axes)for(let t=lo;t<=hi;t+=0.03){const r=pose(ch,js,ax,k.map(x=>x*t)),c=cost(r.p,ks);if(!best||c<best.c)best={c,r};}
    ch.forEach((nm,i)=>set.push([nm,best.r.p[i],best.r.q[i]]));err=Math.max(err,Math.sqrt(best.c));
  };
  for(const f of ['index','middle','ring','pinky']){
    const ch=['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'].map(x=>f+'-finger-'+x);
    const dir=toM(L(ch[4])).sub(toM(L(ch[1]))).normalize(),ax=V().crossVectors(dir,n).normalize();
    solve(ch,[1,2,3],[2,3,4],[ax,ax.clone().negate()],0,2.4,[1,1.1,0.8]);
  }
  {const ch=['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'];
   const dir=toM(L(ch[3])).sub(toM(L(ch[1]))).normalize(),c1=V().crossVectors(dir,n).normalize(),c2=V().crossVectors(dir,c1);
   const axes=[];for(const w of [c1,n.clone(),c2])axes.push(w,w.clone().negate());
   solve(ch,[0,1,2],[2,3],axes,0,1.2,[0.5,1,0.8]);}
  /* la main va sur la baguette : d vers le bout (-z), le côté paume vers le bas, un peu vers l'intérieur */
  const e3=V().crossVectors(d,n);
  const f1=new THREE.Vector3(0,0,-1),f2=new THREE.Vector3(side==='left'?0.35:-0.35,-1,0).normalize(),f3=V().crossVectors(f1,f2);
  const E=new THREE.Matrix4().makeBasis(d,n,e3),F=new THREE.Matrix4().makeBasis(f1,f2,f3);
  M.makeTranslation(0,0,GRIP.z).multiply(F).multiply(E.transpose()).multiply(new THREE.Matrix4().makeScale(GRIP.scale,GRIP.scale,GRIP.scale)).multiply(new THREE.Matrix4().makeTranslation(-P0.x,-P0.y,-P0.z));
  return {e:+(err*1000).toFixed(1),set}; /* écart du pire doigt à la baguette, en mm */
}
let skinMat=null;
const handSkin=()=>skinMat||(skinMat=new THREE.MeshStandardMaterial({color:0xE2B99C,roughness:0.65}));
/* Les mains du batteur fantôme : pendant l'écoute de « Écoute puis rejoue », deux mains tiennent des baguettes
   et jouent chaque coup de la batterie, une main par côté (la caisse claire en alternance). */
const GHOST_KEY='poumtchak.vr.fantome';
/* Couloirs : tous (par défaut, la batterie complète, même ceux sans note à ce niveau) ou seulement ceux du chant */
const LANES_KEY='poumtchak.vr.couloirs',LANES={tous:'Tous',joues:'Ceux du chant'};
/* Onde des pieds : le cercle bleu au sol à chaque coup de pédale (et l'anneau de la grosse caisse), plus ou moins large */
const WAVE_KEY='poumtchak.vr.onde',WAVES={normale:'Normale',large:'Large',immense:'Immense'},WAVE_K={normale:1,large:2.2,immense:3.6};
/* Anticipation : voir les notes venir plus tôt (elles descendent plus lentement) et, dès qu'elle est réglée plus haut,
   le pad qui va être frappé s'allume avant la note */
const AHEAD_KEY='poumtchak.vr.anticipation',AHEADS={normale:'Normale',longue:'Longue',tres:'Très longue'},AHEAD_K={normale:1,longue:1.6,tres:2.3};
const GH_REST=0.11,GH_UP=0.12,GH_DOWN=0.11,GH_DELAY=0.05; /* GH_DELAY : le coup se voit un peu après l'instant du son, pas avant */
function buildGhost(){
  const mat=new THREE.MeshStandardMaterial({color:0xBDEBFF,emissive:0x2C8FD6,emissiveIntensity:0.55,transparent:true,opacity:0.55,roughness:0.35,metalness:0.1,depthWrite:false});
  /* un halo : la même forme, un peu plus grande, vue de l'intérieur, en lumière additive */
  const glow=new THREE.MeshBasicMaterial({color:0xE8FBFF,transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false});
  const ringMat=new THREE.MeshBasicMaterial({color:0x8FDDFF,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const hands=['left','right'].map(side=>{
    const g=new THREE.Group(),holder=new THREE.Group();holder.rotation.x=-0.5;g.add(holder);
    const stick=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.009,STICK,10),mat);
    stick.rotation.x=-Math.PI/2;stick.position.z=-STICK/2+0.05;holder.add(stick);
    const fist=buildFist(holder,side,mat);
    const tip=new THREE.Mesh(new THREE.SphereGeometry(0.016,12,10),glow);tip.position.z=-STICK+0.05;holder.add(tip);
    g.visible=false;g.traverse(o=>{o.renderOrder=4;});S.kit.add(g);
    /* l'onde bleue sur le pad à chaque coup du fantôme */
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.05,8,40),ringMat.clone());ring.rotation.x=Math.PI/2;ring.visible=false;S.kit.add(ring);
    return {g,i:0,side,ring,fist};
  });
  /* les pieds : deux pédales au sol, bien visibles (plus opaques, une jambe jusqu'au genou, un éclair au sol
     à chaque appui). À droite la grosse caisse, à gauche la pédale du charleston. */
  const footMat=new THREE.MeshStandardMaterial({color:0xD8F4FF,emissive:0x3FA9F5,emissiveIntensity:0.9,transparent:true,opacity:0.8,roughness:0.35,depthWrite:false});
  const flashMat=new THREE.MeshBasicMaterial({color:0x8FDDFF,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  const makeFoot=(x,z,tint)=>{
    const m=tint?footMat.clone():footMat;if(tint){m.emissive.setHex(tint);}
    const pedal=new THREE.Group(),plate=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.02,0.3),m);plate.position.set(0,0.01,0);pedal.add(plate);
    const shoe=new THREE.Group();
    const sole=new THREE.Mesh(new THREE.CapsuleGeometry(0.055,0.2,6,12),m);sole.rotation.x=Math.PI/2;sole.scale.set(1,1,0.6);sole.position.set(0,0.04,0);shoe.add(sole);
    const ankle=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,0.16,6,12),m);ankle.position.set(0,0.15,0.11);ankle.rotation.x=-0.25;shoe.add(ankle);
    /* la jambe jusqu'au genou : on la voit au-dessus des pads, même quand la pédale est cachée */
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,0.3,6,12),m);shin.position.set(0,0.36,0.2);shin.rotation.x=-0.45;shoe.add(shin);
    const knee=new THREE.Mesh(new THREE.SphereGeometry(0.065,14,10),m);knee.position.set(0,0.52,0.28);shoe.add(knee);
    shoe.position.set(0,0.015,0.13);pedal.add(shoe);
    const flash=new THREE.Mesh(new THREE.CircleGeometry(0.2,32),flashMat.clone());flash.rotation.x=-Math.PI/2;flash.position.set(0,0.004,0);pedal.add(flash);
    pedal.position.set(x,0,z);pedal.visible=false;pedal.traverse(o=>{o.renderOrder=4;});S.kit.add(pedal);
    return {pedal,shoe,flash,i:0,press:0,presses:0,at:-9};
  };
  const kickF=makeFoot(0.1,-0.42,0),hhF=makeFoot(-0.25,-0.4,0xF5C23F);
  const pedal=kickF.pedal,shoe=kickF.shoe;
  S.ghost={hands,pedal,shoe,feet:{kick:kickF,hhf:hhF},chart:null,hits:[],kicks:[],ki:0,press:0};
}
/* les coups à jouer pour chaque main : [{t, pad}], dans l'ordre */
function ghostPlan(chart,mode){
  /* écoute : ce que joue la batterie (accompagnement) ; avec moi : aussi les notes à jouer */
  const ev=[];
  /* le fantôme ne joue que ce que le joueur a à jouer : les pads retirés à ce niveau (crash en « Moyen »…)
     restent dans le son, mais aucune main ne les frappe. La grosse caisse reste au pied. */
  const mine=p=>p&&(p.P.kick||S.active.has(p.P.lane));
  if(chart.kind==='echo')for(const x of chart.backing){const id=x.id==='tchaa'?'tss':x.id,p=S.pads.find(q=>q.P.id===id);if(mine(p))ev.push({t:x.t,p});}
  /* notes jouées par l'appli (allégées) : le fantôme ne les joue pas non plus */
  if(mode==='avec')for(const n of chart.notes)if(!n.light)ev.push({t:n.t,p:S.pads[n.lane]});
  /* « Regarder l'Esprit » et ses explications : il joue toutes les notes */
  if(mode==='tout')for(const n of chart.notes)if(!n.auto||n.lane===0)ev.push({t:n.t,p:S.pads[n.lane]});
  ev.sort((a,b)=>a.t-b.t);
  const per={left:[],right:[],kick:ev.filter(e=>e.p&&e.p.P.kick).map(e=>e.t)};let alt=0;
  /* le charleston passe au pied (pédale de gauche) seulement quand les deux mains sont prises au même
     moment (au moins deux autres coups de main à moins de 70 ms). Seul, il se joue à la main. */
  const isHH=p=>p&&(p.P.id==='tss'||p.P.id==='tchaa');
  const busy=t=>ev.reduce((n,e)=>n+(e.p&&!e.p.P.kick&&!isHH(e.p)&&Math.abs(e.t-t)<0.07?1:0),0)>=2;
  const foot=new Set();
  if(S.ghostKick)for(const e of ev)if(isHH(e.p)&&busy(e.t))foot.add(e.t);
  per.hhf=[...foot].sort((a,b)=>a-b);
  for(const e of ev){
    const p=e.p,x={t:e.t};
    if(!p||p.P.kick)continue;
    if(foot.has(e.t)&&isHH(p))continue;
    const cx=p.P.bx!=null?p.P.x:p.g.position.x;
    const hand=Math.abs(cx)<0.2?(alt++%2?'left':'right'):cx<0?'left':'right';
    per[hand].push({t:x.t,pad:p});
  }
  return per;
}
const _gsm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function updateGhost(now,show){
  const G=S.ghost;if(!G)return;
  if(!show){for(const h of G.hands){h.g.visible=false;h.ring.visible=false;}for(const k in G.feet)G.feet[k].pedal.visible=false;return;}
  now-=GH_DELAY;
  const ch=S.api.gm.chart,md=S.api.gm.watch?'tout':S.ghostMode;
  if(G.chart!==ch||G.mode!==md||!G.plan||G.ver!==S.api.gm.thinVer){G.ver=S.api.gm.thinVer;G.chart=ch;G.mode=md;G.plan=ghostPlan(ch,md);G.hands.forEach(h=>{h.i=0;});for(const k in G.feet)G.feet[k].i=0;
    /* la pédale du charleston sous le charleston (côté gauche), où qu'il soit placé */
    const hp=S.pads.find(q=>q.P.id==='tss');if(hp)G.feet.hhf.pedal.position.x=Math.max(-0.5,Math.min(-0.18,hp.g.position.x*0.7));}
  if(G.lastNow!=null&&now<G.lastNow-0.05){G.hands.forEach(h=>{h.i=0;});for(const k in G.feet)G.feet[k].i=0;} /* retour en arrière (boucle) */
  G.lastNow=now;
  /* les pieds : enfoncés de 80 ms avant le coup jusqu'à 60 ms après, visibles 1,5 s autour d'un coup */
  for(const k in G.feet){
    const F=G.feet[k],ks=G.plan[k]||[];let near=false,press=0;
    while(F.i<ks.length&&ks[F.i]<now-0.2)F.i++;
    for(let j=Math.max(0,F.i-1);j<ks.length&&ks[j]<now+1.5;j++){const d=now-ks[j];if(d>-0.08&&d<0.06)press=1;if(d>-1.5&&d<1.5)near=true;}
    if(press&&!F.press){F.presses++;F.at=now;}
    F.press=press;F.pedal.visible=S.ghostKick&&near;
    F.shoe.rotation.x=-0.32*press;
    const wk=WAVE_K[S.wave]||1,fa=(now-F.at)/(0.35*(1+0.3*(wk-1)));F.flash.material.opacity=fa>=0&&fa<1?Math.min(1,0.75*(1-fa)*(1+0.25*(wk-1))):0;F.flash.scale.setScalar((0.7+0.6*Math.max(0,Math.min(1,fa)))*wk);
  }
  G.press=G.feet.kick.press;G.presses=G.feet.kick.presses;
  for(const h of G.hands){
    const hits=G.plan[h.side];
    if(!hits.length){h.g.visible=false;h.ring.visible=false;continue;}
    while(h.i<hits.length&&hits[h.i].t<now-0.12)h.i++;
    const prev=h.i>0?hits[h.i-1]:null,next=hits[h.i]||null;
    const ref=next||prev;
    /* loin de tout coup (plus de 3 s) : la main se retire */
    const near=(next&&next.t-now<3)||(prev&&now-prev.t<1.5);
    h.g.visible=!!near;if(!near){h.ring.visible=false;continue;}
    const a=prev||next,b=next||prev,span=Math.max(0.05,b.t-a.t);
    const k=prev&&next?_gsm((now-prev.t-0.04)/Math.max(0.05,span-0.08)):1;
    const pa=a.pad.g.position,pb=b.pad.g.position;
    const x=pa.x+(pb.x-pa.x)*k,z=pa.z+(pb.z-pa.z)*k;
    const topY=pa.y+(pb.y-pa.y)*k+0.02;
    const rise=prev?_gsm((now-prev.t)/GH_UP):1,fall=next?_gsm((next.t-now)/GH_DOWN):1;
    /* gestes cohérents : la main se lève d'autant plus que le temps libre est long, et monte en arc quand elle change de pad
       (elle passe au-dessus des pads au lieu de glisser à ras), sans jamais dépasser ce que le temps permet */
    const dxz=Math.hypot(pb.x-pa.x,pb.z-pa.z),free=Math.max(0,span-GH_UP-GH_DOWN);
    const cap=Math.min(GH_REST*1.6,0.03+free*0.35),arc=prev&&next?Math.min(0.09,dxz*0.22)*Math.sin(Math.PI*Math.min(1,Math.max(0,(now-prev.t)/span))):0;
    const lift=Math.min(cap,GH_REST)*Math.min(rise,fall)+arc*Math.min(1,free/0.15);
    h.tip=h.tip||new THREE.Vector3();h.tip.set(x,topY+lift,z);
    /* le bout de la baguette est à 0,35 m devant la poignée, inclinée de 0,5 rad vers le bas */
    /* orientation : la baguette part de l'épaule du joueur (sous sa tête, de son côté) et pointe vers le pad visé ;
       sans casque (aperçu), on prend une épaule à 0,2 m de chaque côté, 0,5 m derrière le centre de la batterie */
    if(!h.sh)h.sh=new THREE.Vector3();
    if(S.camera){S.camera.getWorldPosition(h.sh);S.kit.worldToLocal(h.sh);
      const fw=new THREE.Vector3();S.camera.getWorldDirection(fw);fw.y=0;if(fw.lengthSq()<1e-4)fw.set(0,0,-1);fw.normalize();
      h.sh.x+=-fw.z*0.2*(h.side==='left'?-1:1);h.sh.z+=fw.x*0.2*(h.side==='left'?-1:1);}
    else h.sh.set(h.side==='left'?-0.2:0.2,1,0.5);
    let yaw=Math.atan2(-(x-h.sh.x),-(z-h.sh.z));
    yaw=Math.max(-1.1,Math.min(1.1,yaw)); /* jamais de poignet tordu : au plus 63 degrés de chaque côté */
    h.yaw=h.yaw==null?yaw:h.yaw+(yaw-h.yaw)*0.35; /* lissé : pas de saccade quand on change de pad */
    h.g.rotation.y=h.yaw;
    const back=Math.cos(0.5)*(STICK-0.05);
    h.g.position.set(x+Math.sin(h.yaw)*back,topY+lift+Math.sin(0.5)*(STICK-0.05),z+Math.cos(h.yaw)*back);
    h.lift=lift;
    /* l'onde : 0,3 s après chaque coup, sur le pad frappé */
    const ra=prev?(now-prev.t)/0.3:2;h.ring.visible=ra>=0&&ra<1;
    if(h.ring.visible){const pp=prev.pad;h.ring.position.set(pp.g.position.x,pp.g.position.y+0.035,pp.g.position.z);h.ring.scale.setScalar(pp.P.r*(0.9+0.5*ra));h.ring.material.opacity=0.8*(1-ra);}
  }
}
/* Fantôme : non ; écoute (il joue pendant l'écoute de « Écoute puis rejoue ») ; avec moi (il joue aussi
   les notes à jouer, en même temps que toi, dans toutes les parties) */
const GHOST_MODES={non:'non',ecoute:'écoute',avec:'avec moi'};
function loadGhostMode(){try{const v=localStorage.getItem(GHOST_KEY);return v==='non'||v==='avec'?v:'ecoute';}catch(e){return 'ecoute';}}
function setGhost(v){
  if(!GHOST_MODES[v])v=v==='oui'?'ecoute':'non';
  S.ghostMode=v;S.ghostOn=v!=='non';try{localStorage.setItem(GHOST_KEY,v);}catch(e){}
}
function setWave(v){if(!WAVES[v])return;S.wave=v;try{localStorage.setItem(WAVE_KEY,v);}catch(e){}}
/* D'où partent les notes : chacune au bout de son couloir (droit vers le lointain), ou toutes d'un même point
   en haut, au loin, où les couloirs se resserrent, puis elles s'écartent vers leur pad (idée du prof de Victor) */
const DEPART_KEY='poumtchak.vr.depart',DEPARTS={couloirs:'Chacune son couloir',point:'D\'un seul point'};
const DEPART_TAPER=0.12; /* largeur du couloir au point de départ, en part de sa largeur au pad */
function setDepart(v){if(!DEPARTS[v])return;S.depart=v;try{localStorage.setItem(DEPART_KEY,v);}catch(e){}for(const p of S.pads)padPose(p);}
const laneLen=p=>p.len||FAR;
/* largeur relative d'une note ou d'un temps à la fraction u du chemin (0 = pad, 1 = départ) */
const laneK=u=>S.depart==='point'?1-(1-DEPART_TAPER)*Math.max(0,Math.min(1,u)):1;
/* Fenêtres et horizon : réglables seulement avant une partie ; le jeu les verrouille. */
function lockUi(){S.msg='Verrouillé pendant l\'exercice : règle les fenêtres et l\'horizon avant de commencer.';}
function setFrame(axis,v){
  if(S.api.gm.on){lockUi();return false;}
  const lim=axis==='frameX'?0.8:0.6,key=axis==='frameX'?FRAME_X_KEY:FRAME_Y_KEY;
  S[axis]=Math.round(Math.max(-lim,Math.min(lim,v))*100)/100;
  try{localStorage.setItem(key,String(S[axis]));}catch(e){}
  S.menuMoved=false;menuDefault();
  S.msg='Fenêtres : côté '+(S.frameX>0?'+':'')+Math.round(S.frameX*100)+' cm · haut '+(S.frameY>0?'+':'')+Math.round(S.frameY*100)+' cm';
  return true;
}
function setHorizon(axis,v){
  if(S.api.gm.on){lockUi();return false;}
  const [lo,hi]=HZ_LIM[axis];
  S[axis]=Math.round(Math.max(lo,Math.min(hi,v))*100)/100;
  hzSave();for(const p of S.pads)padPose(p);
  S.msg=hzText();
  return true;
}
function resetFrame(){if(S.api.gm.on){lockUi();return false;}S.frameX=0;S.frameY=0;try{localStorage.removeItem(FRAME_X_KEY);localStorage.removeItem(FRAME_Y_KEY);}catch(e){}S.menuMoved=false;menuDefault();S.msg='Fenêtres remises au centre';return true;}
const hzCm=v=>(v>0?'+':'')+Math.round(v*100)+' cm';
function hzText(){return 'Point de fuite : haut '+hzCm(S.hzUp)+' · loin '+hzCm(S.hzFar)+' · côté '+hzCm(S.hzSide);}
function hzSave(){try{localStorage.setItem(HZ_UP_KEY,String(S.hzUp));localStorage.setItem(HZ_SIDE_KEY,String(S.hzSide));localStorage.setItem(HZ_FAR_KEY,String(S.hzFar));}catch(e){}}
/* Attraper le point de fuite : dans « Fenêtres et horizon », serrer une poignée (sans viser le menu) et bouger la main ;
   le point suit la main, 5 fois plus loin (il est à plusieurs mètres). On lâche : il reste là. */
const HZ_GAIN=5,_hw=new THREE.Vector3();
function hzGrab(st,held){
  if(S.sub!=='fen'||S.api.gm.on||!st.tip){st.hz=null;return false;}
  if(!held){if(st.hz){st.hz=null;hzSave();}return false;}
  st.tip.getWorldPosition(_hw);S.kit.worldToLocal(_hw);
  if(!st.hz){
    if(S.hover.get(st))return false; /* poignée sur le menu : c'est le menu qu'on déplace */
    const F=eyeFrame();
    st.hz={p0:_hw.clone(),up:F.u0.clone(),v:F.v.clone(),r:F.r.clone(),a:[S.hzUp,S.hzFar,S.hzSide]};
    if(st.src)pulse(st,0.4,20);
  }
  const d=_hw.clone().sub(st.hz.p0).multiplyScalar(HZ_GAIN),H=st.hz;
  const c=(k,x)=>Math.max(HZ_LIM[k][0],Math.min(HZ_LIM[k][1],x));
  S.hzUp=Math.round(c('hzUp',H.a[0]+d.dot(H.up))*100)/100;
  S.hzFar=Math.round(c('hzFar',H.a[1]+d.dot(H.v))*100)/100;
  S.hzSide=Math.round(c('hzSide',H.a[2]+d.dot(H.r))*100)/100;
  for(const p of S.pads)padPose(p);
  S.msg=hzText();
  return true;
}
/* la boule qui montre le point de fuite pendant le réglage */
function hzMark(){
  const on=S.sub==='fen'&&!S.api.gm.on&&S.depart==='point';
  if(!S.hzM){if(!on)return;S.hzM=new THREE.Mesh(new THREE.SphereGeometry(0.12,16,12),new THREE.MeshBasicMaterial({color:0xF2BB4A,transparent:true,opacity:0.9,depthTest:false}));S.hzM.renderOrder=20;S.kit.add(S.hzM);}
  S.hzM.visible=on;
  if(on){const F=eyeFrame();S.hzM.position.copy(F.pt);S.hzM.scale.setScalar(1+0.15*Math.sin(performance.now()/250));}
}
function resetHorizon(){if(S.api.gm.on){lockUi();return false;}S.hzUp=0;S.hzSide=0;S.hzFar=0;try{localStorage.removeItem(HZ_UP_KEY);localStorage.removeItem(HZ_SIDE_KEY);localStorage.removeItem(HZ_FAR_KEY);}catch(e){}for(const p of S.pads)padPose(p);S.msg='Point d\'horizon remis au départ';return true;}
function setAhead(v){if(!AHEADS[v])return;S.ahead=v;try{localStorage.setItem(AHEAD_KEY,v);}catch(e){}}
function setLanes(v){if(!LANES[v])return;S.lanes=v;try{localStorage.setItem(LANES_KEY,v);}catch(e){}}
function setGhostKick(v){
  S.ghostKick=v==='oui';try{localStorage.setItem(GHOST_KEY+'kick',v);}catch(e){}
}
function setHandVis(v){
  if(!HANDVIS[v])return;
  S.handVis=v;try{localStorage.setItem(HV_KEY,v);}catch(e){}
  fistsVis();
  if(v==='oui'&&!SPIN.loadPrise())S.msg='Pour voir tes mains, enregistre d\'abord ta prise : Spin › Ma prise.';
}
function setLayout(v){
  if(!LAYOUTS[v]||(v==='perso'&&!loadPerso()))return;
  S.layout=v;try{localStorage.setItem(L_KEY,v);}catch(e){}
  applyLayout();replace();
}
function setStyle(v){
  if(!stylesNow()[v])return;
  S.style=v;try{localStorage.setItem(ST_KEY,v);}catch(e){}
  applyStyle();
}
/* Se déplacer : le stick gauche fait glisser le joueur (en vrai, c'est le monde qui glisse), le stick droit le fait
   tourner par crans quand le menu n'est pas là. S.head est l'ancre de la batterie : elle bouge avec le monde. */
const MOVE_SPEED=1.2,TURN=Math.PI/6;
/* La pose de la batterie : S.base (position au sol et direction), puis l'inclinaison S.pitch, qui fait
   pivoter toute la scène autour de la tête, vers le haut, pour jouer couché ou allongé. */
const PITCH_KEY='poumtchak.vr.inclinaison',PITCH_MAX=Math.PI/2;
function loadPitch(){try{const v=+localStorage.getItem(PITCH_KEY);if(v>=0&&v<=PITCH_MAX)return v;}catch(e){}return 0;}
function setPitch(v,save=true){
  S.pitch=Math.max(0,Math.min(PITCH_MAX,v));
  if(save)try{localStorage.setItem(PITCH_KEY,S.pitch.toFixed(3));}catch(e){}
  pose();if(save)for(const p of S.pads)padPose(p);
}
const ROLL_KEY='poumtchak.vr.roulis';
function loadRoll(){try{const v=+localStorage.getItem(ROLL_KEY);if(Math.abs(v)<=PITCH_MAX)return v;}catch(e){}return 0;}
/* Rotation sur le côté : la scène pivote autour de l'axe avant-arrière, comme si on jouait couché sur le flanc. */
function setRoll(v,save=true){
  S.roll=Math.max(-PITCH_MAX,Math.min(PITCH_MAX,v));
  if(save)try{localStorage.setItem(ROLL_KEY,S.roll.toFixed(3));}catch(e){}
  pose();if(save)for(const p of S.pads)padPose(p);
}
function pose(){
  const b=S.base,k=S.kit;if(!b)return;
  k.rotation.set(S.pitch,b.yaw,S.roll,'YXZ');
  k.position.set(b.x,b.y,b.z);
  if((S.pitch||S.roll)&&S.head){
    /* le pivot : la tête ; elle garde sa place dans la batterie quand on incline */
    const H=S.head,l=new THREE.Vector3(H.x-b.x,H.y-b.y,H.z-b.z).applyAxisAngle(new THREE.Vector3(0,1,0),-b.yaw);
    k.position.copy(H).sub(l.applyQuaternion(k.quaternion));
  }
}
function moveBy(dx,dz){
  const yaw=S.base?S.base.yaw:0,cam=new THREE.Vector3();
  /* avant = où regarde la tête, à plat */
  let fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  if(S.renderer.xr.isPresenting){
    const q=new THREE.Quaternion();S.renderer.xr.getCamera().getWorldQuaternion(q);
    const f=new THREE.Vector3(0,0,-1).applyQuaternion(q);f.y=0;
    if(f.lengthSq()>1e-4){f.normalize();fx=f.x;fz=f.z;}
  }
  const wx=fx*dz-fz*dx,wz=fz*dz+fx*dx; /* dz : vers l'avant, dx : vers la droite */
  if(S.base){S.base.x-=wx;S.base.z-=wz;}
  S.menu.mesh.position.x-=wx;S.menu.mesh.position.z-=wz;
  if(S.head){S.head.x-=wx;S.head.z-=wz;}
  pose();
  S.moved=(S.moved||0)+Math.hypot(wx,wz);
}
function turnBy(a){
  const c=new THREE.Vector3();
  if(S.renderer.xr.isPresenting)S.renderer.xr.getCamera().getWorldPosition(c);else c.copy(S.camera.position);
  const rot=v=>{const x=v.x-c.x,z=v.z-c.z,co=Math.cos(a),si=Math.sin(a);v.x=c.x+x*co+z*si;v.z=c.z-x*si+z*co;};
  if(S.base){rot(S.base);S.base.yaw+=a;S.yawH=(S.yawH||0)+a;}if(S.head)rot(S.head);
  rot(S.menu.mesh.position);S.menu.mesh.rotation.y+=a;
  pose();S.turns=(S.turns||0)+1;
}
function setTilt(v){
  S.tilt=Math.max(0.2,Math.min(1.3,v));
  for(const st of S.sticks)if(st.holder)st.holder.rotation.x=-S.tilt;
  try{localStorage.setItem(TILT_KEY,String(S.tilt));}catch(e){}
}

/* Un panneau de texte : un plan dont la texture est un canvas redessiné seulement quand le texte change. */
function panel(w,h,ppm=520){
  const cv=document.createElement('canvas');cv.width=Math.round(w*ppm);cv.height=Math.round(h*ppm);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  return {cv,cx:cv.getContext('2d'),tex,mesh,key:null,ppm};
}
/* L'Esprit explique : deux bandes sur le même axe de temps, « Ton enregistrement » (ce que tu as joué au culte)
   et « L'Esprit conseille » (sa version), une ligne par pad. Orange : coup décalé ; croix rouge : coup en trop ;
   vert : remis en place ; rond vert : ajouté. La bande qui joue en ce moment est éclairée, le trait blanc suit l'Esprit. */
const CMP_COL={ok:'#E8ECF2',off:'#F2BB4A',extra:'#FF8A70',moved:'#7BE3A6',add:'#7BE3A6'};
function drawCmp(p,wn){
  const c=wn.cmp,now=Math.round(wn.now*20)/20;
  const key=JSON.stringify([wn.title,wn.i,wn.pass,now]);if(key===p.key)return;p.key=key;
  const {cx,cv}=p,W=cv.width,H=cv.height,k=p.ppm/100;
  cx.clearRect(0,0,W,H);
  cx.fillStyle='rgba(11,14,20,0.9)';cx.beginPath();
  if(cx.roundRect)cx.roundRect(2,2,W-4,H-4,Math.min(W,H)*0.08);else cx.rect(2,2,W-4,H-4);
  cx.fill();cx.strokeStyle='#39414F';cx.lineWidth=3;cx.stroke();
  cx.textBaseline='middle';cx.textAlign='center';
  cx.font='800 '+4*k+'px '+FONT;cx.fillStyle='#F2BB4A';
  cx.fillText(wn.title+'  ·  '+(wn.pass?'L\'Esprit conseille':'ton enregistrement'),W/2,H*0.06,W*0.94);
  const L=(wn.lines||[]).slice(0,2);
  cx.font='600 '+2.7*k+'px '+FONT;cx.fillStyle='#E8ECF2';
  L.forEach((t,j)=>cx.fillText(t,W/2,H*(0.125+0.05*j),W*0.94));
  const rows=c.rows.length||1,lx=W*0.27,rx=W*0.97,top=H*(0.15+0.05*L.length),bot=H*0.88,gap=H*0.03,sh=(bot-top-gap)/2,rh=sh/rows;
  const pad=W*0.025,X=t=>lx+pad+(rx-lx-2*pad)*Math.max(0,Math.min(1,(t-c.t0)/((c.t1-c.t0)||1)));
  const slotW=(rx-lx-2*pad)/(16*(c.bars.length+1)); /* une double croche */
  const strip=(y0,label,col,on,pts,draw)=>{
    cx.fillStyle=on?'#1E2533':'#141821';cx.fillRect(lx,y0,rx-lx,sh);
    if(on){cx.strokeStyle=col;cx.lineWidth=3;cx.strokeRect(lx,y0,rx-lx,sh);}
    cx.strokeStyle='#2E3644';cx.lineWidth=2;
    for(const b of c.bars){const x=X(b);cx.beginPath();cx.moveTo(x,y0);cx.lineTo(x,y0+sh);cx.stroke();}
    cx.textAlign='left';cx.font='800 '+3*k+'px '+FONT;cx.fillStyle=on?col:'#6B7486';
    label.forEach((t,j)=>cx.fillText(t,W*0.025,y0+sh/2+(j-(label.length-1)/2)*3.4*k,W*0.16));
    c.rows.forEach((r,j)=>{const y=y0+rh*(j+0.5);
      if(j){cx.fillStyle='#232A36';cx.fillRect(lx,y0+rh*j,rx-lx,1.5);}
      cx.textAlign='right';cx.font='600 '+Math.min(2.5*k,rh*0.8)+'px '+FONT;cx.fillStyle='#97A1B2';cx.fillText(r.w,lx-W*0.01,y,W*0.08);
      for(const q of pts)if(q.lane===r.lane)draw(q,X(q.t),y,Math.min(rh*0.32,H*0.03,slotW*0.42));});
    if(on&&now>=c.t0-0.05&&now<=c.t1+0.05){const x=X(now);cx.strokeStyle='rgba(255,255,255,0.9)';cx.lineWidth=3;cx.beginPath();cx.moveTo(x,y0-3);cx.lineTo(x,y0+sh+3);cx.stroke();}
  };
  strip(top,['Ton','enregistrement'],'#F2BB4A',!wn.pass,c.mine,(q,x,y,R)=>{
    if(q.k==='extra'){cx.strokeStyle=CMP_COL.extra;cx.lineWidth=R*0.45;cx.beginPath();cx.moveTo(x-R,y-R);cx.lineTo(x+R,y+R);cx.moveTo(x+R,y-R);cx.lineTo(x-R,y+R);cx.stroke();}
    else{cx.fillStyle=CMP_COL[q.k];cx.beginPath();cx.arc(x,y,R,0,Math.PI*2);cx.fill();}});
  strip(top+sh+gap,['L\'Esprit','conseille'],'#7BE3A6',!!wn.pass,c.want,(q,x,y,R)=>{
    if(q.k==='add'){cx.strokeStyle=CMP_COL.add;cx.lineWidth=R*0.4;cx.beginPath();cx.arc(x,y,R*1.45,0,Math.PI*2);cx.stroke();}
    cx.fillStyle=CMP_COL[q.k]||CMP_COL.ok;cx.beginPath();cx.arc(x,y,R,0,Math.PI*2);cx.fill();});
  const items=[['●','décalé',CMP_COL.off],['✕','en trop',CMP_COL.extra],['●','remis en place',CMP_COL.moved],['○','ajouté',CMP_COL.add]];
  cx.font='600 '+2.5*k+'px '+FONT;cx.textAlign='left';
  const ws=items.map(([a,b])=>cx.measureText(a+' '+b).width),sp=W*0.035,tw=ws.reduce((a,b)=>a+b,0)+sp*(items.length-1);
  let x=(W-tw)/2;const ly=H*0.94;
  items.forEach(([a,b,col],i)=>{cx.fillStyle=col;cx.fillText(a,x,ly);cx.fillStyle='#97A1B2';cx.fillText(' '+b,x+cx.measureText(a).width,ly);x+=ws[i]+sp;});
  p.tex.needsUpdate=true;
}
/* lines : [{t, size (en cm), color, weight}] ; fond arrondi sombre si bg. */
function drawPanel(p,lines,opt={}){
  const key=JSON.stringify([lines,opt]);if(key===p.key)return;p.key=key;
  const {cx,cv}=p,W=cv.width,H=cv.height,k=p.ppm/100;
  cx.clearRect(0,0,W,H);
  if(opt.bg!==false){
    cx.fillStyle=opt.bg||'rgba(11,14,20,0.86)';cx.beginPath();
    if(cx.roundRect)cx.roundRect(2,2,W-4,H-4,Math.min(W,H)*0.12);else cx.rect(2,2,W-4,H-4);
    cx.fill();cx.strokeStyle=opt.line||'#39414F';cx.lineWidth=3;cx.stroke();
  }
  cx.textAlign='center';cx.textBaseline='middle';
  const tot=lines.reduce((s,l)=>s+l.size*1.3,0)*k;let y=opt.spark?H*0.06:(H-tot)/2;
  if(opt.spark){ /* une barre par partie (justesse en %), la dernière en vert vif */
    const v=opt.spark,top=H*0.06+tot+H*0.04,bh=H-top-H*0.08,gap=W*0.012,bw=Math.min(W*0.06,(W*0.8-gap*(v.length-1))/v.length);
    const x0=(W-(bw*v.length+gap*(v.length-1)))/2;
    v.forEach((p,i)=>{const h=Math.max(3,bh*Math.max(0,Math.min(100,p))/100);
      cx.fillStyle=i===v.length-1?'#7BE3A6':'#4A5466';cx.fillRect(x0+i*(bw+gap),top+bh-h,bw,h);});
  }
  for(const l of lines){
    const px=l.size*k;y+=px*0.65;
    cx.font=(l.weight||600)+' '+px+'px '+FONT;cx.fillStyle=l.color||'#E8ECF2';
    cx.fillText(l.t,W/2,y,W*0.94);y+=px*0.65;
  }
  if(opt.bar!=null){ /* jauge d'erreurs en bas du panneau */
    const bw=W*0.8,bh=H*0.07,bx=(W-bw)/2,by=H-bh*2.2,v=Math.max(0,Math.min(1,opt.bar));
    cx.fillStyle='#262D39';cx.fillRect(bx,by,bw,bh);
    cx.fillStyle=opt.barColor||(v>0.5?'#7BE3A6':v>0.25?'#F2BB4A':'#FF8A70');cx.fillRect(bx,by,bw*v,bh);
  }
  p.tex.needsUpdate=true;
}
/* Les petits mots qui s'envolent (Parfait, Raté…) : une texture par mot, gardée. */
const popTex=new Map();
/* « en retard de 37 ms » (page) → « tard · 40 ms » : arrondi à 10 ms, pour garder peu de textures */
function popSub(sub){
  const m=/(avance|retard) de (\d+)/.exec(sub||'');if(!m)return '';
  const ms=Math.round(+m[2]/10)*10;return ms<10?'':(m[1]==='avance'?'◀ tôt · ':'tard ▶ · ')+ms+' ms';
}
function popTexture(txt,kind,sub){
  const key=txt+'|'+kind+'|'+(sub||'');if(popTex.has(key))return popTex.get(key);
  const cv=document.createElement('canvas');cv.width=512;cv.height=160;const cx=cv.getContext('2d');
  cx.font='800 76px '+FONT;cx.textAlign='center';cx.textBaseline='middle';
  cx.lineWidth=12;cx.strokeStyle='rgba(11,14,20,0.9)';cx.strokeText(txt,256,58,500);
  cx.fillStyle=POP[kind]||'#fff';cx.fillText(txt,256,58,500);
  /* en dessous, en petit : en avance ou en retard, et de combien */
  if(sub){cx.font='700 40px '+FONT;cx.lineWidth=9;cx.strokeText(sub,256,128,500);cx.fillStyle='#E8ECF2';cx.fillText(sub,256,128,500);}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;popTex.set(key,tex);return tex;
}

/* le casque propose-t-il la réalité mixte ? (demandé une fois, au chargement du module) */
let AR_OK=false;
try{if(typeof navigator!=='undefined'&&navigator.xr&&navigator.xr.isSessionSupported)navigator.xr.isSessionSupported('immersive-ar').then(v=>{AR_OK=!!v;},()=>{});}catch(e){}
export function supported(){return !!(navigator.xr&&navigator.xr.isSessionSupported);}
export function active(){return !!S;}
/* un message de l'appli (une récompense gagnée…) */
export function notice(t){if(S)S.msg=t;}

/* Entrer en VR. En aperçu (sans casque), la scène s'affiche sur l'écran, vue de la place du batteur :
   on y joue au clavier ou à la souris, et les tests y simulent des coups de baguette. */
export async function enter(api,{preview=false,autostart=null}={}){
  if(S)return;
  /* la demande de session doit partir tout de suite, dans le geste de l'utilisateur */
  /* « Voir ma pièce » (Ma vraie batterie) : session de réalité mixte si le casque la propose, sinon VR */
  const xo={optionalFeatures:['local-floor','bounded-floor','hand-tracking']},wantAR=!preview&&loadPick(AR_KEY,ARS,'non')==='oui';
  let session=null,ar=false,arFail=false;
  /* l'AR n'est tentée que si le casque l'annonce (vérifié au chargement) : un essai raté peut faire
     refuser la demande VR qui suit (« session configuration is not supported » sur certains navigateurs) */
  if(wantAR&&AR_OK){try{session=await navigator.xr.requestSession('immersive-ar',xo);ar=true;}catch(e){session=null;arFail=true;}}
  if(wantAR&&!ar){arFail=true;try{localStorage.setItem(AR_KEY,'non');}catch(e){}}
  if(!preview&&!session){
    try{session=await navigator.xr.requestSession('immersive-vr',xo);}
    catch(e){if(arFail)throw new Error('« Voir ma pièce » n\'est pas possible ici, je l\'ai coupé : appuie encore sur « Jouer en VR »');throw e;}
  }
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.setClearColor(BG,1);
  const scene=new THREE.Scene();scene.background=new THREE.Color(BG);
  scene.fog=new THREE.Fog(BG,3.5,9);
  const camera=new THREE.PerspectiveCamera(70,1,0.03,40);
  S={api,renderer,scene,camera,session,preview,kit:new THREE.Group(),sticks:[],srcs:[],pads:[],notes:new Map(),
     pool:[],ticks:[],rings:[],pops:[],placed:false,padH:0.78,floorY:0,lastT:0,wasOn:false,result:null,msg:'',
     busy:false,active:new Set(),checked:new Set(),tilt:loadTilt(),hOff:loadHeight(),dOff:loadDist(),sOff:loadNum(SIDE_KEY,3),yOff:loadNum(YAW_KEY,Math.PI),pitch:loadPitch(),roll:loadRoll(),frameX:loadSigned(FRAME_X_KEY,0.8),frameY:loadSigned(FRAME_Y_KEY,0.6),hzUp:loadSigned(HZ_UP_KEY,4),hzSide:loadSigned(HZ_SIDE_KEY,4),hzFar:loadSigned(HZ_FAR_KEY,8),layout:loadPick(L_KEY,LAYOUTS,'standard'),decor:loadPick(DC_KEY,DECORS,'chapelle'),handVis:loadPick(HV_KEY,HANDVIS,'non'),ghostMode:loadGhostMode(),lanes:loadPick(LANES_KEY,LANES,'tous'),wave:loadPick(WAVE_KEY,WAVES,'normale'),ahead:loadPick(AHEAD_KEY,AHEADS,'normale'),depart:loadPick(DEPART_KEY,DEPARTS,'point'),ghostOn:loadGhostMode()!=='non',ghostKick:(()=>{try{return localStorage.getItem(GHOST_KEY+'kick')!=='non';}catch(e){return true;}})(),style:loadPick(ST_KEY,stylesNow(),'pads'),sub:false,head:null,jeux:jeuxOpt(),cal:loadPick(CAL_KEY,CALS,'mains'),fit:null,recalAt:0,paused:false,mini:false,focus:'play',btnPrev:new Map(),simQueue:[],keyH:null,ptrH:null,resizeH:null,canvas:renderer.domElement};
  S.ar=ar;S.vraie=loadVraie();if(realOn()){S.anchor=S.vraie.A||null;S.anchorAsk=true;}
  scene.add(S.kit);
  buildWorld();buildGhost();buildDecors();applyLayout();applyStyle();applyDecor();if(S.ar)applyAR();
  if(preview){
    const cv=renderer.domElement;cv.id='vrPreview';
    Object.assign(cv.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'60',background:'#0B0E14',touchAction:'none'});
    document.body.appendChild(cv);
    const size=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};
    size();S.resizeH=size;addEventListener('resize',size);
    camera.position.set(0,1.55,0.5);camera.lookAt(0,1.12,-1.2);
    place(new THREE.Vector3(0,1.42,0),0,true);
    addSimStick();
    S.keyH=e=>{ /* pendant la partie, le clavier appartient au jeu de la page (touches B F D J K L, P ou Échap : pause) */
      const mode=menuMode();
      if(!mode)return;
      const mv={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(mv){e.preventDefault();menuMove(mv[0],mv[1]);}
      else if(S.sub==='chants'&&e.key==='Backspace'){e.preventDefault();menuDo('kdel');}
      else if(S.sub==='chants'&&e.key.length===1&&!e.ctrlKey&&!e.metaKey){e.preventDefault();menuDo('k:'+e.key.toUpperCase());}
      else if(e.key==='Enter'||e.key===' '){e.preventDefault();menuDo(S.focus);}
      else if(e.key==='Escape'){e.preventDefault();if(mode==='pause')pause(false);else if(S.mini)S.mini=false;else if(S.sub)subBack();else exit();}
    };
    document.addEventListener('keydown',S.keyH);
    S.ptrH=e=>{ /* un clic sur un pad : une frappe */
      const r=cv.getBoundingClientRect(),ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);
      const m=menuAt(ray.ray.origin,ray.ray.direction);
      if(m&&m.hit){menuDo(m.id);if(m.id&&REPEAT.test(m.id)){S.hold={st:'ptr',btn:0,id:m.id,last:performance.now(),n:0};S.ptrHeld=true;}return;}
      const hit=ray.intersectObjects(S.pads.map(p=>p.mesh),false)[0];
      if(hit)strike(S.pads.find(p=>p.mesh===hit.object),api.atPerf(e.timeStamp||performance.now()),null);
    };
    cv.addEventListener('pointerdown',S.ptrH);
    S.ptrUp=()=>{if(S)S.ptrHeld=false;};
    window.addEventListener('pointerup',S.ptrUp);
    cv.addEventListener('pointermove',e=>{
      if(!S)return;
      const r=cv.getBoundingClientRect(),ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);
      const m=menuAt(ray.ray.origin,ray.ray.direction);S.hover.set('souris',m&&m.id||null);
      cv.style.cursor=m&&m.id?'pointer':'default';
    });
  }else{
    renderer.xr.enabled=true;
    renderer.xr.setReferenceSpaceType('local-floor');
    try{renderer.xr.setFoveation(1);}catch(e){}
    await renderer.xr.setSession(session);
    for(let i=0;i<2;i++)addController(i);
    session.addEventListener('end',()=>cleanup());
    /* recentrage du casque (bouton Meta maintenu) : le repère du monde a bougé, on recale la batterie */
    const rs=renderer.xr.getReferenceSpace();
    if(rs&&rs.addEventListener)rs.addEventListener('reset',()=>{if(S)S.resetAsk=true;});
  }
  api.setVR(true);
  /* lancé depuis le parcours : la leçon démarre dès que la batterie est placée */
  S.auto=autostart==='ss5'?null:autostart;
  /* l'accueil du casque : la séance du jour en un geste (sauf déjà finie aujourd'hui) */
  if(!autostart&&api.ssVr&&(()=>{try{return localStorage.getItem('poumtchak.vr.accueil')!=='menu';}catch(e){return true;}})()){
    const d=api.ssVr();if(!d.fin){S.sub='seance';S.ssD=d;S.focus=d.keys.length?'ssgo':'ssd:'+d.def;S.home=true;}}
  /* « Jouer 5 minutes » sur la page : la séance de 5 minutes part dès que la batterie est posée */
  if(autostart==='ss5'&&api.ssStart){const d=api.ssVr();S.ssD=d.keys.length&&!d.fin&&d.dur===5?d:api.ssStart(5);ssLaunch();}
  /* Tchaki, la mascotte du parcours, dessinée dans le menu */
  if(api.tchaki){const im=new Image();im.onload=()=>{if(S&&S.menu)S.menu.key=null;};im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(api.tchaki.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="44" height="44"','width="256" height="256"'));S.tchaki=im;}
  renderer.setAnimationLoop(loop);
  return true;
}
export function exit(){
  if(!S)return;
  if(S.session){S.session.end().catch(()=>cleanup());}else cleanup();
}
function cleanup(){
  if(!S)return;
  const s=S;S=null;
  s.renderer.setAnimationLoop(null);
  if(s.api.gm.on)s.api.stop();
  s.api.setVR(false);
  if(s.api.ecFree)s.api.ecFree(false);
  if(s.afterExit)setTimeout(s.afterExit,0);
  if(s.spin)s.spin.dispose();
  if(s.keyH)document.removeEventListener('keydown',s.keyH);
  if(s.ptrUp)window.removeEventListener('pointerup',s.ptrUp);
  if(s.resizeH)removeEventListener('resize',s.resizeH);
  if(s.preview&&s.canvas.parentNode)s.canvas.parentNode.removeChild(s.canvas);
  s.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){[].concat(o.material).forEach(m=>{if(m.map)m.map.dispose();m.dispose();});}});
  s.renderer.dispose();
}

/* Le décor, la batterie, les couloirs et les panneaux. Les hauteurs sont posées par place(). */
function buildWorld(){
  const {scene,kit}=S;
  scene.add(new THREE.HemisphereLight(0xBFD0FF,0x202430,1.6));
  const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(1,3,1.5);scene.add(sun);
  /* le sol : une grille discrète, et une scène ronde sous la batterie */
  const grid=new THREE.GridHelper(30,60,0x262D39,0x1A1F29);kit.add(grid);S.grid=grid;
  const stage=new THREE.Mesh(new THREE.CircleGeometry(1.25,64),new THREE.MeshStandardMaterial({color:0x151A24,roughness:0.9}));
  stage.rotation.x=-Math.PI/2;stage.position.y=0.002;kit.add(stage);S.stage=stage;
  const gem=new THREE.CylinderGeometry(0.07,0.07,0.028,28);
  const kickGem=new THREE.BoxGeometry(0.8,0.16,0.2);
  S.shellMat=new THREE.MeshStandardMaterial({color:0x1B1C21,roughness:0.35,metalness:0.2,side:THREE.DoubleSide});
  S.autoMat=new THREE.MeshStandardMaterial({color:0x8D9CFF,emissive:0x8D9CFF,emissiveIntensity:0.25,transparent:true,opacity:0.42,depthWrite:false});
  S.mats={};S.missMat=new THREE.MeshStandardMaterial({color:0x6F7A8C,transparent:true,opacity:0.35});
  for(const P of PADS){
    const c=new THREE.Color(COL[P.id]);
    S.mats[P.id]=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.55,roughness:0.4});
    const g=new THREE.Group();kit.add(g);
    const padMat=new THREE.MeshStandardMaterial({color:0x1D232E,emissive:c,emissiveIntensity:0.12,roughness:0.6});
    let mesh,rimMat=null;
    if(P.kick){
      /* la grosse caisse est translucide : ses notes arrivent par le sol, à travers elle */
      padMat.transparent=true;padMat.opacity=0.5;padMat.depthWrite=false;
      mesh=new THREE.Mesh(new THREE.CylinderGeometry(P.r,P.r,0.36,40),padMat);mesh.rotation.x=Math.PI/2;
      const face=new THREE.Mesh(new THREE.TorusGeometry(P.r,0.016,10,48),new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.6}));
      face.position.z=0.185;g.add(face);
    }else{
      mesh=new THREE.Mesh(new THREE.CylinderGeometry(P.r,P.r*0.96,0.035,40),padMat);
      rimMat=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.6,transparent:true});
      const rim=new THREE.Mesh(new THREE.TorusGeometry(P.r,0.012,8,48),rimMat);
      rim.rotation.x=Math.PI/2;rim.position.y=0.018;g.add(rim);
      if(!CYMBALS.has(P.id)){ /* le fût, visible dans les styles « acoustiques » */
        const depth=P.id==='tchak'?0.13:P.id==='tim'?0.16:P.id==='doum'?0.2:0.28;
        const shell=new THREE.Mesh(new THREE.CylinderGeometry(P.r,P.r,depth,40,1,true),S.shellMat);
        shell.position.y=-depth/2-0.017;g.add(shell);P._shell=shell;
      }
      const stand=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,1,8),new THREE.MeshStandardMaterial({color:0x39414F}));
      g.add(stand);P.stand=stand;
    }
    g.add(mesh);
    /* la cloche de la ride, au centre : frappée, elle sonne à part */
    if(P.id==='ding'){const bell=new THREE.Mesh(new THREE.SphereGeometry(P.r*0.3,24,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0xC9A23A,metalness:0.8,roughness:0.3}));bell.scale.y=0.35;bell.position.y=0.018;g.add(bell);P._bell=bell;}
    /* le mot du pad (poum, tchak…), posé derrière lui, tourné vers le joueur */
    const lab=panel(0.26,0.08,600);
    drawPanel(lab,[{t:S.api.word(P.id),size:4.6,color:COL[P.id],weight:800}],{bg:false});
    lab.mesh.userData.word=true;lab.mesh.visible=!S.jeux||S.jeux.words!=='non';
    lab.mesh.position.set(0,P.kick?P.r+0.07:0.07,P.kick?0.19:-P.r-0.02);
    if(!P.kick)lab.mesh.rotation.x=-0.5;
    g.add(lab.mesh);
    /* le couloir : une bande qui part du pad vers le lointain */
    const lane=new THREE.Mesh(new THREE.PlaneGeometry(P.kick?KICK_W:P.r*1.4,FAR),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:P.kick?0.24:0.1,depthWrite:false,side:THREE.DoubleSide}));
    kit.add(lane);
    /* la ligne où il faut frapper la grosse caisse : une barre lumineuse en travers de son couloir */
    let line=null;if(P.kick){line=new THREE.Mesh(new THREE.BoxGeometry(KICK_W,0.012,0.05),new THREE.MeshBasicMaterial({color:c}));kit.add(line);}
    S.pads.push({P,g,mesh,padMat,rimMat,lab,lane,line,shell:P._shell||null,base:new THREE.Vector3(),dir:new THREE.Vector3(),color:c});
  }
  S.gem=gem;S.kickGem=kickGem;
  /* repères des temps sur les couloirs */
  const tickGeo=new THREE.BoxGeometry(1,0.004,0.012),tickMat=new THREE.MeshBasicMaterial({color:0x4A5466,transparent:true,opacity:0.7});
  for(let i=0;i<72;i++){const m=new THREE.Mesh(tickGeo,tickMat);m.visible=false;kit.add(m);S.ticks.push(m);}
  /* éclats de frappe et mots qui s'envolent */
  const ringGeo=new THREE.TorusGeometry(1,0.06,8,40);
  for(let i=0;i<10;i++){const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));m.visible=false;kit.add(m);S.rings.push(m);}
  const popGeo=new THREE.PlaneGeometry(0.28,0.0875);
  for(let i=0;i<10;i++){const m=new THREE.Mesh(popGeo,new THREE.MeshBasicMaterial({map:popTexture('Bien','ok'),transparent:true,depthWrite:false}));m.visible=false;m.renderOrder=5;kit.add(m);S.pops.push(m);}
  /* score au-dessus de la batterie, menu devant */
  S.hud=panel(0.9,0.2);kit.add(S.hud.mesh);
  S.espP=panel(1.5,0.8);S.espP.mesh.visible=false;kit.add(S.espP.mesh);
  buildExoGuide();
  /* bannière au-dessus du score : multiplicateur gagné, série perdue */
  S.banner=new THREE.Mesh(new THREE.PlaneGeometry(0.64,0.2),new THREE.MeshBasicMaterial({map:popTexture('×2 !','ok'),transparent:true,depthWrite:false}));
  S.banner.visible=false;S.banner.renderOrder=6;kit.add(S.banner);S.bannerT=-1e9;S.banners=[];
  S.menu=panel(MW/100,MH/100,700);S.ui=new THREE.Group();scene.add(S.ui);S.ui.add(S.menu.mesh);
  S.histP=panel(0.9,0.3);S.histP.mesh.visible=false;S.ui.add(S.histP.mesh);S.coP=panel(0.9,0.46);S.coP.mesh.visible=false;S.ui.add(S.coP.mesh);S.menuMoved=false;S.items=[];S.hover=new Map();
}

/* Exercices du prof : un pupitre devant la batterie (la mesure en cours sur une portée, têtes de notes aux couleurs des fûts,
   un trait qui avance) et, sur les pads, les 3 prochains coups en anneaux bleus (main gauche) ou orange (main droite),
   de plus en plus pâles. Pendant le décompte, le trajet de chaque main : les pads numérotés dans l'ordre, reliés par un trait. */
const HAND_HEX={l:0x5AA9FF,r:0xFF9F43,p:0x97A1B2},HAND_CSS={l:'#5AA9FF',r:'#FF9F43',p:'#97A1B2'};
const EXO_STAFF={poum:[1],toum:[3],tchak:[5],doum:[6],tim:[7],ding:[8,'x'],tss:[9,'x'],tchaa:[9,'o'],psch:[10,'x'],pchi:[-1,'x']};
const STAND_W=0.92,STAND_H=0.34;
function buildExoGuide(){
  const {kit}=S;
  S.stand=panel(STAND_W,STAND_H,620);S.stand.mesh.visible=false;S.stand.mesh.renderOrder=3;kit.add(S.stand.mesh);
  S.standCur=new THREE.Mesh(new THREE.PlaneGeometry(0.006,STAND_H*0.62),new THREE.MeshBasicMaterial({color:0xF2BB4A,transparent:true,opacity:0.9,depthWrite:false}));
  S.standCur.position.z=0.002;S.standCur.renderOrder=4;S.stand.mesh.add(S.standCur);
  const rg=new THREE.TorusGeometry(1,0.11,8,40);S.halos=[];
  for(let i=0;i<6;i++){const m=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));m.rotation.x=Math.PI/2;m.visible=false;m.renderOrder=2;kit.add(m);S.halos.push(m);}
  S.routes={};
  for(const h of ['l','r']){
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*6),3));
    const ln=new THREE.Line(geo,new THREE.LineBasicMaterial({color:HAND_HEX[h],transparent:true,opacity:0.9,depthWrite:false}));ln.visible=false;ln.frustumCulled=false;ln.renderOrder=3;kit.add(ln);
    const nums=[];for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(0.07,0.07),new THREE.MeshBasicMaterial({map:numTex(i+1,h),transparent:true,depthWrite:false}));m.visible=false;m.renderOrder=5;kit.add(m);nums.push(m);}
    S.routes[h]={ln,nums};
  }
}
const numTexs=new Map();
function numTex(n,h){
  const k=h+n;if(numTexs.has(k))return numTexs.get(k);
  const cv=document.createElement('canvas');cv.width=cv.height=96;const cx=cv.getContext('2d');
  cx.fillStyle=HAND_CSS[h];cx.beginPath();cx.arc(48,48,44,0,Math.PI*2);cx.fill();
  cx.fillStyle='#0B0E14';cx.font='800 60px '+FONT;cx.textAlign='center';cx.textBaseline='middle';cx.fillText(String(n),48,52);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;numTexs.set(k,t);return t;
}
function drawStand(v){
  const p=S.stand,key=v.b+'|'+v.g.map(x=>x.st).join('');if(key===p.key)return;p.key=key;
  const {cx,cv}=p,W=cv.width,H=cv.height;
  cx.clearRect(0,0,W,H);
  cx.fillStyle='rgba(11,14,20,0.88)';cx.beginPath();if(cx.roundRect)cx.roundRect(2,2,W-4,H-4,H*0.08);else cx.rect(2,2,W-4,H-4);cx.fill();
  cx.strokeStyle='#39414F';cx.lineWidth=3;cx.stroke();
  const x0=W*0.1,w=W*0.86,gap=H*0.085,yB=H*0.62,Y=q=>yB-q*gap/2,X=t=>x0+w*(t-v.t0)/(v.t1-v.t0);
  /* la portée et la clé de percussion */
  cx.strokeStyle='rgba(201,209,222,.6)';cx.lineWidth=2;
  for(let k=0;k<5;k++){cx.beginPath();cx.moveTo(W*0.04,yB-k*gap);cx.lineTo(W*0.97,yB-k*gap);cx.stroke();}
  cx.fillStyle='rgba(201,209,222,.85)';cx.fillRect(W*0.05,Y(6),7,gap*2);cx.fillRect(W*0.05+13,Y(6),7,gap*2);
  /* les temps : numéro au-dessus, barre de mesure à la fin */
  cx.font='700 '+Math.round(H*0.075)+'px '+FONT;cx.textAlign='center';cx.textBaseline='middle';
  for(let i=0;i<v.beats;i++){const x=x0+w*i/v.beats;cx.fillStyle='#97A1B2';cx.fillText(String(i+1),x,H*0.12);}
  cx.beginPath();cx.moveTo(W*0.97,yB);cx.lineTo(W*0.97,yB-4*gap);cx.stroke();
  cx.fillStyle='#97A1B2';cx.textAlign='left';cx.fillText('Mesure '+(v.b+1),W*0.03,H*0.92);
  const r=gap*0.42;
  for(const g of v.g){
    const x=X(g.t),dim=g.st==='past'||g.st==='ok'?0.45:1;let top=Infinity;
    cx.globalAlpha=dim;
    for(const id of g.ids){
      const S2=EXO_STAFF[id]||[5],y=Y(S2[0]),c=COL[id]||'#E8ECF2';top=Math.min(top,y);
      /* lignes supplémentaires au-dessus ou au-dessous de la portée */
      cx.strokeStyle='rgba(201,209,222,.6)';cx.lineWidth=2;
      for(let q=10;q<=S2[0];q+=2){cx.beginPath();cx.moveTo(x-r*1.8,Y(q));cx.lineTo(x+r*1.8,Y(q));cx.stroke();}
      for(let q=-2;q>=S2[0];q-=2){cx.beginPath();cx.moveTo(x-r*1.8,Y(q));cx.lineTo(x+r*1.8,Y(q));cx.stroke();}
      if(S2[1]==='x'){cx.strokeStyle=c;cx.lineWidth=5;cx.beginPath();cx.moveTo(x-r,y-r);cx.lineTo(x+r,y+r);cx.moveTo(x+r,y-r);cx.lineTo(x-r,y+r);cx.stroke();}
      else if(S2[1]==='o'){cx.strokeStyle=c;cx.lineWidth=4;cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.stroke();}
      else{cx.fillStyle=c;cx.beginPath();cx.ellipse(x,y,r*1.2,r*0.85,-0.35,0,Math.PI*2);cx.fill();}
    }
    /* la hampe, puis sous la portée la main de chaque coup : G bleu, D orange, pied gris */
    cx.strokeStyle='rgba(232,236,242,.85)';cx.lineWidth=3;cx.beginPath();cx.moveTo(x+r*1.1,top);cx.lineTo(x+r*1.1,Y(12.5));cx.stroke();
    const hs=[...new Set(g.ids.map(id=>g.h[id]||'r'))].sort();
    cx.font='800 '+Math.round(H*0.07)+'px '+FONT;cx.textAlign='center';
    const hw=H*0.06;hs.forEach((h,i)=>{cx.fillStyle=HAND_CSS[h]||'#97A1B2';cx.fillText(h==='l'?'G':h==='r'?'D':'P',x+(i-(hs.length-1)/2)*hw,yB+gap*1.6);});
    /* coup raté : la hampe en rouge */
    if(g.st==='miss'){cx.globalAlpha=1;cx.strokeStyle='#FF8A70';cx.lineWidth=5;cx.beginPath();cx.moveTo(x+r*1.1,top);cx.lineTo(x+r*1.1,Y(12.5));cx.stroke();}
    cx.globalAlpha=1;
  }
  p.tex.needsUpdate=true;
  p.X0=x0/W;p.XW=w/W;
}
function exoGuide(now,show){
  const v=show&&S.api.exoView&&S.api.exoView();
  S.exoV=v||null;
  S.stand.mesh.visible=!!v;
  if(!v&&S.hud&&S.padH!=null)S.hud.mesh.position.y=S.padH+0.78;
  for(const m of S.halos)m.visible=false;
  for(const h of ['l','r']){const R=S.routes[h];R.ln.visible=false;R.nums.forEach(m=>m.visible=false);}
  if(!v)return;
  S.stand.mesh.position.set(0,S.padH+0.52,-1.05);S.hud.mesh.position.y=S.padH+0.95;S.stand.mesh.rotation.set(-0.22,0,0);
  drawStand(v);
  const f=Math.max(0,Math.min(1,(now-v.t0)/(v.t1-v.t0)));
  S.standCur.position.x=((S.stand.X0||0.1)+(S.stand.XW||0.86)*f-0.5)*STAND_W;S.standCur.position.y=-STAND_H*0.06;
  S.standCur.visible=now>=v.t0;
  if(v.read)return; /* leçon de lecture : on ne souffle pas la réponse sur les pads */
  const padOf=n=>S.pads[n.lane]||S.pads.find(q=>q.P.id===n.id);
  /* les 3 prochains coups (par instant), un anneau par pad, de plus en plus pâle */
  const inst=[];for(const n of v.next){if(n.h==='p')continue;const last=inst[inst.length-1];if(last&&Math.abs(last.t-n.t)<0.004)last.ns.push(n);else if(inst.length<3)inst.push({t:n.t,ns:[n]});else break;}
  const done=new Set();let k=0;
  inst.forEach((it,rank)=>{for(const n of it.ns){const p=padOf(n);if(!p||p.P.kick||done.has(p)||k>=S.halos.length)continue;done.add(p);
    const m=S.halos[k++];m.visible=true;m.material.color.setHex(HAND_HEX[n.h]||HAND_HEX.r);m.material.opacity=[1,0.6,0.3][rank];
    m.position.copy(p.g.position);m.position.y+=0.03;m.quaternion.copy(p.g.quaternion);m.rotateX(Math.PI/2);const s=p.P.r*p.g.scale.x*(rank?1.12:1.18);m.scale.set(s,s,s);}});
  /* pendant le décompte : le trajet des 5 premiers coups de chaque main */
  if(now<v.first-0.05){
    for(const h of ['l','r']){
      const R=S.routes[h],pts=[],seen=new Map();
      for(const n of v.next){if(n.h!==h)continue;const p=padOf(n);if(!p||p.P.kick)continue;pts.push(p);if(pts.length>=5)break;}
      if(!pts.length)continue;
      const arr=R.ln.geometry.attributes.position.array;
      pts.forEach((p,i)=>{const q=p.g.position;arr[3*i]=q.x;arr[3*i+1]=q.y+0.05;arr[3*i+2]=q.z;
        const c=seen.get(p)||0;seen.set(p,c+1);const m=R.nums[i];m.visible=true;
        m.position.set(q.x+c*0.075,q.y+0.12,q.z);m.quaternion.copy(S.stand.mesh.quaternion);});
      R.ln.geometry.setDrawRange(0,pts.length);R.ln.geometry.attributes.position.needsUpdate=true;R.ln.visible=pts.length>1;
    }
  }
}

/* Pose la batterie à la hauteur et dans la direction du joueur. head : position de la tête. */
function place(head,yaw,fixedFloor){
  if(realOn()){placeReal(head,yaw,fixedFloor);return;}
  const local=!fixedFloor&&S.renderer.xr.isPresenting&&head.y<0.5; /* repère sans sol : on suppose 1,60 m */
  S.floorY=local?head.y-1.6:0;
  S.head=head.clone();
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  if(S.fit){
    /* calée sur les mains : S.fit.D est la pointe des baguettes vue de la tête, dans le repère de la batterie
       (inclinaison comprise). On cherche la hauteur des pads et la place de la tête dans la batterie
       pour que le point entre les deux pads des mains tombe juste sous les baguettes. */
    const A=S.fit.A||handsAnchor(),D=S.fit.D,ly=head.y-S.floorY;
    S.padH=Math.max(0.3,Math.min(1.5,D.y+ly-A.y-0.02-TIP_GAP+S.hOff));
    const lx=A.x-D.x,lz=A.z-D.z,c=Math.cos(yaw),si=Math.sin(yaw);
    S.raw={x:head.x-(lx*c+lz*si),z:head.z-(-lx*si+lz*c)};
  }else{
    S.padH=Math.max(0.4,Math.min(1.3,head.y-S.floorY-0.62+S.hOff));
    S.raw={x:head.x,z:head.z};
  }
  /* les décalages choisis par le joueur (Installer, ou Hauteur/recul) : vers l'avant (dOff), sur le côté (sOff),
     en rotation (yOff), dans le repère de la direction du joueur */
  S.yawH=yaw;
  const rx=Math.cos(yaw),rz=-Math.sin(yaw);
  S.base={x:S.raw.x+fx*S.dOff+rx*S.sOff,y:S.floorY,z:S.raw.z+fz*S.dOff+rz*S.sOff,yaw:yaw+S.yOff};
  pose();
  for(const p of S.pads)padPose(p);
  S.hud.mesh.position.set(0,S.padH+0.78,-1.45);
  if(!S.menuMoved)menuDefault();
  S.placed=true;
}
/* la place d'un pad dans la batterie, son pied, et son couloir */
function padPose(p){
  {
    const P=p.P;
    if(P.kick){p.g.position.set(P.x,P.r+0.02,P.z);p.base.set(P.x,0.03,P.z+0.3);p.dir.set(0,0.2,-0.98);if(p.line){p.line.position.set(P.x,0.04,P.z+0.3);p.line.scale.x=p.g.scale.x;}}
    else{
      p.g.position.set(P.x,S.padH+P.y,P.z);p.base.copy(p.g.position);
      laneDir(p,eyeFrame());
      const h=S.padH+P.y,f=p.g.scale.y;P.stand.scale.y=h/f;P.stand.position.set(0,-h/2/f,0);
      /* pad incliné : le pied reste droit, sous le centre du pad */
      if(p.tilted){_qi.copy(p.g.quaternion).invert();P.stand.quaternion.copy(_qi);P.stand.position.applyQuaternion(_qi);}else P.stand.quaternion.identity();
    }
    /* un seul point de départ : en haut, au loin, au milieu de la batterie ; le couloir va du pad à ce point */
    const F=eyeFrame();
    if(S.depart==='point'){p.dir.copy(F.pt).sub(p.base);p.len=p.dir.length();p.dir.normalize();}else p.len=FAR;
    laneShape(p);
    /* la bande du couloir, à plat (« à plat » pour la tête : couché, c'est vers le haut de la tête) */
    const mid=p.base.clone().addScaledVector(p.dir,p.len/2);
    p.lane.position.copy(mid);
    let side=new THREE.Vector3().crossVectors(p.dir,F.up);
    if(side.lengthSq()<1e-4)side.crossVectors(p.dir,new THREE.Vector3(0,0,1));
    side.normalize();
    const nrm=new THREE.Vector3().crossVectors(side,p.dir);
    p.lane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side,p.dir,nrm));
    p.lane.position.y-=P.kick?0:0.02;
  }
}
/* D'où viennent les notes, vu des yeux. Debout, la batterie est devant et en bas, les notes arrivent de devant
   et d'en haut. Couché, ou avec des pads placés à hauteur des yeux, un couloir « droit devant » passait juste
   derrière son pad, dans l'axe du regard : on ne voyait pas les notes arriver. On part donc du regard :
   v = des yeux vers le milieu des pads, up = le haut de la tête (le haut de la batterie si la tête est droite
   dans la batterie, sinon le haut du casque), et les notes viennent surtout de « au-dessus » dans le regard. */
const _ef={E:new THREE.Vector3(),C:new THREE.Vector3(),v:new THREE.Vector3(),up:new THREE.Vector3(),r:new THREE.Vector3(),pt:new THREE.Vector3(),u0:new THREE.Vector3()};
const _efQ=new THREE.Quaternion(),_efK=new THREE.Quaternion();
function eyeFrame(){
  const F=_ef,pads=S.pads.filter(q=>!q.P.kick);
  F.C.set(0,0,0);for(const q of pads)F.C.add(q.g.position);if(pads.length)F.C.divideScalar(pads.length);
  let ok=false;
  const cam=S.renderer.xr.isPresenting?S.renderer.xr.getCamera():S.camera;
  if(cam&&S.kit){
    S.kit.updateMatrixWorld(true);cam.updateMatrixWorld(true);
    cam.getWorldPosition(F.E);S.kit.worldToLocal(F.E);
    cam.getWorldQuaternion(_efQ);S.kit.getWorldQuaternion(_efK).invert();
    F.up.set(0,1,0).applyQuaternion(_efQ).applyQuaternion(_efK);
    if(F.up.y>0.7)F.up.set(0,1,0); /* tête droite dans la batterie : comme avant */
    F.v.copy(F.C).sub(F.E);const d=F.v.length();
    if(d>0.12&&d<2.5){
      F.v.divideScalar(d);
      F.up.addScaledVector(F.v,-F.up.dot(F.v));
      if(F.up.lengthSq()>0.01){F.up.normalize();ok=true;}
    }
  }
  if(!ok){F.v.set(0,-0.78,-0.63);F.up.set(0,0.62,-0.78);}
  F.r.crossVectors(F.v,F.up).normalize();
  /* le point de départ : à peine plus loin que les pads dans le regard, et 3,8 m « au-dessus » (debout : en haut, au loin) */
  F.pt.copy(F.C).addScaledVector(F.v,0.5+S.hzFar).addScaledVector(F.up,3.8+S.hzUp).addScaledVector(F.r,S.hzSide);
  F.u0.copy(F.up);
  /* le haut pour poser les couloirs à plat : celui de la batterie si la tête est droite */
  if(F.up.y>0.5)F.up.set(0,1,0);
  return F;
}
/* « Chacune son couloir » : debout, c'était (x·0,9 ; 0,28 ; −1). Même direction exprimée dans le regard
   (un peu vers le fond, surtout vers le haut), pour que le couloir ne se cache jamais derrière son pad. */
function laneDir(p,F){
  const x=p.base.clone().sub(F.C).dot(F.r);
  const vp=p.base.clone().sub(F.E);if(vp.lengthSq()<1e-4)vp.copy(F.v);vp.normalize();
  const up=F.pt.clone().sub(F.C).addScaledVector(vp,-F.pt.clone().sub(F.C).dot(vp));
  if(up.lengthSq()<1e-4)up.copy(F.up);up.normalize();
  const r=new THREE.Vector3().crossVectors(vp,up).normalize();
  p.dir.copy(r).multiplyScalar(x*0.9).addScaledVector(vp,0.41).addScaledVector(up,0.95).normalize();
}
/* la bande du couloir : longueur jusqu'au départ, et en pointe quand toutes les notes partent du même point */
function laneShape(p){
  const g=p.lane.geometry,a=g.attributes.position;
  if(!p.laneW)p.laneW=Math.abs(a.getX(1)-a.getX(0));
  const w=p.laneW/2,t=S.depart==='point'?DEPART_TAPER:1,h=laneLen(p)/2;
  a.setXY(0,-w*t,h);a.setXY(1,w*t,h);a.setXY(2,-w,-h);a.setXY(3,w,-h);
  a.needsUpdate=true;g.computeBoundingSphere();
}
/* Le menu est accroché au monde, pas à la batterie : incliner ou tourner la scène ne le déplace pas.
   Par défaut il se pose devant la tête ; on peut aussi le saisir (poignée droite) et le placer où l'on veut. */
/* le menu se place face au joueur, là où il regarde maintenant, à hauteur des yeux et devant la batterie */
const _mk=new THREE.Vector3(),_mY=new THREE.Vector3(0,1,0),_mh=new THREE.Vector3(),_mq=new THREE.Quaternion(),_mf=new THREE.Vector3();
function headPose(){
  const cam=S.renderer.xr.getCamera();cam.getWorldPosition(_mh);cam.getWorldQuaternion(_mq);
  _mf.set(0,0,-1).applyQuaternion(_mq);_mf.y=0;
  if(_mh.lengthSq()<1e-4&&S.head){_mh.copy(S.head);_mf.set(-Math.sin(S.base?S.base.yaw:0),0,-Math.cos(S.base?S.base.yaw:0));}
  if(_mf.lengthSq()<1e-4)_mf.set(0,0,-1);_mf.normalize();
}
/* le haut de la grosse caisse, batterie droite (sans inclinaison), pour vérifier que le menu passe au-dessus */
function kickTop(kp){
  _mk.copy(kp.g.position);_mk.y+=kp.P.r*kp.g.scale.y+0.14;
  _mk.applyAxisAngle(_mY,S.base.yaw);_mk.x+=S.base.x;_mk.y+=S.base.y;_mk.z+=S.base.z;
}
function menuDefault(){
  if(!S.base||!S.head)return;
  headPose();
  const d=menuMode()==='pause'?2.0:2.4,m=S.menu.mesh,yaw=Math.atan2(-_mf.x,-_mf.z);
  /* au-delà de la grosse caisse (à 1,9 m) : le menu ne chevauche plus les pads ; plus grand pour rester lisible */
  const sc=S.preview?d/1.45:d/1.25,dy=S.preview?0.42:0.5;
  const rx=-_mf.z,rz=_mf.x,fx=S.frameX+(S.sub==='fen'?1.3:0); /* réglage de l'horizon : le menu s'écarte pour laisser voir le point de fuite */
  m.position.set(_mh.x+_mf.x*d+rx*fx,_mh.y+dy+S.frameY,_mh.z+_mf.z*d+rz*fx);m.scale.setScalar(sc);
  m.rotation.set(0.1,yaw,0,'YXZ');
  S.menuT=performance.now();
}
/* Menu toujours en vue : s'il est sorti du regard depuis un moment (ou trop loin), il revient devant.
   Mains (sans manettes) : une pince près du menu le déplace. Deux pinces (ou les deux poignées des
   manettes) serrées ensemble : on monte ou on descend la batterie en levant ou baissant les mains. */
const _gp=new THREE.Vector3();
function grabWork(){
  if(S.api.gm.on){S.hg=null;return;} /* pendant l'exercice, fenêtres et batterie ne bougent plus */
  const m=S.menu.mesh,pts=[];
  let grips=0;
  for(const st of S.sticks){const gp=st.src&&st.src.gamepad;if(gp&&gp.buttons[1]&&gp.buttons[1].pressed){grips++;const v=new THREE.Vector3();(st.grip||st.tip).getWorldPosition(v);pts.push(v);}}
  S.twoGrip=grips>=2;
  const pinch=[];
  for(let i=0;i<2;i++){
    const h=S.renderer.xr.getHand(i),j=h&&h.joints&&h.joints['index-finger-tip'];
    if(j&&j.visible&&h.inputState&&h.inputState.pinching){const v=new THREE.Vector3();j.getWorldPosition(v);pinch.push(v);}
  }
  if(!S.twoGrip&&grips===0)pts.push(...pinch);
  /* deux prises, pendant « Installer » seulement : toute la batterie suit les mains */
  if(pts.length>=2){
    if(placing())kitGrab(pts[0],pts[1]);
    S.hg=null;return;
  }
  if(S.lift){S.lift=null;saveOffsets();}
  /* une pince près du menu : il suit la main */
  if(pinch.length===1&&m.visible){
    const p=pinch[0];
    if(!S.hg&&p.distanceTo(m.position)<0.7)S.hg=m.position.clone().sub(p);
    if(S.hg){m.position.copy(p).add(S.hg);S.menuMoved=true;return;}
  }else S.hg=null;
  /* toujours en face : hors du regard plus de 1,5 s, ou à plus de 2,5 m */
  if(!m.visible||S.hg||S.sticks.some(st=>st.grab))return;
  headPose();
  _gp.copy(m.position).sub(_mh);const far=_gp.length()>3.6;_gp.y=0;
  const away=_gp.lengthSq()>1e-4&&_gp.normalize().dot(_mf)<0.5;
  if(!away&&!far){S.awayT=0;return;}
  if(!S.awayT)S.awayT=performance.now();
  else if(performance.now()-S.awayT>1500||far){S.awayT=0;S.menuMoved=false;menuDefault();}
}
const _gm=new THREE.Matrix4(),_gr=new THREE.Matrix4(),_gs=new THREE.Vector3();
function menuGrab(st){
  if(S.api.gm.on){if(st.grab)st.grab=null;return;}
  if(placing()&&!st.grab&&!S.hover.get(st))return;
  const held=!S.twoGrip&&!!st.src&&st.src.gamepad&&st.src.gamepad.buttons[1]&&st.src.gamepad.buttons[1].pressed;
  const m=S.menu.mesh;
  if(held&&S.menu.mesh.visible){
    st.ray.updateMatrixWorld(true);
    if(!st.grab){m.updateMatrixWorld(true);st.grab=st.ray.matrixWorld.clone().invert().multiply(m.matrixWorld);}
    _gm.copy(st.ray.matrixWorld).multiply(st.grab);
    _gm.decompose(m.position,m.quaternion,_gs);S.menuMoved=true;
  }else if(st.grab)st.grab=null;
}
/* « Installer ma batterie » (Ma batterie › Installer). La batterie ne bouge que là, jamais pendant un chant.
   - Un pad : serrer la poignée la pointe de la baguette dedans (ou en le visant de loin) ; il suit la manette.
     Stick haut / bas pendant ce temps : plus grand / plus petit. On lâche : il reste là.
   - Toute la batterie : serrer les deux poignées (ou deux pinces) ; elle suit les mains : place, hauteur, rotation.
   Les pads posés vont dans la disposition « Perso » ; la place de la batterie, dans ses décalages. */
function placing(){return S.sub==='place'&&!S.api.gm.on;}
const _pw=new THREE.Vector3(),_pc=new THREE.Vector3(),_pq=new THREE.Quaternion(),_ps=new THREE.Vector3(),_pr=new THREE.Ray(),_pm=new THREE.Matrix4();
const ctlOf=st=>st.ray||st.grip;
const _kq=new THREE.Quaternion(),_pn=new THREE.Vector3();
function padUnder(st){
  let best=null,bd=Infinity;
  st.tip.getWorldPosition(_pw);
  for(const p of S.pads){p.g.getWorldPosition(_pc);const d=_pc.distanceTo(_pw);if(d<p.P.r+(p.P.kick?0.15:0.08)&&d<bd){bd=d;best=p;}}
  if(best||!st.ray||S.hover.get(st))return best;
  st.ray.getWorldPosition(_pr.origin);st.ray.getWorldQuaternion(_pq);_pr.direction.set(0,0,-1).applyQuaternion(_pq);
  for(const p of S.pads){p.g.getWorldPosition(_pc);const d=_pr.origin.distanceTo(_pc),r=p.P.r*1.2;if(d<5&&_pr.distanceSqToPoint(_pc)<r*r&&d<bd){bd=d;best=p;}}
  return best;
}
/* passer en « Perso » en gardant la place actuelle des pads */
function toPerso(){
  if(S.layout==='perso')return;
  S.layout='perso';try{localStorage.setItem(L_KEY,'perso');}catch(e){}
}
function padGrab(st,held,pressed,t){
  if(!st.drag){
    if(!pressed||!placing()||S.twoGrip||!st.src)return false;
    const p=padUnder(st);if(!p)return false;
    const c=ctlOf(st);c.updateMatrixWorld(true);p.g.updateMatrixWorld(true);
    st.drag={p,off:c.matrixWorld.clone().invert().multiply(p.g.matrixWorld),start:[p.P.x,p.P.y,p.P.z,p.P.r],q0:p.tilted?p.g.quaternion.clone():null,t};
    p.padMat.emissiveIntensity=0.5;pulse(st,0.4,20);
    S.msg=S.api.word(p.P.id)+' : déplace-le, puis lâche';
    return true;
  }
  if(!held||!placing()||S.twoGrip){dropPad(st,S.twoGrip);return false;}
  const c=ctlOf(st),d=st.drag,p=d.p,P=p.P;
  _pm.copy(c.matrixWorld).multiply(d.off).decompose(_pw,_pq,_ps);
  S.kit.updateMatrixWorld(true);S.kit.worldToLocal(_pw);
  movePad(p,_pw.x,_pw.y-S.padH,_pw.z);
  /* l'orientation suit la main (pas pour la grosse caisse), au plus 80° de la position à plat */
  if(!P.kick){
    S.kit.getWorldQuaternion(_kq);_pq.premultiply(_kq.invert());
    _pn.set(0,1,0).applyQuaternion(_pq);
    if(_pn.y>0.17){padTurn(p,_pq);padPose(p);}
  }
  /* le stick de la même manette : la taille */
  const gp=st.src.gamepad,ay=gp&&gp.axes&&gp.axes.length>3?gp.axes[3]:0,dt=Math.min(0.05,Math.max(0,(t-d.t)/1000));d.t=t;
  if(Math.abs(ay)>0.3)sizePad(p,P.r*(1-ay*0.8*dt));
  return true;
}
function movePad(p,x,y,z){
  const P=p.P;
  P.x=Math.max(-1.5,Math.min(1.5,x));P.z=Math.max(-2.6,Math.min(0.6,z));
  if(!P.kick)P.y=Math.max(-0.6,Math.min(0.9,y));
  padPose(p);
}
function sizePad(p,r){
  const P=p.P,lo=P.kick?0.2:0.07,hi=P.kick?0.5:0.32;
  P.r=Math.max(lo,Math.min(hi,r));const k=P.r/P.br;p.g.scale.setScalar(k);p.lane.scale.x=k;padPose(p);
}
function dropPad(st,cancel){
  const d=st.drag;if(!d)return;st.drag=null;
  const p=d.p;p.padMat.emissiveIntensity=0.12;
  if(cancel){padTurn(p,d.q0);movePad(p,d.start[0],d.start[1],d.start[2]);sizePad(p,d.start[3]);}
  toPerso();savePerso();
  S.msg=cancel?'':S.api.word(p.P.id)+' posé · disposition Perso gardée';
}
/* les deux mains tiennent la batterie : a et b, positions des deux prises dans le monde */
function kitGrab(a,b){
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,mz=(a.z+b.z)/2,ang=Math.atan2(b.x-a.x,b.z-a.z);
  if(!S.lift){S.lift={mx,my,mz,ang,bx:S.base.x,bz:S.base.z,h0:S.hOff,y0:S.yOff};S.msg='La batterie suit tes mains';return;}
  const L=S.lift;let d=ang-L.ang;d=Math.atan2(Math.sin(d),Math.cos(d));
  kitSet(mx-L.mx,my-L.my,mz-L.mz,d);
}
/* déplacer toute la batterie depuis la prise : de (dx, dy, dz) et d'un angle da autour du point tenu */
function kitSet(dx,dy,dz,da){
  const L=S.lift,c=Math.cos(da),si=Math.sin(da),vx=L.bx-L.mx,vz=L.bz-L.mz;
  const tx=L.mx+dx+vx*c+vz*si,tz=L.mz+dz-vx*si+vz*c;
  const wx=tx-S.raw.x,wz=tz-S.raw.z,yw=S.yawH||0,cl=v=>Math.max(-3,Math.min(3,v));
  S.dOff=cl(-wx*Math.sin(yw)-wz*Math.cos(yw));S.sOff=cl(wx*Math.cos(yw)-wz*Math.sin(yw));
  let y=L.y0+da;y=Math.atan2(Math.sin(y),Math.cos(y));S.yOff=y;
  S.hOff=Math.max(-0.5,Math.min(0.5,L.h0+dy));
  replace();
  for(const st of S.sticks)st.prev=null;
}
function resetPlace(what){
  if(what!=='kit'){S.layout='standard';try{localStorage.setItem(L_KEY,'standard');}catch(e){}applyLayout();}
  if(what!=='pads'){S.hOff=S.dOff=S.sOff=S.yOff=0;saveOffsets();}
  replace();for(const st of S.sticks)st.prev=null;
}
/* ---------- Ma vraie batterie (Ma batterie › Ma vraie batterie) ----------
   Une batterie électronique branchée en USB sur le casque envoie ses coups en MIDI : on sait quel pad
   est frappé, mais pas où il est dans la pièce. Pour que les notes tombent sur les vrais pads :
   - Caler (une fois) : manettes posées, on tape chaque pad du bout de l'index. Le MIDI dit quel pad,
     la main suivie dit où : le pad virtuel saute à cette place. On garde les pads dans un repère
     attaché à la batterie : origine = caisse claire, axe x = de la caisse claire vers le tom basse.
   - Recaler (à chaque entrée, ou après un recentrage du casque) : deux coups suffisent,
     caisse claire puis tom basse ; ils redonnent la place et la direction de la batterie.
   - Les menus se pilotent aussi à la batterie (padNav). */
const VRAIE_KEY='poumtchak.vr.vraie',AR_KEY='poumtchak.vr.passthrough';
const ARS={non:'Non',oui:'Oui'};
const SX0=PADS[1].bx,SZ0=PADS[1].bz; /* la caisse claire, dans le repère de la batterie, quand elle est « standard » */
const PAD_TOP=0.025;                 /* le bout du doigt touche le dessus du pad, un peu au-dessus de son centre */
function loadVraie(){try{const o=JSON.parse(localStorage.getItem(VRAIE_KEY)||'null');if(o&&o.R&&o.R.tchak&&o.R.toum)return o;}catch(e){}return null;}
function saveVraie(){try{localStorage.setItem(VRAIE_KEY,JSON.stringify(S.vraie));}catch(e){}}
function realOn(){return !!(S&&S.vraie&&S.vraie.on);}
const realId=id=>id==='tchaa'?'tss':id;
/* la place de la batterie d'après deux points du monde : caisse claire et tom basse */
function anchorOf(sn,tb){return {x:+sn.x.toFixed(3),z:+sn.z.toFixed(3),yaw:+Math.atan2(-(tb.z-sn.z),tb.x-sn.x).toFixed(4)};}
/* place() quand la vraie batterie est calée : tout vient de l'ancre, rien de la tête */
function placeReal(head,yaw,fixedFloor){
  const local=!fixedFloor&&S.renderer.xr.isPresenting&&head.y<0.5;
  S.floorY=local?head.y-1.6:0;
  S.head=head.clone();
  if(!S.anchor){const c=Math.cos(yaw),s=Math.sin(yaw);S.anchor={x:head.x+SX0*c+SZ0*s,z:head.z-SX0*s+SZ0*c,yaw};}
  const A=S.anchor,c=Math.cos(A.yaw),s=Math.sin(A.yaw);
  S.padH=S.vraie.R.tchak[1];
  S.pitch=0;S.roll=0; /* une vraie batterie ne penche pas */
  S.base={x:A.x-(SX0*c+SZ0*s),y:S.floorY,z:A.z-(-SX0*s+SZ0*c),yaw:A.yaw};
  S.raw={x:S.base.x,z:S.base.z};S.yawH=A.yaw;
  pose();
  for(const p of S.pads)padPose(p);
  S.hud.mesh.position.set(0,S.padH+0.78,-1.45);
  if(!S.menuMoved)menuDefault();
  S.placed=true;
}
/* les pads de la vraie batterie, dans le repère de la batterie ; ceux qu'on n'a pas tapés gardent leur place standard */
function applyReal(){
  const R=S.vraie.R,h=R.tchak[1];
  for(const p of S.pads){
    const P=p.P,q=R[P.id];
    P.r=P.br;p.g.scale.setScalar(1);p.lane.scale.x=1;padTurn(p,null);
    if(q&&!P.kick){P.x=SX0+q[0];P.y=q[1]-h;P.z=SZ0+q[2];if(q.length>=4){P.r=q[3];const k=P.r/P.br;p.g.scale.setScalar(k);p.lane.scale.x=k;}}
    else{P.x=P.bx;P.y=P.by;P.z=P.bz;}
  }
}
/* Où est le bout du doigt qui frappe : on garde les 700 dernières ms de chaque index suivi (et des manettes, à défaut).
   Un coup = un point bas précédé d'une descente d'au moins 3 cm. Le coup MIDI qui arrive est le plus récent de ces coups,
   et chaque coup ne sert qu'une fois : deux toms tapés à la suite ne reçoivent jamais le même point. */
const TIP_MS=700;
function tipTrack(){
  const now=performance.now(),H=S.tipH||(S.tipH=new Map());
  const add=(k,v)=>{let L=H.get(k);if(!L)H.set(k,L=[]);L.push({t:now,x:v.x,y:v.y,z:v.z});};
  for(let i=0;i<2;i++){
    const h=S.renderer.xr.getHand(i),j=h&&h.joints&&h.joints['index-finger-tip'];
    if(j&&j.visible){j.getWorldPosition(_w);add('h'+i,_w);}
  }
  S.sticks.forEach((st,i)=>{if(!st.sim&&st.src&&!st.src.hand&&st.grip&&st.grip.visible){st.grip.getWorldPosition(_w);add('c'+i,_w);}});
  for(const [k,L] of H){while(L.length&&now-L[0].t>TIP_MS)L.shift();if(!L.length)H.delete(k);}
}
function tipPoint(){
  S.tipWhy='';
  if(!S.tipH)return null;
  const now=performance.now();let best=null;
  for(const [k,L] of S.tipH){
    const hand=k[0]==='h'||k==='sim';
    for(let i=L.length-1;i>=0;i--){
      const q=L[i];
      if(q.t<=(S.tipUsed||0))break;
      if((i>0&&L[i-1].y<q.y)||(i<L.length-1&&L[i+1].y<q.y))continue;
      let hi=q.y;for(let j=i-1;j>=0&&q.t-L[j].t<=300;j--)hi=Math.max(hi,L[j].y);
      if(hi-q.y<0.03)continue;
      const sc=q.t+(hand?60:0);
      if(!best||sc>best.sc)best={sc,q};
      break;
    }
  }
  if(best){S.tipUsed=best.q.t;S.tipUsedAt=now;return new THREE.Vector3(best.q.x,best.q.y,best.q.z);}
  /* pas de descente nette : la main qui a le plus bougé ces 300 dernières ms, là où elle est, sauf juste après un coup */
  if(now-(S.tipUsedAt||0)<350){S.tipWhy='Lève un peu la main avant chaque coup';return null;}
  let far=null,fd=0.02;
  for(const [k,L] of S.tipH){
    let len=0,prev=null;
    for(const q of L){if(now-q.t>300)continue;if(prev)len+=Math.hypot(q.x-prev.x,q.y-prev.y,q.z-prev.z);prev=q;}
    if(prev&&len>fd){fd=len;far=prev;}
  }
  if(far){S.tipUsed=far.t;S.tipUsedAt=now;return new THREE.Vector3(far.x,far.y,far.z);}
  return null;
}
function realStart(){
  S.cal2={};S.sub='vraie';S.focus='vfin';S.msg='';S.menuMoved=true;
}
function realTap(id,p){
  const pad=S.pads.find(x=>x.P.id===id);if(!pad||pad.P.kick)return false;
  const C=S.cal2,py=p.y-PAD_TOP;
  /* deux pads ne se posent pas l'un sur l'autre : un coup à moins de 7 cm d'un autre pad est un doigt mal placé */
  for(const o of Object.keys(C)){
    if(o===id)continue;
    const m=C[o],d=Math.hypot(p.x-m.x/m.n,p.z-m.z/m.n);
    if(d<0.07){S.msg=S.api.word(id)+' : trop près du '+S.api.word(o)+' ('+Math.round(d*100)+' cm). Lève la main, puis retape bien ce pad.';return false;}
  }
  let c=C[id];
  /* un coup très loin des précédents du même pad : c'est le bon qui remplace, pas une moyenne */
  if(c&&Math.hypot(p.x-c.x/c.n,p.z-c.z/c.n)>0.12)c=C[id]=null;
  c=C[id]||(C[id]={x:0,y:0,z:0,n:0});
  c.x+=p.x;c.y+=py;c.z+=p.z;c.n++;
  /* le pad virtuel saute tout de suite à sa vraie place (moyenne des coups) */
  _w.set(c.x/c.n,c.y/c.n,c.z/c.n);S.kit.updateMatrixWorld(true);S.kit.worldToLocal(_w);
  const P=pad.P;P.x=_w.x;P.z=_w.z;P.y=_w.y-S.padH;padTurn(pad,null);padPose(pad);
  S.msg=S.api.word(id)+' : '+(c.n>1?c.n+' coups, place moyenne':'posé')+(C.tchak&&C.toum?' · tu peux terminer':'');
  return true;
}
function realFinish(){
  const C=S.cal2||{},mean=c=>new THREE.Vector3(c.x/c.n,c.y/c.n,c.z/c.n);
  if(!C.tchak||!C.toum){S.msg='Il faut au moins la caisse claire et le tom basse';return false;}
  const sn=mean(C.tchak),A=anchorOf(sn,mean(C.toum)),c=Math.cos(A.yaw),s=Math.sin(A.yaw),R={};
  for(const id of Object.keys(C)){
    const w=mean(C[id]),dx=w.x-sn.x,dz=w.z-sn.z;
    R[id]=[dx*c-dz*s,w.y-S.floorY,dx*s+dz*c].map(v=>Math.round(v*1000)/1000);
  }
  /* des pads qui ne se chevauchent pas : chaque rayon au plus 46 % de la distance au voisin le plus proche */
  const ids=Object.keys(R);
  for(const id of ids){
    const P=S.pads.find(x=>x.P.id===id).P;let d=Infinity;
    for(const o of ids)if(o!==id)d=Math.min(d,Math.hypot(R[id][0]-R[o][0],R[id][2]-R[o][2]));
    R[id].push(Math.round(Math.max(0.04,Math.min(P.br,d*0.46))*1000)/1000);
  }
  S.vraie={on:true,R,A};S.anchor=A;S.anchorAsk=false;S.cal2=null;saveVraie();
  applyLayout();replace();for(const st of S.sticks)st.prev=null;
  S.msg='Ta vraie batterie est calée : '+Object.keys(R).length+' pads ✓';
  return true;
}
function setReal(on){
  if(on&&!loadVraie()){S.msg='Cale d\'abord ta batterie : tape chaque pad';return;}
  if(on){S.vraie=loadVraie();S.vraie.on=true;S.anchor=S.vraie.A||null;}
  else if(S.vraie)S.vraie.on=false;
  if(S.vraie)saveVraie();
  S.anchorAsk=false;applyLayout();replace();for(const st of S.sticks)st.prev=null;
}
function askAnchor(){S.anchorAsk=true;S.anc=null;S.msg='';}
/* Un coup de la batterie MIDI, appelé par la page avant tout le reste. Renvoie vrai si le coup est pris
   ici (calage, ou menu de pause piloté à la batterie) : la page ne le joue alors pas. */
const NAV={tim:[-1,0],doum:[1,0],tss:[0,-1],tchaa:[0,-1],toum:[0,1]};
export function midiPad(id,vel){
  if(!S||!S.placed)return false;
  const gm=S.api.gm;S.midiSeen=true;
  if(!gm.on&&(S.sub==='vraie'||S.anchorAsk)){
    const rid=realId(id),p=tipPoint(),pad=S.pads.find(x=>x.P.id===rid);
    if(pad){pad.hitT=performance.now();check(pad);}
    if(S.sub==='vraie'){
      if(rid==='poum')return true;
      if(!p){S.msg=S.tipWhy||'Je ne vois pas ta main : pose les manettes et tape du bout de l\'index';return true;}
      realTap(rid,p);return true;
    }
    /* recalage : caisse claire, puis tom basse */
    if(p&&rid==='tchak'){S.anc=p;S.msg='Caisse claire ✓ · maintenant le tom basse';return false;}
    if(p&&rid==='toum'&&S.anc){
      S.anchor=anchorOf(S.anc,p);S.vraie.A=S.anchor;saveVraie();S.anchorAsk=false;S.anc=null;
      replace();for(const st of S.sticks)st.prev=null;
      S.msg='Batterie recalée sur ta vraie batterie ✓';return false;
    }
  }
  /* les menus à la batterie */
  const mode=menuMode();
  if(!mode||mode==='mini'||mode==='chants'||!S.menu.mesh.visible)return false;
  const nv=NAV[id];
  if(nv){menuMove(nv[0],nv[1]);return mode==='pause';}
  if(id==='tchak'||id==='psch')dbl(id);
  return mode==='pause';
}
/* deux coups rapprochés, puis rien : caisse claire = OK, crash = retour. Un roulement ne déclenche rien. */
function dbl(id){
  const now=performance.now(),d=S.dbl;
  if(d&&d.id===id&&now-d.t<450){
    d.n++;d.t=now;const tok=++S.dblTok;
    if(d.n===2)setTimeout(()=>{
      if(!S||S.dblTok!==tok||!S.dbl||S.dbl.n!==2)return;
      S.dbl=null;
      const mode=menuMode();if(!mode||mode==='mini')return;
      if(id==='tchak'){menuDo(S.focus||FOCUS0[mode]);S.padOk=(S.padOk||0)+1;}
      else if(mode==='pause')pause(false);
      else if(S.sub)subBack();
    },400);
    return;
  }
  S.dbl={id,t:now,n:1};S.dblTok=(S.dblTok||0)+1;
}
/* Passthrough : on voit sa pièce (et sa vraie batterie) à travers le casque, en noir et blanc sur Quest 2.
   Choisi dans « Ma vraie batterie », pris au prochain passage dans le casque (le mode se choisit à l'entrée). */
function applyAR(){
  S.scene.background=null;S.scene.fog=null;S.renderer.setClearColor(0x000000,0);
  for(const k of Object.keys(S.decors))S.decors[k].g.visible=false;
  S.grid.visible=false;S.stage.visible=false;
  for(const p of S.pads){
    if(p.P.stand)p.P.stand.visible=false;if(p.shell)p.shell.visible=false;
    p.padMat.transparent=true;p.padMat.opacity=0.45;p.padMat.needsUpdate=true;
  }
}
function placeFromHead(){
  const cam=S.renderer.xr.getCamera(),pos=new THREE.Vector3(),q=new THREE.Quaternion();
  cam.getWorldPosition(pos);cam.getWorldQuaternion(q);
  const f=new THREE.Vector3(0,0,-1).applyQuaternion(q);f.y=0;
  if(f.lengthSq()<1e-4)f.set(0,0,-1);
  /* la batterie recule un peu : la tête est au-dessus du tabouret, pas au-dessus des pads */
  S.menuMoved=false;
  place(pos,Math.atan2(-f.x,-f.z));
}
/* Caler la batterie sur les mains. Le point visé, entre les deux pads des mains (tchak et toum),
   se pose juste sous la pointe des deux baguettes ; la batterie regarde là où pointent les baguettes.
   Réglage « Caler sur : mes mains / ma tête » (Ma batterie). */
const CAL_KEY='poumtchak.vr.calage',CALS={mains:'Mes mains',tete:'Ma tête'};
const TIP_GAP=0.03; /* les baguettes au repos flottent à 3 cm au-dessus des pads */
function handsAnchor(){
  const a=S.pads[1].P,b=S.pads[4].P;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
}
/* La pose des deux baguettes, si les deux manettes sont suivies et tenues comme pour jouer ; sinon null. */
function handsPose(head,headYaw){
  const L=S.sticks.filter(s=>!s.sim&&s.src&&s.grip&&s.grip.visible);
  if(L.length<2)return {why:'Manettes non suivies'};
  const T=new THREE.Vector3(),dir=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
  for(const st of L.slice(0,2)){
    st.tip.getWorldPosition(a);st.grip.getWorldPosition(b);
    T.addScaledVector(a,0.5);dir.add(a.sub(b).setY(0));
  }
  const d=T.clone().sub(head),hf=new THREE.Vector3(-Math.sin(headYaw),0,-Math.cos(headYaw));
  const tilted=Math.abs(S.pitch)>0.3||Math.abs(S.roll)>0.3;
  /* mains trop loin, derrière soi, ou au-dessus de la tête (debout, sans inclinaison) : pas une position de jeu */
  if(d.length()>1.3||(!tilted&&(d.y>-0.1||d.dot(hf)<0.05)))return {why:'Mains pas en position'};
  let yaw=headYaw;
  if(dir.lengthSq()>0.01){
    const y=Math.atan2(-dir.x,-dir.z);let dy=y-headYaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
    if(Math.abs(dy)<Math.PI/3)yaw=y; /* les baguettes pointent à peu près devant soi : on suit leur direction */
  }
  return {T,yaw};
}
/* Recaler la batterie (stick enfoncé, « Recaler » du menu) ou suivre le recentrage du casque (bouton Meta).
   - Recaler sous les baguettes : la mesure des mains remplace tout (place, hauteur, rotation) ; les anciens
     décalages (Installer, Hauteur/recul) repartent de zéro, sinon ils s'ajouteraient à la mesure.
   - Bouton Meta (meta=true) : on ne mesure rien, la batterie garde le réglage du joueur et revient
     droit devant, là où il regarde ; le menu aussi. */
function recenter(meta){
  /* vraie batterie : le monde du casque a bougé, seuls deux coups sur la batterie disent où elle est */
  if(realOn()){askAnchor();S.menuMoved=false;if(S.head)menuDefault();return;}
  if(S.preview){S.fit=null;place(S.head,S.yawH||0,true);return;}
  const cam=S.renderer.xr.getCamera(),pos=new THREE.Vector3(),q=new THREE.Quaternion();
  cam.getWorldPosition(pos);cam.getWorldQuaternion(q);
  const f=new THREE.Vector3(0,0,-1).applyQuaternion(q);f.y=0;
  if(f.lengthSq()<1e-4)f.set(0,0,-1);
  let yaw=Math.atan2(-f.x,-f.z);
  S.menuMoved=false;S.recenters=(S.recenters||0)+1;
  if(meta)S.msg='Recentré : ta batterie garde ton réglage';
  else if(S.cal==='mains'){
    const h=handsPose(pos,yaw);
    if(h.T){
      yaw=h.yaw;
      const R=new THREE.Quaternion().setFromEuler(new THREE.Euler(S.pitch,yaw,S.roll,'YXZ'));
      S.fit={D:h.T.clone().sub(pos).applyQuaternion(R.invert()),A:handsAnchor()};
      if(S.hOff||S.dOff||S.sOff||S.yOff){S.hOff=S.dOff=S.sOff=S.yOff=0;saveOffsets();}
      S.msg='Batterie calée sous tes baguettes';
    }else S.msg=h.why+(S.fit?' : batterie replacée comme avant, devant toi':' : batterie calée sur ta tête');
  }else{S.fit=null;S.msg='';}
  /* sans nouvelle mesure, l'ancien calage (S.fit) suit la tête : utile après un recentrage du casque */
  place(pos,yaw);
  for(const st of S.sticks)st.prev=null; /* pas de faux coup : les pads ont bougé sous les baguettes */
}
function setCal(v){
  if(!CALS[v])return;
  S.cal=v;try{localStorage.setItem(CAL_KEY,v);}catch(e){}
  if(v==='tete'){S.fit=null;replace();}
  else S.recalAt=performance.now()+3000; /* le temps de poser les baguettes au-dessus des pads */
}

/* Les manettes : une baguette dans chaque main, la gâchette pour la grosse caisse. */
function addController(i){
  const grip=S.renderer.xr.getControllerGrip(i);S.scene.add(grip);
  /* la poignée de la manette est inclinée de 45° par rapport à son axe de visée : la baguette
     part vers l'avant, un peu vers le bas, dans le prolongement du poing */
  const holder=new THREE.Group();holder.rotation.x=-S.tilt;grip.add(holder);
  const wood=new THREE.MeshStandardMaterial({color:0xE9D6B0,roughness:0.5});
  const stick=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.009,STICK,10),wood);
  stick.rotation.x=-Math.PI/2;stick.position.z=-STICK/2+0.05;holder.add(stick);
  const tipM=new THREE.Mesh(new THREE.SphereGeometry(0.012,10,8),wood);tipM.position.z=-STICK+0.05;holder.add(tipM);
  const st={grip,holder,tip:tipM,src:null,prev:null,prevT:0,armed:new Map(),hand:'',fist:null};
  grip.addEventListener('connected',e=>{
    st.src=e.data;st.hand=e.data.handedness||'';
    if(st.fist){holder.remove(st.fist);st.fist=null;}
    if(!e.data.hand)st.fist=buildFist(holder,st.hand);
  });
  grip.addEventListener('disconnected',()=>{st.src=null;st.prev=null;});
  S.sticks.push(st);addRay(st,i);
}
/* Aperçu et tests : une baguette sans manette, déplacée par une liste de positions. */
function addSimStick(){
  const tip=new THREE.Object3D();S.kit.add(tip);
  S.sticks.push({tip,sim:true,src:null,prev:null,prevT:0,armed:new Map(),hand:'sim'});
}
function pulse(st,v,ms){
  const h=st.src&&st.src.gamepad&&st.src.gamepad.hapticActuators&&st.src.gamepad.hapticActuators[0];
  if(h&&h.pulse)try{h.pulse(Math.max(0.1,Math.min(1,v)),ms);}catch(e){}
}

/* Réglages partagés avec la version téléphone (clé poumtchak.jeux) : mots sur les pads, endroit des verdicts */
const JEUX_KEY='poumtchak.jeux';
function jeuxOpt(){
  const d={words:'oui',popAt:'haut'};
  try{return Object.assign(d,JSON.parse(localStorage.getItem(JEUX_KEY)||'{}'));}catch(e){return d;}
}
function setJeux(k,v){
  const o=jeuxOpt();o[k]=v;
  try{localStorage.setItem(JEUX_KEY,JSON.stringify(o));}catch(e){}
  S.jeux=jeuxOpt();applyJeux();
}
/* les mots des pads (poum, tchak…) se cachent ou se montrent d'un coup */
function applyJeux(){
  if(!S||!S.kit)return;
  S.kit.traverse(o=>{if(o.userData&&o.userData.word)o.visible=S.jeux.words!=='non';});
}
function banner(txt,kind,buzz){
  S.banner.material.map=popTexture(txt,kind);S.banner.material.needsUpdate=true;
  S.bannerT=performance.now();S.banners.push(txt);
  if(buzz)for(const st of S.sticks){pulse(st,0.6,40);setTimeout(()=>{if(S)pulse(st,0.9,60);},110);}
  else for(const st of S.sticks)pulse(st,0.3,120);
}
/* Une frappe sur un pad : notée si son couloir a des notes dans la partie, sinon juste le son. */
function strike(p,at,force){
  if(!p)return;
  p.hitT=performance.now();
  const {api}=S;
  if(!api.gm.on)check(p);
  /* la ride : cloche au centre, bord sur le pourtour, corps entre les deux ; la zone et la force voyagent avec le coup */
  const z=p.P.id==='ding'&&p._d!=null?(p._d<0.3?'cloche':p._d>0.8?'bord':'corps'):null;
  p._d=null;
  /* force mesurée (baguette) : elle règle le son ; sans force (gâchette, clic), le son suit la note */
  const k=force==null?null:Math.max(0.3,Math.min(1.2,force));
  if(api.gm.on&&S.active.has(p.P.lane))api.hit(p.P.lane,at,k,z,p.P.id);
  else api.play(p.P.id,k==null?1:k,z);
}

/* Vérification des pads (comme au début de Louange Drums) : hors partie, chaque pad touché,
   à la baguette ou sur la batterie MIDI, reçoit sa coche. */
function check(p){
  if(S.checked.has(p.P.lane))return;
  S.checked.add(p.P.lane);
  drawPanel(p.lab,[{t:S.api.word(p.P.id)+' ✓',size:4.6,color:COL[p.P.id],weight:800}],{bg:false});
}
/* Un coup de la batterie MIDI hors partie : le pad s'allume et se coche (la batterie fait son propre son). */
export function midiIdle(id){
  if(!S)return;
  const p=S.pads.find(x=>x.P.id===id)||(id==='tchaa'?S.pads[2]:null);
  if(!p)return;
  p.hitT=performance.now();check(p);
}

/* Détection des coups : la pointe de la baguette traverse le dessus d'un pad en descendant.
   L'instant exact est interpolé entre deux images (72 images/s sur Quest 2 : 14 ms d'écart). */
const _w=new THREE.Vector3();
function sticks(t){
  const t0=t;
  for(const st of S.sticks){
    t=t0;
    if(st.sim){
      /* plusieurs positions par image : chacune porte son instant */
      while(S.simQueue.length){const q=S.simQueue.shift();_w.set(q[0],q[1],q[2]);sticksAt(st,q[3]);}
      continue;
    }else{
      if(!st.src||st.drag){st.prev=null;continue;}
      st.tip.getWorldPosition(_w);S.kit.worldToLocal(_w);
    }
    sticksAt(st,t);
  }
}
/* le pad à qui appartient un point (x, z) : le plus proche en rayons, s'il est dans sa zone */
/* Entre deux pads proches (le second est à moins de 25 % plus loin, en rayons, que le premier), on choisit
   celui que le chant attend à ce moment ; si les deux, ou aucun, sont attendus, le plus proche. */
const AMBIG=1.25;
/* Un pad peut être incliné (Installer) : on lit la baguette dans le repère du pad, où sa peau est à plat.
   padLoc : point de la batterie -> repère du pad (sans échelle) ; y = hauteur au-dessus du centre, le long de la normale. */
const _qi=new THREE.Quaternion();
function padLoc(p,v,out){
  out.copy(v).sub(p.g.position);
  if(p.tilted){_qi.copy(p.g.quaternion).invert();out.applyQuaternion(_qi);}
  return out;
}
const _ol=new THREE.Vector3(),_ov=new THREE.Vector3();
function owner(x,z,at,y){
  let best=null,bd=Infinity,sec=null,sd=Infinity;
  for(const p of S.pads){
    if(p.P.kick)continue;
    let d;
    if(p.tilted&&y!=null){padLoc(p,_ov.set(x,y,z),_ol);d=Math.hypot(_ol.x,_ol.z)/p.P.r;}
    else d=Math.hypot(x-p.g.position.x,z-p.g.position.z)/p.P.r;
    if(d<bd){sec=best;sd=bd;bd=d;best=p;}
    else if(d<sd){sd=d;sec=p;}
  }
  if(bd>HIT_R)return null;
  /* la distance au centre, en rayons : elle dit la zone touchée (voir strike) */
  best._d=bd;if(sec)sec._d=sd;
  if(sec&&sd<=HIT_R&&sd<=bd*AMBIG&&at!=null&&S.api.gm.on&&S.api.expects){
    const a=S.active.has(best.P.lane)&&S.api.expects(best.P.lane,at),b=S.active.has(sec.P.lane)&&S.api.expects(sec.P.lane,at);
    if(b&&!a){S.swapped=(S.swapped||0)+1;return sec;}
  }
  return best;
}
function padsByHeight(){
  if(!S.byH||S.byH.length!==S.pads.length-1)S.byH=S.pads.filter(p=>!p.P.kick);
  return S.byH.sort((a,b)=>b.g.position.y-a.g.position.y);
}
/* délais minimaux entre deux coups d'une même baguette */
function canHit(st,p,at){
  const l=st.last;
  /* le robot des tests (simStrike) frappe plusieurs pads au même instant : seul simPath suit la règle des 60 ms */
  if(l&&at-l.t<(l.p===p?SAME_MS:(st.hand==='sim'&&!S.simStrict?0:OTHER_MS))){S.rejected=(S.rejected||0)+1;return false;}
  return true;
}
function hitPad(st,p,at,vy){
  st.armed.set(p,false);st.last={p,t:at};
  if(S.hitLog)S.hitLog.push(p.P.id);
  strike(p,S.api.atPerf(at),-vy/2.5);
  pulse(st,0.35-vy/6,22);
  return true;
}
const _rn=new THREE.Vector3(),_rq=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,0,0));
const _la=new THREE.Vector3(),_lb=new THREE.Vector3(),_lc=new THREE.Vector3();
function sticksAt(st,t){
  /* un instant qui recule (deux horloges d'images, comme dans un simulateur) ferait perdre le coup :
     on garde des instants croissants */
  if(st.prev&&t<=st.prevT)t=st.prevT+1;
  {
    const cur=_w.clone();
    if(st.prev){
      const dt=(t-st.prevT)/1000;
      /* au plus un coup par baguette et par image : le premier pad traversé (le plus haut) */
      let done=false;
      for(const p of padsByHeight()){
        const top=0.02,P=p.P;
        /* la pointe avant (a), maintenant (b) et à l'image d'avant (c), dans le repère du pad */
        const a=padLoc(p,st.prev,_la),b=padLoc(p,cur,_lb);
        const armed=st.armed.get(p)!==false;
        if(!armed){
          if(b.y>top+REARM||Math.hypot(b.x,b.z)>P.r*1.6)st.armed.set(p,true);
          continue;
        }
        if(done)continue;
        const vyNow=dt>0?(b.y-a.y)/dt:0;
        const vyPrev=st.p2&&st.prevT>st.p2T?(a.y-padLoc(p,st.p2,_lc).y)/((st.prevT-st.p2T)/1000):0;
        /* coup rapide qui remonte avant de traverser (entre deux images) : la pointe descendait vite,
           elle remonte maintenant, et son point le plus bas est tout près de la surface */
        if(a.y>top&&a.y<top+0.03&&vyPrev<MIN_VY*1.5&&vyNow>=0&&owner(st.prev.x,st.prev.z,S.api.atPerf(st.prevT),st.prev.y)===p){
          if(!canHit(st,p,st.prevT))continue;
          done=hitPad(st,p,st.prevT,vyPrev);
          continue;
        }
        if(a.y>top&&b.y<=top){
          const f=(a.y-top)/Math.max(1e-6,a.y-b.y);
          const x=st.prev.x+(cur.x-st.prev.x)*f,y=st.prev.y+(cur.y-st.prev.y)*f,z=st.prev.z+(cur.z-st.prev.z)*f;
          if(owner(x,z,S.api.atPerf(st.prevT+(t-st.prevT)*f),y)!==p)continue;
          const vy=dt>0?(b.y-a.y)/dt:-1;
          if(vy>MIN_VY)continue;
          const vh=dt>0?Math.hypot(b.x-a.x,b.z-a.z)/dt:0;
          if(-vy<SLOPE*vh){S.rejected=(S.rejected||0)+1;continue;}
          const atMs=st.prevT+(t-st.prevT)*f;
          if(!canHit(st,p,atMs))continue;
          done=hitPad(st,p,atMs,vy);
        }
      }
    }
    if(st.prev){const dt=(t-st.prevT)/1000;st.vy=dt>0?(cur.y-st.prev.y)/dt:0;st.p2=st.prev;st.p2T=st.prevT;}else st.p2=null;
    st.prev=cur;st.prevT=t;
  }
}

/* Les boutons : gâchette = grosse caisse ; A/X = jouer ; B/Y = arrêter, ou quitter la VR ;
   stick enfoncé = recaler la batterie sous les baguettes (ou devant soi, réglage « Caler sur »). */
function buttons(t){
  for(const st of S.sticks){
    const gp=st.src&&st.src.gamepad;if(!gp)continue;
    const prev=S.btnPrev.get(st)||[];
    const now=gp.buttons.map(b=>b.pressed);
    const down=i=>now[i]&&!prev[i];
    S.btnPrev.set(st,now);
    const mode=menuMode();
    /* un bouton est lu une fois par image : on date le coup de maintenant, pas de l'instant
       d'affichage prévu de l'image (qui peut être un peu dans le futur) */
    if(down(0)&&mode&&S.hover.get(st)){const hid=S.hover.get(st);pulse(st,0.3,15);menuDo(hid);if(!S)return;if(REPEAT.test(hid))S.hold={st,btn:0,id:hid,last:t,n:0};}
    if(down(3)&&st.drag){padTurn(st.drag.p,null);padPose(st.drag.p);const p=st.drag.p;p.g.updateMatrixWorld(true);st.drag.off=ctlOf(st).matrixWorld.clone().invert().multiply(p.g.matrixWorld);S.msg=S.api.word(p.P.id)+' remis à plat';}
    else if(down(3))recenter();
    else if(down(0)){const p=S.api.opts().hhFoot&&st.hand==='left'?S.pads.find(x=>x.P.id==='tss'):S.pads[0];p.hitT=performance.now();strike(p,S.api.atPerf(Math.min(t,performance.now())),null);pulse(st,0.8,35);}
    if(hzGrab(st,now[1]))continue; /* réglage du point de fuite : la poignée le déplace */
    if(!padGrab(st,now[1],down(1),t)&&st.hand==='right')menuGrab(st);
    if(st.drag)continue; /* le stick de cette manette règle la taille du pad tenu */
    if(down(4)){
      if(mode){const fid=S.focus;menuDo(fid);if(!S)return;if(REPEAT.test(fid))S.hold={st,btn:4,id:fid,last:t,n:0};}
      else if(S.api.gm.on&&S.api.skip&&S.api.skip()){pulse(st,0.5,25);banner('Passé ⏭','ok',false);}
    }
    const ax=gp.axes&&gp.axes.length>2?gp.axes[2]:0,ay=gp.axes&&gp.axes.length>3?gp.axes[3]:0;
    /* stick gauche : se déplacer, à la vitesse de la marche */
    if(st.hand==='left'){
      const dt=Math.min(0.05,Math.max(0,(t-(st.moveT||t))/1000));st.moveT=t;
      const dz=Math.abs(ay)>0.2?-ay:0,dx=Math.abs(ax)>0.2?ax:0;
      /* poignée gauche serrée : le stick gauche incline la scène, vers l'avant (haut/bas) ou sur le côté (gauche/droite) */
      if(now[1]){
        if(dz){setPitch(S.pitch+dz*0.9*dt,false);st.pitched=true;}
        if(dx){setRoll(S.roll+dx*0.9*dt,false);st.pitched=true;}
      }else{
        if(st.pitched){st.pitched=false;setPitch(S.pitch);setRoll(S.roll);}
        if(dx||dz)moveBy(dx*MOVE_SPEED*dt,dz*MOVE_SPEED*dt);
      }
      continue_buttons(st,down,mode);if(!S)return;
      continue;
    }
    /* stick droit, sans menu à l'écran : tourner par crans */
    if(!mode||mode==='mini'){
      if(Math.abs(ax)>0.7&&!st.turned){st.turned=true;turnBy(ax>0?-TURN:TURN);}
      else if(Math.abs(ax)<0.3)st.turned=false;
    }
    /* le stick droit déplace le bouton choisi dans le menu */
    if(mode&&mode!=='mini'&&(Math.abs(ax)>0.6||Math.abs(ay)>0.6)){
      /* un pas tout de suite, puis d'autres si on garde le stick poussé */
      if(!st.navT||t-st.navT>(st.navN?170:400)){st.navN=st.navT?(st.navN||0)+1:0;st.navT=t;if(Math.abs(ay)>Math.abs(ax))menuMove(0,ay>0?1:-1);else menuMove(ax>0?1:-1,0);}
    }else if(Math.abs(ax)<0.3&&Math.abs(ay)<0.3){st.navT=0;st.navN=0;}
    continue_buttons(st,down,mode);if(!S)return;
  }
}
/* Rester appuyé sur ◀ ▶ ▲ ▼ ‹ › : au bout d'un instant, la liste défile toute seule, de plus en plus vite. */
function holdTick(t){
  const h=S.hold;if(!h)return;
  const held=h.st==='ptr'?!!S.ptrHeld:!!(S.btnPrev.get(h.st)||[])[h.btn];
  const id=h.btn===0?(h.st==='ptr'?S.hover.get('souris'):S.hover.get(h.st)):S.focus;
  if(!held||id!==h.id||!menuMode()){S.hold=null;return;}
  if(t-h.last>=(h.n<1?450:h.n<6?230:110)){h.last=t;h.n++;if(!S.busy)menuDo(h.id);}
}
/* B/Y : pause en partie, rouvrir le menu masqué, revenir du sous-menu, sinon quitter */
function continue_buttons(st,down,mode){
  if(!down(5))return;
  if(S.api.gm.on)pause(!S.paused);
  else if(S.mini)S.mini=false;
  else if(S.sub)subBack();
  else exit();
}

/* « Hoche la tête » : la grosse caisse part quand la tête, qui descendait vite, remonte
   après une descente d'au moins 2,5 cm. L'instant est celui du point le plus bas. */
const _h=new THREE.Vector3();
function headKick(t,frame){
  if(S.api.opts().kick!=='tete'){S.hd=null;return;}
  /* la pose de la tête pour cette image (la caméra de three.js n'est mise à jour qu'au dessin) */
  const ref=S.renderer.xr.getReferenceSpace(),vp=ref&&frame.getViewerPose(ref);
  if(!vp)return;
  _h.set(vp.transform.position.x,vp.transform.position.y,vp.transform.position.z);
  const h=S.hd||(S.hd={y:_h.y,t,dir:0,top:_h.y,topT:t,lastKick:0});
  if(t<=h.t)return;
  const dy=_h.y-h.y;
  if(dy<-0.001){ /* la tête descend */
    if(h.dir>=0){h.top=h.y;h.topT=h.t;}
    h.dir=-1;h.botT=t;
  }else if(dy>0.001){ /* elle remonte : le point le plus bas était l'image d'avant */
    if(h.dir<0){
      const drop=h.top-h.y,dur=Math.max(0.001,(h.botT-h.topT)/1000);
      /* vitesse moyenne de la descente, indépendante du nombre d'images par seconde :
         un vrai coup de tête dépasse 0,15 m/s, se pencher pour regarder reste en dessous */
      if(drop>0.025&&drop/dur>0.15&&t-h.lastKick>180){
        h.lastKick=t;S.headKicks=(S.headKicks||0)+1;
        const p=S.pads[0];p.hitT=performance.now();strike(p,S.api.atPerf(Math.min(h.botT,performance.now())),null);
      }
    }
    h.dir=1;
  }
  h.y=_h.y;h.t=t;
}
async function start(mains){
  if(S.busy||S.api.gm.on)return;
  S.busy=true;S.msg='Chargement…';S.result=null;S.kind=mains||false;
  S.anchorAsk=false;S.anc=null; /* on joue sans recaler : le dernier calage est gardé, jamais bloqué à attendre deux coups */
  if(S.ecFree){S.ecFree=false;S.mini=false;}
  if(S.api.ecFree)S.api.ecFree(false);
  try{S.msg=await (mains==='ecrit'?S.api.launchEc():mains==='watch'?S.api.launchWatch():mains==='explain'?S.api.launchExplain():mains==='exo'?S.api.launchExo():mains?S.api.launchMains():S.api.launch())||'';}catch(e){S.msg='Impossible de lancer la partie.';}
  if(!S)return;
  S.busy=false;
  if(S.api.gm.on){
    S.active=new Set(S.api.gm.chart.notes.map(n=>n.lane));
    if(S.ghost)S.ghost.plan=null; /* le fantôme refait son plan avec les pads de cette partie */
    for(const n of S.notes.values()){n.visible=false;S.pool.push(n);}S.notes.clear();
  }
}

/* Une note à l'écran : prise dans la réserve, ou créée. */
function gemFor(nt,p){
  let m=S.notes.get(nt);if(m)return m;
  const kick=p.P.kick;
  m=S.pool.find(x=>x.userData.kick===kick);
  if(m)S.pool.splice(S.pool.indexOf(m),1);
  else{m=new THREE.Mesh(kick?S.kickGem:S.gem,S.mats[nt.id]);m.userData.kick=kick;S.kit.add(m);}
  m.visible=true;S.notes.set(nt,m);return m;
}

function loop(t,frame){
  if(!S)return;
  S.frames=(S.frames||0)+1;
  if(S.lastT)S.dt=(S.dt||16)*0.9+(t-S.lastT)*0.1;S.lastT=t;
  const {api,renderer,scene,camera}=S,gm=api.gm;
  if(!S.placed&&frame){
    const cam=renderer.xr.getCamera(),v=new THREE.Vector3();cam.getWorldPosition(v);
    if(v.lengthSq()>0.01)placeFromHead();
  }
  updateDecor(t);
  if(S.placed&&!S.spin)grabWork();
  if(S.placed&&(S.sub==='vraie'||S.anchorAsk))tipTrack();
  if(S.placed&&frame&&S.resetAsk){S.resetAsk=false;recenter(true);}
  if(S.placed&&S.recalAt){
    const r=S.recalAt-performance.now();
    if(r<=0){S.recalAt=0;recenter();}
    else S.msg='Baguettes au-dessus des pads, comme pour jouer… '+Math.ceil(r/1000);
  }
  if(S.spin){
    /* pendant le mode, les boutons se lisent là : on tient à jour leur état pour qu'un B encore enfoncé
       au retour à la batterie ne quitte pas le casque */
    for(const st of S.sticks){const gp=st.src&&st.src.gamepad;if(gp)S.btnPrev.set(st,gp.buttons.map(b=>b.pressed));}
    if(S.spin.update(t)||(S.spinSs&&performance.now()>S.spinSs))stopSpin();
  }
  else if(S.placed){sticks(t);if(frame){rays();buttons(t);if(S)headKick(t,frame);}if(S&&S.hold)holdTick(t);}
  /* casque retiré ou menu du système ouvert : pause */
  if(S&&S.session&&gm.on&&!S.paused&&S.session.visibilityState&&S.session.visibilityState!=='visible')pause(true);
  if(!S)return;  /* les coups d'abord, puis les notes ratées */
  if(gm.on)api.step();          /* le jeu avance au rythme du casque */
  if(S.auto&&S.placed&&!S.busy&&!gm.on){const a=S.auto;S.auto=null;start(a==='mains'?true:a==='exo'?'exo':false);}
  if(S.wasOn&&!gm.on)finished();
  S.wasOn=gm.on;
  draw(t);
  renderer.render(scene,camera);
}

const AUTO_NEXT=8; /* secondes avant le chant suivant d'une playlist */
function finished(){
  const gm=S.api.gm,sc=gm.sc;
  if(!sc)return;
  const we=S.api.watchEnd&&S.api.watchEnd();
  if(we||S.kind==='watch'||S.kind==='explain'){S.result=null;S.autoNext=0;if(!S.busy){S.msg=we||'';S.kind=false;}S.focus=S.api.canExplain&&S.api.canExplain()?'explain':'play';
    for(const n of S.notes.values()){n.visible=false;S.pool.push(n);}S.notes.clear();return;}
  const p=S.api.pct(),fell=gm.gauge<=0;
  const pn=S.api.plNow&&S.api.plNow();if(pn&&pn.next)S.focus='plnext';
  S.autoNext=0;
  /* leçon du parcours : le bilan façon Duolingo, puis la suite sans enlever le casque */
  const prog=S.api.progEnd?S.api.progEnd(p,fell,!fell&&!gm.ended):'';
  const se=S.api.ssEnd&&S.api.ssEnd({p,stars:fell?0:S.api.stars(p),fell,quit:!fell&&!gm.ended,prog});
  const pe=se?null:S.api.pcEnd&&S.api.pcEnd();
  if(se){S.ssD=se;S.sub='seance';S.pcE=null;S.focus=se.fin?'ssagain':'ssgo';}
  else if(pe){S.pcE=pe;S.sub='pcend';const L=S.pcL||S.pcLast;pe.tip=pcTip(sc,L);pe.h=L&&!S.api.noFail()?L.h:null;S.focus=pe.sug.vr?'pcnext':'pcpath';}
  else if(S.api.pcActive&&S.api.pcActive()&&!gm.ended){S.sub='parcours';S.pcCh=null;S.pcSel=null;pcData();S.focus='pcgo';}
  S.result={prog,hands:S.api.hands?S.api.hands():null,p,stars:fell?0:S.api.stars(p),pts:sc.pts,fell,best:sc.best,n:sc.perfect+sc.good+sc.approx,miss:sc.miss,extra:sc.extra,quit:!fell&&!gm.ended};
  S.hist=S.result.quit||!S.api.history?null:S.api.history();
  S.coach=S.result.quit||!S.api.coach?null:S.api.coach();
  /* playlist : le chant suivant part tout seul après quelques secondes (n'importe quel bouton du menu l'annule) */
  if(pn&&pn.next&&!pn.last&&!S.result.quit&&!S.result.fell)S.autoNext=performance.now()+AUTO_NEXT*1000;
  /* chant de mes enregistrements : l'Esprit propose d'expliquer */
  else if(!S.result.quit&&S.api.canExplain&&S.api.canExplain())S.focus='explain';
  for(const n of S.notes.values()){n.visible=false;S.pool.push(n);}S.notes.clear();
}
/* Après une partie : la courbe des dernières parties sur ce chant, au-dessus de la batterie */
/* le texte du coach, coupé en lignes courtes (le panneau ne revient pas à la ligne tout seul) */
const CO_VR={bien:['Réussi','#7BE3A6'],travail:['À travailler','#F2BB4A'],progres:['Progrès','#8EC5FF'],batt:['Vraie batterie','#FFB27A'],ensuite:['Ensuite','#C9D1DC'],info:['','#C9D1DC']};
function coWrap(t,n){const out=[];let cur='';for(const w of t.split(' ')){if(cur&&(cur+' '+w).length>n){out.push(cur);cur=w;}else cur=cur?cur+' '+w:w;}if(cur)out.push(cur);return out;}
function coachLines(co){
  const L=[{t:'Mon coach',size:4.2,weight:800}];
  for(const l of co){
    const [lab,col]=CO_VR[l.k]||CO_VR.info;
    coWrap(lab?lab+' : '+l.t.charAt(0).toLowerCase()+l.t.slice(1):l.t,54).forEach((t,i)=>L.push({t,size:3,color:col,weight:i?600:700}));
  }
  return L.slice(0,11);
}
function histLines(h){
  const n=h.length,last=h[n-1].pct,best=Math.max(...h.map(x=>x.pct));
  const lines=[{t:'Tes progrès sur ce chant',size:4.2,weight:800}];
  if(n<2)lines.push({t:'Première partie notée : rejoue-le pour voir ta courbe',size:3.2,color:'#97A1B2'});
  else{
    const d=last-h[n-2].pct,k=Math.min(3,n>>1),avg=a=>a.reduce((s,x)=>s+x.pct,0)/a.length,trend=Math.round(avg(h.slice(-k))-avg(h.slice(0,k)));
    lines.push({t:(d>0?'+'+d+' %':d<0?d+' %':'pareil')+' depuis la dernière fois  ·  record '+best+' %'+(n>=4?'  ·  '+(trend>0?'+':'')+trend+' % sur '+n+' parties':''),size:3.2,color:d>=0?'#7BE3A6':'#F2BB4A',weight:700});
  }
  return lines;
}

function draw(t){
  const {api,pads}=S,gm=api.gm,on=gm.on&&gm.chart;
  const now=on?api.now():0,lead=on?Math.max(1.5,3.2*60/gm.curBpm)*(AHEAD_K[S.ahead]||1):2;
  /* anticipation : le pad dont la prochaine note arrive dans moins d'une seconde s'allume doucement avant elle */
  const near={};
  if(on&&S.ahead!=='normale'){
    const ns=gm.chart.notes;
    for(let i=Math.max(0,gm.nextMiss-1);i<ns.length;i++){const nt=ns[i],dt=nt.t-now;if(dt>0.9)break;if(nt.done||nt.auto||nt.light&&!gm.watch||dt<-0.05)continue;if(near[nt.lane]==null||dt<near[nt.lane])near[nt.lane]=dt;}
  }
  /* les pads s'allument quand on les frappe */
  for(const p of pads){
    let a=(performance.now()-(p.hitT||-1e9))/1000;
    if(on&&gm.flash[p.P.lane]!=null)a=Math.min(a,now-gm.flash[p.P.lane]);
    const used=!on||S.lanes==='tous'||S.active.has(p.P.lane);
    const nr=near[p.P.lane],pre=nr!=null&&nr<0.9?0.7*(1-Math.max(0,nr)/0.9):0;
    p.padMat.emissiveIntensity=(used?0.14:0.04)+(a<0.15?0.9*(1-a/0.15):0)+pre;
    p.lane.visible=(!!on||S.sub==='fen')&&used; /* au réglage de l'horizon, on voit les couloirs */
    p.lab.mesh.material.opacity=used?1:0.35;
    if(p.rimMat)p.rimMat.opacity=used?1:0.3;
  }
  hzMark();
  /* les notes */
  const seen=new Set();
  if(on){
    for(const nt of gm.chart.notes){
      const dt=nt.t-now;
      if(dt>lead)break;
      if(dt<-0.3)continue;
      if(nt.done&&nt.res!=='miss'||nt.light&&!gm.watch)continue;
      if(gm.chart.read&&nt.res!=='miss')continue; /* leçon de lecture : on lit les mots, les notes ne tombent pas */
      const p=pads[nt.lane];if(!p)continue;
      const m=gemFor(nt,p);seen.add(nt);
      const d=Math.max(-0.25,dt/lead)*laneLen(p);
      m.position.copy(p.base).addScaledVector(p.dir,d);
      m.material=nt.res==='miss'?S.missMat:nt.auto?S.autoMat:S.mats[nt.id]||S.mats.tss;
      m.scale.setScalar((dt<0?1:1+0.25*(1-Math.min(1,dt/0.2)))*laneK(dt/lead));
    }
  }
  for(const [nt,m] of S.notes){if(!seen.has(nt)){m.visible=false;S.notes.delete(nt);S.pool.push(m);}}
  exoGuide(now,!!on&&!S.paused);
  /* les temps, en fines barres sur chaque couloir utilisé */
  let k=0;
  if(on){
    for(const b of gm.count.concat(gm.chart.beats)){
      const dt=b.t-now;if(dt<0||dt>lead)continue;
      for(const p of pads){
        if(!(S.lanes==='tous'||S.active.has(p.P.lane))||k>=S.ticks.length)continue;
        const m=S.ticks[k++];m.visible=true;
        m.position.copy(p.base).addScaledVector(p.dir,dt/lead*laneLen(p));
        m.scale.set((p.P.kick?KICK_W:p.P.r*1.4)*laneK(dt/lead),b.accent?2.5:1,1);
        m.quaternion.copy(p.lane.quaternion);
      }
    }
  }
  for(;k<S.ticks.length;k++)S.ticks[k].visible=false;
  /* Écoute puis rejoue : pendant l'écoute, chaque coup de la batterie allume son pad */
  if(on&&gm.chart&&gm.chart.kind==='echo'){
    const bk=gm.chart.backing;
    if(S.ebc!==gm.chart||(S.ebi>0&&bk[S.ebi-1].t>now+0.05)){S.ebc=gm.chart;S.ebi=0;while(S.ebi<bk.length&&bk[S.ebi].t<now-0.05)S.ebi++;}
    while(S.ebi<bk.length&&bk[S.ebi].t<=now){
      const x=bk[S.ebi++],id=x.id==='tchaa'?'tss':x.id,p=pads.find(q=>q.P.id===id);
      if(p&&(p.P.kick||S.active.has(p.P.lane))){p.hitT=performance.now();S.echoFlashes=(S.echoFlashes||0)+1;}
    }
  }
  {const ec2=on&&gm.chart&&gm.chart.kind==='echo'?api.echoNow():null;
   updateGhost(now,gm.watch||S.ghostMode==='avec'?!!on&&!S.paused:!!ec2&&ec2.phase==='listen'&&S.ghostMode==='ecoute');}
  /* éclats : un anneau qui grandit autour du pad touché */
  const bursts=on?gm.bursts.filter(b=>now-b.t>=0&&now-b.t<0.3):[];
  S.rings.forEach((r,i)=>{
    const b=bursts[i];r.visible=!!b;if(!b)return;
    const p=pads[b.lane],a=(now-b.t)/0.3;
    r.position.copy(p.g.position);
    if(p.P.kick){r.position.z+=0.2;r.rotation.set(0,0,0);}else{r.position.add(_rn.set(0,0.03,0).applyQuaternion(p.g.quaternion));r.quaternion.copy(p.g.quaternion).multiply(_rq);}
    r.scale.setScalar(p.P.r*(1+0.6*a)*(p.P.kick?WAVE_K[S.wave]||1:1));r.material.color.set(COL[b.id]||'#fff');r.material.opacity=1-a;
  });
  /* mots : Parfait, Bien, Raté… au-dessus du pad */
  const pops=on&&S.jeux.popAt!=='cache'?gm.pops.filter(x=>now-x.t>=0&&now-x.t<0.7&&pads[x.lane]):[];
  S.pops.forEach((m,i)=>{
    const x=pops[pops.length-1-i];m.visible=!!x;if(!x)return;
    const p=pads[x.lane],a=(now-x.t)/0.7;
    m.material.map=popTexture(x.txt,x.kind,popSub(x.sub));m.material.opacity=1-a*a;
    if(S.jeux.popAt==='haut'){m.position.copy(S.hud.mesh.position);m.position.y+=0.25+0.05*a;return;}
    m.position.copy(p.g.position);m.position.y+=(p.P.kick?p.P.r+0.12:0.16)+0.08*a;
    if(p.P.kick)m.position.z+=0.2;
  });
  /* score et jauge */
  S.hud.mesh.visible=!!on&&!S.paused;
  /* Écrit sans tempo : la suite au-dessus de la batterie, le mot à jouer entre crochets */
  if(!on&&S.ecFree){
    const e=api.ecNow&&api.ecNow();
    if(e){S.hud.mesh.visible=true;
      const L=[{t:e.line||'—',size:5,weight:800,color:'#F2BB4A'},{t:e.msg||'Joue le mot entre crochets, à ton rythme',size:3.2,color:e.done?'#7BE3A6':'#97A1B2'},{t:(S.preview?'Clic sur ☰ Menu':'☰ Menu (gâchette)')+' : changer de suite ou de rythme',size:2.8,color:'#5A6372'}];
      S.hudText=L.map(l=>l.t).join(' | ');drawPanel(S.hud,L);}
  }
  /* après une partie : le panneau des progrès, à droite du menu, tourné comme lui */
  const hist=!on&&S.result&&S.hist&&S.hist.length&&S.menu.mesh.visible?S.hist:null;
  S.histP.mesh.visible=!!hist;
  if(hist){
    const m=S.menu.mesh,L=histLines(hist);S.histText=L.map(l=>l.t).join(' | ');
    drawPanel(S.histP,L,{spark:hist.map(x=>x.pct)});
    S.histP.mesh.quaternion.copy(m.quaternion);S.histP.mesh.scale.copy(m.scale);
    S.histP.mesh.position.set(MW/200+0.47,0,0).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position);
  }
  /* Mon coach : sous les progrès, ce qui était bien, le point à travailler, la suite */
  const co=!on&&S.result&&S.coach&&S.coach.length&&S.menu.mesh.visible?S.coach:null;
  S.coP.mesh.visible=!!co;
  if(co){
    const m=S.menu.mesh,L=coachLines(co);S.coText=L.map(l=>l.t).join(' | ');
    drawPanel(S.coP,L);
    S.coP.mesh.quaternion.copy(m.quaternion);S.coP.mesh.scale.copy(m.scale);
    S.coP.mesh.position.set(MW/200+0.47,hist?-0.4:0,0).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position);
  }
  if(on){
    const sc=gm.sc,mult=Math.min(4,1+Math.floor(sc.streak/8));
    /* multiplicateur gagné : bannière + double vibration ; série d'au moins 8 perdue : bannière rouge */
    if(S.lastMult!=null&&mult>S.lastMult)banner('×'+mult+' !','ok',true);
    else if((S.lastStreak||0)>=8&&sc.streak===0)banner('Série perdue','bad',false);
    S.lastMult=mult;S.lastStreak=sc.streak;
    const prog=gm.loop||!gm.chart.dur?'':Math.max(0,Math.min(100,Math.round(now/gm.chart.dur*100)))+' % du chant';
    const ffi=api.ff&&api.ff();
    const l2=[sc.streak>1?'Série de '+sc.streak:'',prog,ffi?(S.preview?'N':'A/X')+' : avancer ⏭ ('+ffi.sec+' s)':''].filter(Boolean).join('  ·  ')||(S.preview?'P : pause':'B/Y : pause');
    const lines=[{t:sc.pts+' points'+(mult>1?'  ×'+mult:''),size:6,weight:800},{t:l2,size:3.6,color:'#97A1B2'}];
    if(now<gm.firstT-0.2)lines[1]={t:'Prépare-toi…',size:3.6,color:'#F2BB4A'};
    {const rc=api.race&&api.race(now);if(rc)lines.splice(1,0,{t:rc.txt,size:4,weight:800,color:rc.kind==='up'?'#7BE3A6':rc.kind==='down'?'#F2A65A':'#D5DBE5'});}
    const ec=api.echoNow&&api.echoNow();
    if(ec){
      const t=ec.phase==='listen'?'Écoute…  (regarde les pads)':ec.phase==='count'?'Prêt ?':ec.phase==='play'?'À toi !':'Passage suivant…';
      lines.splice(1,0,{t:t+(ec.i?'  ·  '+ec.i+'/'+ec.of:''),size:4.4,color:ec.phase==='play'?'#7BE3A6':'#F2BB4A',weight:800});
      S.echoPhase=ec.phase;
    }
    {const bm=api.bars&&api.bars();if(bm&&bm.ab)lines[1]={t:'Boucle mesures '+(bm.ab.i+1)+'–'+bm.ab.j+'  ·  tour '+(bm.ab.laps+1)+'  ·  pause : finir la boucle',size:3.6,color:'#7BE3A6'};}
    const duo=api.mainsNow&&api.mainsNow();
    if(duo)lines.splice(1,0,{t:'Gauche '+duo.l+'  ·  Droite '+duo.r,size:4.4,color:'#7BE3A6',weight:800});
    const say=api.exoNow&&api.exoNow();
    if(say)lines.splice(1,0,{t:say,size:4.4,color:'#F2BB4A',weight:800});
    const wn=api.watchNow&&api.watchNow();
    if(wn){lines[0]={t:wn.kind==='regarder'?'L\'Esprit joue':'L\'Esprit explique  ·  '+(wn.i+1)+'/'+wn.n+(wn.pass?'  ·  sa version':'  ·  ton enregistrement'),size:5,weight:800,color:'#7BE3A6'};
      lines[1]={t:wn.kind==='regarder'?[prog,'regarde ses mains'].filter(Boolean).join('  ·  '):wn.title+'  ·  regarde ses mains',size:3.6,color:'#97A1B2'};lines.length=2;}
    /* leçon du parcours : 3 cœurs, la barre d'avancement, et un mot à chaque mesure (en place, tôt, tard, oubliée) */
    const les=pcLesson(gm,now,sc,lines,prog);
    S.hudText=lines.map(l=>l.t).join(' | ');
    drawPanel(S.hud,lines,les?{bar:les.prog,barColor:'#8D9CFF'}:{bar:gm.loop||gm.watch||api.noFail()?null:gm.gauge});
  }
  {const a=(performance.now()-S.bannerT)/900;S.banner.visible=!!on&&a>=0&&a<1;
   if(S.banner.visible){S.banner.position.copy(S.hud.mesh.position);S.banner.position.y+=0.2+0.05*a;S.banner.material.opacity=1-a*a;S.banner.scale.setScalar(1+0.25*Math.min(1,a*4));}}
  if(!on){S.lastMult=null;S.lastStreak=0;if(S.pcL)S.pcLast=S.pcL;S.pcL=null;}
  /* l'Esprit explique : ce qu'il fallait jouer, au-dessus du score */
  {const wn=on&&!S.paused&&api.watchNow&&api.watchNow(),L=wn&&wn.lines?wn.lines:null;S.espP.mesh.visible=!!L;S.espText=L?wn.title+' | '+L.join(' | '):'';
   if(L){if(wn.cmp)drawCmp(S.espP,wn);else drawPanel(S.espP,[{t:wn.title,size:4.6,weight:800,color:'#F2BB4A'},...L.map(t=>({t,size:3.8}))]);
     S.espP.mesh.position.copy(S.hud.mesh.position);S.espP.mesh.position.y+=0.6;S.espP.mesh.quaternion.copy(S.hud.mesh.quaternion);}}
  /* menu : hors partie, ou en pause */
  /* playlist : après le délai, le chant suivant démarre seul */
  if(S.autoNext&&!on&&!S.busy&&performance.now()>=S.autoNext){
    S.autoNext=0;
    if(S.result&&!S.result.quit&&S.api.plGo&&S.api.plGo()){S.result=null;S.msg='';start(S.kind);}
  }
  const mode=S.spin?null:menuMode();
  S.menu.mesh.visible=!!mode;
  if(mode){
    drawMenu(mode);
    /* en pause, le menu vient devant les couloirs ; masqué, il descend au bas du champ */
    /* le menu revient en face à chaque fois qu'il réapparaît (fin de chant, pause, Menu) ou change d'écran ;
       il ne reste où le joueur l'a posé que d'un écran de réglage à l'autre */
    if(S.menuMode!==mode){
      const sub=m=>!!m&&m!=='pause'&&m!=='mini',keep=S.menuMoved&&sub(S.menuMode)&&sub(mode);
      S.menuMode=mode;if(!keep){S.menuMoved=false;menuDefault();}
    }
  }else S.menuMode=null;
}

/* Le menu dans le casque, en trois formes :
   - « main » (hors partie) : chant, nombre de notes, tolérance, tempo, grosse caisse, ralentir,
     angle des baguettes, hauteur de la batterie, puis Jouer, Masquer, Quitter ;
   - « mini » : le menu masqué, réduit à un bouton, pour jouer librement sur la batterie ;
   - « pause » (en partie, après B/Y) : Reprendre, Recommencer, Menu.
   On vise avec la manette et on appuie sur la gâchette, ou on se déplace au stick et on valide avec A/X ;
   en aperçu, souris ou clavier. Tout est dessiné sur un canvas : chaque bouton garde son rectangle (en cm). */
const MW=124,MH=120;
/* boutons qui défilent tout seuls quand on reste appuyé dessus */
const REPEAT=/^(src[-+]|plprev|plnext|qup|qdn|bpm[-+]|ex[-+]|ec[-+])$/;
const KEYROWS=['1234567890','AZERTYUIOP','QSDFGHJKLM'];
const qFold=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const KICKS={gachette:'Gâchette',auto:'Automatique',tete:'Hoche la tête'};
const KICK_HINT={gachette:'Gâchette d\'une main (ou la pédale MIDI)',auto:'La grosse caisse joue toute seule : tu la vois arriver, sans pénalité si tu ne la joues pas',tete:'Un petit coup de tête vers le bas = grosse caisse'};
function menuMode(){const gm=S.api.gm;return gm.on?(S.paused?'pause':null):S.mini?'mini':S.sub||'main';}
function subBack(){if(S.sub==='seance'){S.sub=false;S.result=null;S.api.ssLeave&&S.api.ssLeave();S.focus='ssmenu';return;}if(S.sub==='parcours'||S.sub==='pcend'){S.sub=false;S.pcE=null;S.result=null;S.api.pcLeave&&S.api.pcLeave();S.focus='pcmenu';return;}if(S.sub==='vraie'){const cal=S.cal2;S.cal2=null;const fr=S.vraieFrom;S.vraieFrom=null;S.sub=fr||'kit';S.focus=fr?'kitgo':'vraiemenu';if(fr)ssData();S.msg='';if(cal&&Object.keys(cal).length){applyLayout();replace();}return;}if(S.sub==='decor'){S.sub='kit';S.focus='decormenu';return;}if(S.sub==='place'){for(const st of S.sticks)dropPad(st,false);S.lift=null;S.sub='kit';S.focus='placemenu';S.msg='';return;}if(S.sub==='fen'){S.sub='aff';S.focus='fenmenu';S.msg='';S.menuMoved=false;menuDefault();return;}S.focus=S.sub==='chants'?'chantsmenu':S.sub==='mains'?'mainsmenu':S.sub==='exo'?'exomenu':S.sub==='ecrit'?'ecritmenu':S.sub==='spin'?'spinmenu':S.sub==='aff'?'affmenu':'kitmenu';S.sub=false;}
function menuItems(mode){
  const {api}=S,it=[];
  if(mode==='mini'){it.push({id:'open',x:MW/2-16,y:MH-14,w:32,h:10,txt:'☰ Menu',big:true});return it;}
  if(mode==='pause'){
    it.push({id:'resume',x:20,y:29,w:MW-40,h:12,txt:'Reprendre',big:true});
    it.push({id:'restart',x:20,y:44,w:(MW-44)/2,h:9,txt:'Recommencer'});
    it.push({id:'menu',x:24+(MW-44)/2,y:44,w:(MW-44)/2,h:9,txt:'Arrêter (menu)'});
    /* travailler un passage : reculer, avancer, boucler sur 4 mesures */
    const pnp=api.plNow&&api.plNow();
    if(pnp){
      it.push({id:'plprev',x:20,y:68,w:(MW-44)/2,h:9,txt:'‹ Chant précédent',dim:!pnp.prev});
      it.push({id:'plnext',x:24+(MW-44)/2,y:68,w:(MW-44)/2,h:9,txt:'Chant suivant ›',dim:!pnp.next});
    }
    const bm=api.bars&&api.bars();
    if(bm){
      const w=(MW-44)/3;
      it.push({id:'bar-',x:20,y:56,w:w,h:9,txt:'« 4 mesures'});
      it.push({id:'loop4',x:22+w,y:56,w:w,h:9,txt:bm.ab?'Fin de boucle':'↺ Boucle 4',on:!!bm.ab});
      it.push({id:'bar+',x:24+2*w,y:56,w:w,h:9,txt:'4 mesures »'});
    }
    return it;
  }
  if(mode==='parcours')return pcItems();
  if(mode==='pcend')return pcEndItems();
  if(mode==='seance')return ssItems();
  const o=api.opts(),src=api.sources(),i=Math.max(0,src.findIndex(x=>x.id===o.rh));
  const cur=src[i]||{label:'—'};
  const H=6.6;
  const row=(y,lab)=>it.push({t:'lab',x:5,y,w:24,h:H,txt:lab});
  const seg=(y,key,opts,val)=>{const ks=Object.keys(opts),w=(MW-35)/ks.length;ks.forEach((k,j)=>it.push({id:key+':'+k,x:30+j*w,y,w:w-1.5,h:H,txt:opts[k],on:k===val}));};
  /* plus de 6 choix (sons et styles gagnés) : ‹ précédent · le choix · suivant › */
  const segN=(y,key,opts,val)=>{const ks=Object.keys(opts);if(ks.length<=6){seg(y,key,opts,val);return;}
    const i=Math.max(0,ks.indexOf(val)),n=ks.length,w=MW-35;
    it.push({id:key+':'+ks[(i+n-1)%n],x:30,y,w:12,h:H,txt:'‹'});
    it.push({id:key+':'+ks[i],x:43,y,w:w-27,h:H,txt:opts[ks[i]]+'  ('+(i+1)+'/'+n+')',on:true});
    it.push({id:key+':'+ks[(i+1)%n],x:30+w-12,y,w:12,h:H,txt:'›'});};
  const pm=(y,x,w,key,val)=>{it.push({id:key+'-',x,y,w:9,h:H,txt:'−'});it.push({t:'val',x:x+9.5,y,w:w-19,h:H,txt:val});it.push({id:key+'+',x:x+w-9,y,w:9,h:H,txt:'+'});};
  if(mode==='mains'){
    const m=api.mainsOpts(),N={1:'1',2:'2',3:'3',4:'4'};
    row(20,'Main gauche');seg(20,'ml',N,String(m.l));
    row(28,'Main droite');seg(28,'mr',N,String(m.r));
    row(36,'Tempo');pm(36,30,MW-35,'bpm',o.bpm+' BPM');
    row(44,'Enchaîner');
    it.push({id:'mchain',x:30,y:44,w:MW-35,h:H,txt:m.chain?'Oui : les 16 duos, de 1 contre 1 à 4 contre 4':'Non : un seul duo, 8 mesures',on:m.chain});
    it.push({t:'val',x:5,y:53,w:MW-10,h:H,txt:m.chain?'Deux mesures par duo · le duo en cours s\'affiche au-dessus de la batterie':'Gauche : '+m.l+' coup'+(m.l>1?'s':'')+' par temps (pad de gauche) · Droite : '+m.r+' coup'+(m.r>1?'s':'')+' par temps (pad de droite)'});
    it.push({id:'mplay',x:30,y:63,w:MW-60,h:10,txt:S.busy?'Chargement…':'Jouer les mains',big:true});
    it.push({id:'back',x:MW-28,y:63,w:23,h:10,txt:'‹ Retour'});
    return it;
  }
  if(mode==='exo'){
    const e=api.exoOpts();
    row(20,'Exercice');
    it.push({id:'ex-',x:30,y:20,w:8,h:H,txt:'◀'});
    it.push({t:'val',x:39.5,y:20,w:MW-56,h:H,txt:e.label+'  ('+(e.i+1)+'/'+e.n+')'});
    it.push({id:'ex+',x:MW-14,y:20,w:8,h:H,txt:'▶'});
    /* exercice de tempo : la consigne et la progression (tempo, objectif, réussites) ; le tempo suit la progression */
    if(e.prog){it.push({t:'tip',x:5,y:28,w:MW-10,h:20,txt:e.prog});row(51,'Tempo');it.push({t:'val',x:30,y:51,w:MW-35,h:H,txt:'Réglé par ta progression (3 réussites à 85 % = +5 BPM)'});}
    /* la consigne, en mots : une ligne par mesure (trois au plus) */
    else e.lines.slice(0,3).forEach((l,j)=>it.push({t:'say',x:5,y:28+j*6,w:MW-10,h:5.5,txt:(e.lines.length>1?(j+1)+'.  ':'')+l}));
    if(e.ind){
      const hw=(MW-14)/2;
      [['g','Gauche',5],['d','Droite',9+hw]].forEach(([t,lab,x])=>{
        it.push({id:'i'+t+'-',x,y:40,w:9,h:H,txt:'−'});
        it.push({t:'val',x:x+9.5,y:40,w:hw-19,h:H,txt:lab+' : '+e.ind[t]+' pads'});
        it.push({id:'i'+t+'+',x:x+hw-9,y:40,w:9,h:H,txt:'+'});});
    }
    if(e.lines.length>3&&!e.prog)it.push({t:'val',x:5,y:46,w:MW-10,h:4,txt:'… et '+(e.lines.length-3)+' mesure(s) de plus'});
    if(!e.prog){row(51,'Tempo');pm(51,30,(MW-37)/2,'bpm',o.bpm+' BPM');
    const R={2:'2 fois',4:'4 fois',8:'8 fois'},x0=32+(MW-37)/2,w=((MW-37)/2)/3;Object.keys(R).forEach((k,j)=>it.push({id:'rep:'+k,x:x0+j*w,y:51,w:w-1,h:H,txt:R[k],on:k===String(e.rep)}));}
    if(e.rand)it.push({id:'exnew',x:5,y:63,w:23,h:10,txt:'Autre'});
    it.push({id:'explay',x:30,y:63,w:MW-60,h:10,txt:S.busy?'Chargement…':'Jouer l\'exercice',big:true});
    it.push({id:'back',x:MW-28,y:63,w:23,h:10,txt:'‹ Retour'});
    return it;
  }
  if(mode==='ecrit'){
    const e=api.ecOpts();
    row(20,'Suite');
    it.push({id:'ec-',x:30,y:20,w:8,h:H,txt:'◀'});
    it.push({t:'val',x:39.5,y:20,w:MW-56,h:H,txt:e.label+'  ('+(e.i+1)+'/'+e.n+')'});
    it.push({id:'ec+',x:MW-14,y:20,w:8,h:H,txt:'▶'});
    /* la suite, une ligne par mesure (trois au plus) */
    e.lines.slice(0,3).forEach((l,j)=>it.push({t:'say',x:5,y:28+j*6,w:MW-10,h:5.5,txt:(e.lines.length>1?(j+1)+'.  ':'')+l}));
    if(e.lines.length>3)it.push({t:'val',x:5,y:46,w:MW-10,h:4,txt:'… et '+(e.lines.length-3)+' mesure(s) de plus'});
    row(51,'Rythme');seg(51,'ecrh',{libre:'Sans tempo : à mon rythme',tempo:'Au tempo : les notes tombent'},e.rh);
    if(e.rh==='tempo'){
      row(59,'Tempo');pm(59,30,(MW-37)/2,'bpm',o.bpm+' BPM');
      const R={1:'1 fois',2:'2 fois',4:'4 fois'},x0=32+(MW-37)/2,w=((MW-37)/2)/3;Object.keys(R).forEach((k,j)=>it.push({id:'ecrep:'+k,x:x0+j*w,y:59,w:w-1,h:H,txt:R[k],on:k===String(e.rep)}));
    }else it.push({t:'val',x:30,y:59,w:MW-35,h:H,txt:'Seul l\'ordre compte · l\'appli mesure ton tempo'});
    it.push({id:'ecplay',x:30,y:68,w:MW-60,h:10,txt:S.busy?'Chargement…':'Jouer la suite',big:true});
    it.push({id:'back',x:MW-28,y:68,w:23,h:10,txt:'‹ Retour'});
    return it;
  }
  if(mode==='chants'){
    const q=S.q||'',ws=qFold(q).split(/\s+/).filter(Boolean),src=api.sources();
    const L=src.filter(x=>ws.every(w=>qFold(x.label).includes(w)));
    S.qList=L;S.qOff=Math.max(0,Math.min(S.qOff||0,Math.max(0,L.length-5)));
    it.push({t:'say',x:5,y:17,w:MW-10,h:6.5,txt:'Recherche : '+q+(Math.floor(performance.now()/500)%2?' ':'▏')});
    const kw=(MW-10)/10;
    KEYROWS.forEach((r,j)=>[...r].forEach((c,k)=>it.push({id:'k:'+c,x:5+k*kw,y:25+j*7.5,w:kw-1,h:6.5,txt:c})));
    [...'WXCVBN'].forEach((c,k)=>it.push({id:'k:'+c,x:5+k*kw,y:47.5,w:kw-1,h:6.5,txt:c}));
    it.push({id:'k: ',x:5+6*kw,y:47.5,w:2*kw-1,h:6.5,txt:'Espace'});
    it.push({id:'kdel',x:5+8*kw,y:47.5,w:kw-1,h:6.5,txt:'⌫'});
    it.push({id:'kclr',x:5+9*kw,y:47.5,w:kw-1,h:6.5,txt:'Vider'});
    for(let r=0;r<5;r++){const x=L[S.qOff+r];if(x)it.push({id:'q:'+(S.qOff+r),x:5,y:56+r*7,w:MW-26,h:6.2,txt:x.label,on:x.id===api.opts().rh});}
    it.push({id:'qup',x:MW-19,y:56,w:14,h:16,txt:'▲'});
    it.push({id:'qdn',x:MW-19,y:74,w:14,h:16,txt:'▼'});
    it.push({id:'back',x:30,y:93,w:MW-60,h:9,txt:'‹ Retour',big:true});
    return it;
  }
  if(mode==='spin'){
    [['spinthumb','Thumb Around'],['spinrev','Reverse Thumb Around'],['spintwirl','Entre les doigts'],['spinmoul','Moulinet'],
     ['spinreb','Rebond (main ouverte, puis doigts)'],['spinprise','Ma prise (pour les mains du jeu)'],['spinstart','Pratique libre']].forEach(([id,txt],i)=>
      it.push({id,x:30,y:15+i*7,w:MW-60,h:6,txt,big:id!=='spinstart'}));
    it.push({id:'back',x:30,y:65,w:MW-60,h:8,txt:'‹ Retour'});
    return it;
  }
  if(mode==='aff'){
    const sp=6.65;let ry=15.5;const nr=()=>{const y=ry;ry+=sp;return y;};
    {let y=nr();row(y,'Mots');seg(y,'words',{oui:'Oui',non:'Non'},S.jeux.words);
     y=nr();row(y,'Verdicts');seg(y,'popAt',{pads:'Sur les pads',haut:'En haut',cache:'Cachés'},S.jeux.popAt);
     /* les effets de réussite et d'échec : ils ne changent ni la tolérance ni le niveau de notes */
     y=nr();row(y,'Public');seg(y,'ambi',{rien:'Non',sons:'Applaudit et soupire'},o.ambi==='sons'?'sons':'rien');
     y=nr();row(y,'Musique');seg(y,'mixOn',{non:'Volume fixe',oui:'Plus forte si je joue bien'},o.mixOn?'oui':'non');
     y=nr();row(y,'Si ça coince');seg(y,'thin',{non:'Toutes les notes',oui:'Moins de notes'},o.thin?'oui':'non');
     y=nr();row(y,'Quand alléger');seg(y,'thinSens',{tot:'Vite',normal:'Normal',tard:'Tard'},o.thinSens);
     y=nr();row(y,'Jusqu\'où');seg(y,'thinMax',{1:'Un peu',2:'Moyen',3:'Beaucoup'},String(o.thinMax));
     y=nr();row(y,'Coup à côté');seg(y,'missSnd',o.missSnds,o.missSnd);
     y=nr();row(y,'Couloirs');seg(y,'lanes',LANES,S.lanes);
     y=nr();row(y,'Départ des notes');seg(y,'depart',DEPARTS,S.depart);
     y=nr();row(y,'Onde pieds');seg(y,'wave',WAVES,S.wave);
     y=nr();row(y,'Anticipation');seg(y,'ahead',AHEADS,S.ahead);
     y=nr();row(y,'Ralentir');seg(y,'slowSens',{tot:'Vite',normal:'Normal',tard:'Tard'},o.slowSens);}
    it.push({id:'fenmenu',x:30,y:93,w:MW-60,h:7,txt:'Fenêtres et horizon ›'});
    it.push({id:'back',x:30,y:102,w:MW-60,h:9,txt:'‹ Retour',big:true});
    it.push({t:'say',x:5,y:112,w:MW-10,h:6,txt:'Ces effets marchent aussi en tolérance « Sans échec ».'});
    return it;
  }
  if(mode==='fen'){
    it.push({t:'say',x:5,y:14,w:MW-10,h:6,txt:'Avant de jouer : déplace les fenêtres et le point d\'horizon. Pendant l\'exercice, tout est verrouillé.'});
    const cm=v=>Math.round(v*100);
    row(24,'Fenêtres');row(32,'Côté');pm(32,30,MW-35,'fx',(S.frameX>0?'+':'')+cm(S.frameX)+' cm');
    row(40,'Haut');pm(40,30,MW-35,'fy',(S.frameY>0?'+':'')+cm(S.frameY)+' cm');
    row(49,'Point de fuite');it.push({t:'say',x:30,y:46,w:MW-35,h:5,txt:'Ou serre une poignée et bouge la main : la boule jaune suit.'});
    row(56,'Haut');pm(56,30,MW-35,'hzup',hzCm(S.hzUp));
    row(63,'Loin');pm(63,30,MW-35,'hzfar',hzCm(S.hzFar));
    row(70,'Côté');pm(70,30,MW-35,'hzside',hzCm(S.hzSide));
    {const w=(MW-35)/2;it.push({id:'resetfen',x:30,y:78,w:w-1.5,h:H,txt:'Fenêtres d\'origine'});
     it.push({id:'resethor',x:30+w,y:78,w:w-1.5,h:H,txt:'Point d\'origine'});}
    it.push({id:'back',x:30,y:89,w:MW-60,h:10,txt:'Terminé',big:true});
    return it;
  }
  if(mode==='decor'){
    const ks=Object.keys(DECORS),w=(MW-15)/2;
    ks.forEach((k,j)=>it.push({id:'decor:'+k,x:5+(j%2)*(w+5),y:19+Math.floor(j/2)*10,w,h:8.5,txt:DECORS[k],on:k===S.decor,big:true}));
    const y=19+Math.ceil(ks.length/2)*10;
    it.push({t:'say',x:5,y,w:MW-10,h:6,txt:(SALLES[S.decor]?SALLES[S.decor].say:DECOR_SAY[S.decor])||''});
    it.push({id:'back',x:30,y:y+10,w:MW-60,h:9,txt:'‹ Retour',big:true});
    return it;
  }
  if(mode==='vraie'){
    ['Pose les manettes. Du bout de l\'index, tape chaque pad de ta batterie (doucement suffit).',
     'Le pad virtuel saute à sa vraie place. 2 ou 3 coups autour du centre : il s\'affine.',
     'Obligatoires : caisse claire et tom basse (ils servent à recaler). Grosse caisse : rien à faire.'].forEach((l,j)=>it.push({t:'say',x:5,y:19+j*7,w:MW-10,h:6,txt:l}));
    const C=S.cal2||{},ids=Object.keys(C);
    it.push({t:'val',x:5,y:41,w:MW-10,h:6,txt:ids.length?'Tapés : '+ids.map(id=>api.word(id)+(C[id].n>1?' ×'+C[id].n:'')+' ✓').join(' · '):'Aucun pad tapé pour l\'instant'});
    {const w=(MW-35)/2;row(50,'Calage');
     it.push({id:'vnew',x:30,y:50,w:w-1.5,h:H,txt:'Recommencer'});
     it.push({id:'vfin',x:30+w,y:50,w:w-1.5,h:H,txt:'Terminer et garder',dim:!(C.tchak&&C.toum)});}
    if(loadVraie()){row(58,'Jouer sur');seg(58,'vuse',{oui:'Ma vraie batterie',non:'Batterie virtuelle'},realOn()?'oui':'non');
      row(66,'Recaler');it.push({id:'vanc',x:30,y:66,w:MW-35,h:H,txt:S.anchorAsk?'En attente : caisse claire, puis tom basse… (toucher = garder le dernier calage)':'Deux coups : caisse claire, puis tom basse',on:!!S.anchorAsk});}
    row(74,'Voir ma pièce');seg(74,'ar',ARS,loadPick(AR_KEY,ARS,'non'));
    if(!api.midiOk()){row(82,'Sans MIDI');seg(82,'vmic',{oui:'🎤 Micro',non:'Manettes'},api.micOn()?'oui':'non');}
    it.push({id:'back',x:30,y:api.midiOk()?84:90,w:MW-60,h:9,txt:'‹ Retour',big:true});
    return it;
  }
  if(mode==='place'){
    ['Un pad : serre la poignée la baguette dedans (ou vise-le de loin), bouge, lâche.',
     'En le tenant : tourne la main pour l\'incliner · stick haut / bas : taille · stick enfoncé : à plat.',
     'Toute la batterie : serre les deux poignées, puis avance, monte ou tourne les mains.',
     'Frappe les pads pour essayer. Tout est gardé.'].forEach((l,j)=>it.push({t:'say',x:5,y:19+j*7,w:MW-10,h:6,txt:l}));
    row(50,'Hauteur, recul');
    pm(50,30,(MW-37)/2,'haut',(S.hOff>0?'+':'')+Math.round(S.hOff*100)+' cm');
    pm(50,32+(MW-37)/2,(MW-37)/2,'dist',(S.dOff>0?'+':'')+Math.round(S.dOff*100)+' cm');
    {const w=(MW-35)/2;row(60,'Remettre');
     it.push({id:'resetpads',x:30,y:60,w:w-1.5,h:H,txt:'Pads d\'origine'});
     it.push({id:'resetkit',x:30+w,y:60,w:w-1.5,h:H,txt:'Batterie devant moi'});}
    /* les vraies valeurs du moment, quel que soit le moyen qui les a changées (mains, stick, boutons) */
    {const cm=v=>Math.round(v*100),deg=Math.round(((S.yOff||0)*180/Math.PI));
     it.push({t:'val',x:5,y:67.5,w:MW-10,h:6,txt:'Maintenant : hauteur '+(S.hOff>0?'+':'')+cm(S.hOff)+' cm · recul '+(S.dOff>0?'+':'')+cm(S.dOff)+' cm · côté '+(S.sOff>0?'+':'')+cm(S.sOff)+' cm · tournée '+(deg>0?'+':'')+deg+'°'});}
    it.push({id:'back',x:30,y:75,w:MW-60,h:10,txt:'Terminé',big:true});
    return it;
  }
  if(mode==='kit'){
    row(19,'Sons');segN(19,'sound',o.sounds,o.sound);
    row(26.5,'Style');segN(26.5,'style',stylesNow(),S.style);
    row(34,'Disposition');{const L={...LAYOUTS};if(!loadPerso())delete L.perso;seg(34,'lay',L,S.layout);}
    row(41.5,'Baguettes');pm(41.5,30,MW-35,'tilt','angle '+Math.round(S.tilt*180/Math.PI)+'°');
    row(49,'Placer');
    {const w=(MW-35)/2;it.push({id:'placemenu',x:30,y:49,w:w-1.5,h:H,txt:'Déplacer les pads ›'});
     it.push({id:'vraiemenu',x:30+w,y:49,w:w-1.5,h:H,txt:(realOn()?'✓ ':'')+'Ma vraie batterie ›',on:realOn()});}
    row(56.5,'Incliner');
    pm(56.5,30,(MW-37)/2,'pitch','avant '+Math.round(S.pitch*180/Math.PI)+'°');
    pm(56.5,32+(MW-37)/2,(MW-37)/2,'roll','côté '+(S.roll>0.005?'+':'')+Math.round(S.roll*180/Math.PI)+'°');
    row(64,'Décor');it.push({id:'decormenu',x:30,y:64,w:MW-35,h:H,txt:DECORS[S.decor]+' : changer de salle ›'});
    row(71.5,'Caler sur');
    {const w=(MW-35)/3;Object.keys(CALS).forEach((k,j)=>it.push({id:'cal:'+k,x:30+j*w,y:71.5,w:w-1.5,h:H,txt:CALS[k],on:k===S.cal}));
     it.push({id:'recal',x:30+2*w,y:71.5,w:w-1.5,h:H,txt:'Recaler'});}
    row(79,'Voir mes mains');seg(79,'hv',HANDVIS,S.handVis);
    it.push({id:'back',x:30,y:87,w:MW-60,h:9,txt:'‹ Retour',big:true});
    return it;
  }
  row(19,'Chant');
  const pn0=api.plNow&&api.plNow();
  it.push({id:'src-',x:30,y:19,w:8,h:H,txt:'◀'});
  it.push({t:'val',x:39.5,y:19,w:MW-72,h:H,txt:pn0?pn0.name+' · '+(pn0.i+1)+'/'+pn0.n+' : '+pn0.title:cur.label+'  ('+(i+1)+'/'+src.length+')'});
  it.push({id:'chantsmenu',x:MW-31,y:19,w:16.5,h:H,txt:'Chercher'});
  it.push({id:'src+',x:MW-14,y:19,w:8,h:H,txt:'▶'});
  row(27,'Notes');seg(27,'lvl',o.levels,o.lvl);
  row(35,'Tolérance');seg(35,'tol',o.tols,o.tol);
  row(43,'Tempo');
  if(o.songBpm)it.push({t:'val',x:30,y:43,w:MW-35,h:H,txt:'Tempo du chant : '+o.songBpm+' BPM'});
  else pm(43,30,MW-35,'bpm',o.bpm+' BPM');
  row(51,'Grosse caisse');
  {const ks=Object.keys(KICKS),w=(MW-35-24)/ks.length;ks.forEach((k,j)=>it.push({id:'kick:'+k,x:30+j*w,y:51,w:w-1.5,h:H,txt:KICKS[k],on:k===o.kick}));
   it.push({id:'hhfoot',x:MW-29,y:51,w:24,h:H,txt:(o.hhFoot?'✓ ':'+ ')+'Charley pied',on:!!o.hhFoot});}
  row(59,'Mode');
  {const gm2=S.ghostMode,B=[['slow',(o.slow?'✓ ':'')+'Ralentir',o.slow,16],['echo',(o.echo?'✓ ':'')+'Écoute+rejoue',!!o.echo,21],['myhands',(S.handVis==='oui'?'✓ ':'')+'Mes mains',S.handVis==='oui',16],
     ['ghost','Esprit : '+GHOST_MODES[gm2],gm2!=='non',gm2==='non'?36:23]];
   if(gm2!=='non')B.push(['ghostkick',(S.ghostKick?'✓ ':'')+'Pieds',S.ghostKick,13]);
   let x=30;B.forEach(([id,txt,on,w])=>{it.push({id,x,y:59,w:w-1.5,h:H,txt,on:!!on});x+=w;});}
  row(67,'Aller à');
  {let x=30;[['kitmenu','Batterie ›',15],['exomenu','Exercices ›',16],['ecritmenu','Écrit ›',12],['mainsmenu','Mains ›',12],['spinmenu','Spin ›',10],['affmenu','Effets ›',12]]
    .forEach(([id,txt,w])=>{it.push({id,x,y:67,w,h:H,txt});x+=w+1.5;});}
  it.push({id:'import',x:94,y:88,w:MW-100,h:8,txt:'+ Chants'});
  it.push({id:'play',x:30,y:76,w:22,h:10,txt:S.busy?'Chargement…':'Jouer',big:true});
  const pn=api.plNow&&api.plNow();
  it.push({id:'rec',x:54,y:76,w:20,h:10,txt:api.rec()?'■ Garder':'● Écrire',on:api.rec()});
  /* playlist : « Précédent » et « Suivant » toujours là, éteints quand il n'y a pas de chant de ce côté */
  /* chant de mes enregistrements : regarder l'Esprit le jouer, ou qu'il explique la dernière partie */
  const esp=!!(api.isRec&&api.isRec()),ce=esp&&api.canExplain();
  if(pn){
    const w=esp?13:30;
    it.push({id:'plprev',x:30,y:88,w,h:8,txt:esp?'‹ Précédent':'‹ Chant précédent',dim:!pn.prev});
    it.push({id:'plnext',x:32+w,y:88,w,h:8,txt:esp?'Suivant ›':'Chant suivant ›',big:pn.done&&!!pn.next,dim:!pn.next});
  }
  if(esp){
    const x0=pn?60:30,w=pn?16:30;
    it.push({id:'watch',x:x0,y:88,w,h:8,txt:pn?'Regarder':'Regarder l\'Esprit'});
    it.push({id:'explain',x:x0+w+1.5,y:88,w,h:8,txt:pn?'Explique':'L\'Esprit explique',dim:!ce,big:ce&&!!S.result&&!S.result.quit});
  }
  if(api.pcPath)it.push({id:'pcmenu',x:5,y:76,w:23,h:10,txt:'🚩 Parcours',on:true});
  if(api.ssVr){const d=api.ssVr();it.push({id:'ssmenu',x:5,y:88,w:23,h:8,txt:d.keys.length&&!d.fin?'☀️ Reprendre':'☀️ Séance',on:true});}
  it.push({id:'mini',x:MW-49,y:76,w:21,h:10,txt:'Masquer'});
  it.push({id:'quit',x:MW-27,y:76,w:21,h:10,txt:'Quitter'});
  return it;
}
/* Le Parcours dans le casque : le chemin d'un chapitre (nœuds en zigzag comme sur le téléphone),
   la leçon choisie expliquée par Tchaki, puis « Commencer ». */
const PC_ZZ=[0,10,16,10,0,-10,-16,-10];
function pcData(){S.pcD=S.api.pcPath();if(S.pcCh==null){const c=S.pcD.ch.findIndex(c=>c.steps.some(x=>x.cur));S.pcCh=c<0?0:c;}return S.pcD;}
function pcItems(){
  const d=S.pcD||pcData(),it=[],nc=d.ch.length,ci=S.pcCh,c=d.ch[ci];
  it.push({id:'pcch-',x:5,y:18,w:9,h:7,txt:'◀',dim:ci===0});
  it.push({t:'val',x:15,y:18,w:62,h:7,txt:'Chapitre '+(ci+1)+'/'+nc+' · '+c.t});
  it.push({id:'pcch+',x:78,y:18,w:9,h:7,txt:'▶',dim:ci===nc-1});
  if(!c.steps.some(x=>x.id===S.pcSel))S.pcSel=(c.steps.find(x=>x.cur)||c.steps.find(x=>!x.done&&x.vr)||c.steps[0]).id;
  c.steps.forEach((x,k)=>{
    const st=x.done?'★'.repeat(x.stars)+'☆'.repeat(3-x.stars)+' ':'';
    it.push({id:'pcs:'+x.id,x:16+PC_ZZ[k%PC_ZZ.length],y:28+k*8.4,w:50,h:7,
      txt:(x.lock?'🔒':x.ico)+' '+st+x.n+'. '+x.t+(x.vr?'':' 📱'),on:x.id===S.pcSel,dim:!x.vr,cur:x.cur,done:x.done});
  });
  const x=c.steps.find(y=>y.id===S.pcSel);
  it.push({t:'img',x:97,y:17,w:15,h:15});
  it.push({t:'tip',x:84,y:34,w:36,h:38,txt:x?(x.boss?'Le boss du chapitre ! ':'')+x.t+(x.vr?' · '+x.bpm+' BPM':'')+'. '+(x.tip||'')+(x.vr?'':' Celle-ci se joue sur le téléphone.')+(x.lock?' Pas encore débloquée : tu peux l\'essayer quand même.':''):''});
  it.push({id:'pcgo',x:84,y:74,w:35,h:10,txt:S.busy?'Chargement…':x&&x.done?'Rejouer ›':'Commencer ›',big:true,dim:!(x&&x.vr)});
  it.push({id:'back',x:84,y:87,w:35,h:8,txt:'‹ Retour'});
  return it;
}
/* La Séance du jour : choisir 5, 10 ou 20 minutes, puis les étapes l'une après l'autre (Tchaki dit quoi faire) */
function ssData(){return S.ssD=S.api.ssVr();}
function ssStarsTxt(n){return '★'.repeat(n)+'☆'.repeat(3-n);}
function ssLastTxt(L){
  if(!L)return '';
  if(!L.ok)return L.t+' : pas finie, on la reprend quand tu veux.';
  if(L.k==='parcours')return L.t+(L.pcOk?' validée ! ':' : pas encore validée, ')+ssStarsTxt(L.stars)+' '+L.p+' %'+(L.xp?'  +'+L.xp+' points':'');
  if(L.k==='mains'||L.k==='lire')return L.t+' : fait ! '+(L.p?L.p+' %':'');
  return L.t+' : '+(L.fell?'jauge vide, mais c\'est fait !':ssStarsTxt(L.stars)+' '+L.p+' %');
}
function ssItems(){
  const d=S.ssD||ssData(),it=[];
  it.push({t:'img',x:8,y:18,w:20,h:20});
  if(!d.keys.length){
    it.push({t:'say',x:32,y:19,w:86,h:10,txt:d.streak?'🔥 '+d.streak+' jour'+(d.streak>1?'s':'')+' de suite. On joue combien ?':'Content de te voir ! On joue combien ?'});
    it.push({t:'tip',x:32,y:31,w:86,h:8,txt:'Un bouton et c\'est parti. Même 5 minutes, ça compte.'});
    d.plans.forEach((pl,k)=>{
      const big=pl.d===d.def;
      it.push({id:'ssd:'+pl.d,x:8,y:41+k*12,w:30,h:10,txt:pl.d+' min'+(big?' ›':''),big,on:big});
      it.push({t:'tip',x:41,y:42+k*12,w:78,h:9,txt:pl.n+' étapes : '+pl.t+'.'});
    });
    kitRow(it,78);
    it.push({id:'back',x:84,y:88,w:35,h:8,txt:S.home?'Jouer librement ›':'‹ Retour'});
    return it;
  }
  if(d.fin){
    it.push({t:'say',x:32,y:19,w:86,h:10,txt:'Séance terminée !'+(d.xp?'   +'+d.xp+' points':'')});
    const n=d.keys.filter(x=>x.done===true).length;
    it.push({t:'tip',x:32,y:31,w:86,h:10,txt:'✓ '+n+'/'+d.keys.length+' étapes'+(d.streak?'   🔥 Série : '+d.streak+' jour'+(d.streak>1?'s':''):'')+(d.xp?'':(d.paid?'  · bonus du jour déjà gagné':''))+'. '+(n===d.keys.length?'Tout fait, bravo ! À demain.':'Belle séance, à demain !'),c:'#7BE3A6'});
  }else{
    const L=d.last;
    if(L){it.push({t:'say',x:32,y:19,w:86,h:10,txt:ssLastTxt(L)});if(L.prog)it.push({t:'tip',x:32,y:30,w:86,h:10,txt:L.prog,c:'#7BE3A6'});}
    else it.push({t:'say',x:32,y:19,w:86,h:10,txt:(d.started?'On reprend là où tu t\'étais arrêté · ':'')+'Étape '+(d.i+1)+' sur '+d.keys.length+' · '+d.dur+' min'});
  }
  d.keys.forEach((x,j)=>{
    const mk=x.done===true?'✓ ':x.done==='skip'?'↷ ':'';
    it.push({id:'ssj:'+j,x:8,y:42+j*8.4,w:52,h:7,txt:mk+x.ico+' '+x.t,on:!d.fin&&j===d.i,done:x.done===true,dim:x.done==='skip'});
  });
  if(!d.fin){
    const c=d.keys[d.i];
    it.push({t:'tip',x:64,y:42,w:55,h:28,txt:c.ico+' '+c.t+' : '+c.d});
    it.push({id:'ssgo',x:64,y:72,w:34,h:11,txt:S.busy?'Chargement…':(d.last&&!d.last.ok&&d.last.k===c.k)||(d.started&&!d.last)?'Reprendre ›':'C\'est parti ›',big:true});
    it.push({id:'ssskip',x:100,y:72,w:19,h:11,txt:'Passer'});
  }else it.push({id:'ssagain',x:64,y:72,w:55,h:11,txt:'Une autre séance'});
  kitRow(it,86,true);
  it.push({id:'back',x:84,y:86,w:35,h:8,txt:S.home?'Jouer librement ›':'‹ Retour'});
  return it;
}
/* la ligne « ma batterie » de la séance : MIDI branché ? sinon micro ; et le calage sur les vrais pads */
function kitRow(it,y,short){
  const a=S.api,m=a.midiOk&&a.midiOk(),mic=!m&&a.micOn&&a.micOn();
  if(!short)it.push({t:'tip',x:8,y,w:40,h:8,txt:m?'🥁 Batterie MIDI ✓':mic?'🎤 Le micro écoute':'Pas de batterie MIDI',c:m?'#7BE3A6':'#97A1B2'});
  const x0=short?8:49,w=short?24:22;
  if(!m)it.push({id:'midigo',x:x0,y,w,h:8,txt:'🥁 Brancher'},{id:'micgo',x:x0+w+1.5,y,w:short?24:19,h:8,txt:'🎤 Micro'+(mic?' ✓':''),on:mic});
  else it.push({id:'kitgo',x:x0,y,w:short?50:35,h:8,txt:(realOn()?'✓ ':'')+'Caler sur ma batterie ›',on:realOn()});
}
function ssLaunch(){
  const k=S.api.ssGo();if(!k){S.msg='Cette étape se joue sur le téléphone.';return;}
  S.sub=false;S.msg='';S.pcE=null;S.home=false;
  /* Rebonds (3 min) et Spin en bonus (5 min au plus) : le mode des mains nues, arrêté au bout du temps */
  if(String(k).startsWith('spin:')){
    if(!S.session){const se=S.api.ssEnd({p:0,quit:true});S.api.ssSkip();ssData();S.sub='seance';S.msg='Cette étape demande le casque (mains nues) : passée.';S.focus='ssgo';return;}
    S.spinT0=performance.now();S.spinSs=performance.now()+(k==='spin:rebond'?3:5)*60e3;startSpin(k==='spin:rebond'?'rebond':'thumb');return;}
  /* tout juste entré : la batterie se pose d'abord (et se recale sur la vraie), la séance part toute seule ensuite */
  if(!S.placed){S.auto=k;return;}
  start(k==='mains'?true:k==='exo'?'exo':false);
}
function pcEndItems(){
  const e=S.pcE,it=[];if(!e)return it;
  it.push({t:'img',x:8,y:20,w:22,h:22});
  it.push({t:'say',x:34,y:20,w:84,h:10,txt:e.fell?'Plus de cœurs : on recommence ?':'★'.repeat(e.stars)+'☆'.repeat(3-e.stars)+'   '+e.p+' %'+(e.h!=null?'   '+'❤'.repeat(e.h)+'♡'.repeat(3-e.h):'')+(e.xp?'   +'+e.xp+' points':'')});
  if(e.tip)it.push({t:'tip',x:8,y:84,w:110,h:9,txt:'💡 '+e.tip,c:'#8FDDFF'});
  it.push({t:'tip',x:34,y:33,w:84,h:10,txt:e.t+(e.ok?' : validée !':' : pas encore validée (il faut 50 %).')+(e.ok&&e.boss?' Boss battu, le chapitre suivant est ouvert !':'')+(e.streak?'  🔥 Série : '+e.streak+' jour'+(e.streak>1?'s':''):'')});
  it.push({t:'tip',x:8,y:46,w:110,h:10,txt:e.why+' '+e.sug.t+(e.sug.vr?' · '+e.bpm+' BPM':' (sur le téléphone)'),c:'#7BE3A6'});
  it.push({id:'pcnext',x:8,y:57,w:56,h:12,txt:S.busy?'Chargement…':'Continuer ›',big:true,dim:!e.sug.vr});
  it.push({id:'pcagain',x:66,y:57,w:52,h:12,txt:'Rejouer ('+e.stBpm+' BPM)'});
  it.push({id:'pcpath',x:8,y:72,w:56,h:9,txt:'🚩 Le chemin'});
  it.push({id:'pcmain',x:66,y:72,w:52,h:9,txt:'Menu des chants'});
  return it;
}
/* Pendant une leçon du parcours : les cœurs suivent la jauge (comme sur le téléphone : 3 tiers),
   et à chaque mesure finie, un mot dit comment elle s'est passée. */
const PC_FB_MS=35;
function pcHeartsOf(g){return g>2/3?3:g>1/3?2:g>0?1:0;}
function pcLesson(gm,now,sc,lines,prog){
  const {api}=S;
  if(!(api.pcActive&&api.pcActive())||gm.watch)return null;
  const nf=api.noFail(),h=nf?3:pcHeartsOf(gm.gauge),dur=gm.chart.dur||1;
  const bd=gm.chart.barDur||2,t0=gm.firstT||0,bi=Math.floor((now-t0)/bd);
  let L=S.pcL;
  if(!L)L=S.pcL={bar:bi,off:sc.offs.length,miss:sc.miss,h,fb:'',n:{ok:0,tot:0}};
  if(h<L.h)banner(h?'Cœur perdu':'Plus de cœurs','bad',true);
  L.h=h;
  if(bi>L.bar&&now>t0){
    const o=sc.offs.slice(L.off).sort((a,b)=>a-b),miss=sc.miss-L.miss;
    L.bar=bi;L.off=sc.offs.length;L.miss=sc.miss;
    if(o.length||miss){
      const med=o.length?o[o.length>>1]:0;
      const fb=miss>=2?['Des notes oubliées','bad']:med<=-PC_FB_MS?['Un peu tôt ◀','warn']:med>=PC_FB_MS?['Un peu tard ▶','warn']:miss?['Presque !','warn']:['Bien en place !','ok'];
      L.fb=fb[0];L.n.tot++;if(fb[1]==='ok')L.n.ok++;
      banner(fb[0],fb[1],false);
    }
  }
  const p=Math.max(0,Math.min(1,(now-(gm.chart.start||0))/Math.max(1,dur-(gm.chart.start||0))));
  lines[0]={t:nf?'Sans échec':'❤'.repeat(h)+'♡'.repeat(3-h),size:6.4,weight:800,color:h===1&&!nf?'#FF8A70':'#FF5A6E'};
  const busy=(api.echoNow&&api.echoNow())||(api.mainsNow&&api.mainsNow())||(api.exoNow&&api.exoNow());
  /* écoute, mains ou mots : leur ligne reste, le mot de la mesure passe en bannière seulement (la barre dit où on en est) */
  if(busy)lines.length=2;
  else lines[1]={t:L.fb||(now<gm.firstT-0.2?'Prépare-toi…':'Leçon · '+String(prog||'').replace(' du chant','')),size:4,weight:800,color:L.fb==='Bien en place !'?'#7BE3A6':L.fb?'#F2BB4A':'#97A1B2'};
  return {prog:p,h};
}
/* un conseil de fin de leçon, d'après le décalage médian des frappes et les mesures « en place » */
function pcTip(sc,L){
  const o=(sc.offs||[]).slice().sort((a,b)=>a-b);
  if(o.length>=8){const m=o[o.length>>1];
    if(m<=-25)return 'Tu joues plutôt en avance ('+Math.round(-m)+' ms) : attends un tout petit peu avant de frapper.';
    if(m>=25)return 'Tu joues plutôt en retard ('+Math.round(m)+' ms) : frappe un peu plus tôt, juste avant le pad.';}
  if(L&&L.n.ok)return L.n.ok+' mesure'+(L.n.ok>1?'s':'')+' bien en place sur '+L.n.tot+'.';
  if(L&&L.n.tot)return 'Regarde les notes arriver sur les pads et frappe quand elles les touchent. Tu peux rejouer plus lentement.';
  return '';
}
function pcLaunch(id,bpm){
  const k=S.api.pcGo(id,bpm);if(!k){S.msg='Cette leçon se joue sur le téléphone.';return;}
  S.sub=false;S.pcE=null;S.msg='';start(k==='mains'?true:k==='exo'?'exo':false);
}
const FOCUS0={seance:'ssgo',ecrit:'ecplay',parcours:'pcgo',pcend:'pcnext',vraie:'vfin',chants:'k:E',place:'back',main:'play',pause:'resume',mini:'open',kit:'back',mains:'mplay',exo:'explay',spin:'spinthumb'};
function drawMenu(mode){
  const {api}=S,p=S.menu;
  S.items=menuItems(mode);
  if(!S.items.some(b=>b.id===S.focus))S.focus=FOCUS0[mode];
  const hov=[...S.hover.values()].filter(Boolean);
  const R=S.result,nc=S.checked.size;
  let title='Poum Tchak · VR',status=null,foot=[];
  if(mode==='pause'){const bm=api.bars&&api.bars();title='Pause';status={t:api.title()+(bm?'  ·  mesure '+(bm.i+1)+'/'+bm.n+(bm.ab?'  ·  boucle '+(bm.ab.i+1)+'–'+bm.ab.j+(bm.ab.laps?' ('+bm.ab.laps+' tours)':''):''):''),c:'#97A1B2'};foot=[S.preview?{t:'P ou Échap : reprendre · flèches : choisir · Entrée : valider',c:'#C9D1DC'}:{t:'B/Y ou A/X : reprendre · vise un bouton, gâchette pour choisir',c:'#C9D1DC'}];}
  else if(mode==='spin'){
    title='Drumstick Spin';
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:'Mets tes mains devant le casque, mains suivies activées',c:'#97A1B2'};
    foot=[{t:'Thumb Around : le pouce pivote, lâche la pince, puis rattrape',c:'#C9D1DC'}];
  }
  else if(mode==='parcours'){
    const d=S.pcD;title='Parcours';
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:'🔥 Série : '+d.streak+' jour'+(d.streak>1?'s':'')+'   ⭐ '+d.xp+' points   ·   '+d.ch[S.pcCh].d,c:'#97A1B2'};
    foot=[{t:'Vise une leçon + gâchette, puis Commencer · 🖐 mains  🎮 jeu  👂 écoute  🏆 boss  📱 sur le téléphone',c:'#C9D1DC'}];
  }
  else if(mode==='seance'){
    const d=S.ssD;title='☀️ Séance du jour'+(d&&d.dur?' · '+d.dur+' min':'');
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:null;
    foot=[{t:'Vise + gâchette · le bonus du jour (+20) se gagne une fois, ici ou sur le téléphone',c:'#C9D1DC'}];
  }
  else if(mode==='pcend'){
    title=S.pcE&&S.pcE.ok?(S.pcE.boss?'Chapitre terminé !':'Bravo !'):'On continue !';
    foot=[{t:'Ta progression est la même sur le téléphone',c:'#C9D1DC'}];
  }
  else if(mode==='chants'){
    const n=(S.qList||[]).length;
    title='Chercher un chant';
    status={t:n+' résultat'+(n>1?'s':'')+(S.qOff||n>5?'  ·  '+(Math.min(n,(S.qOff||0)+1))+'–'+Math.min(n,(S.qOff||0)+5):''),c:'#97A1B2'};
    foot=[{t:'Vise une lettre, gâchette. ▲ ▼ : reste appuyé, ça défile tout seul.',c:'#C9D1DC'}];
  }
  else if(mode==='decor'){
    title='Choisir une salle';
    status={t:'Ta salle : '+DECORS[S.decor]+' · elle vit avec ta partie (chant, jauge, série)',c:'#97A1B2'};
    foot=[{t:'Vise + gâchette : la salle change tout de suite derrière le menu',c:'#C9D1DC'}];
  }
  else if(mode==='vraie'){
    title='Ma vraie batterie';
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:realOn()?'Les notes tombent sur ta vraie batterie':'Batterie virtuelle : tape tes vrais pads pour la caler dessus',c:'#97A1B2'};
    foot=[{t:'Voir ma pièce : la réalité mixte du casque, au prochain passage en VR (noir et blanc sur Quest 2)',c:'#C9D1DC'},{t:api.midiText(),c:'#7BE3A6'}];
  }
  else if(mode==='fen'){
    title='Fenêtres et horizon';
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:'À régler avant de jouer · verrouillé pendant l\'exercice',c:'#97A1B2'};
    foot=[{t:'Vise + gâchette pour régler · B/Y : terminé',c:'#C9D1DC'}];
  }
  else if(mode==='place'){
    title='Installer ma batterie';
    status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:'Disposition : '+LAYOUTS[S.layout],c:'#97A1B2'};
    foot=[S.preview?{t:'Aperçu : pas de manettes, essaie dans le casque',c:'#C9D1DC'}:{t:'Poignée : prendre · stick gauche : se déplacer · B/Y : terminé',c:'#C9D1DC'}];
  }
  else if(mode==='main'||mode==='kit'||mode==='mains'||mode==='exo'||mode==='ecrit'){
    if(mode==='kit')title='Ma batterie';
    if(mode==='mains')title='Mains : une main contre l\'autre';
    if(mode==='exo')title='Exercices : suis les mots';
    if(mode==='ecrit')title='Écrit : joue ta suite de mots';
    const H2=R&&R.hands?'  ·  Gauche '+R.hands.l+' %, droite '+R.hands.r+' %':'';
    if(mode==='mains')status=R&&!R.quit?{t:(R.fell?'Boum ! ':'★'.repeat(R.stars)+'☆'.repeat(3-R.stars)+'  ')+R.p+' %'+H2,c:'#F2BB4A'}:{t:'Pad de gauche : main gauche · pad de droite : main droite',c:'#97A1B2'};
    else if(mode==='ecrit')status=S.msg?{t:S.msg,c:'#F2BB4A'}:R&&!R.quit?{t:(R.fell?'Boum ! ':'★'.repeat(R.stars)+'☆'.repeat(3-R.stars)+'  ')+R.p+' % · '+R.pts+' points',c:'#F2BB4A'}:{t:'Tes suites : « Garder cette suite » dans Pratique › Écrit, sur la page',c:'#97A1B2'};
    else if(mode==='exo')status=R&&!R.quit?{t:(R.fell?'Boum ! ':'★'.repeat(R.stars)+'☆'.repeat(3-R.stars)+'  ')+R.p+' % · '+R.pts+' points'+(R.prog?'  ·  '+R.prog:''),c:'#F2BB4A'}:S.msg?{t:S.msg,c:'#F2BB4A'}:{t:'Un mot par coup, « . » = silence · tes exercices : rubrique Mots, sur la page',c:'#97A1B2'};
    else if(mode==='kit')status=S.msg?{t:S.msg,c:'#F2BB4A'}:{t:S.cal==='mains'?'Stick enfoncé : la batterie se cale sous tes baguettes':'Frappe un pad pour entendre le son choisi',c:'#97A1B2'};
    else if(R&&!R.quit){const pn=api.plNow&&api.plNow();status={t:(R.fell?'Boum ! La jauge est vide · ':'★'.repeat(R.stars)+'☆'.repeat(3-R.stars)+'  ')+R.p+' % · '+R.pts+' points · série '+R.best+H2+(pn?pn.next?'  ·  Suivant › '+pn.next+(S.autoNext?' dans '+Math.max(0,Math.ceil((S.autoNext-performance.now())/1000))+' s (touche un bouton pour annuler)':''):'  ·  fin de la playlist':''),c:'#F2BB4A'};}
    else if(S.msg)status={t:S.msg,c:'#F2BB4A'};
    else if(S.anchorAsk)status={t:'Ta vraie batterie : tape la caisse claire puis le tom basse pour la recaler, ou lance « Jouer » pour garder le dernier calage',c:'#8FDDFF'};
    else if(mode==='main'&&api.plNow&&api.plNow()){const pn=api.plNow();status={t:'Playlist '+pn.name+' · chant '+(pn.i+1)+'/'+pn.n+' : '+pn.title+(pn.next?'  ·  ensuite : '+pn.next:''),c:'#7BE3A6'};}
    else status={t:KICK_HINT[api.opts().kick]+(api.opts().hhFoot?' · gâchette gauche : charleston au pied':''),c:'#97A1B2'};
    foot=[
      nc>=S.pads.length?{t:'Tous les pads répondent ✓',c:'#7BE3A6'}:{t:'Vérifie tes pads : frappe chacun une fois ('+nc+'/'+S.pads.length+')',c:'#E8ECF2'},
      S.preview?{t:'Souris, ou flèches + Entrée · Échap : quitter · P : pause · B F D J K L : frapper',c:'#C9D1DC'}:
        {t:'Vise + gâchette, ou stick droit + A · stick gauche : se déplacer (poignée : incliner) · stick enfoncé : recaler · B/Y : quitter',c:'#C9D1DC'},
      S.midiSeen?{t:'À la batterie : toms ◀ ▶ · charley ▲ · tom basse ▼ · caisse claire ×2 = OK · crash ×2 = retour',c:'#8FDDFF'}:{t:api.midiText(),c:'#7BE3A6'},
      ...(mode==='main'?[{t:'◀ ▶ ‹ › : reste appuyé, la liste défile toute seule · Chercher : un clavier pour trouver un chant',c:'#97A1B2'}]:[])
    ];
  }
  /* le bouton visé explique ce qu'il fait ; sinon, le dernier réglage touché (S.msg) dans les écrans sans ligne d'état */
  const hh=hov.map(helpOf).find(Boolean);
  S.hint=hh?hh[0]+' : '+hh[1]:'';
  if(hh&&mode!=='pause'&&mode!=='mini'&&mode!=='chants')status={t:hh[1],c:'#8FDDFF'};
  else if(!status&&S.msg&&mode!=='pause'&&mode!=='mini')status={t:S.msg,c:'#F2BB4A'};
  const key=JSON.stringify([mode,S.items.map(x=>[x.txt,x.on]),hov,S.focus,status,foot]);
  if(key===p.key)return;p.key=key;
  const {cx,cv}=p,k=cv.width/MW;
  cx.clearRect(0,0,cv.width,cv.height);
  const box=(x,y,w,h,r)=>{cx.beginPath();if(cx.roundRect)cx.roundRect(x*k,y*k,w*k,h*k,r*k);else cx.rect(x*k,y*k,w*k,h*k);};
  if(mode!=='mini'){
    const h=mode==='pause'?(api.plNow&&api.plNow()?82:70):MH-1;
    cx.fillStyle='rgba(11,14,20,0.92)';box(0.5,0.5,MW-1,h,5);cx.fill();cx.strokeStyle='#39414F';cx.lineWidth=3;cx.stroke();
  }
  cx.textAlign='center';cx.textBaseline='middle';
  const text=(t,x,y,size,color,weight,maxW)=>{cx.font=(weight||600)+' '+size*k+'px '+FONT;cx.fillStyle=color;cx.fillText(t,x*k,y*k,maxW?maxW*k:undefined);};
  if(mode!=='mini'){text(title,MW/2,mode==='pause'?12:7,mode==='pause'?8:5.6,'#E8ECF2',800);if(status)text(status.t,MW/2,mode==='pause'?22:13.5,3.2,status.c,700,MW-8);}
  for(const b of S.items){
    const cxm=(b.x+b.w/2),cym=b.y+b.h/2;
    if(b.t==='lab'){cx.textAlign='left';text(b.txt,b.x,cym,3.2,'#97A1B2',700,b.w);cx.textAlign='center';continue;}
    if(b.t==='val'){text(b.txt,cxm,cym,3.2,'#E8ECF2',700,b.w-1);continue;}
    if(b.t==='img'){if(S.tchaki&&S.tchaki.complete&&S.tchaki.naturalWidth)cx.drawImage(S.tchaki,b.x*k,b.y*k,b.w*k,b.h*k);continue;}
    if(b.t==='tip'){wrapText(cx,b.txt,b.x,b.y,b.w,b.h,k,b.c);continue;}
    if(b.t==='say'){cx.fillStyle='#161B24';box(b.x,b.y,b.w,b.h,1.4);cx.fill();text(b.txt,cxm,cym+0.2,3.6,'#F2BB4A',800,b.w-2);continue;}
    const h=hov.includes(b.id),f=S.focus===b.id;
    cx.fillStyle=b.dim?'#141922':b.big?(h||f?'#9BF0BF':'#7BE3A6'):b.on?'#2F4BD0':h?'#39414F':b.done?'#1E4632':'#1D232E';
    box(b.x,b.y,b.w,b.h,1.6);cx.fill();
    cx.strokeStyle=h||f?'#FFFFFF':b.cur?'#F2BB4A':b.on?'#8D9CFF':b.done?'#3E8F63':'#39414F';cx.lineWidth=h||f?5:2;cx.stroke();
    text(b.txt,cxm,cym+0.2,b.big?4.6:3.1,b.dim?'#5A6372':b.big?'#0B0E14':'#E8ECF2',b.big?800:700,b.w-1);
  }
  {const y0=mode==='pause'?(api.plNow&&api.plNow()?86:75):mode==='chants'?104:100;foot.forEach((f,j)=>text(f.t,MW/2,y0+j*5.5,2.8,f.c,600,MW-6));}
  p.tex.needsUpdate=true;
}
/* texte sur plusieurs lignes, à gauche, dans une boîte (unités du menu) */
function wrapText(cx,t,x,y,w,h,k,c){
  const size=3.1,lh=4.4;cx.font='600 '+size*k+'px '+FONT;cx.fillStyle=c||'#E8ECF2';cx.textAlign='left';cx.textBaseline='top';
  const L=[];let cur='';
  for(const wd of String(t).split(/\s+/)){const tr=cur?cur+' '+wd:wd;if(cx.measureText(tr).width>w*k&&cur){L.push(cur);cur=wd;}else cur=tr;}
  if(cur)L.push(cur);
  const max=Math.max(1,Math.floor(h/lh));
  L.slice(0,max).forEach((l,j)=>cx.fillText(j===max-1&&L.length>max?l+'…':l,x*k,(y+j*lh)*k,w*k));
  cx.textAlign='center';cx.textBaseline='middle';
}
/* Le stick (ou les flèches) déplace le bouton choisi : haut/bas d'une ligne, gauche/droite dans la ligne. */
/* les boutons du menu tel qu'il est maintenant : un choix fait depuis la dernière image peut l'avoir changé */
function menuNow(){const m=!S.spin&&menuMode();if(m)S.items=menuItems(m);return S.items;}
function menuMove(dx,dy){
  const L=menuNow().filter(b=>b.id);if(!L.length)return;
  let cur=L.find(b=>b.id===S.focus)||L[0];
  const cxOf=b=>b.x+b.w/2;
  if(dx){
    const rowI=L.filter(b=>Math.abs(b.y-cur.y)<1).sort((a,b)=>a.x-b.x),i=rowI.indexOf(cur);
    cur=rowI[(i+dx+rowI.length)%rowI.length];
  }else if(dy){
    const ys=[...new Set(L.map(b=>b.y))].sort((a,b)=>a-b),i=ys.indexOf(cur.y),y=ys[(i+dy+ys.length)%ys.length];
    const rowI=L.filter(b=>b.y===y);
    cur=rowI.reduce((a,b)=>Math.abs(cxOf(b)-cxOf(cur))<Math.abs(cxOf(a)-cxOf(cur))?b:a);
  }
  S.focus=cur.id;
}
/* Le bouton du menu sous un rayon (origine, direction dans le monde), ou null. */
const _ray=new THREE.Raycaster();
function menuAt(origin,dir){
  if(!S.menu.mesh.visible)return null;
  _ray.set(origin,dir);
  const h=_ray.intersectObject(S.menu.mesh,false)[0];
  if(!h||!h.uv)return {hit:null};
  const x=h.uv.x*MW,y=(1-h.uv.y)*MH;
  const b=S.items.find(b=>b.id&&x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  return {hit:h,id:b?b.id:null};
}
/* Aide des boutons : viser un bouton affiche son explication en haut du menu ; l'activer ou le désactiver
   rappelle ce qu'il fait et son nouvel état. Clé = début de l'id (avant « : », sans le + ou − final). */
const HELP={
  lvl:['Notes','Combien de notes tu joues : Peu = les temps, Moyen = les croches, Beaucoup = tout.'],
  tol:['Tolérance','Précision demandée. « Sans échec » : la jauge ne se vide jamais.'],
  bpm:['Tempo','Vitesse du rythme, en battements par minute (pas pour un chant).'],
  src:['Chant','Change de rythme ou de chant. Reste appuyé : la liste défile.'],
  kick:['Grosse caisse','Gâchette : tu la joues. Automatique : elle joue seule, visible, sans pénalité. Tête : coup de tête vers le bas.'],
  hhfoot:['Charley pied','Gâchette gauche = pédale du charleston (jambe gauche de l\'Esprit).'],
  slow:['Ralentir','Si ça coince, la musique ralentit de 10 % puis reprend quand tu te rattrapes. Réglage : Effets › Ralentir.'],
  echo:['Écoute+rejoue','L\'Esprit joue un passage deux fois, puis c\'est à toi de le rejouer.'],
  myhands:['Mes mains','Montre tes mains qui tiennent les baguettes (enregistre d\'abord Spin › Ma prise).'],
  ghost:['Esprit','Non, écoute (il joue pendant l\'écoute) ou avec moi (il joue avec toi dans toutes les parties).'],
  watch:['Regarder l\'Esprit','Il joue tout le chant devant toi, rien n\'est noté. Tu peux taper avec lui.'],
  explain:['L\'Esprit explique','Il repère dans ton enregistrement jusqu\'à 3 passages discutables, joue ce que tu as joué, puis sa version conseillée.'],
  ghostkick:['Pieds','Montre ou cache les pédales de l\'Esprit : grosse caisse et charleston.'],
  words:['Mots','Affiche Parfait, Bien, Raté… au-dessus des pads.'],
  popAt:['Verdicts','Où s\'affichent Parfait, Bien, Raté : sur les pads, en haut, ou cachés.'],
  ambi:['Public','Le public applaudit quand tu réussis et soupire quand tu rates.'],
  mixOn:['Musique','Volume fixe, ou plus forte quand tu joues bien.'],
  thin:['Si ça coince','Quand tu rates, l\'appli joue une partie des notes à ta place (elles s\'effacent).'],
  thinSens:['Quand alléger','À quelle vitesse on t\'enlève des notes : vite, normal ou tard.'],
  thinMax:['Jusqu\'où','Combien de notes l\'appli peut jouer à ta place : un peu, moyen, beaucoup.'],
  missSnd:['Coup à côté','Le son quand tu frappes sans note attendue.'],
  lanes:['Couloirs','Tous : chaque pad a son couloir. Ceux du chant : seulement ceux qui ont des notes.'],
  wave:['Onde pieds','Taille du cercle bleu qui marque chaque coup de pédale de l\'Esprit.'],
  depart:['Départ des notes','Chacune son couloir : les notes arrivent droit vers leur pad. D\'un seul point : toutes partent d\'un point en haut, au loin, puis s\'écartent vers leur pad.'],
  ahead:['Anticipation','Voir les notes venir plus tôt ; dès « Longue », le pad suivant s\'allume avant la note.'],
  slowSens:['Ralentir','Vite : ralentit dès que ça rate. Tard : laisse plus d\'erreurs et reprend plus facilement.'],
  sound:['Sons','Le son des pads : synthé, batterie, rock, jazz ou électro.'],
  lay:['Disposition','Standard, gaucher, compacte ou large : où sont les pads.'],
  cal:['Caler sur','Mes mains : la batterie se place sous tes baguettes. Ma tête : devant toi.'],
  decor:['Décor','Le décor autour de toi.'],
  vuse:['Jouer sur','Ma vraie batterie : les pads virtuels se posent sur tes vrais pads. Batterie virtuelle : comme avant.'],
  ar:['Voir ma pièce','Oui : tu vois ta vraie pièce et ta batterie à travers le casque, avec les couloirs par-dessus.'],
  hv:['Mes mains','Montre ou cache tes mains qui tiennent les baguettes.']
};
const HELP_TOGGLES=new Set(['slow','echo','myhands','ghostkick','hhfoot']);
const helpOf=id=>id&&HELP[String(id).split(':')[0].replace(/[+-]$/,'')]||null;
function menuDo(id){
  menuDo0(id);
  if(!S||!id||S.msg)return; /* un message déjà posé par le bouton (ex. « enregistre d'abord ta prise ») passe avant */
  const h=helpOf(id);if(!h)return;
  const it=menuItems(menuMode()).find(b=>b.id===id);if(!it)return;
  const k=String(id).split(':')[0];
  S.msg=HELP_TOGGLES.has(k)?h[0]+(it.on||/^✓/.test(it.txt)?' activé':' désactivé')+'. '+h[1]:k==='ghost'?it.txt+'. '+h[1]:h[0]+' : '+it.txt.replace(/^✓ /,'')+'. '+h[1];
}
function menuDo0(id){
  const {api}=S,o=api.opts();
  if(!id||S.busy)return;
  S.focus=id;S.autoNext=0;
  if(id==='plnext'||id==='plprev'){
    const pn=api.plNow&&api.plNow();
    if(!pn||!(id==='plnext'?pn.next:pn.prev))return;
    if(api.gm.on){pause(false);api.stop();}
    S.result=null;S.msg='';
    /* on regarde le chant d'à côté : rien ne démarre, « Jouer » valide */
    if(id==='plnext'?api.plGo():api.plBack()){const n=api.plNow();S.msg=n?'Chant '+(n.i+1)+'/'+n.n+' : '+n.title+' · touche Jouer pour le lancer':'';}
    return;
  }
  if(id==='ssmenu'){S.sub='seance';ssData();S.focus=S.ssD.keys.length&&!S.ssD.fin?'ssgo':'ssd:'+S.ssD.def;S.msg='';S.result=null;return;}
  if(id==='kitgo'){S.vraieFrom='seance';realStart();return;}
  if(id==='midigo'){S.msg='Recherche de la batterie…';api.midiTry().then(ok=>{S.msg=ok?'Batterie MIDI branchée ✓':'Pas de batterie trouvée : branche le câble USB (ou le relais du PC) puis réessaie.';});return;}
  if(id==='micgo'||id==='vmic:oui'||id==='vmic:non'){const on=id==='micgo'?!api.micOn():id==='vmic:oui';S.msg=on?'Allumage du micro…':'';
    api.micSet(on).then(ok=>{S.msg=on?(ok?'🎤 Micro allumé : il entend tes coups et juge ton rythme.':'Micro refusé : autorise-le dans le navigateur (hors du casque) puis réessaie.'):'Micro éteint.';});return;}
  if(String(id).startsWith('ssd:')){S.ssD=api.ssStart(+id.slice(4));S.focus='ssgo';ssLaunch();return;}
  if(String(id).startsWith('ssj:')){S.ssD=api.ssPick(+id.slice(4));S.msg='';return;}
  if(id==='ssgo'){ssLaunch();return;}
  if(id==='ssskip'){S.ssD=api.ssSkip();S.focus=S.ssD.fin?'ssagain':'ssgo';return;}
  if(id==='ssagain'){api.ssReset();ssData();S.focus='ssd:'+S.ssD.def;return;}
  if(id==='pcmenu'){S.sub='parcours';S.pcCh=null;pcData();S.focus='pcgo';S.msg='';S.result=null;return;}
  if(id==='pcch-'||id==='pcch+'){const n=S.pcD.ch.length;S.pcCh=Math.max(0,Math.min(n-1,S.pcCh+(id==='pcch+'?1:-1)));S.pcSel=null;return;}
  if(String(id).startsWith('pcs:')){S.pcSel=id.slice(4);S.msg='';return;}
  if(id==='pcgo'){pcLaunch(S.pcSel);return;}
  if(id==='pcnext'){const e=S.pcE;if(e&&e.sug.vr)pcLaunch(e.sug.id,e.bpm);return;}
  if(id==='pcagain'){const e=S.pcE;if(e)pcLaunch(e.id,e.stBpm);return;}
  if(id==='pcpath'){S.sub='parcours';S.pcE=null;S.pcCh=null;S.pcSel=null;pcData();S.result=null;S.focus='pcgo';return;}
  if(id==='pcmain'){S.pcE=null;S.sub=false;S.result=null;api.pcLeave();S.focus='play';return;}
  if(id==='chantsmenu'){S.sub='chants';S.q='';S.qOff=0;S.focus='k:E';return;}
  if(id&&id.startsWith('k:')){S.q=((S.q||'')+id.slice(2)).slice(0,30);S.qOff=0;return;}
  if(id==='kdel'){S.q=(S.q||'').slice(0,-1);S.qOff=0;return;}
  if(id==='kclr'){S.q='';S.qOff=0;return;}
  if(id==='qup'||id==='qdn'){S.qOff=Math.max(0,(S.qOff||0)+(id==='qdn'?1:-1));return;}
  if(id&&id.startsWith('q:')){
    const x=(S.qList||[])[+id.slice(2)];
    if(x){api.set('rh',x.id);S.sub=false;S.focus='play';S.msg='Chant choisi : '+x.label+' · touche Jouer pour le lancer';}
    return;
  }
  if(id==='resume'){pause(false);return;}
  if(id==='restart'){pause(false);api.stop();S.result=null;start(S.kind);return;}
  if(id==='menu'){pause(false);api.stop();return;}
  if(id==='bar-'||id==='bar+'){api.seekBars(id==='bar+'?4:-4);return;}
  if(id==='loop4'){const was=api.bars().ab;api.loopHere(4);if(!was)pause(false);return;}
  if(id==='open'){S.mini=false;if(S.ecFree){S.ecFree=false;api.ecFree(false);S.sub='ecrit';S.focus='ecplay';}return;}
  S.result=null;S.msg='';S.recalAt=0;
  if(id==='play'){start();return;}
  if(id==='watch'){start('watch');return;}
  if(id==='explain'){if(!api.canExplain()){S.msg='L\'Esprit explique seulement les chants de tes enregistrements.';return;}start('explain');return;}
  if(id==='recal'){S.recalAt=performance.now()+3000;return;}
  S.result=null;S.msg='';
  if(id==='rec'){const was=api.rec(),r=api.recToggle();S.msg=was?(r?'Gardé dans Mes grooves : « '+r+' ». Choisis-le dans Chant pour le rejouer.':'Rien d\'enregistré.'):'Un clic par temps : compte 4, puis joue. « ■ Garder » pour finir.';return;}
  if(id==='play'){if(api.rec())api.recToggle();start();return;}
  if(id==='mini'){S.mini=true;return;}
  if(id==='import'){S.afterExit=()=>s_importPrompt(api);exit();return;}
  if(id==='kitmenu'){S.sub='kit';S.focus='back';return;}
  if(id==='decormenu'){S.sub='decor';S.focus='decor:'+S.decor;return;}
  if(id==='vraiemenu'){realStart();return;}
  if(id==='vnew'){const had=S.cal2&&Object.keys(S.cal2).length;S.cal2={};if(had){applyLayout();replace();}S.msg='On recommence : tape chaque pad';return;}
  if(id==='vfin'){realFinish();return;}
  if(id==='vanc'){if(realOn()){if(S.anchorAsk){S.anchorAsk=false;S.anc=null;S.msg='Dernier calage gardé';}else askAnchor();}return;}
  if(id==='vuse:oui'||id==='vuse:non'){setReal(id==='vuse:oui');S.msg=realOn()?'Les notes tombent sur ta vraie batterie':'Retour à la batterie virtuelle';return;}
  if(id==='ar:oui'||id==='ar:non'){try{localStorage.setItem(AR_KEY,id.slice(3));}catch(e){}S.msg=id==='ar:oui'?(S.ar?'Tu vois déjà ta pièce':'Au prochain passage dans le casque, tu verras ta pièce'):'Au prochain passage : la salle virtuelle';return;}
  if(id==='placemenu'){S.sub='place';S.focus='back';S.menuMoved=true;return;}
  if(id==='fenmenu'){S.sub='fen';S.focus='back';S.msg='';S.menuMoved=false;menuDefault();return;}
  if(id==='resetpads'){resetPlace('pads');S.msg='Pads remis en disposition Standard';return;}
  if(id==='resetkit'){resetPlace('kit');S.msg='Batterie remise devant toi';return;}
  if(id==='mainsmenu'){S.sub='mains';S.focus='mplay';return;}
  if(id==='exomenu'){S.sub='exo';S.focus='explay';return;}
  if(id==='explay'){start('exo');return;}
  if(id==='ecritmenu'){S.sub='ecrit';S.focus='ecplay';return;}
  if(id==='ec-'||id==='ec+'){api.setEc('step',id==='ec+'?1:-1);return;}
  if(/^ecrh:/.test(id)){api.setEc('rh',id.slice(5));return;}
  if(/^ecrep:/.test(id)){api.setEc('rep',+id.slice(6));return;}
  if(id==='ecplay'){
    if(api.ecOpts().rh==='tempo'){start('ecrit');return;}
    /* sans tempo : le menu se range, la suite s'affiche au-dessus de la batterie, on joue à son rythme */
    api.ecFree(true);S.ecFree=true;S.mini=true;S.sub='ecrit';return;
  }
  if(id==='ex-'||id==='ex+'){api.setExo('step',id==='ex+'?1:-1);return;}
  if(id==='exnew'){api.setExo('new');return;}
  if(/^i[gd][-+]$/.test(id)){api.setExo('ind',id.slice(1));return;}
  if(/^rep:/.test(id)){api.setExo('rep',+id.slice(4));return;}
  if(id==='spinmenu'){S.sub='spin';S.focus='spinstart';return;}
  if(id==='affmenu'){S.sub='aff';S.focus='back';return;}
  if(id==='spinstart'){startSpin(null);return;}
  if(id==='spinthumb'){startSpin('thumb');return;}
  if(id==='spinrev'){startSpin('reverse');return;}
  if(id==='spinreb'||id==='spinrebond'){startSpin('rebond');return;}
  if(id==='spinmoul'){startSpin('moulinet');return;}
  if(id==='spintwirl'){startSpin('twirl');return;}
  if(id==='spinprise'){startSpin('prise');return;}
  if(id==='back'){subBack();return;}
  if(id==='mplay'){start(true);return;}
  if(id==='mchain'){api.setMains('chain',!api.mainsOpts().chain);return;}
  if(/^m[lr]:/.test(id)){api.setMains(id[1],+id.slice(3));return;}
  if(id==='quit'){exit();return;}
  if(id==='src-'||id==='src+'){const L=api.sources();let i=L.findIndex(x=>x.id===o.rh);i=(i+(id==='src+'?1:L.length-1))%L.length;api.set('rh',L[i<0?0:i].id);}
  else if(id==='bpm-'||id==='bpm+')api.set('bpm',o.bpm+(id==='bpm+'?5:-5));
  else if(id==='tilt-'||id==='tilt+'){setTilt(S.tilt+(id==='tilt+'?0.05:-0.05));S.msg='';}
  else if(id==='roll-'||id==='roll+'){setRoll(Math.round((S.roll+(id==='roll+'?1:-1)*Math.PI/12)/(Math.PI/12))*(Math.PI/12));S.msg='';}
  else if(id==='pitch-'||id==='pitch+'){setPitch(Math.round((S.pitch+(id==='pitch+'?1:-1)*Math.PI/12)/(Math.PI/12))*(Math.PI/12));S.msg='';}
  else if(id==='dist-'||id==='dist+'){setDist(S.dOff+(id==='dist+'?0.1:-0.1));S.msg='';}
  else if(id==='haut-'||id==='haut+'){setHeight(S.hOff+(id==='haut+'?0.02:-0.02));S.msg='';}
  else if(id==='fx-'||id==='fx+')setFrame('frameX',S.frameX+(id==='fx+'?0.05:-0.05));
  else if(id==='fy-'||id==='fy+')setFrame('frameY',S.frameY+(id==='fy+'?0.05:-0.05));
  else if(id==='hzup-'||id==='hzup+')setHorizon('hzUp',S.hzUp+(id==='hzup+'?0.2:-0.2));
  else if(id==='hzside-'||id==='hzside+')setHorizon('hzSide',S.hzSide+(id==='hzside+'?0.2:-0.2));
  else if(id==='hzfar-'||id==='hzfar+')setHorizon('hzFar',S.hzFar+(id==='hzfar+'?0.3:-0.3));
  else if(id==='resetfen')resetFrame();
  else if(id==='resethor')resetHorizon();
  else if(id==='slow')api.set('slow',!o.slow);
  else if(id==='echo')api.set('echo',!o.echo);
  else if(id==='ghost')setGhost({non:'ecoute',ecoute:'avec',avec:'non'}[S.ghostMode]);
  else if(id==='myhands')setHandVis(S.handVis==='oui'?'non':'oui');
  else if(id==='ghostkick')setGhostKick(S.ghostKick?'non':'oui');
  else if(id==='hhfoot')api.set('hhFoot',!o.hhFoot);
  else{
    const [k,v]=id.split(':');
    if(k==='words'||k==='popAt')setJeux(k,v);
    else if(k==='mixOn'||k==='thin')api.set(k,v==='oui');
    else if(k==='thinSens'||k==='thinMax')api.set(k,v);
    else if(k==='lanes')setLanes(v);
    else if(k==='slowSens')api.set('slowSens',v);
    else if(k==='wave')setWave(v);
    else if(k==='ahead')setAhead(v);
    else if(k==='depart')setDepart(v);
    else if(k==='style')setStyle(v);
    else if(k==='cal')setCal(v);
    else if(k==='decor')setDecor(v);
    else if(k==='lay')setLayout(v);
    else if(k==='hv')setHandVis(v);
    else{api.set(k,v);if(k==='sound')api.play('tchak',1);}
  }
}
/* Drumstick Spin : les mains suivies remplacent la batterie. Il faut un casque (pas l'aperçu). */
/* essais et réussites, un par figure : poumtchak.spin.thumb, poumtchak.spin.reverse */
const spinStore=trick=>({
  get(){try{return JSON.parse(localStorage.getItem('poumtchak.spin.'+trick))||null;}catch(e){return null;}},
  set(v){try{localStorage.setItem('poumtchak.spin.'+trick,JSON.stringify(v));}catch(e){}}
});
function startSpin(trick){
  if(S.spin)return;
  if(!S.session){S.msg='Drumstick Spin a besoin d\'un casque : l\'aperçu n\'a pas de mains.';S.sub='spin';return;}
  S.sub=false;
  S.spin=SPIN.create({renderer:S.renderer,scene:S.scene,session:S.session,panel,drawPanel,play:(id,v)=>S.api.play(id,v),trick,store:trick?spinStore(trick):null,srcs:S.sticks.map(st=>st.src)});
  S.kit.visible=false;S.menu.mesh.visible=false;
  /* les rayons du menu ne servent pas pendant le mode */
  for(const st of S.sticks){if(st.line)st.line.visible=false;if(st.dot)st.dot.visible=false;if(st.holder)st.holder.visible=false;S.hover.delete(st);}
}
function stopSpin(){
  if(!S.spin)return;
  S.spin.dispose();S.spin=null;S.kit.visible=true;S.focus='play';refreshFists();
  /* étape de la séance : elle compte dès qu'on a joué au moins une minute */
  if(S.spinSs){const played=performance.now()-S.spinT0>=60e3;S.spinSs=null;
    const se=S.api.ssEnd&&S.api.ssEnd({p:100,quit:!played});if(se){S.ssD=se;S.sub='seance';S.focus=se.fin?'ssagain':'ssgo';}}
  for(const st of S.sticks)if(st.holder)st.holder.visible=true;
  /* un bouton encore enfoncé au retour ne compte pas : il faut le relâcher d'abord */
  for(const st of S.sticks)S.btnPrev.set(st,new Array(16).fill(true));
}
/* Choisir un fichier est impossible dans le casque : on revient à la page, sur le bouton d'import. */
function s_importPrompt(api){if(api.importPrompt)api.importPrompt();}
/* Pause : le son s'arrête et la partie se fige (l'horloge du son ne bouge plus). */
function pause(on){
  if(on===S.paused)return;
  if(on&&!S.api.gm.on)return;
  S.paused=on;S.api.pause(on);
  if(on)S.focus='resume';
}
/* Les rayons des manettes, visibles quand le menu est là. */
function addRay(st,i){
  const ctl=S.renderer.xr.getController(i);S.scene.add(ctl);
  const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-1)]);
  const line=new THREE.Line(g,new THREE.LineBasicMaterial({color:0x7BE3A6,transparent:true,opacity:0.8}));
  line.scale.z=2.5;ctl.add(line);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(0.008,8,6),new THREE.MeshBasicMaterial({color:0xffffff}));S.scene.add(dot);
  st.ray=ctl;st.line=line;st.dot=dot;
}
const _o=new THREE.Vector3(),_d=new THREE.Vector3(),_q=new THREE.Quaternion();
function rays(){
  for(const st of S.sticks){
    if(!st.ray)continue;
    const show=S.menu.mesh.visible&&!!st.src;
    st.line.visible=show;st.dot.visible=false;
    if(!show){S.hover.delete(st);continue;}
    st.ray.getWorldPosition(_o);st.ray.getWorldQuaternion(_q);_d.set(0,0,-1).applyQuaternion(_q);
    const m=menuAt(_o,_d);
    S.hover.set(st,m&&m.id||null);
    if(m&&m.hit){st.line.scale.z=m.hit.distance;st.dot.position.copy(m.hit.point);st.dot.visible=true;}else st.line.scale.z=2.5;
  }
}
/* Tests : un bouton du menu, comme si on l'avait visé. */
/* tests : le bout du doigt descend sur ce point du monde (puis un midiPad le lit) */
export function simTip(x,y,z){if(!S)return;const H=S.tipH||(S.tipH=new Map()),t=performance.now();H.set('sim',[{t:t-60,x,y:y+0.1,z},{t,x,y,z}]);}
export function simTipClear(){if(S&&S.tipH)S.tipH.delete('sim');}
export function simMove(dx,dz){if(S)moveBy(dx,dz);}
/* Tests « Installer » : déplacer un pad (dans le repère de la batterie, en mètres), changer sa taille,
   saisir la batterie à deux mains et la bouger de (dx, dy, dz) en tournant de deg degrés. */
export function simPadMove(lane,dx,dy,dz,r){
  if(!S||!placing())return false;const p=S.pads[lane];if(!p)return false;
  toPerso();movePad(p,p.P.x+dx,p.P.y+dy,p.P.z+dz);if(r)sizePad(p,r);savePerso();return true;
}
/* Tests : incliner un pad de ax degrés vers l'avant (autour de x) et az sur le côté (autour de z). */
export function simPadTilt(lane,ax,az){
  if(!S||!placing())return false;const p=S.pads[lane];if(!p||p.P.kick)return false;
  toPerso();padTurn(p,ax||az?new THREE.Quaternion().setFromEuler(new THREE.Euler(ax*Math.PI/180,0,az*Math.PI/180)):null);padPose(p);savePerso();return true;
}
export function simKitGrab(dx,dy,dz,deg){
  if(!S||!placing())return false;
  S.lift={mx:S.head.x,my:1,mz:S.head.z-0.4,ang:0,bx:S.base.x,bz:S.base.z,h0:S.hOff,y0:S.yOff};
  kitSet(dx,dy,dz,deg*Math.PI/180);S.lift=null;saveOffsets();return true;
}
export function simMenuMove(dx,dy,dz){if(!S||S.api.gm.on)return false;S.menu.mesh.position.x+=dx;S.menu.mesh.position.y+=dy;S.menu.mesh.position.z+=dz;S.menuMoved=true;return true;}
export function simFrameMove(dx,dy){return S?setFrame('frameX',S.frameX+dx):false;}
export function simHzGrab(dx,dy,dz){if(!S)return false;const st={tip:new THREE.Object3D()};S.kit.add(st.tip);S.kit.updateMatrixWorld(true);const ok=hzGrab(st,true);st.tip.position.set(dx,dy,dz);st.tip.updateMatrixWorld(true);hzGrab(st,true);hzGrab(st,false);S.kit.remove(st.tip);return ok;}
export function simHorizonMove(up,side){return S?setHorizon('hzUp',S.hzUp+up)&&setHorizon('hzSide',S.hzSide+side):false;}
export function simRoll(deg){if(S)setRoll(deg*Math.PI/180);}
export function simPitch(deg){if(S)setPitch(deg*Math.PI/180);}
/* Tests : placer les yeux de l'aperçu (position, point regardé, haut de la tête, dans la batterie), puis replacer les couloirs. */
export function simEye(pos,at,up){
  if(!S)return false;const c=S.camera,k=S.kit;k.updateMatrixWorld(true);
  c.position.copy(k.localToWorld(new THREE.Vector3(...pos)));
  c.up.copy(new THREE.Vector3(...up).applyQuaternion(k.getWorldQuaternion(new THREE.Quaternion())));
  c.lookAt(k.localToWorld(new THREE.Vector3(...at)));c.updateMatrixWorld(true);
  for(const p of S.pads)padPose(p);return true;
}
/* Tests : pour chaque pad, l'angle (degrés) entre l'arrivée des notes et le regard vers le pad (petit = note cachée derrière le pad). */
export function laneView(){
  if(!S)return [];const F=eyeFrame();
  return S.pads.filter(p=>!p.P.kick).map(p=>{const vp=p.base.clone().sub(F.E).normalize();return Math.round(p.dir.angleTo(vp)*180/Math.PI);});
}
export function simTurn(dir){if(S)turnBy(dir>0?-TURN:TURN);}
export function menuHold(id){if(S&&S.menu.mesh.visible){S.hover.set('souris',id);menuDo(id);S.hold={st:'ptr',btn:0,id,last:performance.now(),n:0};S.ptrHeld=true;}}
export function menuRelease(){if(S){S.ptrHeld=false;}}
export function simDecor(o){if(S)S.decorForce=o||null;}
/* même règle que l'affichage : le menu est là dès qu'il y a un menu (pas besoin d'attendre l'image suivante) */
export function menuPress(id){if(S&&!S.spin&&menuMode())menuDo(id);}
export function simHover(id){if(S)S.hover.set('souris',id||null);}
export function menuPng(){return S?S.menu.cv.toDataURL():null;} /* tests et captures */
export function menuIds(){return S?menuNow().filter(b=>b.id).map(b=>b.id):[];}

/* Tests automatiques et aperçu : un coup de baguette simulé sur le pad d'un couloir,
   au-dessus puis en dessous de sa surface, deux images de suite. */
/* un point donné dans le repère du pad, renvoyé dans le repère de la batterie */
function padPt(p,x,y,z){const v=new THREE.Vector3(x,y,z).applyQuaternion(p.g.quaternion).add(p.g.position);return [v.x,v.y,v.z];}
export function simStrike(lane){
  if(!S)return false;
  const p=S.pads[lane];if(!p)return false;
  if(p.P.kick){strike(p,S.api.atPerf(performance.now()),null);return true;}
  const t=performance.now(),at=dy=>padPt(p,0,0.02+dy,0);
  /* la pointe descend à 3 m/s (le long de la normale du pad) et passe sa surface maintenant */
  S.simQueue.push([...at(0.03),t-10],[...at(-0.03),t+10],[...at(0.2),t+60]);
  return true;
}
/* Tests : la pointe de baguette simulée suit un chemin, en coordonnées relatives au centre d'un pad :
   [dx, dy au-dessus de la surface, dz, ms]. Renvoie les ids des pads frappés (lus après coup avec simHits). */
export function simPath(lane,pts){
  if(!S)return false;
  const p=S.pads[lane];if(!p)return false;
  const t=performance.now();
  S.simStrict=true;S.hitLog=[];
  for(const st of S.sticks)if(st.sim){st.prev=null;st.last=null;st.armed.clear();}
  for(const q of pts)S.simQueue.push([...padPt(p,q[0],0.02+q[1],q[2]),t+q[3]]);
  return true;
}
export function simHits(){return S?(S.hitLog||[]).slice():[];}
export function padAt(lane){if(!S)return null;const c=S.pads[lane].g.position;return {x:+c.x.toFixed(3),y:+c.y.toFixed(3),z:+c.z.toFixed(3),r:S.pads[lane].P.r};}
/* écart entre le bas du menu et le haut de la grosse caisse, vus depuis les yeux (positif : rien n'est caché) */
function menuKickGap(){
  const kp=S.pads.find(p=>p.P.kick),m=S.menu.mesh;if(!kp||!S.base)return null;
  headPose();kickTop(kp);
  const dk=(_mk.x-_mh.x)*_mf.x+(_mk.z-_mh.z)*_mf.z,d=(m.position.x-_mh.x)*_mf.x+(m.position.z-_mh.z)*_mf.z;
  if(dk<=0.2||dk>=d)return 1;
  return +(m.position.y-MH/200*m.scale.y*Math.cos(0.12)-(_mh.y+(_mk.y-_mh.y)*d/dk)).toFixed(3);
}
export function debug(){
  if(!S)return null;
  const w=v=>[+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)];
  return {headKicks:S.headKicks||0,frames:S.frames||0,frameMs:+(S.dt||0).toFixed(1),calls:S.renderer.info.render.calls,tris:S.renderer.info.render.triangles,tilt:S.tilt,xr:!!S.session,spin:!!S.spin,spinInfo:S.spin?S.spin.debug():null,yaw:+(S.base?S.base.yaw:0).toFixed(3),pitch:+(S.pitch||0).toFixed(3),menuPos:w(S.menu.mesh.position),headW:w(S.renderer.xr.isPresenting?S.renderer.xr.getCamera().getWorldPosition(new THREE.Vector3()):S.camera.position),menuKickGap:menuKickGap(),menuMoved:!!S.menuMoved,frame:[S.frameX,S.frameY],horizon:[S.hzUp,S.hzSide,S.hzFar],hzMark:!!(S.hzM&&S.hzM.visible),uiLocked:!!S.api.gm.on,roll:+(S.roll||0).toFixed(3),kitPos:w(S.kit.position),exoGuide:{stand:!!(S.stand&&S.stand.mesh.visible),halos:S.halos?S.halos.filter(m=>m.visible).map(m=>'#'+m.material.color.getHexString()+'@'+m.material.opacity):[],route:S.routes?['l','r'].map(h=>S.routes[h].nums.filter(m=>m.visible).length):[]},
    padsWorld:S.pads.map(p=>w(p.g.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,p.P.kick?0:0.02,0)))),
    tips:S.sticks.filter(s=>!s.sim).map(s=>s.src?{hand:s.hand,pos:w(s.tip.getWorldPosition(new THREE.Vector3()))}:null),
    checked:[...S.checked],placed:S.placed,ecFree:!!S.ecFree,calm:+(S.calm.visible?S.calm.material.opacity:0).toFixed(2),calmRim:'#'+S.calmRim.material.color.getHexString(),sub:S.sub||false,ss:S.ssD?{dur:S.ssD.dur,i:S.ssD.i,fin:S.ssD.fin,done:S.ssD.keys.map(x=>x.done),last:S.ssD.last&&S.ssD.last.k}:null,pcE:S.pcE||null,pcL:S.pcL?{h:S.pcL.h,fb:S.pcL.fb,n:S.pcL.n}:null,pcCh:S.pcCh,pcSel:S.pcSel||null,cal:S.cal,fit:!!S.fit,recenters:S.recenters||0,padH:S.padH,notes:S.notes.size,active:[...S.active],menu:S.menu.mesh.visible,hud:S.hud.mesh.visible,result:S.result,msg:S.msg,pads:S.pads.map(p=>p.P.id),layout:S.layout,style:S.style,decor:S.decor,bg:S.scene.background?S.scene.background.getHexString():'ar',vraie:realOn(),anchorAsk:!!S.anchorAsk,cal2:S.cal2?Object.keys(S.cal2):null,focus:S.focus,padOk:S.padOk||0,ar:!!S.ar,decorsBuilt:Object.keys(S.decors),flames:S.decors.chapelle?S.decors.chapelle.flames.filter(f=>f.visible).length:0,moved:+(S.moved||0).toFixed(3),padTilt:S.pads.map(p=>+(new THREE.Vector3(0,1,0).applyQuaternion(p.g.quaternion).angleTo(new THREE.Vector3(0,1,0))*180/Math.PI).toFixed(1)),offs:[S.hOff,S.dOff,S.sOff,S.yOff].map(v=>+(v||0).toFixed(3)),turns:S.turns||0,padR:S.pads.map(p=>+p.P.r.toFixed(3)),rejected:S.rejected||0,swapped:S.swapped||0,handVis:S.handVis,fists:S.sticks.filter(st=>st.fist&&st.fist.visible).length,banners:S.banners.slice(),hudText:S.hudText||'',espText:S.espText||'',watch:S.api.gm.watch?S.api.gm.watch.kind:'',autoNext:S.autoNext||0,echoFlashes:S.echoFlashes||0,ghostOn:S.ghostOn,ghostMode:S.ghostMode,ghostKick:S.ghostKick,pedal:S.ghost?{v:S.ghost.pedal.visible,press:S.ghost.press,presses:S.ghost.presses||0}:null,prise:!!SPIN.loadPrise(),pieds:S.ghost&&S.ghost.plan?S.ghost.plan.kick.length:0,hhPedal:S.ghost?{v:S.ghost.feet.hhf.pedal.visible,presses:S.ghost.feet.hhf.presses,n:S.ghost.plan?S.ghost.plan.hhf.length:0}:null,fistPrise:[...FISTS].filter(g=>g.parent&&g.userData.prise).length,ghost:S.ghost?S.ghost.hands.map(h=>({grip:h.fist&&h.fist.userData.gripErr,fist:!!(h.fist&&h.fist.visible),v:h.g.visible,lift:+(h.lift||0).toFixed(3),ring:h.ring.visible})):[],echoPhase:S.echoPhase||'',histText:S.histText||'',coText:S.coText||'',coShown:!!(S.coP&&S.coP.mesh.visible),histShown:!!(S.histP&&S.histP.mesh.visible),hist:S.hist?S.hist.length:0,shells:S.pads.filter(p=>p.shell&&p.shell.visible).length,lanes:S.pads.filter(p=>p.lane.visible).length,depart:S.depart,laneLen:S.pads.map(p=>+laneLen(p).toFixed(2)),lanesMode:S.lanes,hint:S.hint||'',waveMode:S.wave,aheadMode:S.ahead,autoNotes:S.api.gm.on&&S.api.gm.chart?S.api.gm.chart.notes.filter(n=>n.auto).length:0,ghostPads:S.ghost&&S.ghost.plan?[...new Set([...S.ghost.plan.left,...S.ghost.plan.right].map(h=>h.pad.P.id))]:[]};
}
/* Tests : le nombre d'images dessinées depuis l'entrée en VR. */
export function frames(){return S?S.frames||0:0;}
/* Tests : les mains suivies par Drumstick Spin. */
export function spinDebug(){return S&&S.spin?S.spin.debug():null;}
/* La page : P ou Échap pendant une partie en VR met en pause (ou reprend). */
export function togglePause(){if(S&&S.api.gm.on)pause(!S.paused);}
export function state(){return S?{mode:menuMode(),focus:S.focus,paused:S.paused,mini:S.mini}:null;}
/* aide des tests et des captures : en aperçu, rapproche la caméra d'une main fantôme (0 gauche, 1 droite) */
export function simLook(i,dx,dy,dz){
  const G=S&&S.ghost;if(!G||!S.camera)return false;
  const p=new THREE.Vector3();G.hands[i].g.getWorldPosition(p);
  S.camera.position.set(p.x+(dx||0.2),p.y+(dy||0.15),p.z+(dz||0.35));S.camera.lookAt(p);return true;
}
/* Tests : l'image du tableau « L'Esprit explique » (Toi / L'Esprit). */
export function espImage(){return S&&S.espP&&S.espP.mesh.visible?S.espP.cv.toDataURL('image/png'):null;}
