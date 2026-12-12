// FLIGHT STUNTS (owner 12-11: "make the bots do cooler maneuvers, when double clicking thrusters, or airbraking and blasting on
// lv2 blasters and stuff like that"). Three moves on buttons he already holds:
//   CORKSCREW BURST - double-tap THRUSTERS (LT / SPACE) on a bar that is NOT full (a full bar is still the MEGA BLAST): two fast
//                     rolls, a speed surge, a gold shock ring + afterimages, untouchable while it spins.
//   FLIP TURN       - tap the AIRBRAKE (B / SHIFT) while BOOSTING: a 180-degree reversal with a full roll, out the other way boosted.
//   GUNSLINGER      - hold the AIRBRAKE + BLASTERS (B + RT) at blaster LV2+: he snaps upright, weaves side to side, fires 1.6x faster.
import * as THREE from "three";
import { input } from "./input.js";
import { sfx } from "./audio.js";

export const BRAKE_KEYS = ["ShiftLeft", "ShiftRight", "KeyX", "ControlLeft", "ControlRight"];
export const FIRE_KEYS = ["KeyL", "Mouse0"];
const CORK = { time: 1.1, rolls: 2, surge: 1.3, cost: 0.2, minFuel: 0.2 };
const FLIP = { time: 0.7, exitBoost: 1.1, dip: 0.6, minSpeedK: 0.9 };
const SLINGER = { minLevel: 2, rate: 1.6, weaveHz: 0.9, weave: 4, toastEvery: 6 };
const GHOST_EVERY = 0.05;
const GHOST_LIFE = 0.3;
const RING_LIFE = 0.45;

const smooth = (k) => k * k * (3 - 2 * k);
const glow = (color, opacity) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});

export class Stunts {
  constructor(root) {
    this.root = root;
    this.cork = null; // { t }
    this.flip = null; // { t, yaw0, speed0 }
    this.slinger = false;
    this.slingerT = 0;
    this.toastAt = -99;
    this.fx = []; // { mesh, life, max, grow, opacity }
    this.ghostT = 0;
    this.ringGeo = new THREE.TorusGeometry(1.2, 0.08, 8, 40);
    this.ghostGeo = new THREE.SphereGeometry(0.5, 12, 8);
  }

  /** A move that owns his heading (the flip turn): flight.js skips its own steering while this is true. */
  get owns() {
    return Boolean(this.flip);
  }

  get untouchable() {
    return Boolean(this.cork || this.flip);
  }

  /** Roll to add to the pilot (the corkscrew's two rolls, the flip turn's one). */
  get spin() {
    if (this.cork) return smooth(Math.min(1, this.cork.t / CORK.time)) * Math.PI * 2 * CORK.rolls;
    if (this.flip) return smooth(Math.min(1, this.flip.t / FLIP.time)) * Math.PI * 2;
    return 0;
  }

  /** GUNSLINGER: he stands upright. */
  get upright() {
    return this.slinger;
  }

  /** The blaster cooldown multiplier (< 1 = faster). */
  get rateK() {
    return this.slinger ? 1 / SLINGER.rate : 1;
  }

