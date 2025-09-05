/* ====== Herbal Garden — script.js ======
   - Responsive canvas (desktop & mobile)
   - Soil-textured lawn
   - Player villager with walking bounce
   - Solid plants with growth animation
   - Flowers (sway) + insects (butterflies/bees/flies)
   - Toolbar + mobile D-pad + Plant button + popup
========================================= */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });

let viewW = 0, viewH = 0, dpr = Math.max(1, window.devicePixelRatio || 1);
function resize() {
  // make canvas match CSS size (100vw x 100vh)
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width  = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewW = cssW; viewH = cssH;
}
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));

/* ===== game state ===== */
const player = { x: 200, y: 200, speed: 3.5, step: 0, moving: false, dirX:0, dirY:0 };
const PLANTS = [];
let selectedPlant = null;

const plantDefs = {
  tulsi:    { emoji: '🪴', info: 'Tulsi: Boosts immunity, reduces stress, supports respiratory health.' },
  neem:     { emoji: '🌳', info: 'Neem: Purifies blood, supports skin & skin health.' },
  aloevera: { emoji: '🌵', info: 'Aloe Vera: Soothes burns, aids digestion, nourishes skin.' },
  mint:     { emoji: '🍃', info: 'Mint: Aids digestion, freshens breath, soothes headaches.' }
};

/* ===== flowers (decorative) ===== */
const flowers = Array.from({length: 26}, () => ({
  x: Math.random() * window.innerWidth,
  y: Math.random() * window.innerHeight,
  emoji: ['🌸','🌼','🌻'][Math.floor(Math.random()*3)],
  swayPhase: Math.random() * Math.PI * 2,
  swaySpeed: 0.01 + Math.random()*0.03,
  size: 18 + Math.round(Math.random()*6)
}));

/* ===== insects (butterflies/bees/flies) ===== */
const insects = Array.from({length: 8}, () => ({
  x: Math.random()*window.innerWidth,
  y: Math.random()*window.innerHeight,
  vx: (Math.random()*1.4-0.7),
  vy: (Math.random()*1.2-0.6),
  swing: Math.random()*Math.PI*2,
  emoji: Math.random() < 0.6 ? '🦋' : (Math.random()<0.5 ? '🐝' : '🪰')
}));

/* ===== input (keyboard + mobile D-pad) ===== */
const keys = { ArrowUp:false, ArrowDown:false, ArrowLeft:false, ArrowRight:false, w:false, a:false, s:false, d:false };
function updateDirection(){
  const up = keys.ArrowUp || keys.w;
  const down = keys.ArrowDown || keys.s;
  const left = keys.ArrowLeft || keys.a;
  const right = keys.ArrowRight || keys.d;
  let dx = (right?1:0) - (left?1:0);
  let dy = (down?1:0) - (up?1:0);
  const len = Math.hypot(dx,dy);
  if(len>0){ dx/=len; dy/=len; }
  player.dirX = dx; player.dirY = dy; player.moving = len>0;
}
addEventListener('keydown', e=>{
  if(e.repeat) return;
  if(e.key in keys){ keys[e.key] = true; updateDirection(); }
  // Enter to plant at player
  if(e.key === 'Enter'){ plantAtPlayer(); }
});
addEventListener('keyup', e => { if(e.key in keys){ keys[e.key] = false; updateDirection(); } });

function bindPad(id, keyName){
  const el = document.getElementById(id);
  if(!el) return;
  const press = ev => { ev.preventDefault(); keys[keyName] = true; updateDirection(); };
  const rel = ev => { ev.preventDefault(); keys[keyName] = false; updateDirection(); };
  ['touchstart','mousedown'].forEach(t => el.addEventListener(t, press, { passive:false }));
  ['touchend','touchcancel','mouseup','mouseleave'].forEach(t => el.addEventListener(t, rel));
}
bindPad('btnUp','ArrowUp');
bindPad('btnDown','ArrowDown');
bindPad('btnLeft','ArrowLeft');
bindPad('btnRight','ArrowRight');

/* mobile plant button (plants at player) */
const plantBtn = document.getElementById('btnPlant');
if(plantBtn) plantBtn.addEventListener('click', plantAtPlayer);

