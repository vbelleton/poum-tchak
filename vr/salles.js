/* Poum Tchak VR : les salles en plus de la Chapelle, de la Colline et de la Nuit.
   Chaque salle se construit seulement quand on la choisit (rien à payer pour celles qu'on n'utilise pas)
   et reste légère pour le Quest 2 : géométries fusionnées, une poignée d'appels de dessin, pas d'ombres.

   Elles vivent avec la partie, comme les autres :
     K.prog   0..1  l'avancée du chant
     K.gauge  0..1  la jauge
     K.streak       la série de coups justes
     K.pulse  0..1  un petit sursaut à chaque coup juste (redescend tout seul)
     K.beat   0..1  où on en est dans le temps de la musique (0 = sur le temps), K.beatN le numéro du temps ;
                    hors partie, un tempo calme pour que la salle reste vivante

   Repère : origine au sol sous le joueur, -z devant lui. La batterie et les couloirs occupent
   à peu près x -1.5..1.5, z 0.5..-4 : rien de solide n'est posé dans cette zone. */
import * as THREE from './three.module.min.js';
import { mergeGeometries } from './addons/utils/BufferGeometryUtils.js';

/* un générateur pseudo-aléatoire fixe : la salle est la même à chaque visite */
function rand(seed){let r=seed>>>0||1;return()=>{r=(r*1664525+1013904223)>>>0;return r/4294967296;};}
/* place une géométrie (position, rotation, échelle) avant de la fusionner avec d'autres */
function put(geo,x,y,z,rx,ry,rz,sx,sy,sz){
  const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(sx||1,sy||sx||1,sz||sx||1));
  return geo.applyMatrix4(m);
}
function merged(list,mat,parent){const m=new THREE.Mesh(mergeGeometries(list,false),mat);parent.add(m);for(const g of list)g.dispose();return m;}
/* une petite tache lumineuse ronde, pour les lucioles, les briquets et les nébuleuses */
let glowTex=null;
function glow(){
  if(glowTex)return glowTex;
  const cv=document.createElement('canvas');cv.width=cv.height=64;const cx=cv.getContext('2d');
  const gr=cx.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.3,'rgba(255,255,255,0.55)');gr.addColorStop(1,'rgba(255,255,255,0)');
  cx.fillStyle=gr;cx.fillRect(0,0,64,64);glowTex=new THREE.CanvasTexture(cv);return glowTex;
}
const add=(mat)=>Object.assign(mat,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
const tmpM=new THREE.Matrix4(),tmpQ=new THREE.Quaternion(),tmpE=new THREE.Euler(),tmpV=new THREE.Vector3(),tmpS=new THREE.Vector3(1,1,1),tmpC=new THREE.Color();

/* ---------------- Louange : une salle d'église claire, la foule devant l'estrade ----------------
   Le joueur est sur l'estrade en bois, face à l'assemblée ; les fenêtres (stores verticaux) sont à sa droite,
   le plafond blanc a des poutres en bois. La foule vit tout le temps : elle se balance sur le temps,
   frappe dans ses mains pendant les séries, et lève les mains quand ça dure. */
function canvasTex(w,h,draw,rx,ry){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);return t;
}
function planks(cx,w,h,base){
  const R=rand(9);cx.fillStyle=base;cx.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=32){const off=R()*w;
    for(let x=-off;x<w;x+=160){cx.fillStyle='hsl(32,'+(35+R()*15)+'%,'+(52+R()*12)+'%)';cx.fillRect(x+1,y+1,158,30);}
    cx.fillStyle='rgba(60,40,20,0.35)';cx.fillRect(0,y,w,1.5);}
}
/* ---------------- Des petits bonshommes, en instances (8 appels de dessin pour toute une foule) ----------------
   deux jambes (pantalon) qui plient sur le temps, un buste (haut), le cou et la tête (peau), des cheveux,
   deux bras (manches) et deux mains (peau). Chacun regarde vers +z (le joueur).
   spots : [{x,z}] ; o : couleurs (shirts, pants, skins, hairs), y0 (le sol), float (en apesanteur), helmet. */
const CROWD_C={
  shirts:[0xE07A5F,0x3D85C6,0x81B29A,0xF2CC8F,0x9C89B8,0xF0A6CA,0x5FB3B3,0xE9C46A,0xF4A261,0x6D9DC5,0xB5838D,0x90BE6D,0xFFFFFF,0xD62828],
  pants:[0x2B2D42,0x3A4A6B,0x4A4E69,0x5C4033,0x1D3557,0x6B705C,0xC9B79C],
  skins:[0xFFDBAC,0xF1C27D,0xE0AC69,0xC68642,0x8D5524,0x5C3A21],
  hairs:[0x1B1B1B,0x3B2417,0x6A4B2A,0xC8A165,0x9E9E9E,0x8B3A1A]};
