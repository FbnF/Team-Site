// Merge sort: put two sorted rows together, then use recursion to split the piles until there's nothing left to sort.
import {line, END} from "../parts/common.js";
import arrays, {arrays as lists, list} from "./arrays.js";
import methods from "./methods.js";
import {body} from "./recursion.js";
import {LINES as SORT, TRIES, using, typed, inOrder, same, result} from "./sorting.js";

const plain = code => code.replace(/\/\/.*/g, "");
const report = name => `{ String s__ = "{"; for (int i__ = 0; i__ < ${name}.length; i__++) { s__ = s__ + (i__ > 0 ? ", " : "") + ${name}[i__]; } telemetry.addData("${name}", s__ + "}"); }`;
const wrap = code => methods.wrap(code).replace(/telemetry\.update\(\); \}\n\}$/, `${lists(code).map(a => report(a.name)).join(" ")} telemetry.update(); }\n}`);
const self = {id: "merge", wrap};
const piles = now => list(now.values.piles);

const TWO = `int[] left = {2, 5, 8};
int[] right = {1, 3, 9};
int[] piles = new int[left.length + right.length];

void runOpMode() {
    int a = 0;
    int b = 0;
    for (int i = 0; i < piles.length; i++) {
        if (left[a] < right[b]) {
            piles[i] = left[a];
            a++;
        } else {
            piles[i] = right[b];
            b++;
        }
    }
}
`;
const CHECK = "b == right.length || a < left.length && left[a] < right[b]", FIXED = TWO.replace("left[a] < right[b]", CHECK);
const SORTER = (right = "        sort(mid + 1, hi);") => `int[] piles = {5, 2, 8, 1};

void runOpMode() {
    sort(0, piles.length - 1);
}

void sort(int lo, int hi) {
    if (lo < hi) {
        int mid = (lo + hi) / 2;
        sort(lo, mid);
${right}
        merge(lo, mid, hi);
    }
}

void merge(int lo, int mid, int hi) {
    int[] out = new int[hi - lo + 1];
    int a = lo;
    int b = mid + 1;
    for (int i = 0; i < out.length; i++) {
        if (b > hi || a <= mid && piles[a] < piles[b]) {
            out[i] = piles[a];
            a++;
        } else {
            out[i] = piles[b];
            b++;
        }
    }
    for (int i = 0; i < out.length; i++) {
        piles[lo + i] = out[i];
    }
}
`;
const GAP = 10;                                                // the row sort(mid + 1, hi); goes on
const after = (code, nums) => list(result(self, using(code, nums))?.piles);
const wrong = code => TRIES.find(t => !same(after(code, t), inOrder(t)));
/** the two rows in the first two steps, and the same code with other rows */
const side = (code, name) => { const m = plain(code).match(new RegExp(`\\b${name}\\s*=\\s*\\{([^}]*)\\}`))?.[1]; return m?.trim() ? m.split(",").map(Number) : []; };
const rows = (code, l, r) => code.replace(/(\bleft\s*=\s*)\{[^}]*\}/, `$1{${l.join(", ")}}`).replace(/(\bright\s*=\s*)\{[^}]*\}/, `$1{${r.join(", ")}}`);
const ROWS = [[[2, 5, 8], [1, 3, 9]], [[7, 8], [1, 2, 3]], [[1, 2, 3], [7, 8]], [[4, 4], [4]], [[6], [2]]];
const unmerged = code => ROWS.find(([l, r]) => !same(list(result(self, rows(code, l, r))?.piles), inOrder([...l, ...r])));

const LINES = [
  ...SORT.filter(l => /^int\[\]/.test(l.code)),
  line(["int[] ", "A list of whole numbers."], ["left", "The first row. It's already in order.", /left|right/], [" = ", ""], ["{2, 5, 8}", "How many balls are in each pile.", /\{[^}]*\}/], [END, ""]),
  line(["int[] ", ""], ["piles", "Where they all end up."], [" = ", ""], ["new int[left.length + right.length]", "Makes an empty list with enough room for both rows."], [END, ""]),
  line(["int ", ""], ["a", "Which pile it's up to in the left row."], [" = ", ""], ["0", "It starts at the front.", /0|lo/], [END, ""]),
  line(["int ", ""], ["b", "Which pile it's up to in the right row."], [" = ", ""], ["0", "It starts at the front.", /0|mid\+1/], [END, ""]),
  line(["if (", "Only runs the part inside if this is true."], ["left[a] < right[b]", "Is the next pile in the left row the smaller one?"], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["b == right.length", "The right row is used up."], [" || ", "Means \"or\"."], ["a < left.length && left[a] < right[b]", "There's still something on the left, and it's the smaller one."], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["lo < hi", "There are at least 2 piles. One pile by itself is already in order, so that's where it stops."], [") {", ""]),
  line(["int ", ""], ["mid", "The pile in the middle."], [" = ", ""], ["(lo + hi) / 2", "Halfway between lo and hi."], [END, ""]),
  line(["sort", "The method calls itself. That's recursion."], ["(lo, mid)", "Only the left half."], [END, ""]),
  line(["sort", "The method calls itself. That's recursion."], ["(mid + 1, hi)", "Only the right half."], [END, ""]),
  line(["sort", "Sorts part of the piles."], ["(0, piles.length - 1)", "From the first pile to the last one, so all of them."], [END, ""]),
  line(["merge", "Puts the two halves together, like in the last step."], ["(lo, mid, hi)", "The left half is lo to mid, and the right half is mid + 1 to hi."], [END, ""])
];
const gone = now => !now.error && ["sort", "merge"].find(n => !body(now.code, n));
const lost = now => gone(now) && `The <code>${gone(now)}</code> method is gone. Press Start over to get it back.`;

