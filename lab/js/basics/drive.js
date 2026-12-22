// Why methods matter: two motors that always have to do the same thing.
import {line, END, NUMBER} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import motors, {MOTORS, SCENE} from "./variables.js";
import {renamed} from "./methods.js";

const CODE = `void runOpMode() {
    drive(0.5);
    sleep(2000);
    drive(0);
}

void drive(double power) {
    motor1.setPower(power);
    motor2.setPower(power);
}
`;
const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
@TeleOp(name = "Drive")
public class Drive extends LinearOpMode {
${MOTORS.map(m => `DcMotor ${m};`).join(" ")}
public void runOpMode() { ${MOTORS.map(m => `${m} = hardwareMap.get(DcMotor.class, "${m}");`).join(" ")} waitForStart(); theOpMode(); while (opModeIsActive()) { idle(); } }
`;
const wrap = code => `${HEAD}${renamed(code)}\n}`;
const LINES = [
  line(["drive", "Runs the drive method."], ["(0.5)", "The power to give both motors, from -1 to 1.", /\(-?[\d.]+\)/], [END, "A semicolon. It goes at the end of the line."]),
  line(["sleep(", "Waits before the next line. The motors keep doing what they were doing."], ["2000", s => `${+s / 1000} seconds. There are 1000 milliseconds in a second.`, NUMBER], [");", ""]),
  line(["void ", "This method doesn't give anything back."], ["drive", "The name of the method."], ["(double power)", "It needs a number, and it calls that number power."], [" {", ""]),
  ...MOTORS.map((m, i) => line([m, `The ${i ? "second" : "first"} motor.`], [".setPower(", "Sets how fast the motor spins, from -1 to 1."], ["power", "The number drive was given.", /-?\w+/], [");", ""]))
];

let last = "", answer = null;
/** [[motor1, motor2] while it drives, and the same after the sleep], or null if it doesn't run */
function powers(code) {
  if (last === code) return answer;
  last = code;
  const built = build(wrap(code)), wait = Math.min(6, (+code.match(/\bsleep\s*\(\s*(\d+)/)?.[1] || 0) / 1000);
  if (!built.ok) return answer = null;
  const run = runHeadless(built, {scene: SCENE, dur: wait + 0.4});
  return answer = run.error ? null : [wait / 2, wait + 0.2].map(t => MOTORS.map(m => run.at(t).m[m].p));
}
const near = (a, b) => Math.abs(a - b) < 0.005, calls = code => [...code.matchAll(/\bdrive\s*\(\s*-?[\d.]+\s*\)\s*;/g)].length;
const SECOND = /\bdrive\s*\([^;]*;[^}]*?\bdrive\s*\(\s*(-?[\d.]+)/, OTHER = /\bmotor2\s*\.\s*setPower\s*\(([^;\n]*)\)/;
const broken = now => !now.error && (calls(now.code) < 2 ? "Keep both <code>drive</code> lines inside <code>runOpMode</code>. The first one goes, and the second one runs after the <code>sleep</code>."
  : !/\bsleep\s*\(\s*[1-9]/.test(now.code) && "Without the <code>sleep</code>, the second <code>drive</code> runs right away and you never see the first one. Put back <code>sleep(2000);</code>");

const steps = [
  {
    title: "One line for both motors", start: CODE, two: true,
    text: "A robot needs both sides to drive together. The <code>drive</code> method sets both motors, so you only write one line each time. <code>sleep(2000)</code> waits 2 seconds, so this drives for 2 seconds and then stops. Make it back up instead of stopping.",
    point: (now, ok) => !ok && !broken(now) && [SECOND, "Change this to -0.5"],
    done: now => { const p = !now.error && !broken(now) && powers(now.code); return !!p && p[0].every(v => v > 0) && p[1].every(v => v < 0) && near(...p[0]) && near(...p[1]); },
    oops: now => {
      const p = !now.error && !broken(now) && powers(now.code);
      return broken(now) || !!p && (!near(...p[0]) || !near(...p[1]) ? "The motors aren't doing the same thing anymore. Both lines in the method should use <code>power</code>." : p[0][0] <= 0 ? "The first <code>drive</code> should go forward, so give it a number more than 0." : p[1][0] > 0 && "It's still going forward after the 2 seconds. A minus sign makes it go backward.");
    },
    end: "It drives forward, then backs up. If you hadn't made a method, you'd have to write both motor lines every time you want the robot to do something."
  },
  {
    title: "Fix it once", start: CODE.replace("drive(0);", "drive(-0.5);"), two: true,
    text: "On a real robot, the motors on each side face opposite ways. So if both get the same power, the robot spins in a circle. Put a <code>-</code> in front of <code>power</code> for <code>motor2</code>, so it always turns the other way.",
    point: (now, ok) => !ok && !broken(now) && [OTHER, "Change this to -power"],
    done: now => { const p = !now.error && !broken(now) && powers(now.code); return !!p && p.every(([a, b]) => !near(a, 0) && near(a, -b)) && !near(p[0][0], p[1][0]) && /\bmotor1\s*\.\s*setPower\s*\(\s*power\s*\)/.test(now.code); },
    oops: now => {
      const p = !now.error && !broken(now) && powers(now.code);
      if (broken(now) || !p) return broken(now);
      if (!/\bmotor1\s*\.\s*setPower\s*\(\s*power\s*\)/.test(now.code)) return "Leave <code>motor1</code> how it was: <code>motor1.setPower(power);</code> Only <code>motor2</code> should change.";
      return near(p[0][0], p[1][0]) ? "Both <code>drive</code> lines have the same number now. Make the first one 0.5 and the second one -0.5, so you can see it work for both." : !p.every(([a, b]) => near(a, b)) && "Not quite. <code>motor2</code> should always be the exact opposite of <code>motor1</code>. Use <code>-power</code>.";
    },
    end: "You fixed it in one place, and now it's right every time you call <code>drive</code>. That's why methods matter. A robot program might drive 50 times, and you don't want to fix 50 lines."
  }
];

export default {
  ...motors, id: "drive", saved: "fbnf-drive", rerun: true, paced: true, wrap, headLines: HEAD.split("\n").length - 1, lines: LINES, steps,
  status(code) {
    const n = [...code.matchAll(/\bdrive\s*\(\s*(-?[\d.]+)\s*\)/g)].map(m => +m[1]).find(n => Math.abs(n) > 1);
    return n ? `You gave drive ${n}, but a motor can't go past ${n > 0 ? 1 : -1}.` : "";
  }
};
