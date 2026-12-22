// Why state machines matter: sleep stops the whole loop, so the robot can't drive while it waits. A state machine checks the clock instead.
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import joystick from "./joystick.js";
import {MOTORS, SCENE} from "./variables.js";
import {renamed} from "./methods.js";

const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
@TeleOp(name = "Shooter")
public class Shooter extends LinearOpMode {
${MOTORS.map(m => `DcMotor ${m};`).join(" ")}
public void runOpMode() { ${MOTORS.map(m => `${m} = hardwareMap.get(DcMotor.class, "${m}");`).join(" ")} waitForStart(); theOpMode(); while (opModeIsActive()) { idle(); } }
`;
const wrap = code => `${HEAD}${renamed(code)}\n}`;
const X = "gamepad1.left_stick_x";

const MACHINE = `void runOpMode() {
    Shot shot = Shot.ON;
    ElapsedTime timer = new ElapsedTime();

    while (opModeIsActive()) {
        motor1.setPower(${X});

        if (shot == Shot.ON) {
            motor2.setPower(1);
            if (timer.seconds() > 2) {
                shot = Shot.OFF;
                timer.reset();
            }
        } else if (shot == Shot.OFF) {
            motor2.setPower(0);

        }
    }
}

enum Shot { ON, OFF }
`;
const LINES = [
  line(["if (", "Only runs the part inside if this is true."], ["timer.seconds() > 2", "Has it been in this state for more than 2 seconds?", /timer\.seconds\(\)>[\d.]+/], [") {", ""]),
  line(["shot", "The state."], [" = ", "Stores what's on the right in the variable on the left."], ["Shot.ON", "The state to go to.", /Shot\.\w+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["timer", "The timer."], [".reset()", "Starts it back at 0, so it times the new state."], [END, "A semicolon. It goes at the end of the line."])
];

let last = "", answer = null;
/** [motor1, motor2] at 1, 3, 5 and 7 seconds, with the joystick pushed right from 2.5 seconds on. null if it doesn't run. */
export function probe(code) {
  if (last === code) return answer;
  last = code;
  const program = build(wrap(code));
  if (!program.ok) return answer = null;
  const run = runHeadless(program, {scene: SCENE, dur: 7.5, input: [[2.5, {[X.split(".")[1]]: 1}]]});
  return answer = run.error ? null : [1, 2.7, 3.5, 5, 7].map(t => MOTORS.map(m => run.at(t).m[m].p));
}
const near = (a, b) => Math.abs(a - b) < 0.02;
/** does the shooter go on, off, on, off, two seconds each? */
const shoots = p => !!p && [1, 0, 0, 1, 0].every((want, i) => near(p[i][1], want));
/** does motor1 follow the joystick right away, even while the shooter is off? */
const drives = p => !!p && near(p[0][0], 0) && near(p[1][0], 1) && near(p[2][0], 1);
const plain = code => code.replace(/\/\/.*/g, "");
const off = code => plain(code).split(/Shot\.OFF\s*\)\s*\{/)[1] || "";            // the OFF part, and anything after it

const steps = [
  {
    title: "Check the clock instead", start: MACHINE, two: true, lines: LINES, row: 15,
    text: "A shooter often runs for 2 seconds, then rests for 2. Here it's a state machine with the timer you just learned, so nothing waits and <code>motor1</code> always follows the joystick. When it's been ON for 2 seconds, it switches to OFF and <code>timer.reset()</code> starts the timer over. But the shooter never turns back on. In the <code>OFF</code> part, under <code>motor2.setPower(0);</code>, add <code>if (timer.seconds() &gt; 2) {</code>, then <code>shot = Shot.ON;</code>, then <code>timer.reset();</code>, then <code>}</code>.",
    point: (now, ok) => ok ? ["stick", "Push this while it shoots"] : !/Shot\.ON\s*;/.test(off(now.code)) && [/Shot\.OFF\)\s*\{\s*\n\s*(motor2\s*\.\s*setPower\s*\(\s*0\s*\)\s*;)/, "Add the rule under this"],
    done: now => { const p = !now.error && probe(now.code); return shoots(p) && drives(p) && !/\bsleep\s*\(/.test(plain(now.code)); },
    oops: now => {
      const p = !now.error && probe(now.code);
      if (!p || plain(now.code).trim() === plain(MACHINE).trim()) return "";
      if (/\bsleep\s*\(/.test(plain(now.code))) return "No <code>sleep</code> this time. That's what made the robot freeze. Let the clock do the waiting.";
      if (!drives(p)) return `<code>motor1</code> should still follow the joystick. Keep <code>motor1.setPower(${X});</code> at the top of the loop.`;
      if (/Shot\.ON\s*;/.test(off(now.code)) && !/timer\s*\.\s*reset\s*\(/.test(off(now.code))) return "It flickers, because the timer never starts over. Add <code>timer.reset();</code> after <code>shot = Shot.ON;</code>";
      return !shoots(p) && /Shot\.ON\s*;/.test(off(now.code)) && "It should be on for 2 seconds, then off for 2. Check that the rule says <code>timer.seconds() &gt; 2</code>.";
    },
    end: "The shooter goes on and off by itself, and the robot never stops listening to the joystick. Each time around the loop, the state machine just checks: what state am I in, and is it time to move on? That's why state machines matter. Real robots use them for everything that takes time, like shooting, lifting an arm, or a whole autonomous."
  }
];

export default {...joystick, id: "shooter", saved: "fbnf-shooter", wrap, headLines: HEAD.split("\n").length - 1, lines: LINES, steps, status: () => ""};
