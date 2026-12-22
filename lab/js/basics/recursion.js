// Recursion: a method that calls itself. The picture shows every call, so they can see them wait for each other and come back.
import {line, END, NAME} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import methods from "./methods.js";

const plain = code => code.replace(/\/\/.*/g, "");
/** what's between the { } of the method called `name`, or "" */
export function body(code, name) {
  const text = plain(code), at = text.search(new RegExp(`\\b(?:void|int|double)\\s+${name}\\s*\\([^)]*\\)\\s*\\{`));
  if (at < 0) return "";
  let depth = 0;
  for (let i = text.indexOf("{", at); i < text.length; i++) {
    if (text[i] === "{") depth++;
    if (text[i] === "}" && --depth === 0) return text.slice(text.indexOf("{", at) + 1, i);
  }
  return "";
}
/** does the method call itself? */
export const recursive = (code, name) => new RegExp(`\\b${name}\\s*\\(`).test(body(code, name));
/** the number runOpMode gives the method, like 3 in addBalls(3) */
const given = (code, name) => { const m = body(code, "runOpMode").match(new RegExp(`\\b${name}\\s*\\(\\s*(-?\\d+)\\s*\\)`)); return m ? +m[1] : NaN; };

const program = (main, method, extra = "") => `int balls = 0;\n${extra}\nvoid runOpMode() {\n    ${main}\n}\n\n${method}`;
const ADD = (inside, step = "n - 1") => `void addBalls(int n) {\n    if (n > 0) {\n        balls = balls + 1;\n${inside || `        addBalls(${step});\n`}    }\n}\n`;
const COUNT = ADD(""), BEFORE = ADD('        sign = sign + n + " ";\n        addBalls(n - 1);\n'), OVER = ADD("", "n + 1");
const TOTAL = "int total(int n) {\n    if (n == 0) {\n        return 0;\n    }\n    return n + total(n - 1);\n}\n";
const DOUBLES = "int doubles(int n) {\n    if (n == 0) {\n        return 1;\n    }\n    return 0;\n}\n";

const LINES = [
  ...methods.lines.filter(l => !/^(void addBall|int grow|balls = grow)/.test(l.code)),
  line(["void ", "This method doesn't give anything back."], ["addBalls", "The name of the method.", NAME], ["(int n)", "It needs a whole number, and it calls it n. Each call gets its own n."], [" {", ""]),
  line(["int ", "This method gives back a whole number."], ["total", "The name of the method.", NAME], ["(int n)", "It needs a whole number, and it calls it n. Each call gets its own n."], [" {", ""]),
  line(["addBalls", "The method calls itself. That's recursion.", NAME], ["(n - 1)", "One less than this call's n, so each call gets closer to 0.", /\([^)]*\)/], [END, ""]),
  line(["if (", "Only keeps going while this is true."], ["n > 0", "When n gets to 0, it stops calling itself. Every recursion needs a spot where it stops.", /[^)]+/], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["n == 0", "The spot where it stops calling itself.", /[^)]+/], [") {", ""]),
  line(["return ", "Sends the answer back to the call that's waiting for it."], ["n + total(n - 1)", "This n, plus the answer from the next call down.", /[^;]+/], [END, ""]),
  line(["sign", "The words on the sign."], [" = ", ""], ['sign + n + " "', "What the sign says now, then this call's n, then a space.", /[^;]+/], [END, ""]),
  line(["String ", "Words."], ["sign", "The words on the sign."], [" = ", ""], ['""', "Nothing yet."], [END, ""]),
  line(["balls", "The variable to change."], [" = ", "Stores the answer in balls."], ["total", "The method to run.", NAME], ["(4)", "The number to give it.", /\(-?\d+\)/], [END, ""])
];

