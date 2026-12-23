// More with search trees: the smallest and biggest pile, then two methods that ask every pile in the tree, count and height.
import {line, END} from "../parts/common.js";
import trees, {LINES as TREE, PILE, main, plain, tidy, now, run, at, piles} from "./trees.js";
import {body} from "./recursion.js";
import {depth, shape} from "./tree.js";

const adds = list => [`Pile top = new Pile(${list[0]});`, ...list.slice(1).map(n => `top.add(${n});`)];
const FIRST = main([...adds([5, 3, 8, 1, 9]), "", "Pile at = top;", "", "while (at.left != null) {", "    at = at.left;", "}"]);
const withMethod = text => PILE.replace(/\}\n$/, `\n${text}}\n`);
const RIGHT = ["if (right != null) {", "total = total + right.count();", "}"];
const COUNT = `    int count() {
        int total = 1;
        if (left != null) {
            total = total + left.count();
        }

        return total;
    }
`;
const HEIGHT = `    int height() {
        int a = 0;
        int b = 0;
        if (left != null) {
            a = left.height();
        }
        if (right != null) {
            b = right.height();
        }
        return Math.max(a, b) + 1;
    }
`;
const LISTS = [[5, 3, 8, 1, 9], [4], [1, 2, 3, 4], [6, 2, 9, 1, 4, 8, 3], [5, 7, 6]];
/** what `name` ends up as with these numbers in the tree */
const asked = (code, list, name, method) => +run(code.replace(body(code, "runOpMode"), `\n    ${adds(list).join("\n    ")}\n    int ${name} = top.${method}();\n`))?.values[name];
const tall = list => { let t = null; const put = (t, n) => !t ? {balls: n, left: null, right: null} : (n < t.balls ? t.left = put(t.left, n) : t.right = put(t.right, n), t); for (const n of list) t = put(t, n); return depth(t); };
const uncounted = code => LISTS.find(l => asked(code, l, "many", "count") !== l.length);
const unmeasured = code => LISTS.find(l => asked(code, l, "tall", "height") !== tall(l));

const LINES = [
  ...TREE,
  line(["while (", "Keeps going as long as this is true."], ["at.left != null", "True while there's still a pile on that side.", /at\.(left|right)!=null/], [") {", ""]),
  line(["int ", ""], ["many", "How many piles are in the tree."], [" = ", ""], ["top.count()", "Asks the top pile, and it asks the rest."], [END, ""]),
  line(["int ", ""], ["tall", "How many levels the tree has."], [" = ", ""], ["top.height()", "Asks the top pile, and it asks the rest."], [END, ""]),
  line(["int ", ""], ["total", "How many piles there are from this one down."], [" = ", ""], ["1", "It counts itself first."], [END, ""]),
  line(["if (", "Only runs the part inside if this is true."], ["left != null", "True when there's a pile on that side.", /(left|right)!=null/], [") {", ""]),
  line(["total", ""], [" = ", ""], ["total + left.count()", "Adds how many piles are on that side.", /total\+(left|right)\.count\(\)/], [END, ""]),
  line(["return ", "Sends the answer back to the pile that asked."], ["total", "This pile, plus everything under it."], [END, ""]),
  line(["int ", ""], ["a", "How tall the left side is."], [" = ", ""], ["0", "No pile there yet, so 0."], [END, ""]),
  line(["int ", ""], ["b", "How tall the right side is."], [" = ", ""], ["0", "No pile there yet, so 0."], [END, ""]),
  line(["a", "How tall the left side is."], [" = ", ""], ["left.height()", "Asks the pile on the left how tall it is."], [END, ""]),
  line(["b", "How tall the right side is."], [" = ", ""], ["right.height()", "Asks the pile on the right how tall it is."], [END, ""]),
  line(["return ", "Sends the answer back to the pile that asked."], ["Math.max(a, b)", "The bigger one of the two."], [" + 1", "Plus 1 for this pile."], [END, ""])
];
const lost = (code, ...names) => { const n = names.find(n => !body(code, n)); return n && `The <code>${n}</code> method is gone. Press Start over to get it back.`; };

