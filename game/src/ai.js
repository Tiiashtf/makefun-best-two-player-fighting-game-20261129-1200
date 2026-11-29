// EMBER CLASH — CPU opponent for P2.
// A simple readable AI: walks into range, attacks with a cooldown, blocks
// sometimes when the opponent winds up, and jumps over incoming projectiles
// sometimes. It decides in bursts so its play reads as human-ish, not
// frame-perfect.

export class AIController {
  constructor() {
    this.cooldown = 0; // frames until the next attack decision
    this.plan = 'approach'; // approach | attack | retreat | block
    this.planUntil = 0;
    this.holdBlockUntil = 0;
  }

  // Returns an input object shaped like input.playerInput(): held directions
  // plus one-frame edges (jab / heavy / special / upTap / leftTap / rightTap).
  update(game, me, opp, frame) {
    const out = {
      left: false, right: false, up: false, down: false,
      jab: false, heavy: false, special: false,
      upTap: false, leftTap: false, rightTap: false,
    };
    if (game.phase !== 'fight') return out;
    if (me.state === 'hit' || me.state === 'block' || me.state === 'attack' || me.state === 'ko' || me.state === 'down') {
      return out;
    }

    const dist = Math.abs(opp.x - me.x);
    const toward = opp.x > me.x ? 1 : -1; // +1 means "hold right"
    const towardKey = toward === 1 ? 'right' : 'left';
    const awayKey = toward === 1 ? 'left' : 'right';

    // Pick a fresh plan every so often.
    if (frame >= this.planUntil) {
      const r = Math.random();
      if (dist > 260) this.plan = 'approach';
      else if (dist > 130) this.plan = r < 0.75 ? 'approach' : 'attack';
      else this.plan = r < 0.55 ? 'attack' : r < 0.8 ? 'block' : 'retreat';
      this.planUntil = frame + 18 + Math.floor(Math.random() * 26);
    }

    // Jump over an incoming projectile when it gets close.
    const incoming = game.projectiles.find((p) => p.owner !== me.index);
    if (incoming && Math.abs(incoming.x - me.x) < 250 && me.onGround && Math.random() < 0.5) {
      out.upTap = true;
      out.up = true;
      return out;
    }

    // Block while the opponent is winding up a close attack.
    if (opp.state === 'attack' && opp.attack && dist < 200 && Math.random() < 0.4) {
      this.holdBlockUntil = frame + 12;
    }
    if (frame < this.holdBlockUntil) {
      out[awayKey] = true;
      return out;
    }

    if (this.plan === 'approach') {
      out[towardKey] = true;
      if (dist > 320 && Math.random() < 0.02) {
        out[towardKey + 'Tap'] = true; // dash in (leftTap / rightTap)
      }
      return out;
    }
    if (this.plan === 'retreat') {
      out[awayKey] = true;
      return out;
    }
    if (this.plan === 'block') {
      out[awayKey] = true;
      return out;
    }

    // Attack plan: close the last step, then strike with a cooldown.
    if (dist > 120) {
      out[towardKey] = true;
      return out;
    }
    if (this.cooldown > 0) {
      this.cooldown--;
      return out;
    }
    const roll = Math.random();
    if (roll < 0.12 && me.meter >= 50) {
      out.special = true;
    } else if (roll < 0.45) {
      out.heavy = true;
    } else if (roll < 0.6 && me.onGround) {
      out.down = true;
      out.heavy = true; // crouching heavy: launcher
    } else {
      out.jab = true;
    }
    this.cooldown = 26 + Math.floor(Math.random() * 34);
    return out;
  }
}
