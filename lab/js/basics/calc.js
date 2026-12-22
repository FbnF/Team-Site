// Calculations: Java doing the math, on a wheel rolling across the floor tiles. Ticks to turns to inches, then the two mistakes everyone makes.
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import kinds from "./kinds.js";

const runs = new Map();
/** the variables after the code runs, as numbers. null if it doesn't run. */
export function numbers(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 200) runs.clear();
  const program = build(kinds.wrap(code)), run = program.ok ? runHeadless(program, {scene: kinds.scene, dur: 0.05}) : null;
  const out = run && !run.error ? Object.fromEntries(Object.entries(kinds.now(run.session, code).values).map(([k, v]) => [k, +v])) : null;
  runs.set(code, out);
  return out;
}
/** the same code with a different number for one variable, so we can tell if the math really uses it */
const swap = (code, name, n) => code.replace(new RegExp(`(\\b(?:int|double)\\s+${name}\\s*=\\s*)[^;\\n]+`), `$1${n}`);
const near = (a, b, by = 0.01) => Number.isFinite(a) && Math.abs(a - b) < by;
const plain = code => code.replace(/\/\/.*/g, "");
const PI = Math.PI, TPR = 537.7, RHINO = 3.78, MECANUM = 4.09;

const say = kind => [kind + " ", kind === "int" ? "A whole number." : "A number that can have a decimal point."];
const LINES = [
  line(say("double"), ["inches", "The name of this variable."], [" = ", "Stores the answer in inches."], ["turns * 11.9", "turns times 11.9. Java works it out first.", /turns\*-?[\d.]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(say("double"), ["inches", "The name of this variable."], [" = ", "Stores the answer in inches."], ["turns * Math.PI * diameter", "turns times π times the diameter.", /turns\*Math\.PI\*\w+/], [END, "A semicolon. It goes at the end of the line."]),
  line(say("double"), ["turns", "The name of this variable."], [" = ", "Stores the answer in turns."], ["ticks / 537.7", "ticks divided by 537.7, the ticks in one turn.", /ticks\/[\d.]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(say("double"), ["inches", "The name of this variable."], [" = ", "Stores the answer in inches."], ["(left + right) / 2", "Adds them first because of the ( ), then divides by 2.", /\(?left\+right\)?\/2/], [END, "A semicolon. It goes at the end of the line."]),
  line(say("double"), ["diameter", "The name of this variable."], [" = ", "Stores what's on the right in the variable on the left."], ["3.78", "How wide the wheel is, in inches.", /-?[\d.]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(say("int"), ["ticks", "The name of this variable."], [" = ", "Stores what's on the right in the variable on the left."], ["1075", "How many ticks the motor counted.", /-?\d+/], [END, "A semicolon. It goes at the end of the line."])
];

const ONE = "double turns = 2;\ndouble inches = turns * 11.9;\n";
const ROUND = `double diameter = ${RHINO};\ndouble turns = 2;\ndouble inches = turns * Math.PI * diameter;\n`;
const TICKS = `double diameter = ${RHINO};\nint ticks = 1075;\ndouble turns = ticks / 537.7;\ndouble inches = turns * Math.PI * diameter;\n`;
const CHOP = TICKS.replace("537.7", "538");
const AVERAGE = "double left = 24;\ndouble right = 26;\ndouble inches = left + right / 2;\n";
const YOURS = `double diameter = ${RHINO};\nint ticks = 2150;\n\n`;
const unchanged = (now, start) => plain(now.code).trim() === plain(start).trim();

const steps = [
  {
    title: "Java does the math", start: ONE, lines: LINES,
    text: "A wheel moves forward as it spins. One whole turn of this wheel moves it 11.9 inches, so 2 turns moves it 2 times 11.9. In Java, <code>*</code> means times. Java works out the math on the right, then stores the answer in <code>inches</code>. Change <code>turns</code> to 4 and watch the wheel.",
    point: (now, ok) => !ok && [/\bdouble\s+turns\s*=\s*(-?[\d.]+)/, "Change this to 4"],
    done: now => { const v = !now.error && numbers(now.code); return !!v && v.turns === 4 && near(v.inches, 47.6) && near(numbers(swap(now.code, "turns", 1))?.inches, 11.9); },
    needs: ["turns", "inches"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || unchanged(now, ONE)) return "";
      if (!near(numbers(swap(now.code, "turns", 1))?.inches, 11.9)) return near(numbers(swap(now.code, "turns", 1))?.inches, v.inches) ? "Now <code>inches</code> is a number you typed. Put back <code>double inches = turns * 11.9;</code> so Java does the math." : "Keep 11.9 in there. That's how far one turn goes.";
      return v.turns !== 4 && "";
    },
    end: "4 times 11.9 is 47.6, and you didn't have to work it out. You changed <code>turns</code>, and <code>inches</code> followed. Java has <code>+</code> to add, <code>-</code> to take away, <code>*</code> for times, and <code>/</code> for divided by."
  },
  {
    title: "Once around the wheel", start: ROUND, lines: LINES,
    text: "Here's where the 11.9 comes from. This is goBILDA's 96 mm wheel, which is 3.78 inches across. That's called its diameter. In one turn, the wheel moves the distance all the way around it, and that's π times the diameter. <code>Math.PI</code> is π in Java, about 3.14. Your team wants goBILDA's bigger mecanum wheel, which is 4.09 inches across. Change <code>diameter</code> to 4.09.",
    point: (now, ok) => !ok && [/\bdouble\s+diameter\s*=\s*(-?[\d.]+)/, "Change this to 4.09"],
    done: now => { const v = !now.error && numbers(now.code); return !!v && v.diameter === MECANUM && near(v.inches, 2 * PI * MECANUM) && near(numbers(swap(now.code, "diameter", 1))?.inches, 2 * PI); },
    needs: ["diameter", "turns", "inches"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || unchanged(now, ROUND)) return "";
      if (!near(numbers(swap(now.code, "diameter", 1))?.inches, v.turns * PI) || !near(v.inches, v.turns * PI * v.diameter)) return "Put back <code>double inches = turns * Math.PI * diameter;</code> so Java works it out from the wheel.";
      return v.turns !== 2 && "Leave <code>turns</code> at 2, so you can see what the bigger wheel does.";
    },
    end: "Same 2 turns, but the bigger wheel went 25.7 inches instead of 23.8. You only changed the wheel, and the math took care of the rest."
  },
  {
    title: "Count the ticks", start: TICKS, lines: LINES,
    text: "The robot doesn't know how many turns its wheel made. The motor tells it, in ticks. goBILDA's 312 RPM Yellow Jacket motor counts 537.7 ticks every turn, so ticks divided by 537.7 is how many turns. <code>/</code> means divided by. Change <code>ticks</code> so the wheel goes 3 turns.",
    point: (now, ok) => !ok && [/\bint\s+ticks\s*=\s*(-?\d+)/, "Change this number"],
    done: now => { const v = !now.error && numbers(now.code); return !!v && near(v.turns, 3) && near(numbers(swap(now.code, "ticks", 5377))?.turns, 10); },
    needs: ["ticks", "turns", "inches"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || unchanged(now, TICKS)) return "";
      if (!near(numbers(swap(now.code, "ticks", 5377))?.turns, 10)) return "Keep <code>double turns = ticks / 537.7;</code> and only change the number of ticks.";
      return `That's ${Math.round(v.turns * 1000) / 1000} turns. 3 turns is 3 times 537.7 ticks.`;
    },
    end: "3 times 537.7 is 1613.1. An <code>int</code> can't have a decimal, so 1613 is as close as you can get, and that's off by less than one tick. That's fine."
  },
  {
    title: "Where did the decimal go?", start: CHOP, fix: true, lines: LINES,
    text: "Someone rounded 537.7 to 538 to make it simpler. 1075 ticks is almost 2 turns, but the wheel only went 1. When both numbers are <code>int</code>, Java does <code>int</code> math, and it chops off everything after the decimal point. So 1075 / 538 is 1, not 1.998. Make it decimal math: change <code>538</code> to <code>538.0</code>.",
    point: (now, ok) => !ok && [/\bticks\s*\/\s*(\d+)(?![\d.])/, "Make this 538.0"],
    done: now => { const v = !now.error && numbers(now.code); return !!v && v.ticks === 1075 && (near(v.turns, 1075 / 538) || near(v.turns, 1075 / TPR)) && Math.abs(numbers(swap(now.code, "ticks", 2150))?.turns - 2 * v.turns) < 0.01; },
    needs: ["ticks", "turns", "inches"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || unchanged(now, CHOP)) return "";
      if (v.ticks !== 1075) return "Leave <code>ticks</code> at 1075. Fix the line that works out <code>turns</code>.";
      if (Number.isInteger(v.turns)) return `<code>turns</code> is still ${v.turns}, a whole number. Both numbers are still <code>int</code>. Put <code>.0</code> on the 538.`;
      return !near(v.turns, 1075 / 538) && !near(v.turns, 1075 / TPR) && "It should be about 2 turns. Divide <code>ticks</code> by 538.0.";
    },
    end: "Now it's 1.998 turns. If both numbers are <code>int</code>, the answer is an <code>int</code> too, so the decimal gets chopped off. One <code>.0</code> is enough to fix it. This one is sneaky, because nothing crashes. The answer is just wrong."
  },
  {
    title: "Which math goes first?", start: AVERAGE, fix: true, lines: LINES,
    text: "A robot has a wheel on each side, and they don't always go exactly the same distance. To know how far the robot went, you take the average: add them up, then divide by 2. That should be 25, but it says 37. Java does <code>*</code> and <code>/</code> before <code>+</code> and <code>-</code>, the same as in math class, so it did 26 / 2 first. Put <code>( )</code> around <code>left + right</code> so it adds those first.",
    point: (now, ok) => !ok && [/=\s*(left\s*\+\s*right)/, "Put ( ) around this"],
    done: now => { const v = !now.error && numbers(now.code); return !!v && v.left === 24 && v.right === 26 && v.inches === 25 && numbers(swap(swap(now.code, "left", 10), "right", 20))?.inches === 15; },
    needs: ["left", "right", "inches"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || unchanged(now, AVERAGE)) return "";
      if (v.left !== 24 || v.right !== 26) return "Leave <code>left</code> and <code>right</code> how they were. Fix the line that works out <code>inches</code>.";
      if (v.inches === 25) return "It says 25 now, but that's a number you typed. Use <code>left</code> and <code>right</code>, so it's right for any numbers.";
      return v.inches === 37 ? "Still 37. The ( ) go around <code>left + right</code>, before the <code>/ 2</code>." : `That's ${v.inches}. It should be 25: add them up, then divide by 2.`;
    },
    end: "Java does what's in <code>( )</code> first, then <code>*</code> and <code>/</code>, then <code>+</code> and <code>-</code>. When you're not sure, add <code>( )</code>. They never hurt."
  },
  {
    title: "Your turn", start: YOURS, row: 3, lines: LINES,
    text: "This robot's motor counted 2150 ticks. Work out how far its wheel went. Do it like before: first <code>turns</code> from <code>ticks</code>, then <code>inches</code> from <code>turns</code>. Call them <code>turns</code> and <code>inches</code>, so the picture can show it. If you forget how, go back a step.",
    point: (now, ok) => {
      if (ok) return ["box:inches", "Change ticks and watch this"];
      const v = !now.error && numbers(now.code);
      if (!v) return null;
      return !("turns" in v) ? !/\bturns\b/.test(plain(now.code)) && [{row: 3}, "Type double turns = ticks / 537.7;"] : !("inches" in v) && ["end", "Now double inches = turns * Math.PI * diameter;"];
    },
    done: now => {
      const v = !now.error && numbers(now.code), other = numbers(swap(swap(now.code, "ticks", 1075), "diameter", MECANUM));
      return !!v && v.ticks === 2150 && v.diameter === RHINO && near(v.inches, 2150 / TPR * PI * RHINO, 0.005) && near(other?.inches, 1075 / TPR * PI * MECANUM, 0.005);
    },
    needs: ["diameter", "ticks"],
    oops: now => {
      const v = !now.error && numbers(now.code);
      if (!v || !("turns" in v || "inches" in v)) return "";
      if (v.ticks !== 2150 || v.diameter !== RHINO) return "Leave <code>ticks</code> and <code>diameter</code> how they were, and work it out from them.";
      if ("turns" in v && Number.isInteger(v.turns) && v.turns > 0) return "<code>turns</code> lost its decimal. Divide by 537.7, not a whole number.";
      if ("turns" in v && !near(v.turns, 2150 / TPR, 0.0005)) return `<code>turns</code> is ${Math.round(v.turns * 1000) / 1000}, but 2150 ticks is about 4 turns. Divide <code>ticks</code> by 537.7.`;
      if (!("inches" in v)) return "";
      if (near(v.inches, 2150 / TPR * PI * RHINO, 0.005)) return "That's the right number, but you typed part of it in. Work it out from <code>ticks</code> and <code>diameter</code>, so it's still right when they change.";
      return `<code>inches</code> is ${Math.round(v.inches * 10) / 10}, but the wheel went about 47.5. Check the math: <code>turns * Math.PI * diameter</code>.`;
    },
    end: "About 47.5 inches, almost 2 floor tiles. Change <code>ticks</code> or <code>diameter</code>, and it works itself out again. Next, see this math on a real motor."
  }
];

export default {
  ...kinds, id: "calc", saved: "fbnf-calc", trace: true, lines: LINES, steps, stuck: () => false,
  status(code) { const v = numbers(code); return v && Number.isFinite(v.inches) && (v.inches > 144 ? "That's past the end of the field. It's 144 inches across." : v.inches < 0 ? "The picture can't show the wheel going backward." : "") || ""; }
};
