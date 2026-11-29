// EMBER CLASH — all drawing: stage, fighters, HUD, particles, sparks.
// Fighters are procedural canvas figures: no image files, every limb and
// flame is drawn from the fighter's state (pose, attack extension, recoil).

import { STAGE, MAX_HEALTH, MAX_METER, seededRandom } from './config.js';

// Deterministic city skyline: same buildings every frame, every run.
const cityRand = seededRandom(20261129);
const BUILDINGS = [];
{
  let x = -20;
  while (x < STAGE.width + 40) {
    const w = 46 + cityRand() * 90;
    const h = 90 + cityRand() * 190;
    const windows = [];
    for (let i = 0; i < 14; i++) {
      windows.push({ wx: cityRand(), wy: cityRand(), lit: cityRand() < 0.45 });
    }
    BUILDINGS.push({ x, w, h, windows });
    x += w + 4 + cityRand() * 26;
  }
}

// Drifting embers: position is a pure function of the frame number, so a
// frozen frame always renders the same embers (deterministic screenshots).
const EMBERS = [];
{
  const r = seededRandom(777);
  for (let i = 0; i < 46; i++) {
    EMBERS.push({ x: r() * STAGE.width, y0: r() * STAGE.height, speed: 0.4 + r() * 0.9, sway: 12 + r() * 26, phase: r() * Math.PI * 2, size: 1.5 + r() * 2.5 });
  }
}