/* toolbar helpers */
function highlightToolbar(){
  document.querySelectorAll('#toolbar button[data-type]').forEach(btn=>{
    btn.classList.toggle('active', btn.dataset.type === selectedPlant);
  });
}
function setPlant(type){ selectedPlant = type; highlightToolbar(); }
function clearSelection(){ selectedPlant = null; highlightToolbar(); }
window.setPlant = setPlant; window.clearSelection = clearSelection;

/* popup (plant info) */
function showPopup(type, px, py){
  const def = plantDefs[type];
  const pop = document.getElementById('popup');
  document.getElementById('popName').textContent = def.emoji + ' ' + (type[0].toUpperCase()+type.slice(1));
  document.getElementById('popInfo').textContent = def.info;
  // position near plant; clamp inside viewport
  const left = Math.max(80, Math.min(viewW-80, px));
  const top = Math.max(70, Math.min(viewH-60, py - 40));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  pop.style.display = 'block';
  pop.setAttribute('aria-hidden','false');
}
window.closePopup = function(){ const pop=document.getElementById('popup'); pop.style.display='none'; pop.setAttribute('aria-hidden','true'); };

/* ===== planting helpers ===== */
// plant at player location (used by Enter & mobile button)
function plantAtPlayer(){
  if(!selectedPlant) return;
  PLANTS.push({ x: player.x, y: player.y, type: selectedPlant, scale: 0, growing: true });
}

// clicking canvas: if tapping a plant -> show popup; else if a plant selected -> plant at click position
canvas.addEventListener('click', function(ev){
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left);
  const y = (ev.clientY - rect.top);
  // If clicked on an existing plant (hit radius 20) -> popup
  for(let i=PLANTS.length-1;i>=0;i--){
    const p = PLANTS[i];
    if(Math.hypot(p.x - x, p.y - y) < 22){
      showPopup(p.type, p.x, p.y);
      return;
    }
  }
  // otherwise if a plant is selected, plant at the click location
  if(selectedPlant){
    PLANTS.push({ x, y, type: selectedPlant, scale: 0, growing: true });
  }
}, { passive:false });

/* ===== draw lawn (soil texture) ===== */
function drawLawn(){
  const tile = 64;
  for(let y=0; y<viewH; y+=tile){
    for(let x=0; x<viewW; x+=tile){
      // soil base: two shades
      ctx.fillStyle = ((Math.floor(x/tile) + Math.floor(y/tile)) % 2 === 0) ? '#d2b48c' : '#c19a6b';
      ctx.fillRect(x, y, tile, tile);

      // soil speckles
      ctx.fillStyle = 'rgba(80,40,20,0.12)';
      for(let s=0;s<4;s++){
        const sx = x + Math.random()*tile;
        const sy = y + Math.random()*tile;
        ctx.beginPath(); ctx.arc(sx, sy, 1 + Math.random()*2, 0, Math.PI*2); ctx.fill();
      }

      // tiny grass hints: sparse, subtle
      ctx.strokeStyle = 'rgba(80,130,70,0.55)';
      ctx.lineWidth = 0.9;
      for(let g=0; g<1; g++){
        const gx = x + Math.random()*tile;
        const gy = y + Math.random()*(tile-8) + 8;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx-2, gy-8, gx+1, gy-12);
        ctx.stroke();
      }
    }
  }
}

/* ===== draw flowers (swaying, solid) ===== */
function drawFlowers(ts){
  ctx.font = '22px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for(const f of flowers){
    f.swayPhase += f.swaySpeed;
    const offset = Math.sin(f.swayPhase) * 4;
    ctx.fillStyle = '#000';
    ctx.globalAlpha = 1.0;
    ctx.fillText(f.emoji, f.x + offset, f.y);
  }
}

/* ===== draw plants (grow animation + solid + soil patch) ===== */
function drawPlants(){
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = '34px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';

  for(const p of PLANTS){
    // animate growth
    if(p.growing){
      p.scale += 0.09; // growth speed (~0.5s)
      if(p.scale >= 1){ p.scale = 1; p.growing = false; }
    } else if (p.scale === undefined) {
      p.scale = 1;
    }

    ctx.save();
    // soil patch under plant (dark, solid)
    ctx.fillStyle = '#6b3f26';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 14, 7, 0, 0, Math.PI*2);
    ctx.fill();

    // draw emoji at scale (solid)
    ctx.globalAlpha = 1.0;
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.fillText(plantDefs[p.type].emoji, 0, 0);
    ctx.restore();
  }
}

