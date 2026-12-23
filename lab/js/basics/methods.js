// Methods: what one is, calling it, giving it a number and getting an answer back. Uses the same balls as the lessons before it.
import {line, END, NAME} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import kinds, {variables, CLASSED} from "./kinds.js";
import loops from "./loops.js";
import {methodCoach} from "./coach.js";

const MAIN = "void runOpMode() {";
const ADD = "void addBall() {\n    balls = balls + 1;\n    size = size + 0.25;\n}\n", TWO = "    balls = balls + 1;\n    size = size + 0.25;\n";
const program = (calls, method, balls = 0) => `int balls = ${balls};\n\n${MAIN}\n${calls.map(c => `    ${c}\n`).join("")}}\n\n${method}`;
const both = code => code.replace("\n\n", "\ndouble size = 0.5;\n\n");
const LONG = `int balls = 0;\ndouble size = 0.5;\n\n${MAIN}\n${TWO}\n${TWO}\n${TWO}}\n`;
const ONE = both(program(["addBall();"], ADD)), WALK = both(program(["addBall();", "size = 2.0;"], ADD)), NONE = both(program([""], ADD)), THREE = both(program(["addBall();", "addBall();", "addBall();"], ADD));
const VOIDS = program(["balls = grow(4);"], "void grow(int number) {\n    return number * 2;\n}\n"), EMPTY_HANDED = program(["addBall();", "addBall();"], "int addBall() {\n    balls = balls + 1;\n}\n");
const CLASS = `class Robot {
    int balls = 0;
    boolean lightsOn = false;

    void runOpMode() {
        addBall();
    }

    void addBall() {
        balls = balls + 1;
    }

    void turnOnLights() {
        lightsOn = true;
    }
}
`;
const GIVE = program(["addBalls(3);"], "void addBalls(int howMany) {\n    balls = balls + howMany;\n}\n");
const BACK = program(["balls = grow(4);"], "int grow(int number) {\n    return number * 2;\n}\n");
const WRITE = program(["removeBall();", "removeBall();"], "", 10);

// Here the code has its own runOpMode, so the real one calls it. It's the same length, so everything stays in the same place.
const HEAD = (rest = "") => `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
@TeleOp(name = "Methods")
public class Methods extends LinearOpMode {
public void runOpMode() { waitForStart(); theOpMode(); ${rest} }
`;
export const renamed = code => code.replace(/@Override(?=\s+(?:public\s+)?void\s+runOpMode)/g, "         ").replace(/\brunOpMode\b/g, "theOpMode");
// the report goes after the code, so the code always starts at the same spot
function wrap(code) {
  const [, name] = code.match(CLASSED) || [], from = name ? "it." : "";             // when they have their own class, make one and run it
  return `${HEAD("report(); while (opModeIsActive()) { idle(); }")}${renamed(code)}
${name ? `${name} it; void theOpMode() { it = new ${name}(); it.theOpMode(); }` : ""} void report() { ${variables(code).map(v => `telemetry.addData("${v.name}", ${from}${v.name});`).join(" ")} telemetry.update(); }\n}`;
}

const plain = code => code.replace(/\/\/.*/g, "");
/** the names of the methods they wrote */
const written = code => [...plain(code).matchAll(/\b(?:void|int|double|boolean|String)\s+(\w+)\s*\(/g)].map(m => m[1]).filter(n => n !== "runOpMode");
/** how many lines in runOpMode call this method */
export const calls = (code, name) => { const main = plain(code).match(/\brunOpMode\s*\(\s*\)\s*\{([^}]*)\}/)?.[1] || ""; return [...main.matchAll(new RegExp(`\\b${name}\\s*\\(`, "g"))].length; };
const many = now => `${+now.values.balls} ball${now.values.balls === "1" ? "" : "s"}`;
const times = n => n === 1 ? "once" : `${n} times`;

