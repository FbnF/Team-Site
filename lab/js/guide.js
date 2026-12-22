// Runs a guide: wire it up, write the code line by line, run it, drive it. Each part of the page appears when it's needed.
// The page says which one with <main data-part="motor">, and parts/motor.js says what's in it.
//
// Its steps happen in order, and `phase` is which of the four words at the top is lit.
//   take a part out:    take: a kind from the bin (or a list of them), at: [x, z] where Next puts it on the mat.
//                       uses: parts to light up in the bin for a step that isn't only `take`. onto: circle where a part of this kind bolts on.
//   plug something in:  part, id: the connector and where it goes, as the guide counts it (motor port 0 is 0, the programmer is "prog").
//                       item: whose connector, if it isn't the guide's own kind. then: another one to connect along with it.
//                       oops(now): what to say if it's in the wrong spot.
//   type some lines:    lines, and where they go: `after` a line (block: after its closing brace) or `before` one (wrap: put the next line inside it).
//                       within: look for `before` below this line. clear: empty the block first.
//   do something:       done(now, seen) is true once it has happened. `seen` is wiped when play is pressed. end: what to say then.
// fresh: a step that wasn't there before the parts bin, so a visit saved before then skips it.
import "./page.js";
import {createBench} from "./bench.js";
import {make} from "./devices.js";
import {createWorld, defaultConfig, cleanConfig, hardware, portNumber} from "./world.js";
import {createBin} from "./bin.js";
import {pad, poll} from "./gamepad.js";
import {createEditor} from "./editor.js";
import {using, nameOf, rowOf, squash, follow} from "./suggest.js";
import {build, Session} from "./runner.js";

const GUIDES = [["motor", "Motors.java"], ["servo", "Servos.java"], ["color", "ColorSensors.java"], ["distance", "DistanceSensors.java"], ["limelight", "Limelights.java"], ["webcam", "Webcams.java"], ["gripper", "Gripper.java"], ["shooter", "Shooter.java"], ["drivetrain", "Drivetrain.java"]];
const which = document.getElementById("guide").dataset.part;
const {default: part} = await import(`./parts/${which}.js`);
const {steps: STEPS, lines: LINES, given: GIVEN, skeleton: SKELETON} = part;

const $ = id => document.getElementById(id);

$("title").textContent = part.name;
$("files").append(...GUIDES.map(([id, file]) => {
  const a = Object.assign(document.createElement("a"), {href: id + ".html", textContent: file});
  if (id === which) a.setAttribute("aria-current", "page");
  return a;
}));
$("files").querySelector("[aria-current]").scrollIntoView({block: "nearest", inline: "nearest"});

let step = 0;
const finished = new Set();
const mine = line => using(line, part.varName, nameOf(source(), part.type, part.varName));      // a guide line, with whatever name they picked
const stepLines = () => (STEPS[step].lines || []).map(mine);
const editor = createEditor($("code"), {
  guide: () => ({now: stepLines(), all: [...GIVEN, ...Object.values(LINES)].map(mine)}),
  onChange() { nameIt(); layout(); save(); },
  onEnter,
  onFollow: showProgress
});
function source() { return editor ? editor.text() : SKELETON; }

// ---- remembering where they were, in this browser ----
let ready = false;                                           // don't save until the last visit has been put back
function save() {
  if (!ready) return;
  const {line, ch} = editor.cm.getCursor();
  const items = world.all().map(i => ({id: i.id, kind: i.kind, at: [Math.round(i.body.position.x), Math.round(i.body.position.z), +i.body.rotation.y.toFixed(4)], state: i.save?.()}));
  try { localStorage.setItem(part.saved, JSON.stringify({code: source(), step, furthest, done: furthest === STEPS.length - 1, finished: [...finished], items, wiring: bench.wiring, config, cursor: [line, ch]})); }
  catch { /* private window or full: the page still works, it just won't remember */ }
}
function saved() {
  try { return JSON.parse(localStorage.getItem(part.saved)); } catch { return null; }
}

let session = null;
let seen = {};

// ---- messages ----
function say(text, error) {
  if ($("msg").textContent !== text) $("msg").textContent = text;
  $("msg").className = error ? "err" : "";
}

function showError(e) {
  say(`Line ${e.line}: ${e.message}${e.hint ? ". " + e.hint : ""}`, true);
  if (e.line) editor.markLine(e.line);
}

function clearError() {
  editor.clearLine();
  say("");
}

