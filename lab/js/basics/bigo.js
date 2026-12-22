// Why searching matters: Big O. How the number of looks grows when there are more piles, and why a loop inside a loop gets slow fast.
import {line, END} from "../parts/common.js";
import kinds from "./kinds.js";
import loops from "./loops.js";

const plain = code => code.replace(/\/\/.*/g, "");
const PILES = /\bint\s+piles\s*=\s*(-?\d+)/;
const piles = code => +(plain(code).match(PILES)?.[1] ?? NaN);

const HALF = "int piles = 8;\nint left = piles;\nint looks = 1;\n\nwhile (left > 1) {\n    left = left / 2;\n    looks = looks + 1;\n}\n";
const PAIRS = "int piles = 8;\nint checks = 0;\n\nfor (int a = 0; a < piles; a++) {\n    for (int b = 0; b < piles; b++) {\n        checks = checks + 1;\n    }\n}\n";
const LINES = [
  line(["int", "A whole number."], [" piles", "How many piles there are."], [" = ", ""], ["8", "Change this.", /-?\d+/], [END, ""]),
  line(["left", "How many piles it still has to look through."], [" = ", ""], ["left / 2", "Half of them. With ints, / drops the .5."], [END, ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int b = 0;", "", /intb=\d+;/], [" b < piles;", "Once for every pile."], [" b++", ""], [") {", "This loop is inside the other one, so it all happens again for every a."])
];
const nice = n => Number(n).toLocaleString("en-US");

const steps = [
  {
    title: "A lot more piles", start: HALF, lines: LINES, needs: ["looks"],
    text: "Binary search cuts the piles in half each look, until there's only 1 left. This counts how many looks that takes. With 8 piles, it's 8, then 4, then 2, then 1: 4 looks. Looking at each pile one at a time could take 8. Now change <code>piles</code> to 1000.",
    point: (now, ok) => !ok && [PILES, "Change this to 1000"],
    done: now => !now.error && piles(now.code) === 1000 && now.values.looks === "10",
    oops: now => !now.error && "looks" in now.values && piles(now.code) !== 8 && piles(now.code) > 0 && `${nice(piles(now.code))} piles takes ${now.values.looks} looks. Now try 1000.`,
    end: "1,000 piles, and it only takes 10 looks. Looking at each one could take 1,000. Try 1000000, a million piles: 20 looks. Programmers call this Big O. Looking at each one is O(n): twice as many piles, twice as many looks. Cutting in half is O(log n): twice as many piles, just 1 more look."
  },
  {
    title: "A loop inside a loop", start: PAIRS, lines: LINES, needs: ["checks"],
    text: "Say you want to know if any two piles have the same number of balls. You'd check every pile against every pile. That's a loop inside a loop: for each <code>a</code>, the inside loop goes through every <code>b</code>. With 8 piles, that's 8 × 8 = 64 checks. Change <code>piles</code> to 100.",
    point: (now, ok) => !ok && [PILES, "Change this to 100"],
    done: now => !now.error && piles(now.code) === 100 && now.values.checks === "10000",
    oops: now => !now.error && "checks" in now.values && piles(now.code) !== 8 && `${nice(piles(now.code))} piles makes ${nice(now.values.checks)} checks. Now try 100.`,
    end: "100 piles, 10,000 checks. That's O(n²): twice as many piles, 4 times as many checks. A robot's loop runs about 50 times a second, so code like this inside it can slow the whole robot down. When code gets slow, look for a loop inside a loop first."
  }
];

export default {
  ...kinds, id: "bigo", saved: "fbnf-bigo", trace: true, lines: LINES, steps, stuck: loops.stuck,
  status: code => piles(code) > 2000 && /for\s*\(/.test(plain(code)) ? "That's millions of checks. It'll take a while, even for a computer." : ""
};