function makeCrowd(g,spots,R,o){
  o=Object.assign({},CROWD_C,o||{});
  const C={helmet:!!o.helmet,y0:o.y0??-0.35,float:o.float||0,ppl:spots.map(s=>({x:s.x,z:s.z,h:0.9+R()*0.2,w:0.9+R()*0.25,ph:R()*6.28,sp:0.85+R()*0.3,raise:R(),clap:R(),jump:R(),lag:R()*0.12,kid:R()<(o.kids??0.1),look:R()*6.28}))};
  const ppl=C.ppl,N=ppl.length;
  const mk=(geo,n,mat)=>{const m=new THREE.InstancedMesh(geo,mat||new THREE.MeshLambertMaterial({color:0xffffff}),n);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;g.add(m);return m;};
  /* jambe : accrochée à la hanche (le pivot en haut), avec la chaussure au bout */
  const pLegG=mergeGeometries([new THREE.CapsuleGeometry(0.068,0.66,3,8).translate(0,-0.4,0),new THREE.BoxGeometry(0.11,0.07,0.22).translate(0,-0.8,0.05)]);
  /* buste : des hanches aux épaules, un peu plus large en haut */
  const torsoG=new THREE.LatheGeometry([[0,0],[0.15,0],[0.17,0.1],[0.16,0.3],[0.19,0.48],[0.17,0.56],[0.07,0.6],[0,0.6]].map(([x,y])=>new THREE.Vector2(x,y)),14);torsoG.scale(1,1,0.72);
  const headG=mergeGeometries([new THREE.SphereGeometry(0.115,14,10).scale(0.92,1.05,1),new THREE.CylinderGeometry(0.045,0.05,0.1,8).translate(0,-0.13,0),new THREE.SphereGeometry(0.02,6,4).translate(0,-0.01,0.11)]);
  /* cheveux : une calotte, courte ou longue (descend dans le dos) ; ou un casque d'astronaute (bulle + visière dorée) */
  const hairG=o.helmet?[new THREE.SphereGeometry(0.19,16,12).translate(0,0.01,0),new THREE.SphereGeometry(0.15,14,8,-Math.PI*0.4,Math.PI*0.8,Math.PI*0.25,Math.PI*0.4).translate(0,0.01,0.05)]
    :[new THREE.SphereGeometry(0.124,14,8,0,Math.PI*2,0,Math.PI*0.48).translate(0,0.012,-0.008),
    mergeGeometries([new THREE.SphereGeometry(0.126,14,8,0,Math.PI*2,0,Math.PI*0.55).translate(0,0.01,-0.01),new THREE.BoxGeometry(0.2,0.24,0.06).translate(0,-0.1,-0.09)])];
  const armG=new THREE.CapsuleGeometry(0.05,0.5,3,8).translate(0,0.27,0);
  const handG=new THREE.SphereGeometry(0.048,8,6);
  C.legs=mk(pLegG,N*2);C.torso=mk(torsoG,N);C.head=mk(headG,N);C.arm=mk(armG,N*2);C.hand=mk(handG,N*2);
  if(o.helmet){C.hairS=mk(hairG[0],N,new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.28,roughness:0.05,metalness:0.2,depthWrite:false}));C.hairL=mk(hairG[1],N,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.2,metalness:0.8}));}
  else{C.hairS=mk(hairG[0],N);C.hairL=mk(hairG[1],N);}
  const pick=a=>a[Math.floor(R()*a.length)];
  ppl.forEach((p,i)=>{
    const sh=pick(o.shirts),pa=pick(o.pants),sk=pick(o.skins),ha=pick(o.hairs);
    p.long=!o.helmet&&R()<0.4;
    for(const k of [0,1]){C.legs.setColorAt(2*i+k,tmpC.set(pa));C.arm.setColorAt(2*i+k,tmpC.set(sh));C.hand.setColorAt(2*i+k,tmpC.set(o.gloves||sk));}
    C.torso.setColorAt(i,tmpC.set(sh));C.head.setColorAt(i,tmpC.set(sk));
    C.hairS.setColorAt(i,tmpC.set(o.helmet?0xffffff:ha));C.hairL.setColorAt(i,tmpC.set(o.helmet?0xF2BB4A:ha));
  });
  return C;
}
const _up=new THREE.Vector3(0,1,0),_dir=new THREE.Vector3();
/* chaque image : sur le temps, les genoux plient, le poids passe d'un pied à l'autre ; avec la série, ils tapent dans les mains,
   lèvent les mains, puis sautent ; en apesanteur (float), ils flottent et tournent doucement */
function updateCrowd(C,K,s){
  const D=C;
  const energy=Math.min(1,K.streak/20);
  /* le temps de la musique : un battement (b 0..1) ; au repos, un tempo calme */
  const clapOn=K.streak>=4,raiseOn=K.streak>=12;
  const jumpOn=K.streak>=24,zero=tmpS.set(0,0,0).clone();
  D.ppl.forEach((p,i)=>{
    const k=p.kid?0.68:1,H=p.h*k,ph=(K.beat+p.lag)%1,beat=Math.pow(1-ph,3);   /* un petit coup sur chaque temps */
    const side=Math.sin((K.beatN+K.beat+p.lag)*Math.PI+p.ph);                  /* le poids passe d'un pied à l'autre, un temps sur deux */
    const dip=beat*(0.025+0.05*energy);                                         /* les genoux plient sur le temps */
    const hop=jumpOn&&p.jump<0.15+0.35*energy?Math.max(0,Math.sin(ph*Math.PI))*0.12*(p.kid?1.6:1):0;
    const fl=C.float?C.float*(Math.sin(s*0.6*p.sp+p.ph)*0.6+0.8):0;
    const x=p.x+side*0.03*(0.5+energy),z=p.z,y0=C.y0+hop+fl;
    const hipY=y0+(0.82-dip)*H,sway=side*(0.04+0.05*energy);
    /* les jambes : la hanche descend, les pieds restent au sol, la jambe d'appui penche un peu */
    for(const sd of [-1,1]){
      const bend=dip*1.6+(sd*side>0?0.05:0);
      tmpQ.setFromEuler(tmpE.set(-bend,0,-side*0.05));
      tmpM.compose(tmpV.set(x+sd*0.09*p.w*H,hipY,z),tmpQ,tmpS.set(p.w,H*(1-dip*0.4),1));D.legs.setMatrixAt(2*i+(sd>0?1:0),tmpM);
    }
    /* le buste se balance, la tête hoche sur le temps et regarde un peu autour */
    tmpQ.setFromEuler(tmpE.set(0.04*beat*energy,0,sway));
    tmpM.compose(tmpV.set(x,hipY,z),tmpQ,tmpS.set(p.w*H,H,p.w*H));D.torso.setMatrixAt(i,tmpM);
    const top=0.6*H,hx=x-Math.sin(sway)*(top+0.17*H),hy=hipY+Math.cos(sway)*(top+0.17*H);
    tmpQ.setFromEuler(tmpE.set(-0.15*beat*(0.4+energy),Math.sin(s*0.3+p.look)*0.35,sway*1.6));
    tmpM.compose(tmpV.set(hx,hy,z),tmpQ,tmpS.set(H,H,H));D.head.setMatrixAt(i,tmpM);
    (p.long?D.hairL:D.hairS).setMatrixAt(i,tmpM);
    if(C.helmet)D.hairL.setMatrixAt(i,tmpM);else{tmpM.compose(tmpV.set(hx,hy,z),tmpQ,zero);(p.long?D.hairS:D.hairL).setMatrixAt(i,tmpM);}
    /* les bras : le long du corps en se balançant, ou ils frappent dans les mains, ou levés et ils saluent */
    const raised=raiseOn&&p.raise<0.25+0.6*energy,clapping=!raised&&clapOn&&p.clap<0.35+0.6*energy;
    for(const sd of [-1,1]){
      const shx=x+Math.cos(sway)*sd*0.17*p.w*H-Math.sin(sway)*0.54*H,shy=hipY+Math.sin(sway)*sd*0.17*p.w*H+Math.cos(sway)*0.54*H;
      if(raised)_dir.set(sd*(0.35+0.12*Math.sin(s*2.2+p.ph)),1,0.25+0.12*Math.sin((K.beatN+K.beat)*Math.PI+sd)).normalize();
      else if(clapping){const open=Math.abs(Math.sin(ph*Math.PI));_dir.set(-sd*(0.3-0.26*open),0.5,0.85).normalize();}  /* les mains se rejoignent sur le temps */
      else _dir.set(sd*(0.16+0.04*Math.sin(s+p.ph)),-1,0.1+0.1*Math.sin((K.beatN+K.beat)*Math.PI+p.ph+sd*1.5)*(0.4+energy)).normalize();
      tmpQ.setFromUnitVectors(_up,_dir);
      const L=0.56*H,j=2*i+(sd>0?1:0);
      tmpM.compose(tmpV.set(shx,shy,z),tmpQ,tmpS.set(H,H,H));D.arm.setMatrixAt(j,tmpM);
      tmpM.compose(tmpV.set(shx+_dir.x*L,shy+_dir.y*L,z+_dir.z*L),tmpQ,tmpS.set(H,H,H));D.hand.setMatrixAt(j,tmpM);
    }
  });
  for(const m of [D.torso,D.hand,D.hairS,D.hairL])m.instanceMatrix.needsUpdate=true;
  for(const m of [D.legs,D.head,D.arm])m.instanceMatrix.needsUpdate=true;
}

