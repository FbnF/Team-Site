// Arrays: lots of values under one name. The picture shows each one as a pile of balls, with its number under it.
import {line, END, NAME} from "../parts/common.js";
import kinds, {outside, variables} from "./kinds.js";
import {blockCoach} from "./coach.js";

/** every array made outside { }: [{kind: "int[]", name}] */
export const arrays = code => [...outside(code).matchAll(/\b(int|double|boolean|String)\s*\[\s*\]\s*([A-Za-z_]\w*)\s*=/g)].map(([, kind, name]) => ({kind: kind + "[]", name}));
/** the variables and the arrays, in the order they're written */
const declared = code => { const text = outside(code), at = v => text.search(new RegExp(`\\b${v.name}\\s*=`)); return [...variables(code), ...arrays(code)].sort((a, b) => at(a) - at(b)); };
// afterward it reports each array like you'd write it, {3, 1, 4}, so the page can show what's in it
const report = name => `{ if (${name} != null) { String s__ = "{"; for (int i__ = 0; i__ < ${name}.length; i__++) { s__ = s__ + (i__ > 0 ? ", " : "") + ${name}[i__]; } telemetry.addData("${name}", s__ + "}"); } }`;
const wrap = code => kinds.wrap(`${code}\n${arrays(code).map(a => report(a.name)).join(" ")}`);

/** "{3, 1, 4}" as [3, 1, 4], or null if it isn't an array */
export const list = text => /^\{.*\}$/.test(text || "") ? text.slice(1, -1).trim() ? text.slice(1, -1).split(", ").map(Number) : [] : null;
const piles = now => list(now.values.piles);
/** what they typed between the { } */
const typed = (code, name = "piles") => { const m = code.replace(/\/\/.*/g, "").match(new RegExp(`\\b${name}\\s*=\\s*\\{([^}]*)\\}`)); return m ? m[1].trim() ? m[1].split(",").map(Number) : [] : null; };
const same = (a, b) => !!a && !!b && a.length === b.length && a.every((n, i) => n === b[i]);
const sum = a => a.reduce((x, y) => x + y, 0);
const fine = now => !now.error;
const wholeBalls = a => a.every(n => Number.isInteger(n) && n >= 0);

