// The robot a visitor designs: defaults, presets, cleaning of saved/shared data, and starter code for it.
import {DEFAULT_ROBOT} from "./sim.js";
import {op} from "./lessons.js";

const KEY = "fbnf-lab-robot", num = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== "" ? Math.max(a, Math.min(b, +v)) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
/** Force any object (saved, imported or from a link) into a valid robot. */
export function cleanRobot(r = {}) {
  const D = DEFAULT_ROBOT, o = v => (v && typeof v === "object" ? v : {}); r = o(r); const ch = o(r.chassis), wh = o(r.wheel), li = o(r.lift), ar = o(r.arm), fl = o(r.flywheel), co = o(r.colors), se = o(r.sensors);
  return {
    name: String(r.name ?? D.name).slice(0, 30) || D.name, chassis: {l: num(ch.l, 10, 18, 16), w: num(ch.w, 10, 18, 16), h: num(ch.h, 2, 6, 3)}, wheel: {type: wh.type === "tank" ? "tank" : "mecanum", dia: num(wh.dia, 2.5, 5, 3.78), rpm: num(wh.rpm, 100, 500, 312)},
    lift: {on: li.on ?? D.lift.on ? true : false, height: num(li.height, 8, 40, 24)}, arm: {on: !!ar.on, length: num(ar.length, 6, 20, 12)}, claw: {on: o(r.claw).on ?? true ? true : false}, intake: {on: o(r.intake).on ?? true ? true : false},
    flywheel: {on: !!fl.on, angle: num(fl.angle, 20, 75, 50)}, sensors: {distance: se.distance !== false, color: se.color !== false}, colors: {body: hex(co.body, D.colors.body), accent: hex(co.accent, D.colors.accent)},
    parts: (Array.isArray(r.parts) ? r.parts : []).slice(0, 30).map(o).map(p => ({shape: p.shape === "cyl" ? "cyl" : "box", l: num(p.l, 0.25, 18, 3), w: num(p.w, 0.25, 18, 3), h: num(p.h, 0.25, 18, 3), x: num(p.x, -15, 15, 0), y: num(p.y, -15, 15, 0), z: num(p.z, 0, 24, 6), color: hex(p.color, "#f2c230")}))
  };
}
export const PRESETS = [
  {id: "lab", name: "Lab Bot", note: "Mecanum, lift, claw and intake", cfg: {}},
  {id: "stinger", name: "Stinger style", note: "Roller intake and a flywheel, like our 2026/27 robot", cfg: {name: "Stinger style", chassis: {l: 17, w: 17, h: 3}, lift: {on: false}, claw: {on: false}, intake: {on: true}, flywheel: {on: true, angle: 48}, colors: {body: "#203fae", accent: "#f2c230"}, parts: [{shape: "box", l: 14, w: 0.5, h: 5, x: 0, y: 7.5, z: 7, color: "#e4e1d8"}, {shape: "box", l: 14, w: 0.5, h: 5, x: 0, y: -7.5, z: 7, color: "#e4e1d8"}]}},
  {id: "reacher", name: "Long Arm", note: "Arm and claw on a lift, for placing high up", cfg: {name: "Long Arm", lift: {on: true, height: 30}, arm: {on: true, length: 14}, claw: {on: true}, intake: {on: false}, colors: {body: "#7c2d12", accent: "#fb923c"}}},
  {id: "push", name: "Push Bot", note: "Four tank wheels and nothing to break", cfg: {name: "Push Bot", chassis: {l: 14, w: 15, h: 4}, wheel: {type: "tank", dia: 3.78, rpm: 223}, lift: {on: false}, claw: {on: false}, intake: {on: false}, colors: {body: "#334155", accent: "#ef4444"}, parts: [{shape: "box", l: 0.5, w: 16, h: 5, x: 7.5, y: 0, z: 3.5, color: "#ef4444"}]}}
];
export function loadRobot() { try { return cleanRobot(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return cleanRobot({}); } }
export function saveRobot(r) { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ } }

