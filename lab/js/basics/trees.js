// Search trees: each pile points to two more, smaller on the left and bigger on the right. Build one, look for a pile in it, then
// write the part that puts a new pile in the right spot.
import {line, END, NAME} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import kinds from "./kinds.js";
import classes, {made} from "./classes.js";
import {renamed} from "./methods.js";
import {body} from "./recursion.js";
import {grow, shape, row, sorted} from "./tree.js";

export const plain = code => code.replace(/\/\/.*/g, "");
const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
@TeleOp(name = "Trees")
public class Trees extends LinearOpMode {
public void runOpMode() { waitForStart(); theOpMode(); telemetry.addData("done", 1); telemetry.update(); while (opModeIsActive()) { idle(); } }
`;
export const main = (lines, before = "") => `${before}void runOpMode() {\n${lines.map(l => l ? `    ${l}\n` : "\n").join("")}}\n`;
const RIGHT = `            if (right == null) {
                right = new Pile(n);
            } else {
                right.add(n);
            }
`;
const adding = right => `
    void add(int n) {
        if (n < balls) {
            if (left == null) {
                left = new Pile(n);
            } else {
                left.add(n);
            }
        } else {
${right}        }
    }
`;
export const pile = (more = "") => `class Pile {
    int balls;
    Pile left;
    Pile right;

    Pile(int start) {
        balls = start;
    }
${more}}
`;
export const PILE = pile(adding(RIGHT));
/** their code. If the class isn't in it, it goes after it, where they don't see it. */
export const wrap = code => `${HEAD}${renamed(code)}${/\bclass\s+Pile\b/.test(plain(code)) ? "" : `\n${PILE}`}\n}`;

/** Takes out the pieces that would only slow the playback down: what's inside the constructor and the `quiet` methods, and, when
 *  it's about looking for something, making the piles one by one. */
export const tidy = (quiet = []) => (trace, code) => {
  grow(trace);
  const out = [], frames = [], hidden = n => quiet.includes(n);
  for (const e of trace) {
    if (e.kind === "enter") frames.push(e.name);
    const text = code.slice(e.from - HEAD.length, e.to - HEAD.length), skip = e.making || frames.some(hidden) || e.kind === "call" && hidden(e.name) || /\bwhile\b/.test(code) && /^top(\s*\.\s*(left|right))+\s*=\s*new\b/.test(text);
    if (!skip) { const n = quiet.includes("add") && e.kind === "expr" && text.match(/\.\s*add\s*\(\s*(-?\d+)/)?.[1]; out.push(n ? {...e, say: `${n} goes down the tree until it finds an empty spot.`} : e); }
    if (e.kind === "leave" || e.kind === "return") frames.pop();
  }
  return out;
};

const ends = new WeakMap();
/** what's in the variables and the tree when it's done, or when it stopped with an error */
export function now(session, code) {
  const trace = session?.rt.trace || [];
  if (!session || !trace.length) return {code, values: {}};
  if (ends.get(session)?.size !== trace.length) ends.set(session, {size: trace.length, last: grow(trace)});
  const {last} = ends.get(session), vars = last?.seen || [];
  return {code, values: Object.fromEntries(vars.map(v => [v.name, v.value])), ...(session.host.screen?.length || session.error ? {boxes: vars} : {}), ...(last ? {tree: {...last.tree, ...(last.tree.search ? {} : {here: null})}} : {})};
}

const runs = new Map();
/** runs it and gives back what's there at the end. null if it crashes or never finishes. */
export function run(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 100) runs.clear();
  const program = build(wrap(code), {trace: true}), r = program.ok ? runHeadless(program, {scene: kinds.scene, dur: 0.1}) : null;
  const out = r && !r.error && r.session.host.screen?.length ? now(r.session, code) : null;
  runs.set(code, out);
  return out;
}
export const wanting = (code, n) => code.replace(/(\bint\s+want\s*=\s*)-?\d+/, `$1${n}`);
export const WANT = /\bint\s+want\s*=\s*(-?\d+)/;
export const want = code => +(plain(code).match(WANT)?.[1] ?? NaN);
export const at = now => { const m = /balls=(-?\d+)/.exec(now?.values.at || ""); return m ? +m[1] : null; };
export const piles = now => now?.tree ? row(shape(now.tree)) : [];

/** the same class, with other numbers added */
export const planting = (code, list) => code.replace(body(code, "runOpMode"), `\n    Pile top = new Pile(${list[0]});\n${list.slice(1).map(n => `    top.add(${n});\n`).join("")}`);
const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
const LISTS = [[5, 3, 8, 6, 9], [5, 8, 6, 9, 7, 2, 4], [2, 9, 4, 7, 5, 1], [1, 2, 3, 4]];
/** the first list of numbers it gets wrong, or undefined */
const wrong = code => LISTS.find(l => { const t = run(planting(code, l)); return !t || !same(piles(t), [...l].sort((a, b) => a - b)) || !sorted(shape(t.tree)); });

const FULL = ["Pile top = new Pile(5);", "top.left = new Pile(3);", "top.right = new Pile(8);", "top.left.left = new Pile(1);", "top.left.right = new Pile(4);", "top.right.left = new Pile(6);", "top.right.right = new Pile(9);", ""];
const FIND = (n, check = "at.balls != want") => main([...FULL, `int want = ${n};`, "int looks = 1;", "Pile at = top;", "", `while (${check}) {`, "    if (want < at.balls) {", "        at = at.left;", "    } else {", "        at = at.right;", "    }", "    looks = looks + 1;", "}"]) + "\n" + pile();
const ADDS = list => ["Pile top = new Pile(5);", ...list.map(n => `top.add(${n});`)];
const HERE = [5, 3, 8, 1, 4, 6, 9];

export const LINES = [
  line(["Pile ", "The kind of thing it stores. Pile is the class."], ["top", "The pile at the top of the tree.", NAME], [" = ", ""], ["new Pile(5)", "Makes a new pile with this many balls.", /newPile\(-?\d*\)/], [END, ""]),
  line(["top.left", "The pile on the left, under the top one. The dot means inside.", /top(\.(left|right))+/], [" = ", ""], ["new Pile(3)", "Makes a new pile with this many balls.", /newPile\(-?\d*\)/], [END, ""]),
  line(["Pile ", "This variable stores another pile."], ["left", "The pile under this one, on the left. It starts as null, so there's nothing there yet.", /left|right/], [END, ""]),
  line(["int", "A whole number."], [" want", "The number of balls it's looking for."], [" = ", ""], ["4", "Change this to look for something else.", /-?\d+/], [END, ""]),
  line(["Pile ", ""], ["at", "The pile it's looking at right now."], [" = ", ""], ["top", "It starts at the top of the tree."], [END, ""]),
  line(["while (", "Keeps going as long as this is true."], ["at.balls != want", "True while the pile it's looking at isn't the one you want.", /[^)]+/], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["want < at.balls", "What you want is smaller, so it has to be on the left."], [") {", ""]),
  line(["at", "The pile it's looking at right now."], [" = ", ""], ["at.left", "The pile under it, on this side.", /at\.(left|right)/], [END, ""]),
  line(["looks", ""], [" = ", ""], ["looks + 1", "One more look."], [END, ""]),
  line(["top.add", "Gives this number to the top pile, and it finds the spot."], ["(3)", "How many balls the new pile has.", /\(-?\d*\)/], [END, ""]),
  line(["if (", "Only runs the part inside if this is true."], ["n < balls", "The new number is smaller than this pile's, so it goes left."], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["left == null", "True when there's no pile on that side yet.", /(left|right)==null/], [") {", ""]),
  line(["left", "This pile's left or right side.", /left|right/], [" = ", ""], ["new Pile(n)", "The spot is empty, so the new pile goes here."], [END, ""]),
  line(["left", "The pile that's already on that side.", /left|right/], [".add(n)", "Asks that pile to find a spot for it. add calls itself, like in the recursion lesson."], [END, ""])
];

/** what's inside the else that goes with if (n < balls), and the row it starts on */
function rightSide(code) {
  const lines = plain(code).split("\n"), start = lines.findIndex(l => /if\s*\(\s*n\s*<\s*balls\s*\)/.test(l));
  if (start < 0) return null;
  for (let i = start, depth = 0; i < lines.length; i++) {
    const out = /^\s*\}\s*else\s*\{\s*$/.test(lines[i]) && depth === 1;
    if (out) {
      const inside = [];
      for (let k = i + 1, d = 1; k < lines.length; k++) {
        d += (lines[k].match(/\{/g) || []).length - (lines[k].match(/\}/g) || []).length;
        if (d <= 0) break;
        inside.push(lines[k]);
      }
      return {row: i, inside};
    }
    depth += (lines[i].match(/\{/g) || []).length - (lines[i].match(/\}/g) || []).length;
  }
  return null;
}
const PARTS = [
  [/^if\(right==null\)\{/, "Type if (right == null) {"],
  [/right=newPile\(n\);/, "Type right = new Pile(n);"],
  [/\}else\{/, "Type } else {"],
  [/right\.add\(n\);/, "Type right.add(n);"],
  [/\}$/, "Type }"]
];

const steps = [
  {
    title: "Left and right", start: main(["Pile top = new Pile(5);", "top.left = new Pile(3);"]) + "\n" + pile(), row: 2, lines: LINES, needs: ["top"],
    text: "Sorted piles are fast to search, but adding a new one in the middle means moving every pile after it over. A tree fixes that. Look at the <code>Pile</code> class: each pile can store two more piles, <code>left</code> and <code>right</code>. The rule is: smaller goes on the left, bigger goes on the right. 3 is smaller than 5, so it's on the left. Now add a pile with 8 on the right.",
    point: (now, ok) => !ok && !/top\s*\.\s*right\s*=/.test(plain(now.code)) && [/(top\s*\.\s*left\s*=\s*new\s+Pile\s*\([^)\n]*\)\s*;)/, "Type top.right = new Pile(8); under this"],
    done: now => { const t = !now.error && now.tree && shape(now.tree); return !!t && t.balls === 5 && t.left?.balls === 3 && t.right?.balls === 8; },
    oops: now => {
      const t = !now.error && now.tree && shape(now.tree);
      if (!t) return "";
      if (t.balls !== 5) return "Leave the top pile at 5, and add the new one with <code>top.right = new Pile(8);</code>";
      if (t.left && t.left.balls >= 5) return `${t.left.balls} isn't smaller than 5, so it doesn't go on the left. Leave <code>top.left</code> at 3, and use <code>top.right</code> for the 8.`;
      if (t.left?.balls !== 3) return "Leave <code>top.left</code> how it was, with 3 in it.";
      if (t.right) return t.right.balls < 5 ? `${t.right.balls} is smaller than 5, so it can't go on the right. Make it 8.` : `That works, since ${t.right.balls} ${t.right.balls === 5 ? "isn't smaller than" : "is bigger than"} 5. Make it 8, so it matches the next step.`;
      return /new\s+Pile\s*\(\s*8\s*\)/.test(plain(now.code)) ? "You made a pile with 8, but it isn't in the tree yet. Store it in <code>top.right</code>." : "";
    },
    end: "That's a tree. It's drawn upside down, with the top pile first and the rest under it. Each of those piles has its own <code>left</code> and <code>right</code> too, so it can keep growing. Until you put a pile there, they're <code>null</code>."
  },
  {
    title: "Look for a pile", start: FIND(4), lines: LINES, row: 9, needs: ["top", "at", "looks"],
    text: "This tree has 7 piles. <code>top.left.left</code> means go left, then left again. To look for 4, start at the top. 4 is smaller than 5, so it has to be on the left, and you can skip the whole right side. <code>at</code> is the pile it's looking at, in yellow. The ones it skips turn gray. Watch it, then change <code>want</code> to 9.",
    point: (now, ok) => !ok && [WANT, "Change this to 9"],
    done: now => !now.error && want(now.code) === 9 && at(now) === 9 && now.values.looks === "3",
    oops: now => {
      const n = want(now.code);
      if (now.error) return !HERE.includes(n) && /null/.test(now.error) ? `There's no pile with ${n}, so it went off the end of the tree. That's coming up next. For now, look for 9.` : "";
      return at(now) !== null && n !== 4 && (n === 9 ? "It should find 9 in 3 looks. Leave the rest how it was, or press Start over." : `It found ${n} in ${now.values.looks} look${now.values.looks === "1" ? "" : "s"}. Now look for 9.`);
    },
    end: "5, then 8, then 9: 3 looks. Each look skips one whole side, just like binary search. With 7 piles, it never takes more than 3."
  },
  {
    title: "It isn't there", start: FIND(7), lines: LINES, fix: true,
    text: "There's no pile with 7. Watch: it goes to 5, then 8, then 6, then right again. There's nothing there, so <code>at</code> is <code>null</code>, and asking <code>null</code> for its <code>balls</code> crashes. It has to stop when there are no more piles. Change the <code>while</code> so it keeps going only while <code>at != null</code> and the pile isn't the one you want. You need <code>&amp;&amp;</code>, like in the searching lesson.",
    point: (now, ok) => !ok && !/&&/.test(plain(now.code)) && [/\bwhile\s*\(\s*(at\s*\.\s*balls\s*!=\s*want)\s*\)/, "Change this to at != null && at.balls != want"],
    done: now => !now.error && !now.stuck && want(now.code) === 7 && now.values.at === "null" && HERE.every(n => at(run(wanting(now.code, n))) === n),
    oops: now => {
      const code = plain(now.code);
      if (now.error && /at\s*\.\s*balls\s*!=\s*want\s*&&\s*at\s*!=\s*null/.test(code)) return "Java checks the left side of <code>&amp;&amp;</code> first, so it asks <code>null</code> for its <code>balls</code> before it checks for <code>null</code>. Put <code>at != null</code> first.";
      if (now.error && /\|\|/.test(code)) return "<code>||</code> means \"or\", so it keeps going even when <code>at</code> is <code>null</code>. Use <code>&amp;&amp;</code>.";
      if (now.error) return "";
      if (want(now.code) !== 7) return "Leave <code>want</code> at 7, so you can see what happens when it isn't there.";
      return HERE.some(n => at(run(wanting(now.code, n))) !== n) && "It doesn't crash, but now it can't find the piles that are there. Use <code>at != null &amp;&amp; at.balls != want</code>, and leave the rest how it was.";
    },
    end: "Now it stops at the end of the tree, and <code>at</code> is <code>null</code>. That's how you know 7 isn't there. It only took 3 piles to find out, not all 7."
  },
  {
    title: "It finds its own spot", start: main(ADDS([3, 8, 4])) + "\n" + PILE, row: 4, lines: LINES, needs: ["top"],
    text: "Writing <code>top.left.right</code> for every pile would get old fast. So <code>add</code> finds the spot. It checks if the new number is smaller, and picks a side. If that side is empty, the new pile goes there. If there's already a pile, it calls <code>add</code> on that one. That's recursion: every pile does the same small job. Watch where the 4 goes, then add a 6.",
    point: (now, ok) => !ok && !/\badd\s*\(\s*6\s*\)/.test(plain(now.code)) && [/(top\s*\.\s*add\s*\(\s*4\s*\)\s*;)/, "Type top.add(6); under this"],
    done: now => !now.error && piles(now).includes(6) && [3, 4, 5, 8].every(n => piles(now).includes(n)) && wrong(now.code) === undefined && /top\s*\.\s*add\s*\(\s*6\s*\)/.test(plain(now.code)),
    oops: now => {
      if (now.error) return "";
      const got = piles(now);
      if (wrong(now.code) !== undefined) return "Leave the <code>add</code> method how it was. You only need one new line, in <code>runOpMode</code>.";
      if (![3, 4, 5, 8].every(n => got.includes(n))) return "Keep the piles that were there, and add one more line under them: <code>top.add(6);</code>";
      if (got.includes(6)) return "That works, but let <code>add</code> find the spot: <code>top.add(6);</code>";
      return got.length > 4 && `It put ${got.find(n => ![3, 4, 5, 8].includes(n)) ?? "that one"} in the right spot. Now add a 6.`;
    },
    end: "6 is bigger than 5, so it went right. There was already an 8 there, and 6 is smaller than 8, so it went to the left of it. Nothing else had to move."
  },
  {
    title: "Your turn", start: main(ADDS([3, 8, 6, 9])) + "\n" + pile(adding("\n")), row: 25, lines: LINES, needs: ["top"],
    text: "Someone only wrote the left side of <code>add</code>, so 8, 6 and 9 never make it into the tree. Fill in the <code>else</code>. It's the same as the left side: if <code>right</code> is <code>null</code>, put a new pile there. If it isn't, call <code>right.add(n)</code>.",
    coach(code) {
      const side = rightSide(code);
      if (!side) return null;
      const lines = side.inside.map(l => l.replace(/\s/g, "")), text = lines.join("");
      if (text && !PARTS[0][0].test(text)) return null;
      const rowAt = n => { for (let k = 0, sum = 0; k < lines.length; k++) { sum += lines[k].length; if (sum >= n) return side.row + 1 + k; } return side.row + lines.length; };
      let from = 0;
      for (const [is, say] of PARTS) {
        const m = text.slice(from).match(is);
        if (!m) return !from ? [side.row + 1, say] : /else/.test(say) && text[from] === "}" ? [rowAt(from + 1), "Change this } to } else {"] : [rowAt(from), say.replace("Type", "Under this, type")];
        from += m.index + m[0].length;
      }
      return null;
    },
    point: (now, ok) => ok && [/(top\s*\.\s*add\s*\(\s*9\s*\)\s*;)/, "Try adding more"],
    done: now => !now.error && !now.stuck && wrong(now.code) === undefined && [3, 5, 6, 8, 9].every(n => piles(now).includes(n)),
    oops: now => {
      const side = rightSide(now.code), text = side?.inside.join("").replace(/\s/g, "") ?? "";
      if (now.error && /right\.add\(n\)/.test(text) && !/right==null/.test(text)) return "There's no pile on the right yet, so there's nothing to call <code>add</code> on. Check <code>if (right == null)</code> first, and make one.";
      if (now.error || !text) return "";
      if (/right=newPile\(n\)/.test(text) && !/right==null/.test(text)) return "Now every new pile replaces the one that was on the right, and everything under it is gone. Only make a new one <code>if (right == null)</code>.";
      if (/left/.test(text)) return "This is the side for bigger numbers, so use <code>right</code> in here, not <code>left</code>.";
      if (/right!=null/.test(text)) return "That's backward. Make a new pile when <code>right == null</code>, and call <code>right.add(n)</code> in the <code>else</code>.";
      if (/right=newPile\(n\)/.test(text) && !/right\.add\(n\)/.test(text)) return "The first one on the right works, but the rest get lost. When there's already a pile there, give it the number: <code>else { right.add(n); }</code>";
      if (steps[4].coach(now.code)) return "";                 // they're in the middle of typing it
      const bad = wrong(now.code);
      if (bad) return `It doesn't work for every number yet. When you add ${bad.join(", ")}, they don't all end up in the right spot. Compare it to the left side.`;
      return "The <code>add</code> method works. Keep 5, 3, 8, 6 and 9 in the tree.";
    },
    end: "That's a search tree, and you wrote the part that builds it. Programmers call each spot in the tree a node, and the one at the top the root. Next, see why search trees matter."
  }
];

export default {
  ...classes, id: "trees", saved: "fbnf-trees", trace: true, lines: LINES, steps, wrap, now, unshift: tidy(), upgrade: undefined, headLines: HEAD.split("\n").length - 1,
  declared: code => made(/\bclass\s+Pile\b/.test(plain(code)) ? code : `${code}\n${PILE}`),
  status: code => (plain(code).match(/\bnew\s+Pile\s*\(\s*\d|\.\s*add\s*\(\s*\d/g) || []).length > 25 ? "That's a big tree. It might be hard to read." : "",
  stuck: session => !session.host.screen?.length && session.state === "running"
};
