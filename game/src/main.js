// EMBER CLASH — boot, fixed-timestep loop, screen state, wiring.
// Screens: menu / intro / fight / ko (slow-mo) / roundEnd / matchEnd.
// Exposes window.EMBER for testing: { health, round, winner, phase,
// fightersCount } plus _game for debug driving.

import { STAGE, FIGHTER_DEFS, FPS } from './config.js';
import { Input } from './input.js';
import { Fighter } from './fighter.js';
import { AIController } from './ai.js';
import { AudioSys } from './audio.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';
import {
  resolveMelee, updateProjectiles, separateFighters,
  startRound, finishKo, updateTimer,
} from './combat.js';

const NEUTRAL_INPUT = {
  left: false, right: false, up: false, down: false,
  jab: false, heavy: false, special: false,
  upTap: false, leftTap: false, rightTap: false,
};

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.defs = [FIGHTER_DEFS.ash, FIGHTER_DEFS.vex];
    this.fighters = [new Fighter(this.defs[0], 0), new Fighter(this.defs[1], 1)];
    this.input = new Input(canvas);
    this.audio = new AudioSys();
    this.ai = new AIController();
    this.p2cpu = false;
    this.frame = 0;
    this.phase = 'menu';
    this.phaseFrame = 0;
    this.round = 1;
    this.wins = [0, 0];
    this.roundWinner = null;
    this.matchWinner = null;
    this.timerFrames = 60 * FPS;
    this.projectiles = [];
    this.particles = [];
    this.sparks = [];
    this.floaters = [];
    this.hitstop = 0;
    this.shake = 0;
    this.koSlowmo = 0;
    this.announcer = null;
    this.buttons = {
      start: { x: 540, y: 380, w: 200, h: 56 },
      mode: { x: 470, y: 470, w: 340, h: 44 },
      mute: { x: 540, y: 640, w: 200, h: 36 },
      rematch: { x: 540, y: 420, w: 200, h: 56 },
    };
    // Menu pose.
    this.fighters[0].reset(430);
    this.fighters[1].reset(850);
  }

  announce(text, sub, frames) {
    this.announcer = { text, sub: sub || '', frames, left: frames };
  }

  spawnProjectile(attacker, move) {
    this.projectiles.push({
      x: attacker.x + attacker.facing * (attacker.width / 2 + 24),
      y: attacker.y - 96,
      vx: attacker.facing * move.projectile.speed,
      owner: attacker.index,
      radius: move.projectile.radius,
      move,
      trail: [],
    });
  }

  spawnSparks(x, y, color, count, speed) {
    this.sparks.push({
      x, y, rot: Math.random() * Math.PI, size: 24, color, life: 10, maxLife: 10,
    });
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.5 + Math.random()) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
        size: 3 + Math.random() * 3, color, life: 18, maxLife: 18,
      });
    }
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 50, maxLife: 50 });
  }

  startMatch() {
    this.wins = [0, 0];
    this.round = 1;
    this.roundWinner = null;
    this.matchWinner = null;
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    startRound(this);
  }

  inRect(p, r) {
    return p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  step() {
    const inp = this.input;
    // First gesture unlocks audio.
    if (inp.pressed.size > 0 || inp.mouse.clicks.length > 0) this.audio.ensure();
    if (inp.wasPressed('KeyM')) this.audio.setMuted(!this.audio.muted);

    const click = inp.takeClick();
    const [a, b] = this.fighters;

    if (this.phase === 'menu') {
      if (click) {
        if (this.inRect(click, this.buttons.start)) this.startMatch();
        else if (this.inRect(click, this.buttons.mode)) this.p2cpu = !this.p2cpu;
        else if (this.inRect(click, this.buttons.mute)) this.audio.setMuted(!this.audio.muted);
      } else if (inp.wasPressed('Enter')) {
        this.startMatch();
      }
      a.update(NEUTRAL_INPUT, b, this, this.frame);
      b.update(NEUTRAL_INPUT, a, this, this.frame);
    } else if (this.phase === 'intro') {
      this.phaseFrame++;
      if (this.phaseFrame >= 90) {
        this.phase = 'fight';
        this.phaseFrame = 0;
        this.announce('FIGHT!', '', 45);
        this.audio.bell();
      }
    } else if (this.phase === 'fight') {
      this.phaseFrame++;
      if (this.hitstop > 0) {
        this.hitstop--;
      } else {
        const in1 = inp.playerInput(0);
        const in2 = this.p2cpu ? this.ai.update(this, b, a, this.frame) : inp.playerInput(1);
        a.update(in1, b, this, this.frame);
        b.update(in2, a, this, this.frame);
        resolveMelee(this);
        updateProjectiles(this);
        separateFighters(this);
        updateTimer(this);
      }
    } else if (this.phase === 'ko') {
      this.phaseFrame++;
      this.koSlowmo--;
      // Slow motion: fighters advance every third frame.
      if (this.frame % 3 === 0) {
        a.update(NEUTRAL_INPUT, b, this, this.frame);
        b.update(NEUTRAL_INPUT, a, this, this.frame);
      }
      if (this.koSlowmo <= 0) finishKo(this);
    } else if (this.phase === 'roundEnd') {
      this.phaseFrame++;
      if (this.phaseFrame >= 150) {
        if (this.matchWinner) {
          this.phase = 'matchEnd';
          this.phaseFrame = 0;
          this.announcer = null;
        } else {
          this.round++;
          startRound(this);
        }
      }
    } else if (this.phase === 'matchEnd') {
      if (click && this.inRect(click, this.buttons.rematch)) this.startMatch();
      else if (inp.wasPressed('Enter')) this.startMatch();
      a.update(NEUTRAL_INPUT, b, this, this.frame);
      b.update(NEUTRAL_INPUT, a, this, this.frame);
    }

    // Announcer countdown.
    if (this.announcer && this.announcer.left > 0) this.announcer.left--;
    if (this.announcer && this.announcer.left <= 0 && this.announcer.frames < 9000) {
      this.announcer = null;
    }

    // Particles, sparks, floaters.
    for (const s of this.sparks) s.life--;
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const p of this.particles) {
      p.life--;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const fl of this.floaters) {
      fl.life--;
      fl.y -= 0.8;
    }
    this.floaters = this.floaters.filter((fl) => fl.life > 0);
    if (this.shake > 0) this.shake *= 0.86;

    this.audio.update(this.frame, this.phase);
    this.frame++;
    inp.endStep();
  }

  render() {
    drawGame(this.ctx, this);
  }
}

// --- Boot -----------------------------------------------------------------

const canvas = document.getElementById('game');
const game = new Game(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: set up the scene, render exactly one frozen frame.
  applyShot(game, shot);
  game.render();
} else {
  // Live game: fixed-timestep loop at 60Hz.
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    acc += now - last;
    last = now;
    let steps = 0;
    while (acc >= 1000 / FPS && steps < 5) {
      game.step();
      acc -= 1000 / FPS;
      steps++;
    }
    if (steps === 5) acc = 0;
    game.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

// Test / debug handle.
window.EMBER = {
  get health() { return [game.fighters[0].health, game.fighters[1].health]; },
  get round() { return game.round; },
  get winner() {
    if (game.matchWinner) return game.matchWinner.def.name;
    if (game.roundWinner) return game.roundWinner.def.name;
    return null;
  },
  get phase() { return game.phase; },
  get fightersCount() { return game.fighters.length; },
  _game: game,
};
