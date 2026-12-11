const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const keys = new Set();
const ui = {
  overlay: document.getElementById('overlay'),
  start: document.getElementById('start'),
  attempts: document.getElementById('attempts'),
  plate: document.getElementById('plate-status'),
  hint: document.getElementById('hint')
};

const floorY = 490;
const playerStart = { x: 62, y: floorY - 38 };
const boxStart = { x: 300, y: floorY - 44 };
const player = { x: playerStart.x, y: playerStart.y, w: 25, h: 38, vx: 0, vy: 0, onGround: false, face: 1, walk: 0 };
const box = { x: boxStart.x, y: boxStart.y, w: 44, h: 44, vx: 0 };
const plate = { x: 505, y: floorY - 10, w: 74, h: 10 };
const spikes = { x: 660, y: floorY - 28, w: 170, h: 28 };
const goal = { x: 884, y: floorY - 90, w: 48, h: 90 };

const physics = { acceleration: 0.62, maxSpeed: 3.15, friction: 0.74, gravity: 0.43, maxFall: 10, jumpForce: 10.2 };
let started = false, won = false, attempts = 1, lastTime = 0, jumpQueued = false, plateActive = false;
let particles = [];

function overlap(a,b) {
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}
function resetPlayer() {
  player.x=playerStart.x; player.y=playerStart.y; player.vx=0; player.vy=0; player.onGround=false; player.face=1; player.walk=0;
}
function reset(full=false) {
  jumpQueued=false;
  if(full) attempts=1;
  resetPlayer();
  box.x=boxStart.x; box.y=boxStart.y; box.vx=0;
  plateActive=false; won=false; particles=[];
  ui.attempts.textContent=attempts;
  ui.plate.textContent='INACTIVA'; ui.plate.style.color='#ff7187';
  ui.hint.textContent='Pista: la caja también puede activar mecanismos.';
}
function respawn() {
  jumpQueued=false;
  attempts++;
  resetPlayer();
  ui.attempts.textContent=attempts;
}
function update(delta) {
  if(!started || won) return;
  const step=Math.min(delta/16.667,2);
  const left=keys.has('arrowleft')||keys.has('a');
  const right=keys.has('arrowright')||keys.has('d');
  const dir=Number(right)-Number(left);

  if(dir!==0) {
    player.vx += dir*physics.acceleration*step;
    player.face=dir;
  } else {
    player.vx *= Math.pow(physics.friction,step);
    if(Math.abs(player.vx)<0.06) player.vx=0;
  }
  player.vx=Math.max(-physics.maxSpeed,Math.min(physics.maxSpeed,player.vx));

  // Salto: se ejecuta una sola vez al pulsar W, flecha arriba o espacio.
  if(jumpQueued && player.onGround) {
    player.vy=-physics.jumpForce;
    player.onGround=false;
  }
  jumpQueued=false;

  // Movimiento horizontal y empuje de caja: solo se mueve si hay espacio libre.
  const nextX=player.x+player.vx;
  const horizontalProbe={x:nextX,y:player.y,w:player.w,h:player.h};
  if(overlap(horizontalProbe,box) && player.y+player.h > box.y+8) {
    const pushX=box.x+player.vx;
    const boxBlocked=pushX<210 || pushX+box.w>630;
    if(!boxBlocked) {
      box.x=pushX;
      player.x=player.vx>0 ? box.x-player.w : box.x+box.w;
      box.vx=player.vx;
    } else {
      player.vx=0;
    }
  } else {
    player.x=nextX;
  }
  player.x=Math.max(8,Math.min(W-player.w-8,player.x));

  // Física vertical del personaje y aterrizaje sobre suelo/caja.
  player.vy=Math.min(player.vy+physics.gravity*step,physics.maxFall);
  const oldY=player.y;
  player.y+=player.vy*step;
  player.onGround=false;

  const landingSurfaces=[
    {x:0,y:floorY,w:W,h:H-floorY},
    {x:box.x,y:box.y,w:box.w,h:box.h}
  ];
  for(const surface of landingSurfaces) {
    const horizontal=player.x+player.w>surface.x && player.x<surface.x+surface.w;
    const crossed=oldY+player.h<=surface.y+3 && player.y+player.h>=surface.y && player.vy>=0;
    if(horizontal && crossed) {
      player.y=surface.y-player.h;
      player.vy=0;
      player.onGround=true;
    }
  }

  // Caja permanece sobre el suelo y conserva el empuje con una pequeña inercia.
  box.vx*=Math.pow(0.70,step);
  box.x+=box.vx*step;
  box.x=Math.max(210,Math.min(630-box.w,box.x));
  box.y=floorY-box.h;

  // Placa detecta la caja, no al personaje: el peso mantiene el circuito activo.
  const boxCenter=box.x+box.w/2;
  plateActive=boxCenter>=plate.x+8 && boxCenter<=plate.x+plate.w-8;
  ui.plate.textContent=plateActive?'ACTIVA':'INACTIVA';
  ui.plate.style.color=plateActive?'#69f0ad':'#ff7187';
  ui.hint.textContent=plateActive
    ? '¡Circuito activo! Los pinchos están desactivados. Cruza hasta la salida.'
    : 'Pista: empuja la caja hacia la placa morada para mantenerla presionada.';

  // Pinchos dañan al jugador si el circuito está apagado.
  if(!plateActive && overlap(player,spikes)) {
    respawn();
  }

  if(plateActive && overlap(player,goal)) {
    won=true;
    ui.overlay.classList.remove('hidden');
    document.getElementById('overlay-title').textContent='¡CIRCUITO RESUELTO!';
    document.getElementById('overlay-text').textContent='La caja mantuvo la placa presionada, los pinchos se apagaron y llegaste a la salida. ¡Buen trabajo!';
    ui.start.textContent='JUGAR DE NUEVO';
    // El juego principal registra el desafío y habilita el botón CONTINUAR.
    window.parent.postMessage({type:'TECH_ARENA_PLATFORMER_COMPLETE',worldId:'creator'},window.location.origin);
  }

  if(player.y>H+40) respawn();
  if(Math.abs(player.vx)>0.2 && player.onGround) player.walk+=0.18*step;
  particles.forEach(p=>{p.x+=p.vx*step;p.y+=p.vy*step;p.life-=step;});
  particles=particles.filter(p=>p.life>0);
}
function drawBackground() {
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#17152f');g.addColorStop(1,'#0e1830');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#332b55';ctx.lineWidth=1;
  for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  // Trazos de circuito decorativos en el fondo.
  ctx.strokeStyle='#31466b';ctx.lineWidth=3;
  [[55,110,180,110,180,155],[400,80,490,80,490,135],[690,95,785,95,785,145]].forEach(a=>{
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(a[2],a[3]);ctx.lineTo(a[4],a[5]);ctx.stroke();
  });
  ctx.fillStyle='#63e8ff';ctx.font='bold 11px Arial';ctx.fillText('LOGIC GRID // NODE 03',22,28);
  ctx.fillStyle='#263a5c';ctx.fillRect(0,floorY,W,H-floorY);
  ctx.fillStyle='#52638c';ctx.fillRect(0,floorY,W,5);
}
function drawBox() {
  ctx.fillStyle='#0007';ctx.fillRect(box.x+4,floorY-2,box.w,5);
  ctx.fillStyle='#a66b45';ctx.fillRect(box.x,box.y,box.w,box.h);
  ctx.fillStyle='#d99a68';ctx.fillRect(box.x+4,box.y+4,box.w-8,box.h-8);
  ctx.strokeStyle='#69405c';ctx.lineWidth=3;ctx.strokeRect(box.x+5,box.y+5,box.w-10,box.h-10);
  ctx.beginPath();ctx.moveTo(box.x+9,box.y+9);ctx.lineTo(box.x+box.w-9,box.y+box.h-9);ctx.moveTo(box.x+box.w-9,box.y+9);ctx.lineTo(box.x+9,box.y+box.h-9);ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold 8px Arial';ctx.textAlign='center';ctx.fillText('PESO',box.x+box.w/2,box.y+box.h/2+3);ctx.textAlign='left';
}
function drawPlate() {
  ctx.fillStyle=plateActive?'#4af0ad':'#b56cff';ctx.fillRect(plate.x,plate.y,plate.w,plate.h);
  ctx.fillStyle=plateActive?'#c7ffe6':'#ead7ff';ctx.fillRect(plate.x+7,plate.y+2,plate.w-14,3);
  ctx.fillStyle='#c7c0e0';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.fillText('PLACA',plate.x+plate.w/2,plate.y-12);ctx.textAlign='left';
  if(plateActive){ctx.fillStyle='#5cf0ad';ctx.fillRect(plate.x+plate.w/2-2,plate.y-25,4,10);}
}
function drawHazards() {
  if(plateActive) {
    ctx.fillStyle='#214e4d';ctx.fillRect(spikes.x,floorY-4,spikes.w,4);
    ctx.fillStyle='#63f2b1';ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.fillText('SEGURO',spikes.x+spikes.w/2,floorY-15);ctx.textAlign='left';
  } else {
    ctx.fillStyle='#ff426f';
    for(let x=spikes.x;x<spikes.x+spikes.w;x+=14){ctx.beginPath();ctx.moveTo(x,floorY-3);ctx.lineTo(x+7,floorY-29);ctx.lineTo(x+14,floorY-3);ctx.fill();}
    ctx.shadowColor='#ff315e';ctx.shadowBlur=10;ctx.fillRect(spikes.x,floorY-4,spikes.w,3);ctx.shadowBlur=0;
  }
}
function drawGoal() {
  ctx.save();ctx.shadowColor=plateActive?'#63f2b1':'#ff426f';ctx.shadowBlur=18;
  ctx.fillStyle=plateActive?'#42bd91':'#6d405c';ctx.fillRect(goal.x,goal.y,goal.w,goal.h);
  ctx.fillStyle='#17142e';ctx.fillRect(goal.x+7,goal.y+8,goal.w-14,goal.h-8);
  ctx.fillStyle=plateActive?'#ffe58a':'#8c789d';ctx.fillRect(goal.x+goal.w-13,goal.y+38,4,4);
  ctx.restore();ctx.fillStyle='#dcd5ff';ctx.font='bold 11px Arial';ctx.fillText('SALIDA',goal.x-2,goal.y-9);
}
function drawCharacter(p) {
  ctx.save();ctx.translate(Math.round(p.x+p.w/2),Math.round(p.y));
  if(p.face<0)ctx.scale(-1,1);
  ctx.fillStyle='#080b19aa';ctx.beginPath();ctx.ellipse(0,p.h+2,15,4,0,0,Math.PI*2);ctx.fill();
  // Se conserva el diseño pixel-art del protagonista de Cyber Defense.
  ctx.fillStyle='#2b183e';ctx.fillRect(-8,2,16,4);ctx.fillRect(-11,6,22,10);
  ctx.fillStyle='#f2b78e';ctx.fillRect(-8,6,16,9);
  ctx.fillStyle='#2b183e';ctx.fillRect(-11,10,5,5);ctx.fillRect(6,10,5,5);
  ctx.fillStyle='#251936';ctx.fillRect(-7,10,4,3);ctx.fillRect(3,10,4,3);
  ctx.fillStyle='#cf786e';ctx.fillRect(-3,14,6,2);
  ctx.fillStyle='#f2b78e';ctx.fillRect(-13,19,4,8);ctx.fillRect(9,19,4,8);
  ctx.fillStyle='#c05cff';ctx.fillRect(-9,17,18,10);
  ctx.fillStyle='#63e8ff';ctx.fillRect(-6,19,12,6);
  ctx.fillStyle='#2b183e';const leg=p.onGround&&Math.abs(p.vx)>.2?Math.sin(p.walk)*2:0;
  ctx.fillRect(-6,27,5,8+leg);ctx.fillRect(1,27,5,8-leg);
  ctx.fillStyle='#f2b78e';ctx.fillRect(-8,34+leg,7,4);ctx.fillRect(1,34-leg,7,4);
  ctx.restore();
}
function draw() {
  ctx.clearRect(0,0,W,H);drawBackground();drawGoal();drawHazards();drawPlate();drawBox();drawCharacter(player);
  particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/20);ctx.fillStyle='#d08cff';ctx.fillRect(p.x,p.y,4,4);ctx.globalAlpha=1;});
  ctx.fillStyle='#a9a4c8';ctx.font='bold 11px Arial';ctx.fillText('EMPUJA LA CAJA HACIA LA PLACA  →',22,52);
  ctx.fillStyle=plateActive?'#63f2b1':'#c18aff';ctx.fillRect(22,62,plateActive?210:150,3);
}
function loop(timestamp) {
  const delta=lastTime?timestamp-lastTime:16.667;lastTime=timestamp;
  update(delta);draw();requestAnimationFrame(loop);
}
document.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(['arrowleft','arrowright','arrowup',' '].includes(k))e.preventDefault();
  if(!keys.has(k)&&[' ','arrowup','w'].includes(k))jumpQueued=true;
  keys.add(k);
  if(k==='r'&&started)reset();
});
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
ui.start.addEventListener('click',()=>{
  if(won){reset(true);}
  started=true;ui.overlay.classList.add('hidden');ui.start.textContent='COMENZAR RETO';
});
document.getElementById('restart').addEventListener('click',()=>{
  reset();started=true;ui.overlay.classList.add('hidden');
});
reset(true);requestAnimationFrame(loop);
