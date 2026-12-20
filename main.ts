// Neon Vale Courier entry (Node 22, standard library only).
// The complete offline flight game lives in this file as GAME_HTML below; running
// main.ts writes it to <output>/game/index.html, copies screenshots/, and writes
// dossier.json with the vendored make.fun library. Deterministic, no network.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

// The game: a single self-contained HTML page (canvas 3D, no external assets).
const GAME_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Neon Vale Courier — Flight Game</title>
<meta name="description" content="Neon Vale Courier: an original offline 3D flight game. Fly a mail plane over a neon-green valley, thread glowing rings, manage throttle, fuel and hull, then land on the home runway. Keyboard and mouse, missions, cockpit and chase cameras, instruments and HUD.">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#07130d}canvas{position:fixed;inset:0;width:100%;height:100%;display:block;cursor:crosshair}#status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style></head>
<body><canvas id="game" aria-label="Neon Vale Courier flight game"></canvas><p id="status" role="status" aria-live="polite"></p>
<script>
'use strict';
const cv=document.getElementById('game'),ctx=cv.getContext('2d'),statusEl=document.getElementById('status');
const qs=new URLSearchParams(location.search),SHOT=qs.get('shot');
let W=0,H=0,DPR=1;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}
addEventListener('resize',resize);resize();
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const wrap=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
const deg=r=>((r*180/Math.PI)%360+360)%360;
// deterministic world
function hash(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n)}
function noise(x,z){const xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi,u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
 return lerp(lerp(hash(xi,zi),hash(xi+1,zi),u),lerp(hash(xi,zi+1),hash(xi+1,zi+1),u),v)}
function groundH(x,z){
 const valley=Math.exp(-Math.pow((x- Math.sin(z*0.0016)*260)/520,2));
 let h=40+noise(x*0.0016,z*0.0016)*260+noise(x*0.006,z*0.006)*55;
 h*=1-valley*0.82;
 const rd=Math.hypot(x,z); if(rd<620)h*=clamp((rd-260)/360,0,1); // home airfield flatten
 return h;
}
const RINGS=[];for(let i=0;i<9;i++){const z=-900-i*850,x=Math.sin(i*1.35)*420;RINGS.push({x,y:groundH(x,z)+190+((i*67)%130),z,r:62,done:false})}
const TREES=[];for(let i=0;i<700;i++){const x=(hash(i,3)-.5)*7000,z=600-hash(i,7)*9000;if(Math.abs(x)<130&&Math.abs(z)<520)continue;TREES.push({x,z,h:groundH(x,z),s:.7+hash(i,9)})}
const HOUSES=[];for(let i=0;i<70;i++){const x=(hash(i,21)-.5)*4200,z=-300-hash(i,23)*7000;if(Math.abs(x)<180&&Math.abs(z)<560)continue;HOUSES.push({x,z,h:groundH(x,z),w:26+hash(i,25)*30,d:24+hash(i,27)*26,hh:18+hash(i,29)*34})}
const CLOUDS=[];for(let i=0;i<46;i++)CLOUDS.push({x:(hash(i,41)-.5)*8000,y:620+hash(i,43)*420,z:500-hash(i,47)*9500,s:120+hash(i,49)*220});
let plane,state,keys={},mouse={x:0,y:0,down:false},camMode=0,paused=false,muted=false,time=0,msg='',msgT=0;
const MISSIONS=[{name:'RING RUN',wind:0,fuel:100,desc:'Thread 9 rings, then land'},{name:'STORM POST',wind:14,fuel:100,desc:'Crosswind gusts — crab into the rings'},{name:'LOW FUEL DASH',wind:5,fuel:58,desc:'Tight fuel — throttle discipline wins'},{name:'GOLDEN HOUR',wind:8,fuel:85,desc:'Turbulence over the ridge'}];
const PARTICLES=[];
function reset(mission){
 const M=MISSIONS[((mission||1)-1)%MISSIONS.length];
 plane={x:0,y:groundH(0,430)+26,z:430,yaw:Math.PI,pitch:0,roll:0,speed:0,throttle:0,fuel:M.fuel,hull:100,vs:0,airborne:false};
 state={mission:mission||1,ring:0,score:0,delivered:0,over:false,won:false,started:false,landed:false,combo:1,comboT:0,wind:M.wind,grade:'',bestCombo:1};
 RINGS.forEach(r=>r.done=false);msg=M.name+': '+M.desc;msgT=6;
}
reset(1);
if(SHOT){ // deterministic screenshot scenes, real rendering
 const s=+SHOT;state.started=true;
 if(s===1){plane={x:-60,y:330,z:-420,yaw:Math.PI+.08,pitch:.03,roll:-.16,speed:118,throttle:.72,fuel:86,hull:100,vs:2,airborne:true};state.ring=0;state.score=400}
 if(s===2){plane={x:RINGS[2].x-40,y:RINGS[2].y+18,z:RINGS[2].z+560,yaw:Math.PI-.05,pitch:-.02,roll:.22,speed:132,throttle:.8,fuel:64,hull:92,vs:-1,airborne:true};state.ring=2;state.score=1650;RINGS[0].done=RINGS[1].done=true;camMode=1}
 if(s===3){plane={x:18,y:groundH(0,0)+95,z:760,yaw:Math.PI,pitch:-.09,roll:.03,speed:82,throttle:.28,fuel:41,hull:88,vs:-4,airborne:true};state.ring=9;state.score=5200;RINGS.forEach(r=>r.done=true)}
 if(s===4){plane={x:420,y:520,z:-2600,yaw:Math.PI-.5,pitch:.06,roll:-.38,speed:145,throttle:.88,fuel:73,hull:100,vs:5,airborne:true};state.ring=4;state.score=2900}
 state.combo=s===2?3:2;state.comboT=6;state.bestCombo=3;state.wind=s===4?14:6;msg=s===3?'Final approach — line up with runway 36':'Thread the glowing ring';msgT=99;
}
addEventListener('keydown',e=>{keys[e.code]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(e.code==='KeyC')camMode=(camMode+1)%2; if(e.code==='KeyP')paused=!paused; if(e.code==='KeyM'){muted=!muted;if(master)master.gain.value=muted?0:.5}
 if(e.code==='KeyR')reset(state.mission); if(e.code==='Enter'&&state.over)reset(state.won?state.mission+1:state.mission);
 state.started=true;initAudio();});
