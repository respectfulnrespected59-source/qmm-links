// QM85 EYE BEAMS - the aiming maths, pure (no three.js, no DOM): tools/eyebeam_unit.mjs runs it in node.

/** The nearest living bot whose centre lies within `radius` (+ its own) of the ray o + d·t, 0 < t < reach. Pure. */
export function beamTarget(bots, o, d, reach, radius) {
  let best = null;
  for (const bot of bots) {
    if (!bot.alive) continue;
    const p = bot.obj.position;
    const t = (p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z;
    if (t <= 0 || t > reach) continue;
    const off = Math.hypot(p.x - (o.x + d.x * t), p.y - (o.y + d.y * t), p.z - (o.z + d.z * t));
    if (off > radius + (bot.radius ?? 0)) continue;
    if (!best || t < best.t) best = { bot, t };
  }
  return best;
}

/** How far the beam runs before a solid (solidAt(point) truthy) stops it, checked every `step` m. Pure. */
export function wallT(o, d, reach, solidAt, step = 2) {
  if (!solidAt) return reach;
  const p = { x: 0, y: 0, z: 0 };
  for (let t = step; t < reach; t += step) {
    p.x = o.x + d.x * t;
    p.y = o.y + d.y * t;
    p.z = o.z + d.z * t;
    if (solidAt(p)) return t;
  }
  return reach;
}