/* ===== draw player (villager style) ===== */
function drawPlayer(){
  const { x, y, moving, step } = player;
  const bounce = moving ? Math.sin(step) * 1.6 : 0;

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 16, 7, 0, 0, Math.PI*2); ctx.fill();

  // body
  ctx.fillStyle = '#1f7a54';
  roundRect(ctx, x - 14, y - 20 + bounce, 28, 32, 8, true, false);

  // head
  ctx.fillStyle = '#ffd7a8';
  ctx.beginPath(); ctx.arc(x, y - 32 + bounce, 11, 0, Math.PI*2); ctx.fill();

  // legs swinging
  const swing = moving ? Math.sin(step * 1.8) * 4 : 0;
  ctx.strokeStyle = '#0b3f2e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 8); ctx.lineTo(x - 7 - swing, y + 16);
  ctx.moveTo(x + 7, y + 8); ctx.lineTo(x + 7 + swing, y + 16);
  ctx.stroke();
}

/* helper for rounded rect */
function roundRect(ctx, x, y, w, h, r, fill, stroke){
  if(typeof r === 'undefined') r = 5;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if(fill) ctx.fill();
  if(stroke) ctx.stroke();
}

/* ===== draw insects (move + bounce) ===== */
function drawInsects(dt){
  ctx.font = '24px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for(const bug of insects){
    // simple flight physics with slight swing
    bug.swing += 0.06;
    bug.x += bug.vx + Math.sin(bug.swing) * 0.6;
    bug.y += bug.vy + Math.cos(bug.swing*0.6) * 0.4;

    // wrap-around or bounce
    if(bug.x < -30) bug.x = viewW + 30;
    if(bug.x > viewW + 30) bug.x = -30;
    if(bug.y < 30) bug.y = 30;
    if(bug.y > viewH - 30) bug.y = viewH - 30;

    ctx.fillText(bug.emoji, bug.x, bug.y);
  }
}

/* ===== main loop ===== */
let last = performance.now();
function loop(ts){
  const dt = ts - last;
  last = ts;

  // update player position from keys
  if(player.moving){
    player.x += player.dirX * player.speed;
    player.y += player.dirY * player.speed;
    // clamp to canvas
    player.x = Math.max(20, Math.min(viewW - 20, player.x));
    player.y = Math.max(40, Math.min(viewH - 40, player.y));
    player.step += dt * 0.006;
  } else {
    player.step *= 0.9;
  }

  // clear & draw
  ctx.clearRect(0,0,viewW,viewH);
  drawLawn();
  drawFlowers(ts);
  drawPlants();
  drawPlayer();
  drawInsects(dt);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ===== initial placements & adjustments ===== */
// center player initially
player.x = Math.round(viewW/2);
player.y = Math.round(viewH/2);

/* ===== helpers: ensure toolbar mobile visibility (optional) ===== */
(function showMobileIfTouch(){
  const controls = document.getElementById('mobileControls');
  // show mobile controls only if touch screen or width < 900
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if(!controls) return;
  if(isTouch || window.innerWidth < 900){ controls.style.display = 'flex'; }
  else { controls.style.display = 'none'; }
})();
window.addEventListener('resize', () => {
  // re-center initial flowers & insects positions a bit when resized
  for(const f of flowers){ f.x = Math.min(window.innerWidth-20, f.x); f.y = Math.min(window.innerHeight-20, f.y); }
  for(const b of insects){ b.x = Math.min(window.innerWidth-20, b.x); b.y = Math.min(window.innerHeight-20, b.y); }
  // ensure mobile controls visibility updates
  const controls = document.getElementById('mobileControls');
  if(controls) controls.style.display = ('ontouchstart' in window || navigator.maxTouchPoints>0 || window.innerWidth<900) ? 'flex' : 'none';
});

/* ===== keyboard focus usability ===== */
canvas.addEventListener('click', ()=> canvas.focus());
canvas.addEventListener('touchstart', ()=> canvas.focus());

/* ===== end of file ===== */
