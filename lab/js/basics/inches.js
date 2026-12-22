// Why calculations matter: the motor's ticks become inches, so the robot can drive a set distance with any wheel.
import telemetry, {UPDATE} from "./telemetry.js";
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import {SCENE} from "./variables.js";

const plain = code => code.replace(/\/\/.*/g, "");
const DRIVE = (goal, diameter = 3.78) => `double diameter = ${diameter};
motor1.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
motor1.setPower(0.5);

while (opModeIsActive()) {
    int ticks = motor1.getCurrentPosition();
    double inches = ticks / 537.7 * Math.PI * diameter;
    if (inches >= ${goal}) {
        motor1.setPower(0);
    }
    telemetry.addData("Ticks", ticks);
    telemetry.addData("Inches", "%.1f", inches);
    telemetry.update();
}
`;
const LINES = [
  line(["motor1", "The motor."], [".setZeroPowerBehavior(", "What the motor does when its power is 0."], ["DcMotor.ZeroPowerBehavior.BRAKE", "Stop fast, instead of coasting.", /DcMotor\.ZeroPowerBehavior\.\w+/], [");", ""]),
  line(["int ", "A whole number."], ["ticks", "The name of this variable."], [" = ", "Stores what's on the right in the variable on the left."], ["motor1.getCurrentPosition()", "How many ticks the motor has counted since the program started."], [END, "A semicolon. It goes at the end of the line."]),
  line(["double ", "A number that can have a decimal point."], ["inches", "The name of this variable."], [" = ", "Stores the answer in inches."], ["ticks / 537.7 * Math.PI * diameter", "Ticks to turns, then turns to inches, the same as the last lesson.", /ticks\/[\d.]+\*Math\.PI\*\w+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["if (", "Only runs the part inside if this is true."], ["inches >= 24", "Has it gone 24 inches or more yet?", /inches>=?[\d.]+/], [") {", ""]),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", "Gets one line ready to send."], ['"Inches"', "The label.", /"[^"]*"/], [", ", ""], ['"%.1f"', "Shows it with 1 digit after the decimal point."], [", ", ""], ["inches", "What to show."], [");", ""]),
  UPDATE
];

const runs = new Map();
/** where it ends up after 5 seconds: {inches, ticks, power}. null if it doesn't run or doesn't show them. */
export function ends(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 50) runs.clear();
  const program = build(telemetry.wrap(code)), run = program.ok ? runHeadless(program, {scene: SCENE, dur: 5}) : null;
  let out = null;
  if (run && !run.error) {
    const last = run.at(4.9), get = k => parseFloat(last.tele.find(i => i.k === k)?.v);
    out = {inches: get("Inches"), ticks: get("Ticks"), power: last.m.motor1.p, moving: Math.abs(run.at(4.9).m.motor1.v ?? 0)};
  }
  runs.set(code, out);
  return out;
}
const shows = e => !!e && Number.isFinite(e.inches) && Number.isFinite(e.ticks);
const stopsAt = (e, goal) => shows(e) && e.power === 0 && e.inches >= goal && e.inches < goal + 4;
const diameter = code => +plain(code).match(/\bdouble\s+diameter\s*=\s*(-?[\d.]+)/)?.[1];
const uses = code => /ticks\s*\/\s*537\.7\s*\*\s*Math\s*\.\s*PI\s*\*\s*diameter/.test(plain(code).replace(/\s+/g, " ")) || /getCurrentPosition/.test(plain(code)) && /Math\s*\.\s*PI/.test(plain(code));
/** what went wrong, said the same way on both steps */
function wrong(e, goal, code) {
  if (!e) return "";
  if (!shows(e)) return "Keep the telemetry lines, so the Driver Station shows how far it went.";
  if (!uses(code)) return "Keep the line that works out <code>inches</code> from <code>ticks</code>. That's the math that makes this work.";
  if (e.power !== 0) return "It never stops. Keep the <code>if</code> that sets the power to 0.";
  return e.inches < goal ? `It stopped at ${e.inches.toFixed(1)} inches. It should go ${goal}.` : e.inches >= goal + 4 ? `It went ${e.inches.toFixed(1)} inches. It should stop at ${goal}.` : "";
}

const steps = [
  {
    title: "Drive 2 tiles", start: DRIVE(24), noStick: true, lines: LINES,
    text: "Here's the same math on a real motor. <code>getCurrentPosition()</code> is how many ticks the motor has counted. The next line turns that into inches, the same way you did. Pretend a 3.78 inch wheel is on this motor. It drives until it's gone 24 inches, one floor tile, then stops. The <code>BRAKE</code> line makes it stop fast instead of coasting. Watch the Driver Station, then make it go 2 tiles: 48 inches.",
    point: (now, ok) => ok ? ["ds", "It stops here"] : [/\binches\s*>=?\s*([\d.]+)/, "Change this to 48"],
    done: now => !now.error && stopsAt(ends(now.code), 48) && diameter(now.code) === 3.78,
    oops: now => { const e = !now.error && ends(now.code); return !e || plain(now.code).trim() === plain(DRIVE(24)).trim() ? "" : diameter(now.code) !== 3.78 ? "Leave the wheel at 3.78 for now." : wrong(e, 48, now.code); },
    end: "It stopped once it got to 48 inches. A robot can't see the floor, so this is how it knows how far it's gone: count ticks, then do the math. Look at the last number, though. It went a little past 48, because even with <code>BRAKE</code>, a motor can't stop the instant you set it to 0."
  },
  {
    title: "A bigger wheel", start: DRIVE(48), noStick: true, lines: LINES,
    text: "Your team switches to goBILDA's 104 mm mecanum wheels, which are 4.09 inches across. Watch the Ticks on the Driver Station first. Then change <code>diameter</code> to 4.09, and watch the Ticks again.",
    point: (now, ok) => ok ? ["ds", "Fewer ticks, same inches"] : [/\bdouble\s+diameter\s*=\s*(-?[\d.]+)/, "Change this to 4.09"],
    done: now => { const e = !now.error && ends(now.code), before = ends(DRIVE(48)); return diameter(now.code) === 4.09 && stopsAt(e, 48) && e.ticks < before.ticks; },
    oops: now => { const e = !now.error && ends(now.code); return !e || plain(now.code).trim() === plain(DRIVE(48)).trim() ? "" : !/inches\s*>=?\s*48\b/.test(plain(now.code)) ? "Leave it at 48 inches, so you can compare." : diameter(now.code) !== 4.09 ? wrong(e, 48, now.code) || "The mecanum wheel is 4.09 inches across." : wrong(e, 48, now.code); },
    end: "It still stops at 48 inches, but the motor turned fewer ticks, because a bigger wheel goes farther each turn. You changed one number and the math worked out the rest. Without it, you'd have to guess a new number of ticks for every wheel, every distance, and every robot. That's why calculations matter. And next, PIDF uses more math to slow down before the target, so it stops right on it."
  }
];

export default {...telemetry, id: "inches", saved: "fbnf-inches", lines: LINES, steps, status: () => ""};
