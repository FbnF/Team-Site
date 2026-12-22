// PIDF: the motor slows down by itself as it gets close, one part of the math at a time. Pretend it drives a whole robot, so it's heavy.
import telemetry, {UPDATE} from "./telemetry.js";
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import {SCENE} from "./variables.js";
import {TPR} from "../sim.js";

/** a motor with a robot on it: slow to speed up and slow down, and it needs 0.1 power to start moving at all */
export const HEAVY = {...SCENE, motor: {tau: 0.4, ks: 0.1, lag: 0.05}};      // heavy, and its commands land 0.05 s late, like a real robot's
const INCHES = Math.PI * 3.78 / TPR;
const plain = code => code.replace(/\/\/.*/g, "");
const value = (code, name) => { const m = plain(code).match(new RegExp(`\\bdouble\\s+${name}\\s*=\\s*(-?[\\d.]+)\\s*;`)); return m ? +m[1] : NaN; };
const set = (code, name, n) => code.replace(new RegExp(`(\\bdouble\\s+${name}\\s*=\\s*)-?[\\d.]+(\\s*;)`), `$1${n}$2`);
export const target = code => value(code, "target");

const POWER = {P: "kP * error", I: "kI * sum", D: "kD * change", F: "kF * Math.signum(error)"};
/** The program, with only the parts in `k` (like {kP: 0.3, kF: 0.1}). power: what goes after "double power =" instead of the math. */
export function pidf(k, goal = 48, power) {
  const has = n => `k${n}` in k, math = power ?? Object.keys(POWER).filter(has).map(n => POWER[n]).join(" + ");
  return `double target = ${goal};
${Object.entries(k).map(([n, v]) => `double ${n} = ${v};`).join("\n")}
${has("D") ? `double lastError = target;\n${has("I") ? "double sum = 0;\n" : ""}ElapsedTime timer = new ElapsedTime();\n` : ""}
while (opModeIsActive()) {
    double inches = motor1.getCurrentPosition() / 537.7 * Math.PI * 3.78;
    double error = target - inches;
${has("D") ? `    double dt = timer.seconds();
    timer.reset();
${has("I") ? "    sum = sum + error * dt;\n" : ""}    double change = (error - lastError) / dt;
    lastError = error;
` : ""}    double power = ${math};
    motor1.setPower(power);

    telemetry.addData("Inches", "%.1f", inches);
    telemetry.addData("Error", "%.1f", error);
    telemetry.addData("Power", "%.2f", power);
    telemetry.update();
}
`;
}

