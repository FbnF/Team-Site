// Why arrays matter: speed modes. The speeds are in an array, and a number picks one.
import {line, END} from "../parts/common.js";
import motors from "./variables.js";

const START = gear => `double[] speeds = {0.25, 0.5, 1.0};\nint gear = ${gear};\n\nmotor1.setPower(speeds[gear]);\n`;
const LINES = [
  line(["double[] ", "A list of numbers that can have a decimal point."], ["speeds", "The name of the array."], [" = ", "Stores what's on the right in the variable on the left."], ["{0.25, 0.5, 1.0}", "Each speed, slowest to fastest.", /\{[^}]*\}/], [END, "A semicolon. It goes at the end of the line."]),
  line(["int ", "A whole number."], ["gear", "Which speed to use."], [" = ", "Stores what's on the right in the variable on the left."], ["0", "The first speed is 0.", /-?\d+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["motor1", "The first motor."], [".setPower(", "Sets how fast the motor spins, from -1 to 1."], ["speeds[gear]", "The speed in the spot gear says.", /speeds\[\w+\]/], [");", ""])
];

const plain = code => code.replace(/\/\/.*/g, "");
/** what they typed between the { } */
const typed = code => { const m = plain(code).match(/\bspeeds\s*=\s*\{([^}]*)\}/); return m ? m[1].split(",").map(Number) : null; };
const same = (a, b) => !!a && a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) < 1e-9);
const gearIs = code => +(plain(code).match(/\bint\s+gear\s*=\s*(-?\d+)\s*;/)?.[1] ?? NaN);
const uses = code => /\bmotor1\s*\.\s*setPower\s*\(\s*speeds\s*\[\s*gear\s*\]\s*\)/.test(plain(code));
const near = (a, b) => Math.abs(a - b) < 0.005;
const GEAR = /\bint\s+gear\s*=\s*(-?\d+)/, SPEEDS = [0.25, 0.5, 1.0], MORE = [0.25, 0.5, 0.75, 1.0];
const kept = now => !now.error && (!uses(now.code) ? "Keep <code>motor1.setPower(speeds[gear]);</code> so the array picks the speed."
  : Number.isNaN(gearIs(now.code)) && "Keep the <code>int gear</code> line. It's the number that picks a speed.");

const steps = [
  {
    title: "Pick a speed", start: START(0), lines: LINES,
    text: "Lots of robots have speed modes: slow for lining up, and fast for crossing the field. Here the speeds are in an array, and <code>gear</code> picks one. Gear 0 is the slowest. Change <code>gear</code> to full speed.",
    point: (now, ok) => !ok && !kept(now) && [GEAR, "Change this number"],
    done: now => !now.error && uses(now.code) && same(typed(now.code), SPEEDS) && gearIs(now.code) === 2 && near(now.power[0], 1),
    oops: now => kept(now) || !now.error && (!same(typed(now.code), SPEEDS) ? "Leave the list how it was, and only change <code>gear</code>." : gearIs(now.code) === 1 && "That's 0.5, the middle one. Full speed is the last one."),
    end: "Gear 2 is the last spot, so the motor gets 1.0, full speed. If you made it 3, you'd get the same error as with the piles, and the robot would stop."
  },
  {
    title: "Add a speed", start: START(2), lines: LINES,
    text: "Your driver wants a speed between 0.5 and 1.0. Add 0.75 to the list, between the 0.5 and the 1.0, so it still goes slowest to fastest. Leave <code>gear</code> at 2 and watch the motor.",
    point: (now, ok) => ok ? [GEAR, "Make this full speed again"] : !kept(now) && [/\{[^}]*?\b(0?\.5)\s*,/, "Type 0.75, after this"],
    done: now => !now.error && uses(now.code) && same(typed(now.code), MORE) && gearIs(now.code) === 2 && near(now.power[0], 0.75),
    holds: now => !now.error && uses(now.code) && same(typed(now.code), MORE),
    oops: now => {
      const t = typed(now.code);
      if (kept(now) || now.error || !t || same(t, SPEEDS)) return kept(now);
      if (same(t, [0.25, 0.5, 1.0, 0.75])) return "It's in there, but now the list goes slow, medium, fast, and then slower again. Put 0.75 between the 0.5 and the 1.0.";
      if (same(t, MORE) && gearIs(now.code) !== 2) return "Leave <code>gear</code> at 2 for this one, so you can see what happens.";
      return !same(t, MORE) && "The list should be <code>{0.25, 0.5, 0.75, 1.0}</code>.";
    },
    end: "<code>gear</code> is still 2, but the motor slowed down to 0.75. Adding 0.75 pushed 1.0 over one spot, so full speed is gear 3 now. When you add something to the middle of an array, everything after it gets a new number. That's why arrays matter: one name holds all the speeds, and adding one is a single change."
  }
];

export default {
  ...motors, id: "gears", saved: "fbnf-gears", lines: LINES, steps,
  status(code) {
    const fast = (typed(code) || []).find(n => Math.abs(n) > 1);
    return fast ? `One of the speeds is ${fast}, but a motor can't go past ${fast > 0 ? 1 : -1}.` : "";
  }
};
