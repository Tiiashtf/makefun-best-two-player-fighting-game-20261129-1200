// EMBER CLASH — combat resolution and round flow.
// Hitbox overlap, damage, blockstun, hitstop, meter, projectiles, pushback,
// the 60-second round timer, KO / slow-mo / round and match endings.

import { STAGE, ROUND_TIME, MAX_HEALTH, ROUNDS_TO_WIN, METER_GAIN } from './config.js';

export function hurtbox(f) {
  return f.hurtbox();
}

// The active attack's hitbox: a rectangle reaching out from the attacker's
// chest in the direction they face. Returns null outside active frames.
export function attackHitbox(f) {
  if (f.state !== 'attack' || !f.attack) return null;
  const m = f.attack;
  const activeStart = m.startup;
  const activeEnd = m.startup + m.active;
  if (f.stateFrame < activeStart || f.stateFrame >= activeEnd) return null;
  if (m.projectile) return null; // projectiles hit on their own
  const reach = m.range;
  // Hitbox height/position matches the drawn limb: jab at chest, roundhouse
  // and sweep at hip/shin height, uppercut and rising knee travelling up.
  let y, h;
  if (f.attackName === 'crouchHeavy') { y = f.y - f.height - 18; h = 72; }
  else if (f.attackName === 'heavy') { y = f.y - 64; h = 56; }
  else { y = f.y - 118; h = 52; }
  const x0 = f.facing === 1 ? f.x + f.width / 2 - 6 : f.x - f.width / 2 + 6 - reach;
  return { x: x0, y, w: reach, h };
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Is the defender holding away from the attacker while grounded and able
// to block? (Jumping, attacking, stunned and down fighters cannot block.)
function isBlocking(defender, attacker) {
  if (!defender.onGround) return false;
  if (['attack', 'hit', 'block', 'ko', 'down', 'win'].includes(defender.state)) return false;
  return defender.blocking;
}

// Shared hit application for melee attacks and projectiles.
export function applyHit(game, attacker, defender, move, isProjectile) {
  const blocked = isBlocking(defender, attacker);
  const wasCounter = defender.state === 'attack';
  defender.takeHit(move, attacker, game, blocked);

  const contactX = defender.x - defender.facing * (defender.width / 2 + 4);
  const contactY = defender.y - defender.height * 0.62;
  if (blocked) {
    game.spawnSparks(contactX, contactY, '#bfe9ff', 6, 2.5);
    game.addFloater(contactX, contactY - 30, 'BLOCK', '#bfe9ff');
  } else {
    game.hitstop = Math.max(game.hitstop, move.hitstop);
    game.shake = Math.min(11, Math.max(game.shake, move.hitstop + 2));
    game.spawnSparks(contactX, contactY, '#ffd23d', 14, 5);
    game.spawnSparks(contactX, contactY, '#ff7a1e', 8, 3.5);
    game.addFloater(contactX, contactY - 34, String(move.damage), '#ffffff');
    if (wasCounter) game.addFloater(contactX, contactY - 56, 'COUNTER!', '#ff5a5a');
  }

  // Vex's Sweep Kick knocks down on a counter-hit.
  if (!blocked && move.knockdown && wasCounter) {
    defender.knockDown(game);
  }

  // A KO ends the round.
  if (defender.health <= 0 && game.phase === 'fight') {
    endRound(game, attacker, defender);
  }
}

export function resolveMelee(game) {
  const [a, b] = game.fighters;
  for (const [att, def] of [[a, b], [b, a]]) {
    if (att.state !== 'attack' || att.attackHitDone || !att.attack) continue;
    const hb = attackHitbox(att);
    if (!hb) continue;
    if (rectsOverlap(hb, hurtbox(def))) {
      att.attackHitDone = true;
      applyHit(game, att, def, att.attack, false);
    }
  }
}

export function updateProjectiles(game) {
  for (const p of game.projectiles) {
    p.x += p.vx;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.shift();
    const def = game.fighters[p.owner === 0 ? 1 : 0];
    const hb = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 };
    if (rectsOverlap(hb, hurtbox(def))) {
      applyHit(game, game.fighters[p.owner], def, p.move, true);
      p.dead = true;
      game.spawnSparks(p.x, p.y, p.move.projectile.glow, 10, 4);
    }
    if (p.x < STAGE.leftWall - 40 || p.x > STAGE.rightWall + 40) p.dead = true;
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);
}

// Bodies cannot pass through each other: separate overlapping fighters.
export function separateFighters(game) {
  const [a, b] = game.fighters;
  if (!a.onGround || !b.onGround) return;
  const minDist = (a.width + b.width) / 2 - 4;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minDist) return;
  const push = (minDist - Math.abs(dx)) / 2;
  const dir = dx >= 0 ? 1 : -1;
  a.x = Math.max(STAGE.leftWall + a.width / 2, a.x - push * dir);
  b.x = Math.min(STAGE.rightWall - b.width / 2, b.x + push * dir);
}

// --- Round flow -----------------------------------------------------------

export function startRound(game) {
  const [a, b] = game.fighters;
  a.reset(game.defs[0].startX);
  b.reset(game.defs[1].startX);
  a.wins = game.wins[0];
  b.wins = game.wins[1];
  game.projectiles = [];
  game.floaters = [];
  game.hitstop = 0;
  game.shake = 0;
  game.timerFrames = ROUND_TIME * 60;
  game.phase = 'intro';
  game.phaseFrame = 0;
  game.announce(`ROUND ${game.round}`, '', 90);
  game.audio.bell();
}

export function endRound(game, winner, loser) {
  winner.wins += 1;
  game.wins[winner.index] = winner.wins;
  game.roundWinner = winner;
  game.matchWinner = winner.wins >= ROUNDS_TO_WIN ? winner : null;
  loser.state = 'ko';
  loser.stateFrame = 0;
  loser.vx = 0;
  game.phase = 'ko';
  game.phaseFrame = 0;
  game.koSlowmo = 72; // frames of slow motion
  game.announce('K.O.!', '', 72);
  game.audio.ko();
}

export function finishKo(game) {
  const winner = game.roundWinner;
  game.phase = 'roundEnd';
  game.phaseFrame = 0;
  winner.state = 'win';
  winner.stateFrame = 0;
  game.announce(`K.O. — ${winner.def.name} WINS THE ROUND`, '', 9999);
}

export function timeoutRound(game) {
  const [a, b] = game.fighters;
  game.phase = 'roundEnd';
  game.phaseFrame = 0;
  if (a.health === b.health) {
    game.roundWinner = null;
    game.announce('TIME UP — DRAW', '', 9999);
  } else {
    const winner = a.health > b.health ? a : b;
    const loser = winner === a ? b : a;
    winner.wins += 1;
    game.wins[winner.index] = winner.wins;
    game.roundWinner = winner;
    game.matchWinner = winner.wins >= ROUNDS_TO_WIN ? winner : null;
    winner.state = 'win';
    winner.stateFrame = 0;
    loser.state = 'idle';
    game.announce(`TIME UP — ${winner.def.name} WINS THE ROUND`, '', 9999);
  }
  game.audio.bell();
}

export function updateTimer(game) {
  if (game.phase !== 'fight') return;
  if (game.timerFrames > 0) game.timerFrames--;
  if (game.timerFrames <= 0) timeoutRound(game);
}
