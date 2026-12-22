// Why an if matters: a robot that stops before it hits a wall.
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import motors, {wrap, SCENE} from "./variables.js";
import ifs from "./ifs.js";

const drive = distance => `double distance = ${distance};
double power = 0.5;

if (distance < 20) {
    power = 0;
}
motor1.setPower(power);
`;
const DISTANCE = /\bdouble\s+distance\s*=\s*(-?[\d.]+)/, INSIDE = /\{\s*power\s*=\s*(-?[\d.]+)/;
const LINES = [
  line(["power", "The variable to change."], [" = ", "Stores what's on the right in the variable on the left."], ["0", "The new power for the motor.", /-?[\d.]+/], [END, "A semicolon. It goes at the end of the line."]),
  ...motors.lines, ...ifs.lines
];

const tried = {code: null};
/** motor1's power with the wall this far away. The answers are kept until the code changes. */
function powerAt(code, distance) {
  if (tried.code !== code) { for (const k in tried) delete tried[k]; tried.code = code; }
  if (distance in tried) return tried[distance];
  const program = build(wrap(code.replace(DISTANCE, `double distance = ${distance}`)));
  return tried[distance] = program.ok ? runHeadless(program, {scene: SCENE, dur: 0.05}).sim.motors.motor1.power : null;
}

const wall = now => +(now.code.match(DISTANCE)?.[1] ?? NaN);
const gone = now => !now.error && (!DISTANCE.test(now.code) ? "The robot needs <code>double distance</code> with a number. Press Start over to get it back." : powerAt(now.code, 50) === 0 && "Now the motor is stopped even when the wall is far away. At 50 it should keep going.");

const steps = [
  {
    title: "Stop before the wall", start: drive(50),
    text: "Let's say your robot is driving toward a wall. <code>distance</code> is how far away the wall is, in inches. At 50 the motor keeps going. Change it to 10.",
    point: (now, ok, was, before) => !ok && !before && !gone(now) && [DISTANCE, "Change this to 10"],
    done: now => !now.error && now.power[0] === 0 && powerAt(now.code, 50) > 0 && powerAt(now.code, 10) === 0,
    oops: now => gone(now) || !now.error && (powerAt(now.code, 10) !== 0 ? "Now the <code>if</code> doesn't stop the motor. It should set <code>power</code> to 0." : wall(now) !== 50 && "That's not less than what the <code>if</code> checks for, so the motor keeps going. Get closer to the wall."),
    after: now => !now.error && powerAt(now.code, 10) === 0 && powerAt(now.code, 50) > 0 && "The wall is far away again, so the motor keeps going.",
    end: "The motor stopped because the wall was too close. Without the <code>if</code>, your robot would've driven right into it."
  },
  {
    title: "Back up", start: drive(10),
    text: "Now make the robot back up when it gets too close. Which number inside the <code>if</code> would make the motor spin backward?",
    point: (now, ok) => gone(now) && powerAt(now.code, 50) === 0 ? null : !ok ? [INSIDE, "Change this number"] : wall(now) < 20 && [DISTANCE, "Now try 50 again"],
    done: now => !now.error && powerAt(now.code, 10) < 0 && powerAt(now.code, 50) > 0,
    oops: now => gone(now) || !now.error && (powerAt(now.code, 50) < 0 ? "Now it backs up even when the wall is far away. Only change the number inside the <code>if</code>." : powerAt(now.code, 10) > 0 && "That still drives forward, right into the wall. A minus sign makes it go backward."),
    end: "That's why an <code>if</code> matters. Your robot can do different things without you telling it each time. A <a href=\"distance.html\">distance sensor</a> can measure the distance for you."
  }
];

export default {...motors, id: "stop", saved: "fbnf-stop", lines: LINES, steps,
  status(code) {
    const n = [...code.matchAll(/\bpower\s*=\s*(-?[\d.]+)/g)].map(m => +m[1]).find(n => Math.abs(n) > 1);
    return n ? `You put ${n} in power, but a motor can't go past ${n > 0 ? 1 : -1}.` : "";
  }
};