function buildLouange(g){
  const D={};
  const white=new THREE.MeshBasicMaterial({color:0xE9E6DF});
  /* sols : l'estrade (y 0, sous le joueur) et la salle, 35 cm plus bas */
  const floorT=canvasTex(256,256,(cx,w,h)=>planks(cx,w,h,'#B98E5F'),6,6);
  const floorM=new THREE.MeshLambertMaterial({map:floorT});
  const hall=new THREE.Mesh(new THREE.PlaneGeometry(18,26),floorM);hall.rotation.x=-Math.PI/2;hall.position.set(0,-0.35,-8);g.add(hall);
  const stT=canvasTex(256,256,(cx,w,h)=>planks(cx,w,h,'#9A6B3E'),3,2);
  const stage=new THREE.Mesh(new THREE.BoxGeometry(11,0.35,7),[new THREE.MeshLambertMaterial({color:0x7A5230}),new THREE.MeshLambertMaterial({color:0x7A5230}),new THREE.MeshLambertMaterial({map:stT}),white,new THREE.MeshLambertMaterial({color:0x7A5230}),white]);
  stage.position.set(0,-0.175,0.5);g.add(stage);
  /* les murs : derrière le joueur (croix en bois, écran), à gauche (porte), au fond ; à droite, les fenêtres */
  const W=[];
  W.push(put(new THREE.BoxGeometry(18,4.4,0.2),0,1.85,4.1));      /* derrière l'estrade */
  W.push(put(new THREE.BoxGeometry(18,4.4,0.2),0,1.85,-21));      /* au fond de la salle */
  W.push(put(new THREE.BoxGeometry(0.2,4.4,25),-9,1.85,-8.5));    /* à gauche */
  /* à droite : un mur bas, des montants entre les fenêtres, et le haut */
  W.push(put(new THREE.BoxGeometry(0.2,0.6,25),9,-0.05,-8.5),put(new THREE.BoxGeometry(0.2,1.2,25),9,3.45,-8.5));
  for(let z=3.5;z>-21;z-=3.5)W.push(put(new THREE.BoxGeometry(0.22,2.6,0.5),9,1.55,z));
  merged(W,white,g);
  /* les fenêtres : des stores verticaux clairs, la lumière du jour derrière */
  const blindT=canvasTex(64,64,(cx,w,h)=>{cx.fillStyle='#FFFFFF';cx.fillRect(0,0,w,h);for(let x=0;x<w;x+=8){cx.fillStyle='rgba(170,175,185,0.55)';cx.fillRect(x,0,1.5,h);}},6,1);
  D.winM=new THREE.MeshBasicMaterial({map:blindT,color:0xDDE6F0});
  for(let z=1.75;z>-21;z-=3.5){const m=new THREE.Mesh(new THREE.PlaneGeometry(3,2.6),D.winM);m.position.set(8.88,1.55,z);m.rotation.y=-Math.PI/2;g.add(m);}
  /* la lumière qui entre par les fenêtres, sur le sol */
  D.sunM=add(new THREE.MeshBasicMaterial({color:0xFFF3D8,opacity:0.12,map:glow()}));
  for(let z=1.75;z>-21;z-=3.5){const m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,5),D.sunM);m.rotation.x=-Math.PI/2;m.position.set(6.3,-0.33,z-0.6);g.add(m);}
  /* le plafond en dalles blanches, les poutres en bois, les panneaux lumineux */
  const ceilT=canvasTex(128,128,(cx,w,h)=>{cx.fillStyle='#F4F3EF';cx.fillRect(0,0,w,h);cx.strokeStyle='#CFCCC4';cx.lineWidth=2;for(let i=0;i<=w;i+=32){cx.beginPath();cx.moveTo(i,0);cx.lineTo(i,h);cx.stroke();cx.beginPath();cx.moveTo(0,i);cx.lineTo(w,i);cx.stroke();}},9,13);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(18,26),new THREE.MeshBasicMaterial({map:ceilT,color:0xE6E4DE}));ceil.rotation.x=Math.PI/2;ceil.position.set(0,4.05,-8);g.add(ceil);
  /* chaque poutre traverse la salle sous le plafond ; deux jambes de force partent du haut des murs et montent vers elle */
  const beams=[];for(const z of [2,-5,-12,-19]){
    beams.push(put(new THREE.BoxGeometry(18,0.26,0.24),0,3.9,z));
    for(const s of [-1,1]){const x0=s*8.9,y0=3.0,x1=s*6.2,y1=3.8,L=Math.hypot(x1-x0,y1-y0);beams.push(put(new THREE.BoxGeometry(L,0.2,0.2),(x0+x1)/2,(y0+y1)/2,z,0,0,Math.atan2(y1-y0,x1-x0)+(s>0?Math.PI:0)));}
  }
  merged(beams,new THREE.MeshLambertMaterial({color:0xA8713C}),g);
  D.lampM=new THREE.MeshBasicMaterial({color:0xFFFFFF});
  const lamps=[];for(let z=0;z>-20;z-=3.2)for(const x of [-4.5,0,4.5])lamps.push(put(new THREE.PlaneGeometry(1.2,0.6),x,4.03,z,Math.PI/2,0,0));
  merged(lamps,D.lampM,g);
  /* derrière le joueur : la croix en bois, l'écran, des plantes */
  const wood=new THREE.MeshLambertMaterial({color:0xB07A3E});
  merged([put(new THREE.BoxGeometry(0.16,2.2,0.1),-3,1.6,3.95),put(new THREE.BoxGeometry(1.1,0.16,0.1),-3,2.1,3.95)],wood,g);
  D.scr=new THREE.MeshBasicMaterial({color:0xE8E4D8});
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.8),D.scr);scr.position.set(1.5,2.4,3.98);scr.rotation.y=Math.PI;g.add(scr);
  const pot=[],leaf=[];
  for(const [x,z] of [[-5,3.4],[5,3.4],[8.2,-1],[-8.2,-1]]){
    const y=z>3?0:-0.35;pot.push(put(new THREE.CylinderGeometry(0.22,0.17,0.4,10),x,y+0.2,z));
    for(let k=0;k<7;k++)leaf.push(put(new THREE.ConeGeometry(0.09,0.9,5),x+Math.cos(k)*0.18,y+0.75,z+Math.sin(k)*0.18,Math.sin(k)*0.4,0,Math.cos(k)*0.4));
  }
  merged(pot,new THREE.MeshLambertMaterial({color:0xEDE6D6}),g);
  merged(leaf,new THREE.MeshLambertMaterial({color:0x4E8A3A,flatShading:true}),g);
  /* les chaises (assise beige, pieds en métal), en rangées avec une allée au milieu */
  const R=rand(21),seats=[];
  for(let row=0;row<8;row++)for(let c=0;c<12;c++){
    const x=(c<6?-7.2+c*0.95:1.6+(c-6)*0.95),z=-5-row*1.6;
    seats.push({x,z});
  }
  const chairG=mergeGeometries([put(new THREE.BoxGeometry(0.45,0.05,0.42),0,0.45,0),put(new THREE.BoxGeometry(0.45,0.42,0.05),0,0.7,-0.22,-0.12,0,0)]);
  const legG=mergeGeometries([put(new THREE.CylinderGeometry(0.012,0.012,0.47,4),-0.2,0.23,0.18),put(new THREE.CylinderGeometry(0.012,0.012,0.47,4),0.2,0.23,0.18),put(new THREE.CylinderGeometry(0.012,0.012,0.7,4),-0.2,0.35,-0.2),put(new THREE.CylinderGeometry(0.012,0.012,0.7,4),0.2,0.35,-0.2)]);
  const chairs=new THREE.InstancedMesh(chairG,new THREE.MeshLambertMaterial({color:0xE3CDA6}),seats.length),legs=new THREE.InstancedMesh(legG,new THREE.MeshLambertMaterial({color:0xB8BCC4}),seats.length);
  seats.forEach((s,i)=>{tmpM.compose(tmpV.set(s.x,-0.35,s.z-0.35),tmpQ.identity(),tmpS.set(1,1,1));chairs.setMatrixAt(i,tmpM);legs.setMatrixAt(i,tmpM);});
  g.add(chairs,legs);
  /* l'assemblée : de vrais petits bonshommes (voir makeCrowd) */
  D.crowd=makeCrowd(g,seats.filter(()=>R()<0.82).map(s=>({x:s.x+(R()-0.5)*0.1,z:s.z})),R);
  D.bg=new THREE.Color(0xE9E6DF);
  return D;
}
function updateLouange(D,K,t,scene){
  const s=t/1000,energy=Math.min(1,K.streak/20),lit=0.75+0.25*K.prog*K.gauge;
  scene.background.copy(D.bg);scene.fog.color.copy(D.bg);
  D.lampM.color.setScalar(0.85+0.15*lit+0.1*K.pulse);
  D.winM.color.setRGB(0.82+0.18*lit,0.88+0.12*lit,0.94+0.06*lit);
  D.sunM.opacity=0.06+0.16*K.gauge*K.prog;
  D.scr.color.setHSL(0.12+0.5*K.prog,0.35,0.78+0.1*K.pulse);
  updateCrowd(D.crowd,K,s);
}

