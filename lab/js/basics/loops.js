// While and for loops. The code plays back one line at a time (player.js), so you can see the loop going around.
import {line, END, NAME} from "../parts/common.js";
import kinds, {variables} from "./kinds.js";
import {blockCoach} from "./coach.js";

const IF = "int balls = 0;\n\nif (balls < 5) {\n    balls = balls + 1;\n}\n", WHILE = IF.replace("if", "while");
const FOR = "int balls = 0;\n\nfor (int i = 0; i < 5; i++) {\n    balls = balls + 1;\n}\n";
const LIMIT = /\b(?:while\s*\(|for\s*\([^;\n]*;)\s*\w+\s*<=?\s*(\d+)/;      // the 5 in either kind of loop

const add = [["balls", "The variable to change.", NAME], [" = ", "Stores what's on the right in the variable on the left."]];
const LINES = [
  line(["while (", "Runs the code between { and } again and again, as long as what's in the ( ) is true."], ["balls < 12", "What it checks each time.", /[^{}]+(?=\)\{)/], [") {", ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int i = 0;", "Makes a variable called i that starts at 0.", /inti=\d+;/], [" i < 12;", "Keeps going while this is true.", /i[<>]=?\w+;/], [" i++", "Adds 1 to i every time around.", /i\+\+|i--|i\+=\d+|i=i\+\d+/], [") {", ""]),
  line(...add, ["balls + 1", "What's in balls now, plus 1.", /\w+\+\d+/], [END, "A semicolon. It goes at the end of the line."])
];

const looped = code => /\b(while|for)\s*\(/.test(code.replace(/\/\/.*/g, ""));

const fromZero = code => /\bint\s+balls\s*=\s*0\s*;/.test(code), many = now => `${+now.values.balls} ball${now.values.balls === "1" ? "" : "s"}`;
const sneaky = now => /[^=<>!+\-*/]=\s*\d+\s*;/.test(now.code.replace(/\bint\s+\w+\s*=\s*\d+\s*;/g, "")) && "Sneaky, but that puts them all in at once. Add 1 ball each time and let the loop do the work.";
/** did the loop really add the balls? If not, what to say about it. */
const cheat = now => !now.error && (!looped(now.code) ? +now.values.balls > 1 && "Nice try. Let a loop add the balls."
  : !fromZero(now.code) ? "Start <code>balls</code> at 0, so the loop has to add them all."
  : sneaky(now));

const FOREVER = "int balls = 1;\n\nwhile (balls > 0) {\n    balls = balls + 1;\n}\n", OUTSIDE = "int balls = 0;\n\nwhile (balls < 5) {\n}\nballs = balls + 1;\n";
const DOWN = "int balls = 0;\n\nfor (int i = 5; i > 0; i++) {\n    balls = i;\n}\n", ORDER = "int i = 0;\nint balls = 0;\n\nwhile (i < 5) {\n    balls = i;\n    i++;\n}\n";
const UP = /i\s*\+\+|\+\+\s*i|\bi\s*=\s*i\s*\+|\bi\s*\+=/;
const DOWNS = /i\s*--|--\s*i|\bi\s*=\s*i\s*-|\bi\s*-=/;
/** does i go up before balls gets it? */
const upFirst = code => { const body = code.slice(code.search(/\bwhile\b|\bfor\b/)); return /\bballs\s*=\s*\+\+\s*i\b/.test(body) || UP.test(body) && body.search(UP) < body.search(/\bballs\s*=\s*i\b/); };

// now: {code, values: {name: "text"}, error, stuck}. stuck: it's in a loop that never ends.
// endless: the step is about a loop like that, so it doesn't need the warning. whenStuck: what to say while it's in one.
const steps = [
  {
    title: "Do it again", start: IF,
    text: "<code>balls = balls + 1</code> adds one ball. An <code>if</code> only does that once, so you get 1 ball. Change the word <code>if</code> to <code>while</code>.",
    point: (now, ok) => !ok && [/\b(if)\s*\(/, "Change this to while"],
    done: now => !now.error && !cheat(now) && looped(now.code) && +now.values.balls > 1,
    needs: ["balls"],
    oops: now => cheat(now) || !now.error && looped(now.code) && `Your loop made ${many(now)}. Make sure it checks <code>balls &lt; 5</code>.`,
    end: "That's a loop. It adds a ball, then goes back and checks again. It keeps doing that until what's inside the ( ) isn't true anymore."
  },
  {
    title: "Make 20 balls", start: WHILE,
    text: "Now let's get 20 balls. You don't have to write any more lines. Just change when the loop stops.",
    point: (now, ok) => !ok && [LIMIT, "Change this to 20"],
    done: now => !now.error && !cheat(now) && looped(now.code) && now.values.balls === "20",
    needs: ["balls"],
    oops: now => cheat(now) || !now.error && now.values.balls !== "5" && `You got ${many(now)}. You need 20.`,
    end: "It's the same line running again and again. Without a loop, you'd have to write that line once for every ball."
  },
  {
    title: "It never stops", start: FOREVER, endless: true,
    text: "This was supposed to stop at 10 balls, but there's a mistake in it. It keeps going while <code>balls</code> is more than 0, and <code>balls</code> only gets bigger. So it never stops. That's called an infinite loop. Can you fix it?",
    point: (now, ok) => !ok && now.stuck && [/\bwhile\s*\(([^)\n]*)\)/, "Change this to balls < 10"],
    done: now => !now.error && !now.stuck && !sneaky(now) && looped(now.code) && now.values.balls === "10",
    needs: ["balls"],
    whenStuck: now => now.code.trim() !== FOREVER.trim() && "It's still going. The part inside the ( ) has to turn false at some point, or the loop can't stop.",
    oops: now => !now.error && (!looped(now.code) ? "Keep the loop, and change what it checks." : sneaky(now) || `It stops now, but you got ${many(now)}. Make it stop at 10.`),
    end: "It stops because <code>balls</code> gets to 10, and then the check is false. This is an easy mistake to make, and Java won't warn you about it. If a robot got stuck in an infinite loop like that one, it would stop listening to the controller."
  },
  {
    title: "The line outside the loop", start: OUTSIDE, endless: true,
    text: "Here's another mistake. This loop never stops either. The line that adds a ball is after the <code>}</code>, so it's not part of the loop, and Java never gets to it. Move it between the <code>{</code> and the <code>}</code>.",
    point: (now, ok) => !ok && now.stuck && [/\}\s*\n\s*(balls[^;\n]*;)/, "Move this inside the loop"],
    done: now => !now.error && !now.stuck && !sneaky(now) && looped(now.code) && now.values.balls === "5",
    needs: ["balls"],
    whenStuck: now => now.code.trim() !== OUTSIDE.trim() && "It's still stuck, because nothing between the <code>{</code> and the <code>}</code> makes <code>balls</code> go up to 5.",
    oops: now => !now.error && (!looped(now.code) ? "Keep the loop, and move the other line inside it." : sneaky(now) || (now.values.balls === "6" ? "You got 6, because the line after the loop still adds one more. Take that one out." : `The loop stops now, but you got ${many(now)}. You should get 5.`)),
    end: "Only the lines between the <code>{</code> and the <code>}</code> repeat. A line before the loop only runs once. A line after it waits until the loop is done. So when a loop does something weird, check which side of the <code>}</code> your line is on."
  },
  {
    title: "The for loop", start: FOR,
    text: "A <code>for</code> loop does the counting for you. <code>i</code> starts at 0, and <code>i++</code> adds 1 to it each time. It stops when <code>i</code> gets to 5. Change the 5 to 8.",
    point: (now, ok) => !ok && [LIMIT, "Change this to 8"],
    done: now => !now.error && !cheat(now) && /\bfor\b/.test(now.code) && now.values.balls === "8",
    needs: ["balls"],
    oops: now => cheat(now) || !now.error && now.values.balls !== "5" && `You got ${many(now)}. You need 8.`,
    end: "Use <code>for</code> when you know how many times you want to do something. Use <code>while</code> when you don't."
  },
  {
    title: "Counting the wrong way", start: DOWN, endless: true,
    text: "This was supposed to count down from 5 to 1, but it never stops. <code>i++</code> adds 1, so <code>i</code> goes up and it's always more than 0. To take 1 away, use <code>i--</code>. Fix it so it counts down.",
    point: (now, ok) => !ok && now.stuck && [/(i\s*\+\+)/, "Change this to i--"],
    done: now => !now.error && !now.stuck && looped(now.code) && DOWNS.test(now.code) && now.values.balls === "1",
    needs: ["balls"],
    whenStuck: now => now.code.trim() !== DOWN.trim() && (UP.test(now.code) ? "It's still going, and <code>i</code> is still going up. Change <code>i++</code> to <code>i--</code>." : "It's still going. The part it checks has to turn false at some point, or the loop can't stop."),
    oops: now => !now.error && (!looped(now.code) ? "Keep the loop, and change <code>i++</code> to <code>i--</code>." : `It stops now, but it ended on ${many(now)}. It should count 5, 4, 3, 2, 1. Press Start over and only change <code>i++</code>.`),
    end: "It counts 5, 4, 3, 2, 1 and stops when <code>i</code> gets to 0. Use <code>i++</code> to count up and <code>i--</code> to count down. If you mix them up, you can get an infinite loop."
  },
  {
    title: "i++ at the top or the bottom", start: ORDER, rounds: {name: "balls", start: ["0", "1", "2", "3", "4"], side: code => looped(code) && /\bballs\s*=\s*i\s*;/.test(code) && UP.test(code) ? upFirst(code) ? "top" : "bottom" : null},
    text: "Here <code>i++</code> is at the bottom, so <code>balls</code> gets the number in <code>i</code> first, and then <code>i</code> goes up. That's why it starts at 0 and ends at 4. Now move <code>i++;</code> to the top of the loop, above <code>balls = i;</code>, and compare the numbers.",
    point: (now, ok) => !ok && !now.stuck && !upFirst(now.code) && [/\n[ \t]*(i\s*\+\+\s*;)/, "Move this to the top"],
    done: now => !now.error && !now.stuck && looped(now.code) && now.values.balls === "5" && upFirst(now.code),
    needs: ["i", "balls"],
    whenStuck: () => "Now nothing makes <code>i</code> go up to 5, so the loop never stops. Put <code>i++;</code> back inside it.",
    oops: now => !now.error && (now.values.balls === "5" ? "You got 5, but not by moving <code>i++</code>. Press Start over, then only move that line." : now.values.balls !== "4" && `Now you end up with ${many(now)}. Press Start over, then only move <code>i++;</code> to the top.`),
    end: "It's the same two lines, and it still goes around 5 times. But at the top, <code>i</code> goes up before <code>balls</code> gets it, so you get 1 to 5. At the bottom, you get 0 to 4. If your numbers are ever off by one, check where the <code>i++</code> is."
  },
  {
    title: "Your turn", start: "int balls = 0;\n\n", row: 2, lines: LINES,
    text: "Write your own loop that makes 12 balls. You can use <code>while</code> or <code>for</code>. If you forget how they look, go back and check. Your code will still be here.",
    point: () => null,
    done: now => !now.error && !cheat(now) && looped(now.code) && now.values.balls === "12",
    oops: now => !now.error && (looped(now.code) || +now.values.balls > 0) && (cheat(now) || (looped(now.code) ? `Your loop works, but it made ${many(now)}. You need 12.` : "Start <code>balls</code> at 0 and let a loop add them.")),
    needs: ["balls"],
    coach: code => blockCoach(code, {words: ["while", "for"], body: "Now add a ball in here", names: ["balls"]}),
    end: "You wrote that loop yourself. Next, see why loops matter on a robot."
  }
];

export default {
  ...kinds, id: "loops", saved: "fbnf-loops-3", trace: true, lines: [], steps,
  status: code => /\b(while|for)\s*\([^{}\n]*\)\s*;/.test(code) ? "There's a semicolon right after the ( ) of your loop. Take it out, or the loop won't run your code."
    : +(code.match(LIMIT)?.[1] || 0) > 60 ? "That's a lot of balls. Only 60 fit in the picture." : "",
  /** what they had in older versions of this lesson. Steps 5 and 6 are different now, so those start over. */
  upgrade() {
    const read = key => { const v = JSON.parse(localStorage.getItem(key) || "null"); return Array.isArray(v?.codes) ? v : null; };
    const newer = read("fbnf-loops-2"), old = newer || read("fbnf-loops"), at = newer ? [0, 1, 2, 3, 4, null, null, 7] : [0, 1, 4, 7], codes = [];
    if (!old) return null;
    old.codes.forEach((c, i) => { if (at[i] != null) codes[at[i]] = c; });
    return {codes, step: at[old.step] ?? old.step ?? 0, finished: (old.finished || []).map(i => at[i]).filter(i => i != null)};
  },
  /** is the program going around a loop it can't get out of? */
  stuck: (session, code) => variables(code).length > 0 && !session.host.screen?.length && session.state === "running"
};
