// EMBER CLASH — keyboard + mouse input.
// Tracks held keys and per-frame pressed edges. The game loop consumes the
// edges once per fixed step, then clears them, so a key press is never lost
// between frames and never fires twice.

export const PLAYER_KEYS = [
  // P1: A/D move, W jump, S crouch, F jab, G heavy, H special
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', jab: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  // P2: arrows move/jump/crouch, comma jab, period heavy, slash special
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jab: 'Comma', heavy: 'Period', special: 'Slash' },
];

const GAME_CODES = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period', 'Slash',
  'Enter', 'KeyM', 'KeyR',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set(); // key codes currently down
    this.pressed = new Set(); // key codes pressed since the last step
    this.mouse = { x: 0, y: 0, clicks: [] }; // clicks queue: rapid clicks never overwrite each other

    window.addEventListener('keydown', (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.held.add(e.code);
        this.pressed.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });

    canvas.addEventListener('mousedown', (e) => {
      const p = this.toCanvasCoords(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.clicks.push({ x: p.x, y: p.y });
    });
    canvas.addEventListener('mousemove', (e) => {
      const p = this.toCanvasCoords(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
  }

  toCanvasCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((clientY - rect.top) / rect.height) * this.canvas.height,
    };
  }

  // One frame's worth of input for a player: held directions plus edges.
  // jab / heavy / special / upTap / leftTap / rightTap are true only on the
  // step in which the key went down.
  playerInput(index) {
    const k = PLAYER_KEYS[index];
    return {
      left: this.held.has(k.left),
      right: this.held.has(k.right),
      up: this.held.has(k.up),
      down: this.held.has(k.down),
      jab: this.pressed.has(k.jab),
      heavy: this.pressed.has(k.heavy),
      special: this.pressed.has(k.special),
      upTap: this.pressed.has(k.up),
      leftTap: this.pressed.has(k.left),
      rightTap: this.pressed.has(k.right),
    };
  }

  // Global (non-player) edges.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Consume the oldest pending mouse click, if any. Returns {x, y} or null.
  takeClick() {
    return this.mouse.clicks.shift() || null;
  }

  // Called at the end of every fixed step.
  endStep() {
    this.pressed.clear();
  }
}
