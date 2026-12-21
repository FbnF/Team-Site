import test from "node:test";
import assert from "node:assert/strict";
import {follow, using, nameOf, rowOf, names} from "../lab/js/suggest.js";
import motor from "../lab/js/parts/motor.js";
import servo from "../lab/js/parts/servo.js";
import color from "../lab/js/parts/color.js";
import distance from "../lab/js/parts/distance.js";
import limelight from "../lab/js/parts/limelight.js";
import webcam from "../lab/js/parts/webcam.js";
import drivetrain from "../lab/js/parts/drivetrain.js";
import gripper from "../lab/js/parts/gripper.js";
import shooter from "../lab/js/parts/shooter.js";
import {build, Session} from "../lab/js/runner.js";
import {Sim} from "../lab/js/sim.js";
import {createWorld, defaultConfig, hardware} from "../lab/js/world.js";

const {lines: LINES, skeleton: SKELETON} = motor;
const CODE = SKELETON.replace("LinearOpMode {\n", "LinearOpMode {\n    DcMotor my_Frontmotor;");
const at = before => names(CODE, before).items.map(x => x.name);

test("follows a line as it's typed, whatever the spacing", () => {
  const f = follow(LINES.declare, "    DcMo");
  assert.deepEqual([f.parts.length, f.fill, f.done], [1, "tor ", false]);
  assert.ok(follow(LINES.loop, "while(opModeIsActive()){").done);
  assert.ok(follow(LINES.pressed, "if(gamepad1.a){").done, "== true is optional");
  assert.ok(follow(LINES.pressed, "if (gamepad1.a == true) {").done);
  assert.ok(!follow(LINES.wait, "waitForStart()").done);
  // spaces that matter get pointed out right away, not once the line is finished
  const gap = (l, t) => follow(l, t).gap;
  assert.equal(gap(LINES.declare, "DcMotor Test Motor"), "A name can't have a space in it. Try TestMotor.");
  assert.equal(gap(LINES.declare, "DcMotorarm"), "DcMotor needs a space after it.");
  assert.equal(gap(LINES.wait, "wait For"), "waitFor is one word, with no space in it.");
  assert.equal(gap(LINES.get, "my_Frontmotor = hardware Map"), "hardwareMap is one word, with no space in it.");
  for (const l of [...Object.values(LINES), ...Object.values(servo.lines), ...Object.values(color.lines), ...Object.values(distance.lines), ...Object.values(limelight.lines), ...Object.values(webcam.lines)]) for (let n = 1; n <= l.code.length; n++) assert.equal(gap(l, l.code.slice(0, n)), "", l.code.slice(0, n));
  assert.ok(!follow(LINES.wait, "wait ForStart();").done);
});

test("numbers can be anything, and wrong capitals get noticed", () => {
  for (const n of ["0.8", "-1", ".25"]) assert.ok(follow(LINES.power, `my_Frontmotor.setPower(${n});`).done, n);
  assert.equal(follow(LINES.wait, "waitforstart").caps, "waitForStart()");
  assert.ok(!follow(LINES.wait, "banana").on);
});

test("the guide uses whatever name they gave the motor", () => {
  const name = nameOf("  DcMotor armMotor;", "DcMotor", motor.varName);
  assert.equal(using(LINES.power, motor.varName, name).code, "armMotor.setPower(0.5);");
  assert.equal(rowOf(["", "  armMotor.setPower(0.5);"], using(LINES.power, motor.varName, name)), 1);
});

test("every line of the guide matches itself, and every step knows where its line goes", () => {
  for (const {lines, steps} of [motor, servo, color, distance, limelight, webcam, drivetrain, gripper, shooter]) {
  for (const [k, l] of Object.entries(lines)) assert.ok(follow(l, l.code).done, k);
  for (const s of steps.filter(s => s.lines)) assert.ok(s.after || s.before, s.title);
  }
});

test("the finished program compiles", () => {
  const L = LINES, body = [L.get, L.flip, L.wait, L.loop, L.pressed, L.power].map(l => l.code).join("\n") + `\n}\n${L.otherwise.code}\n${L.stop.code}\n}\n${L.stick.code}\n${L.drive.code}\n}`;
  assert.ok(build(CODE.replace("runOpMode() {\n", "runOpMode() {\n" + body)).ok);
});

