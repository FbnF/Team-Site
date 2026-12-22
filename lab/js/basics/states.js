// State machines: a traffic light. It runs slowly and lights up each line, so you can see which rule runs each time around the loop.
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import kinds from "./kinds.js";
import {renamed} from "./methods.js";

const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
@TeleOp(name = "States")
public class States extends LinearOpMode {
public void runOpMode() { waitForStart(); theOpMode(); while (opModeIsActive()) { idle(); } }
`;
const wrap = code => `${HEAD}${renamed(code)}\n}`;
const ENUM = "enum Light { GREEN, YELLOW, RED }\n";
const plain = code => code.replace(/\/\/.*/g, "");

/** What the light is each time the loop starts over, with repeats taken out: [{light}]. With no loop, just what it ends up as. null if it doesn't run. */
const tried = new Map();
export function timeline(code) {
  if (tried.has(code)) return tried.get(code);
  if (tried.size > 100) tried.clear();
  const text = plain(code), end = text.lastIndexOf("}", text.search(/\benum\b|\bclass\b/) >>> 0);
  const program = build(wrap(text.slice(0, end) + ' telemetry.addData("light", light); telemetry.update(); ' + text.slice(end)), {trace: true});
  let out = null;
  if (program.ok && /\bLight\s+light\b/.test(text)) {
    const run = runHeadless(program, {scene: kinds.scene, dur: 0.3});
    if (!run.error) {
      const seen = run.session.rt.trace.filter(e => e.kind === "check").map(e => e.vars?.find(v => v.name === "light")?.value).filter(Boolean);
      if (!seen.length) seen.push(run.session.host.screen.find(i => i.k === "light")?.v);
      out = seen.filter((light, i) => light && light !== seen[i - 1]).map(light => ({light}));
    }
  }
  tried.set(code, out);
  return out;
}
const ORDER = ["GREEN", "YELLOW", "RED"];
/** does it go green, yellow, red, green, ... and keep going? */
const cycles = code => { const t = timeline(code); return !!t && t.length >= 6 && t.every((s, i) => s.light === ORDER[i % 3]); };
const order = t => t.slice(0, 5).map(s => s.light).join(" → ") + (t.length > 5 ? " → ..." : "");
const rule = (from, to) => `after the last <code>}</code>, type <code>else if (light == Light.${from}) {</code>, then <code>light = Light.${to};</code>, then <code>}</code>`;
/** what to say when it doesn't go around right */
function wrong(now) {
  const t = !now.error && timeline(now.code);
  if (!t || !t.length || cycles(now.code)) return "";
  if (t.length === 1) return `It stays ${t[0].light} the whole time.`;
  const k = t.findIndex((s, i) => s.light !== ORDER[i % 3]);
  if (k === 0) return `It starts on ${t[0].light}. Start it on GREEN.`;
  return k < 0 ? `It goes ${order(t)}, and then it stays ${t.at(-1).light}.` : `It goes ${order(t)}. After ${t[k - 1].light}, it should go to ${NEXT[t[k - 1].light]}.`;
}

const LOOP = rules => `void runOpMode() {\n    Light light = Light.GREEN;\n\n    while (opModeIsActive()) {\n${rules}    }\n}\n\n${ENUM}`;
const RULE = (word, from, to) => `${word}if (light == Light.${from}) {\n            light = Light.${to};\n        }`;
const CHAIN = (...rules) => `        ${rules.join(" ")}\n`;
const TWO = LOOP(CHAIN(RULE("", "GREEN", "YELLOW"), RULE("else ", "YELLOW", "RED")));
const APART = LOOP(`        ${RULE("", "GREEN", "YELLOW")}\n        ${RULE("", "YELLOW", "RED")}\n        ${RULE("", "RED", "GREEN")}\n`);
const EMPTY = LOOP("\n");

const LINES = [
  line(["enum ", "Makes a list of names. Something of this kind can only be one of them."], ["Light", "The name of the list."], [" { GREEN, YELLOW, RED }", "The states, with commas between them.", /\{[^}]*\}/]),
  line(["Light ", "The kind. It can only be one of the names in Light."], ["light", "The name of this variable."], [" = ", "Stores what's on the right in the variable on the left."], ["Light.GREEN", "The state it starts in.", /Light\.\w+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["if (", "Only runs the part inside if this is true."], ["light == Light.GREEN", "Is the light green right now?", /light==Light\.\w+/], [") {", ""]),
  line(["} else if (", "Only checks this if the one above was false."], ["light == Light.YELLOW", "Is the light yellow right now?", /light==Light\.\w+/], [") {", ""]),
  line(["light", "The variable to change."], [" = ", "Stores what's on the right in the variable on the left."], ["Light.YELLOW", "The state it goes to next.", /Light\.\w+/], [END, "A semicolon. It goes at the end of the line."])
];

/** for Your turn: which rules they've written so far, as {GREEN: "YELLOW", ...} */
const rules = code => Object.fromEntries([...plain(code).matchAll(/\blight\s*==\s*Light\.(\w+)\s*\)\s*\{\s*light\s*=\s*Light\.(\w+)\s*;/g)].map(m => [m[1], m[2]]));
const NEXT = {GREEN: "YELLOW", YELLOW: "RED", RED: "GREEN"};

const steps = [
  {
    title: "One state at a time", start: `void runOpMode() {\n    Light light = Light.GREEN;\n}\n\n${ENUM}`, lines: LINES,
    text: "A traffic light is always doing one thing: it's green, yellow or red, never two at once. That's called its state. <code>enum</code> makes a list of the states, and a <code>Light</code> can only be one of them. Change <code>Light.GREEN</code> to <code>Light.RED</code>.",
    point: (now, ok) => !ok && [/Light\s+light\s*=\s*Light\.(\w+)/, "Change this to RED"],
    done: now => !now.error && timeline(now.code)?.[0]?.light === "RED",
    oops: now => { const t = !now.error && timeline(now.code); return !!t && !t.length && "Keep the line that makes <code>light</code>, so there's a state to show."; },
    end: "An enum is a kind you make up yourself. If you try <code>Light.BLUE</code>, Java stops you, because BLUE isn't on the list. So the light can never be in a state that doesn't exist."
  },
  {
    title: "What comes next", start: TWO, lines: LINES,
    text: "Each time around the loop, it checks which state it's in and follows the rule for that state. That's a state machine: the state it's in now, plus rules for what comes next. There's no <code>sleep</code> in here. We slowed it way down on this page so you can watch, but a real robot goes around a loop like this about 100 times a second. Watch it run. It gets stuck on red, because there's no rule for red. Add one after the last <code>}</code>: <code>else if (light == Light.RED) {</code>, then <code>light = Light.GREEN;</code>, then <code>}</code>.",
    point: (now, ok) => !ok && !/Light\.RED\s*\)/.test(plain(now.code)) && [/light\s*=\s*Light\.RED\s*;\s*\n\s*(\})/, "Add the rule for red after this }"],
    done: now => !now.error && cycles(now.code),
    oops: now => now.code.trim() === TWO.trim() ? "" : wrong(now),
    end: "Now it goes around forever: green, yellow, red, green. Every state has a rule, so it's never stuck. <code>else if</code> means it only checks that one if the ones above it were false."
  },
  {
    title: "All the rules at once", start: APART, lines: LINES,
    text: "This light never changes, even though it has all 3 rules. Watch the highlight. There's no <code>else</code>, so every <code>if</code> gets checked each time around. Green turns yellow, then the next <code>if</code> turns it red, then the next one turns it green again, all in one trip around the loop. Put <code>else</code> in front of the second and third <code>if</code>, so only one rule runs each time.",
    point: (now, ok) => !ok && [/\}\s*\n\s*(if)\s*\(\s*light\s*==\s*Light\.YELLOW/, "Put else in front of this"],
    done: now => !now.error && cycles(now.code),
    oops: now => /\belse\b/.test(plain(now.code)) ? wrong(now) : "",
    end: "With <code>else</code>, the first rule that fits is the only one that runs. That's the most common state machine mistake. If your robot skips right through its states, check for a missing <code>else</code>."
  },
  {
    title: "Your turn", start: EMPTY, row: 4, lines: LINES,
    text: "Write the 3 rules yourself, so the light goes green, yellow, red, and back to green. Start with <code>if (light == Light.GREEN) {</code> and use <code>else if</code> for the other two. If you forget how they look, go back a step.",
    point: (now, ok) => {
      if (ok) return null;
      const have = rules(now.code), need = Object.keys(NEXT).find(s => !have[s]);
      if (!Object.keys(have).length) return /\bif\b/.test(plain(now.code)) ? null : [{row: 4}, "Type if (light == Light.GREEN) {"];
      return need && [/light\s*=\s*Light\.\w+\s*;\s*\n\s*(\})(?![^]*light\s*=\s*Light)/, `Now the rule for ${need}`];
    },
    done: now => !now.error && cycles(now.code),
    oops: now => {
      if (now.error || cycles(now.code)) return "";
      const have = rules(now.code), bad = Object.entries(have).find(([from, to]) => NEXT[from] !== to), need = Object.keys(NEXT).find(s => !have[s]);
      if (bad) return `After ${bad[0]} should come ${NEXT[bad[0]]}, not ${bad[1]}.`;
      if (need && Object.keys(have).length) return `Now the rule for ${need}: ${rule(need, NEXT[need])}.`;
      return Object.keys(have).length === 3 ? wrong(now) || "" : "";
    },
    end: "You wrote a whole state machine. Next, see why robots use them."
  }
];

export default {
  ...kinds, id: "states", saved: "fbnf-states", paced: true, rerun: true, seconds: 0.8, wrap, headLines: HEAD.split("\n").length - 1, lines: LINES, steps, declared: () => [],
  now(session, code) { const last = timeline(code)?.[0]; return {code, values: last ? {light: last.light} : {}, boxes: last ? [{name: "light", kind: "Light"}] : []}; },
  status: () => "",
  stuck: () => false
};
