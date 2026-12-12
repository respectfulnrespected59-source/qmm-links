// GRANDMA'S HOUSE, 1975 90th Ave (owner 12-11: "land infront my granny house and hold X and it takes me to sovereign warfare").
// The same house Sovereign Warfare stands on its corner (SW src/oakland.js homeFootprint, owner 10-16: "2 story ... blue with white
// trimming" + "2 car garage on the side"): the NW corner of 90th Ave & Olive St, front on 90th, the garage on the Olive side, a palm and
// an oak in the yard, the red curb on both streets. Its footprint was carried from SW's frame into QM85's (14th & Broadway origin) on
// 12-11 with each game's own projection. A gold beam stands over it so it can be found from downtown, ~10.8 km away.
//   ON FOOT at her front walk: hold X (keyboard R) -> Sovereign Warfare opens in a new tab and this run pauses - the QBA SLAM court
//   portal's pattern (SW src/main.js: window.open, opener cut by hand, a blocked pop-up says so).
import * as THREE from "three";

export const SOVEREIGN_URL = "https://sovereign-warfare.onrender.com/";
export const GRANNY = {
  corner: [9101.0, 5727.5], // 90th Ave & Olive St
  // edge 0 (p0 -> p1) fronts 90th Ave; edge 3 (p3 -> p0) is the Olive side (the garage)
  p: [[9100.23, 5713.36], [9090.73, 5718.89], [9086.91, 5712.32], [9096.41, 5706.79]],
  h: 6.1,
  palm: [9103.05, 5715.42],
  oak: [9093.33, 5720.38],
  redCurb: [[[9105.87, 5718.29], [9100.26, 5721.56]], [[9106.77, 5714.87], [9103.5, 5709.25]]],
  clear: 13, // m round her house that the OSM lots give up (SW: OSM has no building on her lot; this keeps it so)
};
const HOLD_TIME = 0.45; // s of X held at the door (SW's holdUse is 0.4)
const DOOR_REACH = 7; // m from her front walk
const BEAM = { h: 420, r: 2.6, near: 90, far: 260, widenFrom: 300 }; // fades out as he comes in close; widens past widenFrom m
// so it never thins below a few pixels (a 2.6 m beam was invisible from Lake Merritt, 7 km out: the hood bench, 12-11)
const COL = { siding: 0x5d86b4, trim: 0xf4f1ea, roof: 0x3a3b40, glass: 0x1b2732, door: 0x7a2a22, base: 0x8d8a84, walk: 0xa8392c, concrete: 0xb9b5ad, curb: 0xc8261e };
const DOOR_X = 0.9; // the front door's offset along the front (local x)

/** Her house's frame: centre, along-the-front unit vector (local +X, toward the Olive/garage end), out-the-front normal (local +Z). */
function frame() {
  const [p0, p1, , p3] = GRANNY.p;
  const c = GRANNY.p.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4], [0, 0]);
  const len = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
  const depth = Math.hypot(p0[0] - p3[0], p0[1] - p3[1]);
  const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const o = [mid[0] - c[0], mid[1] - c[1]];
  const ol = Math.hypot(o[0], o[1]);
  const out = [o[0] / ol, o[1] / ol];
  return { c, len, depth, out, yaw: Math.atan2(out[0], out[1]) }; // rotation.y = yaw sends local +Z out of the front door
}
const F = frame();
const ALONG = [F.out[1], -F.out[0]]; // local +X in the world (toward Olive)
const doorAt = (ahead) => new THREE.Vector3(F.c[0] + F.out[0] * ahead + ALONG[0] * DOOR_X, 0, F.c[1] + F.out[1] * ahead + ALONG[1] * DOOR_X);
/** Where he stands to go in: on her front walk, just off the steps. */
export const GRANNY_DOOR = doorAt(F.depth / 2 + 2.6);

/** Drop the OSM buildings that would stand in her house or yard. Returns a new list. */
export function clearGrannyLot(buildings) {
  return buildings.filter((b) => !b.p.some(([x, z]) => Math.hypot(x - F.c[0], z - F.c[1]) < GRANNY.clear));
}

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const box = (g, mat, w, h, d, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
};
/** A box between two x positions (fence rails). */
const span = (g, mat, x0, x1, h, d, y, z) => box(g, mat, x1 - x0, h, d, (x0 + x1) / 2, y, z);

