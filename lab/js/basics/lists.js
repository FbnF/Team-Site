// ArrayList: a list that grows and shrinks. Adding, reading, changing and taking out, and the loop that skips one.
import {line, END, NAME} from "../parts/common.js";
import kinds, {outside, variables} from "./kinds.js";
import {result, same} from "./sorting.js";

/** every ArrayList made outside { }: [{kind: "ArrayList<Integer>", name}] */
export const lists = code => [...outside(code).matchAll(/\b(?:Array)?List\s*<\s*(\w+)\s*>\s*([A-Za-z_]\w*)\s*=/g)].map(([, of, name]) => ({kind: `ArrayList<${of}>`, name}));
const declared = code => { const text = outside(code), at = v => text.search(new RegExp(`\\b${v.name}\\s*=`)); return [...variables(code), ...lists(code)].sort((a, b) => at(a) - at(b)); };
// afterward it reports each one, [3, 1, 4], so the page can show what's in it
const wrap = code => kinds.wrap(`${code}\n${lists(code).map(l => `telemetry.addData("${l.name}", ${l.name});`).join(" ")}`);

export const plain = code => code.replace(/\/\/.*/g, "");
/** "[3, 1, 4]" as [3, 1, 4], or null */
export const nums = text => /^\[.*\]$/.test(text || "") ? text.length > 2 ? text.slice(1, -1).split(", ").map(Number) : [] : null;
const piles = now => nums(now.values.piles);
const ADDS = /(?:^[ \t]*piles\s*\.\s*add\s*\(\s*-?\d+\s*\)\s*;[ \t]*\n?)+/m;
const adds = list => list.map(n => `piles.add(${n});\n`).join("");
/** the same code, starting with other piles */
export const using = (code, list) => code.replace(ADDS, adds(list));
/** the piles they add at the top */
const typed = code => [...(plain(code).match(ADDS)?.[0] || "").matchAll(/-?\d+/g)].map(m => +m[0]);
const after = (code, list) => nums(result(lesson, using(code, list))?.piles);
const TRIES = [[3, 0, 0, 4], [0, 0, 0], [0, 1, 0, 0, 2], [1, 2], [0], [3, 8, 7, 1], [9, 9, 9, 2], [6, 5], [4, 7]];
/** the first row of piles where it doesn't leave just the ones to keep, or undefined */
const wrong = (code, keep) => TRIES.find(t => !same(after(code, t), t.filter(keep)));
const said = list => `<code>[${list.join(", ")}]</code>`;

const NEW = "ArrayList<Integer> piles = new ArrayList<>();\n", make = list => NEW + adds(list);
const EACH = "for (int i = 0; i < piles.size(); i++) {\n";
const FOR_ARRAY = `${make([3, 1, 4])}int total = 0;\n\nfor (int i = 0; i < piles.length; i++) {\n    total = total + piles[i];\n}\n`;
const SKIPS = `${make([3, 0, 0, 4])}\n${EACH}    if (piles.get(i) == 0) {\n        piles.remove(i);\n    }\n}\n`;
const MINE = `${make([3, 8, 7, 1])}\n${EACH}\n}\n`;
const INSIDE = ["if (piles.get(i) > 5) {", "piles.remove(i);", "i--;"], tight = s => s.replace(/\s/g, "");

