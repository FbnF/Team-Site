// Why sorting matters: selection sort and merge sort do the same job, but one takes a lot more checks.
import {line, END} from "../parts/common.js";
import bigo from "./bigo.js";

const plain = code => code.replace(/\/\/.*/g, "");
const PILES = /\bint\s+piles\s*=\s*(-?\d+)/, piles = code => +(plain(code).match(PILES)?.[1] ?? NaN), nice = n => Number(n).toLocaleString("en-US");
const SELECT = "int piles = 8;\nint checks = 0;\n\nfor (int i = 0; i < piles; i++) {\n    for (int j = i + 1; j < piles; j++) {\n        checks = checks + 1;\n    }\n}\n";
const MERGE = "int piles = 8;\nint size = 1;\nint checks = 0;\n\nwhile (size < piles) {\n    size = size * 2;\n    checks = checks + piles;\n}\n";
const LINES = [
  ...bigo.lines,
  line(["int ", ""], ["size", "How many piles are in each sorted row. One pile by itself is already sorted."], [" = ", ""], ["1", ""], [END, ""]),
  line(["size", ""], [" = ", ""], ["size * 2", "Merging two rows makes one that's twice as long."], [END, ""]),
  line(["checks", ""], [" = ", ""], ["checks + piles", "Every pile gets moved once each time it merges."], [END, ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int j = i + 1;", "Starts right after i."], [" j < piles;", ""], [" j++", ""], [") {", ""])
];

const steps = [
  {
    title: "How slow is selection sort?", start: SELECT, lines: LINES, needs: ["checks"],
    text: "These are the same two loops as selection sort, but all they do is count how many times it compares two piles. With 8 piles, it's 7 + 6 + 5 + 4 + 3 + 2 + 1 = 28. Change <code>piles</code> to 100.",
    point: (now, ok) => !ok && [PILES, "Change this to 100"],
    done: now => !now.error && piles(now.code) === 100 && now.values.checks === "4950",
    oops: now => !now.error && "checks" in now.values && piles(now.code) !== 8 && `${nice(piles(now.code))} piles takes ${nice(now.values.checks)} checks. Now try 100.`,
    end: "4,950 checks. That's about half of 100 × 100. Big O only cares how fast it grows, so you leave out the half, and it's O(n²): twice as many piles, about 4 times as many checks. It's fine for 10 piles. A million piles would take about 500 billion."
  },
  {
    title: "How fast is merge sort?", start: MERGE, lines: LINES, needs: ["checks", "size"],
    text: "Merge sort starts with rows of 1. Merging makes rows of 2, then 4, then 8. Each time, it goes through all the piles once. So 8 piles takes 3 times through, and 3 × 8 = 24. That's close to the 28 from before. Now change <code>piles</code> to 100, like last time.",
    point: (now, ok) => !ok && [PILES, "Change this to 100"],
    done: now => !now.error && piles(now.code) === 100 && now.values.checks === "700",
    oops: now => !now.error && "checks" in now.values && piles(now.code) !== 8 && `${nice(piles(now.code))} piles takes about ${nice(now.values.checks)}. Now try 100.`,
    end: "700, instead of 4,950. With a million piles, it's about 20 million instead of 500 billion. In Big O, that's O(n log n): n piles, log n times through. On a real robot you don't have to write your own sort. Java comes with one: <code>Arrays.sort(piles);</code>. But now you know how a fast one works."
  }
];
export default {...bigo, id: "sortcost", saved: "fbnf-sortcost", lines: LINES, steps};
