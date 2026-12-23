// The lessons at the top of the Learn page: a few lines of code, and something next to them that changes as you type. The code runs
// again after every change, so there's no INIT or play here. The files in basics/ say what's in each lesson.
import {createEditor} from "./editor.js";
import {build, Session} from "./runner.js";
import kinds from "./basics/kinds.js";
import motors from "./basics/variables.js";
import ifs from "./basics/ifs.js";
import stop from "./basics/stop.js";
import loops from "./basics/loops.js";
import joystick from "./basics/joystick.js";
import methods from "./basics/methods.js";
import drive from "./basics/drive.js";
import debugging from "./basics/debugging.js";
import robotbugs from "./basics/robotbugs.js";
import telemetry from "./basics/telemetry.js";
import upstick from "./basics/upstick.js";
import arrays from "./basics/arrays.js";
import gears from "./basics/gears.js";
import classes from "./basics/classes.js";
import wheels from "./basics/wheels.js";
import sleepy from "./basics/sleepy.js";
import timers from "./basics/timers.js";
import states from "./basics/states.js";
import calc from "./basics/calc.js";
import inches from "./basics/inches.js";
import pidf from "./basics/pidf.js";
import presets from "./basics/presets.js";
import recursion from "./basics/recursion.js";
import branches from "./basics/branches.js";
import queues from "./basics/queues.js";
import plan from "./basics/plan.js";
import lists from "./basics/lists.js";
import tags from "./basics/tags.js";
import search from "./basics/search.js";
import bigo from "./basics/bigo.js";
import sorting from "./basics/sorting.js";
import merge from "./basics/merge.js";
import sortcost from "./basics/sortcost.js";
import trees from "./basics/trees.js";
import order from "./basics/order.js";
import treework from "./basics/treework.js";
import shooter from "./basics/shooter.js";
import {explain} from "./basics/coach.js";
import {respond} from "./basics/respond.js";
import {createPointer} from "./basics/pointer.js";
import {pictureStage} from "./basics/picture.js";
import {createPlayer, createFollower, playLabel} from "./basics/player.js";

const QUIET = {scroll: false};                               // moving the cursor shouldn't move the page
const touch = matchMedia("(hover: none)").matches, still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** what ran, for the playback. A lesson that adds something to their code takes it back out here. */
const played = (session, code, lesson = session.lesson) => lesson?.unshift ? lesson.unshift(session.rt.trace, code) : session.rt.trace;

// The 3D motors that are open right now, oldest first: how to close each one -> is it near the screen? Every one takes a lot of memory and
// phones run out, so only the last few stay open. The others come back when they're scrolled to.
const open3D = new Map(), MOST_3D = 3;