/** what balls would be if grow got a different number. The answers are kept until the code changes. */
const tried = {code: null};
function grown(code, n) {
  if (tried.code !== code) { for (const k in tried) delete tried[k]; tried.code = code; }
  if (n in tried) return tried[n];
  const built = build(wrap(code.replace(/(=\s*grow\s*\(\s*)-?\d+/, `$1${n}`)));
  return tried[n] = built.ok ? +kinds.now(runHeadless(built, {scene: kinds.scene, dur: 0.05}).session, code).values.balls : NaN;
}

const call = (name, say) => line([name, say, NAME], ["()", "Runs the method. Java jumps to it, runs what's inside, and comes back."], [END, "A semicolon. It goes at the end of the line."]);
const head = (kind, kindSay, name, inside, insideSay) => line([kind + " ", kindSay], [name, "The name of the method. You use it to call the method.", NAME], [`(${inside})`, insideSay, inside ? /\((int|double)\w+\)/ : /\(\)/], [" {", "The method's code starts here and ends at the matching }."]);
const VOID = "This method doesn't give anything back.", EMPTY = "It doesn't need any numbers to do its job.";
const LINES = [
  line(["void ", VOID], ["runOpMode", "Java starts here when you run a robot program."], ["()", EMPTY], [" {", "The code starts here and ends at the matching }."]),
  call("addBall", "The name of the method to run."), call("removeBall", "The name of the method to run."), call("turnOnLights", "The name of the method to run."),
  line(["addBalls", "The name of the method to run.", NAME], ["(3)", "The number to give it.", /\(-?\d+\)/], [END, "A semicolon. It goes at the end of the line."]),
  line(["balls", "The variable to change.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ["grow", "The method to run.", NAME], ["(4)", "The number to give it.", /\(-?\d+\)/], [END, "A semicolon. It goes at the end of the line."]),
  line(["return ", "Sends the answer back to the line that called this method."], ["number * 2", "The answer.", /[^;]+/], [END, "A semicolon. It goes at the end of the line."]),
  head("void", VOID, "addBall", "", EMPTY), head("void", VOID, "addBalls", "int howMany", "It needs a whole number, and it calls that number howMany."),
  head("int", "This method gives back a whole number.", "grow", "int number", "It needs a whole number to work with."),
  line(["class ", "Holds variables and methods together."], ["Robot", "The name of the class.", NAME], [" {", "Everything until the matching } belongs to this class."]),
  line(["size", "The variable to change.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ["size + 0.25", "What's in size now, plus a little more.", /\w+[+-][\w.]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["balls", "The variable to change.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ["balls + 1", "What's in balls now, plus or minus something.", /\w+[+-]\w+/], [END, "A semicolon. It goes at the end of the line."])
];

const lost = (now, name) => !now.error && !written(now.code).includes(name) && `The <code>${name}</code> method is gone. Press Start over to get it back.`;
const uncalled = (now, name) => !now.error && !calls(now.code, name) && `Nothing calls <code>${name}</code>, so it never runs. Put <code>${name}();</code> inside <code>runOpMode</code>.`;

const steps = [
  {
    title: "Without a method", start: LONG,
    text: "Java starts at <code>runOpMode</code> and runs each line in order. These two lines add a ball and make the balls a little bigger. To do that 3 times, someone wrote them 3 times. Make it add 2 balls each time instead of 1.",
    point: (now, ok) => { if (ok || now.error) return null; const at = now.code.search(/balls\s*=\s*balls\s*\+\s*1\b/); return at >= 0 && [/\bballs\s*=\s*balls\s*\+\s*(1)\b/, adds(now.code).some(n => n === 2) ? "Now this one" : "Change this to 2"]; },
    done: now => !now.error && adds(now.code).length === 3 && adds(now.code).every(n => n === 2) && now.values.balls === "6",
    needs: ["balls"],
    oops: now => { const a = adds(now.code); return !now.error && (a.length !== 3 ? "It should still add balls 3 times. Press Start over if you want the lines back." : a.every(n => n === 2) ? "Start <code>balls</code> at 0, so you can see all 6 get added." : a.some(n => n !== 1) && `You got ${many(now)}. All three need to say <code>balls + 2</code>, or you won't get 6.`); },
    end: "You had to change it in 3 places. If you miss one, it comes out wrong. Wouldn't it be easier to write those two lines once, and use them 3 times? That's what a method is for."
  },
  {
    title: "What a method is", start: ONE, row: 4,
    text: "Here are the same two lines, but written once, at the bottom. The line above them gives them a name, <code>addBall</code>. That's a method. Now whenever you write <code>addBall();</code> Java runs those two lines for you. That's called calling the method. Call it one more time.",
    point: (now, ok) => !ok && calls(now.code, "addBall") === 1 && [/\{\s*(addBall\s*\(\s*\)\s*;)/, "Type addBall(); again under this"],
    done: now => !now.error && calls(now.code, "addBall") > 1 && +now.values.balls === calls(now.code, "addBall"),
    needs: ["balls"],
    oops: now => lost(now, "addBall") || uncalled(now, "addBall") || !now.error && now.values.balls !== "1" && `You got ${many(now)}, but <code>addBall</code> ran ${times(calls(now.code, "addBall"))}. Leave the rest how it was, and only add another <code>addBall();</code>`,
    end: "You didn't have to write those two lines again. You just used their name. <code>runOpMode</code> is a method too. It's the one your robot runs when you press start."
  },
  {
    title: "Watch it run", start: WALK, watch: true,
    text: "Java doesn't run this from top to bottom. It jumps around. Press <b>Next</b> under the code to go one line at a time, and follow the highlight. The dashed box is the line Java has to come back to.",
    point: now => !now.error && !now.seen && ["walk", "Press this"],
    done: now => !now.error && now.seen && calls(now.code, "addBall") > 0 && written(now.code).includes("addBall"),
    holds: now => !now.error,
    oops: now => lost(now, "addBall") || uncalled(now, "addBall"),
    needs: ["balls"],
    end: "See the jump? When Java got to <code>addBall();</code> it went down to the method and ran what's inside. Then it came back up and did the next line, <code>size = 2.0;</code>"
  },
  {
    title: "Nothing happens", start: NONE, row: 4,
    text: "Here's a mistake everyone makes. The <code>addBall</code> method is right there, but you have 0 balls. Writing a method doesn't run it. You have to call it. Fix it so you get a ball.",
    point: (now, ok) => !ok && !calls(now.code, "addBall") && [/\brunOpMode\s*\(\s*\)\s*(\{)/, "Call it in here: addBall();"],
    done: now => !now.error && calls(now.code, "addBall") > 0 && +now.values.balls === calls(now.code, "addBall"),
    needs: ["balls"],
    oops: now => lost(now, "addBall") || !now.error && now.values.balls !== "0" && (calls(now.code, "addBall") ? `You got ${many(now)}, but <code>addBall</code> ran ${times(calls(now.code, "addBall"))}. Start <code>balls</code> at 0 and add 1 in the method.` : "You got a ball without the method. Put <code>balls</code> back to 0, then call <code>addBall();</code> inside <code>runOpMode</code>."),
    end: "Now it runs. If your robot isn't doing something and the code looks right, check if anything calls that method. Java won't tell you."
  },
  {
    title: "Change it in one place", start: THREE,
    text: "Remember changing it in 3 places? This time <code>addBall</code> is a method, and it's called 3 times. Make each one add 2 balls again.",
    point: (now, ok) => !ok && [/\bballs\s*=\s*balls\s*\+\s*(\d+)/, "Change this to 2"],
    done: now => !now.error && calls(now.code, "addBall") > 1 && +now.values.balls === calls(now.code, "addBall") * 2 && /\bint\s+balls\s*=\s*0\s*;/.test(now.code),
    needs: ["balls"],
    oops: now => lost(now, "addBall") || uncalled(now, "addBall") || !now.error && (!/\bint\s+balls\s*=\s*0\s*;/.test(now.code) ? "Start <code>balls</code> at 0, so the method has to add them all." : +now.values.balls !== calls(now.code, "addBall") ? `You got ${many(now)}. If each call adds 2, you should get ${calls(now.code, "addBall") * 2}.` : calls(now.code, "addBall") !== 3 && "You changed the calls. This time, leave those alone and change the number inside the method."),
    end: "You only changed one number this time, and all 3 calls add 2 balls. That's why you make a method when you need the same lines more than once."
  },
  {
    title: "Give it a number", start: GIVE,
    text: "You can hand a method a number. The 3 in <code>addBalls(3)</code> goes into <code>howMany</code>, and the method adds that many balls. Change the 3 to get 7 balls.",
    point: (now, ok) => !ok && [/\{\s*addBalls\s*\(\s*(-?\d+)/, "Change this to 7"],
    done: now => !now.error && calls(now.code, "addBalls") > 0 && now.values.balls === "7" && /\bint\s+balls\s*=\s*0\s*;/.test(now.code) && uses(now.code),
    needs: ["balls"],
    oops: now => lost(now, "addBalls") || !now.error && (!calls(now.code, "addBalls") ? "Nothing calls <code>addBalls</code> now, so it never runs. Put <code>addBalls(7);</code> inside <code>runOpMode</code>." : !uses(now.code) ? "The method isn't using <code>howMany</code> anymore, so it doesn't matter what number you give it. It should say <code>balls = balls + howMany;</code>" : !/\bint\s+balls\s*=\s*0\s*;/.test(now.code) ? "Start <code>balls</code> at 0, so the method has to add them all." : now.values.balls !== "3" && `You got ${many(now)}. You need 7.`),
    end: "<code>howMany</code> is called a parameter. It's a variable that only exists inside this method, and it gets whatever number you put in the ( ). So one method can add 7 balls or 20."
  },
  {
    title: "Get an answer back", start: BACK,
    text: "This method starts with <code>int</code> instead of <code>void</code>, so it gives back a whole number. <code>return</code> sends the answer back to the line that called it. That's how <code>balls</code> gets 8. Make <code>grow</code> give back 3 times the number.",
    point: (now, ok) => !ok && [/\breturn\s+\w+\s*\*\s*(\d+)/, "Change this to 3"],
    done: now => !now.error && calls(now.code, "grow") > 0 && [4, 5, 9].every(n => grown(now.code, n) === n * 3),
    needs: ["balls"],
    oops: now => lost(now, "grow") || !now.error && (!/=\s*grow\s*\(\s*-?\d+\s*\)\s*;/.test(now.code) ? "Keep <code>balls = grow(4);</code> inside <code>runOpMode</code>, so <code>balls</code> gets the answer." : [4, 5].every(n => grown(now.code, n) === n * 2) ? +now.values.balls !== 8 && "You changed the number you give it. This time, change what the method does with it." : grown(now.code, 4) === 12 ? "It works for 4, but it should give back 3 times any number. Use <code>number * 3</code>." : `If you give it 4, it gives back ${grown(now.code, 4)}. It should be 12.`),
    end: "Some methods do something, like <code>addBall</code>. Others work something out and give you the answer, like this one. If a method says <code>int</code> in front, it has to <code>return</code> an <code>int</code>."
  },
  {
    title: "What void means", start: VOIDS, first: BACK, fix: true,
    text: "Here's a mistake. <code>void</code> means nothing comes back from this method. But this one has a <code>return</code>, and <code>balls</code> is waiting for the answer. So Java won't run it. The answer is a whole number, so change <code>void</code> to <code>int</code>.",
    point: (now, ok) => !ok && [/\b(void)\s+grow\b/, "Change this to int"],
    done: now => !now.error && /\bint\s+grow\b/.test(now.code) && calls(now.code, "grow") > 0 && [4, 5].every(n => grown(now.code, n) === n * 2),
    needs: ["balls"],
    oops: now => lost(now, "grow") || !now.error && (!/=\s*grow\s*\(\s*-?\d+\s*\)\s*;/.test(now.code) ? "It runs, but now nothing uses the answer. Keep <code>balls = grow(4);</code> inside <code>runOpMode</code>." : !/\bint\s+grow\b/.test(now.code) ? "The answer is a whole number, so <code>grow</code> should say <code>int</code>." : "It runs now, but <code>grow</code> should still give back <code>number * 2</code>."),
    end: "The word in front of the name says what comes back. <code>int</code> means a whole number, <code>double</code> means a number with a decimal, and <code>void</code> means nothing."
  },
  {
    title: "When not to use return", start: EMPTY_HANDED, first: program(["", ""], "void addBall() {\n    balls = balls + 1;\n}\n"), fix: true,
    text: "This has the opposite mistake. <code>addBall</code> says it gives back an <code>int</code>, but it never returns one. It doesn't need to. It just adds a ball, and nobody is waiting for an answer. Change <code>int</code> to <code>void</code>.",
    point: (now, ok) => !ok && [/\b(int|double|boolean|String)\s+addBall\b/, "Change this to void"],
    done: now => !now.error && /\bvoid\s+addBall\b/.test(now.code) && calls(now.code, "addBall") > 0 && +now.values.balls === calls(now.code, "addBall"),
    needs: ["balls"],
    oops: now => lost(now, "addBall") || uncalled(now, "addBall") || !now.error && (!/\bvoid\s+addBall\b/.test(now.code) ? "That runs, but nothing uses what it returns. Take out the <code>return</code> and use <code>void</code>." : `You got ${many(now)}, but <code>addBall</code> ran ${times(calls(now.code, "addBall"))}. Each one should add 1.`),
    end: "So how do you pick? If the line that calls it needs an answer, use <code>return</code>, like <code>balls = grow(4);</code> If the method just does something, like adding a ball or spinning a motor, use <code>void</code> and leave out the <code>return</code>."
  },
  {
    title: "Your turn", start: WRITE, first: program([], "", 10), row: 7,
    text: "This calls <code>removeBall</code> twice, but nobody's written it yet, so Java doesn't know what it is. Write it under <code>runOpMode</code>. Type <code>void</code>, the name, <code>( )</code> and then <code>{ }</code>. What the method does goes between the <code>{</code> and <code>}</code>. This one should take 1 ball away.",
    point: (now, ok) => null,
    done: now => !now.error && written(now.code).includes("removeBall") && calls(now.code, "removeBall") > 0 && +now.values.balls === 10 - calls(now.code, "removeBall") && /\bint\s+balls\s*=\s*10\s*;/.test(now.code),
    oops: now => !now.error && (!written(now.code).includes("removeBall") ? "It runs, but <code>removeBall</code> is gone. Write a method called <code>removeBall</code>." : !calls(now.code, "removeBall") ? uncalled(now, "removeBall") : !/\bint\s+balls\s*=\s*10\s*;/.test(now.code) ? "Start <code>balls</code> at 10, and let the method take them away." : now.values.balls === "10" ? "Your method runs, but it doesn't change <code>balls</code> yet. Take 1 away from it." : +now.values.balls > 10 ? "Now there are more balls. Your method should take 1 away, not add." : `You have ${many(now)} left. If each call takes 1 away, you should have ${10 - calls(now.code, "removeBall")}.`),
    needs: ["balls"],
    coach: code => methodCoach(code, {name: "removeBall", body: "Now take 1 ball away in here"}),
    end: "You wrote that method yourself. It's <code>void</code> because it takes a ball away and doesn't need to tell anyone an answer."
  },
  {
    title: "What a class is", start: CLASS, row: 5,
    text: "Now there's a <code>class</code> around everything. A method does one job, like adding a ball. A class holds the variables and all the methods that go together. This class is called <code>Robot</code>, and it has 2 variables and 3 methods. Nothing calls <code>turnOnLights</code> yet. Call it inside <code>runOpMode</code>.",
    point: (now, ok) => !ok && !calls(now.code, "turnOnLights") && [/\{\s*(addBall\s*\(\s*\)\s*;)/, "Type turnOnLights(); under this"],
    done: now => !now.error && CLASSED.test(now.code) && calls(now.code, "turnOnLights") > 0 && now.values.lightsOn === "true",
    needs: ["balls", "lightsOn"],
    oops: now => !now.error && (!CLASSED.test(now.code) ? "The <code>class</code> is gone. Press Start over to get it back." : lost(now, "turnOnLights") || (now.values.lightsOn === "true" ? "The lights are on, but <code>turnOnLights</code> didn't do it. Put <code>lightsOn</code> back to <code>false</code> and call <code>turnOnLights();</code>" : calls(now.code, "turnOnLights") && "It's called, but the lights are still off. The method should say <code>lightsOn = true;</code>")),
    end: "So a method is one thing the robot can do. The class is the whole robot: what it knows, and everything it can do. Every robot program is a class. It was there the whole time, we just hid it to keep things simple."
  }
];
/** what each line that adds to balls adds, like [1, 1, 2] */
function adds(code) { return [...plain(code).matchAll(/\bballs\s*(?:=\s*balls\s*\+|\+=)\s*(\d+)\s*;/g)].map(m => +m[1]); }
/** does the method use the number it's given? */
function uses(code) { const p = plain(code).match(/\baddBalls\s*\(\s*int\s+(\w+)/)?.[1]; return !!p && plain(code).split(new RegExp(`\\b${p}\\b`)).length > 2; }

export default {
  ...kinds, id: "methods", saved: "fbnf-methods-2", trace: true, eager: true, wrap, headLines: HEAD().split("\n").length - 1, lines: LINES, steps,
  status: code => +(code.match(/\baddBalls\s*\(\s*(\d+)/)?.[1] || 0) > 60 ? "That's a lot of balls. Only 60 fit in the picture." : "",
  stuck: loops.stuck,
  /** the first version had fewer steps, so move what they wrote to where that step is now */
  upgrade() {
    const old = JSON.parse(localStorage.getItem("fbnf-methods") || "null"), at = [1, 3, 4, 5, 6, 9], codes = [];
    if (!Array.isArray(old?.codes)) return null;
    old.codes.forEach((c, i) => { codes[at[i]] = c; });
    return {codes, step: 0, finished: (old.finished || []).map(i => at[i])};
  }
};