/* ---------------- Plage : la mer au coucher du soleil ---------------- */
function buildPlage(g){
  const D={};
  const sand=new THREE.Mesh(new THREE.PlaneGeometry(56,20),new THREE.MeshStandardMaterial({color:0xD8C08E,roughness:1}));
  sand.rotation.x=-Math.PI/2;sand.position.set(0,0.001,-3);g.add(sand);
  /* la mer : une grande nappe dont les vagues bougent (facettes, pas de calcul de normales à chaque image) */
  const seaG=new THREE.PlaneGeometry(64,26,32,13);seaG.rotateX(-Math.PI/2);seaG.translate(0,-0.15,-25);
  D.sea=new THREE.Mesh(seaG,new THREE.MeshStandardMaterial({color:0x2D6A8A,roughness:0.35,metalness:0.1,flatShading:true}));g.add(D.sea);
  D.base=Float32Array.from(seaG.attributes.position.array);
  /* l'écume qui arrive sur le sable */
  D.foam=[];
  for(let i=0;i<3;i++){const f=new THREE.Mesh(new THREE.PlaneGeometry(50,1.8),add(new THREE.MeshBasicMaterial({color:0xffffff,opacity:0,map:glow()})));f.rotation.x=-Math.PI/2;g.add(f);D.foam.push(f);}
  /* le soleil, et son reflet sur l'eau */
  D.sun=new THREE.Mesh(new THREE.SphereGeometry(1.8,24,16),new THREE.MeshBasicMaterial({color:0xFFE6A0,fog:false}));D.sun.position.set(0,8,-36);g.add(D.sun);
  D.glintM=add(new THREE.MeshBasicMaterial({color:0xFFC870,opacity:0.3,fog:false,map:glow()}));
  D.glint=new THREE.Mesh(new THREE.PlaneGeometry(4,24),D.glintM);D.glint.rotation.x=-Math.PI/2;D.glint.position.set(0,0.4,-25);g.add(D.glint);
  /* des palmiers sur les côtés : tronc courbé et palmes, fusionnés */
  const trunk=[],leaf=[];
  for(const [x,z,lean,rot] of [[-4.5,-6,0.25,0],[-7.5,1,0.35,0.6],[5,-7,-0.3,2.4],[8,2.5,-0.2,1.2],[-9,-9,0.2,1.9]]){
    let px=x,py=0,a=0;
    for(let k=0;k<5;k++){a+=lean*0.14;const l=0.8;trunk.push(put(new THREE.CylinderGeometry(0.15-k*0.012,0.18-k*0.012,l,7),px+Math.sin(a)*l/2,py+Math.cos(a)*l/2,z,0,0,-a));px+=Math.sin(a)*l;py+=Math.cos(a)*l;}
    for(let k=0;k<7;k++){
      const ry=rot+k*Math.PI*2/7,lg=new THREE.PlaneGeometry(0.7,2.6,1,4);
      const p=lg.attributes.position;for(let j=0;j<p.count;j++){const v=(p.getY(j)+1.3)/2.6;p.setZ(j,-v*v*1.1);}
      lg.translate(0,1.3,0);lg.rotateX(-1.2);lg.rotateY(ry);lg.translate(px,py,z);leaf.push(lg);
    }
  }
  merged(trunk,new THREE.MeshStandardMaterial({color:0x7A5A3A,roughness:1}),g);
  merged(leaf,new THREE.MeshLambertMaterial({color:0x4E8F45,emissive:0x1E4A1A,side:THREE.DoubleSide}),g);
  /* les mouettes, pendant les longues séries */
  const wing=new THREE.BufferGeometry();wing.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0.1,-0.35,0.08,-0.04,0,0,-0.1, 0,0,0.1,0.35,0.08,-0.04,0,0,-0.1],3));
  const wm=new THREE.MeshBasicMaterial({color:0xF4F4F4,side:THREE.DoubleSide});
  D.gulls=[];for(let i=0;i<5;i++){const m=new THREE.Mesh(wing,wm);m.visible=false;g.add(m);D.gulls.push(m);}
  /* des amis sur la plage, de chaque côté : ils dansent sur le temps, tapent dans les mains avec la série */
  {const R=rand(33),palms=[[-4.5,-6],[-7.5,1],[5,-7],[8,2.5],[-9,-9]],spots=[];
   for(let k=0;spots.length<18&&k<200;k++){const sd=R()<0.5?-1:1,x=sd*(3.4+R()*4.4),z=-2.5-R()*7.5;
     if(palms.some(([px,pz])=>Math.hypot(px-x,pz-z)<0.9)||spots.some(q=>Math.hypot(q.x-x,q.z-z)<0.75))continue;spots.push({x,z});}
   D.crowd=makeCrowd(g,spots,R,{y0:0,kids:0.2,
     shirts:[0xFFFFFF,0xF4A261,0xE76F51,0x2A9D8F,0xE9C46A,0xF0A6CA,0x6D9DC5,0xFFD166,0x06D6A0,0xEF476F],
     pants:[0xF4E1C1,0x2A9D8F,0x264653,0xE07A5F,0x6D9DC5,0xC9B79C,0x3D5A80]});}
  D.day=new THREE.Color(0x5FAEEA);D.dusk=new THREE.Color(0xF2845A);D.grey=new THREE.Color(0x6E7680);
  D.seaDay=new THREE.Color(0x2D6A8A);D.seaDusk=new THREE.Color(0x6A4A6E);
  return D;
}
function updatePlage(D,K,t,scene){
  const s=t/1000,a=K.prog;
  const c=scene.background.copy(D.day).lerp(D.dusk,Math.max(0,(a-0.45)/0.55)).lerp(D.grey,(1-K.gauge)*0.4);scene.fog.color.copy(c);
  D.sea.material.color.copy(D.seaDay).lerp(D.seaDusk,a*0.7);
  D.sun.position.y=8-a*7.6;D.sun.material.color.setHSL(0.12-a*0.07,1,0.75-a*0.1);
  D.glintM.opacity=0.1+0.35*a*K.gauge;
  /* les vagues : plus hautes quand la jauge est pleine, et un petit sursaut à chaque coup juste */
  const amp=0.12+0.3*K.gauge+0.15*K.pulse,p=D.sea.geometry.attributes.position,b=D.base;
  for(let i=0;i<p.count;i++){const x=b[i*3],z=b[i*3+2];p.array[i*3+1]=b[i*3+1]+amp*(Math.sin(x*0.25+s*1.1)*0.6+Math.sin(z*0.35-s*1.7)*0.8)*Math.min(1,(-z-12)/10+0.4);}
  p.needsUpdate=true;
  D.foam.forEach((f,i)=>{const ph=(s*0.18+i/3)%1;f.position.set(0,0.02,-13+ph*4.2);f.material.opacity=Math.sin(ph*Math.PI)*(0.06+0.14*K.gauge);});
  const fly=K.streak>=12,n=Math.min(D.gulls.length,Math.floor(K.streak/8));
  D.gulls.forEach((m,i)=>{m.visible=fly&&i<n;if(!m.visible)return;const w=s*0.35+i*1.26,r=6+i;m.position.set(Math.cos(w)*r,6+i*0.5,-16+Math.sin(w)*r*0.6);m.rotation.set(0,-w,0.4*Math.sin(s*6+i));});
  updateCrowd(D.crowd,K,s);
}