// ---- the mat ----
const on = () => session?.state === "init" || session?.state === "running";
const visit = saved();
const config = cleanConfig(visit?.config, defaultConfig(part.config));
if (part.robot) $("bench").classList.add("field");
const bench = createBench($("bench"), {
  make, robot: !!part.robot,
  allowed() {
    if (on()) say("Press stop before you touch the wires.", true);
    return !on();
  },
  onChange: () => wired(),
  onError(e) {
    console.error(e);
    say("The motor model didn't load. Try refreshing the page.", true);
  }
});
const world = createWorld(bench, config);
const bin = createBin($("bin"), {bench, world, busy: on, say, changed: () => wired(),
  spotFor: kind => { const s = STEPS[step]; return s?.take && [s.take].flat().includes(kind) ? s.at : undefined; }, dropped: () => pointAt()});

// The guide counts ports the way the hub labels them: motor port 0 is 0, a motor's own red socket is "red",
// the programmer's pins are "prog". The bench names every spot on the mat ("m0", "motor1.red", "programmer1.servo").
const counted = s => s === "power" ? 0 : portNumber(s) ?? (s ? {servo: "prog", red: "red", black: "black"}[s.split(".").pop()] : null) ?? null;
function spotFor(item, plug, n) {
  if (n === null || n === undefined || n === "") return null;
  if (plug === "red" || plug === "black") return item.id + "." + n;
  if (n === "prog") { const p = world.main("programmer"); return p ? p.id + ".servo" : null; }
  return {motor: "m", drivemotor: "m", flymotor: "m", servo: "s", color: "i", distance: "i", limelight: "u", webcam: "u"}[item.kind.split(":")[0]] + n;
}
const plugOf = (item, plug) => item ? item.id + "." + plug : null;
// how the guide's own part is wired, the way the guide counts it
function view(kind = part.kind) {
  const it = world.main(kind);
  return {battery: bench.live() ? 0 : null, plug: counted(world.spot(it)), red: counted(world.spot(it, "red")), black: counted(world.spot(it, "black")), item: it};
}
// connect("plug", 0) for the guide's part, or connect("plug", 0, "motor") for another one
function connect(plug, n, kind = part.kind) {
  if (plug === "battery") return bench.connect("battery", n === null ? null : "power");
  const it = world.main(kind);
  if (it) bench.connect(plugOf(it, plug), spotFor(it, plug, n));
}

const selects = part.selects.map(s => {                     // only shows up for keyboards
  const el = document.createElement("select"), label = document.createElement("label");
  el.append(...s.options.map(([value, text]) => new Option(text, value)));
  el.onchange = () => s.set(el.value, (plug, n) => connect(plug, n));
  label.append(s.label, el);
  $("wiring").append(label);
  return el;
});

function wired() {
  for (const it of [...world.of("color"), ...world.of("distance"), ...world.of("limelight"), ...world.of("webcam")]) world.autoName(it);
  const live = bench.live();
  $("link").textContent = live ? "Robot Connected" : "Disconnected";
  $("link").classList.toggle("off", !live);
  const w = view();
  part.selects.forEach((s, i) => { selects[i].value = s.get(w) ?? ""; selects[i].disabled = !w.item || on(); });
  bin.refresh();
  if (STEPS[step].part || STEPS[step].take || STEPS[step].uses) { pointAt(); showText(); }
  save();
}

// ---- Driver Station ----
function buttons() {
  const s = session?.state;
  // one big button that changes, like the real app. After INIT there's also a small stop in the corner.
  const hadFocus = $("init").parentElement.contains(document.activeElement);
  $("init").hidden = on();
  $("play").hidden = s !== "init";
  $("stop").hidden = !on();
  $("stop").classList.toggle("small", s === "init");
  if (hadFocus) $(s === "init" ? "play" : s === "running" ? "stop" : "init").focus();
  selects.forEach(el => { el.disabled = on() || !view().item; });
  bin.refresh();
}

$("init").onclick = () => {
  clearError();
  if (!bench.live()) return say("The Control Hub has no power. Plug the battery back in.", true);
  const program = build(source());
  if (program.ok) {
    session = new Session(program, {type: "bench", hw: hardware(config)});
    world.start(session);
    wired();
    say("Initialized. Press play when you're ready.");
  } else {
    showError(program.errors[0]);
  }
  buttons();
};
const opName = () => source().match(/@(?:TeleOp|Autonomous)\s*\([^)]*name\s*=\s*"([^"]*)"/)?.[1] || "No OpMode found";
function nameIt() { $("opname").textContent = opName(); }
$("play").onclick = () => { seen = {}; session.start(); buttons(); };
$("stop").onclick = () => { session.stop(); say("Status : Robot is stopped"); buttons(); };

