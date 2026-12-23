// The lessons on the Learn page. Run with: node --test tests/
import assert from "node:assert/strict";
import test from "node:test";
import {build, runHeadless, Session} from "../lab/js/runner.js";
import {describe, pace, follow} from "../lab/js/basics/player.js";
import {variablesCoach, blockCoach, explain} from "../lab/js/basics/coach.js";
import {jugglerCoach} from "../lab/js/basics/juggler.js";
import {respond} from "../lab/js/basics/respond.js";
import kinds from "../lab/js/basics/kinds.js";
import ifs from "../lab/js/basics/ifs.js";
import loops from "../lab/js/basics/loops.js";
import methods from "../lab/js/basics/methods.js";
import debugging from "../lab/js/basics/debugging.js";
import robotbugs from "../lab/js/basics/robotbugs.js";
import telemetry from "../lab/js/basics/telemetry.js";
import upstick from "../lab/js/basics/upstick.js";
import drive from "../lab/js/basics/drive.js";
import {methodCoach} from "../lab/js/basics/coach.js";
import joystick from "../lab/js/basics/joystick.js";
import stop from "../lab/js/basics/stop.js";
import arrays from "../lab/js/basics/arrays.js";
import gears from "../lab/js/basics/gears.js";
import classes from "../lab/js/basics/classes.js";
import wheels from "../lab/js/basics/wheels.js";
import states, {timeline} from "../lab/js/basics/states.js";
import shooter from "../lab/js/basics/shooter.js";
import sleepy from "../lab/js/basics/sleepy.js";
import timers from "../lab/js/basics/timers.js";
import calc, {numbers} from "../lab/js/basics/calc.js";
import inches from "../lab/js/basics/inches.js";
import pidf, {motion} from "../lab/js/basics/pidf.js";
import presets, {heights, wobble} from "../lab/js/basics/presets.js";
import recursion from "../lab/js/basics/recursion.js";
import branches from "../lab/js/basics/branches.js";
import queues from "../lab/js/basics/queues.js";
import plan, {powers} from "../lab/js/basics/plan.js";
import trees, {planting, run as grown} from "../lab/js/basics/trees.js";
import order from "../lab/js/basics/order.js";
import treework from "../lab/js/basics/treework.js";
import sorting, {using} from "../lab/js/basics/sorting.js";
import merge from "../lab/js/basics/merge.js";
import sortcost from "../lab/js/basics/sortcost.js";
import {shape, row, depth, sorted} from "../lab/js/basics/tree.js";
import lists, {using as filling} from "../lab/js/basics/lists.js";
import tags from "../lab/js/basics/tags.js";
import search, {wanting} from "../lab/js/basics/search.js";
import bigo from "../lab/js/basics/bigo.js";
import lesson, {wrap, steps, SCENE, HEAD_LINES} from "../lab/js/basics/variables.js";

const run = code => {
  const program = build(wrap(code));
  assert.deepEqual(program.errors.map(e => e.message), [], code);
  const {sim, error} = runHeadless(program, {scene: SCENE, dur: 0.1});
  assert.equal(error, null);
  return {code, power: [sim.motors.motor1.power, sim.motors.motor2.power]};
};
const start = run(steps[0].start), two = v => run(`double power = ${v};\nmotor1.setPower(power);\nmotor2.setPower(power);\n`);