const steps = [
  {
    title: "Put two rows together", start: TWO, lines: LINES, fix: true, row: 8, needs: ["left", "right", "piles"],
    text: "Say you have two rows that are already in order. To put them together, just look at the front of each row, take the smaller one, and do it again. That's called merging. <code>a</code> and <code>b</code> are how far along it is in each row. But watch what happens when the left row runs out: there's no <code>left[3]</code>, so it crashes. Change the <code>if</code> so it takes from the left when the right row is used up, or when there's still something on the left and it's smaller. <code>||</code> means \"or\".",
    point: (now, ok) => !ok && !/\|\|/.test(plain(now.code)) && [/\bif\s*\(\s*(left\s*\[\s*a\s*\]\s*<=?\s*right\s*\[\s*b\s*\])\s*\)/, `Change this to ${CHECK}`],
    done: now => !now.error && unmerged(now.code) === undefined && same(piles(now), inOrder([...side(now.code, "left"), ...side(now.code, "right")])),
    oops: now => {
      const code = plain(now.code), l = side(now.code, "left"), r = side(now.code, "right");
      if (!same(l, inOrder(l)) || !same(r, inOrder(r))) return "Both rows have to be in order before you start. That's what makes merging work.";
      if (now.error && /left\s*\[\s*a\s*\]\s*<=?\s*right\s*\[\s*b\s*\]\s*&&/.test(code)) return "Java checks the left side of <code>&amp;&amp;</code> first, so it looks at <code>left[a]</code> before it knows there's anything there. Put <code>a &lt; left.length</code> first.";
      if (now.error && /a\s*<\s*left\s*\.\s*length/.test(code) && !/b\s*(==|>=)\s*right\s*\.\s*length/.test(code)) return "That takes care of the left row. The right row can run out too, so it also needs <code>b == right.length ||</code> at the front.";
      if (now.error && /b\s*(==|>=)\s*right\s*\.\s*length/.test(code) && !/a\s*<\s*left\s*\.\s*length/.test(code)) return "That takes care of the right row. The left row can run out too, so it needs <code>a &lt; left.length &amp;&amp;</code> before <code>left[a]</code>.";
      if (now.error) return "";
      const bad = unmerged(now.code);
      return bad ? `It works for these rows, but not for ${bad[0].join(", ")} and ${bad[1].join(", ")}. Use <code>${CHECK.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</code>` : "";
    },
    end: "1, 2, 3, 5, 8, 9. It only looked at each pile once. Java does <code>&amp;&amp;</code> before <code>||</code>, like × before + in math. Merging is fast, but you need two sorted rows first. So where do those come from?"
  },
  {
    title: "Merge sort", start: SORTER(), lines: LINES, needs: ["piles"],
    text: "Here's the trick: one pile by itself is already in order. So <code>sort</code> cuts the piles in half, sorts each half by calling itself, then merges the two halves. Each half gets cut in half too, until there's only 1 pile. That's recursion. <code>merge</code> is the same idea as the last step. Watch which piles each call works on, since the rest turn gray. Then add a pile with 3 at the end.",
    point: (now, ok) => !ok && [/\bpiles\s*=\s*\{[^}]*?(\d+)\s*\}/, "Type , 3 after this"],
    done: now => !now.error && same(typed(now.code), [5, 2, 8, 1, 3]) && same(piles(now), [1, 2, 3, 5, 8]) && !gone(now) && wrong(now.code) === undefined,
    oops: now => lost(now) || !now.error && (wrong(now.code) ? "Now it doesn't always end up in order. Press Start over, and only change the list." : !same(typed(now.code), [5, 2, 8, 1]) && `It put them in order: ${piles(now)?.join(", ")}. Now try 5, 2, 8, 1, 3.`),
    end: "This is merge sort. Splitting up a big problem, solving the small pieces, then putting them back together is called divide and conquer. A lot of fast code works this way."
  },
  {
    title: "Your turn", start: SORTER(""), row: GAP, lines: LINES, needs: ["piles"],
    text: "Someone only wrote the first half. It sorts the left side, then tries to merge it with a right side that was never sorted, so it comes out wrong. Add the missing line, so it sorts the right half too. The left half is <code>lo</code> to <code>mid</code>, so the right half starts one after that.",
    coach: code => { const b = body(code, "sort"), lines = plain(code).split("\n"), at = lines.findIndex(l => /^\s*sort\s*\(\s*lo\s*,\s*mid\s*\)\s*;/.test(l)); return at < 0 || (b.match(/\bsort\b/g) || []).length > 1 ? null : lines[at + 1]?.trim() ? [at, "Under this, type sort(mid + 1, hi);"] : [at + 1, "Type sort(mid + 1, hi);"]; },
    point: (now, ok) => ok && [/\bpiles\s*=\s*(\{[^}]*\})/, "Try other numbers"],
    done: now => !now.error && !now.stuck && !gone(now) && wrong(now.code) === undefined && typed(now.code).length > 1 && same(piles(now), inOrder(typed(now.code))),
    whenStuck: () => "It never stops calling itself. The right half starts at <code>mid + 1</code> and ends at <code>hi</code>.",
    oops: now => {
      const b = body(now.code, "sort").replace(/\s/g, "");
      if (now.error && /sort\(mid,hi\)/.test(b)) return "With 2 piles, <code>mid</code> is the same as <code>lo</code>, so <code>sort(mid, hi)</code> calls itself with the same piles forever. Start at <code>mid + 1</code>.";
      if (now.error && /sort\(lo,hi\)/.test(b)) return "That sorts the same piles again, so it never gets any smaller and never stops. Use <code>sort(mid + 1, hi);</code>";
      if (now.error || lost(now)) return lost(now) || "";
      if (steps[2].coach(now.code)) return "";
      if (/merge\(lo,mid,hi\);.*sort\(mid\+1,hi\)/.test(b)) return "That's the right line, but it's too late. Both halves have to be sorted before they get merged, so put it above <code>merge</code>.";
      const bad = wrong(now.code), got = bad && after(now.code, bad);
      return !bad ? "The sort works. Give it at least two piles." : got ? `With ${bad.join(", ")}, you get ${got.join(", ")}. The missing line is <code>sort(mid + 1, hi);</code>` : `With ${bad.join(", ")}, it crashes. The missing line is <code>sort(mid + 1, hi);</code>`;
    },
    end: "That's merge sort, and people have been using it since 1945. Next, see how much faster it is."
  }
];