/** A hipped roof over a len x depth rectangle (local frame, eaves at y0). */
function hipRoof(len, depth, y0, rise, mat) {
  const L = len / 2;
  const D = depth / 2;
  const r = Math.max(0, L - D); // ridge half-length
  const v = [-L, y0, -D, L, y0, -D, L, y0, D, -L, y0, D, -r, y0 + rise, 0, r, y0 + rise, 0];
  const idx = [0, 4, 5, 0, 5, 1, 1, 5, 2, 2, 5, 4, 2, 4, 3, 3, 4, 0]; // back, Olive end, front, far end
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** A window: dark glass in a white frame, set into the wall facing +Z (yaw turns it to the other walls). */
function windowAt(g, mats, x, y, z, w = 1.2, h = 1.4, yaw = 0) {
  const win = new THREE.Group();
  box(win, mats.trim, w + 0.24, h + 0.24, 0.08, 0, 0, 0);
  box(win, mats.glass, w, h, 0.1, 0, 0, 0.02);
  box(win, mats.trim, w + 0.4, 0.1, 0.18, 0, -h / 2 - 0.14, 0.05); // the sill
  win.position.set(x, y, z);
  win.rotation.y = yaw;
  g.add(win);
}

/** The house number by the door. */
function numberPlate() {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 96;
  const g = cv.getContext("2d");
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, 256, 96);
  g.fillStyle = "#1c1c22";
  g.font = "bold 72px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("1975", 128, 52);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
}

function palm(at) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 8.5, 8), std(0x7d6a52, { roughness: 0.95 }));
  trunk.position.y = 4.25;
  g.add(trunk);
  const frond = std(0x3f6b2c, { side: THREE.DoubleSide, roughness: 0.85 });
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.4).translate(0, 1.7, 0), frond);
    f.position.y = 8.4;
    f.rotation.set(-1.0 - (i % 2) * 0.35, (i / 9) * Math.PI * 2, 0, "YXZ");
    g.add(f);
  }
  g.position.set(at[0], 0, at[1]);
  return g;
}

function oak(at) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3.4, 8), std(0x5b4636, { roughness: 0.95 }));
  trunk.position.y = 1.7;
  g.add(trunk);
  const leaf = std(0x35532a, { roughness: 0.9, flatShading: true });
  for (const [x, y, z, r] of [[0, 5.6, 0, 2.6], [1.5, 5.0, 0.6, 1.9], [-1.4, 5.2, -0.4, 2.0], [0.3, 6.9, -0.8, 1.7]]) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf);
    s.position.set(x, y, z);
    s.castShadow = true;
    g.add(s);
  }
  g.position.set(at[0], 0, at[1]);
  return g;
}

/** The front: door, steps, porch hood, number, the red walk and the white picket fence (local frame). */
function frontYard(g, mats, front) {
  const L = F.len;
  box(g, mats.door, 1.0, 2.15, 0.1, DOOR_X, 1.6, front); // the front door, a step up
  box(g, mats.trim, 1.3, 0.12, 0.12, DOOR_X, 2.74, front + 0.02);
  for (const s of [0, 1, 2]) box(g, mats.concrete, 2.0, 0.17, 0.5, DOOR_X, 0.42 - s * 0.17, front + 0.25 + s * 0.45); // the steps
  box(g, mats.roof, 2.4, 0.14, 1.5, DOOR_X, 3.05, front + 0.7); // the porch hood
  for (const sx of [-1, 1]) box(g, mats.trim, 0.14, 2.6, 0.14, DOOR_X + sx * 1.05, 1.75, front + 1.35);
  const plate = numberPlate();
  plate.position.set(DOOR_X - 1.75, 2.2, front + 0.02); // clear of the porch post (the hood bench: the post hid "75")
  g.add(plate);
  box(g, mats.walk, 1.3, 0.06, 4.6, DOOR_X, 0.03, front + 3.0); // the red walk, the street to her steps
  box(g, mats.walk, 1.1, 0.06, F.depth + 5, -L / 2 - 1.2, 0.03, -0.5); // ...and round the side to the backyard
  const fenceZ = front + 4.1;
  const x0 = -L / 2 - 1.5;
  const x1 = L / 2 + 0.2;
  const gap = [DOOR_X - 0.8, DOOR_X + 0.8]; // the gate gap for the walk
  for (let x = x0; x <= x1; x += 0.45) if (x < gap[0] || x > gap[1]) box(g, mats.trim, 0.09, 0.95, 0.06, x, 0.48, fenceZ);
  for (const y of [0.35, 0.75]) {
    span(g, mats.trim, x0, gap[0], 0.07, 0.05, y, fenceZ - 0.04);
    span(g, mats.trim, gap[1], x1, 0.07, 0.05, y, fenceZ - 0.04);
  }
}

