// The first lesson: what a variable is, and the kinds of values it can hold. Each one changes something in a picture.
import {line, END, NAME} from "../parts/common.js";
import {GOALS, jugglerCoach, jugglerDone, jugglerHolds, jugglerSays} from "./juggler.js";

// every variable in the code: [{kind, name}]. Ones made inside { } or ( ) are gone by the end, so they're left out.
export const outside = code => { let depth = 0; return code.replace(/\/\/.*/g, "").replace(/"[^"\n]*"|[^]/g, c => { if (c === "}" || c === ")") depth--; const keep = depth <= 0; if (c === "{" || c === "(") depth++; return keep ? c : ""; }); };
/** a class around all of their code: [, name, what's inside] */
export const CLASSED = /^\s*(?:public\s+)?class\s+(\w+)\s*\{([^]*)\}\s*$/;
export const variables = code => [...outside(code.match(CLASSED)?.[2] ?? code).matchAll(/\b(int|double|float|boolean|String|long|char)\s+([A-Za-z_]\w*)\s*=/g)].map(([, kind, name]) => ({kind, name}));
const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
@TeleOp(name = "Kinds")
public class Kinds extends LinearOpMode {
public void runOpMode() {
waitForStart();
`;
// afterward it reports every variable, so the page can show what's in it
const wrap = code => `${HEAD}${code}\n${variables(code).map(v => `telemetry.addData("${v.name}", ${v.name});`).join(" ")} telemetry.update();\nwhile (opModeIsActive()) { idle(); }\n}\n}`;

const is = {
  int: "A whole number. It can't have a decimal point.", double: "A number that can have a decimal point, like 1.5.",
  float: "A number that can have a decimal point. It stores fewer digits than a double.", boolean: "It can only be true or false.", String: "Words. It can be one letter or a whole sentence."
};
const declare = (kind, name, value, say, looks) => line([kind + " ", is[kind]], [name, "The name of this variable.", NAME], [" = ", "Stores what's on the right in the variable on the left."], [value, say, looks], [END, "A semicolon. It goes at the end of the line."]);
const LINES = [
  declare("int", "balls", "3", "The number it's storing.", /-?\d+/), declare("double", "size", "1.0", "The number it's storing.", /-?\d*\.?\d+/),
  declare("float", "size", "1.0f", "The number it's storing. The f says it's a float.", /-?[\d.]+f?/),
  declare("boolean", "lightsOn", "true", "What it's storing.", /true|false/), declare("String", "name", '"Stinger"', "The words it's storing.", /"[^"]*"/)
];

const has = (now, kind, name) => new RegExp(`\\b${kind}\\s+${name}\\s*=`).test(now.code);
const fine = now => !now.error;
const sameMath = now => Math.abs(now.values.a - now.values.b) <= Math.abs(now.values.a) * 1e-6;
function floatOops(now) {
  const {a, b} = now.values;
  if (!fine(now)) return "";
  if (!has(now, "float", "b")) return "Keep <code>float</code> in front of <code>b</code>, so you can see how it's different from a <code>double</code>.";
  if (!Number.isFinite(+a) || !Number.isFinite(+b)) return `You divided by 0. Java calls that <code>${/NaN/.test(a + b) ? "NaN" : "Infinity"}</code>. Try 7 instead.`;
  if (/=\s*-?\d+\s*\/\s*\d+\s*;/.test(now.code)) return "Without the <code>.0</code>, Java does whole number math and drops everything after the decimal point. Put <code>1.0</code> back.";
  if (!sameMath(now)) return /^0\.3333/.test(a) || /^0\.3333/.test(b) ? "" : "Now the two lines are doing different math. Give them the same numbers.";
  if (a.length <= b.length) return `This time they're the same. ${+a} is short enough for both of them to store. Try dividing by 7, which goes on and on.`;
  return "";
}

export const BALLS = /\bint\s+balls\s*=\s*(-?[\d.]+)/;                                // the number of balls
// done: is it right, at this moment? It's checked the whole time, so `end` only shows while it's true.
// oops: something specific to say when it isn't. after: what to say if it was right before.
// needs: variables the picture can't do without. coach: helps them write a line from nothing.
// point: where the bubble goes. ok is the same as done, and before says if it was ever done.
// start: the code a step begins with. Every step has its own, so it only shows what it's about.
// now: {code, values: {name: "text"}, error}
const steps = [
  {
    title: "Change a variable", start: 'int balls = 3;\n',
    text: "A variable stores something so your code can use it. This variable is called <code>balls</code>, and it's storing the number 3. That's why you see 3 balls. Change the 3 to a different number.",
    done: now => fine(now) && has(now, "int", "balls") && +now.values.balls >= 0 && now.values.balls !== "3",
    point: (now, ok) => ok ? [/\b(int)\s+balls\b/, "This means a whole number"] : [BALLS, "Change this number"],
    needs: ["balls"],
    oops: now => fine(now) && (+now.values.balls < 0 ? "Java is fine with a negative number, but you can't have less than 0 balls. Try a bigger number." : !has(now, "int", "balls") && "You changed the word in front too. That's coming up soon. For now, put <code>int</code> back."),
    end: "See the word <code>int</code>? It tells Java that <code>balls</code> is always a whole number, like 1, 7 or 20. It's short for integer."
  },
  {
    title: "Try half a ball", start: 'int balls = 3;\n',
    text: "What if you want 2 and a half balls? Change the number to 2.5 and see what Java does.",
    done: now => /lossy conversion/.test(now.error) && /\bint\s+\w+\s*=\s*-?\d*\.\d/.test(now.code),
    point: (now, ok, was, before) => ok ? [BALLS, "Make it a whole number"] : !before && [BALLS, "Type 2.5 here"],
    needs: ["balls"],
    oops: now => fine(now) && !has(now, "int", "balls") && "You found a way around it! That's coming up next. To see the error, put <code>int</code> back.",
    after: now => fine(now) && "You fixed it. An <code>int</code> has to be a whole number, so 2.5 won't work. Next is a kind that can store 2.5.",
    end: "You got an error, and that's okay. An <code>int</code> has to be a whole number, and 2.5 isn't one. Change it back to a whole number to fix it."
  },
  {
    title: "Numbers with a decimal", start: 'int balls = 3;\ndouble size = 1.0;\n',
    text: "When you need a number with a decimal point, use a <code>double</code>. The <code>size</code> variable sets how big the balls are. Try 1.5, then try 0.4.",
    done: now => fine(now) && has(now, "double", "size") && +now.values.size > 0 && +now.values.size !== 1,
    point: (now, ok) => !ok && [/\bsize\s*=\s*([\d.]+)/, "Try 1.5 here"],
    needs: ["balls", "size"],
    oops: now => fine(now) && (+now.values.size <= 0 ? "Then there's nothing to see. The size has to be more than 0." : !has(now, "double", "size") && "For this one, keep <code>double</code> in front of <code>size</code>."),
    end: "You'll use <code>double</code> a lot. To run a motor at half speed, you need the number 0.5, and an <code>int</code> can't store that."
  },
  {
    title: "What's a float?", start: 'double a = 1.0 / 3;\nfloat b = 1.0f / 3;\n',
    text: "A <code>float</code> can have a decimal point too, but it can't store as many digits as a <code>double</code>. The <code>f</code> tells Java it's a float. Both lines do 1 divided by 3. Make them both do 1 divided by 7.",
    done: now => fine(now) && has(now, "float", "b") && sameMath(now) && now.values.b.length < now.values.a.length && !/^0\.3333/.test(now.values.a),
    point: (now, ok) => {
      if (ok) return ["box:b", "This one is shorter"];
      const bottom = name => now.code.match(new RegExp(`\\b${name}\\s*=[^;\\n]*/\\s*([\\d.]+)`))?.[1];
      return +bottom("a") === 7 ? +bottom("b") !== 7 && [/\bb\s*=[^;\n]*\/\s*([\d.]+)/, "Now this one"] : [/\ba\s*=[^;\n]*\/\s*([\d.]+)/, "Change this to 7"];
    },
    needs: ["a", "b"],
    oops: floatOops,
    end: "Same math, but <code>b</code> has fewer digits because it's a <code>float</code>. When you need a decimal, just use a <code>double</code>. We're showing you <code>float</code> because you'll see it in robot code, like when you read a joystick."
  },
  {
    title: "True or false", start: 'int balls = 3;\nboolean lightsOn = true;\n',
    text: "A <code>boolean</code> can only be <code>true</code> or <code>false</code>. Right now <code>lightsOn</code> is <code>true</code>, so the lights are on. Change it to <code>false</code>.",
    done: now => !now.error && now.values.lightsOn === "false",
    point: (now, ok, was, before) => ok ? [/\blightsOn\s*=\s*(false)/, "Change it back"] : !before && [/\blightsOn\s*=\s*(true)/, "Change this to false"],
    needs: ["lightsOn"],
    after: now => fine(now) && "The lights are back on. You can switch them as many times as you want.",
    end: "The lights went off. Use a <code>boolean</code> when there are only two choices, like on or off. Change it back to <code>true</code> to turn the lights on again."
  },
  {
    title: "Words", start: 'String name = "Stinger";\n',
    text: "A <code>String</code> stores words. The words always go inside quotes. Change Stinger to your name.",
    done: now => fine(now) && has(now, "String", "name") && !!now.values.name.trim() && now.values.name !== "Stinger",
    point: (now, ok) => !ok && [/\bname\s*=\s*"([^"\n]*)"/, "Type your name here"],
    needs: ["name"],
    oops: now => fine(now) && now.values.name.trim() === "" && "There's nothing between the quotes, so the sign is empty. Type your name in there.",
    end: "The quotes show Java where your words start and end. Also, <code>String</code> starts with a capital S. The other kinds don't."
  },
  {
    title: "Make your own", start: "", lines: LINES, juggler: true,
    text: GOALS[0].text, done: jugglerDone, holds: jugglerHolds, oops: jugglerSays, coach: jugglerCoach,
    point: (now, ok) => ok && +now.values.balls < 10 && [BALLS, "Try more balls"],
    end: "You made that whole thing with four variables. Change any of them and see what happens. Next, see why variables matter."
  }
];

export default {
  id: "kinds", stage: "picture", saved: "fbnf-kinds", known: "", lines: [], steps, wrap, headLines: HEAD.split("\n").length - 1, scene: {type: "bench", hw: []},
  now(session, code) {
    const values = Object.fromEntries((session?.host.screen || []).filter(i => i.k != null).map(i => [i.k, String(i.v)]));
    return {code, values};
  },
  status(code) {
    const balls = +(code.match(/\bint\s+balls\s*=\s*(\d+)/)?.[1] || 0), size = +(code.match(/\bsize\s*=\s*([\d.]+)/)?.[1] || 1), speed = +(code.match(/\bspeed\s*=\s*(-?[\d.]+)/)?.[1] || 1);
    return balls > 60 ? "That's a lot of balls. The picture only fits 60." : size > 4 ? "That's as big as the picture can make them." : Math.abs(speed) > 5 ? "The robot can't go any faster than this." : "";
  }
};