/** Fills in one <div class="basics" data-lesson="..."> on the page. next(): goes to the one after it. */
function startLesson(home, lesson, next) {
  home.append(document.getElementById("lesson-template").content.cloneNode(true));
  const $ = name => home.querySelector("." + name), {steps} = lesson;
  for (const s of ["picture", "motors"]) $(s).hidden = s !== lesson.stage;
  $("motors").classList.toggle("has-ds", !!lesson.telemetry);  // full height from the start, so nothing jumps when the 3D loads
  $("motors").classList.toggle("has-road", !!lesson.graph);
  let stage = lesson.stage === "picture" ? pictureStage($("picture"), lesson) : null;

  // ---- running the code ----
  let session = null, program = "", broken = "", shown = "", wait = 0, complain = 0, since = 0;
  function say(text, error = false) {
    if ($("msg").textContent !== text) $("msg").textContent = text;
    $("msg").classList.toggle("err", error);
  }
  function run() {
    const code = editor.text(), built = build(lesson.wrap(code), {trace: !!lesson.trace, paced: !!lesson.paced});
    clearTimeout(complain);
    broken = "";
    if (!built.ok) {                                           // the last program that worked keeps going while they type
      const e = built.errors[0];
      broken = e.message;
      complain = setTimeout(() => problem(e), 2000);
      return;
    }
    editor.clearLine();
    program = code;
    session = new Session(built, lesson.scene);
    session.lesson = lesson;
    stage?.start(session, code);
    follower?.start(session, code);
    session.start();
    if (player) {                                            // it plays back slowly, so run it to the end first
      for (let i = 0, late = Date.now() + 150; i < 2400 && !session.host.screen?.length && !session.error && Date.now() < late; i++) session.step();
      player.start(played(session, code), code, lesson.stuck(session, code), session.error ? Math.max(0, session.error.line - lesson.headLines) : 0);
      if (steps[step].watch || steps[step].coach?.(code)) player.stop();            // they're still writing it, so keep the bubble up instead
    }
    say(lesson.status(code));
  }
  function problem(e) {
    const next = steps[step].coach?.(editor.text());
    if (next && !next[2]) return;                            // the bubble is already on it
    const lines = editor.lines(), n = Math.min(Math.max(e.line - lesson.headLines, 1), lines.length), text = explain(e, n, lines);
    editor.clearLine();
    editor.markLine(+text.match(/^Line (\d+)/)?.[1] || n);
    say(text, true);
  }

  let ready = false;
  const editor = createEditor($("code"), {
    guide: () => ({now: [], all: steps[step].lines || lesson.lines}), known: () => lesson.known,
    onChange() {
      if (!ready) return;
      player?.stop();
      since = 0;
      clearTimeout(wait);
      wait = setTimeout(run, 250);
      save();
    },
    onEnter: () => false, onFollow() {}
  });
  editor.cm.getInputField().setAttribute("aria-label", "Code");
  const player = lesson.trace ? createPlayer(editor.cm, $("run-bar"), lesson.wrap("@@").indexOf("@@")) : null;
  const follower = lesson.paced ? createFollower(editor.cm, $("run-note"), lesson.wrap("@@").indexOf("@@"), lesson.seconds) : null;
  if (lesson.rerun) {                                        // it stops by itself, so there's a button to watch it again
    $("run-bar").hidden = false;
    for (const n of ["seek", "prev", "next"]) $("run-" + n).hidden = true;
    playLabel($("run-play"), "Play again");
    $("run-play").onclick = () => run();
  }
  function write(code) {                                       // puts code in and runs it right away
    if (session && code === editor.text()) return;
    editor.cm.setValue(code);
    clearTimeout(wait);
    run();
    settle();
  }

  // ---- the bubble ----
  const pointer = createPointer(home, editor);
  function aim() {
    if (player?.busy) return pointer.hide();
    const s = steps[step], next = s.coach?.(editor.text());
    if (next && !next[2]) return pointer.show([{row: next[0]}, next[1]]);
    if ($("msg").classList.contains("err") && !good && !s.fix) return pointer.hide();        // the red line is the thing to look at
    if (next && !good) return pointer.show([{row: next[0]}, next[1]]);
    pointer.show(s.point({...now(), code: editor.text()}, good, was, finished.has(step)));
  }

  // ---- steps ----
  let finished = new Set(), step = 0, was = null;
  let codes = [];                                             // what they typed in each step
  const now = () => ({...lesson.now(session, program), seen: !!player?.seen, stuck: !broken && !!lesson.stuck?.(session, program), ...(broken || session?.error ? {code: editor.text(), error: broken || session.error.message} : {})});
  const rounds = () => { const r = steps[step].rounds; return r && !broken && program === editor.text() ? {rounds: {name: r.name, side: r.side(program), list: player.rounds(r.name)}} : {}; };
  let good = false, checked = "";                            // is it right, at this moment?
  function save() {
    if (!ready) return;
    try {
      localStorage.setItem(lesson.saved, JSON.stringify({codes: Object.assign([...codes], {[step]: editor.text()}), step, finished: [...finished]}));
    } catch { /* it just won't remember */ }
  }
  /** Looks at what they have now, and says what fits. It never stops checking, because they never stop changing it. */
  function check() {
    const s = steps[step], n = now(), before = finished.has(step), key = JSON.stringify([n, before]);
    if (key === checked) return;
    checked = key;
    const say = respond(s, n, {before, was, stuck: n.stuck});
    good = say.good;
    if (good && !before) { finished.add(step); save(); }
    if (shown !== say.html) $("step-text").innerHTML = shown = say.html;
    $("step").classList.toggle("ok", finished.has(step));
  }
  function showStep(i) {
    const s = steps[i];
    if (ready) codes[step] = editor.text();
    step = i;
    session = null;
    if (s.first) write(s.first);                             // the start doesn't run yet, so show this until theirs does
    write(s.start);                                          // so there's something to show if theirs has a mistake in it
    if (codes[i] != null) write(codes[i]);
    editor.cm.setCursor(s.row || 0, 999, QUIET);
    editor.refresh();                                        // each step can explain different lines
    was = now();
    since = 0;
    stage?.open(s);
    $("back").disabled = i === 0;
    $("next").setAttribute("aria-label", i === steps.length - 1 ? "Next lesson" : "Next step");
    $("step-title").textContent = s.title;
    $("count").textContent = `${i + 1} of ${steps.length}`;
    shown = checked = "";
    check();
    save();
  }
  $("back").onclick = () => showStep(step - 1);
  $("next").onclick = () => {
    if (step === steps.length - 1) return next();
    showStep(step + 1);
    if (!touch) editor.focus();
  };
  $("again").onclick = () => {                                // just this step
    finished.delete(step);
    codes[step] = null;
    ready = false;
    showStep(step);
    ready = true;
    save();
  };
  // what they typed has been there, unchanged, long enough to mean it
  const settled = () => since > 0.9 && (broken || program === editor.text());
  const settle = () => { for (let i = 0; i < 20; i++) session?.step(); };

  // ---- opening it ----
  let visit = null;
  try { visit = JSON.parse(localStorage.getItem(lesson.saved)); } catch { /* first visit */ }
  if (!Array.isArray(visit?.codes)) visit = lesson.upgrade?.() || null;             // nothing yet, or saved by an older version of this page
  codes = visit?.codes || [];
  finished = new Set(visit?.finished || []);
  showStep(Math.min(visit?.step || 0, steps.length - 1));
  ready = true;

  let loading = false;
  function closeMotors() {
    open3D.delete(closeMotors);
    stage?.close();
    stage = null;
  }
  async function loadMotors() {                                // the 3D parts are big, so not until they scroll near them
    if (!near || stage || loading) return;
    loading = true;
    const late = () => say("The motors didn't load. Try refreshing the page.", true);
    try {
      const {motorStage} = await import("./basics/motors.js");
      if (!near) return;                                       // they've already scrolled past
      for (const [close, isNear] of open3D) if (open3D.size >= MOST_3D && !isNear()) close();
      stage = motorStage($("motors"), late, lesson, () => { closeMotors(); setTimeout(loadMotors, 1000); });
      open3D.set(closeMotors, () => near);
      stage.open(steps[step]);
      if (broken) stage.start(session, program); else run();   // from the start, so they don't miss it
    } catch (e) { console.error(e); late(); }
    finally { loading = false; }
  }

  // ---- every frame ----
  let near = false, owed = 0, tick = 0;
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (near && !stage) setTimeout(loadMotors, 150);         // not the ones they're flying past
  }, {rootMargin: "300px 0px"}).observe(home);

  return {
    id: lesson.id, home, editor, showStep, get finished() { return finished; }, get session() { return session; }, get stage() { return stage; }, player,
    hush: pointer.hide,
    frame(dt, facing) {
      if (!near) return;
      owed += dt;
      since += dt;
      const go = () => {
        for (; owed >= 0.005; owed -= 0.005) session.step();
        if (session.error && !session.told) { session.told = true; problem(session.error); }
      };
      if (player?.endless && !broken && !lesson.stuck(session, program)) player.start(played(session, program), program, false);        // it was only slow
      if (facing) player?.tick(dt);
      if (stage) stage.frame(dt, session, go, {...lesson.now(session, program), ...player?.view(), ...follower?.view(), ...rounds(), ...lesson.calls && {calls: player.calls()}}); else go();
      if (lesson.stuck && !steps[step].endless && !player?.playing && !broken && since > 1.2 && !session.told && lesson.stuck(session, program)) {
        session.told = true;
        say(/\d{6,}/.test(program) ? "That number is so big that the loop would take forever to finish. Try a smaller one." : "This loop never stops, so your program is stuck in it. Something inside the loop has to change what it checks.", true);
      }
      if (settled() && (lesson.eager || !player?.playing)) check();
      if (facing && ++tick % 8 === 0) aim();                   // a few times a second is plenty
    }
  };
}