/* Les animaux de la forêt, en low poly : chaque animal est une seule géométrie colorée (un appel de dessin).
   Ils dansent sur le temps de la musique : plus la série est longue, plus ils s'y mettent. */
function col(geo,hex){const c=new THREE.Color(hex),n=geo.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b;}geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo;}
const LOWM=()=>new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
function animal(parts){const g=mergeGeometries(parts.map(([geo,hex,x,y,z,rx,ry,rz,sx,sy,sz])=>col(put(geo.index?geo.toNonIndexed():geo.clone(),x,y,z,rx,ry,rz,sx,sy,sz),hex)));const m=new THREE.Mesh(g,LOWM());for(const [geo] of parts)geo.dispose();return m;}
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Sp=(r)=>new THREE.IcosahedronGeometry(r,0),Co=(r,h,n)=>new THREE.ConeGeometry(r,h,n||5);
/* l'avant de chaque animal regarde vers +z */
function deer(){
  const c=0x9A6A3F,d=0x6B4428,w=0xEFE6D6,parts=[[B(0.34,0.36,0.9),c,0,0.95,0],[B(0.16,0.5,0.16),c,0,1.3,0.38,-0.5],[B(0.2,0.2,0.34),c,0,1.55,0.58],[B(0.12,0.1,0.12),0x2A1D15,0,1.53,0.78],
    [Co(0.06,0.14,4),w,0,1.05,-0.47,-1.2]];
  for(const x of [-0.11,0.11])for(const z of [-0.33,0.33])parts.push([B(0.08,0.75,0.08),d,x,0.4,z]);
  for(const s of [-1,1]){parts.push([B(0.03,0.3,0.03),0xD8C8A8,s*0.08,1.8,0.52,0,0,s*0.4],[B(0.03,0.16,0.03),0xD8C8A8,s*0.16,1.92,0.56,0.5,0,s*0.9],[Co(0.05,0.14,3),c,s*0.13,1.66,0.5,0,0,s*1.2]);}
  return animal(parts);
}
function rabbit(){
  const c=0xC9B8A3,w=0xF4F0EA;
  return animal([[Sp(0.13),c,0,0.13,0,0,0,0,1,0.85,1.25],[Sp(0.085),c,0,0.25,0.13],[B(0.035,0.17,0.02),c,-0.03,0.38,0.11,-0.2,0,0.15],[B(0.035,0.17,0.02),c,0.03,0.38,0.11,-0.2,0,-0.15],[Sp(0.05),w,0,0.15,-0.16],[Sp(0.015),0x111111,0,0.26,0.21]]);
}
function fox(){
  const o=0xD8692A,w=0xF4EEE4,k=0x2A1D15;
  const parts=[[B(0.24,0.22,0.6),o,0,0.42,0],[Co(0.13,0.32,4),o,0,0.48,0.42,Math.PI/2,Math.PI/4,0],[Sp(0.03),k,0,0.48,0.6],[Co(0.12,0.55,5),o,0,0.48,-0.5,-2.0],[Co(0.07,0.15,5),w,0,0.62,-0.74,-2.0],
    [Co(0.05,0.12,3),o,-0.07,0.65,0.32],[Co(0.05,0.12,3),o,0.07,0.65,0.32],[B(0.18,0.08,0.2),w,0,0.33,0.22]];
  /* les pattes à part, accrochées à la hanche : elles trottent (pattes en diagonale ensemble) */
  const g=new THREE.Group();g.add(animal(parts));g.userData.legs=[];
  for(const x of [-0.08,0.08])for(const z of [-0.2,0.2]){
    const leg=animal([[B(0.06,0.32,0.06),k,0,-0.16,0]]);leg.position.set(x,0.32,z);leg.userData.ph=(x<0)===(z<0)?0:Math.PI;g.add(leg);g.userData.legs.push(leg);
  }
  return g;
}
function owl(){
  const b=0x7A5A3A,l=0xB89A72,y=0xF2C230,k=0x111111;
  return animal([[Sp(0.17),b,0,0.2,0,0,0,0,1,1.3,0.9],[Sp(0.13),l,0,0.18,0.06,0,0,0,1,1.2,0.6],[Sp(0.045),y,-0.06,0.33,0.12],[Sp(0.045),y,0.06,0.33,0.12],[Sp(0.02),k,-0.06,0.33,0.16],[Sp(0.02),k,0.06,0.33,0.16],
    [Co(0.03,0.07,3),0xE0A030,0,0.28,0.16,Math.PI/2],[Co(0.04,0.1,3),b,-0.1,0.45,0,0,0,0.3],[Co(0.04,0.1,3),b,0.1,0.45,0,0,0,-0.3],
    ]);
}
function buildAnimaux(g){
  const A=[];
  const add=(m,o)=>{g.add(m);A.push(Object.assign({m},o));};
  add(deer(),{k:'deer',x:-4.2,z:-6.5,ry:0.7,ph:0});
  add(deer(),{k:'deer',x:4.8,z:-7.5,ry:-0.9,ph:0.5,sc:0.85});
  for(let i=0;i<4;i++)add(rabbit(),{k:'rabbit',cx:i<2?-2.6:2.8,cz:i<2?-3.2:-4.5,r:0.6+i*0.15,ph:i*1.7});
  add(fox(),{k:'fox',cx:0,cz:-5.5,r:4,ph:0});
  /* la souche ne bouge pas ; seul le hibou, posé dessus, danse */
  const stump=animal([[new THREE.CylinderGeometry(0.32,0.4,0.5,7),0x4A3424,0,0.25,0]]);stump.position.set(3.2,0,-2.2);g.add(stump);
  add(owl(),{k:'owl',x:3.2,z:-2.2,ry:-0.6,ph:0});
  return A;
}
function updateAnimaux(A,K,t){
  const s=t/1000,energy=Math.min(1,K.streak/16),b=K.beat,hop=Math.sin(b*Math.PI),tick=Math.pow(1-b,3),even=K.beatN%2?1:-1;
  for(const a of A){
    const m=a.m;
    if(a.k==='deer'){
      /* il hoche la tête sur le temps ; en série, il sautille et se balance */
      m.position.set(a.x,hop*0.12*energy,a.z);m.rotation.set(-0.06*tick*(0.4+energy),a.ry+0.15*Math.sin(s*0.4+a.ph),0.08*even*energy*hop);
      m.scale.setScalar(a.sc||1);
    }else if(a.k==='rabbit'){
      /* un bond par temps : de petits bonds au calme, de grands en série ; ils tournent en rond */
      const w=(K.beatN+b)*(0.25+0.35*energy)+a.ph;
      m.position.set(a.cx+Math.cos(w)*a.r,hop*(0.06+0.28*energy),a.cz+Math.sin(w)*a.r);
      m.rotation.set(-0.3*hop*energy,-w,0);
    }else if(a.k==='fox'){
      /* il trotte autour de la clairière, la queue bat la mesure */
      const w=s*(0.12+0.2*energy)+a.ph;
      m.position.set(a.cx+Math.cos(w)*a.r,hop*0.05*(0.5+energy),a.cz+Math.sin(w)*a.r*0.5);
      /* le museau (+z) suit la tangente de l'ellipse : il avance au lieu de trotter à reculons */
      m.rotation.set(0,Math.atan2(-Math.sin(w)*a.r,Math.cos(w)*a.r*0.5),0.12*even*tick);
      const st=s*(5+6*energy);for(const l of m.userData.legs||[])l.rotation.x=0.55*Math.sin(st+l.userData.ph);
    }else{
      /* le hibou balance la tête de gauche à droite sur chaque temps */
      m.position.set(a.x,0.5+tick*0.03,a.z);m.rotation.set(0,a.ry+0.35*even*(0.3+0.7*energy)*tick,0.15*even*tick*energy);
    }
  }
}

