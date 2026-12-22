// Timers: how to wait without sleep. First watch one count, then start it over, then use it on a motor, then write one.
import telemetry, {lines} from "./telemetry.js";
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import {SCENE} from "./variables.js";

const X = "gamepad1.left_stick_x";
const plain = code => code.replace(/\/\/.*/g, "");
const sleeps = code => /\bsleep\s*\(/.test(plain(code));
const near = (a, b, by = 0.01) => Math.abs(a - b) < by;

const MAKE = "ElapsedTime timer = new ElapsedTime();\n\n";
const SHOW = '    telemetry.addData("Seconds", "%.1f", timer.seconds());\n    telemetry.update();\n';
const COUNT = `${MAKE}while (opModeIsActive()) {\n${SHOW}}\n`;
const AGAIN = `${MAKE}while (opModeIsActive()) {\n    if (timer.seconds() > 3) {\n        timer.reset();\n    }\n\n${SHOW}}\n`;
const RUN = `${MAKE}while (opModeIsActive()) {\n    motor1.setPower(${X});\n\n    if (timer.seconds() < 2) {\n        motor2.setPower(1);\n    } else {\n        motor2.setPower(0);\n    }\n}\n`;
const YOURS = `${MAKE}while (opModeIsActive()) {\n    motor1.setPower(${X});\n\n    motor2.setPower(1);\n}\n`;

const LINES = [
  line(["ElapsedTime ", "A timer that comes with FTC."], ["timer", "The name of this variable."], [" = ", "Stores what's on the right in the variable on the left."], ["new ElapsedTime()", "Makes a new timer. It starts counting from 0 right away."], [END, "A semicolon. It goes at the end of the line."]),
  line(["timer", "The timer."], [".reset()", "Starts it back at 0."], [END, "A semicolon. It goes at the end of the line."]),
  line(["if (", "Only runs the part inside if this is true."], ["timer.seconds() > 3", "Has it been more than 3 seconds since the timer started?", /timer\.seconds\(\)[<>]=?[\d.]+/], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["timer.seconds() < 2", "Has it been less than 2 seconds since the timer started?", /timer\.seconds\(\)[<>]=?[\d.]+/], [") {", ""]),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", "Gets one line ready to send."], ['"Seconds"', "The label.", /"[^"]*"/], [", ", ""], ['"%.1f"', "Shows the number with 1 digit after the decimal point, so it's easy to read.", /"[^"]*"/], [", ", ""], ["timer.seconds()", "How many seconds since the timer started."], [");", ""]),
  ...lines("Seconds", "timer.seconds()").slice(1)
];

const runs = new Map();
/** runs the code for 12 seconds with the joystick pushed right from 0.5 seconds on. null if it doesn't run. */
function run(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 50) runs.clear();
  const program = build(telemetry.wrap(code)), out = program.ok ? runHeadless(program, {scene: SCENE, dur: 12, input: [[0.5, {left_stick_x: 1}]]}) : null;
  const answer = out && !out.error ? out : null;
  runs.set(code, answer);
  return answer;
}
/** what the Driver Station says for Seconds, every tenth of a second */
const seconds = now => { const r = !now.error && run(now.code); return r ? Array.from({length: 119}, (_, i) => parseFloat(r.at(0.1 * (i + 1)).tele.find(t => t.k === "Seconds")?.v)) : null; };
/** the most the timer got to before it started over, or null if it never started over */
function startsOverAt(s) {
  const drop = s.findIndex((v, i) => i && v < s[i - 1] - 0.5);
  return drop < 0 ? null : s[drop - 1];
}
/** [motor1, motor2] at the times asked for */
const motors = (now, ...times) => { const r = !now.error && run(now.code); return r ? times.map(t => [r.at(t).m.motor1.p, r.at(t).m.motor2.p]) : null; };
const follows = p => p.every(([m1]) => near(m1, 1));
const showsTime = s => !!s && s.every(v => !Number.isNaN(v));