  #free(f) {
    return !f.fight.active && !f.mega.busy && !f.hyper.active && !f.backBlast.active && !f.moves.busy && !this.cork && !this.flip;
  }

  /** Called BEFORE flight.js decides boost/brake for the frame: the brake tap still sees the boost it interrupts. */
  listen(f) {
    if (this.#free(f) && f.boosting && input.pressed(...BRAKE_KEYS) && f.speed >= f.thrustCruise * FLIP.minSpeedK) this.#startFlip(f);
  }

  /** Double-tap THRUSTERS on a bar that is not full. Returns a warning string when it can't fire, else null. */
  corkscrew(f) {
    if (!this.#free(f)) return null;
    if (f.fuel < CORK.minFuel) return "CORKSCREW NEEDS A FIFTH OF A THRUSTER BAR";
    f.fuel = Math.max(0, f.fuel - CORK.cost);
    this.cork = { t: 0 };
    f.speed = Math.max(f.speed, f.thrustBoost * CORK.surge);
    f.blastT = Math.max(f.blastT, CORK.time); // holds the surge speed (flight.js only eases speed when blastT is 0)
    f.moves.fovKick = 16;
    f.shake.add(0.25);
    this.#ring(f.center(), f.forward(), 0xffc24a);
    sfx.thrust();
    f.hooks.onMove?.("corkscrew");
    return null;
  }

  #startFlip(f) {
    this.flip = { t: 0, yaw0: f.yaw, speed0: f.speed };
    f.yawRate = 0;
    f.moves.fovKick = 10;
    this.#ring(f.center(), f.forward(), 0x9b4dff);
    sfx.twirl();
    f.hooks.onMove?.("flipTurn");
  }

  /** Runs every flight frame. Returns true while the flip turn owns his heading. */
  update(dt, f) {
    this.#updateFx(dt);
    this.#gunslinger(dt, f);
    if (this.cork) {
      this.cork.t += dt;
      this.#ghosts(dt, f, 0xffb338);
      if (this.cork.t >= CORK.time) this.cork = null;
    }
    if (!this.flip) return false;
    const fl = this.flip;
    fl.t += dt;
    const k = Math.min(1, fl.t / FLIP.time);
    f.yaw = fl.yaw0 + smooth(k) * Math.PI;
    f.pitch = THREE.MathUtils.damp(f.pitch, 0, 8, dt);
    f.bank = 0;
    f.speed = fl.speed0 * (1 - Math.sin(k * Math.PI) * (1 - FLIP.dip)); // slows through the turn, back up on the way out
    f.blastT = Math.max(f.blastT, dt * 2); // speed is ours for the turn
    this.#ghosts(dt, f, 0x9b4dff);
    if (k >= 1) {
      this.flip = null;
      f.speed = Math.max(fl.speed0, f.thrustBoost * FLIP.exitBoost);
      f.blastT = 0.5;
      f.moves.fovKick = 14;
      sfx.sonicBoom();
    }
    return true;
  }

  #gunslinger(dt, f) {
    const on = !f.fight.active && f.braking && input.held(...FIRE_KEYS) && f.power.level >= SLINGER.minLevel;
    if (on && !this.slinger && f.t - this.toastAt > SLINGER.toastEvery) {
      this.toastAt = f.t;
      f.hooks.onMove?.("gunslinger");
    }
    this.slinger = on;
    this.slingerT = on ? this.slingerT + dt : 0;
    if (!on) return;
    const right = new THREE.Vector3(-Math.cos(f.yaw), 0, Math.sin(f.yaw)); // the same right vector as flight.js's slide
    const sway = Math.sin(this.slingerT * Math.PI * 2 * SLINGER.weaveHz) * SLINGER.weave;
    f.pos.addScaledVector(right, sway * dt);
  }

  #ghosts(dt, f, color) {
    this.ghostT -= dt;
    if (this.ghostT > 0) return;
    this.ghostT = GHOST_EVERY;
    const mesh = new THREE.Mesh(this.ghostGeo, glow(color, 0.22));
    mesh.position.copy(f.center());
    this.root.add(mesh);
    this.fx.push({ mesh, life: GHOST_LIFE, max: GHOST_LIFE, grow: 2, opacity: 0.22 });
  }

  #ring(at, dir, color) {
    const mesh = new THREE.Mesh(this.ringGeo, glow(color, 0.8));
    mesh.position.copy(at);
    mesh.lookAt(at.clone().add(dir));
    this.root.add(mesh);
    this.fx.push({ mesh, life: RING_LIFE, max: RING_LIFE, grow: 7, opacity: 0.8 });
  }

  #updateFx(dt) {
    for (const p of this.fx) {
      p.life -= dt;
      const k = 1 - Math.max(0, p.life) / p.max;
      p.mesh.scale.setScalar(1 + k * p.grow);
      p.mesh.material.opacity = p.opacity * (1 - k);
      if (p.life <= 0) {
        this.root.remove(p.mesh);
        p.mesh.material.dispose();
      }
    }
    this.fx = this.fx.filter((p) => p.life > 0);
  }
}
