// Why PIDF matters: the driver picks a spot with the joystick, and PIDF drives the wheel there and stops on it, from anywhere.
import telemetry, {UPDATE} from "./telemetry.js";
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import pidf, {HEAVY} from "./pidf.js";
import {TPR} from "../sim.js";

const INCHES = Math.PI * 3.78 / TPR, Y = "gamepad1.left_stick_y", X = "gamepad1.left_stick_x";
const plain = code => code.replace(/\/\/.*/g, "");
const START = `double target = 0;
double kP = 0.3;
double kD = 0.06;
double kF = 0.1;
double lastError = target;
ElapsedTime timer = new ElapsedTime();

while (opModeIsActive()) {
    if (${Y} < -0.5) {
        target = 48;
    }
    if (${Y} > 0.5) {
        target = 0;
    }


    double inches = motor1.getCurrentPosition() / 537.7 * Math.PI * 3.78;
    double error = target - inches;
    double dt = timer.seconds();
    timer.reset();
    double change = (error - lastError) / dt;
    lastError = error;
    double power = kP * error + kD * change + kF * Math.signum(error);
    motor1.setPower(power);

    telemetry.addData("Target", target);
    telemetry.addData("Inches", "%.1f", inches);
    telemetry.addData("Error", "%.1f", error);
    telemetry.addData("Power", "%.2f", power);
    telemetry.update();
}
`;
const BLANK = 14;                                             // the empty line where the new if goes
const LINES = [
  line(["if (", "Only runs the part inside if this is true."], [Y, "How far the joystick is pushed up or down. Up is negative.", /gamepad1\.left_stick_y/], [" < -0.5", "Pushed up more than halfway.", /[<>]=?-?[\d.]+/], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], [X, "How far the joystick is pushed left or right. Right is positive.", /gamepad1\.left_stick_x/], [" > 0.5", "Pushed right more than halfway.", /[<>]=?-?[\d.]+/], [") {", ""]),
  line(["target", "Where it's trying to go."], [" = ", "Stores a new number in it."], ["48", "The new spot, in inches. One floor tile is 24.", /-?[\d.]+/], [END, ""]),
  ...pidf.lines.filter(l => !/^double (target|kP|kI|kD|kF) = /.test(l.code)),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", ""], ['"Target"', "The label. The graph draws this one too.", /"[^"]*"/], [", ", ""], ["target", "What to show.", /\w+/], [");", ""])
];

const runs = new Map();
/** Where the wheel is after the stick goes right, then up, then right again. Null if it doesn't run. */
export function heights(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 40) runs.clear();
  const program = build(telemetry.wrap(code)), push = (t, k, v) => [[t, {[k]: v}], [t + 0.3, {[k]: 0}]];
  const run = program.ok ? runHeadless(program, {scene: HEAVY, dur: 10, input: [...push(0.2, "left_stick_x", 1), ...push(3.4, "left_stick_y", -1), ...push(6.6, "left_stick_x", 1)]}) : null;
  const out = run && !run.error ? [3.3, 6.5, 9.7].map(t => run.at(t).m.motor1.pos * INCHES) : null;
  runs.set(code, out);
  return out;
}
const at = (n, goal) => Math.abs(n - goal) < 0.6;

