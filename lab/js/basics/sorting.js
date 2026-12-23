// Sorting: swap two piles, find the smallest one, then do both again and again until they're all in order (selection sort).
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import arrays, {list} from "./arrays.js";

const plain = code => code.replace(/\/\/.*/g, "");
const LIST = /(\bpiles\s*=\s*)\{[^}]*\}/;
/** the same code with other piles in it */
export const using = (code, nums) => code.replace(LIST, `$1{${nums.join(", ")}}`);
/** the piles they typed */
export const typed = code => { const m = plain(code).match(/\bpiles\s*=\s*\{([^}]*)\}/)?.[1]; return m?.trim() ? m.split(",").map(Number) : []; };
export const inOrder = nums => [...nums].sort((a, b) => a - b);
export const same = (a, b) => !!a && !!b && a.length === b.length && a.every((n, i) => n === b[i]);
const runs = new Map();
/** the variables after `lesson` runs this code. null if it crashes or never finishes. */
export function result(lesson, code) {
  const key = lesson.id + code;
  if (runs.has(key)) return runs.get(key);
  if (runs.size > 200) runs.clear();
  const program = build(lesson.wrap(code)), run = program.ok ? runHeadless(program, {scene: arrays.scene, dur: 0.1}) : null;
  const out = run && !run.error && run.session.host.screen?.length ? arrays.now(run.session, code).values : null;
  runs.set(key, out);
  return out;
}
export const TRIES = [[5, 2, 8, 1], [3, 3, 1], [9, 7, 6, 4, 2], [1, 2, 3], [4, 9, 2, 7, 5, 1]];
const after = (code, nums) => list(result(arrays, using(code, nums))?.piles);
/** the first row of piles it doesn't put in order, or undefined */
const wrong = code => TRIES.find(t => !same(after(code, t), inOrder(t)));
const now_ = now => list(now.values.piles);

const FIND = ["for (int j = 1; j < piles.length; j++) {", "    if (piles[j] < piles[small]) {", "        small = j;", "    }", "}"];
const SMALLEST = `int[] piles = {5, 2, 8, 1};\nint small = 0;\n\n${FIND.join("\n")}\n`;
const SWAP = ["int temp = piles[i];", "piles[i] = piles[small];", "piles[small] = temp;"];
const SELECT = swap => `int[] piles = {5, 2, 8, 1};\n\nfor (int i = 0; i < piles.length; i++) {\n    int small = i;\n${FIND.map(l => `    ${l.replace("j = 1", "j = i + 1")}\n`).join("")}${swap.map(l => l ? `    ${l}\n` : "\n").join("")}}\n`;
const GAP = 9;                                                 // the empty row where the swap goes