/** Hardware names the code can ask for. */
export function hardware(r) {
  const h = ["leftFrontMotor", "leftRearMotor", "rightFrontMotor", "rightRearMotor"].map(n => [n, "DcMotor", "Drive wheel"]);
  if (r.lift.on) h.push(["liftMotor", "DcMotor", `0 to 3000 ticks, up to ${r.lift.height} in`]); if (r.arm.on) h.push(["armMotor", "DcMotor", "0 is level, 672 ticks points straight up"]); if (r.claw.on) h.push(["clawServo", "Servo", "0 open, 1 closed"]);
  if (r.intake.on) h.push(["intakeMotor", "DcMotor", "+ pulls in, - spits out, holds 3"]); if (r.flywheel.on) h.push(["flywheelMotor", "DcMotorEx", "28 ticks per turn, 2800 ticks/s max"], ["feederServo", "Servo", "Move to 1 to launch, back to 0 to reload"]);
  if (r.sensors.distance) h.push(["distance", "DistanceSensor", "Looks forward, 2 m range"]); if (r.sensors.color) h.push(["sensor_color", "NormalizedColorSensor", "Looks at the newest piece inside"]); h.push(["imu", "IMU", "Heading, left is +"]); return h;
}
/** A complete driver-controlled program for this exact robot. */
export function starterCode(r) {
  const use = ["DcMotor"], f = ["DcMotor leftFront, leftRear, rightFront, rightRear;"], i = ['leftFront  = hardwareMap.get(DcMotor.class, "leftFrontMotor");', 'leftRear   = hardwareMap.get(DcMotor.class, "leftRearMotor");', 'rightFront = hardwareMap.get(DcMotor.class, "rightFrontMotor");', 'rightRear  = hardwareMap.get(DcMotor.class, "rightRearMotor");'], mec = r.wheel.type === "mecanum";
  const L = ["// ---- Driving ----", "double drive  = -gamepad1.left_stick_y;", ...(mec ? ["double strafe = gamepad1.left_stick_x;"] : []), "double turn   = gamepad1.right_stick_x;", ""];
  L.push(...(mec ? ["leftFront.setPower(drive + strafe + turn);", "leftRear.setPower(drive - strafe + turn);", "rightFront.setPower(drive - strafe - turn);", "rightRear.setPower(drive + strafe - turn);"] : ["leftFront.setPower(drive + turn);", "leftRear.setPower(drive + turn);", "rightFront.setPower(drive - turn);", "rightRear.setPower(drive - turn);"]));
  const servo = r.claw.on || r.flywheel.on; if (servo) use.push("Servo");
  if (r.intake.on) { f.push("DcMotor intake;"); i.push('intake = hardwareMap.get(DcMotor.class, "intakeMotor");'); L.push("", "// ---- Intake: A pulls in, B spits out ----", "if (gamepad1.a) {", "    intake.setPower(0.8);", "} else if (gamepad1.b) {", "    intake.setPower(-0.8);", "} else {", "    intake.setPower(0);", "}"); }
  if (r.lift.on) { f.push("DcMotor lift;"); i.push('lift = hardwareMap.get(DcMotor.class, "liftMotor");', "lift.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);"); L.push("", "// ---- Lift: bumpers move it up and down ----", "if (gamepad1.right_bumper) {", "    lift.setPower(0.8);", "} else if (gamepad1.left_bumper) {", "    lift.setPower(-0.4);", "} else {", "    lift.setPower(0);", "}", 'telemetry.addData("Lift", lift.getCurrentPosition());'); }
  if (r.arm.on) { f.push("DcMotor arm;"); i.push('arm = hardwareMap.get(DcMotor.class, "armMotor");', "arm.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);"); L.push("", "// ---- Arm: D-pad up and down ----", "if (gamepad1.dpad_up) {", "    arm.setPower(0.6);", "} else if (gamepad1.dpad_down) {", "    arm.setPower(-0.3);", "} else {", "    arm.setPower(0);", "}", 'telemetry.addData("Arm", arm.getCurrentPosition());'); }
  if (r.claw.on) { f.push("Servo claw;", "boolean lastX = false;", "boolean closed = false;"); i.push('claw = hardwareMap.get(Servo.class, "clawServo");'); L.push("", "// ---- Claw: X opens and closes it ----", "if (gamepad1.x && !lastX) {", "    closed = !closed;", "}", "lastX = gamepad1.x;", "if (closed) {", "    claw.setPosition(1.0);", "} else {", "    claw.setPosition(0.0);", "}"); }
  if (r.flywheel.on) { f.push("DcMotorEx flywheel;", "Servo feeder;"); i.push('flywheel = hardwareMap.get(DcMotorEx.class, "flywheelMotor");', 'feeder = hardwareMap.get(Servo.class, "feederServo");'); L.push("", "// ---- Launcher: wheel always spins, hold Y to launch one ----", "flywheel.setVelocity(2000);", "if (gamepad1.y) {", "    feeder.setPosition(1.0);", "} else {", "    feeder.setPosition(0.0);", "}", 'telemetry.addData("Flywheel", flywheel.getVelocity());'); }
  L.push("", "telemetry.update();"); const src = op({cls: "MyRobot", name: "My Robot", use: use.join(" "), fields: f.join("\n"), init: i.join("\n"), loop: L.join("\n")});
  return r.flywheel.on ? src.replace("import com.qualcomm.robotcore.hardware.DcMotor;", "import com.qualcomm.robotcore.hardware.DcMotor;\nimport com.qualcomm.robotcore.hardware.DcMotorEx;") : src;
}
/** Open field scenes for the sandbox. */
export const SANDBOX_SCENES = {
  open: {name: "Empty field", type: "field", start: [0, 0, 90]},
  pieces: {name: "Game pieces and a goal", type: "field", start: [-36, -48, 90], pieces: [[-36, -10, "purple"], [-12, 14, "green"], [14, -20, "yellow"], [36, 10, "purple"], [-40, 40, "green"], [40, -44, "yellow"]], goals: [{x: 0, y: 58, r: 11, h: 26}]}
};

// ---- share links: text in the part of the address after #, which never reaches a server
export const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unpack = s => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch { return null; } };