const steps = [
  {
    title: "A timer", start: COUNT, noStick: true, lines: LINES,
    text: "Instead of stopping everything with <code>sleep</code>, you can use a timer. <code>ElapsedTime</code> is a timer that comes with FTC. It starts counting from 0 the moment you make it, and <code>timer.seconds()</code> is how many seconds it's been. This code shows that on the Driver Station. The <code>\"%.1f\"</code> only makes it show one digit after the decimal point, so it's easier to read. Watch it count until it gets past 5.",
    point: (now, ok) => !ok && ["ds", "Watch this count"],
    done: now => !now.error && now.shown > 5,
    holds: now => !now.error,
    oops: now => !now.error && now.shown === null && plain(now.code).trim() !== plain(COUNT).trim() && "The Driver Station isn't showing the timer. Press Start over to get the code back.",
    end: "The timer counts by itself, even while the loop goes around and around. Nothing in the code waits for it. The loop just looks at it whenever it wants to know the time."
  },
  {
    title: "Start it over", start: AGAIN, noStick: true, lines: LINES,
    text: "<code>timer.reset();</code> starts the timer back at 0. Here, each time around the loop, it checks if it's been more than 3 seconds. If it has, it starts the timer over. Watch the Driver Station go up to 3 and back to 0. Then change it so it starts over every 5 seconds.",
    point: (now, ok) => !ok && [/timer\s*\.\s*seconds\s*\(\s*\)\s*>=?\s*([\d.]+)/, "Change this to 5"],
    done: now => { const s = seconds(now), top = s && startsOverAt(s); return !!top && near(top, 5, 0.25) && /timer\s*\.\s*reset\s*\(/.test(plain(now.code)); },
    oops: now => {
      const s = seconds(now);
      if (!s || plain(now.code).trim() === plain(AGAIN).trim()) return "";
      if (!showsTime(s)) return "Keep the 2 telemetry lines, so you can see the timer on the Driver Station.";
      if (sleeps(now.code)) return "No <code>sleep</code> here. The timer does the counting.";
      const top = startsOverAt(s);
      if (top === null) return /timer\s*\.\s*reset\s*\(/.test(plain(now.code)) ? "It never starts over. The <code>if</code> should check <code>timer.seconds() &gt; 5</code>." : "It never starts over now. Put <code>timer.reset();</code> back inside the <code>if</code>.";
      return !near(top, 5, 0.25) && `It starts over after ${Math.round(top)} seconds. Make it 5.`;
    },
    end: "Now it goes up to 5 and starts over, again and again. <code>timer.reset();</code> is how you time something new, like the next thing your robot has to do."
  },
  {
    title: "Run a motor for 2 seconds", start: RUN, two: true, lines: LINES,
    text: "Here's how a timer replaces <code>sleep</code>. Each time around the loop, it asks: has it been less than 2 seconds? If yes, <code>motor2</code> runs. If not, it stops. Nothing waits, so the loop keeps going around, and <code>motor1</code> keeps following the joystick. Push the joystick while it runs. Then make <code>motor2</code> run for 4 seconds instead.",
    point: (now, ok) => ok ? ["stick", "Push this while it runs"] : [/timer\s*\.\s*seconds\s*\(\s*\)\s*<=?\s*([\d.]+)/, "Change this to 4"],
    done: now => { const p = !sleeps(now.code) && motors(now, 1, 3.8, 4.3); return !!p && follows(p) && near(p[0][1], 1) && near(p[1][1], 1) && near(p[2][1], 0); },
    oops: now => {
      const p = motors(now, 1, 3.8, 4.3);
      if (!p || plain(now.code).trim() === plain(RUN).trim()) return "";
      if (sleeps(now.code)) return "No <code>sleep</code> this time. Let the timer do the waiting.";
      if (!follows(p)) return `<code>motor1</code> should still follow the joystick. Keep <code>motor1.setPower(${X});</code> at the top of the loop.`;
      if (near(p[2][1], 1)) return /\belse\b/.test(plain(now.code)) ? "<code>motor2</code> runs too long now. Make the number 4." : "<code>motor2</code> doesn't stop anymore, because a motor keeps its power until you change it. Put the <code>else</code> part back.";
      return near(p[1][1], 0) && "<code>motor2</code> stops too soon. Make the number 4.";
    },
    end: "You changed one number, and the wait got longer. The joystick worked the whole time, which never happens with <code>sleep</code>."
  },
  {
    title: "Your turn", start: YOURS, two: true, lines: LINES,
    text: "Now write one yourself. Here, <code>motor2</code> runs forever. Make it run for the first 2 seconds, then stop, with a timer instead of <code>sleep</code>. It's the same as the last step. If you forget how it looks, go back a step.",
    point: (now, ok) => ok ? ["stick", "Push this while it runs"] : !/\bif\b/.test(plain(now.code)) && [/(motor2\s*\.\s*setPower\s*\(\s*1\s*\)\s*;)/, "Type if (timer.seconds() < 2) { above this"],
    done: now => { const p = !sleeps(now.code) && motors(now, 0.3, 1, 3); return !!p && [[0, 1], [1, 1], [1, 0]].every((want, i) => want.every((w, j) => near(p[i][j], w))); },
    oops: now => {
      const p = motors(now, 0.3, 1, 3), code = plain(now.code);
      if (!p || code.trim() === plain(YOURS).trim()) return "";
      if (sleeps(code)) return "No <code>sleep</code> this time. Let the timer do the waiting.";
      if (!follows(p.slice(1))) return `<code>motor1</code> should still follow the joystick. Keep <code>motor1.setPower(${X});</code> at the top of the loop.`;
      if (near(p[1][1], 0)) return "<code>motor2</code> should run for the first 2 seconds. Check that it says <code>timer.seconds() &lt; 2</code>.";
      if (!near(p[2][1], 1)) return "";
      if (/\bwhile\b[^]*new\s+ElapsedTime/.test(code)) return "Make the timer above the loop. Inside the loop, it starts over every time around, so it never gets to 2.";
      return !/\belse\b/.test(code) ? "<code>motor2</code> keeps going after 2 seconds, because a motor keeps its power until you change it. Under the <code>if</code> part, add <code>} else {</code>, then <code>motor2.setPower(0);</code>, then <code>}</code>." : "It should stop after 2 seconds. Check that it says <code>timer.seconds() &lt; 2</code>.";
    },
    end: "That's what to use instead of <code>sleep</code>: a timer you check each time around the loop. Nothing waits, so nothing freezes. When you can, it's even better to wait for something real instead of a time, like a sensor seeing the wall. And when the robot has to do several things in a row, each with its own wait, you put timers in a state machine. That's next."
  }
];

export default {
  ...telemetry, id: "timers", saved: "fbnf-timers", lines: LINES, steps, status: () => "",
  now(session, text) {
    const shown = parseFloat(session?.host.screen?.find(i => i.k === "Seconds")?.v);
    return {...telemetry.now(session, text), shown: Number.isNaN(shown) ? null : shown};
  }
};
