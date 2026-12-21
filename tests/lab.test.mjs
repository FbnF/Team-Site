// Code Lab tests. Run with: node --test tests/lab.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {build, runHeadless} from "../lab/js/runner.js";
import {LESSONS, grade} from "../lab/js/lessons.js";

for (const l of LESSONS) {
  test(`lesson ${l.id}: the starter needs work, the solution passes`, () => {
    const s = grade(l, l.solution, build, runHeadless);
    assert.deepEqual(s.compile.errors.map(e => `${e.line}: ${e.message}`), []); assert.deepEqual(s.compile.warnings, []);
    assert.deepEqual(s.results.filter(r => !r.ok).map(r => `${r.name}: ${r.why}`), []);
    const b = grade(l, l.starter, build, runHeadless); assert.ok(b.compile.ok, "starter should compile: " + b.compile.errors.map(e => e.message));
    assert.ok(b.results.some(r => !r.ok), "starter already passes");
  });
}

// ------------------------------------------------------------------ calculator
import {analyze, SHEETS} from "../lab/js/calc-core.js";
const last = (...l) => { const r = analyze(l); return r[r.length - 1]; }, v = (...l) => last(...l).value;
test("calculator arithmetic follows math rules", () => {
  assert.equal(v("2+3*4"), 14); assert.equal(v("-2^2"), -4); assert.equal(v("2^3^2"), 512); assert.equal(v("2^-1"), 0.5); assert.equal(v("8/2/2"), 2); assert.equal(v("2(3+4)"), 14); assert.equal(v("a=3", "2a^2"), 18); assert.equal(v("|3-5|+1"), 3);
  assert.equal(v("2|3-5|"), 4); assert.ok(Math.abs(v("2pi") - 6.2831853) < 1e-6); assert.equal(v("sin(0)"), 0); assert.equal(v("sqrt 16"), 4); assert.equal(v("kP=2", "err=3", "kP err"), 6); assert.equal(v("f(x)=x^2", "f(3)+f(1)"), 10); assert.equal(v("max(1,5,3)"), 5); assert.equal(v("if(2<3,10,20)"), 10); assert.equal(v("1<2<3"), true); assert.equal(v("b=a+1", "a=4", "b"), 5); assert.ok(Math.abs(v("sin(30°)") - 0.5) < 1e-12);
});
test("calculator explains problems", () => {
  for (const [s, re] of [["(2+3", /\) is missing/], ["2+", /missing at the end/], ["2)", /too many/], ["sin", /needs/], ["a=b", null], ["a=a+1", /itself/], ["atan2(1)", /takes 2/], ["3 $ 4", /symbol/]]) { const r = last(s); if (re) assert.match(r.error || "", re, s); else assert.deepEqual(r.missing, ["b"]); }
  assert.match(last("f(x)=f(x)").error, /itself/); assert.equal(last("y = x {0<x<5}").f(6), NaN); assert.equal(last("y = x {0<x<5}").f(3), 3);
});
test("every ready-made sheet works", () => {
  for (const s of SHEETS) for (const it of analyze(s.lines)) { assert.ok(!it.error && !it.missing, `${s.id}: ${it.src}: ${it.error || "missing " + it.missing}`); if ("value" in it && it.kind !== "note") assert.ok(typeof it.value === "boolean" || Number.isFinite(it.value), `${s.id}: ${it.src}`); }
  const L = analyze(SHEETS.find(s => s.id === "launch").lines); const need = L[L.length - 1].value, hit = analyze(SHEETS.find(s => s.id === "launch").lines.map(l => l.startsWith("v =") ? `v = ${need}` : l)); assert.ok(Math.abs(hit.find(i => i.src === "at - tall").value) < 1e-6);
  const p = analyze(SHEETS.find(s => s.id === "profile").lines).filter(i => i.kind === "plot"), T = 60 / 40 + 0.8; assert.ok(Math.abs(p[1].f(T - 1e-9) - 60) < 1e-3);
  const q = analyze(SHEETS.find(s => s.id === "pid").lines).filter(i => i.kind === "plot")[0]; assert.ok(Math.abs(q.f(0)) < 1 && Math.abs(q.f(4) - 3000) < 5);
  assert.ok(Math.abs(analyze(SHEETS.find(s => s.id === "gears").lines)[6].value - 2173.5) < 1);
});

