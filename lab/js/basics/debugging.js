// Debugging: reading what Java says, and finding a mistake when it says nothing.
import methods, {calls} from "./methods.js";
import loops from "./loops.js";

const main = (top, body, after = "") => `${top}\n\nvoid runOpMode() {\n${body}\n}\n${after}`;
const EMPTY = main("int balls = 0;", "");
const THREE = `int balls = 0;
double size = 1.0;
String sign = "";
boolean lightsOn = false;

void runOpMode() {
    setUp();
    decorate();
    finish();
}

void setUp() {
    balls = 6;
}

void decorate() {
    sign = "Go FbnF!";
    size = size * 2;
}

void finish() {
    lightsOn = true;
    size = size / 10;
}
`;
const PARTS = ["setUp", "decorate", "finish"];
const zero = code => /\bint\s+balls\s*=\s*0\s*;/.test(code), count = now => `${+now.values.balls} ball${now.values.balls === "1" ? "" : "s"}`;
/** the one call they've turned off, or null */
const off = code => { const gone = PARTS.filter(p => !calls(code, p)); return gone.length === 1 ? gone[0] : null; };

const steps = [
  {
    title: "Read the message", start: main("int balls = 0;", "    balls = 5"), first: EMPTY,
    text: "Debugging means finding what's wrong with your code and fixing it. Java won't run this one. The line with the problem turns red, and the yellow message under the code says what's wrong. Fix it to get 5 balls.",
    done: now => !now.error && now.values.balls === "5",
    needs: ["balls"],
    oops: now => !now.error && `It runs now, but you have ${count(now)}. Make it 5.`,
    end: "Don't guess when you see red. Read it first, because it usually tells you what to do. On your computer it'll be shorter, like <code>';' expected</code>, but it means the same thing."
  },
  {
    title: "It's not always that line", start: main("int bals = 0;", "    balls = 5;"), first: EMPTY,
    text: "This time the red line is spelled right. Java only points to where it got confused, and the mistake can be higher up. It says it doesn't know <code>balls</code>. So go find the line that's supposed to make <code>balls</code>, and fix that one.",
    done: now => !now.error && now.values.balls === "5",
    oops: now => !now.error && (!("balls" in now.values) ? "It runs now, but the variable has the wrong name. Spell it <code>balls</code> everywhere." : `It runs now, but you have ${count(now)}. Make it 5.`),
    end: "The mistake was on line 1, but the red was on line 4. If the red line looks fine, check the lines above it."
  },
  {
    title: "No red, but it's wrong", watch: true, start: main("int balls = 0;", "    for (int i = 0; i <= 3; i++) {\n        balls = balls + 1;\n    }"),
    text: "This should make 3 balls, but it makes 4. There's no red because Java can run it just fine. It doesn't know you wanted 3. A mistake like that is called a bug. Press <b>Next</b> under the code to go one line at a time, and watch <code>i</code>. When should the loop have stopped?",
    point: (now, ok) => !ok && !now.error && (!now.seen ? ["walk", "Press this and watch i"] : [/\bfor\s*\([^;]*;\s*(i\s*<=\s*3)\s*;/, "It still runs when i is 3"]),
    done: now => !now.error && now.values.balls === "3" && zero(now.code) && /\b(for|while)\b/.test(now.code),
    needs: ["balls"],
    oops: now => !now.error && (now.values.balls === "3" ? !zero(now.code) ? "That's 3, but <code>balls</code> has to start at 0. Fix the loop instead." : "That's 3, but the loop is gone. Put it back and fix it." : now.values.balls !== "4" && `Now you have ${count(now)}. You want 3.`),
    end: "<code>i</code> went 0, 1, 2, 3. That's 4 times around, because it started at 0. When there's no red, go one line at a time and look for the first thing that isn't what you expected."
  },
  {
    title: "Which part is it?", start: THREE,
    text: "<code>size</code> should end up at 2.0, but the balls are tiny. One of these 3 methods is doing it. Put <code>//</code> in front of a line and Java skips it. Turn off one call at a time and see when the balls get big again.",
    point: (now, ok) => {
      if (ok || now.error) return null;
      const gone = off(now.code);
      if (!gone) return PARTS.every(p => calls(now.code, p)) && +now.values.size < 1 && !tried.has("finish") && [new RegExp(`(${PARTS.find(p => !tried.has(p))}\\s*\\(\\s*\\)\\s*;)`), "Put // in front of this"];
      tried.add(gone);
      return [new RegExp(`(//\\s*)${gone}\\s*\\(`), gone === "finish" ? "Found it. Take out the //" : "Not this one. Take out the //"];
    },
    done: now => !now.error && PARTS.every(p => calls(now.code, p)) && +now.values.size === 2 && now.values.balls === "6" && now.values.lightsOn === "true" && now.values.sign !== "",
    needs: ["balls", "size", "sign", "lightsOn"],
    oops: now => {
      if (now.error) return "";
      const v = now.values, gone = off(now.code);
      if (gone === "setUp") return "Now there are no balls. That's because <code>setUp</code> makes them, so you need that one. Take out the <code>//</code> and try the next one.";
      if (gone === "decorate") return +v.size < 1 ? "The sign is gone, but the balls are still tiny. So it isn't <code>decorate</code>. Take out the <code>//</code> and try the next one." : "Turn <code>decorate</code> back on. You need everything on at the end.";
      if (gone === "finish") return +v.size >= 1 ? "The balls are big again, so the bug is in <code>finish</code>. But now the lights are off, because you need that method too. Take out the <code>//</code>, then look at what's inside <code>finish</code>." : "Something else is making them tiny now too. Press Start over if you're not sure what changed.";
      if (PARTS.some(p => !calls(now.code, p))) return "More than one is off, so you can't tell which one did it. Turn off only one at a time.";
      if (v.balls !== "6") return `You have ${count(now)}. There should be 6, so leave <code>balls = 6;</code> how it was.`;
      if (v.sign === "") return "The sign is empty now. <code>decorate</code> should still set it.";
      if (+v.size === 2) return "The size is right, but the lights are off. <code>finish</code> should still turn them on.";
      if (+v.size !== 0.2) return `Now <code>size</code> is ${v.size}. It should be 2.0. Only one line is wrong, and it's in <code>finish</code>.`;
      return tried.has("finish") && "The bug is in <code>finish</code>. Which line in there makes the balls smaller? Take that line out.";
    },
    end: "You didn't have to read everything. You turned parts off until the problem went away, and then you knew where to look. That works on programs with hundreds of lines too. Next, see why debugging matters on a robot."
  }
];
const tried = new Set();                                     // the methods they've turned off so far

export default {...methods, id: "debugging", saved: "fbnf-debugging", upgrade: undefined, lines: [...methods.lines, ...loops.lines], steps};
