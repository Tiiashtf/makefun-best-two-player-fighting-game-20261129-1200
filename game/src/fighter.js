// EMBER CLASH — the Fighter class.
// State machine (idle, walk, jump, crouch, attack, hit, block, down, ko, win),
// physics (gravity, ground, pushback handled by combat), facing, dash and
// input buffering. Combat resolution (damage, hitstop, rounds) lives in
// combat.js; this file only moves the body and tracks its state.

import { STAGE, GRAVITY, WALK_SPEED, DASH_SPEED, DASH_FRAMES, DOUBLE_TAP_WINDOW, INPUT_BUFFER_WINDOW } from './config.js';

export class Fighter {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.reset(def.startX);
    this.wins = 0;
    this.displayHealth = 100;
    this.ai = null; // set to an AIController for CPU play
  }

  reset(x) {
    this.x = x;
    this.y = STAGE.floorY;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.index === 0 ? 1 : -1;
    this.state = 'idle';
    this.stateFrame = 0;
    this.onGround = true;
    this.health = 100;
    this.displayHealth = 100;
    this.meter = 0;
    this.attack = null; // current move definition
    this.attackName = null;
    this.attackHitDone = false;
    this.attackProjSpawned = false;
    this.hitstun = 0;
    this.blockstun = 0;
    this.blocking = false;
    this.crouching = false;
    this.shieldFlash = 0;
    this.walkPhase = 0;
    this.dashTimer = 0;
    this.dashDir = 0;
    this.lastTapDir = 0;
    this.lastTapFrame = -1000;
    this.buffered = null; // { moveName, frame } — attack input waiting for a window
    this.counterHit = false; // was mid-attack when hit (for sweep knockdown)
  }

  get width() { return this.def.width; }
  get height() { return this.crouching ? Math.round(this.def.height * 0.68) : this.def.height; }

  // Hurtbox in world coordinates. Crouching shortens it; jumping keeps it.
  hurtbox() {
    const h = this.height;
    return { x: this.x - this.width / 2, y: this.y - h, w: this.width, h };
  }

  get isAttacking() { return this.state === 'attack'; }
  get isBusy() { return ['attack', 'hit', 'block', 'ko', 'down', 'win'].includes(this.state); }

  // Screen-space direction held: +1 right, -1 left, 0 none.
  moveDirection(inp) {
    if (inp.right && !inp.left) return 1;
    if (inp.left && !inp.right) return -1;
    return 0;
  }

  startAttack(moveName) {
    const move = this.def.moves[moveName];
    if (!move) return false;
    if (move.meterCost > 0 && this.meter < move.meterCost) return false;
    if (move.meterCost > 0) this.meter -= move.meterCost;
    this.attack = move;
    this.attackName = moveName;
    this.attackHitDone = false;
    this.attackProjSpawned = false;
    this.state = 'attack';
    this.stateFrame = 0;
    this.vx = 0;
    this.crouching = false;
    this.blocking = false;
    return true;
  }

  // Called by combat.js when this fighter is hit.
  takeHit(move, attacker, game, blocked) {
    if (blocked) {
      const chip = Math.max(1, Math.floor(move.damage * 0.1));
      this.health = Math.max(0, this.health - chip);
      this.blockstun = move.blockstun;
      this.state = 'block';
      this.stateFrame = 0;
      this.shieldFlash = 12;
      this.vx = attacker.facing * 2.2;
      this.meter = Math.min(100, this.meter + 2);
      attacker.meter = Math.min(100, attacker.meter + 3);
      game.audio.block();
    } else {
      this.counterHit = this.state === 'attack';
      this.health = Math.max(0, this.health - move.damage);
      this.hitstun = move.hitstun;
      this.state = 'hit';
      this.stateFrame = 0;
      this.vx = attacker.facing * move.knockback;
      this.meter = Math.min(100, this.meter + 4);
      attacker.meter = Math.min(100, attacker.meter + 7);
      if (move.launch) {
        this.vy = -10.5;
        this.onGround = false;
      }
      game.audio.punch();
    }
  }

  // Called by combat.js when a counter-hit sweep knocks this fighter down.
  knockDown(game) {
    this.state = 'down';
    this.stateFrame = 0;
    this.vx = 0;
    this.vy = 0;
    game.audio.punch();
  }

  update(inp, opp, game, frame) {
    if (this.shieldFlash > 0) this.shieldFlash--;
    // Trailing white damage on the health bar chases the real value.
    if (this.displayHealth > this.health) this.displayHealth = Math.max(this.health, this.displayHealth - 0.7);
    else this.displayHealth = this.health;

    // KO / win / down: no control, just physics and timers.
    if (this.state === 'ko' || this.state === 'win') {
      this.stateFrame++;
      this.applyPhysics();
      return;
    }
    if (this.state === 'down') {
      this.stateFrame++;
      if (this.stateFrame >= 42) {
        this.state = 'idle';
        this.stateFrame = 0;
      }
      this.applyPhysics();
      return;
    }

    // Hitstun / blockstun: frozen in place, decaying knockback.
    if (this.state === 'hit') {
      this.stateFrame++;
      if (this.stateFrame >= this.hitstun) {
        this.state = 'idle';
        this.stateFrame = 0;
      }
      this.applyPhysics();
      return;
    }
    if (this.state === 'block') {
      this.stateFrame++;
      if (this.stateFrame >= this.blockstun) {
        this.state = 'idle';
        this.stateFrame = 0;
      }
      this.applyPhysics();
      return;
    }

    // Attack: advance through startup / active / recovery, rooted in place.
    if (this.state === 'attack') {
      this.stateFrame++;
      const m = this.attack;
      // Spawn the projectile at the first active frame.
      if (m.projectile && !this.attackProjSpawned && this.stateFrame >= m.startup) {
        this.attackProjSpawned = true;
        game.spawnProjectile(this, m);
        game.audio.shoot();
      }
      if (this.stateFrame >= m.startup + m.active + m.recovery) {
        this.attack = null;
        this.attackName = null;
        this.state = 'idle';
        this.stateFrame = 0;
      }
      this.applyPhysics();
      return;
    }

    // Dash: burst of speed, no steering.
    if (this.state === 'dash') {
      this.vx = this.dashDir * DASH_SPEED;
      this.dashTimer--;
      if (this.dashTimer <= 0) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.vx = 0;
      }
      this.applyPhysics();
      return;
    }

    // --- Controllable states: idle / walk / crouch / jump ---
    if (this.onGround) {
      this.facing = opp.x >= this.x ? 1 : -1;
    }

    const dir = this.moveDirection(inp);
    // Holding away from the opponent (opposite the facing) is a block.
    this.blocking = this.onGround && dir === -this.facing;
    this.crouching = this.onGround && !!inp.down;

    // Double-tap a direction to dash.
    if (inp.leftTap || inp.rightTap) {
      const tapDir = inp.leftTap ? -1 : 1;
      if (tapDir === this.lastTapDir && frame - this.lastTapFrame <= DOUBLE_TAP_WINDOW && this.onGround) {
        this.state = 'dash';
        this.stateFrame = 0;
        this.dashDir = tapDir;
        this.dashTimer = DASH_FRAMES;
        this.lastTapDir = 0;
        this.applyPhysics();
        return;
      }
      this.lastTapDir = tapDir;
      this.lastTapFrame = frame;
    }

    // Jump.
    if (inp.upTap && this.onGround) {
      this.vy = this.def.jumpVelocity;
      this.onGround = false;
      this.state = 'jump';
      this.stateFrame = 0;
      this.crouching = false;
      this.blocking = false;
      game.audio.jump();
      this.applyPhysics();
      return;
    }

    // Attacks (buffered so an input pressed just before recovery ends still comes out).
    let wantMove = null;
    const isCrouched = this.crouching || (inp.down && this.onGround);
    if (inp.jab) wantMove = 'jab';
    else if (inp.heavy) wantMove = isCrouched ? 'crouchHeavy' : 'heavy';
    else if (inp.special) wantMove = 'special';
    if (wantMove) this.buffered = { moveName: wantMove, frame };
    if (this.buffered) {
      if (frame - this.buffered.frame > INPUT_BUFFER_WINDOW) {
        this.buffered = null; // window expired (e.g. special without meter)
      } else if (this.startAttack(this.buffered.moveName)) {
        this.buffered = null;
        if (this.attackName !== 'special') game.audio.whoosh();
        this.applyPhysics();
        return;
      }
    }

    // Walk / crouch / idle.
    if (this.onGround) {
      if (this.crouching) {
        this.state = 'crouch';
        this.vx = 0;
      } else if (dir !== 0) {
        this.state = 'walk';
        this.vx = dir * (this.def.walkSpeed || WALK_SPEED);
        this.walkPhase += 0.22;
      } else {
        this.state = 'idle';
        this.vx = 0;
      }
    } else {
      this.state = 'jump';
    }

    this.applyPhysics();
  }

  applyPhysics() {
    this.x += this.vx;
    this.y += this.vy;
    if (!this.onGround) {
      this.vy += GRAVITY;
      if (this.y >= STAGE.floorY) {
        this.y = STAGE.floorY;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateFrame = 0;
        }
      }
    }
    // Friction on the ground for knockback slide.
    if (this.onGround && (this.state === 'hit' || this.state === 'block')) {
      this.vx *= 0.82;
      if (Math.abs(this.vx) < 0.2) this.vx = 0;
    }
    if (this.x < STAGE.leftWall + this.width / 2) this.x = STAGE.leftWall + this.width / 2;
    if (this.x > STAGE.rightWall - this.width / 2) this.x = STAGE.rightWall - this.width / 2;
  }
}
