// Why PIDF matters: the driver picks a height with the joystick, and PIDF gets the lift there and stops on it, from anywhere.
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
    telemetry.addData("Error", "%.1f", error);
    telemetry.update();
}
`;
const BLANK = 14;                                             // the empty line where the new if goes
const LINES = [
  line(["if (", "Only runs the part inside if this is true."], [Y, "How far the joystick is pushed up or down. Up is negative.", /gamepad1\.left_stick_y/], [" < -0.5", "Pushed up more than halfway.", /[<>]=?-?[\d.]+/], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], [X, "How far the joystick is pushed left or right. Right is positive.", /gamepad1\.left_stick_x/], [" > 0.5", "Pushed right more than halfway.", /[<>]=?-?[\d.]+/], [") {", ""]),
  line(["target", "Where it's trying to go."], [" = ", "Stores a new number in it."], ["48", "The new height, in inches.", /-?[\d.]+/], [END, ""]),
  ...pidf.lines.filter(l => !/^double (target|kP|kI|kD|kF) = /.test(l.code)),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", ""], ['"Target"', "The label. The graph draws this one too.", /"[^"]*"/], [", ", ""], ["target", "What to show.", /\w+/], [");", ""])
];

const runs = new Map();
/** Where the lift is after the stick goes right, then up, then right again. Null if it doesn't run. */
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

const steps = [
  {
    title: "Pick a height", start: START, row: BLANK, lines: LINES,
    text: "A lift has to go to the same heights over and over: all the way down to pick something up, then up high to score. With PIDF, the driver only picks the height. The math gets it there and stops right on it, from anywhere. Push the joystick up and it goes to 48. Pull it down and it goes back to 0. Watch the graph. Then add a height in the middle: when the joystick goes right, <code>target</code> should be 24.",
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
    end: "Push it right, then up, then right again. From the bottom or from the top, it stops right on 24, and you only wrote one line for it. That's why PIDF matters: the driver doesn't have to hold the joystick and stop it at the right spot. They pick a height, and the math does the rest, the same way every time."
  }
];

export default {...pidf, id: "presets", saved: "fbnf-presets", joystick: true, rerun: false, lines: LINES, steps, graph: () => NaN};
