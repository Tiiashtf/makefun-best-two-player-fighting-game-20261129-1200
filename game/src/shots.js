// EMBER CLASH — deterministic screenshot scenes (?shot=...).
// Each scene sets up the REAL game state (positions, health, pose, a fixed
// frame number) and freezes the loop, so the render is a genuine frame of
// the game itself — never edited or composited.

export function applyShot(game, name) {
  const [ash, vex] = game.fighters;
  game.frame = 120; // fixed frame: embers, flames and poses are stable
  game.hitstop = 0;
  game.shake = 0;
  game.projectiles = [];
  game.particles = [];
  game.floaters = [];
  game.sparks = [];

  if (name === 'start') {
    game.phase = 'menu';
    game.round = 1;
    game.wins = [0, 0];
    ash.reset(350);
    vex.reset(930);
    ash.facing = 1;
    vex.facing = -1;
    ash.state = 'idle';
    vex.state = 'idle';
    ash.walkPhase = 0.4;
    vex.walkPhase = 0.4;
    game.timerFrames = 60 * 60;
    game.announcer = null;
    return;
  }

  if (name === 'play') {
    game.phase = 'fight';
    game.phaseFrame = 20;
    game.round = 1;
    game.wins = [0, 0];
    game.timerFrames = 47 * 60;
    ash.reset(560);
    vex.reset(648);
    ash.health = 65;
    vex.health = 65;
    ash.displayHealth = 65;
    vex.displayHealth = 65;
    ash.meter = 42;
    vex.meter = 30;
    ash.facing = 1;
    vex.facing = -1;
    // Ash mid-roundhouse, active frame, connecting.
    ash.startAttack('heavy');
    ash.stateFrame = ash.attack.startup + 1;
    // Vex recoiling from the hit.
    vex.state = 'hit';
    vex.stateFrame = 2;
    vex.hitstun = 18;
    vex.vx = 4;
    // The hit spark at the point of contact.
    game.sparks.push({ x: 640, y: 500, rot: 0.4, size: 26, color: '#ffd23d', life: 8, maxLife: 10 });
    game.sparks.push({ x: 640, y: 500, rot: 1.2, size: 18, color: '#ff7a1e', life: 8, maxLife: 10 });
    game.particles.push({ x: 622, y: 486, vx: -3, vy: -4, size: 4, color: '#ffc23d', life: 8, maxLife: 10 });
    game.particles.push({ x: 656, y: 512, vx: 3, vy: -2, size: 4, color: '#ff7a1e', life: 8, maxLife: 10 });
    game.addFloater(640, 452, '9', '#ffffff');
    game.announcer = null;
    return;
  }

  if (name === 'special') {
    game.phase = 'fight';
    game.phaseFrame = 20;
    game.round = 1;
    game.wins = [0, 0];
    game.timerFrames = 38 * 60;
    ash.reset(420);
    vex.reset(880);
    ash.health = 80;
    vex.health = 72;
    ash.displayHealth = 80;
    vex.displayHealth = 72;
    ash.meter = 50; // just spent half the meter on the bolt
    vex.meter = 64;
    ash.facing = 1;
    vex.facing = -1;
    // Ash just released the Ember Bolt, arm still forward.
    ash.startAttack('special');
    ash.meter = 50;
    ash.stateFrame = ash.attack.startup + 3;
    ash.attackProjSpawned = true;
    game.projectiles.push({
      x: 700, y: 500, vx: 7.5, owner: 0, radius: 16,
      move: ash.def.moves.special,
      trail: [{ x: 660, y: 500 }, { x: 676, y: 500 }, { x: 690, y: 500 }],
    });
    // Vex holding block, shield flashing.
    vex.state = 'block';
    vex.stateFrame = 3;
    vex.blockstun = 12;
    vex.blocking = true;
    vex.shieldFlash = 10;
    game.announcer = null;
    return;
  }

  if (name === 'end') {
    game.phase = 'roundEnd';
    game.phaseFrame = 60;
    game.round = 1;
    game.wins = [1, 0];
    game.timerFrames = 12 * 60;
    ash.reset(520);
    vex.reset(780);
    ash.health = 42;
    vex.health = 0;
    ash.displayHealth = 42;
    vex.displayHealth = 0;
    ash.meter = 78;
    vex.meter = 20;
    ash.wins = 1;
    vex.wins = 0;
    ash.facing = 1;
    vex.facing = -1;
    ash.state = 'win';
    ash.stateFrame = 30;
    vex.state = 'ko';
    vex.stateFrame = 40;
    game.roundWinner = ash;
    game.announce('K.O. — ASH WINS THE ROUND', '', 9999);
    game.sparks.push({ x: 780, y: 560, rot: 0.8, size: 20, color: '#ffd23d', life: 6, maxLife: 10 });
    return;
  }

  // Unknown ?shot= value: fall back to the menu scene.
  applyShot(game, 'start');
}
