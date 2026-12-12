// QM85: QUANTUM RUN - THE EYE BEAMS (owner 12-12: "might as well add eye beam ability like on sovereign warfare as well lol").
// Sovereign Warfare's heat vision (src/eyebeam.js + main.js heatVision): HOLD to burn a beam out of both eyes along the aim - a
// white-hot core in a glow of his thruster colour, a flare where it lands, damage per second on the nearest bot in line. Buildings
// stop it. Pad: hold L3 (click the aim stick) · keys: hold V. In the air only.
import * as THREE from "three";
import { input } from "./input.js";
import { sfx } from "./audio.js";
import { makeGlow } from "./flight-glow.js";
import { beamTarget, wallT } from "./eyebeam-math.js";

export const EYE = {
  key: "KeyV",
  reach: 80, // m
  radius: 1.2, // m: how close to the beam's line a bot has to be (plus its own radius)
  dps: 5, // hp a second held on a bot (a drone has 2: ~0.4 s; the Serpent Priest's 40: 8 s - the blasters stay the main gun)
  step: 2, // m between the wall checks down the beam
  soundGap: 0.12, // s between the buzz's re-strikes
};

/** The picture: two beams (core + glow), a glow on each eye, a flare where they land. */
export class EyeBeams {
  constructor(root) {
    this.root = root;
    const unit = (r, seg) => new THREE.CylinderGeometry(r, r, 1, seg, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2); // +Z, 0..1
    this.coreGeo = unit(0.035, 8);
    this.glowGeo = unit(0.17, 12);
    const add = (opacity, color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.coreMat = add(0.9, 0xffffff);
    this.glowMat = add(0.7, 0xc58bff);
    this.beams = [0, 1].map(() => {
      const core = new THREE.Mesh(this.coreGeo, this.coreMat);
      const glow = new THREE.Mesh(this.glowGeo, this.glowMat);
      const eye = makeGlow(0xffffff, 0.3, 0.9);
      for (const m of [core, glow, eye]) { m.frustumCulled = false; m.visible = false; root.add(m); }
      return { core, glow, eye };
    });
    this.flare = makeGlow(0xc58bff, 1.6, 0.85);
    this.hot = makeGlow(0xffffff, 0.6, 0.95);
    for (const m of [this.flare, this.hot]) { m.visible = false; root.add(m); }
    this.t = 0;
  }

  /** on: drawing this frame · eyes: two world points · end: where they land · color: his thruster colour · hit: on a bot. */
  update(dt, { on, eyes, end, color = 0xc58bff, hit = false }) {
    this.t += dt;
    for (const [i, b] of this.beams.entries()) {
      const show = Boolean(on && eyes);
      b.core.visible = b.glow.visible = b.eye.visible = show;
      if (!show) continue;
      const len = eyes[i].distanceTo(end);
      const breathe = 1 + 0.25 * Math.sin(this.t * 38 + i * 2) + 0.15 * Math.sin(this.t * 91); // never blinks: the width breathes
      for (const m of [b.core, b.glow]) {
        m.position.copy(eyes[i]);
        m.lookAt(end);
        m.scale.set(breathe, breathe, len);
      }
      b.eye.position.copy(eyes[i]);
    }
    this.flare.visible = this.hot.visible = Boolean(on && eyes);
    if (!this.flare.visible) return;
    this.glowMat.color.setHex(color);
    this.flare.material.color.setHex(color);
    this.flare.position.copy(end);
    this.hot.position.copy(end);
    const pulse = 0.85 + Math.random() * 0.3;
    this.flare.scale.setScalar((hit ? 2.4 : 1.5) * pulse);
    this.hot.scale.setScalar((hit ? 0.9 : 0.55) * pulse);
  }

  dispose() {
    for (const b of this.beams) for (const m of [b.core, b.glow, b.eye]) this.root.remove(m);
    for (const m of [this.flare, this.hot]) { this.root.remove(m); m.material.dispose(); }
    for (const b of this.beams) b.eye.material.dispose();
    this.coreGeo.dispose();
    this.glowGeo.dispose();
    this.coreMat.dispose();
    this.glowMat.dispose();
  }
}

/** One frame of the eye beams for the flight `f`: held -> burn the nearest bot in line (or the wall), draw, buzz. */
export function eyeBeamStep(f, dt, color) {
  f.eyeBeams ??= new EyeBeams(f.root);
  const on = input.held(EYE.key) && !f.fight.active && !f.done && !f.mega.busy && !f.backBlast.active;
  f.eyeBeamOn = on;
  if (!on) {
    f.eyeBeams.update(dt, { on: false });
    f.eyeSoundT = 0;
    return;
  }
  const eyes = f.pilot.eyesWorld();
  const o = eyes[0].clone().add(eyes[1]).multiplyScalar(0.5);
  const d = f.forward();
  const wall = wallT(o, d, EYE.reach, f.swarm.blocked, EYE.step); // walls + traffic stop it, as they stop the bots' shots
  const target = beamTarget(f.swarm.bots, o, d, wall, EYE.radius);
  const end = o.clone().addScaledVector(d, target ? target.t : wall);
  if (target) burn(f, target.bot, dt);
  f.eyeBeams.update(dt, { on: true, eyes, end, color, hit: Boolean(target) });
  f.eyeSoundT = (f.eyeSoundT ?? 0) - dt;
  if (f.eyeSoundT <= 0) {
    f.eyeSoundT = EYE.soundGap;
    sfx.eyeBeam(Boolean(target));
  }
}

/** The beam on a bot: the same rules as a bolt (flight-enemies.js hitTest) - a relay's shield eats it - but per second. */
function burn(f, bot, dt) {
  if (bot.shielded) { // the splash, not 60 a second
    if (!((f.eyeShieldT ?? 0) > f.t)) f.swarm.onShieldHit?.(bot);
    f.eyeShieldT = f.t + 0.25;
    return;
  }
  bot.hp -= EYE.dps * (f.dmgMult ?? 1) * dt;
  bot.flash = 0.1;
  if (bot.hp > 0) return;
  f.swarm.kill(bot);
  f.score += bot.score ?? 0;
}