/** The first step done: right takes it to 24. */
const SOLVED = (() => { const rows = START.split("\n"); rows[BLANK] = `    if (${X} > 0.5) {\n        target = 24;\n    }`; return rows.join("\n"); })();
const still = new Map();
/** Up to 48, then right back to 24. Where it ends up each time, and how many times the power flips between + and - once it's there. Null if it doesn't run. */
export function wobble(code) {
  if (still.has(code)) return still.get(code);
  if (still.size > 40) still.clear();
  const program = build(telemetry.wrap(code)), run = program.ok ? runHeadless(program, {scene: HEAVY, dur: 7, input: [[0.2, {[Y.split(".")[1]]: -1}], [0.5, {[Y.split(".")[1]]: 0}], [3.5, {[X.split(".")[1]]: 1}], [3.8, {[X.split(".")[1]]: 0}]]}) : null;
  let out = null;
  if (run && !run.error) {
    const flips = (a, b) => { let n = 0, last = 0; for (let t = a; t < b; t += 0.01) { const s = Math.sign(Math.round(run.at(t).m.motor1.p * 100)); if (s && last && s !== last) n++; if (s) last = s; } return n; };
    out = {up: run.at(3.3).m.motor1.pos * INCHES, back: run.at(6.9).m.motor1.pos * INCHES, flips: flips(2, 3.4) + flips(5.5, 7)};
  }
  still.set(code, out);
  return out;
}
const SET = /(motor1\s*\.\s*setPower\s*\(\s*power\s*\)\s*;)/;

