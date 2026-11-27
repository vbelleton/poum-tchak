/* Poum Tchak VR : les salles en plus de la Chapelle, de la Colline et de la Nuit.
   Chaque salle se construit seulement quand on la choisit (rien à payer pour celles qu'on n'utilise pas)
   et reste légère pour le Quest 2 : géométries fusionnées, une poignée d'appels de dessin, pas d'ombres.

   Elles vivent avec la partie, comme les autres :
     K.prog   0..1  l'avancée du chant
     K.gauge  0..1  la jauge
     K.streak       la série de coups justes
     K.pulse  0..1  un petit sursaut à chaque coup juste (redescend tout seul)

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

/* ---------------- Concert : la scène de louange, la foule devant ---------------- */
function buildConcert(g){
  const D={};
  const dark=new THREE.MeshStandardMaterial({color:0x1A1820,roughness:0.9});
  /* la scène sous le joueur, et la fosse plus bas où se tient la foule */
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(14,8),new THREE.MeshStandardMaterial({color:0x2A2430,roughness:0.8}));floor.rotation.x=-Math.PI/2;floor.position.set(0,0.001,-0.5);g.add(floor);
  const edge=new THREE.Mesh(new THREE.BoxGeometry(14,1.2,0.3),dark);edge.position.set(0,-0.6,-4.5);g.add(edge);
  const pit=new THREE.Mesh(new THREE.PlaneGeometry(40,30),new THREE.MeshStandardMaterial({color:0x111016,roughness:1}));pit.rotation.x=-Math.PI/2;pit.position.set(0,-1.2,-19.5);g.add(pit);
  /* derrière le joueur : les enceintes, un grand écran qui s'allume avec le chant ; au-dessus : le portique */
  const geo=[];
  for(const s of [-1,1]){for(let i=0;i<3;i++)geo.push(put(new THREE.BoxGeometry(1.2,1,0.9),s*5.6,0.5+i*1.02,1.5));geo.push(put(new THREE.BoxGeometry(0.25,0.25,9),s*6.2,6,-1.5));}
  geo.push(put(new THREE.BoxGeometry(12.6,0.25,0.25),0,6,-5.8),put(new THREE.BoxGeometry(12.6,0.25,0.25),0,6,2.8));
  for(const s of [-1,1])for(const z of [-5.8,2.8])geo.push(put(new THREE.BoxGeometry(0.25,6,0.25),s*6.2,3,z));
  merged(geo,dark,g);
  const scr=new THREE.MeshBasicMaterial({color:0x000000});D.screen=scr;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(9,3.4),scr);screen.position.set(0,3.6,3.2);screen.rotation.y=Math.PI;g.add(screen);
  /* les faisceaux de lumière du portique */
  D.beams=[];
  const beamG=new THREE.CylinderGeometry(0.06,1.1,9,16,1,true);beamG.translate(0,-4.5,0);
  for(let i=0;i<6;i++){
    const m=new THREE.Mesh(beamG,add(new THREE.MeshBasicMaterial({color:0xffffff,opacity:0.12,side:THREE.DoubleSide,fog:false})));
    m.position.set(-5+i*2,5.9,-5.8);g.add(m);D.beams.push(m);
  }
  /* la foule : un corps, une tête, deux bras par personne, en instances (3 appels de dessin pour tout le monde) */
  const R=rand(7),N=130;D.n=N;D.ppl=[];
  const bodyM=new THREE.MeshLambertMaterial({color:0xffffff}),skinM=new THREE.MeshLambertMaterial({color:0xffffff});
  D.body=new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2,0.75,3,8),bodyM,N);
  D.head=new THREE.InstancedMesh(new THREE.SphereGeometry(0.13,10,8),skinM,N);
  const armG=new THREE.CapsuleGeometry(0.05,0.55,2,6);armG.translate(0,0.3,0);
  D.arm=new THREE.InstancedMesh(armG,skinM,N*2);
  const shirts=[0x3A4A6B,0x6B3A4A,0x3F6B55,0x6B5B3A,0x4A3A6B,0x2E2E36,0x7A7A80];
  const skins=[0xE2B99C,0xC69276,0x8D5A3F,0x5E3A28,0xF0CFB4];
  for(let i=0;i<N;i++){
    let x,z;do{x=(R()-0.5)*16;z=-5.6-R()*13;}while(Math.abs(x)<0.9&&z>-7);
    const h=0.9+R()*0.25;
    D.ppl.push({x,z,h,ph:R()*6.28,sp:0.8+R()*0.5,raise:R()});
    D.body.setColorAt(i,tmpC.set(shirts[i%shirts.length]));
    const sk=tmpC.set(skins[Math.floor(R()*skins.length)]);D.head.setColorAt(i,sk);D.arm.setColorAt(2*i,sk);D.arm.setColorAt(2*i+1,sk);
  }
  for(const m of [D.body,D.head,D.arm]){m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;g.add(m);}
  /* les petites lumières des téléphones, levées pendant les longues séries */
  const lp=[];for(const p of D.ppl)lp.push(p.x+0.25,0,p.z);
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));
  D.lightM=add(new THREE.PointsMaterial({color:0xFFF1C8,size:0.18,map:glow(),opacity:0}));
  D.lights=new THREE.Points(lg,D.lightM);D.lights.frustumCulled=false;g.add(D.lights);
  D.bg=new THREE.Color(0x07060C);D.bgHi=new THREE.Color(0x24163A);
  D.hue=[0.75,0.58,0.12,0.95];
  return D;
}
function updateConcert(D,K,t,scene){
  const s=t/1000,energy=Math.min(1,K.streak/24),lit=K.prog*(0.35+0.65*K.gauge);
  const c=D.bg.clone().lerp(D.bgHi,lit);scene.background.copy(c);scene.fog.color.copy(c);
  /* l'écran passe du noir à une lumière douce, qui bat à chaque coup juste */
  D.screen.color.setHSL(0.1+0.6*K.prog,0.6,0.08+0.32*lit+0.15*K.pulse);
  D.beams.forEach((b,i)=>{
    b.rotation.z=Math.sin(s*0.6+i*1.3)*0.35*(0.4+energy);b.rotation.x=0.35+Math.cos(s*0.5+i)*0.2;
    b.material.color.setHSL((D.hue[i%4]+s*0.02*energy)%1,0.7,0.55);
    b.material.opacity=0.03+0.13*K.gauge+0.08*K.pulse;
  });
  /* la foule : elle se balance au calme, saute pendant les séries, et lève les mains quand ça dure */
  const arms=K.streak>=8,lights=K.streak>=16;
  D.ppl.forEach((p,i)=>{
    const bounce=Math.max(0,Math.sin(s*5*p.sp+p.ph))*0.18*energy+K.pulse*0.04;
    const sway=Math.sin(s*1.4*p.sp+p.ph)*0.06;
    const y=-1.2+bounce;
    tmpQ.setFromEuler(tmpE.set(0,0,sway));
    tmpM.compose(tmpV.set(p.x,y+0.6*p.h,p.z),tmpQ,tmpS.set(1,p.h,1));D.body.setMatrixAt(i,tmpM);
    tmpM.compose(tmpV.set(p.x+sway*0.6,y+1.12*p.h+0.12,p.z),tmpQ,tmpS.set(1,1,1));D.head.setMatrixAt(i,tmpM);
    const up=arms&&p.raise<0.3+0.7*energy;
    for(const sd of [-1,1]){
      const a=up?sd*(0.25+0.15*Math.sin(s*3+p.ph)):sd*2.9;
      tmpQ.setFromEuler(tmpE.set(0,0,a));
      tmpM.compose(tmpV.set(p.x+sd*0.2,y+0.95*p.h,p.z),tmpQ,tmpS.set(1,1,1));D.arm.setMatrixAt(2*i+(sd>0?1:0),tmpM);
    }
  });
  D.body.instanceMatrix.needsUpdate=D.head.instanceMatrix.needsUpdate=D.arm.instanceMatrix.needsUpdate=true;
  const pos=D.lights.geometry.attributes.position;
  D.ppl.forEach((p,i)=>pos.setY(i,-1.2+1.65*p.h+0.1*Math.sin(s*2+p.ph)));pos.needsUpdate=true;
  D.lightM.opacity+=((lights?1:0)-D.lightM.opacity)*0.04;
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
  for(let i=0;i<3;i++){const f=new THREE.Mesh(new THREE.PlaneGeometry(50,0.9),add(new THREE.MeshBasicMaterial({color:0xffffff,opacity:0,map:glow()})));f.rotation.x=-Math.PI/2;g.add(f);D.foam.push(f);}
  /* le soleil, et son reflet sur l'eau */
  D.sun=new THREE.Mesh(new THREE.SphereGeometry(1.8,24,16),new THREE.MeshBasicMaterial({color:0xFFE6A0,fog:false}));D.sun.position.set(0,8,-36);g.add(D.sun);
  D.glintM=add(new THREE.MeshBasicMaterial({color:0xFFC870,opacity:0.3,fog:false,map:glow()}));
  D.glint=new THREE.Mesh(new THREE.PlaneGeometry(4,24),D.glintM);D.glint.rotation.x=-Math.PI/2;D.glint.position.set(0,0.4,-25);g.add(D.glint);
  /* des palmiers sur les côtés : tronc courbé et palmes, fusionnés */
  const trunk=[],leaf=[];
  for(const [x,z,lean,rot] of [[-5,-3,0.25,0],[-7.5,1,0.35,0.6],[6,-2,-0.3,2.4],[8,2.5,-0.2,1.2],[-10,-6,0.2,1.9]]){
    let px=x,py=0,a=0;
    for(let k=0;k<6;k++){a+=lean*0.12;const l=1;trunk.push(put(new THREE.CylinderGeometry(0.15-k*0.012,0.18-k*0.012,l,7),px+Math.sin(a)*l/2,py+Math.cos(a)*l/2,z,0,0,-a));px+=Math.sin(a)*l;py+=Math.cos(a)*l;}
    for(let k=0;k<7;k++){
      const ry=rot+k*Math.PI*2/7,lg=new THREE.PlaneGeometry(0.7,2.6,1,4);
      const p=lg.attributes.position;for(let j=0;j<p.count;j++){const v=(p.getY(j)+1.3)/2.6;p.setZ(j,-v*v*1.1);}
      lg.translate(0,1.3,0);lg.rotateX(-1.2);lg.rotateY(ry);lg.translate(px,py,z);leaf.push(lg);
    }
  }
  merged(trunk,new THREE.MeshStandardMaterial({color:0x7A5A3A,roughness:1}),g);
  merged(leaf,new THREE.MeshStandardMaterial({color:0x3E7A3A,roughness:0.9,side:THREE.DoubleSide}),g);
  /* les mouettes, pendant les longues séries */
  const wing=new THREE.BufferGeometry();wing.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0.1,-0.35,0.08,-0.04,0,0,-0.1, 0,0,0.1,0.35,0.08,-0.04,0,0,-0.1],3));
  const wm=new THREE.MeshBasicMaterial({color:0xF4F4F4,side:THREE.DoubleSide});
  D.gulls=[];for(let i=0;i<5;i++){const m=new THREE.Mesh(wing,wm);m.visible=false;g.add(m);D.gulls.push(m);}
  D.day=new THREE.Color(0x5FAEEA);D.dusk=new THREE.Color(0xF2845A);D.grey=new THREE.Color(0x6E7680);
  D.seaDay=new THREE.Color(0x2D6A8A);D.seaDusk=new THREE.Color(0x6A4A6E);
  return D;
}
function updatePlage(D,K,t,scene){
  const s=t/1000,a=K.prog;
  const c=D.day.clone().lerp(D.dusk,Math.max(0,(a-0.45)/0.55)).lerp(D.grey,(1-K.gauge)*0.4);scene.background.copy(c);scene.fog.color.copy(c);
  D.sea.material.color.copy(D.seaDay).lerp(D.seaDusk,a*0.7);
  D.sun.position.y=8-a*7.6;D.sun.material.color.setHSL(0.12-a*0.07,1,0.75-a*0.1);
  D.glintM.opacity=0.1+0.35*a*K.gauge;
  /* les vagues : plus hautes quand la jauge est pleine, et un petit sursaut à chaque coup juste */
  const amp=0.12+0.3*K.gauge+0.15*K.pulse,p=D.sea.geometry.attributes.position,b=D.base;
  for(let i=0;i<p.count;i++){const x=b[i*3],z=b[i*3+2];p.array[i*3+1]=b[i*3+1]+amp*(Math.sin(x*0.25+s*1.1)*0.6+Math.sin(z*0.35-s*1.7)*0.8)*Math.min(1,(-z-12)/10+0.4);}
  p.needsUpdate=true;
  D.foam.forEach((f,i)=>{const ph=(s*0.18+i/3)%1;f.position.set(0,0.02,-13+ph*4.2);f.material.opacity=Math.sin(ph*Math.PI)*(0.12+0.25*K.gauge);});
  const fly=K.streak>=12,n=Math.min(D.gulls.length,Math.floor(K.streak/8));
  D.gulls.forEach((m,i)=>{m.visible=fly&&i<n;if(!m.visible)return;const w=s*0.35+i*1.26,r=6+i;m.position.set(Math.cos(w)*r,6+i*0.5,-16+Math.sin(w)*r*0.6);m.rotation.set(0,-w,0.4*Math.sin(s*6+i));});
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
  D.bg=new THREE.Color(0x0A1418);D.bgHi=new THREE.Color(0x1C3442);
  return D;
}
function updateForet(D,K,t,scene){
  const s=t/1000;
  const c=D.bg.clone().lerp(D.bgHi,K.prog*K.gauge);scene.background.copy(c);scene.fog.color.copy(c);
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
  D.bg=new THREE.Color(0x020308);D.bgHi=new THREE.Color(0x0B0F2A);
  return D;
}
function updateEspace(D,K,t,scene){
  const s=t/1000;
  const c=D.bg.clone().lerp(D.bgHi,K.prog*K.gauge);scene.background.copy(c);scene.fog.color.copy(c);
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
}

/* nom affiché, petite phrase, brouillard (proche, loin), construction et animation */
export const SALLES={
  concert:{name:'Concert',say:'Sur scène face à la foule : elle saute avec ta série et lève les mains.',fog:[10,38],build:buildConcert,update:updateConcert},
  plage:{name:'Plage',say:'Le soleil se couche au fil du chant, les vagues suivent ta jauge.',fog:[14,38],build:buildPlage,update:updatePlage},
  foret:{name:'Forêt',say:'Une clairière la nuit : les lucioles arrivent à chaque série.',fog:[6,30],build:buildForet,update:updateForet},
  espace:{name:'Espace',say:'Parmi les étoiles : une étoile filante tous les 8 coups justes.',fog:[30,39],build:buildEspace,update:updateEspace}
};
