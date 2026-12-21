// Building a claw on the mat: a servo hub goes on a servo's spline, flat beams bolt to the hub, and the beams stop when
// they run into something. Seen from above only, x and z in mm. No drawing in here, so world.js and the tests use it too.
export const SPLINE_Y = 43;                                  // the top of the servo's spline, above the mat (devices.js)
export const HUB_Y = 6;                                      // goBILDA's 1908 servo hub is 6 mm thick
export const PITCH = 8;                                      // 1102 flat beams have a hole every 8 mm
const NEAR = 8;                                              // how close a hole or a spline has to be to bolt on

// the way a part's +x points after it's turned r around the up axis, and its +z
const along = r => [Math.cos(r), -Math.sin(r)];
const across = r => [Math.sin(r), Math.cos(r)];

/** a rectangle on the mat: middle x, z, turned r, half as long (hx) and half as wide (hz) */
export const rect = (x, z, r, hx, hz) => ({x, z, r, hx, hz});
/** true if two rectangles overlap, or come within `grow` mm of each other */
export function overlap(a, b, grow = 0) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const o of [a, b]) for (const n of [along(o.r), across(o.r)]) {
    const reach = q => q.hx * Math.abs(along(q.r)[0] * n[0] + along(q.r)[1] * n[1]) + q.hz * Math.abs(across(q.r)[0] * n[0] + across(q.r)[1] * n[1]);
    if (Math.abs(dx * n[0] + dz * n[1]) > reach(a) + reach(b) + grow) return false;
  }
  return true;
}

/** where a beam bolted to a hub lies: its pivot hole (beam.hole, mm from its middle) on the hub, turned beam.rel from the hub */
export function beamPose(hub, beam, turned = hub.r) {
  const r = turned + beam.rel, [c, s] = along(r);
  return {x: hub.x - c * beam.hole, z: hub.z - s * beam.hole, r};
}

/** the hole of this beam (mm from its middle) that's over the point x, z, or null if none is close */
export function holeOver(beam, x, z) {
  const p = beam.body.position, r = beam.body.rotation.y, [c, s] = along(r), [n, m] = across(r);
  const t = (x - p.x) * c + (z - p.z) * s, off = (x - p.x) * n + (z - p.z) * m;
  const first = -beam.length / 2 + PITCH / 2, k = Math.round((t - first) / PITCH);
  const hole = first + Math.max(0, Math.min(beam.holes - 1, k)) * PITCH;
  return Math.abs(off) < NEAR && Math.abs(t - hole) < NEAR ? hole : null;
}

/** the servo whose spline is close enough for a hub dropped at x, z, if it doesn't have one yet */
export const splineNear = (servos, x, z, taken) => servos.find(s => !taken(s) && Math.hypot(s.body.position.x - x, s.body.position.z - z) < 12) || null;
