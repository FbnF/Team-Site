// Classes: a plan for making things, and the objects you make from it. Each object is a pile of balls in the picture.
import {line, END, NAME} from "../parts/common.js";
import kinds, {outside} from "./kinds.js";
import {renamed} from "./methods.js";
import {COLORS, fieldsOf} from "./picture.js";

const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
@TeleOp(name = "Classes")
public class Classes extends LinearOpMode {
public void runOpMode() { waitForStart(); theOpMode(); telemetry.update(); while (opModeIsActive()) { idle(); } }
`;
/** the code with comments and "strings" blanked out, so { } and ; inside them don't count. It's the same length, so places still match. */
const blank = code => code.replace(/\/\/.*|"(?:[^"\\\n]|\\.)*"/g, m => " ".repeat(m.length));
/** where the { } after `from` starts and ends: [after the {, the }] */
function braces(text, from) {
  const open = text.indexOf("{", from);
  if (open < 0) return null;
  for (let i = open, depth = 0; i < text.length; i++) { if (text[i] === "{") depth++; if (text[i] === "}" && --depth === 0) return [open + 1, i]; }
  return null;
}
/** every class they wrote: {name: [its variables]} */
export function plans(code) {
  const text = blank(code), out = {};
  for (const m of text.matchAll(/\bclass\s+([A-Z]\w*)\s*\{/g)) {
    const inner = braces(text, m.index);
    if (inner) out[m[1]] = [...outside(text.slice(...inner)).matchAll(/\b(?:int|double|boolean|String)\s+([a-z_]\w*)\s*[=;]/g)].map(f => f[1]);
  }
  return out;
}
/** the variables made right inside runOpMode: [{kind, name}] */
export function made(code) {
  const text = blank(code), main = text.search(/\brunOpMode\s*\(\s*\)\s*\{/), inner = main >= 0 && braces(text, main), kinds = Object.keys(plans(code));
  if (!inner) return [];
  return [...outside(text.slice(...inner)).matchAll(/\b([A-Z]\w*|int|double|boolean|String)\s+([a-z_]\w*)\s*=/g)].map(([, kind, name]) => ({kind, name})).filter(v => /^[a-z]/.test(v.kind) || kinds.includes(v.kind));
}
// what to send for each variable. An object sends each of its own variables, the way the page shows it: Pile{balls=3, color=red}
const send = (v, all) => all[v.kind] ? `telemetry.addData("${v.name}", ${v.name} == null ? "null" : "${v.kind}{${all[v.kind].map((f, i) => `${i ? ", " : ""}${f}=" + ${v.name}.${f} + "`).join("")}}");` : `telemetry.addData("${v.name}", ${v.name});`;
/** where the report goes in their code, and the report */
function report(code) {
  const text = blank(code), main = text.search(/\brunOpMode\s*\(\s*\)\s*\{/), inner = main >= 0 && braces(text, main), all = plans(code);
  return inner ? {at: inner[1], text: ` ${made(code).map(v => send(v, all)).join(" ")} `} : {at: code.length, text: ""};
}
/** Their code, with the report put in front of the } that ends runOpMode, on the same line, so every line stays where it is. */
const wrap = code => { const {at, text} = report(code); return `${HEAD}${renamed(code.slice(0, at) + text + code.slice(at))}\n}`; };
/** The playback only knows where things are in their code, so take the report back out: drop what ran in it, and move what's after it back. */
function unshift(trace, code) {
  const {at, text} = report(code), from = HEAD.length + at, to = from + text.length, move = n => n >= to ? n - text.length : n;
  return trace.filter(e => !(e.from >= from && e.from < to)).map(e => e.from === undefined ? e : {...e, from: move(e.from), to: move(e.to), ...(e.loop ? {loop: e.loop.map(move)} : {})});
}

/** one object's variables: {balls: "3", color: "red"}, or null */
const obj = (now, name) => { const f = fieldsOf(now.values[name]); return f && Object.fromEntries(f); };
const fine = now => !now.error;
const plain = code => code.replace(/\/\/.*/g, "");
const sets = (code, name, field) => new RegExp(`\\b${name}\\s*\\.\\s*${field}\\s*(=[^=]|\\+=|\\+\\+|-=|--)`).test(plain(code));
const pileCount = now => Object.keys(now.values).filter(n => obj(now, n) && "balls" in obj(now, n)).length;
const main = lines => `void runOpMode() {\n${lines.map(l => l ? `    ${l}\n` : "\n").join("")}}\n\n`;
const plan = (fields, more = "") => `class Pile {\n${fields.map(f => `    ${f}\n`).join("")}${more}}\n`;
const BALLS = "int balls = 3;", RED = 'String color = "red";', ADD = "\n    void add() {\n        balls = balls + 1;\n    }\n";
const START = "\n    Pile(int start) {\n        balls = start;\n    }\n";
const AB = ["Pile a = new Pile();", "Pile b = new Pile();"];
/** the plan says something other than 3 balls, so every pile got it */
const planChanged = (now, n = 3) => !/\bint\s+balls\s*=\s*3\s*;/.test(plain(now.code).slice(plain(now.code).search(/\bclass\s+Pile\b/))) && n;

const LINES = [
  line(["Pile ", "The kind of thing a stores. Pile is the class, so a stores a pile."], ["a", "The name of this variable.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ["new Pile()", "Makes a new pile from the plan.", /newPile\(-?\d*\)/], [END, "A semicolon. It goes at the end of the line."]),
  line(["b", "The pile to change.", NAME], [".balls", "The balls inside that pile. The dot means inside.", /\.\w+/], [" = ", "Stores what's on the right in it."], ["7", "What to store.", /[^;]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["String ", "Words."], ["color", "Every pile made from this plan gets one.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ['"red"', "What every pile starts with.", /"[^"]*"/], [END, "A semicolon. It goes at the end of the line."]),
  line(["b", "The pile to use.", NAME], [".add()", "Runs add for that pile.", /\.\w+\(\)/], [END, "A semicolon. It goes at the end of the line."])
];

const steps = [
  {
    title: "Make an object", start: main([AB[0]]) + plan([BALLS]),
    text: "A class is a plan for making something. This one is a plan for a pile, and it says every pile starts with 3 balls. <code>new Pile()</code> makes a pile from that plan, and <code>a</code> stores it. Something made from a class is called an object. Make a second pile: <code>Pile b = new Pile();</code>",
    point: (now, ok) => !ok && [/(Pile\s+a\s*=\s*new\s+Pile\s*\(\s*\)\s*;)/, "Type Pile b = new Pile(); under this"],
    done: now => fine(now) && pileCount(now) >= 2,
    needs: ["a"],
    oops: now => fine(now) && pileCount(now) < 2 && /\bPile\s+\w+\s*;/.test(plain(now.code)) && "That only makes the name. Add <code>= new Pile()</code> so there's a pile in it.",
    end: "Both piles came from the same plan, so they both start with 3 balls. You wrote the plan once, and you can make as many piles from it as you want."
  },
  {
    title: "Each one has its own", start: main([...AB, ""]) + plan([BALLS]), row: 3,
    text: "<code>balls</code> is a variable in the plan, so every pile gets its own. To get to one pile's balls, write its name, a dot, then <code>balls</code>. Give pile b 7 balls: <code>b.balls = 7;</code>",
    point: (now, ok) => !ok && !sets(now.code, "b", "balls") && [/(Pile\s+b\s*=\s*new\s+Pile\s*\(\s*\)\s*;)/, "Type b.balls = 7; under this"],
    done: now => fine(now) && obj(now, "a")?.balls === "3" && obj(now, "b")?.balls === "7" && sets(now.code, "b", "balls"),
    needs: ["a", "b"],
    oops: now => {
      const a = obj(now, "a"), b = obj(now, "b");
      if (!fine(now) || !a || !b) return "";
      if (planChanged(now)) return "That changed the plan, so every pile got it. Put the plan back to 3, and change only b with <code>b.balls = 7;</code>";
      if (sets(now.code, "a", "balls")) return "That's pile a. Leave a alone, and change <code>b.balls</code>.";
      return sets(now.code, "b", "balls") && `b has ${b.balls} now. Make it 7.`;
    },
    end: "Changing b didn't change a. They came from the same plan, but each one has its own <code>balls</code>. A variable that's part of a class like this is called a field."
  },
  {
    title: "Change the plan", start: main([...AB, "b.balls = 7;"]) + plan([BALLS, ""]), row: 8,
    text: 'Now give the plan a new field, so every pile has a color. Inside the class, under <code>int balls = 3;</code>, type <code>String color = "red";</code>',
    point: (now, ok) => ok ? [/\bcolor\s*=\s*"([^"\n]*)"/, "Try blue or green"] : [/class\s+Pile\s*\{\s*(int\s+balls\s*=\s*\d+\s*;)/, 'Type String color = "red"; under this'],
    done: now => { const a = fine(now) && obj(now, "a"), b = obj(now, "b"); return !!a && !!b && !!a.color && a.color === b.color && !!plans(now.code).Pile?.includes("color"); },
    needs: ["a", "b"],
    oops: now => {
      const a = obj(now, "a"), b = obj(now, "b");
      if (!fine(now) || !a || !b) return "";
      if (a.color !== undefined && a.color !== b.color) return "Now the piles don't match. Put the color in the plan only, so every pile gets the same one.";
      return a.color === "" && "There's nothing between the quotes. Type a color in there, like red.";
    },
    end: "You changed the plan once, and every pile got a color. That's the difference between the two: the class is the plan, and the objects are what you make with it."
  },
  {
    title: "Nothing in it", start: main([AB[0], "Pile c = null;", "c.balls = 2;"]) + plan([BALLS, RED]), fix: true,
    text: "This was supposed to make a pile with 2 balls, but it crashes. <code>null</code> means empty: the variable <code>c</code> is there, but there's no pile in it, so there's nothing to put the balls in. Make a pile for it with <code>new Pile()</code> instead of <code>null</code>.",
    point: (now, ok) => !ok && [/\bPile\s+c\s*=\s*(null)/, "Change this to new Pile()"],
    done: now => fine(now) && obj(now, "c")?.balls === "2" && sets(now.code, "c", "balls"),
    needs: ["a", "c"],
    oops: now => fine(now) && obj(now, "c") && (!sets(now.code, "c", "balls") ? "Keep <code>c.balls = 2;</code> That's the line that was crashing." : `c has ${obj(now, "c").balls} balls. It should get 2.`),
    end: "When this happens on a robot, Java calls it a <code>NullPointerException</code>. You'll see it if you forget <code>hardwareMap.get</code> for a motor. The variable is there, but there's no motor in it."
  },
  {
    title: "A plan can have methods", start: main([...AB, "a.add();"]) + plan([BALLS, RED], ADD),
    text: "A plan can have methods too, so every pile gets its own <code>add</code>. It adds a ball to the pile you call it on, so <code>a.add();</code> adds one to a. Use <code>add</code> to give b 2 more balls.",
    point: (now, ok) => !ok && [/(a\s*\.\s*add\s*\(\s*\)\s*;)/, "Type b.add(); under this"],
    done: now => fine(now) && obj(now, "a")?.balls === "4" && obj(now, "b")?.balls === "5" && !sets(now.code, "b", "balls"),
    needs: ["a", "b"],
    oops: now => {
      const a = obj(now, "a"), b = obj(now, "b");
      if (!fine(now) || !a || !b) return "";
      if (sets(now.code, "b", "balls")) return "That works, but use <code>add</code>, so the plan does the work: <code>b.add();</code>";
      if (/\bballs\s*=\s*balls\s*\+\s*1\s*;/.test(plain(now.code)) === false) return "Leave <code>add</code> how it was. It should add 1 ball.";
      if (a.balls !== "4") return "Leave <code>a.add();</code> how it was, so a has 4.";
      return b.balls === "4" ? "b has 4. Call <code>b.add();</code> one more time." : +b.balls > 5 && `b has ${b.balls}. That's too many. It should get 2 more, so 5.`;
    },
    end: "Watch it run. Inside <code>add</code>, <code>balls</code> means the balls of the pile you called it on. That's why one method works for every pile."
  },
  {
    title: "Start with your own number", start: main(["Pile a = new Pile(2);", "Pile b = new Pile(5);"]) + plan(["int balls;", RED], START),
    text: "A constructor runs when you make an object, so you can give it a number right away. It has the same name as the class, and no <code>void</code>. The number in <code>new Pile(5)</code> goes into <code>start</code>. Make b start with 9 balls.",
    point: (now, ok) => !ok && [/\bb\s*=\s*new\s+Pile\s*\(\s*(-?\d+)/, "Change this to 9"],
    done: now => fine(now) && obj(now, "a")?.balls === "2" && obj(now, "b")?.balls === "9" && !sets(now.code, "b", "balls") && /\bb\s*=\s*new\s+Pile\s*\(\s*9\s*\)/.test(plain(now.code)),
    needs: ["a", "b"],
    oops: now => {
      const a = obj(now, "a"), b = obj(now, "b");
      if (!fine(now) || !a || !b) return "";
      if (sets(now.code, "b", "balls")) return "Change the number in <code>new Pile( )</code> instead, so it starts with 9.";
      if (a.balls === b.balls && a.balls !== "2") return "That changed the constructor, so every pile gets the same number. Put back <code>balls = start;</code>";
      return a.balls !== "2" && "Leave a how it was. Only b should change.";
    },
    end: "The constructor ran once for each pile, and each time <code>start</code> was a different number. That's why <code>new Pile( )</code> has ( ) after it. It's calling the constructor."
  },
  {
    title: "Your turn", start: main(["Pile a = new Pile(2);", "Pile b = new Pile(9);", ""]) + plan(["int balls;", RED], START), row: 3, lines: LINES,
    text: 'Make a third pile called <code>c</code> that starts with 4 balls, and make it blue. You\'ll need two lines: one that makes it with <code>new</code>, and one that changes its <code>color</code>.',
    point: (now, ok) => ok ? null : !obj(now, "c") ? [{row: 3}, "Type Pile c = new Pile(4);"] : obj(now, "c").color !== "blue" && [/(Pile\s+c\s*=[^;\n]*;)/, 'Type c.color = "blue"; under this'],
    done: now => { const c = fine(now) && obj(now, "c"); return !!c && c.balls === "4" && c.color === "blue" && obj(now, "a")?.color === "red" && !sets(now.code, "c", "balls"); },
    needs: ["a", "b"],
    oops: now => {
      const c = fine(now) && obj(now, "c");
      if (!c) return "";
      if (sets(now.code, "c", "balls")) return "Give the 4 to <code>new Pile( )</code> instead of changing <code>c.balls</code>.";
      if (obj(now, "a")?.color !== "red") return "That changed the plan, so every pile changed color. Only c should be blue.";
      return c.balls !== "4" && `c has ${c.balls} balls. It should start with 4.`;
    },
    end: "You made an object, gave it a number, and changed one of its fields. Next, see why classes matter on a robot."
  }
];

export default {
  ...kinds, id: "classes", saved: "fbnf-classes", trace: true, lines: LINES, steps, wrap, unshift, headLines: HEAD.split("\n").length - 1, declared: made,
  now(session, code) {
    const values = kinds.now(session, code).values;
    return {code, values, ...(session?.host.screen?.length ? {boxes: made(code)} : {})};
  },
  status(code) {
    const color = [...plain(code).matchAll(/\bcolor\s*=\s*"([^"\n]*)"/g)].map(m => m[1].toLowerCase()).find(c => c && !COLORS.includes(c));
    const many = [...plain(code).matchAll(/\bnew\s+Pile\s*\(\s*(\d+)/g)].some(m => +m[1] > 12);
    return color ? `The picture doesn't know ${color}. Try ${COLORS.slice(0, -1).join(", ")} or ${COLORS.at(-1)}.` : many ? "That pile is as tall as the picture can show." : "";
  },
  stuck: (session, code) => made(code).length > 0 && !session.host.screen?.length && session.state === "running"
};