const LIST = "int[] piles = {3, 1, 4};\n", SET = i => `piles\\s*\\[\\s*${i}\\s*\\]\\s*=`, INDEX = /\bpiles\s*\[\s*(\d+)\s*\]\s*=/;
const LAST = /\bpiles\s*=\s*\{[^}]*?(-?\d+)\s*\}/;                  // the last number in the list
const LOOP = "for (int i = 0; i < piles.length; i++) {\n    piles[i] = piles[i] + 1;\n}\n";
const looped = code => /\bfor\s*\(/.test(code.replace(/\/\/.*/g, ""));
const byLength = code => /\bi\s*<\s*piles\s*\.\s*length\b|\bi\s*<=\s*piles\s*\.\s*length\s*-\s*1\b/.test(code);
const plusOne = now => { const t = typed(now.code), p = piles(now); return !!t && !!p && same(p, t.map(n => n + 1)); };

const declare = (kind, name, value, say, looks) => line([kind + " ", kind.endsWith("[]") ? "A list of numbers. The [ ] is what makes it a list." : "A whole number."], [name, "The name of this variable.", NAME], [" = ", "Stores what's on the right in the variable on the left."], [value, say, looks], [END, "A semicolon. It goes at the end of the line."]);
const LINES = [
  declare("int[]", "piles", "{3, 1, 4}", "What's in the array, with a comma between each one.", /\{[^}]*\}/), declare("int", "pile3", "2", "How many balls are in this pile.", /-?\d+/),
  declare("int", "count", "piles.length", "How many things are in piles.", /piles\.length|-?\d+/), declare("int", "total", "0", "It starts at 0.", /-?\d+/),
  line(["piles[", "One thing in piles. The number in the [ ] says which one."], ["0", "Which one. The first one is 0.", /\w+/], ["] = ", "Stores what's on the right in that spot."], ["6", "What to store there.", /[^;]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["for (", "Runs the code between { and } again and again."], ["int i = 0;", "Starts i at 0, the first spot in the array.", /inti=\d+;/], [" i < piles.length;", "Keeps going until i gets past the last spot.", /i<=?[\w.]+(-1)?;/], [" i++", "Adds 1 to i every time around."], [") {", ""]),
  line(["total", "The variable to change."], [" = ", "Stores what's on the right in the variable on the left."], ["total + piles[i]", "What's in total now, plus the pile i is on.", /total\+piles\[i\]/], [END, "A semicolon. It goes at the end of the line."])
];

const GROW = `${LIST}\nint[] bigger = new int[piles.length + 1];\nfor (int i = 0; i < piles.length; i++) {\n    bigger[i] = piles[i];\n}\npiles = bigger;\n`;
const swapped = code => /\bpiles\s*=\s*bigger\s*;/.test(code.replace(/\/\/.*/g, ""));
const pileVars = now => Object.keys(now.values).filter(k => /^pile\d+$/.test(k));
const steps = [
  {
    title: "Without an array", start: "int pile0 = 3;\nint pile1 = 1;\nint pile2 = 4;\n", row: 3,
    text: "Each of these variables is how many balls are in one pile. Add a fourth pile with 2 balls in it. That's a new line with a new name: <code>int pile3 = 2;</code>",
    point: (now, ok) => !ok && ["end", "Type int pile3 = 2;"],
    done: now => fine(now) && ["pile0", "pile1", "pile2", "pile3"].every(k => k in now.values) && +now.values.pile3 >= 0,
    needs: ["pile0", "pile1", "pile2"],
    oops: now => fine(now) && (+now.values.pile3 < 0 ? "A pile can't have less than 0 balls. Give it a bigger number."
      : declared(now.code).length > 3 && !("pile3" in now.values) && "Call it <code>pile3</code>, so it goes after <code>pile2</code>."),
    end: "That works, but every pile needs its own line and its own name. If you had 30 piles, you'd need 30 lines and 30 names. An array fixes that."
  },
  {
    title: "Make an array", start: LIST,
    text: "This is the same 3 piles, but in one variable. The <code>[]</code> after <code>int</code> means it stores a list of ints instead of just one. That's called an array. The numbers go inside <code>{ }</code>, with a comma between them. Add a fourth pile by typing <code>, 2</code> after the 4.",
    point: (now, ok) => !ok && [LAST, "Type , 2 after this"],
    done: now => { const p = fine(now) && piles(now); return !!p && p.length > 3 && wholeBalls(p); },
    needs: ["piles"],
    oops: now => { const p = fine(now) && piles(now); return !!p && (!wholeBalls(p) ? "Each number is how many balls are in a pile, so it can't be less than 0." : p.length < 3 && "Keep the 3 numbers that were there, and add one more after the 4."); },
    end: "One line, and you can keep adding piles. Each pile doesn't need its own name anymore, because they're all in <code>piles</code>."
  },
  {
    title: "Number 0 is first", start: `${LIST}\npiles[0] = 6;\n`,
    text: "To change one pile, write the array's name and the pile's number in <code>[ ]</code>. Java starts counting at 0, so <code>piles[0]</code> is the first pile. That's why the first pile has 6 balls now. Change it so the middle pile gets the 6 instead.",
    point: (now, ok) => !ok && [INDEX, "Change this number"],
    done: now => fine(now) && same(piles(now), [3, 6, 4]) && new RegExp(SET(1)).test(now.code),
    needs: ["piles"],
    oops: now => {
      if (!fine(now) || !piles(now)) return "";
      if (!same(typed(now.code), [3, 1, 4])) return "Leave the list how it was. Only change the number in the <code>[ ]</code> on the last line.";
      if (!INDEX.test(now.code)) return "Keep the last line. That's the one that changes a pile.";
      const i = +now.code.match(INDEX)[1];
      return i === 0 ? "" : i === 2 ? "That's the last pile. Count from 0: the first one is 0, so the middle one is 1." : "";
    },
    end: "The first pile is number 0, the middle one is 1, and the last one is 2. That number is called the index. Counting from 0 feels weird at first, but every array in Java works like this."
  },
  {
    title: "There's no pile 3", start: `${LIST}\npiles[3] = 6;\n`, fix: true,
    text: "This was supposed to put 6 balls in the last pile, but Java stopped with an error. There are 3 piles, but they're numbered 0, 1 and 2. There's no pile 3. Fix it.",
    point: (now, ok) => !ok && [INDEX, "Change this number"],
    done: now => fine(now) && same(piles(now), [3, 1, 6]) && new RegExp(SET(2)).test(now.code),
    needs: ["piles"],
    oops: now => {
      if (!fine(now) || !piles(now)) return "";
      if (!same(typed(now.code), [3, 1, 4])) return "That gets rid of the error, but the last pile was supposed to get the 6. Press Start over and only change the number in the <code>[ ]</code>.";
      if (!INDEX.test(now.code)) return "Keep the last line, and change the number in its <code>[ ]</code>.";
      return "No more error, but that's not the last pile. The last one is number 2.";
    },
    end: "Java calls that mistake an <code>ArrayIndexOutOfBoundsException</code>. It means the number in the <code>[ ]</code> is past the end of the array. The last index is always one less than how many there are.<span class=\"mem\" aria-hidden=\"true\"><i>3<small>piles[0]</small></i><i>1<small>piles[1]</small></i><i>6<small>piles[2]</small></i><i class=\"next\"><s>0.5</s> 6<small>speed</small></i></span>Here's why it's dangerous. In the computer's memory, the spots of an array sit right next to whatever is stored after them, like another variable. Java checks every number in the <code>[ ]</code> and stops you. Some languages, like C, don't check. There, <code>piles[3] = 6;</code> would quietly write 6 over the next thing in memory, like your robot's speed, and nothing would tell you. That's called a buffer overflow, and it's one of the most common ways hackers break into programs. Java's check keeps that from happening, but the error still stops your whole program, so on a robot it stops in the middle of the match."
  },
  {
    title: "How many are there?", start: `${LIST}int count = piles.length;\n`,
    text: "<code>piles.length</code> is how many things are in the array, so <code>count</code> is 3 right now. Add numbers to the list until <code>count</code> is 6.",
    point: (now, ok) => ok ? ["box:count", "It counted them for you"] : [LAST, "Add more numbers after this"],
    done: now => fine(now) && now.values.count === "6" && piles(now)?.length === 6 && /\bcount\s*=\s*piles\s*\.\s*length\b/.test(now.code),
    needs: ["piles", "count"],
    oops: now => fine(now) && (!/\bcount\s*=\s*piles\s*\.\s*length\b/.test(now.code) ? "That's a number you typed. Put back <code>int count = piles.length;</code> so it counts for you." : piles(now)?.length > 6 && `That's ${piles(now).length}. Take some out so there are 6.`),
    end: "You never touched the <code>count</code> line. <code>.length</code> always matches what's in the array, even after you change it."
  },
  {
    title: "Go through all of them", start: `${LIST}\n${LOOP}`,
    text: "A <code>for</code> loop can go through the whole array. <code>i</code> is 0, then 1, then 2, the same numbers as the piles. So each time around, <code>piles[i]</code> is the next pile, and it gets one more ball. Watch it run, then add another pile to the list.",
    point: (now, ok) => !ok && [LAST, "Add another number after this"],
    done: now => fine(now) && plusOne(now) && piles(now).length > 3 && byLength(now.code),
    needs: ["piles"],
    oops: now => {
      if (!fine(now) || !piles(now)) return "";
      if (!looped(now.code)) return "Keep the loop. It's the part that adds the balls.";
      if (!byLength(now.code) && /\bi\s*<=?\s*\d/.test(now.code)) return "Now the loop stops at a number you typed. If you add a pile, the loop skips it. Put back <code>i &lt; piles.length</code>, so it always goes through all of them.";
      return !plusOne(now) && "Each pile should get one more ball than the number in the list. Leave the loop how it was.";
    },
    end: "You added a pile, and you didn't have to touch the loop. <code>i &lt; piles.length</code> means it always goes through every pile, however many there are."
  },
  {
    title: "One too many", start: `${LIST}\n${LOOP.replace("i < piles", "i <= piles")}`, fix: true,
    text: "This is supposed to add a ball to every pile, but it crashes. Watch it run, and look at what <code>i</code> is when it goes wrong. Then fix it.",
    point: (now, ok) => !ok && [/\bi\s*(<=)\s*piles/, "Change this to <"],
    done: now => fine(now) && plusOne(now) && byLength(now.code),
    needs: ["piles"],
    oops: now => {
      if (!fine(now) || !piles(now)) return "";
      if (!looped(now.code)) return "Keep the loop. It's the part that adds the balls.";
      return !byLength(now.code) ? "No crash, but put <code>piles.length</code> back in, so the loop goes through every pile however many there are." : !plusOne(now) && "Each pile should get one more ball. Leave the line inside the loop how it was.";
    },
    end: "<code>&lt;=</code> kept going when <code>i</code> was 3, and there's no pile 3. With <code>&lt;</code>, it stops after 2, the last one. This is one of the most common mistakes in programming, so if your loop crashes, check that part first."
  },
  {
    title: "Add a pile with code", start: GROW,
    text: "An array can't get bigger. It gets its number of spots when it's made, and that's why <code>piles[3]</code> crashed. So to add a pile with code, you make a new array with one more spot and copy the piles into it. <code>new int[piles.length + 1]</code> makes an array with 4 spots, all 0. The loop copies each pile into <code>bigger</code>, and <code>piles = bigger;</code> makes <code>piles</code> the new one. The new pile is empty. Put 2 balls in it: on the line above <code>piles = bigger;</code>, type <code>bigger[3] = 2;</code>",
    point: (now, ok) => !ok && [/(piles\s*=\s*bigger\s*;)/, "Type bigger[3] = 2; above this"],
    done: now => fine(now) && same(piles(now), [3, 1, 4, 2]) && same(typed(now.code), [3, 1, 4]) && swapped(now.code) && looped(now.code),
    needs: ["piles"],
    oops: now => {
      const p = fine(now) && piles(now);
      if (!p || now.code.trim() === GROW.trim()) return "";
      if (!same(typed(now.code), [3, 1, 4])) return "Leave the list how it was. This time, the code adds the pile.";
      if (!swapped(now.code)) return "Keep <code>piles = bigger;</code> at the end. Without it, <code>piles</code> is still the old array with 3 spots.";
      if (!looped(now.code)) return "Keep the loop. It's the part that copies the piles over.";
      if (p.length !== 4) return `<code>piles</code> has ${p.length} spots now. Leave the <code>new int[piles.length + 1]</code> line how it was, so it has one more than before.`;
      if (!same(p.slice(0, 3), [3, 1, 4])) return "One of the old piles changed. The new pile is the last one, number 3.";
      return p[3] !== 2 && `The new pile has ${p[3]} balls. Make it 2.`;
    },
    end: "Make a bigger array, copy everything over, and use the new one. That's how you add with code. It's a lot of work for one pile, so later you'll learn <code>ArrayList</code>, which does all of this for you."
  },
  {
    title: "Your turn", start: "int[] piles = {3, 1, 4, 2};\nint total = 0;\n\n", row: 3, lines: LINES,
    text: "Write a loop that adds up every pile and stores it in <code>total</code>. It's a lot like the last loop, but the line inside is <code>total = total + piles[i];</code> If you forget how a <code>for</code> loop looks, go back a step.",
    point: (now, ok) => ok && ["box:total", "Change a pile and watch this"],
    done: now => { const p = fine(now) && piles(now); return !!p && looped(now.code) && byLength(now.code) && /\btotal\s*(=\s*total\s*\+|\+=)\s*piles\s*\[\s*i\s*\]/.test(now.code) && +now.values.total === sum(p) && same(p, typed(now.code)); },
    needs: ["piles", "total"],
    oops: now => {
      const p = fine(now) && piles(now);
      if (!p) return "";
      if (!looped(now.code)) return +now.values.total > 0 && "Nice try, but that's a number you typed. Let a loop add them up, so it's still right when the piles change.";
      if (!same(p, typed(now.code))) return "The piles are changing too. The line inside the loop should only change <code>total</code>.";
      if (!byLength(now.code)) return "Use <code>i &lt; piles.length</code>, so the loop goes through every pile.";
      return +now.values.total !== sum(p) && `<code>total</code> is ${now.values.total}, but the piles add up to ${sum(p)}. Check the line inside the loop.`;
    },
    coach: code => blockCoach(code, {words: ["for"], body: "Now type total = total + piles[i];", names: ["total"], until: "i < piles.length"}),
    end: "Change any number in the list and watch <code>total</code>. The loop adds them up again every time. Next, see why arrays matter on a robot."
  }
];

// piles has to stay an array, whatever step they're on
const flat = now => fine(now) && "piles" in now.values && !piles(now) && "<code>piles</code> isn't an array anymore. Keep the <code>[]</code> after <code>int</code> and the numbers inside <code>{ }</code>, or press Start over.";
for (const s of steps) if (s.needs?.includes("piles")) { const oops = s.oops; s.oops = now => flat(now) || oops(now); }

export default {
  ...kinds, id: "arrays", saved: "fbnf-arrays", trace: true, lines: [], steps, wrap, declared,
  now(session, code) {
    const values = kinds.now(session, code).values, ran = !!session?.host.screen?.length;
    return {code, values, ...(ran ? {boxes: declared(code)} : {})};
  },
  status(code) {
    const p = typed(code) || [];
    return p.length > 12 ? "That's a lot of piles. Only 12 fit in the picture." : p.some(n => n > 12) ? "That pile is as tall as the picture can show." : "";
  },
  stuck: (session, code) => declared(code).length > 0 && !session.host.screen?.length && session.state === "running"
};
