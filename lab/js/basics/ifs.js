// If and else. It uses the same balls, lights and sign as the variables lesson.
import {line, END, NAME} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import kinds, {BALLS} from "./kinds.js";
import {blockCoach} from "./coach.js";

const SIGNS = {">": "Means more than.", "<": "Means less than.", ">=": "Means this many or more.", "<=": "Means this many or less.", "==": "Checks if the two sides are the same.", "!=": "Checks if the two sides are different."};
const set = (name, value, say, looks) => line([name, "The variable to change."], [" = ", "Stores what's on the right in the variable on the left."], [value, say, looks], [END, "A semicolon. It goes at the end of the line."]);
const otherwise = "The code between { and } runs when the if isn't true.";
const LINES = [
  line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["balls", "The variable to check.", NAME], [" > ", s => SIGNS[s.trim()], /[<>]=?|[=!]=/], ["5", "The number to check it against.", /-?\d*\.?\d+/], [") {", "The code for the if starts here."]),
  set("lightsOn", "true", v => v === "true" ? "Turns the lights on." : "Turns the lights off.", /true|false/), set("sign", '"Hi"', "The words to put on the sign.", /"[^"]*"/), set("size", "0.5", "The new size.", /\d*\.?\d+/),
  line(["} else {", otherwise]), line(["else {", otherwise]), line(["}", "The end of that part."])
];

const lights = (balls, check) => `int balls = ${balls};
boolean lightsOn = false;

if (balls ${check}) {
    lightsOn = true;
}
`;
const SIGN = "int balls = 3;\nString sign = \"\";\n\nif (balls > 5) {\n    sign = \"That's a lot!\";\n} else {\n    sign = \"I need more\";\n}\n";
const SIZE = "int balls = 12;\ndouble size = 1.0;\n\n";

/** what the variables would hold with a different number of balls. The answers are kept until the code changes. */
const tried = {code: null};
export function withBalls(code, n) {
  if (tried.code !== code) { for (const k in tried) delete tried[k]; tried.code = code; }
  if (tried[n]) return tried[n];
  const program = build(kinds.wrap(code.replace(/(\bint\s+balls\s*=\s*)[^;\n]+/, `$1${n}`)));
  return tried[n] = program.ok ? kinds.now(runHeadless(program, {scene: kinds.scene, dur: 0.05}).session, code).values : {};
}
const lit = (now, ...counts) => counts.map(n => withBalls(now.code, n).lightsOn).join();
const size = (now, n) => +withBalls(now.code, n).size;

