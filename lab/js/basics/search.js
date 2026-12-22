// Searching: finding the pile with the number of balls you want. Look at each one, then, when they're in order, cut what's left in half.
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import arrays from "./arrays.js";

const plain = code => code.replace(/\/\/.*/g, "");
const runs = new Map();
/** the variables after the code runs, as numbers. null if it crashes or never finishes. */
export function numbers(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 200) runs.clear();
  const program = build(arrays.wrap(code)), run = program.ok ? runHeadless(program, {scene: arrays.scene, dur: 0.3}) : null;
  const ok = run && !run.error && run.session.host.screen?.length;
  const out = ok ? Object.fromEntries(Object.entries(arrays.now(run.session, code).values).map(([k, v]) => [k, +v])) : null;
  runs.set(code, out);
  return out;
}
/** the same code looking for something else */
export const wanting = (code, n) => code.replace(/(\bint\s+want\s*=\s*)-?\d+/, `$1${n}`);
const want = code => +(plain(code).match(/\bint\s+want\s*=\s*(-?\d+)/)?.[1] ?? NaN);
const WANT = /\bint\s+want\s*=\s*(-?\d+)/;

const LIST = [3, 7, 1, 9, 4, 6, 2, 8], SORTED = [1, 2, 3, 4, 6, 7, 8, 9];
const LINEAR = n => `int[] piles = {${LIST.join(", ")}};\nint want = ${n};\nint i = 0;\n\nwhile (piles[i] != want) {\n    i = i + 1;\n}\n`;
const HALVES = (n, other = "        hi = mid - 1;") => `int[] piles = {${SORTED.join(", ")}};\nint want = ${n};\nint lo = 0;\nint hi = piles.length - 1;\nint mid = (lo + hi) / 2;\nint looks = 1;\n\nwhile (piles[mid] != want) {\n    if (piles[mid] < want) {\n        lo = mid + 1;\n    } else {\n${other}\n    }\n    mid = (lo + hi) / 2;\n    looks = looks + 1;\n}\n`;
const ELSE_ROW = 11;                                           // the line inside else, in HALVES

const LINES = [
  line(["int", "A whole number."], [" want", "The number of balls it's looking for."], [" = ", ""], ["9", "Change this to look for something else.", /-?\d+/], [END, ""]),
  line(["while (", "Keeps going as long as this is true."], ["piles[i] != want", "!= means \"is not equal to\". True while the pile it's looking at isn't the one you want.", /[^)]+\]\)?[^)]*/], [") {", ""]),
  line(["i = i + 1", "On to the next pile."], [END, ""]),
  line(["int", ""], [" lo", "The first pile it still has to look at."], [" = 0", ""], [END, ""]),
  line(["int", ""], [" hi", "The last pile it still has to look at."], [" = ", ""], ["piles.length - 1", "The number of the last pile. There are 8, numbered 0 to 7."], [END, ""]),
  line(["int", ""], [" mid", "The pile in the middle of lo and hi."], [" = ", ""], ["(lo + hi) / 2", "Halfway between. With ints, / drops the .5, so (0 + 7) / 2 is 3."], [END, ""]),
  line(["mid", "The pile in the middle."], [" = ", ""], ["(lo + hi) / 2", "The new middle, now that half is gone."], [END, ""]),
  line(["lo", "The first pile it still has to look at."], [" = ", ""], ["mid + 1", "The middle pile is too small, and so is everything before it. Start right after it."], [END, ""]),
  line(["hi", "The last pile it still has to look at."], [" = ", ""], ["mid - 1", "The middle pile is too big, and so is everything after it. End right before it."], [END, ""]),
  line(["looks", ""], [" = ", ""], ["looks + 1", "One more look."], [END, ""])
];