function emberPos(e, frame) {
  const y = ((e.y0 - frame * e.speed) % STAGE.height + STAGE.height) % STAGE.height;
  const x = (e.x + Math.sin(frame * 0.02 + e.phase) * e.sway + STAGE.width) % STAGE.width;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, game) {
  ctx.save();
  // Screen shake: a decaying random offset.
  if (game.shake > 0.3) {
    const s = game.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawStage(ctx, game);
  drawProjectiles(ctx, game);
  const [a, b] = game.fighters;
  // Draw the fighter further back first (lower y = further back is not used;
  // draw P2 first so P1 overlaps on ties — either order reads fine).
  drawFighter(ctx, b, game.frame);
  drawFighter(ctx, a, game.frame);
  drawParticles(ctx, game);
  ctx.restore();
  drawHUD(ctx, game);
  drawAnnouncer(ctx, game);
  if (game.phase === 'menu') drawMenu(ctx, game);
  if (game.phase === 'matchEnd') drawMatchEnd(ctx, game);
}

// --- Stage ---------------------------------------------------------------

function drawStage(ctx, game) {
  const frame = game.frame;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.floorY);
  sky.addColorStop(0, '#241533');
  sky.addColorStop(0.45, '#6e2a4e');
  sky.addColorStop(0.8, '#c65a2e');
  sky.addColorStop(1, '#e87a2f');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, STAGE.width + 40, STAGE.floorY + 20);

  // Big low moon with a soft halo.
  ctx.save();
  ctx.globalAlpha = 0.9;
  const halo = ctx.createRadialGradient(985, 118, 40, 985, 118, 150);
  halo.addColorStop(0, 'rgba(255,233,196,0.55)');
  halo.addColorStop(1, 'rgba(255,233,196,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(835, -32, 300, 300);
  ctx.fillStyle = '#ffe9c4';
  ctx.beginPath();
  ctx.arc(985, 118, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,178,132,0.5)';
  ctx.beginPath(); ctx.arc(965, 100, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1005, 138, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(995, 92, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Distant city silhouette with lit windows.
  ctx.fillStyle = '#1d1029';
  for (const b of BUILDINGS) {
    ctx.fillRect(b.x, STAGE.floorY - b.h, b.w, b.h);
    for (const w of b.windows) {
      if (!w.lit) continue;
      ctx.fillStyle = 'rgba(255,196,110,0.75)';
      ctx.fillRect(b.x + 6 + w.wx * (b.w - 14), STAGE.floorY - b.h + 10 + w.wy * (b.h - 24), 5, 7);
      ctx.fillStyle = '#1d1029';
    }
  }

  // Rooftop floor: dark tiles with a warm parapet edge.
  const floor = ctx.createLinearGradient(0, STAGE.floorY, 0, STAGE.height);
  floor.addColorStop(0, '#4a3345');
  floor.addColorStop(0.12, '#3a2836');
  floor.addColorStop(1, '#241a24');
  ctx.fillStyle = floor;
  ctx.fillRect(-20, STAGE.floorY, STAGE.width + 40, STAGE.height - STAGE.floorY + 20);
  ctx.fillStyle = '#ffb35c';
  ctx.fillRect(-20, STAGE.floorY, STAGE.width + 40, 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= STAGE.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, STAGE.floorY + 3); ctx.lineTo(x - 30, STAGE.height); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-20, STAGE.floorY + 46); ctx.lineTo(STAGE.width + 20, STAGE.floorY + 46); ctx.stroke();

  drawBrazier(ctx, 150, frame);
  drawBrazier(ctx, 1130, frame);

  // Drifting embers.
  for (const e of EMBERS) {
    const p = emberPos(e, frame);
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(frame * 0.03 + e.phase));
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBrazier(ctx, x, frame) {
  // Iron stand and bowl.
  ctx.fillStyle = '#241a24';
  ctx.fillRect(x - 3, STAGE.floorY - 46, 6, 46);
  ctx.fillRect(x - 16, STAGE.floorY - 4, 32, 5);
  ctx.beginPath();
  ctx.moveTo(x - 24, STAGE.floorY - 46);
  ctx.lineTo(x + 24, STAGE.floorY - 46);
  ctx.lineTo(x + 14, STAGE.floorY - 30);
  ctx.lineTo(x - 14, STAGE.floorY - 30);
  ctx.closePath();
  ctx.fillStyle = '#3a2a33';
  ctx.fill();
  // Animated flame: three flickering tongues.
  for (let i = 0; i < 3; i++) {
    const flick = Math.sin(frame * 0.22 + i * 2.1 + x) * 4;
    const h = 34 - i * 8 + Math.sin(frame * 0.31 + i) * 4;
    const w = 13 - i * 3;
    ctx.fillStyle = i === 0 ? 'rgba(255,122,30,0.85)' : i === 1 ? 'rgba(255,178,60,0.9)' : 'rgba(255,226,130,0.95)';
    ctx.beginPath();
    ctx.moveTo(x - w + flick * 0.3, STAGE.floorY - 44);
    ctx.quadraticCurveTo(x + flick, STAGE.floorY - 44 - h, x + w + flick * 0.3, STAGE.floorY - 44);
    ctx.closePath();
    ctx.fill();
  }
}

// --- Fighters ------------------------------------------------------------

// Attack extension 0..1 across the move's timing (ramps in startup, full in
// active, falls off in recovery). Drives the extended limb in the pose.
function attackExtension(f) {
  if (f.state !== 'attack' || !f.attack) return 0;
  const m = f.attack;
  const t = f.stateFrame;
  if (t < m.startup) return (t / Math.max(1, m.startup)) * 0.55;
  if (t < m.startup + m.active) return 1;
  const rec = t - m.startup - m.active;
  return Math.max(0, 1 - rec / Math.max(1, m.recovery));
}

function drawFighter(ctx, f, frame) {
  const c = f.def.colors;
  const H = f.def.height;
  const crouchK = f.crouching || f.state === 'crouch' ? 0.72 : 1;
  const lying = f.state === 'ko' || f.state === 'down';
  const ext = attackExtension(f);

  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, STAGE.floorY + 6, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (lying) {
    // KO: flat on the rooftop, head away from the winner.
    ctx.translate(f.x, STAGE.floorY - 8);
    ctx.scale(f.facing, 1);
    ctx.fillStyle = c.dark;
    roundRect(ctx, -58, -16, 92, 26, 12);
    ctx.fill();
    ctx.fillStyle = c.main;
    ctx.beginPath(); ctx.arc(46, -6, 15, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillStyle = c.accent;
    ctx.fillRect(38, -22, 16, 5); // helm crest / hood tip
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-58, 2); ctx.lineTo(-78, -14); ctx.moveTo(-58, 6); ctx.lineTo(-76, 18); ctx.stroke();
    // Dizzy stars.
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 3; i++) {
      const a = frame * 0.06 + i * 2.1;
      ctx.beginPath();
      ctx.arc(46 + Math.cos(a) * 30, -34 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  const bob = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * 3 : 0;
  const lean = f.state === 'hit' ? -0.22 : f.state === 'win' ? 0.06 : 0;
  ctx.rotate(lean);
  ctx.translate(0, -bob);
  ctx.scale(1, crouchK);

  const legLen = 52;
  const torsoH = 52;
  const hipY = -legLen;
  const shoulderY = hipY - torsoH;
  const headR = 15;

  // Cape (Ash) / scarf (Vex) behind the body.
  ctx.fillStyle = f.def.id === 'ash' ? '#7a1d08' : '#0a4a52';
  ctx.beginPath();
  if (f.def.id === 'ash') {
    const wave = Math.sin(frame * 0.08 + f.x * 0.01) * 6;
    ctx.moveTo(-8, shoulderY + 4);
    ctx.quadraticCurveTo(-34 + wave, shoulderY + 44, -26 + wave, -4);
    ctx.lineTo(-6, -2);
    ctx.closePath();
  } else {
    const wave = Math.sin(frame * 0.11 + f.x * 0.01) * 8;
    ctx.moveTo(-6, shoulderY + 10);
    ctx.quadraticCurveTo(-40 + wave, shoulderY + 26, -46 + wave, shoulderY + 34);
    ctx.quadraticCurveTo(-30 + wave, shoulderY + 18, -8, shoulderY + 18);
    ctx.closePath();
  }
  ctx.fill();

  // Back leg.
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : f.state === 'jump' ? -16 : 0;
  ctx.beginPath();
  ctx.moveTo(-4, hipY);
  ctx.lineTo(-14 - swing * 0.4, -2);
  ctx.stroke();

  // Front leg — extends for kicks.
  const kickExt = f.state === 'attack' && (f.attackName === 'heavy') ? ext : 0;
  ctx.strokeStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(4, hipY);
  if (kickExt > 0) {
    const low = f.attackName === 'heavy' && f.def.id === 'vex';
    const ky = low ? -14 : -34; // sweep stays low, roundhouse at hip height
    ctx.lineTo(10 + kickExt * 52, ky);
  } else {
    const fSwing = f.state === 'walk' ? -Math.sin(f.walkPhase) * 14 : f.state === 'jump' ? 12 : 6;
    ctx.lineTo(12 + fSwing * 0.4, -2);
  }
  ctx.stroke();

  // Torso: broad for Ash, slim for Vex.
  ctx.fillStyle = c.main;
  const topW = f.def.id === 'ash' ? 30 : 24;
  const botW = f.def.id === 'ash' ? 26 : 20;
  ctx.beginPath();
  ctx.moveTo(-topW, shoulderY);
  ctx.lineTo(topW, shoulderY);
  ctx.lineTo(botW, hipY);
  ctx.lineTo(-botW, hipY);
  ctx.closePath();
  ctx.fill();
  // Chest trim.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-topW + 4, shoulderY + 8, topW * 2 - 8, 4);
  // Belt.
  ctx.fillStyle = c.dark;
  ctx.fillRect(-botW, hipY - 7, botW * 2, 7);

  // Back arm.
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-8, shoulderY + 8);
  ctx.lineTo(-20, shoulderY + 34);
  ctx.stroke();

  // Head: helm with horns (Ash) or hood (Vex).
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2, shoulderY - headR - 2, headR, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 'ash') {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(2, shoulderY - headR - 6, headR + 1, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-13, shoulderY - headR - 8, 30, 6); // helm band
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 4;
    ctx.beginPath(); // horns
    ctx.moveTo(-11, shoulderY - headR - 10);
    ctx.quadraticCurveTo(-22, shoulderY - headR - 26, -26, shoulderY - headR - 30);
    ctx.moveTo(15, shoulderY - headR - 10);
    ctx.quadraticCurveTo(26, shoulderY - headR - 26, 30, shoulderY - headR - 30);
    ctx.stroke();
  } else {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(2, shoulderY - headR - 4, headR + 3, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(2, shoulderY - headR + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(8, shoulderY - headR - 2, 3, 0, Math.PI * 2); ctx.fill(); // eye glint
  }
  // Eyes.
  ctx.fillStyle = '#1a0e0e';
  ctx.fillRect(8, shoulderY - headR - 4, 4, 3);

  // Front arm — the striking limb.
  const armY = shoulderY + 10;
  ctx.strokeStyle = c.main;
  ctx.lineWidth = 10;
  if (f.state === 'win') {
    // Victory: fist raised high.
    const raise = Math.sin(frame * 0.1) * 4;
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(16, armY - 52 + raise);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(16, armY - 56 + raise, 8, 0, Math.PI * 2); ctx.fill();
  } else if (f.state === 'attack' && f.attackName === 'jab') {
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(10 + ext * 52, armY + 2);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(12 + ext * 52, armY + 2, 7, 0, Math.PI * 2); ctx.fill();
  } else if (f.state === 'attack' && f.attackName === 'crouchHeavy') {
    // Uppercut / rising knee: fist drives upward.
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(14 + ext * 22, armY - 18 - ext * 42);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(15 + ext * 22, armY - 20 - ext * 42, 8, 0, Math.PI * 2); ctx.fill();
  } else if (f.state === 'attack' && f.attackName === 'special') {
    // Both palms forward, glowing while the bolt leaves.
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(12 + ext * 44, armY);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.globalAlpha = 0.5 + ext * 0.5;
    ctx.beginPath(); ctx.arc(14 + ext * 44, armY, 10 + ext * 6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (f.state === 'block' || f.blocking) {
    // Guard: forearm vertical in front, shield flash on a blocked hit.
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(26, armY - 6);
    ctx.stroke();
    if (f.shieldFlash > 0) {
      ctx.strokeStyle = 'rgba(191,233,255,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(34, armY - 16, 30, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  } else if (f.state === 'hit') {
    // Recoil: arm flung back.
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(-12, armY - 22);
    ctx.stroke();
  } else {
    // Guard pose.
    const guardBob = Math.sin(frame * 0.07) * 2;
    ctx.beginPath();
    ctx.moveTo(8, armY);
    ctx.lineTo(24, armY + 12 + guardBob);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.arc(26, armY + 13 + guardBob, 6, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

// --- Projectiles, sparks, floaters ---------------------------------------

function drawProjectiles(ctx, game) {
  for (const p of game.projectiles) {
    ctx.save();
    // Trail.
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      ctx.globalAlpha = (i / p.trail.length) * 0.5;
      ctx.fillStyle = p.move.projectile.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, p.radius * (0.4 + 0.6 * (i / p.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 2.2);
    glow.addColorStop(0, p.move.projectile.glow);
    glow.addColorStop(0.5, p.move.projectile.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, game) {
  // Hit sparks: star bursts and flying embers.
  for (const s of game.sparks) {
    const life = s.life / s.maxLife;
    ctx.save();
    ctx.globalAlpha = life;
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = s.color;
    // Four-point star.
    ctx.beginPath();
    ctx.moveTo(0, -s.size);
    ctx.quadraticCurveTo(3, -3, s.size, 0);
    ctx.quadraticCurveTo(3, 3, 0, s.size);
    ctx.quadraticCurveTo(-3, 3, -s.size, 0);
    ctx.quadraticCurveTo(-3, -3, 0, -s.size);
    ctx.fill();
    ctx.restore();
  }
  for (const p of game.particles) {
    const life = p.life / p.maxLife;
    ctx.globalAlpha = life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  // Floating damage / callout text.
  ctx.textAlign = 'center';
  for (const fl of game.floaters) {
    const life = fl.life / fl.maxLife;
    ctx.globalAlpha = Math.min(1, life * 2);
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = fl.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD -----------------------------------------------------------------

function healthBarColor(h) {
  if (h > 50) return '#8fd93f';
  if (h > 25) return '#ffc23d';
  return '#ff4a2e';
}

function drawBar(ctx, x, y, w, h, frac, displayFrac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 5);
  ctx.fill();
  ctx.fillStyle = '#5a1020';
  ctx.fillRect(x, y, w, h);
  const dw = w * displayFrac;
  const hw = w * frac;
  ctx.fillStyle = '#ffffff';
  if (flip) ctx.fillRect(x + w - dw, y, dw, h);
  else ctx.fillRect(x, y, dw, h);
  ctx.fillStyle = color;
  if (flip) ctx.fillRect(x + w - hw, y, hw, h);
  else ctx.fillRect(x, y, hw, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawHUD(ctx, game) {
  const [a, b] = game.fighters;
  ctx.textBaseline = 'alphabetic';
  // Health bars.
  drawBar(ctx, 40, 30, 480, 26, a.health / MAX_HEALTH, a.displayHealth / MAX_HEALTH, healthBarColor(a.health), false);
  drawBar(ctx, 760, 30, 480, 26, b.health / MAX_HEALTH, b.displayHealth / MAX_HEALTH, healthBarColor(b.health), true);
  // Names.
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 5;
  ctx.strokeText(a.def.name, 42, 96);
  ctx.fillText(a.def.name, 42, 96);
  ctx.textAlign = 'right';
  ctx.strokeText(b.def.name, 1238, 96);
  ctx.fillText(b.def.name, 1238, 96);
  // Round-win pips.
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(56 + i * 28, 112, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < a.wins ? '#ffc23d' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1224 - i * 28, 112, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < b.wins ? '#8ef2ff' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.stroke();
  }
  // Timer.
  const secs = Math.max(0, Math.ceil(game.timerFrames / 60));
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, 588, 18, 104, 62, 8);
  ctx.fill();
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = secs <= 10 ? '#ff5a5a' : '#ffffff';
  ctx.fillText(String(secs), 640, 66);
  // Super meters, bottom corners.
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc23d';
  ctx.fillText('SUPER', 40, 688);
  drawBar(ctx, 40, 694, 220, 12, a.meter / MAX_METER, a.meter / MAX_METER, '#ff9a3d', false);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8ef2ff';
  ctx.fillText('SUPER', 1240, 688);
  drawBar(ctx, 1020, 694, 220, 12, b.meter / MAX_METER, b.meter / MAX_METER, '#37d6e8', true);
  // "FIGHT" hint during the first seconds of a round.
  if (game.phase === 'fight' && game.phaseFrame < 30) {
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('P1: A/D move · W jump · F jab · G heavy · H special      P2: Arrows · , jab · . heavy · / special', 640, 648);
  }
}

// --- Announcer, menu, match end ------------------------------------------

function drawAnnouncer(ctx, game) {
  if (!game.announcer || !game.announcer.text) return;
  const total = game.announcer.frames;
  const left = game.announcer.left;
  const age = total - left;
  const pop = age < 10 ? 0.6 + (age / 10) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(pop, pop);
  ctx.globalAlpha = Math.min(1, left / 20 + 0.2);
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 10;
  ctx.strokeText(game.announcer.text, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(game.announcer.text, 0, 0);
  if (game.announcer.sub) {
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeText(game.announcer.sub, 0, 44);
    ctx.fillStyle = '#ffc23d';
    ctx.fillText(game.announcer.sub, 0, 44);
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, hover) {
  ctx.fillStyle = hover ? '#ffc23d' : 'rgba(20,10,24,0.85)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffc23d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hover ? '#241533' : '#ffffff';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9);
}

function drawMenu(ctx, game) {
  const [a, b] = game.fighters;
  // Dim the stage slightly behind the title.
  ctx.fillStyle = 'rgba(20,8,26,0.45)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 12;
  ctx.strokeText('EMBER CLASH', 640, 150);
  const grad = ctx.createLinearGradient(0, 70, 0, 155);
  grad.addColorStop(0, '#ffc23d');
  grad.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 150);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ASH — the Ember Knight  vs  VEX — the Storm Rogue', 640, 192);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Best of 3 rounds · 60 seconds · First to 2 round wins takes the match', 640, 222);

  // Buttons.
  const mouse = game.input.mouse;
  const hover = (r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
  drawButton(ctx, game.buttons.start, '▶  START', hover(game.buttons.start));
  drawButton(ctx, game.buttons.mode, game.p2cpu ? 'P2: CPU  (click: HUMAN)' : 'P2: HUMAN  (click: CPU)', hover(game.buttons.mode));
  drawButton(ctx, game.buttons.mute, game.audio.muted ? 'SOUND: OFF' : 'SOUND: ON', hover(game.buttons.mute));
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS ENTER OR CLICK START', 640, 452);

  // Controls.
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('P1 — A/D move · W jump · S crouch · F jab · G heavy (crouch: Uppercut) · H Ember Bolt · double-tap A/D to dash', 640, 560);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ crouch · , jab · . heavy (crouch: Rising Knee) · / Gale Shard · double-tap ←/→ to dash', 640, 586);
  ctx.fillText('Hold AWAY from your opponent to block · Specials cost 50 super meter · M mutes', 640, 612);
  void a; void b;
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(20,8,26,0.55)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const winner = game.matchWinner;
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px Arial, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 12;
  const text = winner ? `${winner.def.name} WINS THE MATCH!` : 'DRAW MATCH';
  ctx.strokeText(text, 640, 300);
  ctx.fillStyle = winner ? winner.def.colors.accent : '#ffffff';
  ctx.fillText(text, 640, 300);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Rounds: ${game.wins[0]} — ${game.wins[1]}`, 640, 350);
  const mouse = game.input.mouse;
  const r = game.buttons.rematch;
  const hover = mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
  drawButton(ctx, r, '↻  REMATCH', hover);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('or press Enter', 640, r.y + r.h + 34);
}