const steps = [
  {
    title: "Pick a spot", start: START, row: BLANK, lines: LINES,
    text: "A robot goes to the same spots over and over: back to the start to pick something up, then out to score. With PIDF, the driver only picks the spot. The math drives it there and stops right on it, from anywhere. Push the joystick up and the flag moves to 48, 2 tiles out. Pull it down and it moves back to 0. Watch the wheel follow it. Then add a spot in the middle: when the joystick goes right, <code>target</code> should be 24.",
    coach(code) {
      const lines = plain(code).split("\n"), i = lines.findIndex(l => l.includes(X)), j = lines.findIndex(l => /\btarget\s*=\s*24\s*;/.test(l));
      const count = c => (plain(code).match(new RegExp("\\" + c, "g")) || []).length;
      if (i < 0) return lines[BLANK]?.trim() === "" ? [BLANK, `Type if (${X} > 0.5) {`] : null;
      if (j < 0) return [i, "Under it, type target = 24;"];
      return count("{") > count("}") ? [j, "Under it, type }"] : null;
    },
    point: (now, ok) => (ok || !plain(now.code).includes(X)) && Math.abs(now.stick) < 0.5 && Math.abs(now.up) < 0.5 && ["stick", ok ? "Push it up, down and right" : "Push it up and down"],
    done: now => { const h = !now.error && heights(now.code); return !!h && at(h[0], 24) && at(h[1], 48) && at(h[2], 24); },
    oops: now => {
      const h = !now.error && heights(now.code);
      if (!h || (plain(now.code).match(/\bif\s*\(/g) || []).length < 3) return "";
      if (!at(h[1], 48)) return at(h[0], 24) ? "Now up doesn't go to 48 anymore. Put <code>target = 24;</code> inside the new <code>if</code>, between its { and }." : "Up should still go to 48. Press Start over if you changed something else.";
      if (!at(h[0], 24)) return Math.abs(h[0]) < 0.6 ? `Going right doesn't do anything yet. Check the <code>if</code>: it should be <code>if (${X} > 0.5) {</code>` : `Going right takes it to ${h[0].toFixed(0)}. Make <code>target</code> 24 in there.`;
      return "";
    },
    end: "Push it right, then up, then right again. From the bottom or from the top, it stops right on 24, and you only wrote one line for it. That's why PIDF matters: the driver doesn't have to hold the joystick and stop it at the right spot. They pick a spot, and the math does the rest, the same way every time. Try other k numbers too. Each time you change the code, the wheel starts over at 0, so push the stick again. Watch the Power graph under it. With kP at 0.3, the math asks for more than 1 until the last few inches, and the motor can't go faster than 1, so it's full speed either way. kD is the dip below 0 right before the flag: that's it braking. kF is the little push that's left at the end. Try <code>kD</code> at 0, or <code>kP</code> at 1, and it goes past the flag and shakes back and forth, the way a badly tuned robot does."
  },
  {
    title: "It buzzes at the flag", start: SOLVED, fix: true, lines: LINES,
    text: "Push the stick up and let the wheel get to the flag. Then look at the Power graph: it never settles down. It keeps flipping between 0.1 and -0.1. Each time the wheel goes a hair past, kF pushes it back the other way. On a real robot you'd hear the motor buzz, and it gets hot. The fix is called a deadband: when it's close enough, stop pushing. " +
      "<code>Math.abs</code> gives back a number without its minus sign: <code>Math.abs(-0.3)</code> is 0.3, and <code>Math.abs(0.3)</code> is 0.3 too. So <code>Math.abs(error)</code> is how far the wheel is from the flag, whichever side it's on. Right before <code>motor1.setPower(power);</code>, make <code>power</code> 0 when that's less than 0.5.",
    coach(code) {
      const lines = plain(code).split("\n"), set = lines.findIndex(l => SET.test(l)), open = lines.findIndex(l => /\bif\s*\(\s*Math\.abs\s*\(\s*error\s*\)\s*<\s*[\d.]+\s*\)\s*\{/.test(l)), zero = lines.findIndex(l => /\bpower\s*=\s*0\s*;/.test(l));
      const count = c => (plain(code).match(new RegExp("\\" + c, "g")) || []).length;
      if (set < 0) return null;
      if (open < 0) return [set - 1, "Under it, type if (Math.abs(error) < 0.5) {"];
      if (zero < 0) return [open, "Under it, type power = 0;"];
      return count("{") > count("}") ? [zero, "Under it, type }"] : null;
    },
    point: (now, ok) => ok ? ["graph", "Flat at 0 now"] : Math.abs(now.stick) < 0.5 && Math.abs(now.up) < 0.5 && !/Math\.abs/.test(plain(now.code)) && ["stick", "Push it up"],
    done: now => { const w = !now.error && wobble(now.code); return !!w && at(w.up, 48) && at(w.back, 24) && w.flips === 0 && SET.test(plain(now.code)); },
    oops: now => {
      const w = !now.error && wobble(now.code), code = plain(now.code);
      if (!w || !/\bpower\s*=\s*0\s*;/.test(code)) return "";
      if (!at(w.up, 48) && !at(w.back, 24) && Math.abs(w.up) < 1) return "Now it doesn't move at all. Check the <code>if</code>: it should be <code>if (Math.abs(error) &lt; 0.5) {</code>";
      if (!at(w.back, 24) && w.back > 30 && !/Math\.abs/.test(code)) return "It doesn't go back to 24 anymore. On the way back, it's past the target, so <code>error</code> is negative, and a negative number is always less than 0.5. Use <code>Math.abs(error)</code>, so it's how far away, either way.";
      if (!at(w.up, 48) || !at(w.back, 24)) { const off = Math.abs(w.up - 48) > Math.abs(w.back - 24) ? [w.up, 48] : [w.back, 24]; return `It stops at ${off[0].toFixed(1)}, ${Math.abs(off[0] - off[1]).toFixed(1)} inches from the flag. That's too far to call close enough. Make it 0.5.`; }
      if (w.flips) { const lines = code.split("\n"), set = lines.findIndex(l => SET.test(l)), zero = lines.findIndex(l => /\bpower\s*=\s*0\s*;/.test(l)); return zero > set ? "It still buzzes. The <code>if</code> comes after <code>motor1.setPower(power);</code>, so the motor already got the power. Move it above that line." : "It still buzzes. Make the 0.5 a little bigger."; }
      return "";
    },
    end: "Now the Power graph goes flat at 0 once it gets there, and the wheel sits still. Push the stick around: it stops quietly at 0, 24 and 48. A bigger deadband stops sooner, farther from the flag. Try 3 and see. Teams pick it the same way they pick the k numbers: try it and watch."
  }
];

export default {...pidf, id: "presets", saved: "fbnf-presets", joystick: true, rerun: false, lines: LINES, steps, graph: () => NaN};