const steps = [
  {
    title: "Look at each one", start: LINEAR(9), lines: LINES, needs: ["i"],
    text: "You want the pile with 9 balls, but you don't know where it is. So look at each pile, one at a time, starting with <code>piles[0]</code>. <code>!=</code> means \"is not equal to\", so the loop keeps going while the pile it's looking at isn't the one you want. When it gets to 9, the loop stops, and <code>i</code> is where it found it. Watch the yellow pile: it's the one it's looking at, and the ones it's already checked turn gray. Then change <code>want</code> to 8.",
    point: (now, ok) => !ok && [WANT, "Change this to 8"],
    done: now => !now.error && want(now.code) === 8 && now.values.i === "7",
    oops: now => !now.error && "i" in now.values && want(now.code) !== 9 && `It found ${want(now.code)} at <code>piles[${now.values.i}]</code>, after ${+now.values.i + 1} looks. Now look for 8.`,
    end: "8 is in the last pile, so it looked at all 8 of them. That's the most it can ever take: with 8 piles, up to 8 looks. With 1,000 piles, up to 1,000."
  },
  {
    title: "It isn't there", start: LINEAR(5), lines: LINES, fix: true,
    text: "Now <code>want</code> is 5, and no pile has 5 balls. Watch what happens: <code>i</code> keeps going past the last pile to <code>piles[8]</code>, and Java stops with an error, the same one from the arrays lesson. The loop has to stop at the end, too. <code>&amp;&amp;</code> means \"and\": <code>a &amp;&amp; b</code> is true only when both sides are true. Change the <code>while</code> so it keeps going only while <code>i &lt; piles.length</code> and the pile isn't 5.",
    point: (now, ok) => !ok && !/&&/.test(plain(now.code)) && [/\bwhile\s*\(\s*(piles\s*\[\s*i\s*\]\s*!=\s*want)\s*\)/, "Change this to i < piles.length && piles[i] != want"],
    done: now => { const found = numbers(wanting(now.code, 9)); return !now.error && now.values.i === "8" && want(now.code) === 5 && found?.i === 3; },
    oops: now => {
      const code = plain(now.code);
      if (now.error && /piles\s*\[\s*i\s*\]\s*!=\s*want\s*&&\s*i\s*<=?/.test(code)) return "Java checks the left side of <code>&amp;&amp;</code> first. When <code>i</code> is 8, <code>piles[8]</code> crashes before it ever gets to the right side. Put <code>i &lt; piles.length</code> first.";
      if (now.error && /i\s*<=\s*piles\s*\.\s*length/.test(code)) return "<code>&lt;=</code> lets <code>i</code> be 8, and there's no <code>piles[8]</code>. Use <code>&lt;</code>.";
      if (!now.error && want(now.code) !== 5) return "Leave <code>want</code> at 5, so you can see what happens when it isn't there.";
      if (!now.error && numbers(wanting(now.code, 9))?.i !== 3) return "Now it doesn't stop when it finds one. Keep <code>piles[i] != want</code> in there, after the <code>&amp;&amp;</code>.";
      return "";
    },
    end: "Now when it isn't there, <code>i</code> ends up as 8, the same as <code>piles.length</code>. That's how the code after it can tell it wasn't found. And since Java checks the left side of <code>&amp;&amp;</code> first, it never looks at <code>piles[8]</code>."
  },
  {
    title: "Cut it in half", start: HALVES(9), lines: LINES, needs: ["looks"],
    text: "When the piles are in order, smallest to biggest, there's a faster way. Look at the middle pile. If it's smaller than what you want, every pile before it is smaller too, so skip that whole half. If it's bigger, skip the other half. <code>lo</code> and <code>hi</code> are the first and last piles it still has to look at, and <code>mid</code> is the one in the middle. The piles it gets to skip turn gray. Watch it, then change <code>want</code> to 8.",
    point: (now, ok) => !ok && [WANT, "Change this to 8"],
    done: now => !now.error && want(now.code) === 8 && now.values.looks === "3" && now.values.mid === "6",
    oops: now => !now.error && "looks" in now.values && want(now.code) !== 9 && `It found ${want(now.code)} in ${now.values.looks} looks. Now look for 8.`,
    end: "It found 8 in 3 looks. Looking at each pile in order would take 7. This is called binary search, because each look splits what's left in two. With 8 piles, it never takes more than 4 looks. It only works when the piles are in order, though, or skipping half could skip the one you want."
  },
  {
    title: "Your turn", start: HALVES(2, ""), row: ELSE_ROW, lines: LINES,
    text: "Someone left the <code>else</code> empty. When the middle pile is too big, nothing changes, so it looks at the same pile forever. Fill it in: when the middle pile is bigger than <code>want</code>, every pile after it is bigger too. So the last pile it still has to look at is the one right before the middle.",
    coach(code) {
      const body = plain(code).match(/\}\s*else\s*\{([^}]*)\}/)?.[1];
      return body !== undefined && !body.trim() ? [ELSE_ROW, "Type hi = mid - 1;"] : null;
    },
    whenStuck: now => !!plain(now.code).match(/\}\s*else\s*\{([^}]*)\}/)?.[1].trim() && "It's stuck looking at the same pile. Inside the <code>else</code>, change <code>hi</code> so it ends right before the middle.",
    point: (now, ok) => ok && ["box:looks", "Never more than 4"],
    done: now => !now.error && !now.stuck && SORTED.every((n, k) => { const v = numbers(wanting(now.code, n)); return !!v && v.mid === k && v.looks <= 4; }),
    oops: now => {
      if (now.error || now.stuck) return "";
      const bad = SORTED.find((n, k) => numbers(wanting(now.code, n))?.mid !== k);
      if (bad !== undefined) return numbers(wanting(now.code, bad)) ? `Now it finds the wrong pile when it looks for ${bad}. Check the <code>else</code>: <code>hi = mid - 1;</code>` : `When it looks for ${bad}, it gets stuck or crashes. Check the <code>else</code>: <code>hi = mid - 1;</code>`;
      const slow = SORTED.find(n => numbers(wanting(now.code, n)).looks > 4);
      return slow !== undefined ? `It works, but it takes ${numbers(wanting(now.code, slow)).looks} looks to find ${slow}. Skip the middle pile too: <code>hi = mid - 1;</code>` : "";
    },
    end: "That's binary search. Look for any of the 8 piles, and it finds it in 4 looks or less. Next, see why that matters when there are a lot more piles."
  }
];

export default {
  ...arrays, id: "search", saved: "fbnf-search", lines: LINES, steps,
  /** the pile it's looking at, and the ones it already knows it can skip */
  looking(v) {
    const n = k => v[k] !== undefined && v[k] !== "" && Number.isFinite(+v[k]) ? +v[k] : null;
    if (n("mid") !== null) return {at: n("mid"), from: n("lo") ?? 0, to: n("hi") ?? Infinity};
    return n("i") !== null ? {at: n("i"), from: n("i"), to: Infinity} : null;     // the ones before i are already checked
  },
  status: () => ""
};
