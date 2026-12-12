// THE BATTLE ARMOUR KIT v2 (owner 12-11: "mores dynamic and aero dynamic battle armor"): sculpted parts built in Blender
// on a rented L40S (blender/armor_kit_v2.py -> assets/armor/armor_kit.glb). Each part is a node normalised to a unit box
// (+Y up / along a barrel, +Z toward his face); battle-body.js fits one into the box its old procedural piece filled, so the
// anchors, stages and the shoulder-camera clearance stay exactly as tuned. Its material names are SLOTS the game fills:
// PLATE, PACK, GOLD, ACCENT, CHROME, EMBER (each EMBER mesh joins the armour's lights). No kit = the procedural pieces.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { markShared } from "./dispose.js";

const KIT_URL = "assets/armor/armor_kit.glb";
let kit = null;
let pending = null;

/** Load once (boot awaits it next to the cast). A failure is logged and leaves the procedural armour in charge. */
export function loadArmorKit() {
  pending ??= new GLTFLoader().loadAsync(KIT_URL).then((gltf) => {
    markShared(gltf.scene); // every part is a clone: whoever disposes a pilot must never dispose the kit's geometry
    kit = gltf.scene;
    return kit;
  }).catch((err) => {
    console.warn(`armor kit unavailable (${err?.message ?? err}): procedural armour`);
    return null;
  });
  return pending;
}

export const armorKitReady = () => kit !== null;

/**
 * A copy of kit part `name`, fitted to `size` and centred on `center` (both in the parent's space).
 * `slots` maps a slot name to the material to use; `lights` collects the EMBER meshes. Returns null when the kit or
 * the part is missing, so the caller builds the procedural piece instead.
 * @param {string} name @param {THREE.Vector3} center @param {THREE.Vector3} size
 * @param {Record<string, THREE.Material>} slots @param {THREE.Object3D[]} lights @param {() => THREE.Material} ember
 */
export function kitPart(name, center, size, slots, lights, ember) {
  const node = kit?.getObjectByName(name);
  if (!node) return null;
  const part = node.clone(true);
  part.position.set(0, 0, 0);
  part.quaternion.identity();
  part.scale.set(1, 1, 1);
  part.traverse((o) => {
    if (!o.isMesh) return;
    const slot = o.material?.name;
    if (slot === "EMBER") {
      o.material = ember();
      lights.push(o);
    } else {
      o.material = slots[slot] ?? slots.PLATE;
      o.castShadow = true;
    }
  });
  const holder = new THREE.Group();
  holder.add(part);
  holder.position.copy(center);
  holder.scale.copy(size);
  return holder;
}
