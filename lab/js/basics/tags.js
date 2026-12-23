// Why lists matter: a camera sees a different number of AprilTags every time, and sometimes none.
import {line, END} from "../parts/common.js";
import {result} from "./sorting.js";
import lists, {nums, plain} from "./lists.js";

const LOOP = "for (int i = 0; i < seen.size(); i++) {\n    if (seen.get(i) < closest) {\n        closest = seen.get(i);\n    }\n}\n";
const NEW = "ArrayList<Double> seen = new ArrayList<>();\n", sees = list => NEW + list.map(n => `seen.add(${n.toFixed(1)});\n`).join("");
const CAMERA = `${sees([40, 22.5, 61])}\ndouble closest = seen.get(0);\n${LOOP}`;
const NONE = `${NEW}\ndouble closest = seen.get(0);\n${LOOP}boolean seesOne = closest < 1000;\n`;
const ADD = /^[ \t]*seen\s*\.\s*add\s*\([^)]*\)\s*;[ \t]*\n?/gm;
const seeing = (code, list) => code.replace(ADD, "").replace(/(\bseen\s*=\s*new\s+ArrayList\s*<[^>]*>\s*\(\s*\)\s*;[^\n]*\n)/, `$1${list.map(n => `seen.add(${n.toFixed(1)});\n`).join("")}`);
const seen = now => nums(now.values.seen);
const TRIES = [[40, 22.5, 61], [18], [12, 30], [90, 80, 70, 5]];
/** the first list where it doesn't find the closest one, or undefined */
const wrong = code => TRIES.find(t => +result(lesson, seeing(code, t))?.closest !== Math.min(...t));

const LINES = [
  line(["ArrayList", "A list that can grow and shrink."], ["<Double>", "What goes in it. Numbers with a decimal point, like double."], [" ", ""], ["seen", "How far away each tag is, in inches."], [" = new ArrayList", "Makes a new, empty one."], ["<>()", "The <> means the same kind as on the left."], [END, ""]),
  line(["seen", "The list."], [".add(", "Puts one at the end."], ["40.0", "How far away this tag is, in inches.", /-?[\d.]+/], [");", ""]),
  line(["double ", "A number that can have a decimal point."], ["closest", "The closest one it's found so far."], [" = ", ""], ["seen.get(0)", "What it starts with.", /seen\.get\(0\)|-?[\d.]+/], [END, ""]),
  line(["for (", "Runs the code between { and } again and again."], ["int i = 0;", "Starts at the first one."], [" i < seen.size();", "Keeps going until it's looked at all of them, however many there are."], [" i++", "On to the next one."], [") {", ""]),
  line(["if (", "Only runs the part inside if this is true."], ["seen.get(i) < closest", "Is this one closer than the closest one so far?"], [") {", ""]),
  line(["closest", ""], [" = ", ""], ["seen.get(i)", "This one is closer, so remember it instead."], [END, ""]),
  line(["boolean ", "True or false."], ["seesOne", "Did it see any tags?"], [" = ", ""], ["closest < 1000", "If it found one, closest is a real distance, a lot less than 1000."], [END, ""])
];

const steps = [
  {
    title: "Find the closest one", start: CAMERA, row: 4, lines: LINES, needs: ["seen", "closest"],
    text: "An AprilTag is a square code, kind of like a QR code, that a robot's camera can spot. The camera tells you how far away each one is. Sometimes it sees 1, sometimes 5, so you can't use an array with a set size. It has to be a list. This code goes through it and remembers the closest one. Watch it, then add a tag that's even closer, 18 inches away.",
    point: (now, ok) => !ok && [/(seen\s*\.\s*add\s*\(\s*61\.0\s*\)\s*;)/, "Under this, type seen.add(18.0);"],
    done: now => !now.error && !now.stuck && seen(now).length > 3 && +now.values.closest === Math.min(...seen(now)) && +now.values.closest < 22.5 && Math.min(...seen(now)) > 0 && wrong(now.code) === undefined,
    oops: now => {
      if (now.error) return "";
      const s = seen(now), near = Math.min(...s);
      if (wrong(now.code)) return "Now it doesn't always find the closest one. Press Start over, and only add a tag.";
      if (!s.length || +now.values.closest !== near) return "That tag got added after the loop already looked. Put it above <code>double closest</code>.";
      if (near <= 0) return "A tag can't be 0 inches away, or less. Try 18.0.";
      return s.length > 3 ? near >= 22.5 && `The camera sees ${s.length} tags now, but the closest one is still ${near} inches away. Add one that's closer, like 18.0.` : s.length < 3 || near !== 22.5 ? "Keep the 3 tags that were there, and add one more under them." : "";
    },
    end: "It found the new one, and you didn't have to change the loop. That's how real FTC code does it too: the camera gives you a list of the tags it sees, and you go through it with a loop."
  },
  {
    title: "Nothing in sight", start: NONE, row: 2, lines: LINES, fix: true, needs: ["seen", "closest", "seesOne"],
    text: "This time the camera isn't pointed at any tags, so the list is empty. The code still asks for the first one, and there isn't one, so Java stops with an error. On a robot, your whole program would stop in the middle of a match, just because the camera was facing the wrong way. Start <code>closest</code> at 1000 instead. That's farther than any tag could be, so any real one will replace it.",
    point: (now, ok) => ok ? ["box:seesOne", "It knows there's nothing there"] : /double\s+closest\s*=\s*seen\s*\.\s*get/.test(plain(now.code)) && [/\bdouble\s+closest\s*=\s*(seen\s*\.\s*get\s*\(\s*0\s*\))/, "Change this to 1000"],
    done: now => !now.error && !now.stuck && seen(now).length === 0 && now.values.seesOne === "false" && wrong(now.code) === undefined && TRIES.every(t => result(lesson, seeing(now.code, t))?.seesOne === "true"),
    oops: now => {
      if (now.error) return "";
      if (seen(now).length) return "It doesn't crash when it sees a tag, but it won't always see one. Take the tags out, and fix it so it works with none.";
      const c = +now.values.closest;
      if (now.values.seesOne === "true") return c <= 0 ? `If it starts at ${c}, no tag can ever be closer, so it never picks one. Start at 1000.` : `It didn't see anything, but <code>seesOne</code> is true, because ${c} is less than 1000. Start at 1000.`;
      return "It doesn't crash anymore, but now it gets it wrong when there is a tag. Press Start over, and only change <code>seen.get(0)</code> to 1000.";
    },
    end: "No crash, and <code>seesOne</code> is false, so the robot knows not to drive anywhere. You'd put the driving inside <code>if (seesOne) { }</code>. Any time you use a list, ask yourself what happens when it's empty."
  }
];

const lesson = {...lists, id: "tags", saved: "fbnf-tags", lines: LINES, steps, looking: undefined};
export default lesson;
