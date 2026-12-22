// Why recursion matters: a method that calls itself twice branches like a tree, which is hard to do with a loop.
import {line, END, NAME} from "../parts/common.js";
import recursion, {body, recursive} from "./recursion.js";

const plain = code => code.replace(/\/\/.*/g, "");
const GROW = (n, calls = 2) => `int balls = 0;

void runOpMode() {
    grow(${n});
}

void grow(int n) {
    if (n == 0) {
        balls = balls + 1;
        return;
    }
${"    grow(n - 1);\n".repeat(calls)}}
`;
const LINES = [
  ...recursion.lines,
  line(["void ", "This method doesn't give anything back."], ["grow", "The name of the method.", NAME], ["(int n)", "How many more times to branch. Each call gets its own n."], [" {", ""]),
  line(["grow", "The method calls itself.", NAME], ["(n - 1)", "One less, so it gets closer to 0.", /\([^)]*\)/], [END, ""]),
  line(["return", "Gets out of the method. Here, this branch is done."], [END, ""])
];
/** how many times grow calls itself */
const branches = code => (body(code, "grow").match(/\bgrow\s*\(\s*n\s*-\s*1\s*\)\s*;/g) || []).length;
const given = code => +(body(code, "runOpMode").match(/\bgrow\s*\(\s*(-?\d+)\s*\)/)?.[1] ?? NaN);
const lost = now => !now.error && (!body(now.code, "grow") ? "The <code>grow</code> method is gone. Press Start over to get it back." : !recursive(now.code, "grow") && "<code>grow</code> has to call itself. Press Start over to get those lines back.");

const steps = [
  {
    title: "Calls that branch", start: GROW(2), row: 3, lines: LINES, needs: ["balls"],
    text: "So far, each call made one more call, so they lined up in a stack. This one calls itself twice. <code>grow(2)</code> calls <code>grow(1)</code> two times, and each of those calls <code>grow(0)</code> two times. That makes a tree. Each <code>grow(0)</code> is the end of a branch, and it adds a ball: 2 × 2 = 4. Watch the tree grow. Then change it to <code>grow(3)</code>.",
    point: (now, ok) => !ok && [/\bgrow\s*\(\s*(-?\d+)\s*\)\s*;/, "Change this to 3"],
    done: now => !now.error && given(now.code) === 3 && branches(now.code) === 2 && +now.values.balls === 8,
    oops: now => lost(now) || !now.error && given(now.code) === 3 && +now.values.balls !== 8 && "Leave the <code>grow</code> method how it was, so it calls itself twice.",
    end: "2 × 2 × 2 = 8 balls, at the ends of 8 branches. One more level doubled the whole thing."
  },
  {
    title: "Three ways", start: GROW(2), row: 12, lines: LINES, needs: ["balls"],
    text: "Make every call branch three ways instead of two. Add one more <code>grow(n - 1);</code> under the other two.",
    coach(code) {
      if (branches(code) !== 2 || given(code) !== 2) return null;
      const lines = plain(code).split("\n"), at = lines.findLastIndex(l => /\bgrow\s*\(\s*n\s*-\s*1\s*\)\s*;/.test(l));
      return at < 0 ? null : [at, "Under it, type grow(n - 1);"];
    },
    point: (now, ok) => ok && [/\bgrow\s*\(\s*(-?\d+)\s*\)\s*;/, "Try 3 here"],
    done: now => !now.error && branches(now.code) === 3 && +now.values.balls === Math.pow(3, given(now.code)),
    oops: now => lost(now) || !now.error && (branches(now.code) > 3 ? `That's ${branches(now.code)} ways. Make it 3.` : branches(now.code) === 3 && "Put all three <code>grow(n - 1);</code> lines after the <code>if</code>, and leave the rest how it was."),
    end: "3 × 3 = 9 balls, from 3 lines. With a loop, you'd need a loop inside a loop for every level, and you'd have to know how many levels before you start. With recursion, the method doesn't care how deep it goes. That's why recursion matters for anything that branches, like a robot trying every move it could make, and every move after that. You'll see it again with search trees."
  }
];

export default {...recursion, id: "branches", saved: "fbnf-branches", lines: LINES, steps};