// ---- steps ----
const touch = matchMedia("(hover: none)").matches;
$("phases").append(...(part.phases || ["Wire", "Code", "Run", "Drive"]).map(name => Object.assign(document.createElement("span"), {textContent: name})));

// did they write something the guide didn't ask for?
const isGuide = text => /^\s*([{}]*|package .*|import .*)\s*$/.test(text) || [...GIVEN, ...Object.values(LINES)].some(l => follow(mine(l), text).done);
const usesPad = () => /\bgamepad[12]\b/.test(source());

const ownCode = () => editor.lines().some((l, i) => i !== editor.cm.getCursor().line && !isGuide(l));
// on a line they started for this step but haven't finished
function halfDone() {
  const text = editor.cm.getLine(editor.cm.getCursor().line);
  return !/[;{}]\s*$/.test(text) && stepLines().some(l => { const f = follow(l, text); return f.parts.length || f.caps; });
}

// the rows this step's lines are on, each one below the last, or -1
function rows() {
  const s = STEPS[step], code = editor.lines();
  let at = anchor(s.before ? s.within : s.after);
  return stepLines().map(l => {
    const r = rowOf(code, l, at);
    if (r >= 0) at = r;
    return r;
  });
}
const anchor = (what, from) => !what ? -1 : rowOf(editor.lines(), what instanceof RegExp ? what : mine(what), from);
// the first line of this step that isn't written yet, or -1
const missing = () => rows().indexOf(-1);

// opens an empty line where the next bit of code goes
function makeRoom() {
  const s = STEPS[step], code = editor.lines(), k = missing();
  if (k < 0) return editor.goTo(rows().at(-1));
  if (k > 0) return editor.openAfter(rows()[k - 1]);
  const spot = s.before ? anchor(s.before, anchor(s.within)) : anchor(s.after);
  if (spot < 0) return;                                      // they've changed the code a lot, so leave it alone
  if (s.before) editor.openBefore(spot);
  else if (s.clear && code.slice(spot, editor.closeOf(spot)).every(isGuide)) editor.clearBlock(spot);
  else editor.openAfter(s.block ? editor.closeOf(spot) : spot);
}

// writes whatever is left of this step
function fillIn() {
  for (let k = missing(), tries = 0; k >= 0 && tries < 4; k = missing(), tries++) {
    const over = !tries && halfDone();
    if (tries || (!over && editor.cm.getLine(editor.cm.getCursor().line).trim())) makeRoom();
    if (!over && editor.cm.getLine(editor.cm.getCursor().line).trim()) return;      // no empty line for it, and that one is theirs
    editor.write(stepLines()[k].code);
  }
}
function tidy() {
  const s = STEPS[step], r = s.wrap ? rows()[0] : -1;
  if (r >= 0 && source().split("{").length > source().split("}").length) editor.wrapNext(r);
}

function onEnter(r) {
  const want = stepLines(), text = editor.lines()[r];
  const k = want.findIndex(l => follow(l, text).done);
  const gap = want.map(l => follow(l, text).gap).find(Boolean);
  if (gap) return gap;
  if (k < 0) return want.some(l => squash(l.code) === squash(text) + ";") ? "Almost. The line needs a ; at the end." : false;
  if (missing() >= 0) { makeRoom(); editor.show(); } else advance();
  return true;
}

let typed = -1;                                             // the step whose code was just finished by typing
// the line to type, lighting up as it gets typed
function showProgress(line, f) {
  const want = stepLines(), k = missing(), s = STEPS[step];
  if (s.lines && k < 0 && !finished.has(step)) { finished.add(step); typed = step; showText(); }
  // done, and they've gone to an empty line: same as pressing Enter
  if (s.lines && k < 0 && typed === step && !editor.cm.getLine(editor.cm.getCursor().line).trim()) { typed = -1; return advance(); }
  $("want").hidden = !s.lines;
  if (!s.lines) return;
  const show = line || want[k < 0 ? want.length - 1 : k], n = k < 0 && !line ? show.parts.length : line && f.on ? f.parts.length - (f.fill ? 1 : 0) : 0;
  $("want").replaceChildren(...show.parts.map((p, i) => Object.assign(document.createElement("span"), {textContent: p.code, className: i < n ? "on" : ""})));
}

