// Why loops matter: without one, the program looks at the joystick once and never again.
import {line} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import motors, {wrap, SCENE} from "./variables.js";

const code = word => `${word} (opModeIsActive()) {\n    motor1.setPower(gamepad1.left_stick_x);\n}\n`;
const LINES = [
  line(["while (", "Runs the code between { and } again and again."], ["opModeIsActive()", "True until someone stops the program."], [") {", ""]),
  line(["if (", "Runs the code between { and } once."], ["opModeIsActive()", "True until someone stops the program."], [") {", ""])
];

let last = "", answer = [];
/** motor1's power when the joystick is let go, pushed right, then pushed left, all while the program is running */
function follow(text) {
  if (last === text) return answer;
  last = text;
  const program = build(wrap(text));
  if (!program.ok) return answer = [];
  const run = runHeadless(program, {scene: SCENE, dur: 0.4, input: [[0.1, {left_stick_x: 1}], [0.25, {left_stick_x: -1}]]});
  return answer = [0.08, 0.22, 0.38].map(t => run.at(t).m.motor1.p);
}
const follows = (text, much) => { const p = follow(text); return p.length === 3 && [0, much, -much].every((v, i) => Math.abs(p[i] - v) < 0.01); };

let pushed = false;                                          // have they tried the joystick yet?
const steps = [
  {
    title: "Drive with a joystick", start: code("if"),
    text: "This code should make the motor follow the joystick. Push the joystick and see. Nothing happens, because an <code>if</code> only looks at it once. Change <code>if</code> to <code>while</code> and try again.",
    point: (now, ok) => !ok && (!/setPower\s*\([^)]*left_stick_x/.test(now.code) ? [/\bsetPower\s*\(([^;\n]*)\)/, "Fix this"] : /\bwhile\b/.test(now.code) ? ["stick", "Now push this"] : pushed ? [/\b(if)\s*\(/, "Change this to while"] : ["stick", "Push this sideways"]),
    done: now => !now.error && Math.abs(now.stick) > 0.2 && Math.abs(now.power[0]) > 0.1 && follows(now.code, 1),
    holds: now => !now.error && follows(now.code, 1),
    oops: now => !now.error && (!/setPower\s*\([^)]*left_stick_x/.test(now.code) ? /stick_y/.test(now.code) ? "That one is for up and down. Use <code>left_stick_x</code> for sideways." : "The motor isn't using the joystick. Its power should be <code>gamepad1.left_stick_x</code>." : /\bwhile\b/.test(now.code) && !follows(now.code, 1) && "The motor should get exactly what the joystick says. Put just <code>gamepad1.left_stick_x</code> in the ( )."),
    end: "Now the motor follows the joystick. The <code>while</code> loop keeps looking at it for as long as the program is running."
  },
  {
    title: "Slow it down", start: code("while"),
    text: "A robot at full speed is hard to drive. Make the motor spin at half of what the joystick says. It's the same math you did with <code>power / 2</code>.",
    point: (now, ok) => ok ? ["stick", "Push it all the way"] : [/\bsetPower\s*\(([^;\n]*)\)/, "Change this"],
    done: now => !now.error && follows(now.code, 0.5),
    oops: now => !now.error && !follows(now.code, 1) && (!/\bwhile\b/.test(now.code) ? "Without the <code>while</code>, it stops looking at the joystick. Put it back." : !/left_stick_x/.test(now.code) ? "Now the motor doesn't listen to the joystick. Keep <code>gamepad1.left_stick_x</code> in there and do some math to it." : "Not quite half. When the joystick is all the way over, the power should be 0.5."),
    end: "That's why loops matter. Without one, your robot looks at the joystick once and then ignores you. To wire up a motor and drive it yourself, try the <a href=\"motor.html\">motor guide</a>."
  }
];

export default {
  ...motors, id: "joystick", saved: "fbnf-joystick", joystick: true, lines: LINES, steps, status: () => "",
  now(session, text) {
    const stick = session?.host.gamepad1.left_stick_x || 0;
    if (Math.abs(stick) > 0.5) pushed = true;
    return {...motors.now(session, text), stick};
  }
};