/* ---------------- Forêt : une clairière la nuit, avec des lucioles ---------------- */
function buildForet(g){
  const D={};
  const ground=new THREE.Mesh(new THREE.CircleGeometry(30,40),new THREE.MeshStandardMaterial({color:0x1E2A18,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=0.001;g.add(ground);
  const R=rand(11),trunk=[],crown=[];
  for(let i=0;i<70;i++){
    const a=R()*Math.PI*2,r=6+R()*16,x=Math.cos(a)*r,z=Math.sin(a)*r-2,h=3+R()*3.5;
    if(z<-4&&Math.abs(x)<3.5)continue;
    trunk.push(put(new THREE.CylinderGeometry(0.12,0.2,h*0.4,6),x,h*0.2,z));
    crown.push(put(new THREE.ConeGeometry(h*0.28,h*0.55,7),x,h*0.55,z,0,R()*3,0));
    crown.push(put(new THREE.ConeGeometry(h*0.21,h*0.45,7),x,h*0.82,z,0,R()*3,0));
  }
  merged(trunk,new THREE.MeshStandardMaterial({color:0x3A2A1C,roughness:1}),g);
  merged(crown,new THREE.MeshStandardMaterial({color:0x1F4A2A,roughness:0.95,flatShading:true}),g);
  /* la lune */
  D.moon=new THREE.Mesh(new THREE.SphereGeometry(1.6,20,14),new THREE.MeshBasicMaterial({color:0xEEF0FF,fog:false}));D.moon.position.set(-10,4,-33);g.add(D.moon);
  /* un feu de camp sur le côté : des bûches, une flamme qui grandit avec la jauge */
  const logs=[];for(let k=0;k<4;k++)logs.push(put(new THREE.CylinderGeometry(0.07,0.07,0.8,6),0,0.07,0,Math.PI/2,k*Math.PI/4,0));
  const fire=new THREE.Group();fire.position.set(-2.8,0,-1.5);g.add(fire);
  merged(logs,new THREE.MeshStandardMaterial({color:0x4A3020}),fire);
  D.flame=new THREE.Mesh(new THREE.ConeGeometry(0.22,0.7,8),add(new THREE.MeshBasicMaterial({color:0xFF9A3C,opacity:0.85})));D.flame.position.y=0.35;fire.add(D.flame);
  D.fireLight=new THREE.PointLight(0xFF9A3C,0,6,2);D.fireLight.position.y=0.6;fire.add(D.fireLight);
  /* les lucioles : un seul nuage de points, il en apparaît plus à chaque série */
  const N=160,fp=new Float32Array(N*3);D.ff=[];
  for(let i=0;i<N;i++){const a=R()*Math.PI*2,r=1.8+R()*8;D.ff.push({x:Math.cos(a)*r,y:0.4+R()*2.6,z:Math.sin(a)*r-3,ph:R()*6.28,sp:0.3+R()*0.6});}
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(fp,3));fg.setDrawRange(0,0);
  D.ffM=add(new THREE.PointsMaterial({color:0xD8FF7A,size:0.14,map:glow(),opacity:0.9}));
  D.flies=new THREE.Points(fg,D.ffM);D.flies.frustumCulled=false;g.add(D.flies);D.N=N;D.shown=0;
  D.animaux=buildAnimaux(g);
  D.bg=new THREE.Color(0x0A1418);D.bgHi=new THREE.Color(0x1C3442);
  return D;
}
function updateForet(D,K,t,scene){
  const s=t/1000;
  updateAnimaux(D.animaux,K,t);
  const c=scene.background.copy(D.bg).lerp(D.bgHi,K.prog*K.gauge);scene.fog.color.copy(c);
  D.moon.position.y=4+K.prog*8;
  D.flame.scale.set(1,0.6+0.8*K.gauge+0.25*Math.sin(s*9)+0.3*K.pulse,1);
  D.fireLight.intensity=1.5+3*K.gauge+Math.sin(s*11)*0.5;
  const want=Math.min(D.N,Math.round(12+K.prog*30+K.streak*3));
  D.shown+=(want-D.shown)*0.05;const n=Math.round(D.shown);D.flies.geometry.setDrawRange(0,n);
  const p=D.flies.geometry.attributes.position;
  for(let i=0;i<n;i++){const f=D.ff[i];p.setXYZ(i,f.x+Math.sin(s*f.sp+f.ph)*0.6,f.y+Math.sin(s*f.sp*1.7+f.ph)*0.3,f.z+Math.cos(s*f.sp*0.8+f.ph)*0.6);}
  p.needsUpdate=true;
  D.ffM.opacity=0.5+0.4*Math.abs(Math.sin(s*1.3))+0.1*K.pulse;
}

/* ---------------- Espace : une plateforme au milieu des étoiles ---------------- */
function planetTex(){
  const cv=document.createElement('canvas');cv.width=128;cv.height=64;const cx=cv.getContext('2d');
  const R=rand(3);
  for(let y=0;y<64;y+=2){cx.fillStyle='hsl('+(25+R()*20)+','+(45+R()*25)+'%,'+(40+R()*25)+'%)';cx.fillRect(0,y,128,2+R()*3);}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function buildEspace(g){
  const D={};
  /* la plateforme sous la batterie, et son anneau lumineux */
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.4,0.12,48),new THREE.MeshStandardMaterial({color:0x1C2230,metalness:0.6,roughness:0.4}));disc.position.set(0,-0.06,-0.6);g.add(disc);
  D.ringM=new THREE.MeshBasicMaterial({color:0x5CC8F2});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(2.6,0.03,8,64),D.ringM);ring.rotation.x=Math.PI/2;ring.position.set(0,0.005,-0.6);g.add(ring);
  /* les étoiles */
  const R=rand(5),sp=[];
  for(let i=0;i<1400;i++){const u=R()*2-1,a=R()*Math.PI*2,r=30+R()*7,q=Math.sqrt(1-u*u);sp.push(Math.cos(a)*q*r,u*r,Math.sin(a)*q*r);}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  D.starM=new THREE.PointsMaterial({color:0xffffff,size:0.16,fog:false});
  g.add(new THREE.Points(sg,D.starM));
  /* une grande planète à anneaux, et une petite lune bleue qui se lève au fil du chant */
  const pl=new THREE.Mesh(new THREE.SphereGeometry(5,40,24),new THREE.MeshStandardMaterial({map:planetTex(),roughness:1,fog:false}));pl.position.set(-14,4,-30);pl.rotation.z=0.3;g.add(pl);
  const rg=new THREE.Mesh(new THREE.RingGeometry(6.5,9.5,64),new THREE.MeshBasicMaterial({color:0xC9B48A,side:THREE.DoubleSide,transparent:true,opacity:0.55,fog:false}));rg.position.copy(pl.position);rg.rotation.set(1.25,0.2,0.3);g.add(rg);
  D.moon=new THREE.Mesh(new THREE.SphereGeometry(1.6,28,18),new THREE.MeshStandardMaterial({color:0x4A7FD0,emissive:0x0A2A5A,roughness:0.8,fog:false}));D.moon.position.set(15,-6,-28);g.add(D.moon);
  /* des nébuleuses : de grandes taches de couleur qui brillent avec la jauge */
  D.neb=[];
  for(const [x,y,z,s,col] of [[18,12,-30,30,0xA04DFF],[-24,-3,-26,26,0x2FA8FF],[3,20,-32,24,0xFF4D9A]]){
    const m=new THREE.Sprite(add(new THREE.SpriteMaterial({map:glow(),color:col,opacity:0.2,fog:false})));m.position.set(x,y,z);m.scale.setScalar(s);g.add(m);D.neb.push(m);
  }
  /* les étoiles filantes, à chaque palier de série */
  D.shoot=[];
  for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,6),add(new THREE.MeshBasicMaterial({color:0xffffff,opacity:0,fog:false})));g.add(m);D.shoot.push({m,t:-1});}
  D.lastLvl=0;
  /* des astronautes qui flottent autour de la plateforme et dansent en apesanteur (casque, visière dorée) */
  {const R=rand(77),spots=[[-4.2,-5.5],[4.6,-6.5],[-6.5,-10],[7,-11],[-1.8,-13],[2.6,-15]].map(([x,z])=>({x,z}));
   D.crowd=makeCrowd(g,spots,R,{y0:0.6,float:0.7,kids:0,helmet:true,shirts:[0xF2F2F2,0xE6E8EC],pants:[0xE6E8EC,0xD8DBE2],gloves:0xC9CED8,skins:[0xFFDBAC,0xE0AC69,0x8D5524]});
   for(const m of [D.crowd.torso,D.crowd.legs,D.crowd.arm,D.crowd.hand])m.material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.6,metalness:0.1});}
  D.bg=new THREE.Color(0x020308);D.bgHi=new THREE.Color(0x0B0F2A);
  return D;
}
function updateEspace(D,K,t,scene){
  const s=t/1000;
  const c=scene.background.copy(D.bg).lerp(D.bgHi,K.prog*K.gauge);scene.fog.color.copy(c);
  D.moon.position.y=-6+K.prog*16;D.moon.rotation.y=s*0.05;
  D.neb.forEach((m,i)=>{m.material.opacity=0.08+0.32*K.gauge*(0.3+0.7*K.prog)+0.04*Math.sin(s*0.5+i);});
  D.ringM.color.setHSL(0.55-0.4*Math.min(1,K.streak/32),0.8,0.45+0.25*K.pulse);
  const lvl=Math.floor(K.streak/8);
  if(lvl>D.lastLvl){const f=D.shoot.find(x=>x.t<0);if(f){const a=Math.random()*Math.PI*0.6-Math.PI*0.3;f.t=0;f.from=new THREE.Vector3(-18+Math.random()*36,12+Math.random()*8,-30);f.dir=new THREE.Vector3(Math.cos(a)*-1,-0.45,0.15).normalize();f.m.lookAt(f.m.position.clone().add(f.dir));}}
  D.lastLvl=lvl;
  for(const f of D.shoot){
    if(f.t<0)continue;f.t+=0.016;
    f.m.position.copy(f.from).addScaledVector(f.dir,f.t*22);f.m.lookAt(tmpV.copy(f.m.position).add(f.dir));
    f.m.material.opacity=Math.max(0,1-f.t/1.2);if(f.t>1.2){f.t=-1;f.m.material.opacity=0;}
  }
  updateCrowd(D.crowd,K,s);
}