const LINES = [
  line(["ArrayList", "A list that can grow and shrink."], ["<Integer>", "What goes in it. Integer means whole numbers, like int."], [" ", ""], ["piles", "The name of the list.", NAME], [" = new ArrayList", "Makes a new, empty one."], ["<>()", "The <> means the same kind as on the left."], [END, ""]),
  line(["piles", "The list."], [".add(", "Puts one at the end."], ["3", "What to put in.", /-?\d+/], [");", ""]),
  line(["piles", "The list."], [".set(", "Changes one that's already in it."], ["0", "Which one. The first one is 0.", /\w+/], [", ", ""], ["6", "What to change it to.", /-?\d+/], [");", ""]),
  line(["int ", "A whole number."], ["last", "The name of this variable.", NAME], [" = ", ""], ["piles.get(", "Reads one, without changing it."], ["2", "Which one. The first one is 0.", /\w+/], [");", ""]),
  line(["piles", "The list."], [".remove(", "Takes one out. Everything after it moves down one."], ["0", "Which one. The first one is 0.", /\w+/], [");", ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int i = 0;", "Starts at the first one.", /inti=\d+;/], [" i < piles.size();", "size() is how many are in the list right now.", /i<[^;]+;/], [" i++", "On to the next one."], [") {", ""]),
  line(["total", "The variable to change."], [" = ", ""], ["total + ", "What's in total now, plus this pile."], ["piles.get(i)", "The pile i is on.", /piles(\.get\(i\)|\[i\])/], [END, ""]),
  line(["if (", "Only runs the part inside if this is true."], ["piles.get(i)", "The pile i is on."], [" == 0", "What it checks.", /(==|>|<)\d+/], [") {", ""]),
  line(["i--", "Takes 1 away from i."], [END, ""])
];

const SET = /\bpiles\s*\.\s*set\s*\(\s*(-?\d+)/, REMOVE = /\bpiles\s*\.\s*remove\s*\(\s*(-?\d+)/, COUNTER = /\bi\s*(--|-=\s*1|=\s*i\s*-\s*1)/;
const steps = [
  {
    title: "It just grows", start: make([3, 1, 4]), lines: LINES, needs: ["piles"],
    text: "Remember how much work it was to add a pile to an array? You had to make a bigger one and copy everything over. An <code>ArrayList</code> does that for you. <code>&lt;Integer&gt;</code> says it's a list of whole numbers. It can't say <code>int</code> in there, so Java has a word that means the same thing. It starts out empty, and <code>add</code> puts one at the end. Watch it grow, then add a pile of 2.",
    point: (now, ok) => !ok && ["end", "Type piles.add(2);"],
    done: now => !now.error && same(piles(now), [3, 1, 4, 2]),
    oops: now => { const p = !now.error && piles(now); return !!p && !same(p, [3, 1, 4]) && (same(p.slice(0, 3), [3, 1, 4]) && p.length === 4 ? `That adds a pile of ${p[3]}. Make it 2.` : `Now it's ${said(p)}. It should be the 3 piles from before, then a 2 at the end.`); },
    end: "One line, and it has 4 spots. You never had to say how many it needs. Inside, it's still an array. When that one fills up, Java makes a bigger one and copies everything over, just like you did."
  },
  {
    title: "Read one, change one", start: `${make([3, 1, 4])}\npiles.set(0, 6);\nint last = piles.get(2);\n`, lines: LINES, needs: ["piles", "last"],
    text: "With an array, you'd write <code>piles[2]</code>. An <code>ArrayList</code> has methods for that instead. <code>piles.get(2)</code> reads number 2, and <code>piles.set(0, 6)</code> changes number 0 to 6. They still count from 0. Right now the first pile gets the 6. Change it so the middle pile gets it.",
    point: (now, ok) => !ok && [SET, "Change this to 1"],
    done: now => !now.error && same(piles(now), [3, 6, 4]) && SET.test(plain(now.code)) && same(typed(now.code), [3, 1, 4]),
    oops: now => {
      if (now.error) return "";
      if (!same(typed(now.code), [3, 1, 4])) return "Leave the <code>add</code> lines how they were. Only change the first number in <code>piles.set</code>.";
      if (!SET.test(plain(now.code))) return "Keep the <code>piles.set</code> line. That's the one that changes a pile.";
      const p = piles(now);
      return same(p, [6, 1, 4]) ? "" : same(p, [3, 1, 6]) ? "That's the last pile. Count from 0: the first one is 0, so the middle one is 1." : `Now it's ${said(p)}. The first number is which pile, and the second is how many balls. It should be <code>piles.set(1, 6);</code>`;
    },
    end: "<code>set</code> changes one that's already there. <code>add</code> puts in a new one. If you mix them up on an empty list, Java stops with an error, because there's nothing there to change."
  },
  {
    title: "From an array to a list", first: `${make([3, 1, 4])}int total = 0;\n`, start: FOR_ARRAY, lines: LINES, fix: true, needs: ["piles", "total"],
    text: "This is the loop from the arrays lesson that adds up the piles, but now <code>piles</code> is an <code>ArrayList</code>, and it won't even run. An <code>ArrayList</code> has <code>size()</code> instead of <code>length</code>, and <code>get(i)</code> instead of <code>[i]</code>. Fix both.",
    point(now, ok) {
      if (ok) return null;
      const code = plain(now.code);
      return /piles\s*\.\s*length/.test(code) ? [/(piles\s*\.\s*length(\s*\(\s*\))?)/, "Change this to piles.size()"] : /piles\s*\[/.test(code) && [/(piles\s*\[\s*\w*\s*\])/, "Change this to piles.get(i)"];
    },
    done: now => !now.error && !now.stuck && +now.values.total === piles(now).reduce((a, b) => a + b, 0) && [[3, 1, 4], [2, 9], [5, 5, 5, 5]].every(t => +result(lesson, using(now.code, t))?.total === t.reduce((a, b) => a + b, 0)),
    oops: now => {
      if (now.error) return "";
      if (!/\bfor\s*\(/.test(plain(now.code))) return "Keep the loop, so it still works when the piles change.";
      const sum = piles(now).reduce((a, b) => a + b, 0);
      return +now.values.total !== sum ? `<code>total</code> is ${now.values.total}, but the piles add up to ${sum}. The loop should go while <code>i &lt; piles.size()</code>, and add <code>piles.get(i)</code> each time.` : "It's right for these piles, but it has to work for any of them. Use <code>i &lt; piles.size()</code>, and add <code>piles.get(i)</code> each time.";
    },
    end: "Same loop, different words. Everyone mixes these up, so when Java says it can't find <code>length</code>, check if it's an array or a list."
  },
  {
    title: "Take one out", start: `${make([3, 1, 4, 2])}\npiles.remove(0);\n`, lines: LINES, needs: ["piles"],
    text: "An array can't get smaller, but a list can. <code>piles.remove(0)</code> takes out the first pile. Watch what happens to the rest: everything after it moves down one, so the pile that was number 1 is number 0 now. Change it to take out the pile with 4 balls instead.",
    point: (now, ok) => !ok && [REMOVE, "Change this to 2"],
    done: now => !now.error && same(piles(now), [3, 1, 2]) && same(typed(now.code), [3, 1, 4, 2]),
    oops: now => {
      const code = plain(now.code), n = code.match(REMOVE)?.[1];
      if (now.error) return n === "4" ? "<code>remove</code> doesn't want how many balls are in it. It wants which number it is. Count from 0: 3 is number 0, 1 is number 1, so 4 is number 2." : "";
      if (!same(typed(now.code), [3, 1, 4, 2])) return "Leave the <code>add</code> lines how they were, and let <code>remove</code> take it out.";
      if (n === undefined) return "Keep the <code>piles.remove</code> line. That's the one that takes a pile out.";
      return n !== "0" && `That took out the pile with ${{1: 1, 3: 2}[n] ?? "the wrong number of"} balls. The one with 4 is number 2.`;
    },
    end: "4 is gone, and 2 moved down to fill the gap. There's never an empty spot in the middle. Remember that, because it causes the next bug."
  },
  {
    title: "It skips one", start: SKIPS, lines: LINES, fix: true, needs: ["piles"],
    text: "This should take out every empty pile. There are two, but one is still there at the end. Watch <code>i</code>. When it takes out number 1, the next empty pile moves down into number 1. Then <code>i++</code> goes on to number 2, so it never looks at the one that moved. After you take one out, go back one with <code>i--</code>.",
    point: (now, ok) => !ok && !COUNTER.test(plain(now.code)) && [/(piles\s*\.\s*remove\s*\(\s*i\s*\)\s*;)/, "Under this, type i--;"],
    done: now => !now.error && !now.stuck && wrong(now.code, n => n !== 0) === undefined,
    whenStuck: () => "Now it never ends. <code>i--</code> happens every time, so it cancels out <code>i++</code>. Put it inside the <code>if</code>, right under <code>piles.remove(i);</code>",
    oops: now => {
      const code = tight(plain(now.code));
      if (/i--;piles\.remove\(i\)/.test(code)) return "<code>i--</code> comes too early, so it takes out the wrong pile. Put it under <code>piles.remove(i);</code>";
      if (now.error) return "";
      if (/i--/.test(code) && /i--\)\{/.test(code) && !/inti=piles\.size\(\)-1/.test(code)) return "To go backward, start at the last pile: <code>int i = piles.size() - 1</code>. Or keep the loop how it was, and put <code>i--;</code> under <code>piles.remove(i);</code>";
      const bad = wrong(now.code, n => n !== 0), got = bad && after(now.code, bad);
      if (!bad || !same(typed(now.code), [3, 0, 0, 4]) && !COUNTER.test(code)) return "That hides the bug, but it's still there. Put back two empty piles in a row, and fix the loop.";
      return code !== tight(SKIPS) && (got ? `With ${said(bad)}, it should leave ${said(bad.filter(n => n))}, but it leaves ${said(got)}. Put <code>i--;</code> right under <code>piles.remove(i);</code>` : `With ${said(bad)}, it crashes or never ends. Put <code>i--;</code> right under <code>piles.remove(i);</code>`);
    },
    end: "Now it looks at number 1 again, and catches the one that moved. This bug is sneaky, because it only happens when two are next to each other, so it can look fine when you test it. You can also go through the list backward, because then the ones that move are ones you already checked."
  },
  {
    title: "Your turn", start: MINE, row: 7, lines: LINES, needs: ["piles"],
    text: "No pile can have more than 5 balls. Write the part inside the loop, so it takes out every pile that's too big. It's a lot like the last one.",
    coach(code) {
      const lines = plain(code).split("\n").map(tight), top = lines.findIndex(l => l === tight(EACH));
      if (top < 0) return null;
      const part = lines.slice(top + 1), all = part.join(""), body = all.replace(/\}+$/, ""), closed = all.length - body.length, want = INSIDE.map(tight), row = t => top + 1 + part.findIndex(l => l.startsWith(t));
      if (!body) return part.length && !part[0] ? [top + 1, `Type ${INSIDE[0]}`] : [top, `Under this, type ${INSIDE[0]}`];
      if (body === want[0]) return [row(want[0]), `Under this, type ${INSIDE[1]}`];
      if (body === want[0] + want[1]) return [row(want[1]), `Under this, type ${INSIDE[2]}`];
      return body === want.join("") && closed < 2 ? [row(want[2]), "Under this, type }"] : null;
    },
    point: (now, ok) => ok && ["box:piles", "Only the ones with 5 or less"],
    done: now => !now.error && !now.stuck && wrong(now.code, n => n <= 5) === undefined,
    whenStuck: () => "It never ends. <code>i--</code> has to be inside the <code>if</code>, or it cancels out <code>i++</code> every time.",
    oops: now => {
      if (now.error || steps[5].coach(now.code) && !/remove/.test(plain(now.code))) return "";
      const code = tight(plain(now.code)), bad = wrong(now.code, n => n <= 5), got = bad && after(now.code, bad);
      if (/piles\.remove\(i\)/.test(code) && !COUNTER.test(code)) return "It still skips one when two big piles are next to each other. Go back one after you take one out: <code>i--;</code>";
      if (/get\(i\)>=5/.test(code)) return "That takes out a pile of 5 too, and 5 is fine. Use <code>&gt;</code>.";
      return bad ? got ? `With ${said(bad)}, it should leave ${said(bad.filter(n => n <= 5))}, but it leaves ${said(got)}.` : `With ${said(bad)}, it crashes or never ends.` : "";
    },
    end: "It works for any piles, even two big ones in a row. Add, get, set, remove and size are most of what you'll ever need from a list. Next, see where robots use them."
  }
];

const lesson = {
  ...kinds, id: "lists", saved: "fbnf-lists", trace: true, lines: LINES, steps, wrap, declared,
  now(session, code) {
    const values = kinds.now(session, code).values, ran = !!session?.host.screen?.length;
    return {code, values, ...(ran ? {boxes: declared(code)} : {})};
  },
  /** the pile it's on in a loop */
  looking: v => v.i !== undefined && Number.isInteger(+v.i) ? {at: +v.i, from: 0, to: Infinity} : null,
  status: () => "",
  stuck: (session, code) => declared(code).length > 0 && !session.host.screen?.length && session.state === "running"
};
export default lesson;