const signs = now => [withBalls(now.code, 3).sign, withBalls(now.code, 8).sign];
const CHECK = /\bif\s*\(\s*\w+\s*([<>=!]+)/;               // the > in the if
// now: {code, values: {name: "text"}, error}.
const steps = [
  {
    title: "Turn on the lights", start: lights(3, "> 5"),
    text: "An <code>if</code> checks something before it runs your code. This one checks if there are more than 5 balls. There are only 3, so the lights stay off. Change the 3 to get the lights on.",
    done: now => !now.error && now.values.lightsOn === "true" && lit(now, 3, 5, 6) === "false,false,true",
    oops: now => !now.error && (/\bboolean\s+lightsOn\s*=\s*true/.test(now.code) ? "The lights are on, but the <code>if</code> didn't do it. Put <code>lightsOn</code> back to <code>false</code>, then change the number of balls." : lit(now, 3, 5, 6) !== "false,false,true" ? "You changed the <code>if</code>. That's the next step. For now, put back <code>if (balls &gt; 5)</code> and <code>lightsOn = true;</code>" : now.values.balls !== "3" && `${+now.values.balls} isn't more than 5, so the lights stay off. Go higher.`),
    point: (now, ok) => !ok && (/\bboolean\s+lightsOn\s*=\s*true/.test(now.code) ? [/\bboolean\s+lightsOn\s*=\s*(true)/, "Put this back to false"] : [BALLS, "Change this number"]),
    needs: ["balls", "lightsOn"],
    end: "The code between <code>{</code> and <code>}</code> only runs when there are more than 5 balls. If there aren't, Java skips it."
  },
  {
    title: "Less than", start: lights(7, "> 5"),
    text: "See the <code>&gt;</code>? It means more than. A <code>&lt;</code> means less than. Change the <code>if</code> so the lights turn on when there are less than 5 balls.",
    done: now => !now.error && lit(now, 2, 4, 6, 8) === "true,true,false,false",
    point: (now, ok) => ok ? [BALLS, "Try other numbers"] : [CHECK, "Change this to <"],
    needs: ["balls", "lightsOn"],
    oops: now => !now.error && !["false,false,true,true"].includes(lit(now, 2, 4, 6, 8)) && (/^true,true,true,true$/.test(lit(now, 2, 4, 6, 8)) ? "Now the lights are always on. They should only be on when there are less than 5 balls." : "Not quite. The lights should be on for 4 balls and off for 6. Check the number and the <code>&lt;</code>."),
    end: "Try a few different numbers of balls. The lights should be on for 4 and off for 6."
  },
  {
    title: "Exactly 4", start: lights(3, "< 5"),
    text: "Now make the lights turn on only when there are exactly 4 balls. To check if two numbers are the same, use two equals signs: <code>==</code>",
    done: now => !now.error && lit(now, 3, 4, 5) === "false,true,false",
    point: (now, ok) => ok ? now.values.balls !== "4" && [BALLS, "Put 4 here"] : /\bif\s*\(\s*\w+\s*==/.test(now.code) ? [/\bif\s*\(\s*\w+\s*==\s*(\d+)/, "This should be 4"] : [CHECK, "Change this to =="],
    needs: ["balls", "lightsOn"],
    oops: now => !now.error && lit(now, 2, 3, 4, 5) !== "true,true,true,false" && (lit(now, 5, 4) === "true,false" ? "Now it checks for exactly 5. Change the 5 to a 4." : "Not quite. The lights should be on for 4 balls, and off for 3 and 5."),
    end: "One <code>=</code> stores a number. Two of them, <code>==</code>, check if two things are the same. They're easy to mix up. Put in 4 balls to see the lights come on."
  },
  {
    title: "Else", start: SIGN,
    text: "Use <code>else</code> when you want something different to happen if it isn't true. There aren't more than 5 balls, so you get the sign from the <code>else</code> part. Change the number of balls to get the other sign.",
    done: now => !now.error && /\belse\b/.test(now.code) && +now.values.balls > 5 && signs(now)[0] !== signs(now)[1],
    point: (now, ok) => !ok && [BALLS, "Try 8 here"],
    needs: ["balls", "sign"],
    oops: now => !now.error && (!/\belse\b/.test(now.code) ? "The <code>else</code> part is gone. Press Start over to get it back." : signs(now)[0] === signs(now)[1] ? "Both signs are the same now, so you can't tell which one you got. Make them say different things." : now.values.balls !== "3" && `${+now.values.balls} isn't more than 5, so you still get the <code>else</code> sign. Go higher.`),
    after: now => !now.error && "You're back to the <code>else</code> part, because there aren't more than 5 balls.",
    end: "Java runs the <code>if</code> part or the <code>else</code> part, never both. You can change what the signs say too."
  },
  {
    title: "Your turn", start: SIZE, row: 3,
    text: "Write your own <code>if</code>. When there are more than 10 balls, make them smaller with <code>size = 0.5;</code>. When there are 10 or less, <code>size</code> should stay 1.0.",
    done: now => !now.error && /\bif\b/.test(now.code) && [11, 12, 20].every(n => size(now, n) > 0 && size(now, n) < 1) && size(now, 3) === 1 && size(now, 10) === 1,
    oops: now => {
      if (now.error) return "";
      const few = size(now, 3), ten = size(now, 10), many = size(now, 12);
      if (few === 1 && ten === 1 && many === 1) return "";
      if (many <= 0 || few <= 0) return "A size of 0 or less makes them disappear. Try something like 0.5.";
      if (few < 1) return "They're smaller, but they'd be small with 3 balls too. " + (/\bdouble\s+size\s*=\s*1(\.0*)?\s*;/.test(now.code) ? "Check what your <code>if</code> is checking." : "Put <code>size</code> back to 1.0, then change it inside an <code>if</code>.");
      if (many > 1) return "They got bigger. To make them smaller, use a number less than 1.";
      if (ten < 1) return "Almost. With exactly 10 balls, <code>size</code> should still be 1.0.";
      if (!/\bif\b/.test(now.code)) return "That works, but try doing it with an <code>if</code>.";
      return many < 1 ? "Almost. It should happen for any number more than 10. Try 11 and 20." : "Not quite. It should happen when there are more than 10 balls.";
    },
    point: (now, ok) => ok && [BALLS, "Try other numbers"],
    needs: ["balls", "size"],
    coach: code => blockCoach(code, {words: ["if"], body: "Now make size smaller in here", names: ["balls", "size"]}),
    end: "You wrote that <code>if</code> yourself. Change the number of balls and watch the size. Next, see why an <code>if</code> matters on a robot."
  }
];

export default {
  ...kinds, id: "ifs", saved: "fbnf-ifs", lines: LINES, steps,
  status: code => /\bif\s*\([^{};]*\)\s*;/.test(code) ? "There's a semicolon right after your if. Take it out, or the if won't do anything." : kinds.status(code)
};