export const LINES = [
  line(["int[] ", "A list of whole numbers."], ["piles", "The name of the list."], [" = ", ""], ["{5, 2, 8, 1}", "How many balls are in each pile.", /\{[^}]*\}/], [END, ""]),
  line(["int ", "A whole number."], ["temp", "Remembers one pile while you replace it. It's short for temporary."], [" = ", ""], ["piles[0]", "The pile you're about to write over.", /piles\[\w+\]/], [END, ""]),
  line(["piles[", "One of the piles."], ["1", "Which one.", /\w+/], ["] = ", ""], ["temp", "The number you put away before."], [END, ""]),
  line(["piles[", "One of the piles."], ["0", "Which one.", /\w+/], ["] = ", ""], ["piles[1]", "What's in this pile gets copied over.", /piles\[\w+\]/], [END, ""]),
  line(["int ", ""], ["small", "Where the smallest pile it's seen so far is."], [" = ", ""], ["0", "It starts with this one, since it hasn't looked at the rest yet.", /\w+/], [END, ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int i = 0;", "i is the spot it's filling. Everything before it is already in order.", /inti=\d+;/], [" i < piles.length;", ""], [" i++", ""], [") {", ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int j = 1;", "j goes through the piles after the one it started with.", /intj=(\d+|i\+1);/], [" j < piles.length;", ""], [" j++", ""], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["piles[j] < piles[small]", "Is this pile smaller than the smallest one so far?", /piles\[j\][<>]=?piles\[small\]/], [") {", ""]),
  line(["small", ""], [" = ", ""], ["j", "This one is smaller, so remember where it is."], [END, ""])
];

const steps = [
  {
    title: "Swap two piles", start: "int[] piles = {7, 3};\n\npiles[0] = piles[1];\npiles[1] = piles[0];\n", lines: LINES, fix: true, needs: ["piles"],
    text: "Sorting means putting things in order. The first thing you need is a way to swap two piles. This tries to, but watch the 7. The first line copies the 3 on top of it, so the 7 is gone, and the next line just copies the 3 back. Before you write over a pile, put its number somewhere safe: <code>int temp = piles[0];</code>",
    point(now, ok) {
      if (ok) return null;
      const code = plain(now.code);
      if (!/\bint\s+temp\s*=/.test(code)) return [{row: 1}, "Type int temp = piles[0]; here"];
      return /piles\s*\[\s*1\s*\]\s*=\s*piles\s*\[\s*0\s*\]\s*;/.test(code) && [/(piles\s*\[\s*1\s*\]\s*=\s*piles\s*\[\s*0\s*\]\s*;)/, "Change this to piles[1] = temp;"];
    },
    done: now => !now.error && same(typed(now.code), [7, 3]) && same(now_(now), [3, 7]) && same(after(now.code, [1, 6]), [6, 1]),
    oops: now => {
      if (now.error) return "";
      const p = now_(now), code = plain(now.code);
      if (!same(typed(now.code), [7, 3])) return "Leave the piles at 7 and 3, and let the code swap them.";
      if (same(p, [3, 7])) return "That's 3 and 7, but you typed the numbers. It has to work for any two piles, so use <code>temp</code>.";
      if (/\btemp\s*=\s*piles\s*\[\s*1\s*\]/.test(code) && /piles\s*\[\s*1\s*\]\s*=\s*temp/.test(code)) return "<code>temp</code> has the 3 in it, but the 3 isn't the one that gets lost. Store <code>piles[0]</code> in it.";
      if (/int\s+temp/.test(code) && /piles\s*\[\s*1\s*\]\s*=\s*temp/.test(code)) return "<code>temp</code> has to come first. By the time it gets there, the 7 is already gone.";
      return /int\s+temp/.test(code) ? "The 7 is safe in <code>temp</code>. Now make the last line use it: <code>piles[1] = temp;</code>" : "";
    },
    end: "7 went into <code>temp</code>, 3 moved over, and then <code>temp</code> went where the 3 was. It's like switching what's in two cups: you need a third cup."
  },
  {
    title: "Find the smallest", start: SMALLEST, lines: LINES, needs: ["piles", "small"],
    text: "Next, find the smallest pile. <code>small</code> is where the smallest one so far is, and it starts at 0. The loop looks at each pile after that. If it finds one that's smaller, <code>small</code> changes to that spot. Watch it, then change the 8 to a 0.",
    point: (now, ok) => !ok && [/\bpiles\s*=\s*\{\s*\d+\s*,\s*\d+\s*,\s*(\d+)/, "Change this to 0"],
    done: now => !now.error && same(typed(now.code), [5, 2, 0, 1]) && now.values.small === "2" && result(arrays, using(now.code, [4, 9, 1]))?.small === "2",
    oops: now => {
      if (now.error) return "";
      const p = typed(now.code), s = +now.values.small;
      if (result(arrays, using(now.code, [4, 9, 1]))?.small !== "2") return "Now it doesn't always find the smallest one. Press Start over, and only change the 8.";
      return !same(p, [5, 2, 8, 1]) && `The smallest is ${p[s]}, at <code>piles[${s}]</code>. Now make the piles 5, 2, 0, 1.`;
    },
    end: "It went from 5, to 2, to 0, and 1 isn't smaller than 0, so it stopped at <code>piles[2]</code>. <code>small</code> isn't how many balls there are. It's which pile, so you can swap it."
  },
  {
    title: "Selection sort", start: SELECT(SWAP), lines: LINES, needs: ["piles"],
    text: "Put those two together and you can sort. Find the smallest pile and swap it to the front. Then find the smallest of what's left and swap it to the next spot. Keep going until you run out. <code>i</code> is the spot it's filling. The piles that are done turn gray. Watch it, then add a pile with 3 at the end.",
    point: (now, ok) => !ok && [/\bpiles\s*=\s*\{[^}]*?(\d+)\s*\}/, "Type , 3 after this"],
    done: now => !now.error && same(typed(now.code), [5, 2, 8, 1, 3]) && same(now_(now), [1, 2, 3, 5, 8]) && wrong(now.code) === undefined,
    oops: now => {
      if (now.error) return "";
      if (wrong(now.code)) return "Now it doesn't always end up in order. Press Start over, and only change the list.";
      return !same(typed(now.code), [5, 2, 8, 1]) && `It put them in order: ${now_(now).join(", ")}. Now try 5, 2, 8, 1, 3.`;
    },
    end: "1, 2, 3, 5, 8. This is called selection sort, because each time around it selects the smallest one that's left. The loop inside starts at <code>i + 1</code>, since everything before that is already in order."
  },
  {
    title: "Your turn", start: SELECT(["", ""]).replace("\n\n}\n", "\n}\n"), row: GAP, lines: LINES, needs: ["piles"],
    text: "This finds the smallest pile every time, but it never moves it, so nothing gets sorted. Write the swap. It's the same three lines as before, but the two piles are <code>piles[i]</code> and <code>piles[small]</code>.",
    coach(code) {
      const lines = plain(code).split("\n").map(l => l.replace(/\s/g, "")), has = l => lines.indexOf(l.replace(/\s/g, ""));
      if (lines.some(l => /^(inttemp=|piles\[)/.test(l) && !SWAP.some(s => s.replace(/\s/g, "") === l))) return null;      // their own way
      const at = SWAP.map(has), k = at.indexOf(-1);
      if (k < 0 || at.slice(k).some(n => n >= 0)) return null;
      if (k) return [at[k - 1], `Under this, type ${SWAP[k]}`];
      const inner = lines.findIndex(l => l === "small=j;");
      return inner < 0 ? null : lines[inner + 3] === "" ? [inner + 3, `Type ${SWAP[0]}`] : [inner + 2, `Under this, type ${SWAP[0]}`];
    },
    point: (now, ok) => ok && [/\bpiles\s*=\s*(\{[^}]*\})/, "Try other numbers"],
    done: now => !now.error && !now.stuck && wrong(now.code) === undefined && typed(now.code).length > 1 && same(now_(now), inOrder(typed(now.code))),
    oops: now => {
      const code = plain(now.code);
      if (now.error || steps[3].coach(now.code)) return "";
      if (/piles\s*\[\s*i\s*\]\s*=\s*piles\s*\[\s*small\s*\]/.test(code) && !/\btemp\b/.test(code)) return "That writes over <code>piles[i]</code>, and its number is gone. Put it in <code>temp</code> first.";
      const bad = wrong(now.code), got = bad && after(now.code, bad);
      if (!bad) return "The swap works. Give it at least two piles to sort.";
      if (!got) return `With ${bad.join(", ")}, it gets stuck or crashes. The swap goes inside the first loop, after the second loop is done.`;
      return same(inOrder(got), inOrder(bad)) ? `With ${bad.join(", ")}, you get ${got.join(", ")}. The swap goes after the second loop is done, but still inside the first one.` : `With ${bad.join(", ")}, you get ${got.join(", ")}, so a pile got lost. Check the order of the three lines.`;
    },
    end: "You wrote a sort. It works for any list, even if two piles are the same. It gets slow with a lot of piles, though. Next is a faster one."
  }
];

export default {
  ...arrays, id: "sorting", saved: "fbnf-sorting", lines: LINES, steps,
  /** the pile it's looking at. The ones before i are done. */
  looking(v) {
    const n = k => v[k] !== undefined && v[k] !== "" && Number.isFinite(+v[k]) ? +v[k] : null;
    if (n("small") === null && n("i") === null) return null;
    return {at: n("temp") !== null ? n("small") : n("j") ?? n("small") ?? n("i"), from: n("i") ?? 0, to: Infinity};
  }
};
