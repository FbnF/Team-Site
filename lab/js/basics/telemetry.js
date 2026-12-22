// Telemetry: showing what's in a variable on the Driver Station while the robot runs.
import {line} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import motors, {wrap, SCENE} from "./variables.js";
import joystick from "./joystick.js";

const SEND = "telemetry.update();", X = "gamepad1.left_stick_x";
const show = (label, what) => line(["telemetry", "Sends things to the Driver Station."], [".addData(", "Gets one line ready to send."], [`"${label}"`, "The label. It can say anything you want.", /"[^"]*"/], [", ", ""], [what, "What to show next to the label.", /[\w.]+/], [");", ""]);
export const UPDATE = line(["telemetry", "Sends things to the Driver Station."], [".update()", "Sends every line you got ready."], [";", "A semicolon. It goes at the end of the line."]);
export const lines = (label, what) => [show(label, what), UPDATE, ...joystick.lines, ...motors.lines];

const plain = code => code.replace(/\/\/.*/g, "");
export const has = (code, what) => new RegExp(`telemetry\\s*\\.\\s*${what}\\s*\\(`).test(plain(code));
const near = (a, b) => Math.abs(a - b) < 0.01;

let last = "", answer = null;
/** What motor1 gets and what's on the Driver Station with the stick let go, all the way one way, then all the way the other. Null if it doesn't run. */
export function probe(code, stick = "left_stick_x") {
  if (last === code + stick) return answer;
  last = code + stick;
  const program = build(wrap(code));
  if (!program.ok) return answer = null;
  const run = runHeadless(program, {scene: SCENE, dur: 0.4, input: [[0.1, {[stick]: 1}], [0.25, {[stick]: -1}]]});
  return answer = run.error ? null : [0.08, 0.22, 0.38].map(t => { const at = run.at(t); return {power: at.m.motor1.p, screen: at.tele.map(i => parseFloat(i.v))}; });
}
/** is something on the screen `much` times the stick, wherever the stick is? */
export const shows = (p, much) => !!p && [0, 1, -1].every((s, i) => p[i].screen.some(n => near(n, s * much)));
const drives = (p, much) => !!p && [0, 1, -1].every((s, i) => near(p[i].power, s * much));
const first = now => now.error ? null : probe(now.code)?.[0];
const gone = p => p && p.power === 0 && "The motor isn't spinning now. Give it a <code>power</code> between 0 and 1.";
const inLoop = code => plain(code).match(/\bwhile\b[^{]*\{([^]*)\}/)?.[1] || "";

const SPIN = "double power = 0.5;\nmotor1.setPower(power);\n", ADD = 'telemetry.addData("Power", power);\n', POWER = /\bdouble\s+power\s*=\s*(-?[\d.]+)/;
const clip = n => Math.max(-1, Math.min(1, n)), right = p => !!p && p.power !== 0 && p.screen.some(n => near(clip(n), p.power));
const TYPED = /addData\s*\(\s*"[^"]*"\s*,\s*-?[\d.]+\s*\)/;      // a number they typed, not a variable

const steps = [
  {
    title: "Make the robot talk", noStick: true, start: SPIN + ADD + SEND + "\n", lines: lines("Power", "power"),
    text: "A robot doesn't have a screen, so you can't see what's in your variables. Telemetry sends them to the Driver Station, the one you hold while you drive. <code>addData</code> takes a label and what to show next to it. Change the 0.5 and watch the Driver Station.",
    point: (now, ok) => !ok && [POWER, "Change this number"],
    done: now => { const p = first(now); return right(p) && !near(p.power, 0.5) && !TYPED.test(now.code); },
    oops: now => { const p = first(now); return !!p && (!has(now.code, "addData") || !has(now.code, "update") ? "The Driver Station needs both telemetry lines. Press Start over to get them back." : TYPED.test(now.code) ? "Now it shows the number you typed, even when <code>power</code> is something else. Put <code>power</code> back after the comma." : gone(p)); },
    end: "The part in quotes is only a label, so it can say anything. The part after the comma is the variable. You never have to guess what's in it, because the robot tells you."
  },
  {
    title: "Nothing shows up", noStick: true, start: SPIN + ADD, row: 2, lines: lines("Power", "power"),
    text: "The motor spins, but the Driver Station is empty. <code>addData</code> only gets the line ready. It doesn't send it. <code>telemetry.update();</code> sends it. Add that on the last line.",
    point: (now, ok) => !ok && !has(now.code, "update") && [/(telemetry\s*\.\s*addData\s*\([^;\n]*;)/, "Type telemetry.update(); under this"],
    done: now => right(first(now)) && !TYPED.test(now.code),
    oops: now => { const p = first(now); return !!p && (!has(now.code, "addData") ? "There's nothing to send now. Put back <code>telemetry.addData(\"Power\", power);</code>" : TYPED.test(now.code) ? "That's a number you typed. Put <code>power</code> after the comma, so it shows what's in the variable." : has(now.code, "update") && !p.screen.length ? "<code>update</code> has to come after <code>addData</code>. It can only send what's already there." : gone(p)); },
    end: "Everyone forgets that line sometimes. If your Driver Station is empty, check for <code>telemetry.update();</code> first."
  },
  {
    title: "It's stuck at 0.0", start: `telemetry.addData("Stick", ${X});\n${SEND}\n\nwhile (opModeIsActive()) {\n    motor1.setPower(${X});\n}\n`, row: 4, lines: lines("Stick", X),
    text: "Push the joystick. The motor follows it, but the Driver Station still says 0.0. The telemetry lines are above the loop, so they only ran once, before you touched it. Move both of them inside the loop.",
    point: (now, ok) => ok ? Math.abs(now.stick) < 0.5 && ["stick", "Push it and watch the screen"] : !has(inLoop(now.code), "addData") && !has(inLoop(now.code), "update") && [/(motor1\s*\.\s*setPower\s*\([^;\n]*;)/, "Put both telemetry lines under this"],
    done: now => { const p = !now.error && probe(now.code); return shows(p, 1) && drives(p, 1); },
    oops: now => {
      const p = !now.error && probe(now.code), body = inLoop(now.code);
      if (!p || shows(p, 1) && drives(p, 1)) return "";
      if (!body) return "The loop is gone. Press Start over to get it back.";
      if (!drives(p, 1)) return `The motor should still follow the joystick. Keep <code>motor1.setPower(${X});</code> in the loop.`;
      const add = has(body, "addData"), send = has(body, "update");
      return add && !send ? "<code>addData</code> is in the loop now, but nothing sends it. Move <code>telemetry.update();</code> in there too." : send && !add ? "<code>update</code> is in the loop now, but there's nothing new to send. Move <code>addData</code> in there too, above it." : add && send ? `Both lines are in the loop, but the screen isn't showing the joystick. It should be <code>telemetry.addData("Stick", ${X});</code> and then <code>telemetry.update();</code>` : !has(now.code, "addData") && "Now the telemetry lines are gone. Write them inside the loop.";
    },
    end: "Now it sends a new number every time around the loop, so what you see is what's happening right now. If a number on your Driver Station never changes, check if it's inside the loop."
  },
  {
    title: "Your turn", start: `while (opModeIsActive()) {\n    double power = ${X} / 2;\n    motor1.setPower(power);\n\n    telemetry.addData("Stick", ${X});\n    ${SEND}\n}\n`, row: 4, lines: lines("Power", "power"),
    text: "This robot drives at half speed. The Driver Station shows the joystick, but not what the motor gets. Add one more line that shows <code>power</code>, so you can see both.",
    point: (now, ok) => ok ? Math.abs(now.stick) < 0.5 && ["stick", "Push it all the way"] : (plain(now.code).match(/addData/g) || []).length === 1 && [/(telemetry\s*\.\s*addData\s*\([^;\n]*;)/, "Write another one under this"],
    done: now => { const p = !now.error && probe(now.code); return shows(p, 1) && shows(p, 0.5) && drives(p, 0.5); },
    oops: now => {
      const p = !now.error && probe(now.code), n = (plain(now.code).match(/addData/g) || []).length, sends = (plain(now.code).match(/telemetry\s*\.\s*update/g) || []).length;
      if (!p) return "";
      if (!drives(p, 0.5)) return "The motor should still go at half of the joystick. Leave the first 3 lines how they were.";
      if (!sends) return "Nothing sends it now. Put back <code>telemetry.update();</code> at the end.";
      if (sends > 1) return "Each <code>update</code> wipes the screen and starts over, so you only see one line at a time. Use one <code>telemetry.update();</code> after both lines.";
      if (n > 1 && !shows(p, 0.5)) return "You have another line, but it isn't showing <code>power</code>. That goes after the comma, without quotes.";
      return !shows(p, 1) && "You need to see both. Keep the line that shows the joystick, and add another one for <code>power</code>.";
    },
    end: "Push it all the way. The joystick says 1.0 and the motor gets 0.5, just like your code says. You can show as many lines as you want. Next, see why telemetry matters."
  }
];

export default {
  ...motors, id: "telemetry", saved: "fbnf-telemetry", joystick: true, telemetry: true, lines: lines("Power", "power"), steps,
  now(session, text) { const pad = session?.host.gamepad1; return {...motors.now(session, text), stick: pad?.left_stick_x || 0, up: -(pad?.left_stick_y || 0)}; }
};