test("each step waits for its own change", () => {
  assert.deepEqual(start.power, [0.5, 0]);
  const [number, back, second, both, half] = steps;
  assert.ok(!number.done(start)); assert.ok(!number.done(run("double power = 0;\nmotor1.setPower(power);"))); assert.ok(number.done(run("double power = 0.9;\nmotor1.setPower(power);")));
  assert.ok(!back.done(start)); assert.ok(back.done(run("double power = -0.3;\nmotor1.setPower(power);")));
  assert.ok(!second.done(run(second.start))); assert.ok(second.done(run("motor1.setPower(0.8);\nmotor2.setPower(0.8);")));
  assert.ok(!both.done(two(0.5), two(0.5))); assert.ok(both.done(two(0.7), two(0.5)));
  const stuck = run("double power = 0.7;\nmotor1.setPower(power);\nmotor2.setPower(0.5);");
  assert.ok(!both.done(stuck, two(0.5))); assert.match(both.oops(stuck, two(0.5)), /motor2<\/code> isn't using/);
  assert.ok(!half.done(two(0.5)));
});
test("half speed counts however it's written, as long as it follows the variable", () => {
  const half = steps.at(-1), code = (extra, p) => run(`double power = 0.6;\n${extra}motor1.setPower(power);\nmotor2.setPower(${p});`);
  for (const [extra, p] of [["", "power / 2"], ["", "power * 0.5"], ["double half = power / 2;\n", "half"]]) assert.ok(half.done(code(extra, p)), p);
  for (const [extra, p] of [["", "0.3"], ["double slow = 0.3;\n", "slow"]]) { assert.ok(!half.done(code(extra, p)), p); assert.match(half.oops(code(extra, p)), /half right now/); }
  assert.ok(half.done(run("double speed = 0.6;\nmotor1.setPower(speed);\nmotor2.setPower(speed / 2);")), "a renamed variable");
});
test("mistakes point at the right line, and too much power is explained", () => {
  const e = build(wrap("double power = 0.5;\nmotor1.setPower(pwer);")).errors[0];
  assert.equal(e.line - HEAD_LINES, 2);
  assert.match(lesson.status("double power = 5;"), /can't go past 1/); assert.match(lesson.status("motor1.setPower(0.8);\nmotor2.setPower(8);"), /motor2 is 8/); assert.equal(lesson.status(steps[0].start), "");
});

// ------------------------------------------------------------------ kinds of values
const kind = code => {
  const program = build(kinds.wrap(code));
  if (!program.ok) return {code, values: {}, error: program.errors[0].message, line: program.errors[0].line - kinds.headLines};
  const {session} = runHeadless(program, {scene: kinds.scene, dur: 0.1});
  return {...kinds.now(session, code), stuck: loops.stuck(session, code), ...(session.error ? {error: session.error.message} : {})};
};
test("every kind of value shows what Java really stored", () => {
  assert.deepEqual(kind('int balls = 5;\ndouble size = 1.5;\nboolean lightsOn = false;\nString name = "Sam";').values, {balls: "5", size: "1.5", lightsOn: "false", name: "Sam"});
  const {a, b} = kind("double a = 1.0 / 3;\nfloat b = 1.0f / 3;").values;
  assert.equal(a, "0.3333333333333333"); assert.equal(b, "0.33333334");
});
test("each kind's step waits for its own change", () => {
  const good = ["int balls = 5;", "int balls = 2.5;", "double size = 1.5;", "double a = 1.0 / 7;\nfloat b = 1.0f / 7;", "boolean lightsOn = false;", 'String name = "Sam";', JUGGLE('"Sam"', 3, 1.5, true)];
  kinds.steps.forEach((s, i) => {
    assert.ok(!s.done(kind(s.start)), s.title + " is done before they do anything");
    assert.ok(s.done(kind(good[i])), s.title);
  });
  assert.equal(kind("int balls = 2.5;").line, 1);
});

// ------------------------------------------------------------------ if and else
test("each if step waits for its own change", () => {
  const [on, less, same, other, mine] = ifs.steps, lights = (n, check, first = "false") => kind(`int balls = ${n};\nboolean lightsOn = ${first};\nif (balls ${check}) {\nlightsOn = true;\n}`);
  for (const s of ifs.steps) { const now = kind(s.start); assert.equal(now.error, undefined); assert.ok(!s.done(now, now), s.title + " is done before they do anything"); }
  assert.ok(on.done(lights(7, "> 5"))); assert.ok(!on.done(lights(3, "> 5", "true"))); assert.match(on.oops(lights(3, "> 5", "true")), /didn't do it/);
  assert.ok(less.done(lights(7, "< 5"))); assert.ok(!less.done(lights(7, "> 5")));
  assert.ok(same.done(lights(7, "== 4"))); assert.ok(!same.done(lights(4, "< 5"))); assert.ok(!same.done(lights(4, "= 4")));
  assert.ok(other.done(kind(other.start.replace("3", "9")), kind(other.start)));
  const small = (check, size = "1.0") => kind(`int balls = 12;\ndouble size = ${size};\nif (balls ${check}) {\nsize = 0.5;\n}`);
  assert.ok(mine.done(small("> 10"))); assert.ok(mine.done(small(">= 11")));
  assert.ok(!mine.done(small(">= 10"))); assert.match(mine.oops(small(">= 10")), /exactly 10/); assert.match(mine.oops(small("> 10", "0.5")), /3 balls too/);
});
test("a variable made inside an if doesn't break the page", () => {
  assert.deepEqual(kind('int balls = 3;\nif (balls > 1) {\nint x = 2;\nballs = x;\n}\nString s = "}";\nint y = 4;').values, {balls: "2", s: "}", y: "4"});
});

test("the robot stops for the wall, then backs up from it", () => {
  const [halt, back] = stop.steps, at = (d, p) => run(`double distance = ${d};\ndouble power = 0.5;\nif (distance < 20) {\npower = ${p};\n}\nmotor1.setPower(power);`);
  assert.ok(!halt.done(run(halt.start))); assert.ok(halt.done(at(10, 0))); assert.ok(!halt.done(run("double distance = 50;\ndouble power = 0;\nmotor1.setPower(power);")));
  assert.ok(!back.done(at(10, 0))); assert.ok(back.done(at(10, -0.5))); assert.ok(back.done(at(50, -0.5)));
});
test("the bubble always has something to point at", () => {
  for (const l of [kinds, lesson, ifs, stop, loops, joystick]) for (const s of l.steps) {
    if (s.coach) { assert.ok(s.coach(s.start)?.[1], s.title); continue; }
    const now = l.stage === "picture" ? kind(s.start) : l.id === "joystick" ? joystick.now(null, s.start) : run(s.start), [spot] = s.point(now, false, now, false);
    if (spot !== "stick") assert.match(s.start, spot, s.title);
  }
});
test("each loop step waits for its own change", () => {
  const [again, more, forever, outside, forLoop, updown, order, mine] = loops.steps;
  for (const s of loops.steps) assert.ok(!s.done(kind(s.start)), s.title + " is done before they do anything");
  assert.equal(kind(again.start).values.balls, "1");
  assert.ok(again.done(kind(again.start.replace("if", "while")))); assert.ok(more.done(kind(more.start.replace("5", "20")))); assert.ok(forLoop.done(kind(forLoop.start.replace("5", "8"))));
  const by = (n, start = 0) => kind(`int balls = ${start};\nfor (int i = 0; i < ${n}; i++) {\nballs++;\n}`);
  assert.ok(mine.done(by(12))); assert.ok(mine.done(kind("int balls = 0;\nwhile (balls < 12) {\nballs = balls + 1;\n}")));
  assert.match(mine.oops(by(5)), /made 5 balls/); assert.ok(!mine.done(by(2, 10))); assert.match(mine.oops(kind("int balls = 12;")), /Let a loop/);
  const code = "int balls = 0;\nwhile (balls < 5) {\n}", {session} = runHeadless(build(kinds.wrap(code)), {scene: kinds.scene, dur: 0.1});
  assert.ok(loops.stuck(session, code)); assert.match(loops.status("while (balls < 5);\n{"), /semicolon/);
});
test("the loop plays back in order, in words that are true", () => {
  const off = kinds.wrap("@@").indexOf("@@"), said = code => {
    const {session} = runHeadless(build(kinds.wrap(code), {trace: true}), {scene: kinds.scene, dur: 0.1}); let before = [], first = true;
    return session.rt.trace.filter(e => e.from >= off && e.to <= off + code.length).map(e => { const text = describe({...e, from: e.from - off, to: e.to - off}, code, before, first); before = e.vars; if (e.ok) first = false; return text; });
  };
  assert.deepEqual(said("int balls = 0;\nwhile (balls < 1) {\n    balls++;\n}"), ["balls starts at 0.", "0 < 1 is true, so it goes in the loop.", "balls goes from 0 to 1.", "1 < 1 is false, so the loop stops."]);
  assert.deepEqual(said("int balls = 7;\nfor (int i = 1; i > 0; i--) {\n    balls = i;\n}").slice(1), ["i starts at 1.", "1 > 0 is true, so it goes in the loop.", "balls goes from 7 to 1.", "i goes from 1 to 0.", "0 > 0 is false, so the loop stops."]);
  assert.equal(said("int balls = 9;\nwhile (balls < 5) {\n}")[1], "9 < 5 is false, so it never goes in the loop.");
  assert.match(said("int balls = 0;\nwhile (true) {\n    if (balls == 0) break;\n}").join(), /always true.*0 == 0 is true, so it runs.*break gets out/);
  assert.equal(new Session(build(kinds.wrap("int a = 1;")), kinds.scene).rt.trace, null, "other pages don't record anything");
  for (const n of [5, 12, 43, 123, 4000]) { let s = 0; for (let i = 0; i < n; i++) s += pace(i, n, false); assert.ok(s < 36, `${n} pieces take ${s} s`); if (n < 20) assert.ok(s / n > 1.6, "slow enough to read"); }
});
test("the motor only follows the joystick in a loop", () => {
  const [drive, slow] = joystick.steps, now = (code, power = 1) => ({code, power: [power, 0], stick: 1}), loop = p => `while (opModeIsActive()) {\nmotor1.setPower(${p});\n}`;
  assert.ok(!drive.done(now(drive.start))); assert.ok(drive.done(now(slow.start))); assert.ok(!drive.done(now(slow.start, 0)));
  assert.ok(!slow.done(now(slow.start))); assert.ok(!slow.oops(now(slow.start)));
  for (const p of ["gamepad1.left_stick_x / 2", "gamepad1.left_stick_x * 0.5"]) assert.ok(slow.done(now(loop(p))), p);
  assert.ok(!slow.done(now(loop("0.5")))); assert.match(slow.oops(now(loop("gamepad1.left_stick_x / 4"))), /Not quite/);
});

// ------------------------------------------------------------------ people messing around
const JUGGLE = (name, balls, speed, fire) => `String name = ${name};\nint balls = ${balls};\ndouble speed = ${speed};\nboolean onFire = ${fire};`;
// [lesson, step, code, what it should say]. true: it's right. "text": back to the instructions. Checked before and after they've finished the step.
const loopOf = (n, body = "balls = balls + 1;", start = 0) => `int balls = ${start};\nwhile (balls < ${n}) {\n${body}\n}`, lightsIf = (n, check, on = "false") => `int balls = ${n};\nboolean lightsOn = ${on};\nif (balls ${check}) {\nlightsOn = true;\n}`;
const two2 = p => `double power = 0.8;\nmotor1.setPower(power);\nmotor2.setPower(${p});`, wall = (d, inside, check = "< 20") => `double distance = ${d};\ndouble power = 0.5;\nif (distance ${check}) {\npower = ${inside};\n}\nmotor1.setPower(power);`;
const TRIES = [
  [kinds, 0, "int balls = 0;", true], [kinds, 0, "int balls = -5;", /less than 0 balls/], [kinds, 0, "int cats = 9;", /called <code>balls/], [kinds, 0, "", /called <code>balls/], [kinds, 0, "double balls = 7.5;", /put <code>int<\/code> back/], [kinds, 0, "int balls = 3;", "text"], [kinds, 0, "int balls;", /called <code>balls/],
  [kinds, 1, "int balls = 2.5;", true], [kinds, 1, "double balls = 2.5;", /way around/],
  [kinds, 2, "int balls = 3;\ndouble size = 0;", /more than 0/], [kinds, 2, "int balls = 3;\ndouble size = -2;", /more than 0/], [kinds, 2, "int balls = 3;\nint size = 2;", /keep <code>double/], [kinds, 2, "int balls = 3;\ndouble size = 900;", true],
  [kinds, 3, "double a = 1.0 / 7;\nfloat b = 1.0f / 7;", true], [kinds, 3, "double a = 1.0 / 2;\nfloat b = 1.0f / 2;", /they're the same/], [kinds, 3, "double a = 1.0 / 8;\nfloat b = 1.0f / 8;", /they're the same/], [kinds, 3, "double a = 1.0 / 0;\nfloat b = 1.0f / 0;", /divided by 0/],
  [kinds, 3, "double a = 0.0 / 0;\nfloat b = 0.0f / 0;", /NaN/], [kinds, 3, "double a = 1 / 7;\nfloat b = 1 / 7;", /whole number math/], [kinds, 3, "double a = 1.0 / 7;\nfloat b = 1.0f / 9;", /different math/], [kinds, 3, "double a = 1.0 / 7;\nfloat b = 1.0f / 3;", "text"], [kinds, 3, "double a = 1.0 / 7;\ndouble b = 1.0 / 7;", /Keep <code>float/], [kinds, 3, "double a = 1.0 / 7;", /called <code>b/],
  [kinds, 4, "int balls = 3;\nboolean lightsOn = false;", true], [kinds, 5, 'String name = "";', /nothing between/], [kinds, 5, 'String name = "   ";', /nothing between/], [kinds, 5, 'String name = "Sam";', true],
  [kinds, 6, "", "text"], [kinds, 6, "System.out.println(5);", "text"], [kinds, 6, "int age = 14;", "text"], [kinds, 6, 'String name = "";', /sign is blank/], [kinds, 6, 'String dog = "Max";', /looking for one called <code>name/], [kinds, 6, 'String name = "Sam";', /something to juggle/], [kinds, 6, 'String name = "Sam";\nint age = 14;', /looking for one called <code>balls/],
  [kinds, 6, 'String name = "Sam";\ndouble balls = 3.5;', /half a ball/], [kinds, 6, 'String name = "Sam";\nint balls = 0;', /nothing to juggle/], [kinds, 6, 'String name = "Sam";\nint balls = -2;', /less than 0/], [kinds, 6, 'String name = "Sam";\nint balls = 3;', /how fast it juggles/], [kinds, 6, 'String name = "Sam";\nint balls = 3;\nint speed = 2;', /numbers like 1\.5/], [kinds, 6, 'String name = "Sam";\nint balls = 3;\ndouble speed = 2;', /on fire/],
  [kinds, 6, JUGGLE('"Sam"', 3, 1.5, true), true], [kinds, 6, JUGGLE('"<b>"', 999, -4, true), true], [kinds, 6, JUGGLE('"Sam"', "2 + 1", "3.0 / 2", "5 > 3"), true],
  [lesson, 0, "double power = 0;\nmotor1.setPower(power);", /stops the motor/], [lesson, 0, "double power = 0.5;\nmotor1.setPower(0.9);", /isn't using <code>power/], [lesson, 0, "double power = 0.5;", /line is gone/], [lesson, 0, "double power = 99;\nmotor1.setPower(power);", true],
  [lesson, 1, "double power = 0.5;\nmotor1.setPower(-power);", /isn't using/], ...[[0.8, 0.8, true], [0.8, 0.5, /Only <code>motor1/], [0.5, 0.8, /Only <code>motor2/], [0.8, 0.3, /same number/], [0, 0, /stops them both/], [0.5, 0.5, "text"], [-1, -1, true]].map(([a, b, want]) => [lesson, 2, `motor1.setPower(${a});\nmotor2.setPower(${b});`, want]), [lesson, 2, "motor1.setPower(0.8);", /motor2<\/code> isn't doing anything/],
  [lesson, 3, two2("0.5"), /isn't using <code>power/], [lesson, 4, two2("0.4"), /half right now/], [lesson, 4, two2("0"), /isn't moving/], [lesson, 4, two2("power / 4"), /not half/], [lesson, 4, two2("power / 2"), true], [lesson, 4, two2("power"), "text"],
  [ifs, 0, lightsIf(7, "> 5"), true], [ifs, 0, lightsIf(5, "> 5"), /5 isn't more than 5/], [ifs, 0, lightsIf(3, "> 5", "true"), /if<\/code> didn't do it/], [ifs, 0, lightsIf(3, "> 2"), /You changed the/], [ifs, 0, "int balls = 3;", /called <code>lightsOn/],
  [ifs, 1, lightsIf(7, "< 5"), true], [ifs, 1, lightsIf(7, "< 100"), /always on/], [ifs, 1, lightsIf(7, "> 5"), "text"], [ifs, 1, lightsIf(7, "== 5"), /Not quite/], [ifs, 2, lightsIf(3, "== 5"), /exactly 5/], [ifs, 2, lightsIf(3, "== 4"), true], [ifs, 2, lightsIf(3, ">= 4"), /Not quite/],
  [ifs, 3, ifs.steps[3].start.replace("3", "4"), /4 isn't more than 5/], [ifs, 3, ifs.steps[3].start.replace("3", "8"), true], [ifs, 3, 'int balls = 8;\nString sign = "hi";', /Start over/],
  [ifs, 4, "int balls = 12;\ndouble size = 0;", /disappear/], [ifs, 4, "int balls = 12;\ndouble size = 0.5;", /3 balls too/], [ifs, 4, "int balls = 12;\ndouble size = 1.0;\nif (balls > 10) {\nsize = 2;\n}", /bigger/], [ifs, 4, "int balls = 12;\ndouble size = 1.0;\nif (balls == 12) {\nsize = 0.5;\n}", /any number more/], [ifs, 4, "int balls = 12;\ndouble size = balls > 10 ? 0.5 : 1.0;", /with an <code>if/],
  [stop, 0, wall(10, 0), true], [stop, 0, wall(30, 0), /Get closer/], [stop, 0, wall(10, 0, "< 90"), /far away/], [stop, 0, wall(10, 1), /doesn't stop/], [stop, 1, wall(10, 0.9), /into the wall/], [stop, 1, wall(10, -0.5), true], [stop, 1, wall(10, -0.5, "< 90"), /even when/],
  [loops, 2, loops.steps[2].start, "text"], [loops, 2, loopOf(10, "balls = balls + 1;", 1), true], [loops, 2, loopOf(11, "balls = balls + 1;", 1), /you got 11 balls/], [loops, 2, "int balls = 1;\nwhile (balls > 0) {\nballs = balls - 1;\n}", /you got 0 balls/], [loops, 2, "int balls = 10;", /Keep the loop/], [loops, 2, "int balls = 1;\nwhile (balls != 0) {\nballs++;\n}", /still going/], [loops, 2, loopOf(10, "balls = 10;", 1), /Sneaky/],
  [loops, 3, loops.steps[3].start, "text"], [loops, 3, loopOf(5), true], [loops, 3, loopOf(5) + "\nballs = balls + 1;", /line after the loop/], [loops, 3, "int balls = 0;\nballs = balls + 1;\nwhile (balls < 5) {\n}", /still stuck/], [loops, 3, "int balls = 0;\nballs = 5;", /Keep the loop/], [loops, 3, loopOf(5, "balls = 5;"), /Sneaky/],
  [loops, 5, "int balls = 0;\nfor (int i = 5; i > 0; i--) {\nballs = i;\n}", true], [loops, 5, "int balls = 0;\nfor (int i = 0; i < 5; i++) {\nballs = i;\n}", /ended on 4 balls/], [loops, 5, "int balls = 0;\nfor (int i = 6; i > 0; i++) {\nballs = i;\n}", /still going up/], [loops, 5, "int balls = 1;", /Keep the loop/], [loops, 5, "int balls = 0;\nfor (int i = 5; i > 0; ) {\nballs = i;\n}", /turn false/], [loops, 5, loops.steps[5].start, "text"],
  ...[["i++;\nballs = i;", true], ["balls = ++i;", true], ["i = i + 1;\nballs = i;", true], ["balls = i;\ni++;", "text"], ["balls = i;", /Now nothing makes/], ["i++;", /end up with 0/], ["balls = 5;\ni++;", /not by moving/]].map(([body, want]) => [loops, 6, `int i = 0;\nint balls = 0;\nwhile (i < 5) {\n${body}\n}`, want]), [loops, 6, "int i = 0;\nint balls = 0;\nwhile (i < 6) {\nballs = i;\ni++;\n}", /not by moving/],
  [loops, 0, loopOf(5), true], [loops, 0, "int balls = 5;", /Let a loop/], [loops, 1, loopOf(20), true], [loops, 1, loopOf(7), /You got 7/], [loops, 1, loopOf(20, "balls = 20;"), /Sneaky/], [loops, 1, loopOf(20, "balls = balls + 1;", 19), /at 0/],
  [loops, 4, "int balls = 0;\nfor (int i = 0; i < 9; i++) {\nballs++;\n}", /You got 9/], [loops, 4, "int balls = 0;\nfor (int i = 0; i < 8; i++) {\nballs++;\n}", true], [loops, 7, loopOf(12, "balls = 12;"), /Sneaky/], [loops, 7, loopOf(13), /13 balls/], [loops, 7, loopOf(1), /1 ball\. /], [loops, 7, "int balls = 12;", /loop add/], [loops, 7, loopOf(12, "balls++;"), true], [loops, 7, loopOf(12, "balls += 1;"), true]
];
test("whatever they type, the page never says something that isn't true", () => {
  for (const [l, i, code, want] of TRIES) for (const before of [false, true]) {
    const s = l.steps[i], now = l.stage === "picture" ? kind(code) : run(code), {good, html} = respond(s, now, {before, stuck: now.stuck}), at = `${s.title} (${before ? "after" : "before"}): ${code}\n  it says: ${html}`;
    if (want === true) assert.ok(good, at);
    else { assert.ok(!good, at); if (want === "text") assert.ok(html === s.text || (before && s.after), at); else assert.match(html, want, at); }
  }
});
test("undoing a finished step doesn't bring the old message back", () => {
  const after = (l, i, code) => respond(l.steps[i], l.stage === "picture" ? kind(code) : run(code), {before: true}).html;
  assert.match(after(kinds, 1, "int balls = 2;"), /You fixed it/); assert.match(after(kinds, 4, "int balls = 3;\nboolean lightsOn = true;"), /back on/);
  assert.match(after(ifs, 3, ifs.steps[3].start), /back to the/); assert.match(after(stop, 0, stop.steps[0].start), /far away again/);
});
test("the bubble coaches them one piece at a time", () => {
  const says = (coach, pairs) => { for (const [code, want] of pairs) { const got = coach(code)?.[1] ?? null; if (want === null) assert.equal(got, null, code); else assert.match(got ?? "", want, code); } };
  says(variablesCoach, [["", /Start with/], ["int", /a name/], ["int age", /= and/], ["int age =", /whole number/], ["int age = 14", /;/], ["int age = 14;", null], ["string a", /capital S/], ["Int a", /no capitals/], ["age = 10", /kind before/], ["int my age = 3;", /myAge/], ["int 2cool", /start with a number/], ["int class = 3;", /already uses/],
    ["int a = 5.5;", /double/], ['int a = "5";', /quotes/], ["int age = 10 years;", /Just the number/], ["double h = 5,5;", /point/], ["String n = Sam;", /quotes around/], ["String n = 'Sam';", /double quotes/], ["String n = \u201cSam\u201d;", /curly/], ["boolean b = True;", /no capitals/], ["boolean b = yes;", /true or false/], ["int a = 5;\nint a = 6;", /already have/], ["int a = 5;\na = 6;", null], ["asdfghjkl", /isn't a kind/], ["double h = 5.5;\n\nint b = 2 + 3;", null]]);
  const L = c => loops.steps[7].coach("int balls = 0;\n\n" + c), I = c => ifs.steps[4].coach("int balls = 12;\ndouble size = 1.0;\n\n" + c);
  says(L, [["", /while or for/], ["While", /no capitals/], ["while (balls < 12)", /\{/], ["for (int i = 0, i < 5", /not a comma/], ["for (int i = 0; i < 12;", /i\+\+/], ["while (balls < 12);", /Take out/], ["while (balls < 12) {\n    balls++;\n}", null], ["for (int i = 0; i < 12; i++) {\n    balls = balls + 1\n}", /Finish with a ;/]]);
  says(I, [["if balls > 10", /inside \( \)/], ["if (balls = 10) {", /==/], ["if (balls > 10) {\n    double size = 0.5;\n}", /without the kind/], ["if (balls > 10) {\n    size = 0.5;\n}", null]]);
});
test("the juggler is built one variable at a time", () => {
  const one = 'String name = "Sam";', two = one + "\nint balls = 3;", says = c => jugglerCoach(c)?.[1] ?? null;
  for (const [code, want] of [["", /Type String/], ["int", /needs String/], ["string", /capital S/], ["String", /name$/], ["String na", /name$/], ["String dog", /Type the word name here\. dog goes in the quotes:\nString name = "dog";/], ["String name", /an =/], ["String name =", /in quotes/], ["String name = Sam", /quotes around/], ["String name = \"Sam", /another "/], [one, /Press Enter/], [one + "\n", /Type int/],
    [one + "\nint ball = 3;", /Call it balls/], [one + "\nint Balls = 3;", /Call it balls/], [one + "\nint balls =", /how many/], [one + "\nint balls = 0;", /Try 3/], [one + "\ndouble balls = 3;", /Change double to int/], [two + "\n", /Type double/], [two + "\ndouble speed = 1,5;", /point/], [two + "\ndouble speed = 1.5;\nboolean onFire = false;", /to true/], [two + "\ndouble speed = 1.5;\nboolean onFire = true;", null]]) want ? assert.match(says(code) ?? "", want, code) : assert.equal(says(code), null, code);
  const broken = (code, want) => assert.match(respond(kinds.steps[6], {code, values: {}, error: "x"}).html, want, code);
  broken('String name = Sam;', /Type <code>String name = /); broken(one + '\nint balls = foo;', /called <code>balls/); broken(one + '\nint ba', /called <code>balls/);
  const s = kinds.steps[6], off = kind(JUGGLE('"Sam"', 3, 0, false));
  assert.ok(!respond(s, off).good); assert.ok(respond(s, off, {before: true}).good, "they can switch the fire off once it's done");
});
test("Java's errors come out in plain words", () => {
  for (const [code, want] of [["int balls = three;", /not a word/], ["int balls = 3", /;/], ["int balls = 99999999999;", /too big/], ["boolean lightsOn = False;", /no capitals/], ["float b = 1.0 / 7;", /needs an f/], ["double size = 1,5;", /point/], ["String name = Sam;", /quotes/], ["int balls = 3;\nballz = 4;", /doesn't know/], ["int balls = 3;\nif (balls = 3) {\n}", /==/], ["int balls = 3;\nif (balls > 1) {", /missing/], ["double a = 1.0 / 7\nfloat b = 1.0f / 7;", /Line 1/]]) {
    const e = build(kinds.wrap(code)).errors[0], lines = code.split("\n");
    assert.match(explain(e, Math.min(Math.max(e.line - kinds.headLines, 1), lines.length), lines), want, code);
  }
});

// ------------------------------------------------------------------ methods
const ran = (l, code) => {
  const program = build(l.wrap(code));
  if (!program.ok) return l.stage === "motors" ? {code, power: [0, 0], error: program.errors[0].message} : {code, values: {}, error: program.errors[0].message};
  const {session} = runHeadless(program, {scene: l.scene, dur: 0.1});
  return {...l.now(session, code), stuck: !!l.stuck?.(session, code), ...(session.error ? {error: session.error.message} : {})};
};
const main = (calls, method, n = 0) => `int balls = ${n};\nvoid runOpMode() {\n${calls}\n}\n${method}`, ADD1 = "void addBall() {\nballs = balls + 1;\n}", GIVE = "void addBalls(int howMany) {\nballs = balls + howMany;\n}";
const GROW = m => main("balls = grow(4);", `int grow(int number) {\nreturn ${m};\n}`), MINE = body => main("removeBall();\nremoveBall();", `void removeBall() {\n${body}\n}`, 10);
const DRIVE = (a, b, m2 = "power", wait = "sleep(2000);") => `void runOpMode() {\ndrive(${a});\n${wait}\ndrive(${b});\n}\nvoid drive(double power) {\nmotor1.setPower(power);\nmotor2.setPower(${m2});\n}`;
const LONG3 = (...n) => main(n.map(x => `balls = balls + ${x};`).join("\n"), ""), CLS = c => `class Robot {\nint balls = 0;\nboolean lightsOn = false;\nvoid runOpMode() {\n${c}\n}\n${ADD1}\nvoid turnOnLights() {\nlightsOn = true;\n}\n}`;
test("the methods steps say something true whatever they type", () => {
  for (const [l, i, code, want] of [
    [methods, 1, main("addBall();\naddBall();", ADD1), true], [methods, 1, main("addBall();\naddBall();\naddBall();", ADD1), true], [methods, 1, main("addBall();", ADD1.replace("1", "2")), /You got 2 balls, but <code>addBall<\/code> ran once/], [methods, 1, main("", ADD1), /Nothing calls/], [methods, 1, main("balls = 2;", ""), /method is gone/],
    [methods, 3, main("addBall();", ADD1), true], [methods, 3, main("balls = 1;", ADD1), /without the method/], [methods, 3, main("addBall();", ADD1.replace("1", "5")), /ran once/],
    [methods, 4, main("addBall();\naddBall();\naddBall();", ADD1.replace("1", "2")), true], [methods, 4, main("addBall();\naddBall();\naddBall();", ADD1.replace("1", "3")), /You got 9 balls.*get 6/], [methods, 4, main("addBall();\naddBall();\naddBall();\naddBall();\naddBall();\naddBall();", ADD1), /leave those alone/], [methods, 4, main("addBall();\naddBall();\naddBall();", ADD1, 3), /at 0/],
    [methods, 5, main("addBalls(7);", GIVE), true], [methods, 5, main("addBalls(3);\naddBalls(4);", GIVE), true], [methods, 5, main("addBalls(3);", GIVE.replace("+ howMany", "+ 7")), /isn't using/], [methods, 5, main("addBalls(6);", GIVE), /You got 6/], [methods, 5, main("", GIVE), /Nothing calls/],
    [methods, 6, GROW("number * 3"), true], [methods, 6, GROW("number + number + number"), true], [methods, 6, GROW("12"), /works for 4/], [methods, 6, GROW("number * 5"), /gives back 20/], [methods, 6, GROW("number * 2").replace("grow(4)", "grow(6)"), /changed the number you give it/],
    [methods, 9, MINE("balls = balls - 1;"), true], [methods, 9, MINE("balls--;"), true], [methods, 9, MINE("balls -= 1;"), true], [methods, 9, MINE("balls = balls + 1;"), /not add/], [methods, 9, MINE("balls = balls - 2;"), /You have 6 balls left.*8/], [methods, 9, MINE(""), /doesn't change/], [methods, 9, main("balls = 8;", "", 10), /is gone/],
    [methods, 0, LONG3(2, 2, 2), true], [methods, 0, LONG3(2, 1, 1), /You got 4 balls/], [methods, 0, main("balls = 6;", ""), /still add balls 3 times/], [methods, 0, LONG3(2, 2, 2).replace("= 0", "= 1"), /at 0/],
    [methods, 7, GROW("number * 2"), true], [methods, 7, GROW("number * 2").replace("balls = grow(4)", "grow(4)"), /nothing uses the answer/], [methods, 7, GROW("number"), /number \* 2/],
    [methods, 8, main("addBall();\naddBall();", ADD1), true], [methods, 8, main("addBall();\naddBall();", ADD1.replace("void", "int").replace("1;", "1;\nreturn 0;")), /nothing uses what it returns/],
    [methods, 10, CLS("addBall();\nturnOnLights();"), true], [methods, 10, CLS("addBall();\nlightsOn = true;"), /didn't do it/], [methods, 10, CLS("addBall();"), "text"], [methods, 10, CLS("turnOnLights();").replace("lightsOn = true", "lightsOn = false"), /still off/],
    [drive, 0, DRIVE(0.5, -0.5), true], [drive, 0, DRIVE(1, -1), true], [drive, 0, DRIVE(0.5, 0.3), /still going forward/], [drive, 0, DRIVE(-0.5, -0.5), /should go forward/], [drive, 0, DRIVE(0.5, -0.5, "0.2"), /same thing/], [drive, 0, DRIVE(0.5, -0.5, "power", ""), /Without the/], [drive, 0, DRIVE(0.5, 0), "text"],
    [drive, 1, DRIVE(0.5, -0.5, "-power"), true], [drive, 1, DRIVE(0.5, -0.5, "power * -1"), true], [drive, 1, DRIVE(0.5, -0.5, "-0.5"), /Not quite/], [drive, 1, DRIVE(0.5, 0.5, "-power"), /same number/], [drive, 1, DRIVE(0.5, -0.5, "power"), "text"]
  ]) {
    const s = l.steps[i], now = ran(l, code); assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now, {stuck: now.stuck});
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); want === "text" ? assert.equal(html, s.text) : assert.match(html, want, code); }
  }
  for (const l of [methods, drive]) for (const s of l.steps) { const now = ran(l, s.start); const r = respond(s, now); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); if (s.first) assert.equal(ran(l, s.first).error, undefined); }
});
test("writing a method is guided one piece at a time", () => {
  const top = "int balls = 10;\n\nvoid runOpMode() {\n    removeBall();\n}\n\n", says = c => methodCoach(top + c, {name: "removeBall", body: "BODY"})?.[1] ?? null;
  for (const [code, want] of [["", /void/], ["vo", /Start with void/], ["Void", /no capitals/], ["int", /use void/], ["removeBall", /Put void/], ["void", /its name, removeBall/], ["void rem", /Keep going/], ["void removeball", /capitals/], ["void dog", /Call it/], ["void removeBall", /\( \)/], ["void removeBall(", /Close/], ["void removeBall(int x)", /Nothing goes/], ["void removeBall()", /Now a \{/], ["void removeBall();", /Take out/], ["void removeBall() {\n", /BODY/], ["void removeBall() {\n    balls = balls - 1\n}", /;/], ["void removeBall() {\n    balls = balls - 1;\n", /Close it with a \}/], ["void removeBall() {\n    balls = balls - 1;\n}", null]]) want ? assert.match(says(code) ?? "", want, code) : assert.equal(says(code), null, code);
  assert.deepEqual(methodCoach(top + "void removeBall() {\n    balls = balls - 1\n}", {name: "removeBall"})[0], 7);
  const plainly = code => { const e = build(methods.wrap(code)).errors[0], lines = code.split("\n"), n = Math.min(Math.max(e.line - methods.headLines, 1), lines.length); return explain(e, n, lines); };
  assert.match(plainly("int balls = 0;\n"), /Java starts at runOpMode/); assert.match(plainly(main("addBalls();", GIVE)), /Line 3: What's in the \( \)/); assert.match(plainly(main("balls = addBall();", ADD1)), /says void/);
  assert.match(plainly("int balls = 0;\nvoid runOpMode() {\nvoid addBall() {\n}\n}"), /can't go inside another method/); assert.match(plainly(GROW("4").replace("return 4;", "")), /grow says int, so it has to return an int/);
  assert.match(plainly("int balls = 0;\nvoid runOpMode() {\n}\nvoid addBall {\n}"), /Line 4: A method needs \( \)/); assert.doesNotMatch(plainly("int balls = 0;\nVoid runOpMode() {\n}"), /isn't a kind/);
  for (const [code, want] of [["int balls = 0;\nVoid runOpMode() {\n}", /no capitals/], [main("addBall();", ADD1.replace(") {", ");{")), /Take out the ;/], [main("addBall();", ADD1 + "\n" + ADD1), /already have a method called addBall/], ["int balls = 0;\naddBall();\n" + main("", ADD1).slice(15), /isn't inside a method/], [main("addBall;", ADD1), /needs \( \) after/]]) assert.match(plainly(code), want, code);
  const loop = ran(methods, main("addBall();", "void addBall() {\naddBall();\n}")); assert.match(explain({message: loop.error}, 6, ["", "", "", "", "", "addBall();"]), /addBall calls itself/);
});

// ------------------------------------------------------------------ debugging
test("the debugging steps say something true whatever they type", () => {
  const [semi, spell, loop, parts] = debugging.steps.map(s => s.start), [late, copied] = robotbugs.steps.map(s => s.start), quiet = n => parts.replace(n + "();", "// " + n + "();");
  for (const [l, i, code, want] of [
    [debugging, 0, semi.replace("5", "5;"), true], [debugging, 0, semi.replace("5", "8;"), /you have 8 balls/],
    [debugging, 1, spell.replace("bals", "balls"), true], [debugging, 1, spell.replace("balls =", "bals ="), /wrong name/],
    [debugging, 2, loop.replace("<=", "<"), true], [debugging, 2, loop.replace("<= 3", "<= 2"), true], [debugging, 2, loop.replace("i = 0", "i = 1"), true], [debugging, 2, loop.replace("balls = 0", "balls = -1"), /start at 0/], [debugging, 2, loop.replace(/for[^]*?\}/, "balls = 3;"), /loop is gone/], [debugging, 2, loop.replace("<= 3", "> 3"), /you have 0 balls/],
    [debugging, 3, parts.replace("    size = size / 10;\n", ""), true], [debugging, 3, parts.replace("size = size / 10", "// size = size / 10"), true], [debugging, 3, quiet("setUp"), /no balls/], [debugging, 3, quiet("decorate"), /isn't <code>decorate/], [debugging, 3, quiet("finish"), /bug is in <code>finish/], [debugging, 3, quiet("finish").replace("setUp();", "//setUp();"), /only one at a time/], [debugging, 3, parts.replace("/ 10", "/ 2"), /is 1.0/], [debugging, 3, parts.replace(/void finish\(\) \{[^}]*/, "void finish() {\n"), /lights are off/],
    [robotbugs, 0, "double power = 0;\npower = 0.5;\nmotor1.setPower(power);", true], [robotbugs, 0, late.replace("= 0;", "= 0.5;"), true], [robotbugs, 0, "double power = 0;\npower = 0.5;", /isn't in your code/],
    [robotbugs, 1, "motor1.setPower(0.5);\nmotor2.setPower(0.5);", true], [robotbugs, 1, "motor2.setPower(0.5);\nmotor2.setPower(0.5);", /Now <code>motor1/], [robotbugs, 1, "motor1.setPower(0.5);\nmotor2.setPower(0);", /getting 0/]
  ]) {
    const s = l.steps[i], now = ran(l, code); assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
  for (const l of [debugging, robotbugs]) for (const s of l.steps) { const r = respond(s, ran(l, s.start)); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); if (s.first) assert.equal(ran(l, s.first).error, undefined); }
  const said = code => { const e = build(debugging.wrap(code)).errors[0], lines = code.split("\n"); return explain(e, e.line - debugging.headLines, lines); };
  assert.match(said(semi), /Line 4: It needs a ;/); assert.match(said(spell), /Line 4: Java doesn't know balls/);
});

// ------------------------------------------------------------------ telemetry
test("the telemetry steps say something true whatever they type", () => {
  const [talk, empty, still, both] = telemetry.steps.map(s => s.start), [see, fix] = upstick.steps.map(s => s.start), X = "gamepad1.left_stick_x", U = "telemetry.update();", S = `telemetry.addData("Stick", ${X});`;
  const loop = body => `while (opModeIsActive()) {\n${body}\n}\n`, go = `motor1.setPower(${X});\n`, Y = 'telemetry.addData("S", gamepad1.left_stick_y);\n', add = more => see.replace("setPower(power);", "setPower(power);\n" + more);
  for (const [l, i, code, want, up = 0] of [
    [telemetry, 0, talk.replace("0.5", "0.8"), true], [telemetry, 0, talk.replace("0.5", "5"), true], [telemetry, 0, talk.replace("0.5", "0"), /isn't spinning/], [telemetry, 0, talk.replace(", power)", ", 0.8)"), /number you typed/], [telemetry, 0, talk.replace(U, ""), /both telemetry lines/],
    [telemetry, 1, empty + U, true], [telemetry, 1, U + "\n" + empty, /after <code>addData/], [telemetry, 1, empty.replace(/telemetry.*/, U), /nothing to send/],
    [telemetry, 2, loop(go + S + U), true], [telemetry, 2, S + U + loop(go + S + U), true], [telemetry, 2, U + loop(go + S), /nothing sends it/], [telemetry, 2, S + loop(go + U), /nothing new to send/], [telemetry, 2, loop(S + U), /still follow/], [telemetry, 2, loop(go), /lines are gone/], [telemetry, 2, loop(go + S.replace(X, "0.5") + U), /isn't showing the joystick/],
    [telemetry, 3, both.replace(U, 'telemetry.addData("P", power);\n' + U), true], [telemetry, 3, both.replace(U, U + '\ntelemetry.addData("P", power);\n' + U), /wipes the screen/], [telemetry, 3, both.replace(U, 'telemetry.addData("P", "power");\n' + U), /without quotes/], [telemetry, 3, both.replace(`"Stick", ${X}`, '"P", power'), /need to see both/], [telemetry, 3, both.replace("/ 2", "/ 4"), /half of the joystick/],
    [upstick, 0, add(Y + U), true, 1], [upstick, 0, add(Y + U), /read the number/], [upstick, 0, add(Y), /nothing sends/], [upstick, 0, add(Y.replace("_y", "_x") + U), /sideways/],
    [upstick, 1, fix.replace("> 0.5", "< -0.5"), true], [upstick, 1, fix.replace("(gamepad1.left_stick_y", "(-gamepad1.left_stick_y"), true], [upstick, 1, fix.replace("> 0.5", "< 0.5"), /nobody's touching/], [upstick, 1, fix.replace("> 0.5", "!= 0"), /also when you pull down/], [upstick, 1, fix.replace("> 0.5", "< -2"), /never spins/], [upstick, 1, fix.replace("> 0.5", "> 0.1"), /only spins when you pull down/]
  ]) {
    const s = l.steps[i], now = {...ran(l, code), stick: 0, up}; assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
  for (const l of [telemetry, upstick]) for (const s of l.steps) { const now = ran(l, s.start); assert.equal(now.error, undefined); const r = respond(s, now); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
});

// ------------------------------------------------------------------ arrays
const arr = code => {
  const program = build(arrays.wrap(code), {trace: true});
  if (!program.ok) return {code, values: {}, error: program.errors[0].message};
  const {session} = runHeadless(program, {scene: arrays.scene, dur: 0.1});
  return {...arrays.now(session, code), ...(session.error ? {error: session.error.message, line: session.error.line - arrays.headLines} : {})};
};
test("the arrays steps say something true whatever they type", () => {
  const [, , first, past, count, loop, over] = arrays.steps.map(s => s.start), L = "int[] piles = {3, 1, 4};\n", T = "int[] piles = {3, 1, 4, 2};\nint total = 0;\n\n";
  const grow = (before, after = "") => arrays.steps[7].start.replace("piles = bigger;\n", before + "piles = bigger;\n" + after);
  const sum = body => T + `for (int i = 0; i < piles.length; i++) {\n    ${body}\n}\n`;
  for (const [i, code, want] of [
    [0, arrays.steps[0].start + "int pile3 = 2;", true], [0, arrays.steps[0].start + "int pile3 = 0;", true], [0, arrays.steps[0].start + "int pile3 = -2;", /less than 0/], [0, arrays.steps[0].start + "int four = 2;", /Call it <code>pile3/], [0, "int pile0 = 3;\nint pile3 = 2;", /pile1/],
    [1, "int[] piles = {3, 1, 4, 2};", true], [1, "int[] piles = {3, 1, 4, 2, 9, 0};", true], [1, "int[] piles = {3, 1, 4, -2};", /less than 0/], [1, "int[] piles = {3};", /Keep the 3 numbers/], [1, "int piles = 3;", /isn't an array anymore/], [5, "int piles = 3;", /isn't an array anymore/], [1, "int[] pile = {3, 1, 4, 2};", /You need a variable called <code>piles/],
    [2, first.replace("[0]", "[1]"), true], [2, first.replace("[0]", "[2]"), /That's the last pile/], [2, L.replace("1,", "6,"), /Leave the list/], [2, L, /Keep the last line/], [2, first.replace("{3, 1, 4}", "{3, 6, 4}").replace("[0] = 6", "[1] = 6"), true], [2, first.replace("{3, 1, 4}", "{6, 1, 4}").replace("[0]", "[1]"), /Leave the list/],
    [3, past.replace("[3]", "[2]"), true], [3, past.replace("{3, 1, 4}", "{3, 1, 4, 0}"), /Start over/], [3, past.replace("[3]", "[1]"), /not the last pile/],
    [4, count.replace("4}", "4, 2, 2, 2}"), true], [4, count.replace("piles.length", "6"), /number you typed/], [4, count.replace("4}", "4, 1, 1, 1, 1}"), /Take some out/],
    [5, loop.replace("4}", "4, 2}"), true], [5, loop.replace("4}", "4, 2}").replace("piles.length", "3"), /skips it/], [5, loop.replace("4}", "4, 2}").replace("+ 1", "+ 2"), /one more ball/], [5, L + "piles[0] = 4;", /Keep the loop/],
    [6, over.replace("<=", "<"), true], [6, over.replace("<= piles.length", "<= piles.length - 1"), true], [6, over.replace("<= piles.length", "< 3"), /put <code>piles.length/],
    [7, grow("bigger[3] = 2;\n"), true], [7, grow("bigger[piles.length] = 2;\n"), true], [7, grow("", "piles[3] = 2;\n"), true], [7, grow("bigger[3] = 5;\n"), /has 5 balls/], [7, grow("bigger[0] = 2;\n"), /old piles changed/],
    [7, grow("bigger[3] = 2;\n").replace("piles = bigger;\n", ""), /Keep <code>piles = bigger/], [7, grow("bigger[3] = 2;\n").replace("{3, 1, 4}", "{3, 1, 4, 2}"), /Leave the list/], [7, grow("bigger[3] = 2;\n").replace("+ 1]", "+ 2]"), /has 5 spots/],
    [8, sum("total = total + piles[i];"), true], [8, sum("total += piles[i];"), true], [8, T.replace("2}", "2, 7}") + "for (int i = 0; i < piles.length; i++) {\n    total = total + piles[i];\n}", true],
    [8, T + "total = 10;", /Nice try/], [8, sum("total = total + 1;"), /add up to 10/], [8, sum("piles[i] = piles[i] + 1;\n    total = total + piles[i];"), /only change <code>total/], [8, T + "for (int i = 0; i < 4; i++) {\n    total = total + piles[i];\n}", /piles.length/]
  ]) {
    const s = arrays.steps[i], now = arr(code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  for (const s of arrays.steps) { const now = arr(s.start), r = respond(s, now); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
  assert.match(arr(past).error, /Index 3 out of bounds/); assert.match(arr(over).error, /Index 3 out of bounds/); assert.match(arr(arrays.steps[7].start.replace("piles = bigger;", "bigger[4] = 2;\npiles = bigger;")).error, /Index 4 out of bounds/);
  for (const code of ["int[] piles = null;", "int[] piles = {};", "int[] piles = new int[3];", 'String[] names = {"a", "b"};'] ) assert.equal(arr(code).error, undefined, code);
  assert.equal(arr('String[] names = {"a", "b"};').values.names, "{a, b}");
});
test("array mistakes come out in plain words, and the playback names each spot", () => {
  const said = code => { const now = arr(code); return explain({message: now.error}, now.line, code.split("\n")); };
  assert.equal(said("int[] piles = {3, 1, 4};\npiles[3] = 6;"), "Line 2: There's no piles[3]. The array only has 3 spots, numbered 0 to 2.");
  assert.equal(said("int[] piles = {};\npiles[0] = 6;"), "Line 2: piles is empty, so there's nothing in it to get.");
  assert.equal(said("int[] piles = {3};\npiles[-1] = 6;"), "Line 2: There's no piles[-1]. The first spot is piles[0].");
  const code = arrays.steps[5].start, program = build(arrays.wrap(code), {trace: true}), {session} = runHeadless(program, {scene: arrays.scene, dur: 0.1});
  const offset = arrays.wrap("@@").indexOf("@@"), events = session.rt.trace.filter(e => e.from >= offset && e.to <= offset + code.length).map(e => ({...e, from: e.from - offset, to: e.to - offset}));
  const words = events.map((e, i) => describe(e, code, events[i - 1]?.vars, i < 3));
  assert.deepEqual(words.slice(0, 4), ["piles starts as {3, 1, 4}.", "i starts at 0.", "0 < 3 is true, so it goes in the loop.", "piles[0] goes from 3 to 4."]);
  assert.ok(words.includes("piles[2] goes from 4 to 5."));
});
test("the speeds pick what the motor gets", () => {
  const run = code => { const program = build(gears.wrap(code)); if (!program.ok) return {code, power: [0, 0], error: program.errors[0].message}; const {session} = runHeadless(program, {scene: gears.scene, dur: 0.1}); return {...gears.now(session, code), ...(session.error ? {error: session.error.message} : {})}; };
  const [pick, more] = gears.steps.map(s => s.start);
  for (const [i, code, want] of [
    [0, pick.replace("gear = 0", "gear = 2"), true], [0, pick.replace("gear = 0", "gear = 1"), /middle one/], [0, pick.replace("0.25", "1.0"), /Leave the list/], [0, pick.replace("speeds[gear]", "1.0"), /Keep <code>motor1.setPower\(speeds\[gear\]\)/],
    [1, more.replace("0.5, 1.0", "0.5, 0.75, 1.0"), true], [1, more.replace("1.0}", "1.0, 0.75}"), /slower again/], [1, more.replace("0.5, 1.0", "0.5, 0.75, 1.0").replace("gear = 2", "gear = 3"), /Leave <code>gear<\/code> at 2/], [1, more.replace("0.5, 1.0", "0.5, 0.8, 1.0"), /should be/]
  ]) {
    const s = gears.steps[i], now = run(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  for (const s of gears.steps) { const r = respond(s, run(s.start)); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
  assert.match(run(pick.replace("gear = 0", "gear = 3")).error, /Index 3/);
  assert.match(gears.status(pick.replace("1.0}", "2.0}")), /can't go past 1/);
});

// ------------------------------------------------------------------ classes
const obj = code => {
  const program = build(classes.wrap(code), {trace: true});
  if (!program.ok) return {code, values: {}, error: program.errors[0].message, line: program.errors[0].line - classes.headLines};
  const {session} = runHeadless(program, {scene: classes.scene, dur: 0.1});
  return {...classes.now(session, code), ...(session.error ? {error: session.error.message, line: session.error.line - classes.headLines} : {})};
};
test("the classes steps say something true whatever they type", () => {
  const S = classes.steps.map(s => s.start), put = (i, after, text) => S[i].replace(after, after + "\n    " + text);
  const B = "Pile b = new Pile();", P = "    int balls = 3;\n";
  for (const [i, code, want] of [
    [0, put(0, "Pile a = new Pile();", B), true], [0, put(0, "Pile a = new Pile();", "Pile hello = new Pile();"), true], [0, put(0, "Pile a = new Pile();", "Pile b;"), /only makes the name/],
    [1, S[1].replace("\n\n}", "\n    b.balls = 7;\n}"), true], [1, S[1].replace("\n\n}", "\n    b.balls = 6;\n}"), /b has 6/], [1, S[1].replace("\n\n}", "\n    a.balls = 7;\n}"), /That's pile a/], [1, S[1].replace("int balls = 3", "int balls = 7").replace("\n\n}", "\n    b.balls = 7;\n}"), /changed the plan/],
    [2, S[2].replace(P, P + '    String color = "red";\n'), true], [2, S[2].replace(P, P + '    String color = "blue";\n'), true], [2, S[2].replace(P, P + '    String color = "";\n'), /nothing between the quotes/], [2, S[2].replace(P, P + '    String color = "red";\n').replace("b.balls = 7;", 'b.balls = 7;\n    b.color = "blue";'), /don't match/],
    [3, S[3].replace("= null", "= new Pile()"), true], [3, S[3].replace("= null", "= new Pile()").replace("    c.balls = 2;\n", ""), /Keep <code>c.balls/], [3, S[3].replace("= null", "= new Pile()").replace("c.balls = 2", "c.balls = 5"), /It should get 2/],
    [4, S[4].replace("a.add();", "a.add();\n    b.add();\n    b.add();"), true], [4, S[4].replace("a.add();", "a.add();\n    b.add();"), /one more time/], [4, S[4].replace("a.add();", "a.add();\n    b.balls = 5;"), /use <code>add/], [4, S[4].replace("a.add();", "a.add();\n    b.add();\n    b.add();\n    b.add();"), /too many/], [4, S[4].replace("balls + 1", "balls + 2").replace("a.add();", "a.add();\n    b.add();"), /add 1 ball/],
    [5, S[5].replace("Pile(5)", "Pile(9)"), true], [5, S[5].replace("Pile(5);", "Pile(5);\n    b.balls = 9;"), /number in <code>new Pile/], [5, S[5].replace("balls = start;", "balls = 9;"), /changed the constructor/], [5, S[5].replace("Pile(2)", "Pile(3)").replace("Pile(5)", "Pile(9)"), /Leave a/],
    [6, S[6].replace("\n\n}", '\n    Pile c = new Pile(4);\n    c.color = "blue";\n}'), true], [6, S[6].replace("\n\n}", '\n    Pile c = new Pile(1);\n    c.balls = 4;\n    c.color = "blue";\n}'), /Give the 4/], [6, S[6].replace("\n\n}", '\n    Pile c = new Pile(4);\n}').replace('"red"', '"blue"'), /changed the plan/], [6, S[6].replace("\n\n}", '\n    Pile c = new Pile(5);\n    c.color = "blue";\n}'), /start with 4/]
  ]) {
    const s = classes.steps[i], now = obj(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  for (const s of classes.steps) { const r = respond(s, obj(s.start)); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
  assert.match(obj(S[3]).error, /c is null/); assert.equal(obj(S[3]).line, 4);
  for (const code of ["void runOpMode() {\n    Pile a = null;\n}\nclass Pile { int balls = 3; }", "void runOpMode() {\n}\n", "void runOpMode() {\n    int x = 2;\n    Pile a = new Pile();\n}\nclass Pile { }"]) assert.equal(obj(code).error, undefined, code);
  assert.match(classes.status('String color = "teal";'), /doesn't know teal/); assert.equal(classes.status('String color = "Blue";'), "");
});
test("class mistakes come out in plain words, and the playback says what's in the object", () => {
  const said = code => { const now = obj(code); return explain({message: now.error}, now.line, code.split("\n")); };
  assert.equal(said(classes.steps[3].start), "Line 4: c is null, so there's nothing in it to use. Put something in it with new first.");
  assert.match(said("void runOpMode() {\n    Pile a = new Pile();\n}\nclass Pile { int balls; Pile(int s) { balls = s; } }"), /^Line 2: What's in the \( \) after new Pile/);
  assert.match(said("void runOpMode() {\n    Pile a = new Pile();\n    a.colour = 2;\n}\nclass Pile { int balls = 3; }"), /^Line 3: Pile doesn't have anything called colour/);
  const code = classes.steps[4].start, program = build(classes.wrap(code), {trace: true}), {session} = runHeadless(program, {scene: classes.scene, dur: 0.1});
  const offset = classes.wrap("@@").indexOf("@@"), events = classes.unshift(session.rt.trace, code).filter(e => e.from >= offset && e.to <= offset + code.length).map(e => ({...e, from: e.from - offset, to: e.to - offset}));
  follow(events, code);
  const words = events.map((e, i) => describe(e, code, events[i - 1]?.vars));
  assert.equal(events.find(e => e.kind === "enter" && e.name === "add").owner.name, "a");
  assert.deepEqual(events.filter(e => e.seen).map(e => e.seen.find(v => v.name === "a").value), ["Pile{balls=3, color=red}", "Pile{balls=4, color=red}", "Pile{balls=4, color=red}"]);
  assert.ok(words.includes("This makes a new Pile and stores it in a. It has balls = 3 and color = red."), words.join("\n"));
  assert.ok(words.includes("add is done, so Java is back here. Now a has balls = 4 and color = red."), words.join("\n"));
  assert.deepEqual(words.slice(3, 8), ["This calls add, so Java jumps down to it.", "Java goes into add for a. In here, balls means a.balls, and color means a.color.", "balls goes from 3 to 4.", "That's the end of add, so Java goes back to the line that called it.", "add is done, so Java is back here. Now a has balls = 4 and color = red."], words.join("\n"));
  const set = obj("void runOpMode() {\n    Pile b = new Pile();\n    b.balls = 7;\n}\nclass Pile { int balls = 3; }");
  assert.equal(describe({kind: "expr", from: 0, to: 12, vars: [{name: "b", kind: "Pile", value: "Pile{balls=7}"}]}, "b.balls = 7;", [{name: "b", value: "Pile{balls=3}"}]), "b.balls goes from 3 to 7.");
  assert.equal(set.values.b, "Pile{balls=7}");
});
test("each wheel keeps its own motor and direction", () => {
  const run = code => { const program = build(wheels.wrap(code)); if (!program.ok) return {code, power: [0, 0], error: program.errors[0].message}; const {session} = runHeadless(program, {scene: wheels.scene, dur: 0.1}); return {...wheels.now(session, code), ...(session.error ? {error: session.error.message} : {})}; };
  const [one, two] = wheels.steps.map(s => s.start), dir = one.replace("Wheel(motor2);", "Wheel(motor2);\n    right.direction = -1;"), stop = two.replace("    }\n}", "    }\n\n    void stop() {\n        motor.setPower(0);\n    }\n}");
  for (const [i, code, want] of [
    [0, dir, true], [0, one.replace("Wheel(motor2);", "Wheel(motor2);\n    left.direction = -1;"), /That's the left wheel/], [0, one.replace("double direction = 1", "double direction = -1"), /changed the plan/], [0, one.replace("Wheel(motor2);", "Wheel(motor2);\n    right.direction = -0.5;"), /exactly the other way/], [0, one.replace("power * direction", "power"), /Leave <code>go/], [0, dir.replace("right.go(0.5)", "right.go(-0.5)"), /Keep <code>left.go/],
    [1, stop, true], [1, stop.replace("setPower(0)", "setPower(0.5)"), /still spins/], [1, stop.replace("    right.stop();\n", ""), /Keep <code>right.stop/], [1, stop.replace("right.stop()", "left.stop();\n    right.stop()"), /left wheel should still go/]
  ]) {
    const s = wheels.steps[i], now = run(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  assert.match(run(two).error, /method stop/); assert.equal(run(wheels.steps[1].first).error, undefined);
  for (const s of wheels.steps) assert.equal(respond(s, run(s.first || s.start)).good, false, s.title);
});

// ------------------------------------------------------------------ state machines
test("the traffic light steps say something true whatever they type", () => {
  const S = states.steps.map(s => s.start), look = code => { const b = build(states.wrap(code)); return {...states.now(null, code), ...(b.ok ? {} : {error: b.errors[0].message})}; };
  const RED = " else if (light == Light.RED) {\n            light = Light.GREEN;\n        }";
  const rules = (...r) => S[3].replace("        \n", `        ${r.join(" ")}\n`).replace("while (opModeIsActive()) {\n\n", "while (opModeIsActive()) {\n");
  const G = "if (light == Light.GREEN) {\n            light = Light.YELLOW;\n        }", Y = "else if (light == Light.YELLOW) {\n            light = Light.RED;\n        }", R = RED.trim();
  for (const [i, code, want] of [
    [0, S[0].replace("Light.GREEN;", "Light.RED;"), true], [0, S[0].replace("Light.GREEN;", "Light.YELLOW;"), new RegExp(states.steps[0].text.slice(0, 20))],
    [1, S[1].replace("light = Light.RED;\n        }", "light = Light.RED;\n        }" + RED), true], [1, S[1].replace("light = Light.RED;\n        }", "light = Light.RED;\n        }" + RED.replace("GREEN;", "YELLOW;")), /After RED, it should go to GREEN/], [1, S[1].replace("Light light = Light.GREEN", "Light light = Light.RED"), /It stays RED/], [1, S[1].replace("Light light = Light.GREEN", "Light light = Light.YELLOW").replace("light = Light.RED;\n        }", "light = Light.RED;\n        }" + RED), /starts on YELLOW/],
    [2, S[2].replace(/\}\n {8}if \(light == Light\.(YELLOW|RED)/g, "} else if (light == Light.$1"), true], [2, S[2].replace("}\n        if (light == Light.YELLOW", "} else if (light == Light.YELLOW"), /After YELLOW, it should go to RED/], [2, S[2], new RegExp(states.steps[2].text.slice(0, 20))],
    [3, S[3].replace("    while (opModeIsActive()) {\n", `    while (opModeIsActive()) {\n        ${G} ${Y} ${R}\n`), true], [3, S[3].replace("    while (opModeIsActive()) {\n", `    while (opModeIsActive()) {\n        ${G}\n`), /rule for YELLOW/], [3, S[3].replace("    while (opModeIsActive()) {\n", `    while (opModeIsActive()) {\n        ${G} ${Y.replace("RED;", "GREEN;")}\n`), /After YELLOW should come RED/]
  ]) {
    const s = states.steps[i], now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  for (const s of states.steps) { const r = respond(s, look(s.start)); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
  assert.deepEqual(timeline(S[1]).map(t => t.light), ["GREEN", "YELLOW", "RED"]);
  assert.equal(timeline("void runOpMode() {\n}\n"), null);
  assert.equal(look(S[0].replace("GREEN;", "BLUE;")).error, "cannot find symbol: variable BLUE in class Light");
  assert.match(explain({message: "cannot find symbol: variable BLUE in class Light"}, 2, S[0].replace("GREEN;", "BLUE;").split("\n")), /Light doesn't have anything called BLUE/);
});
test("a state machine keeps driving while the shooter waits", () => {
  const [machine] = shooter.steps.map(s => s.start), rule = (body = "                timer.reset();\n") => machine.replace("motor2.setPower(0);\n\n", `motor2.setPower(0);\n            if (timer.seconds() > 2) {\n                shot = Shot.ON;\n${body}            }\n`);
  for (const [i, code, want, stick = 0] of [
    [0, rule(), true], [0, rule(""), /timer never starts over/], [0, rule().replace("seconds() > 2) {\n                shot = Shot.ON", "seconds() > 5) {\n                shot = Shot.ON"), /on for 2 seconds/], [0, rule().replace(`motor1.setPower(gamepad1.left_stick_x);\n`, ""), /should still follow/], [0, machine.replace("motor2.setPower(0);\n\n", "motor2.setPower(0);\n            sleep(2000);\n            shot = Shot.ON;\n"), /No <code>sleep/], [0, machine, new RegExp(shooter.steps[0].text.slice(0, 20))]
  ]) {
    const s = shooter.steps[i], b = build(shooter.wrap(code)), now = {code, stick, power: [0, 0], ...(b.ok ? {} : {error: b.errors[0].message})};
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
});

test("sleep makes the robot keep going, and taking it out fixes it", () => {
  const S = sleepy.steps[0].start, look = (code, stick = 0, power = [0, 0], behind = false) => { const b = build(sleepy.wrap(code)); return {code, stick, power, behind, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  const out = S.replace("    sleep(2000);\n", "");
  for (const [i, now, want] of [
    [0, look(S), new RegExp(sleepy.steps[0].text.slice(0, 20))], [0, look(out), /Start over/],
    [1, look(S, 1, [0, 0], true), true], [1, look(S, 1), new RegExp(sleepy.steps[1].text.slice(0, 20))], [1, look(out, 1, [0, 0], true), /Start over/],
    [2, look(out), true], [2, look(out.replace("telemetry.update();\n", "telemetry.update();\n    // sleep(2000);\n")), true], [2, look(S), new RegExp(sleepy.steps[2].text.slice(0, 20))],
    [2, look(S.replace("2000", "100")), /Take the whole line out/],
[2, look(out.replace("motor1.setPower(gamepad1.left_stick_x);", "motor1.setPower(1);")), /Keep <code>motor1.setPower/], [2, look(out.replace("    telemetry.update();\n", "")), /Keep both telemetry lines/]
  ]) {
    const s = sleepy.steps[i];
    assert.equal(now.error, undefined, now.code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${now.code}`); else { assert.ok(!good, now.code); assert.match(html, want, `${s.title}\n${now.code}`); }
  }
});

test("the timer steps say something true whatever they type", () => {
  const [count, again, run, yours] = timers.steps.map(s => s.start), look = (code, extra = {}) => { const b = build(timers.wrap(code)); return {code, stick: 0, power: [0, 0], shown: null, ...extra, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  const T = body => yours.replace("    motor2.setPower(1);\n", body), IF = (test = "< 2", rest = "    } else {\n        motor2.setPower(0);\n    }\n") => `    if (timer.seconds() ${test}) {\n        motor2.setPower(1);\n${rest}`;
  for (const [i, now, want] of [
    [0, look(count, {shown: 5.4}), true], [0, look(count, {shown: 2}), new RegExp(timers.steps[0].text.slice(0, 20))], [0, look(count.replace(/    telemetry[^\n]*\n/g, "")), /Start over/],
    [1, look(again.replace("> 3", "> 5")), true], [1, look(again.replace("> 3", ">= 5")), true], [1, look(again), /starts the timer back at 0/], [1, look(again.replace("> 3", "> 7")), /after 7 seconds. Make it 5/],
    [1, look(again.replace("> 5", "> 5").replace("        timer.reset();\n", "")), /Put <code>timer.reset/], [1, look(again.replace("> 3", "< 0")), /never starts over/], [1, look(again.replace(/    telemetry[^\n]*\n/g, "")), /Keep the 2 telemetry/],
    [2, look(run.replace("< 2", "< 4")), true], [2, look(run), new RegExp(timers.steps[2].text.slice(0, 20))], [2, look(run.replace("< 2", "< 6")), /runs too long/], [2, look(run.replace("< 2", "< 3")), /stops too soon/],
    [2, look(run.replace("< 2", "< 4").replace("    } else {\n        motor2.setPower(0);\n    }\n", "    }\n")), /Put the <code>else/], [2, look(run.replace("< 2", "< 4").replace("motor1.setPower(gamepad1.left_stick_x);", "motor1.setPower(0);")), /should still follow/],
    [3, look(T(IF())), true], [3, look(T(IF("<= 2"))), true], [3, look(yours), new RegExp(timers.steps[3].text.slice(0, 20))],
    [3, look(T(IF("< 2", "    }\n"))), /keeps going after 2 seconds/], [3, look(T(IF("> 2"))), /first 2 seconds/], [3, look(T("    motor2.setPower(1);\n    sleep(2000);\n    motor2.setPower(0);\n")), /No <code>sleep/],
    [3, look(yours.replace("ElapsedTime timer = new ElapsedTime();\n\n", "").replace("    motor2.setPower(1);\n", "    ElapsedTime timer = new ElapsedTime();\n" + IF())), /above the loop/]
  ]) {
    const s = timers.steps[i];
    assert.equal(now.error, undefined, now.code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${now.code}`); else { assert.ok(!good, now.code); assert.match(html, want, `${s.title}\n${now.code}`); }
  }
});

// ------------------------------------------------------------------ calculations
test("the calculation steps say something true whatever they type", () => {
  const [one, round, ticks, chop, avg, yours] = calc.steps.map(s => s.start), look = code => { const b = build(calc.wrap(code)); return {code, values: Object.fromEntries(Object.entries(numbers(code) || {}).map(([k, v]) => [k, String(v)])), ...(b.ok ? {} : {error: b.errors[0].message})}; };
  const mine = (...l) => yours + l.join("\n") + "\n";
  for (const [i, code, want] of [
    [0, one.replace("= 2;", "= 4;"), true], [0, one.replace("= 2;", "= 3;"), new RegExp(calc.steps[0].text.slice(0, 20))], [0, "double turns = 4;\ndouble inches = 47.6;\n", /number you typed/], [0, one.replace("= 2;", "= 4;").replace("11.9", "12"), /Keep 11.9/],
    [1, round.replace("3.78", "4.09"), true], [1, round.replace("3.78", "4.09").replace("turns * Math.PI * diameter", "turns * 12.85"), /Put back/], [1, round.replace("3.78", "4.09").replace("= 2;", "= 3;"), /Leave <code>turns<\/code> at 2/],
    [2, ticks.replace("1075", "1613"), true], [2, ticks.replace("1075", "1614"), true], [2, ticks.replace("1075", "1500"), /That's 2.79 turns/], [2, ticks.replace("ticks / 537.7", "3"), /Keep <code>double turns/],
    [3, chop.replace("538;", "538.0;"), true], [3, chop.replace("ticks / 538", "ticks / 537.7"), true], [3, chop.replace("ticks / 538", "(double) ticks / 538"), true], [3, chop.replace("ticks / 538", "2"), /<code>turns<\/code> is still 2/], [3, chop.replace("1075", "1076"), /Leave <code>ticks/], [3, chop.replace("538;", "500.0;"), /about 2 turns/],
    [4, avg.replace("left + right / 2", "(left + right) / 2"), true], [4, avg.replace("left + right / 2", "(right + left) / 2"), true], [4, avg.replace("left + right / 2", "left / 2 + right / 2"), true], [4, avg.replace("left + right / 2", "25"), /number you typed/], [4, avg.replace("left + right / 2", "(left + right / 2)"), /Still 37/], [4, avg.replace("24;", "25;"), /Leave <code>left/],
    [5, mine("double turns = ticks / 537.7;", "double inches = turns * Math.PI * diameter;"), true], [5, mine("double inches = ticks / 537.7 * Math.PI * diameter;"), true], [5, mine("double turns = ticks / 537.7;", "double inches = turns * 11.875;"), /typed part of it in/],
    [5, mine("double turns = ticks / 537;", "double inches = turns * Math.PI * diameter;"), /lost its decimal/], [5, mine("double turns = ticks / 500.0;"), /Divide <code>ticks<\/code> by 537.7/], [5, mine("double turns = ticks / 537.7;", "double inches = turns * diameter;"), /Check the math/], [5, mine("double inches = 47.5;"), /Check the math|typed part/]
  ]) {
    const s = calc.steps[i], now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
  for (const s of calc.steps) { const r = respond(s, look(s.start)); assert.ok(!r.good, s.title); assert.equal(r.html, s.text, s.title); }
});
test("the motor stops at the distance the math says, with any wheel", () => {
  const [one, two] = inches.steps.map(s => s.start), look = code => { const b = build(inches.wrap(code)); return {code, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  for (const [i, code, want] of [
    [0, one.replace(">= 24", ">= 48"), true], [0, one, /same math on a real motor/], [0, one.replace(">= 24", ">= 30"), /stopped at 32.\d inches. It should go 48/], [0, one.replace(">= 24", ">= 48").replace("3.78", "4.09"), /Leave the wheel at 3.78/],
    [0, one.replace(">= 24", ">= 48").replace("        motor1.setPower(0);\n", ""), /never stops/], [0, one.replace(">= 24", ">= 48").replace(/    telemetry\.addData\("Inches"[^\n]*\n/, ""), /Keep the telemetry/],
    [1, two.replace("3.78", "4.09"), true], [1, two, /mecanum wheels/], [1, two.replace("3.78", "4.09").replace(">= 48", ">= 40"), /Leave it at 48/], [1, two.replace("3.78", "5"), /stopped|went|4.09/]
  ]) {
    const s = inches.steps[i], now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, `${s.title}\n${code}`); }
  }
});

test("each PIDF step says something true whatever they type", () => {
  const starts = pidf.steps.map(s => s.start), look = code => { const b = build(pidf.wrap(code)); return {code, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  const k = (code, name, n) => code.replace(new RegExp(`(double ${name} = )[-\\d.]+;`), `$1${n};`), POWER = "kP * error + kI * sum + kD * change + kF * Math.signum(error)";
  const mine = (p = POWER) => starts[5].replace("double power = 0;", `double power = ${p};`);
  for (const [i, code, want] of [
    [0, k(starts[0], "target", 24), true], [0, starts[0], /slows down by itself/], [0, k(k(starts[0], "target", 24), "kP", 0.5), /Leave <code>kP<\/code> at 0.03/], [0, k(starts[0], "target", 30), /Make <code>target<\/code> 24/],
    [0, k(starts[0], "target", 24).replace("motor1.setPower(power);", ""), /setPower\(power\)/],
    [1, k(starts[1], "kF", 0.1), true], [1, k(starts[1], "kF", 0.15), true], [1, starts[1], /stop about 2 inches short/], [1, k(starts[1], "kF", 0.03), /still stops short/], [1, k(starts[1], "kF", 0.07), /past the target/], [1, k(starts[1], "kF", 1), /never sits still/], [1, k(starts[1], "kF", -0.1), /wrong way/], [1, k(k(starts[1], "kF", 0.1), "kP", 0.3), /Leave <code>kP<\/code> at 0.02/],
    [2, k(starts[2], "kP", 0.3), true], [2, k(starts[2], "kP", 2), true], [2, starts[2], /push harder/], [2, k(starts[2], "kP", 0.05), /Make <code>kP<\/code> bigger/], [2, k(k(starts[2], "kP", 0.3), "kF", 0), /Leave <code>kF<\/code> at 0.1/],
    [3, k(starts[3], "kD", 0.06), true], [3, k(starts[3], "kD", 0.1), true], [3, starts[3], /like a brake/], [3, k(starts[3], "kD", 0.02), /still goes \d.\d inches past/], [3, k(starts[3], "kD", 0.3), /crawls/], [3, k(starts[3], "kD", -0.06), /speeds it up/],
    [4, k(starts[4], "kI", 0.1), true], [4, starts[4], /I figures that out/], [4, k(starts[4], "kI", 0.01), /bigger <code>kI<\/code>/],
    [5, mine(), true], [5, mine("kF * Math.signum(error) + kD * change + kI * sum + kP * error"), true], [5, starts[5], /power is just 0/],
    [5, mine("kP * error + kD * change + kF * Math.signum(error)"), /doesn't use <code>kI<\/code>/], [5, mine("kP * error + kI * sum + kF * Math.signum(error)"), /doesn't use <code>kD<\/code>/],
    [5, mine("0.3 * error + kI * sum + kD * change + kF * Math.signum(error)"), /doesn't use <code>kP<\/code>/], [5, k(mine(), "target", 48), /Make <code>target<\/code> 72/],
    [5, mine("kP * error + kI * sum + kD * change - kF * Math.signum(error)"), /Check your math|doesn't stop/]
  ]) {
    const s = pidf.steps[i], now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  // the numbers the steps quote are what the motor really does
  assert.ok(Math.abs(motion(starts[1]).end - 45.7) < 0.1);
  assert.ok(motion(k(starts[2], "kP", 0.3)).max > 53);
  assert.ok(motion(k(starts[4], "kI", 0.1)).max > 58);
});

test("the joystick picks a spot and PIDF stops on it", () => {
  const [s] = presets.steps, rows = s.start.split("\n"), add = body => { const r = [...rows]; r[14] = body; return r.join("\n"); };
  const look = code => { const b = build(presets.wrap(code)); return {code, stick: 0, up: 0, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  for (const [code, want] of [
    [add("    if (gamepad1.left_stick_x > 0.5) {\n        target = 24;\n    }"), true], [add("    if (gamepad1.left_stick_x >= 0.9) { target = 24; }"), true],
    [s.start, /add a spot in the middle/], [add("    target = 24;\n    if (gamepad1.left_stick_x > 0.5) {\n    }"), /up doesn't go to 48/],
    [add("    if (gamepad1.left_stick_x > 0.5) {\n        target = 30;\n    }"), /takes it to 30/], [add("    if (gamepad1.left_stick_x < -0.5) {\n        target = 24;\n    }"), /doesn't do anything yet/]
  ]) {
    const now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
  assert.deepEqual(s.coach(s.start), [14, "Type if (gamepad1.left_stick_x > 0.5) {"]);
  assert.deepEqual(s.coach(add("    if (gamepad1.left_stick_x > 0.5) {")), [14, "Under it, type target = 24;"]);
  assert.deepEqual(s.coach(add("    if (gamepad1.left_stick_x > 0.5) {\n        target = 24;")), [15, "Under it, type }"]);
});

/** what a recursion step sees: the values when it's done, or the error */
const recursed = (lesson, code) => { const b = build(lesson.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message}; const r = runHeadless(b, {scene: lesson.scene, dur: 0.1}); return {...lesson.now(r.session, code), code, ...(r.error ? {error: r.error.message} : {})}; };

test("each recursion step says something true whatever they type", () => {
  const starts = recursion.steps.map(s => s.start), moved = starts[1].replace('        sign = sign + n + " ";\n        addBalls(n - 1);\n', '        addBalls(n - 1);\n        sign = sign + n + " ";\n');
  const yours = r => starts[4].replace("    return 0;\n}", `    return ${r};\n}`);
  for (const [i, code, want] of [
    [0, starts[0].replace("addBalls(3);", "addBalls(5);"), true], [0, starts[0], /can call itself/], [0, starts[0].replace("addBalls(3);", "addBalls(5);").replace("balls + 1", "balls + 2"), /You got 10 balls/],
    [0, starts[0].replace("addBalls(3);", "addBalls(5);").replace("        addBalls(n - 1);\n", ""), /has to call itself/],
    [1, moved, true], [1, starts[1], /says 3 2 1/], [1, starts[1].replace('        sign = sign + n + " ";\n', ""), /sign is empty/],
    [1, starts[1].replace('        sign = sign + n + " ";\n', "").replace("    }\n}", '    }\n    sign = sign + n + " ";\n}'), /addBalls\(0\)<\/code> writes on the sign/],
    [2, starts[2].replace("n + 1", "n - 1"), true], [2, starts[2].replace("n + 1", "n - 2"), /You got 2 balls/], [2, starts[2], /never gets to 0/],
    [3, starts[3].replace("total(4)", "total(6)"), true], [3, starts[3], /answers come back up/], [3, starts[3].replace("total(4)", "total(6)").replace("n + total", "1 + total"), /You got 6/],
    [4, yours("2 * doubles(n - 1)"), true], [4, yours("doubles(n - 1) * 2"), true], [4, yours("doubles(n - 1) + doubles(n - 1)"), true], [4, starts[4], /doubles\(0\)<\/code> is 1/],
    [4, yours("32"), /you typed it/], [4, yours("3 * doubles(n - 1)"), /3 times/], [4, yours("2 * doubles(n - 1) + 0").replace("doubles(5)", "doubles(4)"), /Leave it at/]
  ]) {
    const s = recursion.steps[i], now = recursed(recursion, code);
    if (i !== 2 || want === true) assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  assert.match(recursed(recursion, starts[2]).error, /StackOverflowError/);
  assert.match(explain({message: "StackOverflowError"}, 10, starts[2].split("\n")), /addBalls calls itself, and it never stops/);
  assert.deepEqual(recursion.steps[4].coach(starts[4]), [10, "Change it to return 2 * doubles(n - 1);"]);
  assert.equal(recursion.steps[4].coach(yours("2 * doubles(n - 1)")), null);
});

test("a method that calls itself twice branches like a tree", () => {
  const [one, two] = branches.steps, third = two.start.replace("    grow(n - 1);\n}", "    grow(n - 1);\n    grow(n - 1);\n}");
  for (const [s, code, want] of [
    [one, one.start.replace("grow(2);", "grow(3);"), true], [one, one.start, /calls itself twice/], [one, one.start.replace("grow(2);", "grow(3);").replace("    grow(n - 1);\n}", "}"), /calls itself twice/],
    [two, third, true], [two, third.replace("grow(2);", "grow(3);"), true], [two, two.start, /three ways/], [two, third.replace("    grow(n - 1);\n}", "    grow(n - 1);\n    grow(n - 1);\n}"), /That's 4 ways/]
  ]) {
    const now = recursed(branches, code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
  assert.deepEqual(two.coach(two.start), [12, "Under it, type grow(n - 1);"]);
});

test("Queue and Deque work like Java's, and fail like Java's", () => {
  const run = code => { const b = build(kinds.wrap(code)); if (!b.ok) return {compile: b.errors[0].message}; const r = runHeadless(b, {scene: kinds.scene, dur: 0.05}); return {error: r.error?.message, screen: Object.fromEntries(r.session.host.screen.map(i => [i.k, String(i.v)]))}; };
  const q = run('Queue<String> q = new LinkedList<>(); q.add("a"); q.offer("b"); String x = q.poll(); telemetry.addData("q", q); telemetry.addData("x", x); telemetry.addData("p", q.peek()); telemetry.addData("n", q.size());');
  assert.deepEqual([q.screen.q, q.screen.x, q.screen.p, q.screen.n], ["[b]", "a", "b", "1"]);
  const d = run('Deque<String> d = new ArrayDeque<>(); d.push("a"); d.push("b"); d.addLast("z"); String t = d.pop(); telemetry.addData("d", d); telemetry.addData("t", t);');
  assert.deepEqual([d.screen.d, d.screen.t], ["[a, z]", "b"]);
  assert.equal(run('Queue<String> q = new LinkedList<>(); telemetry.addData("x", q.poll());').screen.x, "null");
  assert.match(run('Queue<String> q = new LinkedList<>(); q.remove();').error, /NoSuchElementException/);
  assert.match(run('Deque<String> d = new ArrayDeque<>(); d.pop();').error, /NoSuchElementException/);
  assert.match(run('Queue<String> q = new LinkedList<>(); q.push("a");').compile, /cannot find symbol: method push/);
  assert.match(run('Queue<Double> q = new LinkedList<>(); q.add(1);').compile, /int to Double/);
  assert.match(explain({message: "incompatible types: possible lossy conversion from int to Double"}, 2, ["", "plan.add(1);"]), /decimal point, like 1.0/);
});

test("each queue and stack step says something true whatever they type", () => {
  const look = code => { const b = build(queues.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message}; const r = runHeadless(b, {scene: queues.scene, dur: 0.1}); return {...queues.now(r.session, code), ...(r.error ? {error: r.error.message} : {})}; };
  const starts = queues.steps.map(s => s.start), plus = (code, more) => code + more;
  for (const [i, code, want] of [
    [0, plus(starts[0], 'intake.add("green");\n'), true], [0, starts[0], /first one out/], [0, plus(starts[0], 'intake.add("red");\n'), /\[purple, green, purple, red\]/],
    [1, plus(starts[1], "shot = intake.poll();\n"), true], [1, starts[1], /Watch the first purple one leave/], [1, plus(starts[1], "intake.poll();\n"), /Store it in <code>shot/],
    [2, starts[2].replace("shots < 4", "intake.size() > 0"), true], [2, starts[2].replace("shots < 4", "shots < 2"), /still in it/], [2, starts[2], /NoSuchElementException/],
    [3, starts[3].replace('pile.push("green");\n', 'pile.push("green");\npile.push("yellow");\n'), true], [3, starts[3], /other way around/], [3, starts[3].replace('pile.push("green");\n', 'pile.push("green");\npile.push("red");\n'), /Push <code>"yellow"/],
    [4, starts[4].replace("    intake.poll();", "    flip.push(intake.poll());"), true], [4, starts[4].replace("    intake.poll();", "    String ball = intake.poll();\n    flip.push(ball);"), true],
    [4, starts[4], /throws it away/], [4, starts[4].replace("    intake.poll();", "    flip.add(intake.poll());"), /same order they came in/]
  ]) {
    const s = queues.steps[i], now = look(code);
    if (i !== 2 || want === true) assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  assert.deepEqual(queues.steps[4].coach(starts[4]), [8, "Change it to flip.push(intake.poll());"]);
});

test("the plan runs its steps in the order they were added", () => {
  const [s] = plan.steps, add = (code, line) => code.replace("plan.add(-0.5);\n", `plan.add(-0.5);\n${line}\n`), look = code => ({code});
  assert.deepEqual(powers(s.start), [0.5, 0, -0.5, 0, 0]);
  for (const [code, want] of [[add(s.start, "plan.add(1.0);"), true], [s.start, /plan for autonomous|Watch the Driver Station/], [s.start.replace("plan.add(0.5);\n", "plan.add(1.0);\nplan.add(0.5);\n"), /went first/], [add(s.start.replace("plan.add(0.0);", "plan.add(0.3);"), "plan.add(1.0);"), /ones before it changed/]]) {
    const {good, html} = respond(s, look(code));
    if (want === true) assert.ok(good, html); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
});

test("a deadband stops the buzz at the flag, and each mistake gets its own hint", () => {
  const s = presets.steps[1], SET = "    motor1.setPower(power);";
  const band = (cond, where = "before") => s.start.replace(SET, where === "before" ? `    if (${cond}) {\n        power = 0;\n    }\n${SET}` : `${SET}\n    if (${cond}) {\n        power = 0;\n    }`);
  const look = code => { const b = build(presets.wrap(code)); return {code, stick: 0, up: 0, ...(b.ok ? {} : {error: b.errors[0].message})}; };
  assert.ok(wobble(s.start).flips > 4, "it really buzzes before the fix");
  for (const [code, want] of [
    [band("Math.abs(error) < 0.5"), true], [band("Math.abs(error) < 0.2"), true], [band("Math.abs(error) <= 1"), true], [band("0.5 > Math.abs(error)"), true],
    [s.start, /flipping between 0.1 and -0.1/],
    [band("error < 0.5"), /error<\/code> is negative/],
    [band("Math.abs(error) < 3"), /too far to call close enough/],
    [band("Math.abs(error) < 0.5", "after"), /comes after <code>motor1.setPower/],
    [band("Math.abs(error) > 0.5"), /doesn't move at all/]
  ]) {
    const now = look(code);
    assert.equal(now.error, undefined, code);
    const {good, html} = respond(s, now);
    if (want === true) assert.ok(good, `${html}\n${code}`); else { assert.ok(!good, code); assert.match(html, want, code); }
  }
  assert.deepEqual(s.coach(s.start)[1], "Under it, type if (Math.abs(error) < 0.5) {");
  assert.deepEqual(s.coach(s.start.replace(SET, "    if (Math.abs(error) < 0.5) {\n" + SET))[1], "Under it, type power = 0;");
});

test("each search step says something true whatever they type", () => {
  const look = (L, code) => { const b = build(L.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message}; const r = runHeadless(b, {scene: L.scene, dur: 0.3}); return {...L.now(r.session, code), ...(r.error ? {error: r.error.message} : {}), stuck: !r.error && !r.session.host.screen?.length}; };
  const S = search.steps.map(s => s.start), cond = (c, to) => S[1].replace("piles[i] != want", to), other = line => S[3].replace("    } else {\n\n", `    } else {\n${line}\n`);
  for (const [i, code, want] of [
    [0, wanting(S[0], 8), true], [0, S[0], /don't know where it is/], [0, wanting(S[0], 4), /found 4 at <code>piles\[4\]<\/code>, after 5 looks/],
    [1, cond(S[1], "i < piles.length && piles[i] != want"), true], [1, S[1], /Java stops with an error/],
    [1, cond(S[1], "piles[i] != want && i < piles.length"), /checks the left side/], [1, cond(S[1], "i <= piles.length && piles[i] != want"), /<code>&lt;=<\/code> lets/],
    [1, cond(S[1], "i < piles.length"), /doesn't stop when it finds one/], [1, wanting(cond(S[1], "i < piles.length && piles[i] != want"), 9), /Leave <code>want<\/code> at 5/],
    [2, wanting(S[2], 8), true], [2, S[2], /in order/], [2, wanting(S[2], 1), /found 1 in 3 looks/],
    [3, other("        hi = mid - 1;"), true], [3, other("        hi = mid;"), true], [3, S[3], /left the <code>else<\/code> empty/], [3, other("        lo = mid - 1;"), /stuck|wrong pile|crashes/]
  ]) {
    const s = search.steps[i], now = look(search, code);
    const {good, html} = respond(s, now, {stuck: now.stuck});
    if (want === true) assert.ok(good, `${s.title}: ${html}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  assert.deepEqual(search.steps[3].coach(S[3]), [11, "Type hi = mid - 1;"]);
  assert.deepEqual(search.looking({piles: "{1, 2}", mid: "3", lo: "2", hi: "5"}), {at: 3, from: 2, to: 5});
  assert.deepEqual(search.looking({piles: "{1, 2}", i: "4"}), {at: 4, from: 4, to: Infinity});
  for (const [i, n, want, out] of [[0, 1000, true], [0, 64, /64 piles takes 7 looks/], [1, 100, true], [1, 10, /10 piles makes 100 checks/]]) {
    const s = bigo.steps[i], now = look(bigo, s.start.replace("piles = 8", `piles = ${n}`)), {good, html} = respond(s, now);
    if (want === true) assert.ok(good, html); else assert.match(html, want);
  }
});

test("each search tree step says something true whatever they type", () => {
  const look = (L, code) => { const b = build(L.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message, values: {}}; const r = runHeadless(b, {scene: L.scene, dur: 0.1}); return {...L.now(r.session, code), ...(r.error ? {error: r.error.message} : {}), stuck: !r.error && !!L.stuck(r.session, code)}; };
  const S = trees.steps.map(s => s.start), under = (code, after, line) => code.replace(after, `${after}\n    ${line}`), one = line => under(S[0], "top.left = new Pile(3);", line);
  const cond = c => S[2].replace("at.balls != want", c), more = (...l) => l.reduce((c, x) => under(c, "top.add(4);", x), S[3]), yours = r => S[4].replace("} else {\n\n", `} else {\n${r}\n`);
  const FIX = "if (right == null) {\nright = new Pile(n);\n} else {\nright.add(n);\n}", [mixed, lined] = order.steps.map(s => s.start);
  const list = (...n) => { let k = 0; return lined.replace(/(new Pile|top\.add)\(\d+\)/g, (_, w) => `${w}(${n[k++]})`); };
  for (const [L, i, code, want] of [
    [trees, 0, S[0], /smaller goes on the left/], [trees, 0, one("top.right = new Pile(8);"), true], [trees, 0, one("Pile b = new Pile(8);\n    top.right = b;"), true],
    [trees, 0, one("top.right = new Pile(2);"), /2 is smaller than 5/], [trees, 0, one("top.right = new Pile(12);"), /12 is bigger than 5/], [trees, 0, one("top.right = new Pile(5);"), /isn't smaller than 5/],
    [trees, 0, one("top.left = new Pile(8);"), /8 isn't smaller than 5/], [trees, 0, one("Pile b = new Pile(8);"), /isn't in the tree yet/], [trees, 0, one("top.left.right = new Pile(8);"), /isn't in the tree yet|on the left/],
    [trees, 0, one("top.left = top;"), /./],
    [trees, 1, S[1], /This tree has 7 piles/], [trees, 1, wanting(S[1], 9), true], [trees, 1, wanting(S[1], 5), /found 5 in 1 look\./], [trees, 1, wanting(S[1], 7), /no pile with 7/],
    [trees, 2, S[2], /asking <code>null<\/code> for its/], [trees, 2, cond("at != null && at.balls != want"), true], [trees, 2, cond("at.balls != want && at != null"), /checks the left side/],
    [trees, 2, cond("at != null || at.balls != want"), /means "or"/], [trees, 2, cond("at != null"), /can't find the piles that are there/], [trees, 2, wanting(cond("at != null && at.balls != want"), 6), /Leave <code>want<\/code> at 7/],
    [trees, 3, S[3], /That's recursion/], [trees, 3, more("top.add(6);"), true], [trees, 3, more("top.add(6);", "top.add(20);"), true], [trees, 3, more("top.add(7);"), /It put 7 in the right spot/], [trees, 3, more("top.right.left = new Pile(6);"), /let <code>add<\/code> find/],
    [trees, 3, S[3].replace("top.add(4);", "top.add(6);"), /Keep the piles that were there/], [trees, 3, more("top.add(6);").replace("n < balls", "n > balls"), /Leave the <code>add<\/code> method/],
    [trees, 4, S[4], /only wrote the left side/], [trees, 4, yours(FIX), true], [trees, 4, yours("if (right != null) {\nright.add(n);\n} else {\nright = new Pile(n);\n}"), true],
    [trees, 4, yours("right = new Pile(n);"), /replaces the one/], [trees, 4, yours("right.add(n);"), /nothing to call <code>add<\/code> on/], [trees, 4, yours("if (right == null) {\nright = new Pile(n);\n}"), /the rest get lost/],
    [trees, 4, yours(FIX.replaceAll("right", "left")), /use <code>right<\/code> in here/], [trees, 4, yours("if (right != null) {\nright = new Pile(n);\n} else {\nright.add(n);\n}"), /backward|nothing to call/],
    [order, 0, mixed, /all mixed up/], [order, 0, under(mixed, "top.add(1);", "top.add(4);"), true], [order, 0, under(mixed, "top.show();", "top.add(4);"), /after the sign was written/], [order, 0, mixed.replace("    top.show();\n", ""), /sign is empty/],
    [order, 1, lined, /just a line/], [order, 1, list(4, 2, 6, 1, 3, 5, 7), true], [order, 1, list(4, 6, 7, 5, 2, 3, 1), true], [order, 1, list(4, 2, 3, 4, 5, 6, 7), /still needs 1/], [order, 1, list(3, 1, 2, 4, 5, 6, 7), /still 5 piles deep/],
    [order, 1, list(4, 2, 6, 1, 3, 5, 7).replace("want = 7", "want = 4"), /Leave <code>want/]
  ]) {
    const s = L.steps[i], now = look(L, code), {good, html} = respond(s, now, {stuck: now.stuck});
    if (want === true) assert.ok(good, `${s.title}: ${html} ${now.error || ""}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  // the bubble follows what they've typed, whether or not the editor put the } in for them
  const coach = r => trees.steps[4].coach(yours(r));
  assert.deepEqual(trees.steps[4].coach(S[4]), [25, "Type if (right == null) {"]);
  assert.deepEqual(coach("if (right == null) {\n\n}"), [25, "Under this, type right = new Pile(n);"]);
  assert.deepEqual(coach("if (right == null) {\nright = new Pile(n);\n}"), [27, "Change this } to } else {"]);
  assert.deepEqual(coach("if (right == null) {\nright = new Pile(n);\n} else {\n\n}"), [27, "Under this, type right.add(n);"]);
  assert.equal(coach(FIX), null);
  for (const l of [[5, 3, 8, 3, 5], [9, 1, 8, 2, 7]]) { const t = shape(grown(planting(yours(FIX), l)).tree); assert.deepEqual(row(t), [...l].sort((a, b) => a - b)); assert.ok(sorted(t)); }
  assert.equal(depth(shape(look(order, lined).tree)), 7);
  assert.match(explain({message: "NullPointerException: at is null"}, 13, S[2].split("\n")), /no pile there to look at/);
  assert.match(explain({message: "NullPointerException: right is null"}, 26, S[4].split("\n")), /right is null, so there's no pile there yet/);
});

test("each sorting, merge sort and tree step says something true whatever they type", () => {
  const look = (L, code) => { const b = build(L.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message, values: {}}; const r = runHeadless(b, {scene: L.scene, dur: 0.1}); return {...L.now(r.session, code), ...(r.error ? {error: r.error.message} : {}), stuck: !r.error && !!L.stuck(r.session, code)}; };
  const [swap, small, select, mine] = sorting.steps.map(s => s.start), [two, whole, half] = merge.steps.map(s => s.start), [ends, count, height] = treework.steps.map(s => s.start);
  const piles2 = (...l) => `int[] piles = {7, 3};\n${l.join("\n")}\n`, write = text => mine.replace("    }\n\n}", `    }\n${text}\n}`), cond = c => two.replace("left[a] < right[b]", c), right = l => half.replace("sort(lo, mid);\n\n", `sort(lo, mid);\n${l}\n`);
  const SWAP = "int temp = piles[i];\npiles[i] = piles[small];\npiles[small] = temp;", FULL = "b == right.length || a < left.length && left[a] < right[b]", side = t => count.replace("        }\n\n        return", `        }\n${t}\n        return`), more = l => height.replace("top.add(1);", `top.add(1);\n    ${l}`);
  const COUNT = "if (right != null) {\ntotal = total + right.count();\n}";
  for (const [L, i, code, want] of [
    [sorting, 0, swap, /the 7 is gone/], [sorting, 0, piles2("int temp = piles[0];", "piles[0] = piles[1];", "piles[1] = temp;"), true], [sorting, 0, piles2("int temp = piles[1];", "piles[1] = piles[0];", "piles[0] = temp;"), true],
    [sorting, 0, piles2("int temp = piles[0];", "piles[0] = piles[1];", "piles[1] = piles[0];"), /7 is safe in/], [sorting, 0, piles2("piles[0] = piles[1];", "int temp = piles[0];", "piles[1] = temp;"), /has to come first/],
    [sorting, 0, piles2("int temp = piles[1];", "piles[0] = piles[1];", "piles[1] = temp;"), /isn't the one that gets lost/], [sorting, 0, piles2("piles[0] = 3;", "piles[1] = 7;"), /you typed the numbers/], [sorting, 0, "int[] piles = {3, 7};\n", /Leave the piles at 7 and 3/],
    [sorting, 1, small, /find the smallest pile/], [sorting, 1, using(small, [5, 2, 0, 1]), true], [sorting, 1, using(small, [5, 2, 8, 0]), /smallest is 0, at <code>piles\[3\]/], [sorting, 1, using(small, [5, 2, 0, 1]).replace("< piles[small]", "> piles[small]"), /doesn't always find/],
    [sorting, 2, select, /you can sort/], [sorting, 2, using(select, [5, 2, 8, 1, 3]), true], [sorting, 2, using(select, [4, 4, 1]), /in order: 1, 4, 4/], [sorting, 2, using(select, [5, 2, 8, 1, 3]).replace("small = j;", "small = i;"), /doesn't always end up in order/],
    [sorting, 3, mine, /never moves it/], [sorting, 3, write(SWAP), true], [sorting, 3, using(write(SWAP), [9, 1]), true], [sorting, 3, write("int t = piles[small];\npiles[small] = piles[i];\npiles[i] = t;"), true],
    [sorting, 3, write("piles[i] = piles[small];\npiles[small] = piles[i];"), /writes over/], [sorting, 3, write("int temp = piles[small];\npiles[i] = piles[small];\npiles[small] = temp;"), /pile got lost/], [sorting, 3, `${mine}\n// done`, /never moves it/],
    [merge, 0, two, /it crashes/], [merge, 0, cond(FULL), true], [merge, 0, cond("b >= right.length || (a < left.length && left[a] <= right[b])"), true], [merge, 0, cond("left[a] < right[b] && a < left.length"), /checks the left side/],
    [merge, 0, cond("a < left.length && left[a] < right[b]").replace("1, 3, 9", "1, 3, 4"), /right row can run out too/], [merge, 0, cond("b == right.length || left[a] < right[b]"), /left row can run out too/], [merge, 0, cond("a < left.length && left[a] < right[b]"), /but not for 7, 8 and 1, 2, 3/], [merge, 0, cond(FULL).replace("2, 5, 8", "8, 2, 5"), /have to be in order/],
    [merge, 1, whole, /already in order/], [merge, 1, using(whole, [5, 2, 8, 1, 3]), true], [merge, 1, using(whole, [2, 1]), /in order: 1, 2/], [merge, 1, using(whole, [5, 2, 8, 1, 3]).replace("sort(lo, mid);", ""), /doesn't always/],
    [merge, 2, half, /only wrote the first half/], [merge, 2, right("sort(mid + 1, hi);"), true], [merge, 2, using(right("sort(mid + 1, hi);"), [3, 3, 1]), true], [merge, 2, right("sort(mid, hi);"), /same piles forever/], [merge, 2, right("sort(lo, hi);"), /never gets any smaller/],
    [merge, 2, right("sort(lo, mid);"), /missing line is/], [merge, 2, half.replace("merge(lo, mid, hi);\n", "merge(lo, mid, hi);\nsort(mid + 1, hi);\n"), /too late/],
    [sortcost, 0, sortcost.steps[0].start.replace("= 8", "= 100"), true], [sortcost, 0, sortcost.steps[0].start.replace("= 8", "= 10"), /10 piles takes 45 checks/], [sortcost, 1, sortcost.steps[1].start.replace("= 8", "= 100"), true], [sortcost, 1, sortcost.steps[1].start.replace("= 8", "= 16"), /takes about 64/],
    [treework, 0, ends, /find the smallest pile/], [treework, 0, ends.replaceAll("at.left", "at.right"), true], [treework, 0, ends.replace("at.left != null", "at.right != null"), /Change both/], [treework, 0, ends.replace("at = at.left", "at = at.right"), /Change both/],
    [treework, 1, count, /nobody wrote the right side/], [treework, 1, side(COUNT), true], [treework, 1, side("total = total + right.count();"), /can't ask <code>null/], [treework, 1, side("if (right != null) {\ntotal = right.count();\n}"), /replaces the total/],
    [treework, 1, side("if (left != null) {\ntotal = total + left.count();\n}"), /left side twice/], [treework, 1, count.replace("int total = 1", "int total = 3"), /nobody wrote/],
    [treework, 2, height, /3 tall/], [treework, 2, more("top.add(0);"), true], [treework, 2, more("top.add(2);"), true], [treework, 2, more("top.add(9);"), /5 piles, and it's 3 tall/], [treework, 2, more("top.add(0);\n    top.add(-1);"), /5 tall. Take some out/],
    [treework, 2, height.replace("top.height();", "top.height();\n    top.add(0);"), /after it measured/], [treework, 2, more("top.add(0);").replace("+ 1;", "+ 2;"), /doesn't get the right answer/]
  ]) {
    const s = L.steps[i], now = look(L, code), {good, html} = respond(s, now, {stuck: now.stuck});
    if (want === true) assert.ok(good, `${s.title}: ${html} ${now.error || ""}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  const [a, b, c] = SWAP.split("\n"), next = t => sorting.steps[3].coach(write(t))?.[1];
  assert.deepEqual([next(""), next(a), next(`${a}\n${b}`), next(SWAP), next("int t = 1;\npiles[i] = 2;")], [`Type ${a}`, `Under this, type ${b}`, `Under this, type ${c}`, undefined, undefined]);
  const then = t => treework.steps[1].coach(side(t))?.[1];
  assert.deepEqual([then(""), then("if (right != null) {\n\n}"), then("if (right != null) {\ntotal = total + right.count();"), then(COUNT)], ["Type if (right != null) {", "Under this, type total = total + right.count();", "Under this, type }", undefined]);
  // a method that calls itself has its own copy of each variable, so the notes have to use the right one
  const T = side(COUNT), run = runHeadless(build(treework.wrap(T), {trace: true}), {scene: treework.scene, dur: 0.1}), off = treework.wrap("@@").indexOf("@@");
  const events = follow(treework.unshift(run.session.rt.trace, T).filter(e => e.from >= off && e.to <= off + T.length).map(e => ({...e, from: e.from - off, to: e.to - off})), T);
  assert.deepEqual(events.map((e, i) => describe(e, T, e.before || events[i - 1]?.vars)).filter(t => /^total goes/.test(t)), ["total goes from 1 to 2.", "total goes from 1 to 3.", "total goes from 1 to 2.", "total goes from 3 to 5."]);
});

test("each ArrayList step says something true whatever they type", () => {
  const look = (L, code) => { const b = build(L.wrap(code), {trace: true}); if (!b.ok) return {code, error: b.errors[0].message, values: {}}; const r = runHeadless(b, {scene: L.scene, dur: 0.1}); return {...L.now(r.session, code), ...(r.error ? {error: r.error.message} : {}), stuck: !r.error && !!L.stuck?.(r.session, code)}; };
  const [grow, read, turn, out, skip, mine] = lists.steps.map(s => s.start), [near, none] = tags.steps.map(s => s.start);
  const write = t => mine.replace("{\n\n}", `{\n${t}\n}`), back = skip.replace("remove(i);", "remove(i);\n        i--;"), FIX = "if (piles.get(i) > 5) {\npiles.remove(i);\ni--;\n}", fixed = turn.replace("piles.length", "piles.size()").replace("piles[i]", "piles.get(i)"), tag = d => near.replace("seen.add(61.0);\n", `seen.add(61.0);\nseen.add(${d});\n`), first = v => none.replace("seen.get(0)", v);
  for (const [L, i, code, want] of [
    [lists, 0, grow, /It starts out empty/], [lists, 0, `${grow}piles.add(2);\n`, true], [lists, 0, `${grow}piles.add(7);\n`, /a pile of 7. Make it 2/], [lists, 0, `${grow}piles.add(0, 2);\n`, /then a 2 at the end/], [lists, 0, `${grow}piles.add(2);\npiles.add(2);\n`, /\[3, 1, 4, 2, 2\]/],
    [lists, 1, read, /middle pile gets it/], [lists, 1, read.replace("set(0", "set(1"), true], [lists, 1, read.replace("set(0", "set(2"), /last pile/], [lists, 1, read.replace("set(0, 6)", "set(1, 5)"), /should be <code>piles.set\(1, 6\)/], [lists, 1, read.replace("add(1)", "add(6)"), /Leave the <code>add/], [lists, 1, read.replace("piles.set(0, 6);\n", ""), /Keep the <code>piles.set/],
    [lists, 2, turn, /won't even run/], [lists, 2, fixed, true], [lists, 2, fixed.replace("i < piles.size()", "i < 3"), /any of them/], [lists, 2, fixed.replace("piles.get(i)", "i"), /<code>total<\/code> is 3, but the piles add up to 8/], [lists, 2, turn.replace(/for[^]*/, "total = 8;\n"), /Keep the loop/], [lists, 2, turn.replace("piles.length", "piles.size()"), /won't even run/],
    [lists, 3, out, /moves down one/], [lists, 3, out.replace("remove(0)", "remove(2)"), true], [lists, 3, out.replace("remove(0)", "remove(4)"), /which number it is/], [lists, 3, out.replace("remove(0)", "remove(1)"), /pile with 1 balls/], [lists, 3, out.replace("remove(0)", "remove(3)"), /pile with 2 balls/], [lists, 3, out.replace("piles.add(4);\n", ""), /Leave the <code>add/], [lists, 3, out.replace("piles.remove(0);\n", ""), /Keep the <code>piles.remove/],
    [lists, 4, skip, /one is still there/], [lists, 4, back, true], [lists, 4, filling(back, [1, 0, 0, 0]), true], [lists, 4, skip.replace("remove(i);", "remove(i);\n        i = i - 1;"), true], [lists, 4, skip.replace("int i = 0; i < piles.size(); i++", "int i = piles.size() - 1; i >= 0; i--"), true],
    [lists, 4, filling(skip, [3, 0, 4]), /hides the bug/], [lists, 4, skip.replace("piles.remove(i);", "i--;\npiles.remove(i);"), /too early/], [lists, 4, skip.replace("    }\n}", "    }\n    i--;\n}"), /never ends/], [lists, 4, skip.replace("== 0", "== 3"), /it should leave/],
    [lists, 5, mine, /No pile can have more than 5/], [lists, 5, write(FIX), true], [lists, 5, write("if (piles.get(i) > 5) {\npiles.remove(i);\n}"), /still skips one/], [lists, 5, write(FIX.replace("> 5", ">= 5")), /5 is fine/], [lists, 5, write(FIX.replace("> 5", "< 5")), /it should leave/], [lists, 5, write(FIX.replace("i--;\n}", "}\ni--;")), /never ends/],
    [tags, 0, near, /kind of like a QR code/], [tags, 0, tag("18.0"), true], [tags, 0, tag("50.0"), /still 22.5 inches/], [tags, 0, tag("-3.0"), /can't be 0 inches/], [tags, 0, `${near}seen.add(18.0);\n`, /after the loop already looked/], [tags, 0, tag("18.0").replace("< closest", "> closest"), /doesn't always find/],
    [tags, 1, none, /list is empty/], [tags, 1, first("1000"), true], [tags, 1, first("5000.0"), true], [tags, 1, first("100"), /100 is less than 1000/], [tags, 1, first("0"), /never picks one/], [tags, 1, none.replace("<>();\n", "<>();\nseen.add(18.0);\n"), /won't always see one/]
  ]) {
    const s = L.steps[i], now = look(L, code), {good, html} = respond(s, now, {stuck: now.stuck});
    if (want === true) assert.ok(good, `${s.title}: ${html} ${now.error || ""}\n${code}`); else { assert.ok(!good, `${s.title}\n${code}`); assert.match(html, want, `${s.title}\n${code}`); }
  }
  const [a, b, c] = ["if (piles.get(i) > 5) {", "piles.remove(i);", "i--;"], next = t => lists.steps[5].coach(write(t))?.[1];
  assert.deepEqual([next(""), next(a), next(`${a}\n\n}`), next(`${a}\n${b}`), next(`${a}\n${b}\n${c}`), next(FIX)], [`Type ${a}`, `Under this, type ${b}`, `Under this, type ${b}`, `Under this, type ${c}`, "Under this, type }", undefined]);
  // the notes under the code
  const said = (L, code) => { const run = runHeadless(build(L.wrap(code), {trace: true}), {scene: L.scene, dur: 0.1}), off = L.wrap("@@").indexOf("@@"), ev = run.session.rt.trace.filter(e => e.from >= off && e.to <= off + code.length).map(e => ({...e, from: e.from - off, to: e.to - off})); return ev.map((e, i) => describe(e, code, ev[i - 1]?.vars)); };
  assert.deepEqual(said(lists, out).slice(0, 3), ["piles starts out empty.", "piles was empty. Now it has 3 in it.", "This puts 1 at the end, as number 1."]);
  assert.equal(said(lists, out).at(-1), "This takes out number 0, which was 3. Everything after it moves down one.");
  assert.ok(said(lists, read).includes("Number 0 goes from 3 to 6."));
  assert.ok(said(lists, back).includes("0 == 0 is true, so it runs the part inside.") && said(lists, back).some(t => t.startsWith("2 < 2 is false")));
  assert.ok(said(tags, near).includes("22.5 < 40.0 is true, so it runs the part inside."));
  // and the errors
  const err = (L, code) => { const b = build(L.wrap(code), {trace: true}), e = b.ok ? runHeadless(b, {scene: L.scene, dur: 0.1}).error : b.errors[0]; return explain(e, e.line - L.wrap("@@").split("@@")[0].split("\n").length + 1, code.split("\n")); };
  for (const [L, code, want] of [
    [lists, turn, /^Line 7: An ArrayList doesn't have length. Use piles.size\(\)/], [lists, turn.replace("piles.length", "piles.size()"), /^Line 8: \[ \] only works on arrays.*use piles.get\(i\)/], [lists, turn.replace("piles.length", "piles.size"), /size needs \( \) after it/], [lists, `${grow}piles[0] = 2;\n`, /piles.set\(0, ...\)/],
    [lists, grow.replace("Integer", "int"), /can't have int inside.*Use Integer/], [lists, `${grow}piles.add(1.5);\n`, /whole numbers/], [tags, tag("18"), /like 1.0 instead of 1/], [lists, `${grow}piles.set(2);\n`, /set needs two things/], [lists, `${grow}piles.remove();\n`, /remove needs one thing/],
    [lists, out.replace("remove(0)", "remove(4)"), /no number 4 in piles. It has 4 things in it, numbered 0 to 3/], [tags, none, /seen is empty, so there's nothing in it to get/]
  ]) assert.match(err(L, code), want, code);
});

test("a list prints like Java's, and add checks its spot", () => {
  const run = code => { const b = build(kinds.wrap(code)); assert.ok(b.ok, code); const r = runHeadless(b, {scene: kinds.scene, dur: 0.1}); return r.error ? r.error.message : r.session.host.screen.at(-1).v; };
  assert.equal(run('ArrayList<Double> d = new ArrayList<>(); d.add(4.0); d.add(0, 2.5); telemetry.addData("d", d);'), "[2.5, 4.0]");
  assert.equal(run('Queue<Double> q = new LinkedList<>(); q.add(1.0); telemetry.addData("q", q);'), "[1.0]");
  assert.equal(run('ArrayList<Integer> d = new ArrayList<>(); d.add(4); telemetry.addData("d", d);'), "[4]");
  assert.match(run('ArrayList<Integer> d = new ArrayList<>(); d.add(3, 4);'), /IndexOutOfBoundsException/);
});

test("a step that can't run yet has something to show until it does", () => {
  for (const L of [kinds, arrays, queues, lists, tags, search, sorting, merge, trees, treework]) for (const s of L.steps) if (!build(L.wrap(s.start)).ok) assert.ok(s.first && build(L.wrap(s.first)).ok, `${L.id}: ${s.title}`);
});