test("lists the real names for each thing", () => {
  assert.ok(at("my_Frontmotor.").includes("setPower") && at("my_Frontmotor.").includes("setZeroPowerBehavior"));
  assert.deepEqual(at("gamepad1.left_st"), ["left_stick_button", "left_stick_x", "left_stick_y"]);
  assert.deepEqual(at("DcMotor.Direction."), ["FORWARD", "REVERSE"]);
  assert.match(names(CODE, "if(gamepad1.a.ispr").note, /already true or false/);
});

// A mat with stand-in parts (no drawing), wired up the way the guides ask, and the same world the page uses.
function mat(guide, parts) {
  const items = new Map(), wiring = {battery: "power"};
  for (const p of parts) {
    items.set(p.id, {plugs: {plug: {}}, update() {}, ...p});
    if (p.at) wiring[p.id + ".plug"] = p.at;
  }
  const config = defaultConfig(guide.config), world = createWorld({items, wiring, live: () => wiring.battery === "power"}, config);
  return {items, wiring, world, config, session: p => new Session(p, {type: "bench", hw: hardware(config)})};
}
const run = (world, s, ms, also = () => {}) => { for (let i = 0; i < ms / 5; i++) { also(); world.tick(0.005, s, () => s.step()); } };

// a servo on port 0 in the given mode, and a way to run the page's servo for a while
function drive(src, mode) {
  const p = build(src);
  assert.ok(p.ok, JSON.stringify(p.errors));
  const {world, items, session} = mat(servo, [{id: "servo1", kind: "servo", at: "s0", state: {mode, pos: 0.3, target: 0.3, angle: 0, speed: 0, signal: null}}]);
  const s = session(p);
  const go = (ms, a = false) => { s.host.gamepad1.a = a; run(world, s, ms); return items.get("servo1").state; };
  return {s, run: go};
}
const L = servo.lines, rows = (...l) => l.map(x => x.code).join("\n");
const toggle = (a, b, c) => servo.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n" + a.code).replace("runOpMode() {\n", "runOpMode() {\n" +
  rows(b, c, L.wait, L.lastA, L.toggle, L.loop, L.once, L.flip) + "\n}\n" + rows(L.save, L.open, a === L.declare ? L.move : L.spin) + "\n}\n" + rows(L.otherwise, c) + "\n}\n}");

test("the servo program compiles, and one press toggles it once", () => {
  const {s, run} = drive(toggle(L.declare, L.get, L.start), "S");
  assert.equal(run(1000).pos, 0);
  s.start();
  const at = [];
  for (let i = 0; i < 3; i++) { run(200, true); at.push(run(1000).pos); }
  assert.deepEqual(at.map(x => Math.round(x)), [1, 0, 1]);
});

test("a continuous servo spins with setPosition, and CRServo's setPower starts and stops it", () => {
  let {s, run} = drive(toggle(L.declare, L.get, L.start), "C");
  assert.equal(run(500).speed, -1);                          // setPosition(0) is full speed one way
  s.start();
  run(200, true);
  assert.equal(run(500).speed, 1);
  ({s, run} = drive(toggle(L.crDeclare, L.crGet, L.halt), "C"));
  s.start();
  assert.equal(run(500).speed, 0);
  run(200, true);
  assert.equal(run(500).speed, 1);
  run(200, true);
  assert.equal(run(500).speed, 0);
});

test("the color sensor program reads what's in front of it and guesses", () => {
  const C = color.lines, rows = (...l) => l.map(x => "        " + x.code).join("\n");
  const src = color.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n    " + C.declare.code).replace("runOpMode() {\n", "runOpMode() {\n" +
    rows(C.get, C.wait, C.loop, C.read, C.guess, C.ifGreen, C.isGreen) + "\n}\n" + rows(C.ifBlue, C.isBlue) + "\n}\n" + rows(C.red, C.green, C.blue, C.alpha, C.showGuess, C.update) + "\n}\n");
  const p = build(src);
  assert.ok(p.ok, JSON.stringify(p.errors));
  let sees = null;
  const {world, wiring, session} = mat(color, [{id: "color1", kind: "color", at: "i0", sees: () => sees}]);
  const s = session(p);
  s.start();
  const guess = (what, ms = 300) => { sees = what; run(world, s, ms); return s.host.screen.find(i => i.k === "Guess")?.v; };
  assert.equal(guess(null), "Unknown");
  assert.equal(guess({color: "green", d: 3}), "Green");
  assert.equal(guess({color: "blue", d: 3}), "Blue");
  assert.equal(guess({color: "red", d: 3}), "Unknown");
  assert.equal(guess({color: "green", d: 70}), "Unknown");       // too far away to be sure
  wiring["color1.plug"] = "i2";
  assert.equal(guess({color: "green", d: 3}), "Unknown");        // the code reads port 0
});

test("the distance program from the doc turns the motor on when something is close", () => {
  const D = distance.lines, rows = (...l) => l.map(x => "        " + x.code).join("\n");
  const src = distance.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n" + rows(D.declare, D.motor, D.number)).replace("runOpMode() {\n", "runOpMode() {\n" +
    rows(D.get, D.getMotor, D.wait, D.loop, D.read, D.show, D.close, D.go) + "\n}\n" + rows(D.otherwise, D.stop) + "\n}\n" + rows(D.update) + "\n}\n");
  const p = build(src);
  assert.ok(p.ok, JSON.stringify(p.errors));
  let mm = null;
  const {world, items, session} = mat(distance, [
    {id: "distance1", kind: "distance", at: "i0", sees: () => mm === null ? null : {d: mm}},
    {id: "motor1", kind: "motor", at: "m0", polarity: () => 1, state: {turns: 0, vel: 0}}
  ]);
  const s = session(p), m = world.simMotor(s, 0);
  s.start();
  const at = (what, ms = 600) => { mm = what; run(world, s, ms); return {cm: s.host.screen[0]?.v, rpm: items.get("motor1").state.vel / 537.7 * 60}; };
  assert.equal(at(null).cm, "819.0");
  assert.ok(Math.abs(at(null).rpm) < 1);
  const near = at(60);
  assert.ok(Math.abs(+near.cm - 6) < 0.2, near.cm);
  assert.ok(near.rpm > 140, near.rpm);
  const far = at(150, 4500);
  assert.equal(m.power, 0);
  assert.ok(Math.abs(far.rpm) < 5, far.rpm);                  // it coasts to a stop
});

test("two of the same sensor read separately, by the names the configuration gives their ports", () => {
  const p = build(color.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n    DistanceSensor a; DistanceSensor b;\n").replace("runOpMode() {\n", `runOpMode() {
        a = hardwareMap.get(DistanceSensor.class, "distance");
        b = hardwareMap.get(DistanceSensor.class, "distance1");
        waitForStart();
        while (opModeIsActive()) { telemetry.addData("a", a.getDistance(DistanceUnit.CM)); telemetry.addData("b", b.getDistance(DistanceUnit.CM)); telemetry.update(); }
`).replace("import com.qualcomm.robotcore.hardware.NormalizedColorSensor;", "import com.qualcomm.robotcore.hardware.DistanceSensor;\nimport org.firstinspires.ftc.robotcore.external.navigation.DistanceUnit;"));
  assert.ok(p.ok, JSON.stringify(p.errors));
  const {world, items, session} = mat({config: {}}, [
    {id: "distance1", kind: "distance", at: "i0", sees: () => ({d: 100})},
    {id: "distance2", kind: "distance", at: "i3", sees: () => ({d: 300})}
  ]);
  for (const it of items.values()) world.autoName(it);
  assert.deepEqual(world.config.i2c.map(d => d.name), ["distance", "", "", "distance1"]);
  const s = session(p);
  s.start();
  run(world, s, 300);
  const v = k => Math.round(+s.host.screen.find(i => i.k === k).v);
  assert.deepEqual([v("a"), v("b")], [10, 30]);
});

test("the Limelight program shows tx and ta for the pipeline's color, and No Targets otherwise", () => {
  const K = limelight.lines, rows = (...l) => l.map(x => "        " + x.code).join("\n");
  const src = (pipe = 0) => limelight.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n    " + K.declare.code).replace("runOpMode() {\n", "runOpMode() {\n" +
    rows(K.get, K.pipeline, K.start, K.wait, K.loop, K.result, K.valid, K.tx, K.ta) + "\n}\n" + rows(K.otherwise, K.none) + "\n}\n" + rows(K.update) + "\n}\n").replace("pipelineSwitch(0)", `pipelineSwitch(${pipe})`);
  const at = (x, z) => ({position: {x, y: 0, z}});
  const run1 = (pipe, blocks, start = true) => {
    const p = build(src(pipe));
    assert.ok(p.ok, JSON.stringify(p.errors));
    const {world, session} = mat(limelight, [{id: "limelight1", kind: "limelight", at: "u3", body: at(-120, 88)},
      ...blocks.map(([color, x, z], i) => ({id: "block" + i, kind: "block:" + color, color, body: at(x, z), plugs: undefined}))]);
    const s = session(p);
    s.start();
    run(world, s, 300);
    return Object.fromEntries(s.host.screen.map(i => [i.k, i.v]));
  };
  const right = run1(0, [["orange", -100, 10]]), left = run1(0, [["orange", -140, 10]]);
  assert.ok(+right.tx > 10 && +left.tx < -10, JSON.stringify([right, left]));
  assert.ok(+run1(0, [["orange", -120, 40]]).ta > +run1(0, [["orange", -120, -60]]).ta, "closer fills more of the picture");
  assert.equal(run1(0, [["orange", 20, 60]]).Limelight, "No Targets");                       // off to the side
  assert.equal(run1(1, [["orange", -120, 10]]).Limelight, "No Targets");                     // pipeline 1 looks for blue
  assert.ok(Math.abs(+run1(1, [["orange", -120, 10], ["blue", -110, 10]]).tx - 7.6) < 1);
});

test("the webcam program counts AprilTags and shows x and y for each, like ftcPose", () => {
  const K = webcam.lines, rows = (...l) => l.map(x => "        " + x.code).join("\n");
  const src = webcam.skeleton.replace("runOpMode() {\n", "runOpMode() {\n" +
    rows(K.finder, K.portal, K.wait, K.loop, K.list, K.count, K.each, K.pose, K.x, K.y) + "\n}\n}\n" + rows(K.update) + "\n}\n");
  const p = build(src);
  assert.ok(p.ok, JSON.stringify(p.errors));
  const at = (x, z) => ({position: {x, y: 0, z}});
  const run1 = (tags, port = "u3") => {
    const {world, session} = mat(webcam, [{id: "webcam1", kind: "webcam", at: port, body: at(-100, 62)},
      ...tags.map(([x, z], i) => ({id: "apriltag" + i, kind: "apriltag", body: at(x, z), tag: {size: 40, y: 31}}))]);
    const s = session(p);
    s.start();
    run(world, s, 300);
    return s.host.screen.map(i => `${i.k} : ${i.v}`);
  };
  const one = run1([[-80, -100]]);
  assert.equal(one[0], "Tags : 1");
  const x = +one[1].split(" : ")[1], y = +one[2].split(" : ")[1];
  assert.ok(Math.abs(x - 28 / 25.4) < 0.1 && Math.abs(y - 148.6 / 25.4) < 0.1, one.join(", "));
  assert.ok(+run1([[-130, -100]])[1].split(" : ")[1] < 0, "left is negative");
  assert.equal(run1([[40, -20]])[0], "Tags : 0");                        // off to the side
  assert.equal(run1([[-108, 30]])[0], "Tags : 0");                       // too close to fit in the picture
  const two = run1([[-140, -100], [-60, -100]]);
  assert.deepEqual(two.map(l => l.split(" : ")[0]), ["Tags", "x", "y", "x", "y"]);
  assert.equal(two[0], "Tags : 2");
  assert.equal(run1([[-80, -100]], "u2")[0], "Tags : 1");               // a USB camera is found by serial number, so 2.0 works too
});

// the drivetrain guide's program, with or without the lines that turn the left motors around
function mecanum(flip) {
  const D = drivetrain.lines, rows = (...l) => l.map(x => x.code).join("\n");
  return drivetrain.skeleton.replace("LinearOpMode {\n", "LinearOpMode {\n" + rows(D.fl, D.bl, D.fr, D.br)).replace("runOpMode() {\n", "runOpMode() {\n" +
    rows(D.getFl, D.getBl, D.getFr, D.getBr, ...(flip ? [D.flipFl, D.flipBl] : []), D.wait, D.loop, D.y, D.x, D.rx, D.denominator, D.setFl, D.setBl, D.setFr, D.setBr) + "\n}\n");
}
// four motors in the corners of a frame around the middle (40, -35), shafts pointing out, a wheel on each
function robot(src, sticks, slants = {frontLeft: "left", backRight: "left", frontRight: "right", backLeft: "right"}) {
  const p = build(src);
  assert.ok(p.ok, JSON.stringify(p.errors));
  const at = {frontLeft: [-104, -155, Math.PI, "m0"], backLeft: [-104, 85, Math.PI, "m1"], frontRight: [184, -155, 0, "m2"], backRight: [184, 85, 0, "m3"]};
  const items = new Map(), wiring = {battery: "power"}, pose = {x: 0, z: 0, turn: 0};
  for (const [corner, [x, z, r, port]] of Object.entries(at)) {
    const body = {position: {x, z}, rotation: {y: r}}, out = Math.cos(r) > 0 ? 69 : -69;
    items.set(corner, {id: corner, kind: "drivemotor", body, plugs: {plug: {}}, update() {}, state: {turns: 0, vel: 0}, polarity: () => 1});
    items.set(corner + "W", {id: corner + "W", kind: "mecanum:" + slants[corner], on: corner, body: {position: {x: x + out, z}, rotation: {y: r}}, update() {},
      wheel: {size: 104, width: 38, grip: "mecanum", slant: slants[corner] === "left" ? 1 : -1}, state: {turns: 0}});
    wiring[corner + ".plug"] = port;
  }
  const config = defaultConfig(drivetrain.config);
  const world = createWorld({items, wiring, robot: true, live: () => true, move(dx, dz, t) { pose.x += dx; pose.z += dz; pose.turn += t; }}, config);
  const s = new Session(p, {type: "bench", hw: hardware(config)});
  s.start();
  run(world, s, 2000, () => Object.assign(s.host.gamepad1, {left_stick_x: 0, left_stick_y: 0, right_stick_x: 0, ...sticks}));
  return pose;
}

test("mecanum drive: spins until the left motors are reversed, then goes forward, slides right and turns", () => {
  const near = v => Math.abs(v) < 5;
  const spun = robot(mecanum(false), {left_stick_y: -1});
  assert.ok(near(spun.x) && Math.abs(spun.turn) > 3, JSON.stringify(spun));
  const ahead = robot(mecanum(true), {left_stick_y: -1});
  assert.ok(ahead.z < -2000 && near(ahead.x) && Math.abs(ahead.turn) < 0.01, JSON.stringify(ahead));   // forward is -z
  const right = robot(mecanum(true), {left_stick_x: 1});
  assert.ok(right.x > 1000 && near(right.z) && Math.abs(right.turn) < 0.01, JSON.stringify(right));
  const turn = robot(mecanum(true), {right_stick_x: 1});
  assert.ok(turn.turn < -3 && near(turn.x) && near(turn.z), JSON.stringify(turn));                        // right stick right: turns right
  const noX = robot(mecanum(true), {left_stick_x: 1}, {frontLeft: "left", backRight: "left", frontRight: "left", backLeft: "left"});
  assert.ok(noX.x < 300 || Math.abs(noX.turn) > 0.5, JSON.stringify(noX));                               // without the X it can't slide
});

test("claw: a finger on a servo hub swings until it hits the block, and holds it if something is on the other side", () => {
  const body = (x, z, r = 0, y = 0) => ({position: {x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; }}, rotation: {y: r}});
  const run = ({block = true, back = true} = {}) => {
    const items = new Map();
    const add = i => items.set(i.id, i);
    add({id: "servo1", kind: "servo", body: body(0, 0), state: {mode: "S", pos: 0.5, target: 0.5, angle: 0}});
    add({id: "servohub1", kind: "servohub", hub: true, on: "servo1", body: body(0, 0)});
    add({id: "beam1", kind: "beam:9", holes: 9, length: 72, on: "servohub1", hole: -32, rel: 0, body: body(0, 0)});   // its end hole on the hub
    if (block) add({id: "tallblock1", kind: "tallblock", body: body(-40, 40)});
    if (back) add({id: "beam2", kind: "beam:9", holes: 9, length: 72, on: null, body: body(-60, 40, Math.PI / 2)});   // just past the block
    const bench = {items, wiring: {"servo1.plug": "s0"}, live: () => true, robot: false};
    const world = createWorld(bench, defaultConfig({servo: {0: "claw"}}));
    const session = {state: "running", sim: {motors: {}, servos: {claw: {sent: true, target: 1}}}};
    for (let i = 0; i < 120; i++) world.tick(1 / 60, session);
    return {s: items.get("servo1").state, grip: world.grip(), finger: items.get("beam1").body};
  };
  const held = run();
  assert.ok(held.s.pos < 0.75 && held.s.pushing && held.grip.held, JSON.stringify([held.s, held.grip]));
  const alone = run({back: false});
  assert.ok(alone.s.pushing && alone.grip.touching === 1 && !alone.grip.held, JSON.stringify(alone.grip));
  const empty = run({block: false, back: false});
  assert.ok(Math.abs(empty.s.pos - 1) < 1e-9 && !empty.s.pushing, JSON.stringify(empty.s));
  // 0.5 to 1 is 135 degrees: from pointing at +z round past -x, so its middle ends up 32 mm out toward -x, -z
  const k = 32 / Math.SQRT2;
  assert.ok(Math.abs(empty.finger.position.x + k) < 0.5 && Math.abs(empty.finger.position.z + k) < 0.5, JSON.stringify(empty.finger.position));
});

test("shooter: a ball squeezed between the wheel and a block leaves at half the edge speed, and the flywheel loses less", () => {
  const body = (x, z, y = 0) => ({visible: true, position: {x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; }}, rotation: {y: 0}});
  const run = ({wall = true, heavy = false, second = 0} = {}) => {
    const items = new Map(), add = i => items.set(i.id, i);
    const motor = (id, z) => add({id, kind: "flymotor", tpr: 28, polarity: () => 1, plugs: {plug: {}}, body: body(-100, z), state: {turns: 0, vel: 0}});
    motor("flymotor1", 0);
    add({id: "hogback1", kind: "hogback", radius: 48, on: "flymotor1", body: body(-100, 0)});
    if (heavy) add({id: "flywheel1", kind: "flywheel", radius: 41, on: "hogback1", body: body(-100, 0)});
    if (wall) add({id: "tallblock1", kind: "tallblock", body: body(-100, 125)});            // its near side is 110 from the wheel's middle
    if (second) { motor("flymotor2", 160); add({id: "hogback2", kind: "hogback", radius: 48, on: "flymotor2", body: body(-100, 160)}); }
    const bench = {items, wiring: {"flymotor1.plug": "m0", "flymotor2.plug": "m1"}, live: () => true, robot: false};
    const world = createWorld(bench, defaultConfig({motor: {0: "a", 1: "b"}}));
    const sim = new Sim({type: "bench", hw: [{name: "a", type: "motor"}, {name: "b", type: "motor"}]}), session = {state: "running", sim};
    sim.motors.a.velTarget = 1400;
    if (second) sim.motors.b.velTarget = 1400 * second;
    let t = 0;
    const tick = () => world.tick(1 / 60, session, () => sim.step(1 / 60));
    while (items.get("flymotor1").state.vel < 1400 * 0.95 && t < 20) { tick(); t += 1 / 60; }
    for (let i = 0; i < 600; i++) tick();
    add({id: "ball1", kind: "ball", home: [0, 0], body: body(-100, 80), state: {vx: 0, vz: 0, away: 0}});
    tick();
    return {t, shot: world.shot, missed: world.missed};
  };
  const one = run(), steel = run({heavy: true});
  assert.ok(Math.abs(one.shot.speed - Math.PI * 0.096 * 50 / 2) < 0.1, JSON.stringify(one));              // 3000 RPM is 50 turns a second
  assert.ok(steel.shot.after > one.shot.after + 200 && one.shot.after < 2700 && steel.t > one.t * 1.5, JSON.stringify([one, steel]));
  const none = run({wall: false});
  assert.ok(!none.shot && none.missed === "loose", JSON.stringify(none));
  const same = run({wall: false, second: 1}), across = run({wall: false, second: -1});
  assert.ok(!same.shot && same.missed === "cancel", JSON.stringify(same));                                // both turning the same way
  assert.ok(across.shot.wheels === 2 && Math.abs(across.shot.speed - 2 * one.shot.speed) < 0.2, JSON.stringify(across));
});
