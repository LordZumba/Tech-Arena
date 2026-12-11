const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const keys = new Set();

const ui = {
  crystals: document.getElementById('crystals'),
  attempts: document.getElementById('attempts'),
  overlay: document.getElementById('overlay'),
  title: document.getElementById('overlay-title'),
  text: document.getElementById('overlay-text'),
  start: document.getElementById('start')
};

// Recorrido inicial más amable: plataformas anchas y desniveles moderados.
const platforms = [
  { x: 0, y: 490, w: 190, h: 50 },
  { x: 225, y: 420, w: 135, h: 18 },
  { x: 405, y: 345, w: 135, h: 18 },
  { x: 590, y: 420, w: 135, h: 18 },
  { x: 755, y: 340, w: 205, h: 150 }
];

// Los peligros ya no bloquean el primer salto ni ocupan toda una plataforma.
const hazards = [
  { x: 275, y: 402, w: 34, h: 16 },
  { x: 455, y: 327, w: 34, h: 16 },
  { x: 625, y: 402, w: 34, h: 16 },
  { x: 825, y: 322, w: 34, h: 16 }
];

// Cada cristal queda cerca de una plataforma alcanzable con un salto normal.
const gems = [
  { x: 335, y: 345, taken: false },
  { x: 510, y: 270, taken: false },
  { x: 690, y: 345, taken: false }
];

const goal = { x: 900, y: 280, w: 42, h: 60 };
const physics = {
  acceleration: 0.62,
  maxSpeed: 3.15,
  friction: 0.74,
  gravity: 0.43,
  maxFall: 10,
  jumpForce: 10.2
};

let player;
let started = false;
let won = false;
let attempts = 1;
let lastTime = 0;

function resetPlayer() {
  player = {
    x: 38, y: 448, w: 25, h: 38,
    vx: 0, vy: 0, onGround: false,
    face: 1, walk: 0
  };
}

function updateGems() {
  ui.crystals.textContent = `${gems.filter(g => g.taken).length} / 3`;
}

function reset(full = false) {
  if (full) {
    attempts = 1;
    gems.forEach(g => { g.taken = false; });
  }
  resetPlayer();
  won = false;
  ui.attempts.textContent = attempts;
  updateGems();
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
         a.y < b.y + b.h && a.y + a.h > b.y;
}

function respawn() {
  attempts++;
  resetPlayer();
  ui.attempts.textContent = attempts;
}

function update(delta) {
  if (!started || won) return;
  const step = Math.min(delta / 16.667, 2);
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const direction = Number(right) - Number(left);

  if (direction !== 0) {
    player.vx += direction * physics.acceleration * step;
    player.face = direction;
  } else {
    player.vx *= Math.pow(physics.friction, step);
    if (Math.abs(player.vx) < 0.06) player.vx = 0;
  }
  player.vx = Math.max(-physics.maxSpeed, Math.min(physics.maxSpeed, player.vx));

  // Un único salto al estar apoyado en una plataforma; no hay doble salto.
  if (jumpQueued && player.onGround) {
    player.vy = -physics.jumpForce;
    player.onGround = false;
  }
  jumpQueued = false;

  // Colisión horizontal.
  const oldX = player.x;
  player.x += player.vx * step;
  for (const p of platforms) {
    if (rectsOverlap(player, p)) {
      if (player.vx > 0) player.x = p.x - player.w;
      else if (player.vx < 0) player.x = p.x + p.w;
      player.vx = 0;
    }
  }
  player.x = Math.max(0, Math.min(W - player.w, player.x));

  // Colisión vertical, detectando aterrizajes desde arriba.
  const oldY = player.y;
  player.y += player.vy * step;
  player.onGround = false;
  for (const p of platforms) {
    if (!rectsOverlap(player, p)) continue;
    if (player.vy >= 0 && oldY + player.h <= p.y + 9) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy < 0 && oldY >= p.y + p.h - 4) {
      player.y = p.y + p.h;
      player.vy = 0;
    }
  }

  player.vy = Math.min(player.vy + physics.gravity * step, physics.maxFall);
  if (Math.abs(player.vx) > 0.15) player.walk += Math.abs(player.vx) * 0.08 * step;

  if (player.y > H + 35) {
    respawn();
    return;
  }

  for (const h of hazards) {
    if (rectsOverlap(player, h)) {
      respawn();
      return;
    }
  }

  for (const g of gems) {
    if (g.taken) continue;
    const dx = player.x + player.w / 2 - g.x;
    const dy = player.y + player.h / 2 - g.y;
    if (Math.hypot(dx, dy) < 25) {
      g.taken = true;
      updateGems();
    }
  }

  if (rectsOverlap(player, goal)) {
    won = true;
    ui.title.textContent = '¡ZONA ASEGURADA!';
    ui.text.textContent = `Llegaste a la salida. Cristales recogidos: ${gems.filter(g => g.taken).length} de 3. ¡Buen trabajo!`;
    ui.start.textContent = 'REINTENTAR DESAFÍO';
    ui.overlay.classList.remove('hidden');
    // Notifica a TECH ARENA cuando el jugador supera el escenario.
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: 'TECH_ARENA_PLATFORMER_COMPLETE',
        worldId: 'cyber'
      }, window.location.origin);
    }
  }
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#25164a');
  grad.addColorStop(1, '#100f25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#49306f';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

function drawPlatforms() {
  platforms.forEach((p, i) => {
    ctx.fillStyle = i === 0 || i === platforms.length - 1 ? '#25375c' : '#354b78';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#c18aff';
    ctx.fillRect(p.x, p.y, p.w, 4);
    ctx.fillStyle = '#1b2545';
    for (let x = p.x + 12; x < p.x + p.w - 5; x += 22) ctx.fillRect(x, p.y + 8, 7, 4);
  });
}

function drawHazards() {
  hazards.forEach(h => {
    ctx.fillStyle = '#ff426f';
    for (let x = h.x; x < h.x + h.w; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, h.y + h.h); ctx.lineTo(x + 7, h.y); ctx.lineTo(x + 14, h.y + h.h); ctx.fill();
    }
    ctx.shadowColor = '#ff315e'; ctx.shadowBlur = 10;
    ctx.fillRect(h.x, h.y + h.h - 3, h.w, 3);
    ctx.shadowBlur = 0;
  });
}