// ---- the robot parts, in order. The first one they haven't finished is the big one. ----
const parts = [...document.querySelectorAll(".part-cards a")], doneWith = a => { try { return !!JSON.parse(localStorage.getItem(a.dataset.saved))?.done; } catch { return false; } };
function upNext() {
  const next = parts.find(a => !doneWith(a));
  for (const a of parts) { a.parentElement.classList.toggle("done", doneWith(a)); a.parentElement.classList.toggle("up-next", a === next); }
}
upNext();
addEventListener("pageshow", upNext);                        // they came back from a guide

// ---- the whole page ----
const goTo = el => el?.scrollIntoView({behavior: still ? "auto" : "smooth", block: "start"});
const homes = [...document.querySelectorAll("[data-lesson]")], all = [kinds, motors, ifs, stop, loops, joystick, methods, drive, debugging, robotbugs, telemetry, upstick, arrays, gears, classes, wheels, sleepy, timers, states, shooter, calc, inches, pidf, presets, recursion, branches, queues, plan, lists, tags, search, bigo, sorting, merge, sortcost, trees, order, treework];
const lessons = homes.map((home, i) => startLesson(home, all.find(l => l.id === home.dataset.lesson), () => goTo(homes[i + 1]?.closest(".lesson-block") || document.getElementById("parts"))));

let last = 0, facing = null, checked = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  if (time - checked > 150) {                                // only the lesson they're looking at gets a bubble
    checked = time;
    const seen = l => { const r = l.home.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); };
    const now = lessons.reduce((a, b) => seen(b) > seen(a) ? b : a);
    if (now !== facing) { facing?.hush(); facing = now; }
  }
  for (const l of lessons) l.frame(dt, l === facing);
}
requestAnimationFrame(frame);
window.basics = Object.fromEntries(lessons.map(l => [l.id, l]));                    // for tests