const steps = [
  {
    title: "Smallest and biggest", start: FIRST, row: 9, lines: LINES, needs: ["top", "at"],
    text: "Smaller always goes on the left. So to find the smallest pile, start at the top and keep going left until there's nothing on the left. You don't have to compare any numbers. The <code>Pile</code> class is still there, just not shown. Watch it find 1. Now make it find the biggest pile instead: change both <code>left</code>s to <code>right</code>.",
    point(now, ok) {
      if (ok) return null;
      const code = plain(now.code);
      return /\bwhile\s*\(\s*at\s*\.\s*left\b/.test(code) ? [/\bwhile\s*\(\s*at\s*\.\s*(left)\b/, "Change this to right"] : /\bat\s*=\s*at\s*\.\s*left\b/.test(code) && [/\bat\s*=\s*at\s*\.\s*(left)\b/, "Change this to right"];
    },
    done: now => { const p = !now.error && piles(now), code = plain(now.code); return !now.stuck && !!p && p.length > 1 && at(now) === Math.max(...p) && /while\s*\(\s*at\s*\.\s*right\s*!=\s*null\s*\)/.test(code) && /\bat\s*=\s*at\s*\.\s*right\s*;/.test(code); },
    oops: now => {
      const code = plain(now.code), l = (code.match(/\bat\s*\.\s*left\b/g) || []).length, r = (code.match(/\bat\s*\.\s*right\b/g) || []).length;
      if (l === 1 && r === 1) return `Now it checks one side and moves to the other${now.error ? ", so it crashes" : ""}. Change both of them to <code>right</code>.`;
      if (now.error || !now.tree) return "";
      if (piles(now).length < 2) return "Put a few more piles in the tree, so there's something to find.";
      return l !== 2 && "Leave the rest how it was. Only change <code>left</code> to <code>right</code>, in both spots.";
    },
    end: "5, 8, 9. The biggest is always all the way to the right, and the smallest is all the way to the left. If the tree spreads out, that's O(log n) too."
  },
  {
    title: "Count the piles", start: main([...adds([5, 3, 8, 1, 9]), "int many = top.count();"]) + "\n" + withMethod(COUNT), row: 39, lines: LINES, needs: ["top", "many"],
    text: "How many piles are in the tree? There's no list to loop through, so ask the top pile. <code>count</code> starts at 1, for itself. If there's a pile on the left, it asks that one to count, and adds its answer. Every pile does the same thing. But there are 5 piles and it only gets 3, because nobody wrote the right side. Write it under the left side.",
    coach(code) {
      const lines = plain(code).split("\n").map(l => l.replace(/\s/g, "")), start = lines.findIndex(l => l.startsWith("intcount("));
      const left = lines.findIndex((l, i) => i > start && l === "total=total+left.count();");
      if (start < 0 || left < 0) return null;
      const end = lines.findIndex((l, i) => i > left && l.startsWith("return")), part = lines.slice(left + 2, end), typed = part.join("");
      if (end < 0) return null;
      if (!typed) return part.length ? [left + 2, `Type ${RIGHT[0]}`] : [left + 1, `Under this, type ${RIGHT[0]}`];
      const want = RIGHT.map(l => l.replace(/\s/g, "")), k = part.findIndex(l => l === want[0]);
      if (k < 0) return null;
      const rest = part.slice(k + 1).join("");
      if (!rest || rest === "}") return [left + 2 + k, `Under this, type ${RIGHT[1]}`];
      return rest === want[1] ? [left + 2 + part.findIndex(l => l === want[1]), "Under this, type }"] : null;
    },
    point: (now, ok) => ok && [/(top\s*\.\s*add\s*\(\s*9\s*\)\s*;)/, "Try adding more"],
    done: now => !now.error && !now.stuck && !!body(now.code, "count") && uncounted(now.code) === undefined && +now.values.many === piles(now).length && piles(now).length > 1,
    oops: now => {
      const code = body(now.code, "count").replace(/\s/g, "");
      if (lost(now.code, "count", "add")) return lost(now.code, "count", "add");
      if (/right\.count\(\)/.test(code) && !/right!=null/.test(code)) return "A pile with nothing on its right can't ask <code>null</code> to count. Check <code>if (right != null)</code> first.";
      if (now.error || steps[1].coach(now.code)) return "";
      if (/total=right\.count\(\)/.test(code)) return "That replaces the total, so the piles it already counted are gone. Add to it: <code>total = total + right.count();</code>";
      if ((code.match(/left\.count\(\)/g) || []).length > 1) return "That counts the left side twice. This part is for <code>right</code>.";
      const bad = uncounted(now.code);
      if (bad && code.includes("right.count()")) return `With ${bad.join(", ")} in the tree, it should be ${bad.length}, and it gets ${asked(now.code, bad, "many", "count") || "nothing"}. Compare it to the left side.`;
      return bad ? "" : "<code>count</code> works. Leave <code>int many = top.count();</code> as the last line in <code>runOpMode</code>.";
    },
    end: "5 piles. Each one counted itself, plus whatever its left and right sides said. You can add up all the balls the same way: start <code>total</code> at <code>balls</code> instead of 1."
  },
  {
    title: "How tall is it?", start: main([...adds([5, 3, 8, 1]), "int tall = top.height();"]) + "\n" + withMethod(HEIGHT), row: 4, lines: LINES, needs: ["top", "tall"],
    text: "The most looks it ever takes to find something is how many levels the tree has. That's called its height. Each pile asks both sides how tall they are. <code>Math.max(a, b)</code> gives back the bigger one, and it adds 1 for itself. This tree is 3 tall: 5, 3, 1. Add one pile that makes it 4 tall.",
    point: (now, ok) => !ok && piles(now).length === 4 && [/(top\s*\.\s*add\s*\(\s*1\s*\)\s*;)/, "Type top.add(0); under this"],
    done: now => !now.error && !now.stuck && +now.values.tall === 4 && depth(shape(now.tree)) === 4 && unmeasured(now.code) === undefined,
    oops: now => {
      if (now.error) return "";
      if (lost(now.code, "height", "add")) return lost(now.code, "height", "add");
      if (unmeasured(now.code)) return "Now <code>height</code> doesn't get the right answer for every tree. Press Start over, and only add a pile.";
      const d = now.tree ? depth(shape(now.tree)) : 0, n = piles(now).length;
      if (d !== +now.values.tall) return "That pile got added after it measured. Put it above <code>int tall = top.height();</code>";
      return n !== 4 && (d > 4 ? `Now it's ${d} tall. Take some out, so it's 4.` : `${n} piles, and it's ${d} tall. To get to 4, it has to go under the 1, so try 0.`);
    },
    end: "5 piles, and it's 4 tall. They could fit in 3 levels, so this tree is starting to lean. A tree that stays as short as it can is called balanced. Some trees move their piles around to stay balanced whenever you add one. AVL trees and red-black trees both do that, and Java's <code>TreeMap</code> is a red-black tree."
  }
];

export default {...trees, id: "treework", saved: "fbnf-treework", lines: LINES, steps, unshift: tidy(["add"]), now};