const tried = new Map();
/** balls if runOpMode gave the method `n` instead. That tells a real answer apart from one they typed. */
function balls(code, name, n) {
  const key = `${n}|${code}`;
  if (tried.has(key)) return tried.get(key);
  if (tried.size > 60) tried.clear();
  const swapped = code.replace(new RegExp(`(\\b${name}\\s*\\(\\s*)-?\\d+(\\s*\\)\\s*;)`), `$1${n}$2`), built = build(methods.wrap(swapped));
  const run = built.ok ? runHeadless(built, {scene: methods.scene, dur: 0.05}) : null, out = run && !run.error ? +methods.now(run.session, swapped).values.balls : NaN;
  tried.set(key, out);
  return out;
}
const count = now => +now.values?.balls;
const lost = (now, name) => !now.error && !body(now.code, name) ? `The <code>${name}</code> method is gone. Press Start over to get it back.` : !now.error && !recursive(now.code, name) && `<code>${name}</code> has to call itself. Press Start over to get that line back.`;
const CALL = name => new RegExp(`\\b${name}\\s*\\(\\s*(-?\\d+)\\s*\\)\\s*;`);

const steps = [
  {
    title: "A method that calls itself", start: program("addBalls(3);", COUNT), row: 4, lines: LINES, needs: ["balls"],
    text: "A method can call itself. That's called recursion. <code>addBalls(3)</code> adds a ball, then calls <code>addBalls(2)</code>. That one adds a ball and calls <code>addBalls(1)</code>, and so on. When <code>n</code> gets to 0, the <code>if</code> is false, so it stops. Watch the boxes in the picture as it runs. Each one is a call. Then change the 3 to 5.",
    point: (now, ok) => !ok && [CALL("addBalls"), "Change this to 5"],
    done: now => !now.error && given(now.code, "addBalls") === 5 && count(now) === 5 && recursive(now.code, "addBalls"),
    oops: now => lost(now, "addBalls") || !now.error && given(now.code, "addBalls") === 5 && count(now) !== 5 && "You got " + count(now) + " balls. Leave the method how it was, so it adds 1 ball each call.",
    end: "Six calls: five of them added a ball, and <code>addBalls(0)</code> just stopped. Look at the boxes: each call waited, dashed, while the one it made was running. When <code>addBalls(0)</code> was done, they finished one by one, from the bottom up."
  },
  {
    title: "Every call waits", start: program("addBalls(3);", BEFORE, 'String sign = "";\n'), row: 11, lines: LINES, needs: ["balls", "sign"],
    text: "Every call waits for the call it made to finish. Here, each call writes its <code>n</code> on the sign before it calls the next one, so the sign says 3 2 1. Move the sign line under <code>addBalls(n - 1);</code> and watch the order.",
    point: (now, ok) => !ok && [/(sign\s*=\s*sign[^;\n]*;)/, "Move this under addBalls(n - 1);"],
    done: now => !now.error && now.values.sign?.trim() === "1 2 3" && count(now) === 3 && recursive(now.code, "addBalls"),
    oops: now => {
      if (now.error || lost(now, "addBalls")) return lost(now, "addBalls");
      const said = now.values.sign?.trim();
      if (said === "3 2 1") return "";
      if (!said) return "The sign is empty. Keep the sign line, and only move it.";
      if (said.startsWith("0")) return "Now <code>addBalls(0)</code> writes on the sign too, because the line is outside the <code>if</code>. Put it right under <code>addBalls(n - 1);</code>, before the }.";
      return count(now) !== 3 || given(now.code, "addBalls") !== 3 ? "Leave it at <code>addBalls(3)</code>, so you can compare." : "Put the sign line right under <code>addBalls(n - 1);</code>";
    },
    end: "Now it's 1 2 3. <code>addBalls(3)</code> can't write its 3 until <code>addBalls(2)</code> is done, and that one is waiting on <code>addBalls(1)</code>. So the last one called finishes first. That pile of waiting calls is called the call stack."
  },
  {
    title: "It never stops", start: program("addBalls(3);", OVER), row: 10, lines: LINES, fix: true,
    text: "Someone typed <code>n + 1</code> by mistake. Now <code>n</code> goes 3, 4, 5, 6 and never gets to 0, so it never stops calling itself. Every waiting call takes up memory. After a few hundred here, or thousands on a real robot, Java runs out of room and stops with a StackOverflowError. Fix it so <code>n</code> counts down.",
    point: (now, ok) => !ok && [/\baddBalls\s*\(\s*n\s*([^\s)]+)\s*1\s*\)/, "Change + to -"],
    done: now => !now.error && count(now) === 3 && given(now.code, "addBalls") === 3 && recursive(now.code, "addBalls"),
    oops: now => lost(now, "addBalls") || !now.error && (given(now.code, "addBalls") !== 3 ? "Leave it at <code>addBalls(3)</code>." : count(now) !== 3 && `You got ${count(now)} balls. Each call should give the next one <code>n - 1</code>, so it goes 3, 2, 1, 0.`),
    end: "Now it gets to 0 and stops. Every recursion needs two things: a spot where it stops, and each call getting closer to it. Miss either one, and it never stops."
  },
  {
    title: "Getting an answer back", start: program("balls = total(4);", TOTAL), row: 3, lines: LINES, needs: ["balls"],
    text: "A method can give an answer back with <code>return</code>, like in the Methods lesson. <code>total(4)</code> is 4 plus <code>total(3)</code>, which is 3 plus <code>total(2)</code>, and so on, until <code>total(0)</code> is just 0. Then the answers come back up: 0, 1, 3, 6, 10. Watch the numbers next to the calls. Then change the 4 to 6.",
    point: (now, ok) => !ok && [CALL("total"), "Change this to 6"],
    done: now => !now.error && given(now.code, "total") === 6 && count(now) === 21 && recursive(now.code, "total"),
    oops: now => lost(now, "total") || !now.error && given(now.code, "total") === 6 && count(now) !== 21 && `You got ${count(now)}. Leave the method how it was. It should be 6 + 5 + 4 + 3 + 2 + 1 = 21.`,
    end: "6 + 5 + 4 + 3 + 2 + 1 = 21. Each call added its own <code>n</code> to the answer from the call below it, then handed that back up."
  },
  {
    title: "Your turn", start: program("balls = doubles(5);", DOUBLES), row: 11, lines: LINES, needs: ["balls"],
    text: "<code>doubles(n)</code> should double 1, <code>n</code> times. So <code>doubles(5)</code> is 2 × 2 × 2 × 2 × 2 = 32. That's 2 times <code>doubles(4)</code>. The part where it stops is done: <code>doubles(0)</code> is 1. Change the last <code>return 0;</code> so it gives back 2 times <code>doubles(n - 1)</code>.",
    coach(code) {
      const lines = plain(code).split("\n"), start = lines.findIndex(l => /\bint\s+doubles\s*\(/.test(l)), at = start < 0 ? -1 : lines.findIndex((l, i) => i > start && /^\s*return\s+0\s*;/.test(l));
      return at < 0 ? null : [at, "Change it to return 2 * doubles(n - 1);"];
    },
    point: (now, ok) => ok && [CALL("doubles"), "Try other numbers"],
    done: now => !now.error && given(now.code, "doubles") === 5 && count(now) === 32 && balls(now.code, "doubles", 3) === 8 && recursive(now.code, "doubles"),
    oops: now => {
      if (now.error || !body(now.code, "doubles")) return now.error ? "" : "The <code>doubles</code> method is gone. Press Start over to get it back.";
      const n = given(now.code, "doubles"), got = count(now);
      if (got === 0) return "";
      if (n !== 5) return "Leave it at <code>doubles(5)</code> for now.";
      if (!recursive(now.code, "doubles")) return got === 32 ? "That's the answer for 5, but you typed it. It has to work for any number, so use <code>2 * doubles(n - 1)</code>." : "<code>doubles</code> should call itself: <code>return 2 * doubles(n - 1);</code>";
      if (got === 32) return "That works for 5, but not for other numbers. Use <code>2 * doubles(n - 1)</code>.";
      return got === 243 ? "That's 3 times each call. Make it 2." : `You got ${got}. It should be <code>return 2 * doubles(n - 1);</code>`;
    },
    end: "32 balls. Change the 5 to 3, and you get 8. Each call doubles what the call below it gave back. Next, see why recursion matters."
  }
];

export default {
  ...methods, id: "recursion", saved: "fbnf-recursion", lines: LINES, steps, calls: true, upgrade: undefined,
  status(code) {
    const most = Math.max(0, ...[...plain(code).matchAll(/\b(?:addBalls|total|doubles)\s*\(\s*(\d+)\s*\)\s*;/g)].map(m => +m[1]));
    return most > 300 ? "That many calls can't all wait at once here. Real Java runs out of room at around 10,000." : most > 12 ? "That's a lot of calls. The picture shows the first 40." : "";
  }
};
