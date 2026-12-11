const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
const $=id=>document.getElementById(id),keys=new Set();
const ui={overlay:$('overlay'),start:$('start'),cores:$('cores'),attempts:$('attempts'),checkpoint:$('checkpoint'),hint:$('hint')};
const gravity=.48,accel=.62,maxSpeed=3.75,friction=.78,jump=-11.6;
const player={x:38,y:450,w:24,h:38,vx:0,vy:0,onGround:false,face:1,walk:0};
const platforms=[
{x:0,y:490,w:285,h:50,type:'ground'},{x:170,y:400,w:125,h:16,type:'normal'},
{x:345,y:432,w:145,h:16,type:'moving',baseX:345,range:62,speed:1.05,dir:1},
{x:500,y:490,w:460,h:50,type:'ground'},{x:430,y:340,w:125,h:16,type:'normal'},
{x:650,y:285,w:135,h:16,type:'normal'},{x:810,y:390,w:110,h:16,type:'normal'}
];
const cores=[{x:235,y:360,got:false,label:'A'},{x:485,y:300,got:false,label:'B'},{x:715,y:245,got:false,label:'C'}];
const drone={x:555,y:385,r:17,min:535,max:785,speed:2.0,dir:1};
const laser={x:615,y:385,w:12,h:105,phase:0,active:true};
const spikes=[{x:285,y:472,w:62,h:18},{x:785,y:472,w:45,h:18},{x:850,y:372,w:38,h:18}];
const goal={x:900,y:405,w:38,h:85};
let started=false,won=false,attempts=1,checkpoint=false,checkpointX=525,checkpointY=452,jumpQueued=false,last=0,elapsed=0,particles=[];
function hit(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function resetPlayer(){player.x=checkpoint?checkpointX:38;player.y=checkpoint?checkpointY:450;player.vx=0;player.vy=0;player.onGround=false;}
function reset(full=false){if(full){attempts=1;checkpoint=false;cores.forEach(c=>c.got=false);checkpointX=525;checkpointY=452;}resetPlayer();won=false;jumpQueued=false;elapsed=0;drone.x=555;drone.dir=1;laser.phase=0;ui.attempts.textContent=attempts;ui.cores.textContent=`${cores.filter(c=>c.got).length} / 3`;ui.checkpoint.textContent=checkpoint?'ACTIVO':'INACTIVO';ui.checkpoint.style.color=checkpoint?'#69f0ad':'#ff7187';ui.hint.textContent='Consejo: observa el ritmo del láser antes de cruzar.';}
function respawn(){attempts++;ui.attempts.textContent=attempts;resetPlayer();}
function update(dt){if(!started||won)return;const s=Math.min(dt/16.667,2);elapsed+=dt;
platforms.filter(p=>p.type==='moving').forEach(p=>{p.x+=p.speed*p.dir*s;if(p.x>p.baseX+p.range||p.x<p.baseX-p.range)p.dir*=-1;});
const left=keys.has('a')||keys.has('arrowleft'),right=keys.has('d')||keys.has('arrowright'),dir=Number(right)-Number(left);
if(dir){player.vx+=dir*accel*s;player.face=dir;}else player.vx*=Math.pow(friction,s);player.vx=Math.max(-maxSpeed,Math.min(maxSpeed,player.vx));
if(jumpQueued&&player.onGround){player.vy=jump;player.onGround=false;}jumpQueued=false;
let oldX=player.x;player.x+=player.vx*s;player.x=Math.max(0,Math.min(W-player.w,player.x));
player.vy=Math.min(player.vy+gravity*s,12);const oldY=player.y;player.y+=player.vy*s;player.onGround=false;
for(const p of platforms){const horiz=player.x+player.w>p.x&&player.x<p.x+p.w;const crossed=oldY+player.h<=p.y+4&&player.y+player.h>=p.y&&player.vy>=0;if(horiz&&crossed){player.y=p.y-player.h;player.vy=0;player.onGround=true;if(p.type==='moving')player.x+=p.speed*p.dir*s;}}
// Láser: ciclo visible de 2.8 segundos, con una ventana segura breve.
laser.phase=(elapsed%2800)/2800;laser.active=laser.phase<.69;
// Dron patrulla y cambia de dirección en los extremos.
drone.x+=drone.speed*drone.dir*s;if(drone.x>drone.max||drone.x<drone.min)drone.dir*=-1;
cores.forEach(c=>{if(!c.got&&hit(player,{x:c.x-13,y:c.y-13,w:26,h:26})){c.got=true;for(let i=0;i<12;i++)particles.push({x:c.x,y:c.y,vx:(Math.random()-.5)*4,vy:(Math.random()-.5)*4,life:28});ui.cores.textContent=`${cores.filter(v=>v.got).length} / 3`;}});
if(!checkpoint&&player.x>505&&player.x<570&&player.y+player.h>=490){checkpoint=true;checkpointX=525;checkpointY=452;ui.checkpoint.textContent='ACTIVO';ui.checkpoint.style.color='#69f0ad';ui.hint.textContent='Checkpoint activado. Si fallas, continuarás desde aquí.';}
const droneBox={x:drone.x-drone.r,y:drone.y-drone.r,w:drone.r*2,h:drone.r*2};
if(hit(player,droneBox)||spikes.some(sp=>hit(player,sp))||(laser.active&&hit(player,{x:laser.x,y:laser.y,w:laser.w,h:laser.h}))||player.y>H+30){respawn();}
if(cores.every(c=>c.got)&&hit(player,goal)){won=true;ui.overlay.classList.remove('hidden');$('overlay-title').textContent='¡PROTOCOLO COMPLETADO!';$('overlay-text').textContent='Recuperaste los tres núcleos, superaste las defensas y alcanzaste el portal. Has dominado el desafío final de TECH ARENA.';ui.start.textContent='JUGAR DE NUEVO';window.parent.postMessage({type:'TECH_ARENA_PLATFORMER_COMPLETE',worldId:'ai'},window.location.origin);}
if(Math.abs(player.vx)>.2&&player.onGround)player.walk+=.2*s;particles.forEach(p=>{p.x+=p.vx*s;p.y+=p.vy*s;p.life-=s;});particles=particles.filter(p=>p.life>0);
}
function background(){let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#14152f');g.addColorStop(1,'#0b172a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.strokeStyle='#283456';ctx.lineWidth=1;for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.fillStyle='#63e8ff';ctx.font='bold 11px Arial';ctx.fillText('NEURAL NETWORK // CORE RECOVERY',22,26);}
function drawPlatforms(){platforms.forEach(p=>{ctx.fillStyle=p.type==='moving'?'#7654bd':'#263b60';ctx.fillRect(p.x,p.y,p.w,p.type==='ground'?H-p.y:p.h);ctx.fillStyle=p.type==='moving'?'#c39cff':'#62dff2';ctx.fillRect(p.x,p.y,p.w,4);});}
function drawSpikes(){spikes.forEach(sp=>{ctx.fillStyle='#ff426f';for(let x=sp.x;x<sp.x+sp.w;x+=12){ctx.beginPath();ctx.moveTo(x,sp.y+sp.h);ctx.lineTo(x+6,sp.y);ctx.lineTo(x+12,sp.y+sp.h);ctx.fill();}});}
function drawCore(c){if(c.got)return;ctx.save();ctx.translate(c.x,c.y);ctx.rotate(elapsed/480);ctx.shadowColor='#63e8ff';ctx.shadowBlur=16;ctx.fillStyle='#63e8ff';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(12,0);ctx.lineTo(0,13);ctx.lineTo(-12,0);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#10243a';ctx.font='bold 9px Arial';ctx.textAlign='center';ctx.fillText(c.label,0,3);ctx.restore();}
function draw(){ctx.clearRect(0,0,W,H);background();drawPlatforms();drawSpikes();cores.forEach(drawCore);
// Láser con indicador de estado.
ctx.fillStyle='#39405f';ctx.fillRect(laser.x-5,laser.y-10,22,laser.h+20);if(laser.active){ctx.shadowColor='#ff3c79';ctx.shadowBlur=18;ctx.fillStyle='#ff477d';ctx.fillRect(laser.x,laser.y,laser.w,laser.h);ctx.shadowBlur=0;}else{ctx.fillStyle='#55f0b1';ctx.fillRect(laser.x,laser.y,laser.w,laser.h);}
ctx.fillStyle=laser.active?'#ff789b':'#70ffc3';ctx.font='bold 9px Arial';ctx.fillText(laser.active?'LASER ACTIVO':'VENTANA SEGURA',laser.x-48,laser.y-17);
// Dron centinela.
ctx.save();ctx.translate(drone.x,drone.y);ctx.shadowColor='#ff4d9b';ctx.shadowBlur=14;ctx.fillStyle='#e94d91';ctx.beginPath();ctx.arc(0,0,drone.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#21152f';ctx.fillRect(-9,-4,18,8);ctx.fillStyle='#63e8ff';ctx.fillRect(-5,-2,10,4);ctx.restore();
ctx.fillStyle=cores.every(c=>c.got)?'#5af0ad':'#51446e';ctx.fillRect(goal.x,goal.y,goal.w,goal.h);ctx.fillStyle='#11152a';ctx.fillRect(goal.x+7,goal.y+8,goal.w-14,goal.h-8);ctx.fillStyle='#fff';ctx.font='bold 10px Arial';ctx.fillText('PORTAL',goal.x-5,goal.y-10);
// Jugador pixel-art.
ctx.save();ctx.translate(player.x+player.w/2,player.y);if(player.face<0)ctx.scale(-1,1);ctx.fillStyle='#2b183e';ctx.fillRect(-8,2,16,5);ctx.fillRect(-11,7,22,9);ctx.fillStyle='#f2b78e';ctx.fillRect(-8,7,16,9);ctx.fillStyle='#251936';ctx.fillRect(-6,11,4,3);ctx.fillRect(3,11,4,3);ctx.fillStyle='#8d65ff';ctx.fillRect(-9,17,18,11);ctx.fillStyle='#63e8ff';ctx.fillRect(-6,20,12,5);const leg=player.onGround?Math.sin(player.walk)*2:0;ctx.fillStyle='#2b183e';ctx.fillRect(-6,28,5,7+leg);ctx.fillRect(1,28,5,7-leg);ctx.restore();
particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/28);ctx.fillStyle='#63e8ff';ctx.fillRect(p.x,p.y,4,4);ctx.globalAlpha=1;});ctx.fillStyle='#a9a4c8';ctx.font='bold 10px Arial';ctx.fillText('RECUPERA LOS NÚCLEOS A · B · C',22,52);}
function loop(t){const dt=last?t-last:16.667;last=t;update(dt);draw();requestAnimationFrame(loop);}
document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup',' '].includes(k))e.preventDefault();if(!keys.has(k)&&[' ','arrowup','w'].includes(k))jumpQueued=true;keys.add(k);if(k==='r'&&started)reset();});document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
ui.start.addEventListener('click',()=>{if(won)reset(true);started=true;ui.overlay.classList.add('hidden');ui.start.textContent='INICIAR SIMULACIÓN';});$('restart').addEventListener('click',()=>{reset();started=true;ui.overlay.classList.add('hidden');});reset(true);requestAnimationFrame(loop);
