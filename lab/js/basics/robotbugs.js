// Why debugging matters: two bugs that look like a broken robot.
import {build, runHeadless} from "../runner.js";
import motors, {MOTORS, SCENE, wrap} from "./variables.js";

let last = "", answer = null;
/** what the motors end up with, or null if it doesn't run. The motors on the page get there slowly, one line at a time. */
function powers(code) {
  if (last === code) return answer;
  last = code;
  const built = build(wrap(code)), run = built.ok ? runHeadless(built, {scene: SCENE, dur: 0.05}) : null;
  return answer = run && !run.error ? MOTORS.map(m => run.sim.motors[m].power) : null;
}
const sets = (code, m) => new RegExp(`\\b${m}\\s*\\.\\s*setPower`).test(code.replace(/\/\/.*/g, ""));

const steps = [
  {
    title: "The motor won't spin", start: "double power = 0;\nmotor1.setPower(power);\npower = 0.5;\n",
    text: "This should spin the motor at 0.5, but it just sits there. There's no red either. Press <b>Run it again</b> and watch what <code>motor1</code> gets. Then put the lines in the right order.",
    point: (now, ok) => !ok && !now.error && [/\n[ \t]*(power\s*=\s*0?\.5\s*;)\s*$/, "This has to go before motor1"],
    done: now => !now.error && !!powers(now.code)?.[0],
    oops: now => !now.error && !sets(now.code, "motor1") && "<code>motor1</code> isn't in your code anymore. Put back <code>motor1.setPower(power);</code>",
    end: "<code>power</code> was still 0 when <code>motor1</code> got it. Changing <code>power</code> after that doesn't change the motor. Your code can have all the right lines and still be wrong if they're in the wrong order."
  },
  {
    title: "One motor is dead", start: "motor1.setPower(0.5);\nmotor1.setPower(0.5);\n", two: true, lines: motors.steps[2].lines,
    text: "Both motors should spin, but <code>motor2</code> doesn't move. Is it broken? Is a wire loose? Before you take the robot apart, watch the code run and read what it says for each line.",
    point: (now, ok) => !ok && !now.error && [/^[^\n]*\bmotor1\b[^\n]*\n\s*(motor1)\s*\./, "Which motor should this be?"],
    done: now => { const p = !now.error && powers(now.code); return !!p && p.every(v => v !== 0); },
    oops: now => { const p = !now.error && powers(now.code); return !!p && (!sets(now.code, "motor1") ? "Now <code>motor1</code> is the one that doesn't move. You need one line for each motor." : sets(now.code, "motor2") && p[1] === 0 ? "<code>motor2</code> is in your code now, but it's getting 0. Give it 0.5." : p[0] === 0 && "Now <code>motor1</code> is getting 0. Give it 0.5."); },
    end: "Someone copied the line and forgot to change the name. It happens to everyone. It looked like a broken motor, but nothing was wrong with it. That's why debugging matters. Check your code first, and you might not have to take anything apart."
  }
];

export default {...motors, id: "robotbugs", saved: "fbnf-robotbugs", rerun: true, paced: true, steps};