// more: how many of it the step wants on the mat, for "get a second one"
const has = (kinds, more = 1) => [kinds].flat().every(k => more > 1 ? world.of(k).length >= more : world.main(k));
function now() {
  return {running: session?.state === "running", pad, battery: bench.live(), code: source(), measured: bench.measured, pose: bench.pose, screen: (session?.host.screen || []).map(i => i.k == null ? i.v : `${i.k} : ${i.v}`).join("\n"), has, ...part.now(world, view(), session, view)};
}

const closeUp = {programmer: () => world.main("programmer")?.view() ?? null};
function pointAt() {
  const s = STEPS[step], it = world.main(s.item || part.kind);
  bench.look(closeUp[s.view] || s.view);
  bin.point(!finished.has(step) && s.take ? [s.take].flat().filter(k => !has(k, s.more)) : !finished.has(step) && s.uses && !(s.onto && world.of(s.onto).some(i => !i.on)) ? s.uses : null);
  bench.aimFor(finished.has(step) ? null : s.onto);
  const key = (plug, n) => plug === "battery" ? ["battery", "power"] : [plugOf(it, plug), it && spotFor(it, plug, n)];
  if (!s.part || finished.has(step) || (s.part !== "battery" && !it)) bench.point();
  else if (s.then && bench.wiring[key(s.part, s.id)[0]] === key(s.part, s.id)[1]) bench.point(...key(...s.then));
  else bench.point(...key(s.part, s.id));
}

function showText() {
  const s = STEPS[step], ok = finished.has(step);
  $("step-title").textContent = s.title;
  $("count").textContent = `Step ${step + 1} of ${STEPS.length}. `;
  const html = !ok && s.oops?.(now()) || (ok && s.end) || s.text + (s.phase === 2 && !s.lines && usesPad() && !/stick|\bpress [A-Z]\b/i.test(s.text) ? " Your code uses the gamepad, so press the buttons you picked." : "");
  if ($("step-text").innerHTML !== html) $("step-text").innerHTML = html;
  $("step").classList.toggle("ok", ok);
  [...$("phases").children].forEach((p, i) => { p.className = i < s.phase ? "past" : i === s.phase ? "here" : ""; });
}

let furthest = 0;
// the parts the steps have used up to now, or null for everything once they're on their own
const shelf = () => furthest === STEPS.length - 1 ? null : [...new Set(STEPS.slice(0, furthest + 1).flatMap(s => [s.take || [], s.uses || []].flat(2)))];
// what's on the page. The gamepad also shows up as soon as the code uses it.
function layout() {
  const g = $("guide"), was = g.className, phase = STEPS[furthest].phase, own = phase > 0 && usesPad();
  g.className = ["guide", STEPS[step].phase === 0 ? "wire" : "", phase >= 2 || own ? "run" : "", (phase >= 3 && part.pad !== false) || own ? "drive" : "", STEPS[step].view ? "close" : ""].filter(Boolean).join(" ");
  if (g.className !== was) editor.cm.refresh();
}
function showStep(i, asLeft) {
  if (i !== step) bench.measure?.(false);
  step = i;
  seen = {};
  furthest = Math.max(furthest, i);
  const s = STEPS[i];
  bin.only(shelf());
  layout();
  $("back").disabled = i === 0;
  $("next").disabled = i === STEPS.length - 1;
  if (s.lines && !finished.has(i) && !asLeft) makeRoom();
  if (s.lines) { editor.show(); if (!touch) editor.focus(); }
  editor.refresh();
  showText();
  pointAt();
  save();
}
function advance() {
  tidy();
  if (step === STEPS.length - 1) return;
  // they already wrote their own gamepad code, so there's nothing left to walk through
  const skip = STEPS[step].phase === 2 && STEPS[step + 1].phase === 3 && usesPad() && !editor.lines().every(isGuide);
  showStep(skip ? STEPS.length - 1 : step + 1);
}

