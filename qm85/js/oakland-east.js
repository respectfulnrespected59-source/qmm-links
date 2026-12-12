// EAST OAKLAND (owner 12-11: "fly thru the hood ... land infront my granny house" - ONE big city): the flatlands corridor from
// Lake Merritt down International Blvd to past 90th Ave & Olive St, real OSM (art/fetch_oakland_east.py -> assets/oakland_east.json,
// same schema + projection as downtown's oakland.json). This module merges it into the downtown city and answers the corridor's
// geometry questions: where the land is (the flight edge), where the hills start (their foot runs along the corridor's north-east
// edge, not straight across it) and where filler blocks may stand.
//   The corridor: a capsule round the spine segment a -> b, `half` metres either side. x = east, z = SOUTH (metres).

const FOOT_GAP = 250; // m between the corridor's north-east edge and where the hills start to rise
const FLANK = 1800; // m either side of the corridor that gets filler blocks
const EDGE_PAD = 900; // m past the corridor's edge before EDGE OF THE GRID

/** Fetch the corridor. A missing / broken file is not fatal: downtown alone still plays (warned, never silent). */
export async function loadEast() {
  try {
    const r = await fetch("assets/oakland_east.json");
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const east = await r.json();
    if (!Array.isArray(east.spine) || !Array.isArray(east.buildings)) throw new Error("no spine / buildings");
    return east;
  } catch (err) {
    console.warn("east oakland unavailable - downtown only:", err?.message ?? err);
    return null;
  }
}

/** The corridor's frame from the file: ends, unit vector along it, unit normal toward the hills (north-east), half width. */
export function corridorOf(east) {
  if (!east) return null;
  const [a, b] = east.spine;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const u = [dx / len, dz / len];
  const n = u[1] >= 0 ? [u[1], -u[0]] : [-u[1], u[0]]; // the side with -z (north) and +x (east)
  return { a, b, len, u, n, half: east.half };
}

/** Metres from (x, z) to the spine segment. */
export function spineDist(c, x, z) {
  const t = Math.max(0, Math.min(c.len, (x - c.a[0]) * c.u[0] + (z - c.a[1]) * c.u[1]));
  return Math.hypot(x - (c.a[0] + c.u[0] * t), z - (c.a[1] + c.u[1] * t));
}

/** Is (x, z) on the corridor's land (pad = extra metres past its edge)? */
export const inCorridor = (c, x, z, pad = 0) => Boolean(c) && spineDist(c, x, z) <= c.half + pad;

/**
 * Distance past the hills' foot (> 0 = up into the hills). Downtown's foot is the north-south line x = hillsX; the corridor cuts
 * that wall open: a point on the corridor's land side of its north-east edge is flat whatever its x.
 */
export function footDistance(c, hillsX) {
  if (!c) return (x) => x - hillsX;
  return (x, z) => {
    const intoHills = (x - c.a[0]) * c.n[0] + (z - c.a[1]) * c.n[1] - c.half - FOOT_GAP;
    return Math.min(x - hillsX, intoHills);
  };
}

/** Filler blocks stand around downtown (its old rule) or along the corridor's flanks - never on its real streets. */
export const fillerAllowed = (c, x, z) => !c || (!inCorridor(c, x, z) && inCorridor(c, x, z, FLANK));

/** The far corner of everything the corridor adds (for the filler + hills loops). */
export function corridorReach(c) {
  if (!c) return null;
  const r = c.half + FLANK;
  return { maxX: Math.max(c.a[0], c.b[0]) + r, maxZ: Math.max(c.a[1], c.b[1]) + r };
}

/** Is the flight inside the play area: downtown's circle or the corridor (with its pad)? */
export const inPlayArea = (c, radius, x, z) => Math.hypot(x, z) <= radius || inCorridor(c, x, z, EDGE_PAD);

/** Heading (the flight's yaw convention: atan2(dx, dz) toward the target) back into the play area from (x, z). */
export function homeYaw(c, x, z) {
  if (!c) return Math.atan2(-x, -z);
  const t = Math.max(0, Math.min(c.len, (x - c.a[0]) * c.u[0] + (z - c.a[1]) * c.u[1]));
  const px = c.a[0] + c.u[0] * t;
  const pz = c.a[1] + c.u[1] * t;
  return Math.hypot(x, z) < Math.hypot(x - px, z - pz) ? Math.atan2(-x, -z) : Math.atan2(px - x, pz - z);
}

/** The merged city: downtown + the corridor's lists (a new object - the inputs are left alone). */
export function mergeEast(city, east) {
  if (!east) return city;
  const cat = (k) => [...(city[k] ?? []), ...(east[k] ?? [])];
  return { ...city, buildings: cat("buildings"), roads: cat("roads"), water: cat("water"), parks: cat("parks"), trees: cat("trees"), courts: cat("courts") };
}
