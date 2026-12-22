// Why search trees matter: going left, middle, right reads them in order. And the order you add things decides how fast it is.
import {line, END} from "../parts/common.js";
import trees, {LINES, PILE, main, piles, plain, tidy, at, want, now} from "./trees.js";
import {body} from "./recursion.js";
import {depth, shape} from "./tree.js";

const SHOW = `
    void show() {
        if (left != null) {
            left.show();
        }
        sign = sign + balls + " ";
        if (right != null) {
            right.show();
        }
    }
}
`;
const SHOWN = main(["Pile top = new Pile(5);", "top.add(8);", "top.add(3);", "top.add(6);", "top.add(1);", "top.show();"], 'String sign = "";\n\n') + "\n" + PILE.replace(/\}\n$/, SHOW);
const SEARCH = list => main([`Pile top = new Pile(${list[0]});`, ...list.slice(1).map(n => `top.add(${n});`), "", "int want = 7;", "int looks = 1;", "Pile at = top;", "", "while (at.balls != want) {", "    if (want < at.balls) {", "        at = at.left;", "    } else {", "        at = at.right;", "    }", "    looks = looks + 1;", "}"]);
const GOOD = [4, 2, 6, 1, 3, 5, 7];
/** the numbers they add, in order */
const added = code => [...body(code, "runOpMode").matchAll(/(?:\bnew\s+Pile|\btop\s*\.\s*add)\s*\(\s*(-?\d+)\s*\)/g)].map(m => +m[1]);
const all = list => GOOD.every(n => list.includes(n)) && list.length === 7;

const MORE = [
  ...LINES,
  line(["top.show()", "Runs show for the top pile, and it takes care of the rest."], [END, ""]),
  line(["if (", "Only runs the part inside if this is true."], ["left != null", "True when there's a pile on that side.", /(left|right)!=null/], [") {", ""]),
  line(["left", "The pile on that side.", /left|right/], [".show()", "That pile shows everything under it first. This is recursion again."], [END, ""]),
  line(["sign", "The words on the sign."], [" = ", ""], ['sign + balls + " "', "What the sign says now, then this pile's number, then a space."], [END, ""])
];

const steps = [
  {
    title: "It's already in order", start: SHOWN, row: 7, lines: MORE, needs: ["top", "sign"],
    text: "These piles were added all mixed up: 5, 8, 3, 6, 1. <code>show</code> writes them on the sign. Each pile shows everything on its left first, then itself, then everything on its right. Since smaller is always on the left, they come out in order. Watch it, then add a pile with 4 before <code>top.show();</code>",
    point: (now, ok) => !ok && !/\badd\s*\(\s*4\s*\)/.test(plain(now.code)) && [/(top\s*\.\s*add\s*\(\s*1\s*\)\s*;)/, "Type top.add(4); under this"],
    done: now => !now.error && now.values.sign?.trim() === "1 3 4 5 6 8" && piles(now).includes(4),
    oops: now => {
      if (now.error) return "";
      const said = now.values.sign?.trim(), got = piles(now);
      if (!said) return "The sign is empty. Keep <code>top.show();</code> as the last line in <code>runOpMode</code>.";
      if (got.includes(4) && !said.split(" ").includes("4")) return "4 is in the tree, but it got there after the sign was written. Put <code>top.add(4);</code> before <code>top.show();</code>";
      if (said === "8 6 5 4 3 1") return "";
      return said !== "1 3 5 6 8" && `The sign says ${said}. Keep 5, 8, 3, 6 and 1, and add a 4.`;
    },
    end: "You put 4 in last, and it still came out in the right place. You never sorted anything. The tree keeps it in order the whole time. Want them biggest first? Swap <code>left</code> and <code>right</code> in <code>show</code>."
  },
  {
    title: "A tree that's just a line", start: SEARCH([1, 2, 3, 4, 5, 6, 7]), lines: MORE, fix: true, needs: ["top", "at", "looks"],
    text: "This uses the same <code>Pile</code> class. It's still there, just not shown. Here the numbers go in as 1, 2, 3, 4, 5, 6, 7. Each one is bigger than the last, so they all go right, and the tree is just a line. Finding 7 takes 7 looks, the same as checking every pile. Change the order they go in: 4 first, since it's the middle, then 2, 6, 1, 3, 5, 7.",
    point(now, ok) {
      const list = added(now.code), k = GOOD.findIndex((n, i) => list[i] !== n);
      if (ok || k < 0 || list.length !== 7) return null;
      return k === 0 ? [/\bnew\s+Pile\s*\(\s*(-?\d+)/, "Change this to 4"] : [new RegExp(`(?:\\btop\\s*\\.\\s*add\\s*\\([^)]*\\)[^]*?){${k - 1}}\\btop\\s*\\.\\s*add\\s*\\(\\s*(-?\\d+)`), `Change this to ${GOOD[k]}`];
    },
    done: now => !now.error && !now.stuck && want(now.code) === 7 && at(now) === 7 && now.values.looks === "3" && all(piles(now)) && depth(shape(now.tree)) === 3,
    oops: now => {
      const list = added(now.code);
      if (list.join() === "1,2,3,4,5,6,7") return "";
      const missing = GOOD.filter(n => !list.includes(n));
      if (missing.length) return `You're getting there. The tree still needs ${missing.join(", ")}. Every number from 1 to 7 goes in once.`;
      if (now.error || !now.tree) return "";
      if (list.length !== 7) return "Use each number from 1 to 7 once, so you can compare it to the line.";
      if (want(now.code) !== 7) return "Leave <code>want</code> at 7, so you can compare.";
      const d = depth(shape(now.tree));
      return d > 3 ? `That's better than a line, but the tree is still ${d} piles deep. Try 4, 2, 6, 1, 3, 5, 7.` : "Leave the part that looks for 7 how it was.";
    },
    end: "Same 7 numbers, but now it's 3 looks instead of 7. In Big O, a tree that spreads out is O(log n), and one that's just a line is O(n). With a million piles, that's about 20 looks or up to a million. You won't always get to pick the order, so Java has a tree that fixes itself as you add to it. It's called a <code>TreeMap</code>."
  }
];

export default {...trees, id: "order", saved: "fbnf-order", lines: MORE, steps, unshift: tidy(["add"]), now};