$("back").onclick = () => showStep(step - 1);
// Next also works as "do this one for me"
$("next").onclick = () => {
  const s = STEPS[step];
  if (!finished.has(step)) {
    if (s.take) for (const k of [s.take].flat()) for (let n = 0; n < 4 && !has(k, s.more); n++) if (!bench.add(k, s.at)) break;
    if (s.part) {
      connect(s.part, s.id, s.item);
      if (s.then) connect(...s.then, s.item);
    }
    if (s.lines && !ownCode()) fillIn();                    // never add to a program they wrote themselves
    if (!s.done || s.part || s.take) finished.add(step);
  }
  advance();
};
$("reset").onclick = () => {                                 // back to how this step started
  if (!editor.lines().every(isGuide) && !confirm("Put back the guide's code? This clears what you wrote.")) return;
  const here = step;
  editor.set(SKELETON);
  for (step = 0; step < here; step++) if (STEPS[step].lines) { makeRoom(); fillIn(); tidy(); }
  finished.delete(here);
  showStep(here);
};
$("again").onclick = () => {
  if (!confirm("Start over from the beginning? This clears your code.")) return;
  ready = false;
  try { localStorage.removeItem(part.saved); } catch { /* nothing was saved */ }
  location.reload();
};

const END = STEPS.length - 1;
if (visit?.code) {
  // saved before the parts bin: put out what the page used to have, and skip the steps that are new since
  const old = !visit.items, OLD = STEPS.map((_, i) => i).filter(i => !STEPS[i].fresh);
  const map = i => old ? OLD[Math.min(i, OLD.length - 1)] : i;
  furthest = Math.min(map(visit.furthest || 0), END);
  step = Math.min(map(visit.step || 0), END);
  (visit.finished || []).forEach(i => finished.add(map(i)));
  if (old) STEPS.forEach((s, i) => { if (s.fresh && i < furthest) finished.add(i); });
  editor.set(visit.code);
  editor.cm.setCursor(...(visit.cursor || [0, 0]));
  if (old) {
    for (const [kind, at, wires] of part.kit || []) {
      bench.add(kind, at);
      for (const [plug, n] of Object.entries(wires || {})) connect(plug, n, kind);
    }
    for (const [k, to] of Object.entries(visit.wiring || {})) if (to !== null) connect(k === "port" ? "plug" : k, to);
    const mine = world.main(part.kind);
    if (mine && visit.device) mine.load?.(visit.device);
  } else {
    for (const i of visit.items) { try { bench.add(i.kind, i.at, i.id).load?.(i.state || {}); } catch { /* a part this page doesn't know */ } }
    for (const [k, to] of Object.entries(visit.wiring || {})) if (to) bench.connect(k, to);
  }
} else editor.set(SKELETON);
nameIt();
showStep(step, !!visit?.code);
// plugged in right before they left, so it never got to move on
if ((STEPS[step].part || STEPS[step].take) && finished.has(step)) advance();
wired();
ready = true;
save();
addEventListener("pagehide", save);
buttons();
say("Status : Robot is stopped");

// ---- every frame ----
let last = 0, owed = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (time - last) / 1000);
  owed += dt;
  last = time;
  poll();
  if (part.robot) bench.driving = STEPS[step].phase >= 2;
  world.tick(dt, session, () => {
    if (!session) return void (owed = 0);
    const before = session.state;
    Object.assign(session.host.gamepad1, pad);
    for (; owed >= 0.005; owed -= 0.005) session.step();
    if (session.state !== before) {
      buttons();
      if (session.error) showError(session.error);
      else if (before === "running") say("The program finished.");
    }
  });

  if (session?.state === "running") say(bench.live() ? part.status(world, view(), session) : "The Control Hub has no power. Plug the battery back in.");
  const text = part.readout(world, session);
  if ($("rpm").textContent !== text) $("rpm").textContent = text;
  $("rpm").hidden = !text;
  const tele = (session?.host.screen || []).map(i => i.k === undefined || i.k === null ? i.v : `${i.k} : ${i.v}`).join("\n");
  if ($("telemetry").textContent !== tele) $("telemetry").textContent = tele;
  $("user1").classList.toggle("on", Object.values(pad).some(v => v && Math.abs(v) > 0.05));
  bench.draw();

  const s = STEPS[step];
  if (s.oops && !finished.has(step)) showText();             // something on the bench might have changed what it says
  if ((s.done || s.take) && !finished.has(step) && (s.take ? has(s.take, s.more) : s.done(now(), seen))) {
    const here = step;
    finished.add(step);
    showText();
    pointAt();
    if (s.part || s.take) setTimeout(() => { if (step === here) advance(); }, 900);
  }
}
requestAnimationFrame(frame);
window.guidePage = {bench, world, editor, showStep, finished, get session() { return session; }};              // for tests