/** The house, its yard and the corner, in her local frame (local +X = toward Olive, +Z = out of the front door). */
function houseGroup(mats) {
  const g = new THREE.Group();
  const L = F.len;
  const D = F.depth;
  const H = GRANNY.h;
  box(g, mats.base, L + 0.3, 0.5, D + 0.3, 0, 0.25, 0); // the foundation
  box(g, mats.siding, L, H - 0.5, D, 0, 0.5 + (H - 0.5) / 2, 0);
  box(g, mats.trim, L + 0.16, 0.2, D + 0.16, 0, H / 2 + 0.25, 0); // the band between the storeys
  box(g, mats.trim, L + 0.34, 0.32, D + 0.34, 0, H - 0.1, 0); // the eave fascia
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, mats.trim, 0.2, H - 0.5, 0.2, (sx * L) / 2, 0.5 + (H - 0.5) / 2, (sz * D) / 2); // corner boards
  g.add(hipRoof(L + 0.9, D + 0.9, H + 0.05, 2.3, mats.roof));
  const front = D / 2 + 0.04;
  for (const x of [-3.6, 0, 3.6]) windowAt(g, mats, x, 4.55, front); // upstairs
  windowAt(g, mats, -3.4, 1.9, front, 1.8, 1.5); // the front room
  windowAt(g, mats, 3.6, 1.9, front, 1.2, 1.4);
  frontYard(g, mats, front);
  const olive = L / 2 + 0.04; // THE 2-CAR GARAGE on the Olive end: a wide white door, the driveway out to Olive
  box(g, mats.trim, 0.1, 2.3, 5.2, olive, 1.65, 0);
  for (let i = 1; i < 4; i++) box(g, mats.base, 0.12, 0.05, 5.0, olive + 0.02, 0.5 + i * 0.58, 0); // panel lines
  box(g, mats.concrete, 5.0, 0.08, 5.6, olive + 2.5, 0.04, 0);
  for (const z of [-2, 2]) windowAt(g, mats, olive, 4.55, z, 1.0, 1.2, Math.PI / 2);
  for (const z of [-2, 2]) windowAt(g, mats, -olive, 4.55, z, 1.0, 1.2, -Math.PI / 2);
  for (const x of [-3, 3]) windowAt(g, mats, x, 4.55, -front, 1.2, 1.3, Math.PI);
  return g;
}

/** The red curb strips on both streets (world frame). */
function redCurb(root, mat) {
  for (const [[ax, az], [bx, bz]] of GRANNY.redCurb) {
    const len = Math.hypot(bx - ax, bz - az);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.3), mat);
    m.position.set((ax + bx) / 2, 0.09, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    root.add(m);
  }
}

/** The gold beam over her yard (outside the baked world: it fades with distance, and fog never hides it). */
function beam() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(BEAM.r, BEAM.r * 1.6, BEAM.h, 16, 1, true), mat);
  core.position.y = BEAM.h / 2;
  g.add(core);
  const haloMat = mat.clone();
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(BEAM.r * 3.2, BEAM.r * 4.5, BEAM.h, 16, 1, true), haloMat);
  halo.position.y = BEAM.h / 2;
  g.add(halo);
  const ringMat = mat.clone();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(BEAM.r * 4, 0.5, 8, 40).rotateX(Math.PI / 2), ringMat);
  ring.position.y = BEAM.h + 6;
  g.add(ring);
  g.position.copy(GRANNY_DOOR);
  g.renderOrder = 5;
  return { g, mats: [mat, haloMat, ringMat], base: [0.32, 0.12, 0.6], ring };
}

