// Why variables matter. The code in the editor is only the few lines that matter. wrap() puts the rest of the program around them.
import {line} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";

export const MOTORS = ["motor1", "motor2"];
const DECLARE = MOTORS.map(m => `DcMotor ${m};`).join(" ");
const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
@TeleOp(name = "Variables")
public class Variables extends LinearOpMode {
${DECLARE}
public void runOpMode() {
${MOTORS.map(m => `${m} = hardwareMap.get(DcMotor.class, "${m}");`).join(" ")}
waitForStart();
`;
export const HEAD_LINES = HEAD.split("\n").length - 1;
export const wrap = code => `${HEAD}${code}\nwhile (opModeIsActive()) { idle(); }\n}\n}`;
export const SCENE = {type: "bench", hw: MOTORS.map(name => ({name, type: "motor"}))};

const setPower = name => line([name, `The ${name === "motor1" ? "first" : "second"} motor.`], [".setPower(", "Sets how fast the motor spins, from -1 to 1."], ["power", "Uses the number stored in power."], [");", ""]);
// what each line means, shown under the line the cursor is on
const LINES = MOTORS.map(setPower);

const NUMBERS = MOTORS.map(name => line([name, `The ${name === "motor1" ? "first" : "second"} motor.`], [".setPower(", "Sets how fast the motor spins, from -1 to 1."], ["0.5", "How fast this motor goes.", /-?[\d.]+/], [");", ""]));

const near = (a, b) => Math.abs(a - b) < 0.005;
/** the powers the motors would get if the first number in the code was `value`, or null */
const tried = new Map();                                     // checked many times a second, so keep the answers
export function tryWith(code, value) {
  const key = value + code;
  if (!tried.has(key)) { if (tried.size > 200) tried.clear(); tried.set(key, work(code, value)); }
  return tried.get(key);
}
function work(code, value) {
  const FIRST = /(\bdouble\s+\w+\s*=\s*)[^;\n]+/, swapped = code.replace(FIRST, `$1${value}`), program = build(wrap(swapped));
  if (!FIRST.test(code) || !program.ok) return null;
  const {sim, error} = runHeadless(program, {scene: SCENE, dur: 0.05});
  return error ? null : MOTORS.map(m => sim.motors[m].power);
}
// do the motors follow the variable, whatever is in it? much: what each one should get, compared to power
const follows = (now, ...much) => !now.error && [0.6, -0.4].every(v => { const p = tryWith(now.code, v); return p && much.every((m, i) => near(p[i], v * m)); });
const lost = now => !now.error && (!/\bmotor1\s*\.\s*setPower/.test(now.code) ? "<code>motor1</code> isn't doing anything because its line is gone. Put back <code>motor1.setPower(power);</code>"
  : !follows(now, 1) && "<code>motor1</code> isn't using <code>power</code> anymore. Its line should be <code>motor1.setPower(power);</code>");

const ONE = 'double power = 0.5;\nmotor1.setPower(power);\n', TWO = ONE + 'motor2.setPower(power);\n';
const POWER = /\bdouble\s+\w+\s*=\s*(-?[\d.]+)/, SECOND = /\bmotor2\s*\.\s*setPower\s*\(([^;\n]*)\)/;
const NUMBER = name => new RegExp(`\\b${name}\\s*\\.\\s*setPower\\s*\\(\\s*(-?[\\d.]+)`);
function twoOops({code, power, error}) {
  const gone = MOTORS.find(m => !new RegExp(`\\b${m}\\s*\\.\\s*setPower`).test(code));
  if (error) return "";
  if (gone) return `<code>${gone}</code> isn't doing anything because its line is gone. Put back <code>${gone}.setPower(0.8);</code>`;
  if (near(...power)) return near(power[0], 0) && "0 stops them both. Try 0.8.";
  const old = power.findIndex(p => near(p, 0.5));
  return old < 0 ? `<code>motor1</code> is going at ${power[0]} and <code>motor2</code> is going at ${power[1]}. Give them both the same number.` : `Only <code>${MOTORS[1 - old]}</code> changed. <code>${MOTORS[old]}</code> has its own number, so you have to change that one too.`;
}
// point: where the bubble goes. ok is true once the step is done.
// now: {code, power: [motor1, motor2]}. was: the same, from when the step was opened.
export const steps = [
  {
    title: "Change the speed", start: ONE,
    text: "The first line stores 0.5 in <code>power</code>. The second line uses <code>setPower</code> to make <code>motor1</code> spin that fast. 0 is stopped and 1 is full speed. Change the 0.5 to a different number.",
    done: now => follows(now, 1) && !near(now.power[0], 0) && !near(now.power[0], 0.5),
    point: (now, ok) => !ok && !lost(now) && [POWER, "Change this number"],
    oops: now => lost(now) || !now.error && near(now.power[0], 0) && "0 stops the motor. Try something between 0 and 1.",
    end: "The second line uses whatever number is stored in <code>power</code>. You changed that number, so the motor changed speed."
  },
  {
    title: "Go backward", start: ONE,
    text: "A motor can spin the other way too. Put a minus sign in front of the number.",
    done: now => follows(now, 1) && now.power[0] < 0,
    point: (now, ok) => !ok && !lost(now) && [POWER, "Put a - in front"],
    oops: lost,
    end: "A negative number makes the motor spin backward. -1 is full speed backward."
  },
  {
    title: "Without a variable", start: 'motor1.setPower(0.5);\nmotor2.setPower(0.5);\n', lines: NUMBERS,
    text: "Now there are two motors and no variable. Each motor has its own number inside the <code>( )</code>. Make both motors go at 0.8.",
    two: true,
    done: now => !now.error && near(...now.power) && !near(now.power[0], 0) && !near(now.power[0], 0.5),
    oops: twoOops,
    point: now => near(now.power[0], 0.5) && near(now.power[1], 0.5) ? [NUMBER("motor1"), "Change this to 0.8"] : !near(...now.power) && (near(now.power[0], 0.5) ? [NUMBER("motor1"), "Now this one"] : [NUMBER("motor2"), near(now.power[1], 0.5) ? "Now this one" : "Make it the same"]),
    end: "You had to change two numbers. That's not too bad, but a robot can have 8 motors. If you miss one, that motor goes at the wrong speed."
  },
  {
    title: "With a variable", start: TWO,
    text: "Here are the same two motors, but now they both use the number stored in <code>power</code>. Make them both go at 0.8 again.",
    two: true,
    done: now => follows(now, 1, 1) && !near(now.power[0], 0.5),
    oops: now => lost(now) || !now.error && !follows(now, 1, 1) && "<code>motor2</code> isn't using <code>power</code> anymore. Its line should be <code>motor2.setPower(power);</code>",
    point: (now, ok) => !ok && !lost(now) && (follows(now, 1, 1) ? [POWER, "Change only this"] : [SECOND, "This should say power"]),
    end: "See how easy that is? Rather than having to update the number for every motor, all you have to do is update it in one place. That's why variables matter."
  },
  {
    title: "Do math with it", start: TWO,
    text: "You can do math with a variable too. <code>/</code> means divided by, so <code>power / 2</code> is half of <code>power</code>. Use it to make <code>motor2</code> go half as fast as <code>motor1</code>.",
    two: true,
    done: now => follows(now, 1, 0.5),
    oops: now => lost(now) || !now.error && !follows(now, 1, 1) && (near(now.power[1], now.power[0] / 2) ? "It's half right now, but it won't be when you change <code>power</code>. Use <code>power / 2</code> instead." : near(now.power[1], 0) ? "Now <code>motor2</code> isn't moving. It should go half as fast as <code>motor1</code>." : "That's not half. Try <code>power / 2</code>."),
    point: (now, ok) => ok ? [POWER, "Try other numbers"] : !lost(now) && [SECOND, "Change this"],
    end: "Change <code>power</code> again and watch. <code>motor2</code> is always half as fast, and you don't have to touch its line."
  }
];

export default {
  id: "motors", stage: "motors", wrap, headLines: HEAD_LINES, scene: SCENE, saved: "fbnf-motors", known: DECLARE + "\n", lines: LINES, steps,
  now: (session, code) => ({code, power: MOTORS.map(m => session?.sim.motors[m]?.power || 0)}),
  /** what to say under the motors while the code runs */
  status(code) {
    const m = code.match(/\bdouble\s+(\w+)\s*=\s*(-?[\d.]+)\s*;/) || [...code.matchAll(/\b(motor\d)\s*\.\s*setPower\s*\(\s*(-?[\d.]+)\s*\)/g)].find(x => Math.abs(x[2]) > 1), n = m && +m[2];
    return Math.abs(n) > 1 ? `${m[1]} is ${m[2]}, but a motor can't go past ${n > 0 ? 1 : -1}. This is as fast as it gets.` : "";
  }
};