/* nom affiché, petite phrase, brouillard (proche, loin), construction et animation */
export const SALLES={
  louange:{name:'Louange',say:'Une église claire, l\'assemblée devant toi : elle bouge sur le temps, tape dans ses mains, lève les mains.',fog:[14,38],build:buildLouange,update:updateLouange},
  plage:{name:'Plage',say:'Le soleil se couche au fil du chant, les vagues suivent ta jauge, tes amis dansent sur le sable.',fog:[14,38],build:buildPlage,update:updatePlage},
  foret:{name:'Forêt',say:'Une clairière la nuit : les animaux dansent sur le temps, les lucioles arrivent à chaque série.',fog:[6,30],build:buildForet,update:updateForet},
  espace:{name:'Espace',say:'Parmi les étoiles : des astronautes dansent en apesanteur, une étoile filante tous les 8 coups justes.',fog:[30,39],build:buildEspace,update:updateEspace}
};

/* ---------------- Chapelle : des touches discrètes en plus ----------------
   - une poussière de lumière dorée flotte dans la nef, et respire doucement sur le temps ;
   - quand on y arrive bien (série), de petites lumières s'élèvent depuis l'autel et montent vers la voûte. */
export function chapelleExtras(g){
  const E={},R=rand(17);
  const N=90,dp=new Float32Array(N*3);E.dust=[];
  for(let i=0;i<N;i++){E.dust.push({x:(R()-0.5)*8,y:0.5+R()*5,z:-R()*13,ph:R()*6.28,sp:0.05+R()*0.1});}
  const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));
  E.dustM=add(new THREE.PointsMaterial({color:0xFFE2A0,size:0.05,map:glow(),opacity:0.35}));
  E.dustP=new THREE.Points(dg,E.dustM);E.dustP.frustumCulled=false;g.add(E.dustP);
  const M=40,lp=new Float32Array(M*3);E.lights=[];
  for(let i=0;i<M;i++)E.lights.push({x:0,y:-10,z:0,v:0,on:false,ph:R()*6.28});
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(lp,3));
  E.lightM=add(new THREE.PointsMaterial({color:0xFFF1C8,size:0.16,map:glow(),opacity:0.9}));
  E.lightP=new THREE.Points(lg,E.lightM);E.lightP.frustumCulled=false;g.add(E.lightP);
  E.next=0;E.R=R;
  return E;
}
export function chapelleUpdate(E,K,t){
  const s=t/1000,breath=Math.pow(1-K.beat,2);
  const p=E.dustP.geometry.attributes.position;
  E.dust.forEach((d,i)=>p.setXYZ(i,d.x+Math.sin(s*d.sp*3+d.ph)*0.3,d.y+Math.sin(s*d.sp*2+d.ph)*0.25,d.z+Math.cos(s*d.sp*2.5+d.ph)*0.3));
  p.needsUpdate=true;
  E.dustM.opacity=0.15+0.25*K.prog*K.gauge+0.12*breath;
  /* une lumière qui monte tous les 2 temps à partir de 8 coups justes, chaque temps à partir de 24 */
  const rate=K.streak>=24?1:K.streak>=8?2:0;
  if(rate&&K.beatN>=E.next){
    E.next=K.beatN+rate;
    const l=E.lights.find(x=>!x.on);
    if(l){const R=E.R;Object.assign(l,{on:true,x:(R()-0.5)*2.6,y:1.4,z:-13.3+(R()-0.5)*0.4,v:0.35+R()*0.25});}
  }
  if(!rate)E.next=K.beatN;
  const q=E.lightP.geometry.attributes.position;
  E.lights.forEach((l,i)=>{
    if(l.on){l.y+=l.v*0.016;l.z+=0.25*0.016*l.v*4;if(l.y>6.6)l.on=false;}
    q.setXYZ(i,l.on?l.x+Math.sin(s*1.5+l.ph)*0.15:0,l.on?l.y:-10,l.on?l.z:0);
  });
  q.needsUpdate=true;
  E.lightM.size=0.2+0.06*breath;
}