const k = (name, say) => line(["double ", "A number that can have a decimal point."], [name, say], [" = ", ""], ["0.3", "Try other numbers here.", /-?[\d.]+/], [END, ""]);
const LINES = [
  line(["double ", "A number that can have a decimal point."], ["target", "Where it's trying to go, in inches."], [" = ", ""], ["48", "In inches. One floor tile is 24.", /-?[\d.]+/], [END, ""]),
  k("kP", "P, for proportional. How hard it pushes for each inch it still has to go."),
  k("kI", "I, for integral. How hard it pushes for the error it has added up."),
  k("kD", "D, for derivative. How hard it brakes when the error shrinks fast."),
  k("kF", "F, for feedforward. Power you already know it needs."),
  line(["double ", ""], ["lastError", "The error from the last time around the loop."], [" = ", ""], ["target", "Before it starts, the error is the whole distance."], [END, ""]),
  line(["double ", ""], ["sum", "All the error added up. It starts at 0."], [" = 0", ""], [END, ""]),
  line(["ElapsedTime timer = new ElapsedTime()", "A timer, like the one in the Timers lesson."], [END, ""]),
  line(["double ", ""], ["inches", "How far it's gone. The same math as the Calculations lesson."], [" = ", ""], ["motor1.getCurrentPosition() / 537.7 * Math.PI * 3.78", "Ticks to turns, then turns to inches.", /motor1\.getCurrentPosition\(\)[^;]*/], [END, ""]),
  line(["double ", ""], ["error", "How far it still has to go. It's negative if it went past."], [" = ", ""], ["target - inches", "Where it wants to be, minus where it is.", /[^;]+/], [END, ""]),
  line(["double ", ""], ["dt", "How long since the last time around the loop, in seconds. About 0.01."], [" = ", ""], ["timer.seconds()", ""], [END, ""]),
  line(["timer", ""], [".reset()", "Starts the timer over, so next time it only counts one loop."], [END, ""]),
  line(["sum = sum + error * dt", "Adds this loop's error to the pile.", /sum=[^;]+/], [END, ""]),
  line(["double ", ""], ["change", "How fast the error is changing, in inches a second. Negative when it's getting closer."], [" = ", ""], ["(error - lastError) / dt", "How much it changed, divided by how long that took.", /[^;]+/], [END, ""]),
  line(["lastError = error", "Remembers this error for next time around."], [END, ""]),
  line(["double ", ""], ["power", "How hard to push this time around the loop."], [" = ", ""], ["kP * error", "The PIDF math. Each part is a k number times something.", /[^;]+/], [END, ""]),
  line(["Math.signum(error)", "1 if error is positive, -1 if it's negative, 0 if it's exactly 0."]),
  line(["motor1", ""], [".setPower(", "Anything over 1 is the same as 1."], ["power", ""], [");", ""]),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", ""], ['"Inches"', "The label. The graph draws this one too.", /"Inches"/], [", ", ""], ['"%.1f"', "Shows it with 1 digit after the decimal point.", /"%\.1f"/], [", ", ""], ["inches", "How far the motor has gone.", /\w+/], [");", ""]),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", ""], ['"Power"', "The label.", /"[^"]*"/], [", ", ""], ['"%.2f"', "Shows it with 2 digits after the decimal point.", /"%\.\df"/], [", ", ""], ["power", "What to show.", /\w+/], [");", ""]),
  UPDATE
];

const runs = new Map();
/** How motor1 moves for 6 seconds: where it is every 0.05 s, the farthest it got, where it ends, and if it's still there. Null if it doesn't run. */
export function motion(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 60) runs.clear();
  const program = build(telemetry.wrap(code)), run = program.ok ? runHeadless(program, {scene: HEAVY, dur: 6}) : null;
  let out = null;
  if (run && !run.error) {
    const at = [];
    for (let t = 0; t <= 6.001; t += 0.05) at.push(run.at(t).m.motor1.pos * INCHES);
    const goal = target(code), last = at.slice(-21), end = at[at.length - 1];
    let settle = 0;
    if (Number.isFinite(goal)) { for (let i = at.length - 1; i >= 0 && Math.abs(at[i] - goal) < 0.5; i--) settle = i * 0.05; }
    out = {at, max: Math.max(...at), min: Math.min(...at), end, still: Math.max(...last) - Math.min(...last) < 0.2, settle: Number.isFinite(goal) && Math.abs(end - goal) < 0.5 ? settle : Infinity};
  }
  runs.set(code, out);
  return out;
}
const near = (a, b, by = 0.0001) => Math.abs(a - b) < by;
const on = (m, goal) => !!m && m.still && Math.abs(m.end - goal) < 0.5;
const n2 = n => +n.toFixed(2);
/** Does the motor do something different when `name` is `n`? That means the power line really uses it. */
const uses = (code, name, n) => { const a = motion(code), b = motion(set(code, name, n)); return !!a && !!b && Math.abs(a.max - b.max) + Math.abs(a.end - b.end) > 0.05; };
/** said the same way on every step, when the code runs but something else broke */
function broken(code, m) {
  if (!m) return "";
  if (!/setPower\s*\(\s*power\s*\)/.test(plain(code))) return "The motor needs <code>motor1.setPower(power);</code> in the loop.";
  if (Math.abs(m.max) < 0.5 && Math.abs(m.min) < 0.5) return "The motor isn't moving. Press Start over if you changed something else.";
  return "";
}
const TARGET = /\bdouble\s+target\s*=\s*(-?[\d.]+)/, K = name => new RegExp(`\\bdouble\\s+${name}\\s*=\\s*(-?[\\d.]+)`);