addEventListener('keyup',e=>keys[e.code]=false);
cv.addEventListener('mousemove',e=>{mouse.x=(e.clientX/W-.5)*2;mouse.y=(e.clientY/H-.5)*2});
cv.addEventListener('mousedown',()=>{mouse.down=true;state.started=true;initAudio()});
addEventListener('mouseup',()=>mouse.down=false);
cv.addEventListener('wheel',e=>{plane.throttle=clamp(plane.throttle-Math.sign(e.deltaY)*.06,0,1)},{passive:true});
// audio: engine + wind + beeps, all synthesized
let AC=null,master,engOsc,engGain,windGain;
function initAudio(){if(AC||SHOT)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=muted?0:.5;master.connect(AC.destination);
 engOsc=AC.createOscillator();engOsc.type='sawtooth';engGain=AC.createGain();engGain.gain.value=0;
 const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=420;engOsc.connect(f);f.connect(engGain);engGain.connect(master);engOsc.start();
 const buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const src=AC.createBufferSource();src.buffer=buf;src.loop=true;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=900;
 windGain=AC.createGain();windGain.gain.value=0;src.connect(bp);bp.connect(windGain);windGain.connect(master);src.start();}catch(e){}}
function beep(fr,dur,type){if(!AC||muted)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.value=fr;g.gain.setValueAtTime(.18,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);o.connect(g);g.connect(master);o.start();o.stop(AC.currentTime+dur)}
function say(t){msg=t;msgT=4;statusEl.textContent=t}
function step(dt){
 if(paused||state.over||SHOT)return;
 time+=dt;if(msgT>0)msgT-=dt;if(state.comboT>0){state.comboT-=dt;if(state.comboT<=0)state.combo=1}
 const p=plane;
 if(keys.ShiftLeft||keys.ShiftRight||keys.Equal)p.throttle=clamp(p.throttle+dt*.55,0,1);
 if(keys.ControlLeft||keys.ControlRight||keys.Minus)p.throttle=clamp(p.throttle-dt*.7,0,1);
 let pitchIn=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0);
 let rollIn=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0);
 if(mouse.down){pitchIn+=mouse.y*1.4;rollIn+=mouse.x*1.6}
 pitchIn=clamp(pitchIn,-1,1);rollIn=clamp(rollIn,-1,1);
 const authority=clamp(p.speed/70,0,1);
 p.roll=lerp(p.roll,rollIn*.95,dt*3.2);
 p.pitch=clamp(p.pitch+pitchIn*dt*.85*authority,-.62,.55);
 if(!pitchIn)p.pitch=lerp(p.pitch,0,dt*.55);
 p.yaw+=Math.sin(p.roll)*dt*1.05*authority;
 const drag=.00016*p.speed*p.speed+Math.abs(p.roll)*2.2;
 const accel=p.throttle*46-drag-(keys.Space?26:0)-Math.sin(p.pitch)*34;
 p.speed=clamp(p.speed+accel*dt,0,215);
 p.fuel=clamp(p.fuel-dt*(.22+p.throttle*1.05),0,100);
 if(p.fuel<=0){p.throttle=0;if(!state.fuelWarn){state.fuelWarn=true;say('Fuel empty — glide to the runway!');beep(220,.5,'square')}}
 const gh=groundH(p.x,p.z);
 const lift=clamp((p.speed-52)/38,0,1);
 let vy=Math.sin(p.pitch)*p.speed*lift-(1-lift)*9;
 if(p.speed<58&&p.airborne){vy-= (58-p.speed)*.35; if(p.speed<44&&Math.random()<dt*2)beep(880,.09,'square')}
 p.vs=vy;
 const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
 const gust=state.wind*(0.6+0.4*Math.sin(time*.7)+ (state.wind>10?Math.sin(time*2.3)*.35:0));
 p.x+=(fx*Math.cos(p.pitch)*p.speed+gust)*dt;p.z+=fz*Math.cos(p.pitch)*p.speed*dt;p.y+=vy*dt+(state.wind>10?Math.sin(time*3.1)*dt*3:0);
 if(p.airborne&&Math.random()<dt*30)PARTICLES.push({x:p.x-fx*8,y:p.y-2,z:p.z-fz*8,life:1});
 for(let i=PARTICLES.length-1;i>=0;i--){PARTICLES[i].life-=dt*.7;if(PARTICLES[i].life<=0)PARTICLES.splice(i,1)}
 const onRunway=Math.abs(p.x)<46&&p.z>-470&&p.z<470;
 const floor=(onRunway?groundH(0,0):gh)+7;
 if(p.y<=floor){
   const hard=vy<-13||Math.abs(p.roll)>.55;
   if(p.airborne&&hard){p.hull-=clamp((-vy-8)*4+Math.abs(p.roll)*30,8,55);beep(90,.35,'sawtooth');say('Hard impact! Hull '+Math.round(p.hull)+'%')}
   p.y=floor;p.airborne=false;p.pitch=lerp(p.pitch,0,dt*6);p.roll=lerp(p.roll,0,dt*6);
   if(p.speed<3&&state.ring>=RINGS.length&&onRunway&&!state.landed){state.landed=true;state.over=true;state.won=true;const center=1-clamp(Math.abs(p.x)/46,0,1);state.grade=p.hull>92&&center>.7?'S — BUTTER LANDING':p.hull>75?'A — SMOOTH':p.hull>50?'B — FIRM':'C — SURVIVED';state.score+=Math.round(p.fuel*8+p.hull*6+center*400+(state.grade[0]==='S'?1000:state.grade[0]==='A'?500:0));beep(660,.25);setTimeout(()=>beep(990,.4),180);say('Delivered! Landing grade '+state.grade)}
   if(p.speed>58&&p.pitch>.05)p.airborne=true;
 } else if(p.y>floor+3)p.airborne=true;
 if(p.hull<=0){state.over=true;state.won=false;say('Aircraft wrecked — press ENTER to retry')}
 // rings
 const r=RINGS[state.ring];
 if(r){const d=Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z);
   if(d<r.r){r.done=true;state.ring++;const pts=Math.round((500+p.speed)*state.combo);state.score+=pts;state.bestCombo=Math.max(state.bestCombo,state.combo);state.combo=Math.min(5,state.combo+1);state.comboT=14;beep(880+state.combo*110,.18);setTimeout(()=>beep(1320+state.combo*110,.22),90);say(state.ring>=RINGS.length?'All rings cleared — land on runway 36':'Ring '+state.ring+'/'+RINGS.length+'  +'+pts+'  COMBO x'+state.combo)}}
 if(AC&&engOsc){engOsc.frequency.value=42+p.throttle*95+p.speed*.12;engGain.gain.value=.015+p.throttle*.05;windGain.gain.value=clamp(p.speed/220,0,1)*.055}
}
// ---- rendering ----
function camBasis(){
 const p=plane,back=camMode===0?0:34,up=camMode===0?4:11;
 const cx=p.x-Math.sin(p.yaw)*back,cz=p.z-Math.cos(p.yaw)*back,cy=p.y+up;
 const cyaw=Math.cos(p.yaw),syaw=Math.sin(p.yaw);
 return{cx,cy,cz,cyaw,syaw,cp:Math.cos(p.pitch*.82),sp:Math.sin(p.pitch*.82),cr:Math.cos(p.roll*.72),sr:Math.sin(p.roll*.72)};
}
let CB=null;
function proj(x,y,z){
 let dx=x-CB.cx,dy=y-CB.cy,dz=z-CB.cz;
 let rx=dx*CB.cyaw-dz*CB.syaw, rz=dx*CB.syaw+dz*CB.cyaw, ry=dy;
 let ry2=ry*CB.cp-rz*CB.sp, rz2=ry*CB.sp+rz*CB.cp;
 let rx2=rx*CB.cr-ry2*CB.sr, ry3=rx*CB.sr+ry2*CB.cr;
 if(rz2<4)return null;
 const f=H*1.05;return{x:W/2+rx2*f/rz2,y:H*.52-ry3*f/rz2,z:rz2,s:f/rz2};
}
function poly(pts,fill){ctx.beginPath();let started=false;for(const q of pts){if(!q){started=false;continue}if(!started){ctx.moveTo(q.x,q.y);started=true}else ctx.lineTo(q.x,q.y)}ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
function draw(){
 CB=camBasis();const p=plane;
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#8fd8ff');sky.addColorStop(.48,'#dff7e8');sky.addColorStop(.62,'#fff3cf');sky.addColorStop(1,'#9ed7a8');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 // sun + clouds
 const sun=proj(p.x-Math.sin(p.yaw)*4000+1500,1500,p.z-Math.cos(p.yaw)*4000);
 if(sun){const g=ctx.createRadialGradient(sun.x,sun.y,4,sun.x,sun.y,150);g.addColorStop(0,'rgba(255,255,220,.95)');g.addColorStop(1,'rgba(255,255,220,0)');ctx.fillStyle=g;ctx.fillRect(sun.x-160,sun.y-160,320,320)}
 // terrain mesh
 const stepG=170,range=2600,cx0=Math.round(p.x/stepG)*stepG,cz0=Math.round(p.z/stepG)*stepG;
 const quads=[];
 for(let gx=cx0-range;gx<cx0+range;gx+=stepG)for(let gz=cz0-range;gz<cz0+range;gz+=stepG){
   const mx=gx+stepG/2,mz=gz+stepG/2,dist=Math.hypot(mx-p.x,mz-p.z);if(dist>range)continue;
   const corners=[[gx,gz],[gx+stepG,gz],[gx+stepG,gz+stepG],[gx,gz+stepG]].map(([x,z])=>proj(x,groundH(x,z),z));
   if(corners.some(c=>!c))continue;
   const h=groundH(mx,mz),river=Math.abs(mx-Math.sin(mz*.0016)*260)<46;
   quads.push({corners,dist,h,river,n:noise(mx*.01,mz*.01)});
 }
 quads.sort((a,b)=>b.dist-a.dist);
 for(const q of quads){
   let col;
   if(q.river)col='#35b6d9';
   else if(q.h>330)col=q.n>.6?'#eef4ef':'#8b9a8d';
   else if(q.h>210)col='#4d7c4f';
   else col=q.n>.82?'#d9c46a':q.n>.68?'#8fca6d':q.n>.45?'#69b96b':'#4da75e';
   const fog=clamp(q.dist/2600,0,.72);
   poly(q.corners,col);ctx.fillStyle=\`rgba(220,245,230,\${fog})\`;ctx.beginPath();q.corners.forEach((c,i)=>i?ctx.lineTo(c.x,c.y):ctx.moveTo(c.x,c.y));ctx.closePath();ctx.fill();
 }
 drawRunway();drawObjects();drawRings();drawClouds();drawParticles();
 if(camMode===1)drawPlane();else drawCockpit();
 drawHUD();
}
function drawRunway(){
 const y=groundH(0,0)+1;
 const pts=[[-46,-470],[46,-470],[46,470],[-46,470]].map(([x,z])=>proj(x,y,z));
 if(pts.every(Boolean))poly(pts,'#39424a');
 ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2;
 for(let z=-440;z<470;z+=70){const a=proj(0,y+1,z),b=proj(0,y+1,z+34);if(a&&b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
 for(const sx of[-46,46])for(let z=-460;z<470;z+=92){const a=proj(sx,y+2,z);if(a){ctx.fillStyle='#39ff88';ctx.beginPath();ctx.arc(a.x,a.y,clamp(a.s*2.2,1.5,6),0,TAU);ctx.fill()}}
 const t=proj(0,y+3,430);if(t&&t.z<1600){ctx.fillStyle='#fff';ctx.font=\`700 \${clamp(t.s*22,10,44)}px system-ui\`;ctx.textAlign='center';ctx.fillText('36',t.x,t.y)}
}
function drawObjects(){
 const items=[];
 for(const t of TREES){const d=Math.hypot(t.x-plane.x,t.z-plane.z);if(d<2400)items.push({d,k:'t',o:t})}
 for(const h of HOUSES){const d=Math.hypot(h.x-plane.x,h.z-plane.z);if(d<2400)items.push({d,k:'h',o:h})}
 items.sort((a,b)=>b.d-a.d);
 for(const it of items){
  if(it.k==='t'){const t=it.o,b=proj(t.x,t.h,t.z),top=proj(t.x,t.h+34*t.s,t.z);if(!b||!top)continue;
    ctx.strokeStyle='#5b4632';ctx.lineWidth=clamp(b.s*2,1,5);ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(top.x,top.y);ctx.stroke();
    ctx.fillStyle='#1e6b3a';ctx.beginPath();const w=clamp(b.s*15*t.s,2,46);ctx.moveTo(top.x,top.y-clamp(b.s*16,2,40));ctx.lineTo(top.x-w,top.y+clamp(b.s*14,2,34));ctx.lineTo(top.x+w,top.y+clamp(b.s*14,2,34));ctx.closePath();ctx.fill();
  }else{const h=it.o,c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>proj(h.x+a*h.w/2,h.h+h.hh,h.z+b*h.d/2));
    const base=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>proj(h.x+a*h.w/2,h.h,h.z+b*h.d/2));
    if(c.some(q=>!q)||base.some(q=>!q))continue;
    poly([base[0],base[1],c[1],c[0]],'#e8e2d2');poly([base[1],base[2],c[2],c[1]],'#cfc6ae');poly(c,'#b8543f');
  }
 }
}
function drawRings(){
 RINGS.forEach((r,i)=>{
  const c=proj(r.x,r.y,r.z);if(!c)return;
  const active=i===state.ring,rad=r.r*c.s;
  if(rad<2)return;
  ctx.save();ctx.translate(c.x,c.y);
  ctx.strokeStyle=r.done?'rgba(120,255,170,.35)':active?'#39ff88':'rgba(255,210,80,.85)';
  ctx.lineWidth=clamp(rad*.09,2,14);ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=active?26:8;
  ctx.beginPath();ctx.ellipse(0,0,rad,rad*.96,0,0,TAU);ctx.stroke();
  ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font=\`800 \${clamp(rad*.34,10,42)}px system-ui\`;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(String(i+1),0,0);ctx.restore();
  if(active){ // guide line
    ctx.strokeStyle='rgba(57,255,136,.35)';ctx.setLineDash([6,10]);ctx.beginPath();ctx.moveTo(W/2,H*.52);ctx.lineTo(c.x,c.y);ctx.stroke();ctx.setLineDash([]);
  }
 });
}
function drawParticles(){for(const pt of PARTICLES){const q=proj(pt.x,pt.y,pt.z);if(!q)continue;ctx.fillStyle='rgba(255,255,255,'+(pt.life*.45)+')';ctx.beginPath();ctx.arc(q.x,q.y,clamp(q.s*3*(1.4-pt.life),1,16),0,TAU);ctx.fill()}}
function drawMinimap(){const mw=150,mh=190,x=W-mw-16,y=H-mh-(camMode===0?H*.19+16:16);ctx.fillStyle='rgba(5,24,15,.82)';roundRect(x,y,mw,mh,14);ctx.fill();ctx.strokeStyle='rgba(57,255,136,.6)';ctx.stroke();
 const mx=v=>x+mw/2+v/5200*mw, mz=v=>y+mh-18-(v+8200)/9000*(mh-36);
 ctx.strokeStyle='rgba(80,200,255,.8)';ctx.lineWidth=3;ctx.beginPath();for(let z=600;z>-8200;z-=400){const px=mx(Math.sin(z*.0016)*260),py=mz(z);z===600?ctx.moveTo(px,py):ctx.lineTo(px,py)}ctx.stroke();
 ctx.fillStyle='#fff';ctx.fillRect(mx(0)-3,mz(430)-14,6,28);
 RINGS.forEach((r,i)=>{ctx.fillStyle=r.done?'#39ff88':i===state.ring?'#ffb020':'rgba(255,255,255,.55)';ctx.beginPath();ctx.arc(mx(r.x),mz(r.z),i===state.ring?5:3.5,0,TAU);ctx.fill()});
 ctx.save();ctx.translate(mx(plane.x),mz(plane.z));ctx.rotate(Math.atan2(Math.sin(plane.yaw),-Math.cos(plane.yaw)));ctx.fillStyle='#39ff88';ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(6,7);ctx.lineTo(0,3);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.restore();
 ctx.fillStyle='#eafff1';ctx.font='800 11px system-ui';ctx.textAlign='left';ctx.fillText('VALE MAP',x+10,y+16);
 if(state.wind>0){ctx.fillStyle='#ffb020';ctx.fillText('WIND → '+Math.round(state.wind*1.94)+' kt',x+10,y+mh-8)}}
function drawClouds(){
 for(const c of CLOUDS){const q=proj(c.x,c.y,c.z);if(!q||q.z>5200)continue;const s=c.s*q.s;
  ctx.fillStyle='rgba(255,255,255,.82)';
  for(const[ox,oy,r]of[[-.5,.1,.55],[0,-.15,.75],[.55,.08,.6],[.15,.18,.65]]){ctx.beginPath();ctx.ellipse(q.x+ox*s,q.y+oy*s*.4,r*s,r*s*.34,0,0,TAU);ctx.fill()}}
}
function drawPlane(){
 const cx=W/2,cy=H*.58,s=Math.min(W,H)/640;
 ctx.save();ctx.translate(cx,cy);ctx.rotate(plane.roll*.55);ctx.scale(s,s);
 ctx.fillStyle='rgba(0,0,0,.18)';ctx.beginPath();ctx.ellipse(0,86,190,20,0,0,TAU);ctx.fill();
 // wings
 const wing=ctx.createLinearGradient(-260,0,260,0);wing.addColorStop(0,'#0d7a45');wing.addColorStop(.5,'#39ff88');wing.addColorStop(1,'#0d7a45');
 ctx.fillStyle=wing;ctx.beginPath();ctx.moveTo(-268,26);ctx.lineTo(-58,-8);ctx.lineTo(58,-8);ctx.lineTo(268,26);ctx.lineTo(238,48);ctx.lineTo(-238,48);ctx.closePath();ctx.fill();
 // tail
 ctx.fillStyle='#0d7a45';ctx.beginPath();ctx.moveTo(-72,72);ctx.lineTo(0,34);ctx.lineTo(72,72);ctx.lineTo(56,88);ctx.lineTo(-56,88);ctx.closePath();ctx.fill();
 ctx.fillStyle='#123524';ctx.beginPath();ctx.moveTo(-10,78);ctx.lineTo(0,18);ctx.lineTo(14,78);ctx.closePath();ctx.fill();
 // fuselage
 const body=ctx.createLinearGradient(-42,0,42,0);body.addColorStop(0,'#dfe9e2');body.addColorStop(.5,'#ffffff');body.addColorStop(1,'#b9cdc2');
 ctx.fillStyle=body;ctx.beginPath();ctx.ellipse(0,16,42,96,0,0,TAU);ctx.fill();
 ctx.fillStyle='#0d7a45';ctx.fillRect(-42,34,84,13);
 // canopy + prop blur
 ctx.fillStyle='#173a4d';ctx.beginPath();ctx.ellipse(0,-34,27,42,0,0,TAU);ctx.fill();
 ctx.fillStyle='rgba(180,240,255,.75)';ctx.beginPath();ctx.ellipse(-8,-48,11,24,-.3,0,TAU);ctx.fill();
 ctx.strokeStyle='rgba(30,40,35,.35)';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(0,-92,74,13,0,0,TAU);ctx.stroke();
 ctx.fillStyle='#ffb020';ctx.beginPath();ctx.arc(0,-92,11,0,TAU);ctx.fill();
 ctx.fillStyle='#0b2e1c';ctx.font='800 19px system-ui';ctx.textAlign='center';ctx.fillText('VALE POST',0,72);
 ctx.restore();
}
function gauge(x,y,r,label,val,unit,frac,color){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='rgba(6,24,16,.88)';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
 ctx.strokeStyle='#39ff88';ctx.lineWidth=2;ctx.stroke();
 ctx.strokeStyle='rgba(255,255,255,.35)';for(let i=0;i<=10;i++){const a=Math.PI*.75+i*Math.PI*1.5/10;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.78,Math.sin(a)*r*.78);ctx.lineTo(Math.cos(a)*r*.9,Math.sin(a)*r*.9);ctx.stroke()}
 const a=Math.PI*.75+clamp(frac,0,1)*Math.PI*1.5;
 ctx.strokeStyle=color||'#ffb020';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*r*.72,Math.sin(a)*r*.72);ctx.stroke();
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font=\`800 \${r*.34}px system-ui\`;ctx.fillText(val,0,r*.42);
 ctx.font=\`700 \${r*.2}px system-ui\`;ctx.fillStyle='#9fe8bb';ctx.fillText(label+' '+unit,0,r*.68);ctx.restore();
}
function drawCockpit(){
 const p=plane;
 // nose + prop
 ctx.save();ctx.translate(W/2,H);ctx.rotate(p.roll*.25);
 ctx.fillStyle='#10281b';ctx.beginPath();ctx.moveTo(-W*.42,0);ctx.quadraticCurveTo(-W*.2,-H*.24,0,-H*.27);ctx.quadraticCurveTo(W*.2,-H*.24,W*.42,0);ctx.closePath();ctx.fill();
 ctx.fillStyle='#39ff88';ctx.fillRect(-W*.42,-6,W*.84,6);
 ctx.strokeStyle='rgba(20,30,25,.4)';ctx.lineWidth=10;ctx.beginPath();ctx.ellipse(0,-H*.29,W*.17,H*.035,0,0,TAU);ctx.stroke();
 ctx.restore();
 // panel
 const ph=H*.19;ctx.fillStyle='rgba(5,20,13,.94)';ctx.fillRect(0,H-ph,W,ph);
 ctx.fillStyle='#39ff88';ctx.fillRect(0,H-ph,W,3);
 const r=Math.min(62,H*.075),cy=H-ph/2;
 gauge(W*.16,cy,r,'SPEED',Math.round(p.speed*1.94),'kt',p.speed/215);
 gauge(W*.34,cy,r,'ALT',Math.round(Math.max(0,p.y-groundH(p.x,p.z))*3.28),'ft',clamp(p.y/900,0,1));
 gauge(W*.5,cy,r,'HDG',String(Math.round(deg(p.yaw+Math.PI))).padStart(3,'0'),'°',deg(p.yaw+Math.PI)/360,'#39ff88');
 gauge(W*.66,cy,r,'FUEL',Math.round(p.fuel),'%',p.fuel/100,p.fuel<20?'#ff5040':'#ffb020');
 gauge(W*.84,cy,r,'THR',Math.round(p.throttle*100),'%',p.throttle,'#39ff88');
}
function drawHUD(){
 const p=plane,alt=Math.max(0,p.y-groundH(p.x,p.z));
 ctx.textAlign='left';ctx.textBaseline='alphabetic';
 // top bar
 ctx.fillStyle='rgba(5,24,15,.82)';roundRect(14,14,Math.min(560,W-28),64,14);ctx.fill();
 ctx.fillStyle='#39ff88';ctx.font='900 24px system-ui';ctx.fillText('NEON VALE COURIER',30,44);
 ctx.fillStyle='#eafff1';ctx.font='700 16px system-ui';
 ctx.fillText('Mission '+state.mission+' '+MISSIONS[(state.mission-1)%MISSIONS.length].name+'   Score '+state.score+'   Rings '+state.ring+'/'+RINGS.length+'   Hull '+Math.round(p.hull)+'%',30,68);
 if(state.combo>1){ctx.fillStyle='#ffb020';ctx.font='900 18px system-ui';ctx.fillText('COMBO x'+state.combo,30,96);ctx.fillStyle='rgba(255,176,32,.35)';roundRect(140,84,120,10,5);ctx.fill();ctx.fillStyle='#ffb020';roundRect(140,84,120*clamp(state.comboT/14,0,1),10,5);ctx.fill()}
 drawMinimap();
 // flight data right
 ctx.fillStyle='rgba(5,24,15,.82)';roundRect(W-252,14,238,96,14);ctx.fill();
 ctx.fillStyle='#eafff1';ctx.font='800 19px ui-monospace,monospace';
 ctx.fillText('ALT  '+String(Math.round(alt*3.28)).padStart(4,' ')+' ft',W-232,44);
 ctx.fillText('SPD  '+String(Math.round(p.speed*1.94)).padStart(4,' ')+' kt',W-232,70);
 ctx.fillText('HDG  '+String(Math.round(deg(p.yaw+Math.PI))).padStart(3,'0')+'°  VS '+(p.vs>=0?'+':'')+Math.round(p.vs*196),W-232,96);
 // compass tape
 ctx.fillStyle='rgba(5,24,15,.75)';roundRect(W/2-190,16,380,34,10);ctx.fill();
 ctx.fillStyle='#fff';ctx.font='800 15px system-ui';ctx.textAlign='center';
 const hd=deg(p.yaw+Math.PI);
 for(let d=-60;d<=60;d+=15){const v=((Math.round((hd+d)/15)*15)%360+360)%360;const label=v===0?'N':v===90?'E':v===180?'S':v===270?'W':(v%30===0?String(v/10):'·');
   ctx.fillText(label,W/2+d*3,38)}
 ctx.fillStyle='#ffb020';ctx.beginPath();ctx.moveTo(W/2,50);ctx.lineTo(W/2-7,60);ctx.lineTo(W/2+7,60);ctx.closePath();ctx.fill();
 // crosshair / horizon
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(W/2-34,H*.52);ctx.lineTo(W/2-10,H*.52);ctx.moveTo(W/2+10,H*.52);ctx.lineTo(W/2+34,H*.52);ctx.stroke();
 ctx.beginPath();ctx.arc(W/2,H*.52,5,0,TAU);ctx.stroke();
 // target arrow
 const tgt=state.ring<RINGS.length?RINGS[state.ring]:{x:0,y:groundH(0,0)+40,z:0};
 const dist=Math.round(Math.hypot(p.x-tgt.x,p.y-tgt.y,p.z-tgt.z));
 const bearing=wrap(Math.atan2(tgt.x-p.x,tgt.z-p.z)-p.yaw);
 ctx.save();ctx.translate(W/2,H- (camMode===0?H*.23:64));ctx.rotate(bearing);
 ctx.fillStyle='#39ff88';ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(13,12);ctx.lineTo(0,4);ctx.lineTo(-13,12);ctx.closePath();ctx.fill();ctx.restore();
 ctx.fillStyle='#062015';ctx.font='900 17px system-ui';ctx.textAlign='center';
 const label=(state.ring<RINGS.length?'RING '+(state.ring+1):'RUNWAY 36')+'  '+dist+' m';
 const tw=ctx.measureText(label).width+28;ctx.fillStyle='rgba(57,255,136,.92)';roundRect(W/2-tw/2,H-(camMode===0?H*.23:64)+18,tw,30,15);ctx.fill();
 ctx.fillStyle='#062015';ctx.fillText(label,W/2,H-(camMode===0?H*.23:64)+39);
 if(msgT>0&&msg){ctx.font='800 22px system-ui';const mw=ctx.measureText(msg).width+36;
   ctx.fillStyle='rgba(5,24,15,.88)';roundRect(W/2-mw/2,66,mw,40,12);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(msg,W/2,93)}
 // help
 ctx.textAlign='left';ctx.fillStyle='rgba(5,24,15,.72)';roundRect(14,H-(camMode===0?H*.19+58:58),Math.min(760,W-28),44,12);ctx.fill();
 ctx.fillStyle='#dfffe9';ctx.font='700 15px system-ui';
 ctx.fillText('SHIFT/CTRL throttle · W/S or ↑/↓ pitch · A/D roll · hold mouse to steer · wheel throttle · SPACE brake · C camera · R reset',28,H-(camMode===0?H*.19+30:30));
 if(!state.started&&!SHOT)overlay('NEON VALE COURIER','Thread 9 glowing rings over the valley, then land on runway 36.','Press SHIFT to throttle up — click or press any key to begin');
 if(paused)overlay('PAUSED','Take a breath, courier.','Press P to resume');
 if(state.over)overlay(state.won?'DELIVERY COMPLETE':'MISSION FAILED','Score '+state.score+' · '+(state.grade?'Landing '+state.grade+' · ':'')+'Best combo x'+state.bestCombo+' · Fuel '+Math.round(p.fuel)+'% · Hull '+Math.round(p.hull)+'%','Press ENTER for '+(state.won?'the next mission':'another try'));
}
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function overlay(t,sub,foot){
 ctx.fillStyle='rgba(3,18,10,.62)';ctx.fillRect(0,0,W,H);
 ctx.textAlign='center';ctx.fillStyle='#39ff88';ctx.font='900 '+Math.min(64,W/13)+'px system-ui';ctx.fillText(t,W/2,H*.4);
 ctx.fillStyle='#fff';ctx.font='700 22px system-ui';ctx.fillText(sub,W/2,H*.47);
 ctx.font='600 18px system-ui';ctx.fillStyle='#c9f5d8';ctx.fillText(foot,W/2,H*.54);
}
let last=performance.now();
function frame(now){const dt=clamp((now-last)/1000,0,.05);last=now;step(dt);draw();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
window.__game={plane:()=>plane,state:()=>state,reset};
</script></body></html>
`;

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(join(out, 'game'), { recursive: true });
writeFileSync(join(out, 'game', 'index.html'), GAME_HTML);
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
