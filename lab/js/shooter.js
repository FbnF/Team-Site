// A shooter on the mat: wheels lying flat on a motor's shaft, and a ball squeezed between a spinning wheel and something
// else. Seen from above only, x and z in mm. The numbers come from goBILDA's pages where they list them; the rest say so.
// No drawing in here, so world.js and the tests use it too.

export const BALL_R = 35;                                    // a 70 mm foam ball. Not a goBILDA part, just something to shoot.
export const BALL_KG = 0.025;                                // about what a foam ball that size weighs
export const WHEEL_R = 48;                                   // 96 mm FlatTop Hogback, 3635-0014-0096
export const WHEEL_W = 24;                                   // goBILDA doesn't list its width: a guess
export const WHEEL_Y = BALL_R;                               // a mounted wheel's middle is level with the ball's
export const FLY_R = 41;                                     // 82 mm steel flywheel, 3628-0032-0082
export const FLY_W = 5;                                      // not listed either: a guess
export const SHAFT_NEAR = 12;                                // how close to a shaft a wheel has to be dropped to go on

// how hard each thing is to spin up, in kg m^2. goBILDA lists 1651 g cm^2 for the flywheel. They don't list one for the
// Hogback, so it's worked out from its 86 g, most of it out at the rubber. The motor's own spinning part is a guess.
export const SPIN = {rotor: 1e-5, wheel: 0.6 * 0.086 * (WHEEL_R / 1000) ** 2, flywheel: 1651e-7};
// goBILDA's 5203-2402-0001: 6000 RPM with nothing on it, 1.47 kg cm when it's stopped dead, 28 encoder ticks a turn
export const MOTOR = {rpm: 6000, stall: 1.47 * 0.0981, tpr: 28};

/** how long it takes to get most of the way up to speed, in seconds, with this much spinning on the shaft */
export const spinUp = inertia => inertia * (MOTOR.rpm / 60 * 2 * Math.PI) / MOTOR.stall;

/** how fast the edge of a wheel goes, in m/s */
export const rim = (rpm, r = WHEEL_R) => Math.abs(rpm) / 60 * 2 * Math.PI * r / 1000;

// the speed of a point on a part spinning w (radians a second, + turns it like rotation.y does), at x, z from its middle
const surface = (w, x, z) => [w * z, -w * x];

/**
 * What happens to a ball squeezed between a wheel and something else. wheel: {x, z, r, w}. other: the point where the
 * ball touches the other side {x, z} and, if it's a wheel too, its {w, cx, cz}. Returns the ball's velocity (mm/s), or
 * null if the ball isn't between them.
 * The ball rolls between the two surfaces, so its middle goes at the average of their speeds. Against a wall that's half
 * the wheel's edge. Two wheels turning the right way add up; turning the same way they cancel, and the ball just spins.
 */
export function squeeze(ball, wheel, other) {
  const dx = ball.x - wheel.x, dz = ball.z - wheel.z, d = Math.hypot(dx, dz);
  if (d >= wheel.r + BALL_R || d < 1) return null;
  const n = [dx / d, dz / d], ox = other.x - ball.x, oz = other.z - ball.z, od = Math.hypot(ox, oz);
  if (od > BALL_R || od < 1 || (ox * n[0] + oz * n[1]) / od < 0.5) return null;   // the other side has to be across the ball
  const a = surface(wheel.w, n[0] * wheel.r, n[1] * wheel.r);
  const b = other.w ? surface(other.w, other.x - other.cx, other.z - other.cz) : [0, 0];
  const v = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const across = v[0] * n[0] + v[1] * n[1];                  // only the part along the gap moves it out
  return [v[0] - across * n[0], v[1] - across * n[1]];
}

/** how much a wheel slows down from throwing a ball at `speed` (mm/s) off its edge, in radians a second */
export const kick = (speed, inertia, r = WHEEL_R, share = 1) => BALL_KG * speed / 1000 * (r / 1000) * share / inertia;