const steps = [
  {
    title: "Slow down as you get close", start: pidf({kP: 0.03}), noStick: true, lines: LINES,
    text: "Last time, the motor went at 0.5 the whole way, then stopped hard, so it went past. Now motor1 turns a wheel on the floor tiles, and the flag is where it should stop. <code>target</code> is the flag, 48 inches away, and <code>inches</code> is where the wheel is. Pretend the wheel is on a whole robot. A robot is heavy, so it takes a while to speed up and slow down. This code slows down by itself. <code>error</code> is how far it still has to go: the gap between the wheel and the flag. The power is <code>kP * error</code>:" +
      "<span class=\"math\"><span>48 inches left</span><b>0.03 × 48 = 1.44</b><span>full speed</span><span>20 inches left</span><b>0.03 × 20 = 0.6</b><span>slower</span><span>5 inches left</span><b>0.03 × 5 = 0.15</b><span>slow</span></span>" +
      "Watch the wheel roll to the flag. The graph draws the same thing over time: the green line is where the wheel is, and the red line is the flag. Then change <code>target</code> to 24.",
    point: (now, ok) => ok ? ["road", "Watch it slow down"] : [TARGET, "Change this to 24"],
    done: now => { const m = !now.error && motion(now.code); return target(now.code) === 24 && near(value(now.code, "kP"), 0.03) && !!m && Math.abs(m.end - 24) < 1.5; },
    oops: now => {
      const m = !now.error && motion(now.code);
      if (!m) return "";
      if (!near(value(now.code, "kP"), 0.03)) return "Leave <code>kP</code> at 0.03 for now.";
      return broken(now.code, m) || (target(now.code) === 24 ? "It should end up near 24. Press Start over if you changed something else." : target(now.code) !== 48 && "Make <code>target</code> 24.");
    },
    end: "Look at Power on the Driver Station. It shrinks with the error, so the motor slows down by itself. You never wrote \"slow down\". The math does it. That's P, the first part of PIDF. But look closely: it didn't end up exactly on 24. That's next."
  },
  {
    title: "It stops short", start: pidf({kP: 0.02, kF: 0}), noStick: true, lines: LINES,
    text: "Someone made <code>kP</code> smaller, 0.02, to be gentle. Watch it stop about 2 inches short. Power on the Driver Station is 0.05, because 0.02 × 2.3 = 0.046. This robot needs at least 0.1 just to start moving, so it's stuck. That's what F is for. F is power you already know it needs. <code>Math.signum(error)</code> is 1 when it still has to go forward and -1 when it went past, so <code>kF * Math.signum(error)</code> is always a little push the right way. Change <code>kF</code> to 0.1.",
    point: (now, ok) => ok ? ["road", "Now it gets there"] : [K("kF"), "Change this to 0.1"],
    done: now => { const m = !now.error && motion(now.code); return near(value(now.code, "kP"), 0.02) && value(now.code, "kF") > 0 && on(m, target(now.code)); },
    oops: now => {
      const m = !now.error && motion(now.code), kF = value(now.code, "kF");
      if (!m || kF === 0) return "";
      if (!near(value(now.code, "kP"), 0.02)) return "Leave <code>kP</code> at 0.02 for now.";
      if (broken(now.code, m)) return broken(now.code, m);
      if (!(kF > 0)) return "A negative <code>kF</code> pushes the wrong way. Make it 0.1.";
      if (!m.still) return "Now it never sits still. <code>kF</code> is so big it keeps pushing past and back. Try 0.1.";
      return m.end < target(now.code) ? `It still stops short, at ${m.end.toFixed(1)}. The push has to be enough to get it moving: 0.1 or more.` : `It stops at ${m.end.toFixed(1)}, past the target. Try 0.1.`;
    },
    end: "Now it gets there. Near the end, power is 0.02 × error + 0.1, so it's always just over 0.1, enough to keep moving. On the Power graph, it never fades to 0: there's always about 0.1 left, pushing it the right way. On a lift or an arm, kF is what holds it up against gravity. But it's slow. It takes about 3 seconds."
  },
  {
    title: "Faster, but it goes past", start: pidf({kP: 0.02, kF: 0.1}), noStick: true, lines: LINES,
    text: "To make it faster, push harder for each inch it has to go. Change <code>kP</code> to 0.3 and watch the wheel.",
    point: (now, ok) => ok ? ["road", "It goes past, then back"] : [K("kP"), "Change this to 0.3"],
    done: now => { const m = !now.error && motion(now.code); return value(now.code, "kP") >= 0.1 && near(value(now.code, "kF"), 0.1) && !!m && m.max > target(now.code) + 1.5; },
    oops: now => {
      const m = !now.error && motion(now.code), kP = value(now.code, "kP");
      if (!m || near(kP, 0.02)) return "";
      if (!near(value(now.code, "kF"), 0.1)) return "Leave <code>kF</code> at 0.1.";
      return broken(now.code, m) || !(kP >= 0.1) && "Make <code>kP</code> bigger, like 0.3.";
    },
    end: now => { const kP = value(now.code, "kP"); return `It's faster, but now it goes past, comes back, goes past again, and keeps shaking around the flag. Here's why. Power is ${kP} × error, and anything over 1 is just full speed. ${kP} × ${n2(1 / kP)} = 1, so it goes full speed until it's only ${n2(1 / kP)} inches away. A heavy robot going that fast can't stop in ${n2(1 / kP)} inches. It needs to start braking before it gets there. And a real motor gets each new power a little late, so every time it turns around, it's already gone past again.`; }
  },
  {
    title: "Brake before you get there", start: pidf({kP: 0.3, kD: 0, kF: 0.1}), noStick: true, lines: LINES, row: 10,
    text: "That's D. <code>dt</code> is how long the last loop took, around 0.01 seconds. <code>change</code> is how much the error changed, divided by <code>dt</code>, so it's how many inches a second it's closing in. When it rushes toward the target, the error shrinks fast and <code>change</code> is a big negative number. So <code>kD * change</code> pushes back, like a brake. The faster it goes, the harder it brakes. Change <code>kD</code> to 0.06.",
    point: (now, ok) => ok ? ["road", "It stops right on it"] : [K("kD"), "Change this to 0.06"],
    done: now => { const m = !now.error && motion(now.code); return near(value(now.code, "kP"), 0.3) && near(value(now.code, "kF"), 0.1) && value(now.code, "kD") > 0 && on(m, target(now.code)) && m.max < target(now.code) + 0.6 && m.settle < 3; },
    oops: now => {
      const m = !now.error && motion(now.code), kD = value(now.code, "kD"), goal = target(now.code);
      if (!m || kD === 0) return "";
      if (!near(value(now.code, "kP"), 0.3) || !near(value(now.code, "kF"), 0.1)) return "Leave <code>kP</code> at 0.3 and <code>kF</code> at 0.1.";
      if (broken(now.code, m)) return broken(now.code, m);
      if (!(kD > 0)) return "A negative <code>kD</code> speeds it up instead of braking. Make it 0.06.";
      if (m.max >= goal + 0.6) return `It still goes ${(m.max - goal).toFixed(1)} inches past. Make <code>kD</code> a little bigger.`;
      return m.settle >= 3 || !on(m, goal) ? "It brakes so hard that it crawls the rest of the way. Make <code>kD</code> smaller." : "";
    },
    end: "It stops right on it. Here's the math about 10 inches away, closing in at about 58 inches a second: P is 0.3 × 10 = 3, D is 0.06 × -58 = -3.5, and F is 0.1. Add them up: 3 - 3.5 + 0.1 = -0.4. That's negative, so it's already braking before it gets there. You can see it on the Power graph: it drops below 0 before the wheel gets to the flag."
  },
  {
    title: "Adding it up", start: pidf({kP: 0.3, kI: 0, kD: 0.06, kF: 0}), noStick: true, lines: LINES, row: 13,
    text: "F only works if you know how much push it needs. I figures that out by itself. Every time around the loop, <code>sum</code> adds up the error times <code>dt</code>. If the robot is stuck short, <code>sum</code> keeps growing, so <code>kI * sum</code> keeps pushing harder until it moves. <code>kF</code> is 0 here, so you can see I on its own. Change <code>kI</code> to 0.1 and watch the wheel.",
    point: (now, ok) => ok ? ["road", "Way past"] : [K("kI"), "Change this to 0.1"],
    done: now => { const m = !now.error && motion(now.code); return value(now.code, "kI") > 0 && !!m && m.max > target(now.code) + 3; },
    oops: now => {
      const m = !now.error && motion(now.code), kI = value(now.code, "kI");
      if (!m || kI === 0) return "";
      return broken(now.code, m) || (!(kI > 0) ? "Make <code>kI</code> 0.1." : "Try a bigger <code>kI</code>, like 0.1, and watch what happens.");
    },
    end: "It went way past, and it takes forever to come back. That's called windup. <code>sum</code> was adding up the error the whole way there, when the error was big. By the time it gets to the target, <code>sum</code> is about 38, and 0.1 × 38 = 3.8. That's still full power, right where it should stop. That's why lots of FTC teams leave <code>kI</code> at 0 and use F. If you use I, only add to <code>sum</code> when it's close."
  },
  {
    title: "Your turn", start: pidf({kP: 0.3, kI: 0, kD: 0.06, kF: 0.1}, 72, "0"), noStick: true, lines: LINES, row: 17,
    text: "Here's everything, but the power is just 0, so it doesn't move. Write the PIDF math where the 0 is: all four parts, each one a k number times something, added up. Then the robot should drive 72 inches, 3 floor tiles, and stop right on it.",
    coach(code) {
      const at = plain(code).split("\n").findIndex(l => /\bdouble\s+power\s*=/.test(l));
      if (at < 0 || !/\bdouble\s+power\s*=\s*0\s*;/.test(plain(code))) return null;
      return [at, "Where the 0 is, type kP * error + kI * sum + kD * change + kF * Math.signum(error)"];
    },
    point: (now, ok) => ok ? ["road", "Right on 72"] : /\bdouble\s+power\s*=\s*0\s*;/.test(plain(now.code)) && [/\bdouble\s+power\s*=\s*(0)\s*;/, "Write the PIDF math here"],
    done: now => { const m = !now.error && motion(now.code), goal = target(now.code); return goal === 72 && on(m, goal) && m.max < goal + 1 && uses(now.code, "kP", 0) && uses(now.code, "kI", 0.1) && uses(now.code, "kD", 0) && uses(now.code, "kF", 0); },
    oops: now => {
      const m = !now.error && motion(now.code);
      if (!m || /\bdouble\s+power\s*=\s*0\s*;/.test(plain(now.code))) return "";
      if (target(now.code) !== 72) return "Make <code>target</code> 72.";
      if (broken(now.code, m)) return broken(now.code, m);
      const left = [["kP", 0, "P", "kP * error"], ["kI", 0.1, "I", "kI * sum"], ["kD", 0, "D", "kD * change"], ["kF", 0, "F", "kF * Math.signum(error)"]].find(([name, n]) => !uses(now.code, name, n));
      if (left) return `Your power doesn't use <code>${left[0]}</code> yet, so ${left[2]} isn't doing anything. Add <code>+ ${left[3]}</code>.`;
      if (!near(value(now.code, "kP"), 0.3) || !near(value(now.code, "kI"), 0) || !near(value(now.code, "kD"), 0.06) || !near(value(now.code, "kF"), 0.1)) return on(m, 72) && m.max < 73 ? "" : "It doesn't stop right on 72. Put the k numbers back to 0.3, 0, 0.06 and 0.1.";
      return "Check your math. Each part is a k number times something, and they're all added with <code>+</code>.";
    },
    end: "That's PIDF, the same math FTC teams use for drivetrains, lifts, arms and shooters. P pushes toward the target, I adds up what's left, D brakes, and F gives the push you already know it needs. Picking the k numbers is called tuning. Try other k numbers and watch the graph."
  }
];

export default {
  ...telemetry, id: "pidf", saved: "fbnf-pidf", scene: HEAVY, joystick: false, lines: LINES, steps, rerun: true, graph: target,
  status: () => ""
};