/**
 * Builds her house into `world` (baked static) and her beam into `root` (live).
 * Returns { collider, tick(dt, pos) } - collider is the footprint box oakland.js indexes like a real building.
 */
export function buildGrannyHouse(world, root) {
  const mats = { siding: std(COL.siding, { roughness: 0.7 }), trim: std(COL.trim, { roughness: 0.55 }), roof: std(COL.roof, { roughness: 0.9, side: THREE.DoubleSide }),
    glass: std(COL.glass, { roughness: 0.12, metalness: 0.4 }), door: std(COL.door, { roughness: 0.5 }), base: std(COL.base),
    walk: std(COL.walk, { roughness: 0.85 }), concrete: std(COL.concrete, { roughness: 0.9 }) };
  const house = houseGroup(mats);
  house.position.set(F.c[0], 0, F.c[1]);
  house.rotation.y = F.yaw;
  world.add(house);
  world.add(palm(GRANNY.palm), oak(GRANNY.oak));
  redCurb(world, std(COL.curb, { roughness: 0.6 }));
  const b = beam();
  root.add(b.g);
  const xs = GRANNY.p.map((q) => q[0]);
  const zs = GRANNY.p.map((q) => q[1]);
  const collider = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2,
    hw: (Math.max(...xs) - Math.min(...xs)) / 2, hd: (Math.max(...zs) - Math.min(...zs)) / 2, h: GRANNY.h + 2.3, name: "Grandma's house", p: GRANNY.p };
  const tick = (dt, pos) => {
    const d = Math.hypot(pos.x - GRANNY_DOOR.x, pos.z - GRANNY_DOOR.z);
    const k = THREE.MathUtils.clamp((d - BEAM.near) / (BEAM.far - BEAM.near), 0, 1); // fades out as he comes in to land
    b.mats.forEach((m, i) => { m.opacity = b.base[i] * k; });
    b.g.visible = k > 0.01;
    const wide = Math.max(1, d / BEAM.widenFrom); // about the same width on screen from any distance
    b.g.scale.set(wide, 1, wide);
    b.ring.rotation.y += dt * 0.6;
  };
  return { collider, tick };
}

/**
 * THE PORTAL: on foot at her front walk, hold X (R) -> Sovereign Warfare. update() returns the HUD state:
 * null (not here), or { hold: 0..1 } while he stands at the door.
 */
export class GrannyPortal {
  constructor({ held, open = (url) => window.open(url, "_blank"), onOpened, warn }) {
    this.held = held; // () => is the X / R key down
    this.open = open;
    this.onOpened = onOpened;
    this.warn = warn;
    this.t = 0;
    this.fired = false;
  }

  /** Is pos at her door? */
  static at(pos) {
    return Math.hypot(pos.x - GRANNY_DOOR.x, pos.z - GRANNY_DOOR.z) < DOOR_REACH;
  }

  update(dt, onFoot, pos) {
    if (!onFoot || !GrannyPortal.at(pos)) {
      this.t = 0;
      this.fired = false;
      return null;
    }
    if (!this.held()) {
      this.t = 0;
      this.fired = false; // let go: a fresh hold may open it again (he came back to this tab)
      return { hold: 0 };
    }
    this.t += dt;
    if (this.t >= HOLD_TIME && !this.fired) {
      this.fired = true;
      this.#go();
    }
    return { hold: Math.min(1, this.t / HOLD_TIME) };
  }

  #go() {
    let w = null;
    try {
      w = this.open(SOVEREIGN_URL);
      if (w) w.opener = null; // no 'noopener' feature: with it window.open returns null even when it worked (SW's note)
    } catch (err) {
      console.warn("[granny] could not open Sovereign Warfare:", err?.message ?? err);
    }
    if (w) this.onOpened?.();
    else this.warn?.("ALLOW POP-UPS FOR THIS SITE TO OPEN SOVEREIGN WARFARE");
  }
}