// ------------------------------------------------------------------ compiler, robot and shared data
import {PRESETS, cleanRobot, starterCode, hardware, SANDBOX_SCENES, pack, unpack} from "../lab/js/robot.js";
test("every preset robot gets a starter program that compiles, drives and uses real hardware names", () => {
  for (const p of PRESETS) {
    const r = cleanRobot(p.cfg), c = build(starterCode(r)); assert.ok(c.ok, p.id + ": " + c.errors.map(e => e.message)); assert.deepEqual(c.warnings, [], p.id); const run = runHeadless(c, {scene: SANDBOX_SCENES.open, robot: r, input: [[0.1, {left_stick_y: -1}]], dur: 1}); assert.equal(run.error, null, p.id); assert.ok(run.last.y > 10, p.id); for (const [n, t] of hardware(r)) assert.ok(run.sim.motors[n] || run.sim.servos[n] || run.sim.sensors[n], `${p.id} ${n} ${t}`);
  }
});
test("shared robots are cleaned and links round-trip", () => {
  const r = cleanRobot({name: "<b>x", chassis: {l: 999, w: "abc"}, lift: 5, parts: [{l: -4, color: "javascript:1"}, null, "x"], colors: {body: "red;"}}); assert.equal(r.chassis.l, 18); assert.equal(r.chassis.w, 16); assert.equal(r.parts.length, 3); assert.match(r.parts[0].color, /^#/); assert.match(r.colors.body, /^#/); assert.deepEqual(cleanRobot(null), cleanRobot({})); assert.deepEqual(unpack(pack({c: "héllo ✓"})), {c: "héllo ✓"}); assert.equal(unpack("%%%"), null);
});
const H = "import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;\nimport com.qualcomm.robotcore.eventloop.opmode.TeleOp;\nimport com.qualcomm.robotcore.hardware.DcMotor;\n@TeleOp(name=\"t\") public class T extends LinearOpMode {\n", errs = b => build(H + `public void runOpMode(){ ${b} } }`).errors.map(e => e.message + " " + e.hint).join("|");
test("compile errors read like Android Studio and help", () => {
  assert.match(errs("int x = 0.5;"), /possible lossy conversion from double to int/); assert.match(errs("DcMotor m = null; m.setpower(1);"), /Did you mean 'setPower'/); assert.match(errs("int x = 1 int y;"), /';' expected/); assert.match(errs("if (gamepad1.a = true) {}"), /==/); assert.match(errs("telemetry.addData(“a”, 1);"), /curly quote/); assert.match(errs("String s = \"a\" ; s.foo();"), /cannot find symbol/); assert.match(build(H + "public void runOpMode(){").errors[0].message, /end of file/);
  assert.match(build(H.replace("class T", "class DcMotor") + "public void runOpMode(){} }").errors[0].message, /already defined/); assert.match(build(H.replace("@TeleOp(name=\"t\") ", "") + "public void runOpMode(){} }").errors[0].message, /Driver Station/);
});
const say = (b, extra = "") => { const c = build(H + extra + `public void runOpMode(){ waitForStart(); ${b} telemetry.update(); } }`); assert.ok(c.ok, c.errors.map(e => e.message).join()); const r = runHeadless(c, {scene: {type: "bench"}, dur: 1}); assert.equal(r.error, null, r.error?.message); return r.last.tele.map(i => i.v).join(" "); };
test("Java semantics match the real language", () => {
  assert.equal(say('int a=7,b=2; telemetry.addLine(""+a/b+" "+a/2.0+" "+(a%b)+" "+(-7/2)+" "+(int)-3.9+" "+(char)\'x\');'), "3 3.5 1 -3 -3 x"); assert.equal(say("int m=2147483647; m++; telemetry.addData(\"m\",m);"), "-2147483648"); assert.equal(say("int i=5; i+=1.7; int j=i++ + ++i; telemetry.addData(\"m\",i+\",\"+j);"), "8,14"); assert.equal(say("double d=1; float f=0.1f; long n=3; telemetry.addData(\"m\",d+\" \"+f+\" \"+n+\" \"+1.0E-4+\" \"+1e7);"), "1.0 0.1 3 1.0E-4 1.0E7");
  assert.equal(say("int[] a={3,1,2}; a[0]++; a[a.length-1]*=4; int s=0; for(int x:a){ if(x==1) continue; s+=x; } telemetry.addData(\"m\",s);"), "12"); assert.equal(say("int n=0; switch(2){ case 1: n+=1; case 2: n+=2; case 3: n+=3; break; default: n+=9; } telemetry.addData(\"m\",n);"), "5"); assert.equal(say("Dog d=new Dog(2); Animal a=d; telemetry.addData(\"m\",a.legs()+a.twice()+\" \"+d.n);", "class Animal { int n; Animal(int k){n=k;} int legs(){return 4;} int twice(){return legs()*2;} } class Dog extends Animal { Dog(int k){ super(k+1);} @Override int legs(){return 5;} }"), "15 3"); assert.equal(say("telemetry.addData(\"m\",\"%d %.1f %s %5.2f|\",3,2.55,\"hi\",1.0);"), "3 2.5 hi  1.00|".replace("2.5", (2.55).toFixed(1)));
  assert.equal(say("java.util.ArrayList<Integer> q=null; telemetry.addLine(\"ok\");".replace("java.util.", "")), "ok"); assert.equal(say("ArrayList<Double> q=new ArrayList<>(); q.add(1.5); q.add(2.5); double t=0; for(double x:q) t+=x; telemetry.addData(\"m\",t+\" \"+q.size());"), "4.0 2");
});
test("runaway code can't hang the page", () => {
  const t = Date.now(); for (const b of ["while(true){}", "for(;;){}", "f();"]) { const c = build(H + `int f(){ return f(); } public void runOpMode(){ waitForStart(); ${b} } }`); const r = runHeadless(c, {scene: {type: "bench"}, dur: 2}); if (b === "f();") assert.match(r.error.message, /StackOverflow/); } assert.ok(Date.now() - t < 5000);
});
test("a launcher can score, and a claw can carry a piece", () => {
  const r = cleanRobot(PRESETS.find(p => p.id === "stinger").cfg), src = starterCode(r); let best = 0; for (let v = 1000; v <= 2800; v += 50) { const s = runHeadless(build(src.replace("setVelocity(2000)", `setVelocity(${v})`)), {robot: r, scene: {type: "field", start: [0, -10, 90], pieces: [[0, 2, "purple"]], goals: [{x: 0, y: 58, r: 11, h: 26}]}, input: [[0, {a: true, left_stick_y: -0.3}], [0.8, {left_stick_y: 0}], [3, {y: true}]], dur: 5}); best = Math.max(best, s.sim.score); } assert.equal(best, 1);
  const lab = cleanRobot({intake: {on: false}}), c = runHeadless(build(starterCode(lab)), {robot: lab, scene: {type: "field", start: [0, 0, 0], pieces: [[13, 0, "green"]]}, input: [[0.2, {x: true}], [0.9, {x: false, right_bumper: true}]], dur: 2.5}); assert.equal(c.error, null); assert.ok(c.sim.clawHeld && c.sim.clawHeld.z > 12, "carried to " + c.sim.pieces[0].z);
});