function drawGems() {
  gems.forEach(g => {
    if (g.taken) return;
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.PI / 4);
    ctx.shadowColor = '#d08cff'; ctx.shadowBlur = 15;
    ctx.fillStyle = '#d08cff'; ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#e5fcff'; ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  });
}

function drawGoal() {
  ctx.save();
  ctx.shadowColor = '#b38cff'; ctx.shadowBlur = 22;
  ctx.fillStyle = '#c05cff'; ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
  ctx.fillStyle = '#17142e'; ctx.fillRect(goal.x + 7, goal.y + 8, goal.w - 14, goal.h - 8);
  ctx.fillStyle = '#ffe58a'; ctx.fillRect(goal.x + goal.w - 13, goal.y + 32, 4, 4);
  ctx.restore();
  ctx.fillStyle = '#dcd5ff'; ctx.font = 'bold 11px Arial';
  ctx.fillText('SALIDA', goal.x - 2, goal.y - 9);
}

function drawCharacter(p) {
  ctx.save();
  ctx.translate(Math.round(p.x + p.w / 2), Math.round(p.y));
  if (p.face < 0) ctx.scale(-1, 1);
  ctx.fillStyle = '#080b19aa';
  ctx.beginPath(); ctx.ellipse(0, p.h + 2, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Protagonista pixel art conservado del mapa de TECH ARENA.
  ctx.fillStyle = '#2b183e'; ctx.fillRect(-8, 2, 16, 4); ctx.fillRect(-11, 6, 22, 10);
  ctx.fillStyle = '#f2b78e'; ctx.fillRect(-8, 6, 16, 9);
  ctx.fillStyle = '#2b183e'; ctx.fillRect(-11, 10, 5, 5); ctx.fillRect(6, 10, 5, 5);
  ctx.fillStyle = '#251936'; ctx.fillRect(-7, 10, 4, 3); ctx.fillRect(3, 10, 4, 3);
  ctx.fillStyle = '#cf786e'; ctx.fillRect(-3, 14, 6, 2);
  ctx.fillStyle = '#f2b78e'; ctx.fillRect(-13, 19, 4, 8); ctx.fillRect(9, 19, 4, 8);
  ctx.fillStyle = '#c05cff'; ctx.fillRect(-9, 17, 18, 10);
  ctx.fillStyle = '#63e8ff'; ctx.fillRect(-6, 19, 12, 6);
  ctx.fillStyle = '#2b183e';
  const legOffset = player.onGround && Math.abs(player.vx) > 0.2 ? Math.sin(player.walk) * 2 : 0;
  ctx.fillRect(-6, 27, 5, 8 + legOffset); ctx.fillRect(1, 27, 5, 8 - legOffset);
  ctx.fillStyle = '#f2b78e'; ctx.fillRect(-8, 34 + legOffset, 7, 4); ctx.fillRect(1, 34 - legOffset, 7, 4);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawBackground();
  drawPlatforms();
  drawHazards();
  drawGems();
  drawGoal();
  if (player) drawCharacter(player);
  ctx.fillStyle = '#a9a4c8'; ctx.font = 'bold 11px Arial';
  ctx.fillText('SUPERA LA ZONA DE SEGURIDAD  →', 22, 28);
  ctx.fillStyle = '#d08cff'; ctx.fillRect(22, 40, 150, 3);
}

let jumpQueued = false;
function gameLoop(timestamp) {
  const delta = lastTime ? timestamp - lastTime : 16.667;
  lastTime = timestamp;
  update(delta);
  draw();
  requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', ' '].includes(key)) event.preventDefault();
  if (!keys.has(key) && [' ', 'arrowup', 'w'].includes(key)) jumpQueued = true;
  keys.add(key);
  if (key === 'r' && started) reset();
});

document.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

ui.start.addEventListener('click', () => {
  if (won) reset(true);
  started = true;
  ui.overlay.classList.add('hidden');
});

document.getElementById('restart').addEventListener('click', () => {
  reset();
  if (!started) {
    started = true;
    ui.overlay.classList.add('hidden');
  }
});

reset();
requestAnimationFrame(gameLoop);
