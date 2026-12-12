// Keyboard + mouse state. `pressed` fires once per key-down; `held` stays true while down.
const held = new Set();
const pressed = new Set();
const acts = new Set(); // one-frame actions with no key of their own (the pad's R3 = HYPER LOOP)
let fly = null; // the controller's analog flight (padinput.js), or null when the pad isn't flying him
let dragX = 0;
let dragging = false;

addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (!held.has(e.code)) pressed.add(e.code);
  held.add(e.code);
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", () => held.clear());

addEventListener("mousedown", (e) => {
  if (e.button === 0) pressed.add("Mouse0");
  if (e.button === 2) dragging = true;
  held.add(`Mouse${e.button}`);
});
addEventListener("mouseup", (e) => {
  if (e.button === 2) dragging = false;
  held.delete(`Mouse${e.button}`);
});
addEventListener("mousemove", (e) => {
  if (dragging) dragX += e.movementX;
});
addEventListener("contextmenu", (e) => e.preventDefault());

export const input = {
  /** Touch layer (touch.js): synthesize a key press / release. */
  press(code) {
    if (!held.has(code)) pressed.add(code);
    held.add(code);
  },
  release(code) {
    held.delete(code);
  },
  /** Controller layer (padinput.js): keep a key it still holds held, WITHOUT a new press edge (a window blur clears `held`;
   *  a pad has no key repeat to bring it back, and a fresh edge there would fire a jump / count toward a double-tap). */
  hold(code) {
    held.add(code);
  },
  held: (...codes) => codes.some((c) => held.has(c)),
  pressed: (...codes) => codes.some((c) => pressed.has(c)),
  /** Controller, SOVEREIGN WARFARE flight (owner 12-10): { mx, my, lookX, lookY, climb } - RIGHT stick (12-12 swap) = where he flies
   *  (my forward / back, mx slide), LEFT stick = swivel + aim (lookX turn, lookY nose up / down), climb = A up / B down.
   *  null = keys / touch steer as always. Set by padinput.js every frame it flies him; frozen so no reader can bend it. */
  setFly(v) {
    fly = v ? Object.freeze({ ...v }) : null;
  },
  get fly() {
    return fly;
  },
  /** A one-frame action (no key): `act` it, and `acted` is true until the frame ends. */
  act(name) {
    acts.add(name);
  },
  acted: (name) => acts.has(name),
  /** Horizontal right-drag since the last frame, in pixels. */
  takeDrag() {
    const d = dragX;
    dragX = 0;
    return d;
  },
  endFrame() {
    pressed.clear();
    acts.clear();
  },
};