/** what merge is about to do, and what came out. They might have broken it, so look at what's really there. */
const some = (a, b) => a === b ? `pile ${a}` : `piles ${a} to ${b}`, cap = t => t[0].toUpperCase() + t.slice(1);
function merging({piles, lo, mid, hi}) {
  const all = list(piles), [l, m, h] = [lo, mid, hi].map(Number), ready = (a, b) => same(all.slice(a, b + 1), inOrder(all.slice(a, b + 1)));
  const bad = !ready(l, m) ? [l, m] : !ready(m + 1, h) ? [m + 1, h] : null;
  if (bad) return `${cap(some(...bad))} ${bad[0] === bad[1] ? "isn't" : "aren't"} in order, but merge needs them to be. So this comes out wrong.`;
  return `${cap(some(l, m))} ${l === m ? "is" : "are"} in order, and so ${m + 1 === h ? "is" : "are"} ${some(m + 1, h)}. Now merge puts them together.`;
}
function merged({piles, lo, hi}) {
  const part = list(piles).slice(+lo, +hi + 1);
  return `Now ${some(+lo, +hi)} ${lo === hi ? "is" : "are"} ${part.join(", ")}.${same(part, inOrder(part)) ? "" : " That's not in order."}`;
}

export default {
  ...methods, id: "merge", saved: "fbnf-merge", eager: false, lines: LINES, steps, wrap, upgrade: undefined, status: arrays.status,
  declared: code => arrays.declared(code), now: arrays.now, stuck: arrays.stuck,
  /** They saw how merging works in the first step, so in the other two it happens all at once. */
  unshift(trace) {
    const out = [], frames = [];
    for (const e of trace) {
      if (e.kind === "enter") frames.push(e.name);
      const v = Object.fromEntries((e.vars || []).map(x => [x.name, x.value])), inside = frames.includes("merge"), whole = list(v.piles) && [v.lo, v.mid, v.hi].every(n => /^\d+$/.test(n));
      if (whole && !inside && e.kind === "call" && e.name === "merge") out.push({...e, merging: true, say: merging(v)});
      else if (whole && !inside && e.kind === "expr" && out.at(-1)?.merging) out.push({...e, say: merged(v)});
      else if (!inside) out.push(e);
      if (e.kind === "leave" || e.kind === "return") frames.pop();
    }
    return out;
  },
  /** the piles this call is working on. The rest are gray. */
  looking: v => v.lo !== undefined && v.hi !== undefined ? {at: -1, from: +v.lo, to: +v.hi} : v.i !== undefined ? {at: +v.i, from: 0, to: Infinity} : null
};
