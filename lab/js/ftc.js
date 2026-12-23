// The FTC SDK (and RoadRunner 1.0) as the Code Lab sees it: type signatures for the compiler, plus the objects behind them.
// Signature strings look like "void(double)". A leading * means the call takes robot time.
import {JEnum, JObj, RunError, jformat, str, unbox, STEP_MS} from "./java.js";
import {Sim, wrap} from "./sim.js";

const IN_CM = 2.54, UNIT = {INCH: 1, CM: 2.54, MM: 25.4, METER: 0.0254}, deg = r => r * 180 / Math.PI;
const enums = new Map();
const $enum = (type, name) => { const k = type + "." + name; if (!enums.has(k)) enums.set(k, new JEnum(type, name, LIB[type].enum.indexOf(name))); return enums.get(k); };
const LL = "com.qualcomm.hardware.limelightvision", HW = "com.qualcomm.robotcore.hardware", EV = "com.qualcomm.robotcore.eventloop.opmode", NAV = "org.firstinspires.ftc.robotcore.external.navigation", RR = "com.acmerobotics.roadrunner", UT = "com.qualcomm.robotcore.util";

// ------------------------------------------------------------------ hardware wrappers
const clip = v => { if (Number.isNaN(v)) return 0; return Math.max(-1, Math.min(1, v)); };
class DcMotor {
  constructor(host, m) { this.h = host; this.m = m; this.jtype = "DcMotorEx"; }
  tick() { this.h.rt.debt += 0.5; }
  setPower(p) { this.tick(); this.m.power = clip(p); this.m.velTarget = null; } getPower() { return this.m.power; }
  getCurrentPosition() { this.tick(); return this.m.mode === "STOP_AND_RESET_ENCODER" ? 0 : this.m.ticks; }
  setTargetPosition(t) { this.m.target = t; this.m.hasTarget = true; } getTargetPosition() { return this.m.target; } isBusy() { this.tick(); return this.m.busy; }
  setMode(e) {
    this.tick(); if (e.name === "STOP_AND_RESET_ENCODER") { this.m.zero = this.m.pos; this.m.target = 0; this.m.power = 0; }
    if (e.name === "RUN_TO_POSITION" && !this.m.hasTarget) throw new RunError("TargetPositionNotSetException", "Failed to set motor to RUN_TO_POSITION", "Call setTargetPosition(...) before setMode(RUN_TO_POSITION).");
    this.m.mode = e.name;
  }
  getMode() { return $enum("DcMotor.RunMode", this.m.mode); }
  setDirection(e) { this.m.dir = e.name === "REVERSE" ? -1 : 1; } getDirection() { return $enum("DcMotorSimple.Direction", this.m.dir < 0 ? "REVERSE" : "FORWARD"); }
  setZeroPowerBehavior(e) { this.m.brake = e.name === "BRAKE"; } getZeroPowerBehavior() { return $enum("DcMotor.ZeroPowerBehavior", this.m.brake ? "BRAKE" : "FLOAT"); }
  getVelocity() { this.tick(); return Math.round(this.m.vel * this.m.dir / 20) * 20; }
  setVelocity(v) { this.tick(); this.m.velTarget = v; }
}
class Servo {
  constructor(host, s) { this.h = host; this.s = s; }
  setPosition(p) { this.h.rt.debt += 0.3; this.s.target = Math.max(0, Math.min(1, p)); this.s.sent = true; } getPosition() { return this.s.target; }
  setDirection(e) { this.s.rev = e.name === "REVERSE"; } setPower(p) { this.s.power = clip(p); this.s.target = 0.5 + this.s.power / 2; this.s.sent = true; } getPower() { return this.s.power; }
}
class Sensor {
  constructor(host, name) { this.h = host; this.name = name; this.gain = 1; }
  getNormalizedColors() { this.h.rt.debt += 1; const c = this.h.sim.readColor(this.name), n = v => Math.min(1, v * this.gain); return {red: n(c.rgb[0]), green: n(c.rgb[1]), blue: n(c.rgb[2]), alpha: n(c.alpha)}; }
  setGain(g) { this.gain = g; } red() { return Math.round(this.getNormalizedColors().red * 255); } green() { return Math.round(this.getNormalizedColors().green * 255); } blue() { return Math.round(this.getNormalizedColors().blue * 255); } alpha() { return Math.round(this.getNormalizedColors().alpha * 255); }
  getDistance(u) { this.h.rt.debt += 1; return Math.round(this.h.sim.readDistance(this.name) * UNIT[u.name] * 1e6) / 1e6; }
}
// Limelight 3A. getLatestResult() is null until start() has been called, or while the camera isn't connected.
class Limelight {
  constructor(host, name) { this.h = host; this.name = name; this.pipeline = 0; this.running = false; (host.sim.cams ||= {})[name] = this; }
  pipelineSwitch(i) { this.pipeline = i; return true; } start() { this.running = true; } stop() { this.running = false; } isRunning() { return this.running; } setPollRateHz() {}
  getLatestResult() {
    this.h.rt.debt += 1;
    const r = this.running && this.h.sim.readCamera ? this.h.sim.readCamera(this.name, this.pipeline) : null;
    return r && new LLResult(r, this.pipeline);
  }
}
class LLResult {
  constructor(r, pipeline) { this.r = r; this.pipeline = pipeline; }
  isValid() { return !!this.r.valid; } getTx() { return this.r.tx || 0; } getTy() { return this.r.ty || 0; } getTa() { return this.r.ta || 0; } getPipelineIndex() { return this.pipeline; }
}
// A USB webcam and FTC's VisionPortal with an AprilTag processor. Like the real one, a portal needs the camera
// plugged in, and getDetections() is empty until the camera has started streaming.
class Webcam { constructor(host, name) { this.h = host; this.name = name; } }
class Portal {
  constructor(host, cam, procs) { this.h = host; this.cam = cam; this.streaming = true; for (const p of procs) p.portal = this; }
  stopStreaming() { this.streaming = false; } resumeStreaming() { this.streaming = true; } close() { this.streaming = false; }
}
class TagFinder {
  constructor(host) { this.h = host; this.portal = null; }
  getDetections() {
    this.h.rt.debt += 1;
    const list = new JList(), p = this.portal;
    const seen = p?.streaming && this.h.sim.readTags ? this.h.sim.readTags(p.cam.name) || [] : [];
    for (const d of seen) list.add(Object.assign(new TagSeen(), {id: d.id, ftcPose: d.pose && Object.assign(new TagPose(), d.pose), metadata: d.pose ? {name: d.name} : null}));
    return list;
  }
}
class TagSeen { constructor() { this.jtype = "AprilTagDetection"; } }
class TagPose { constructor() { this.jtype = "AprilTagPoseFtc"; } }
class Imu {
  constructor(host) { this.h = host; } initialize() { return true; } resetYaw() { this.h.sim.yaw0 = this.h.sim.pose.h; }
  getRobotYawPitchRollAngles() { this.h.rt.debt += 1; const s = this.h.sim, y = wrap(s.pose.h - s.yaw0); return {getYaw: u => u.name === "DEGREES" ? deg(y) : y, getPitch: () => 0, getRoll: () => 0}; }
}
class HardwareMap {
  constructor(host) { this.h = host; this.cache = new Map(); }
  get(cls, name) {
    const s = this.h.sim, key = cls + "/" + name; if (this.cache.has(key)) return this.cache.get(key);
    const kinds = {DcMotor: "motors", DcMotorEx: "motors", DcMotorSimple: "motors", Servo: "servos", CRServo: "servos"}, sens = {NormalizedColorSensor: "color", ColorSensor: "color", DistanceSensor: "distance", IMU: "imu", Limelight3A: "limelight", WebcamName: "webcam"}; let o = null;
    if (kinds[cls]) { const d = s[kinds[cls]][name]; if (d) { if (cls === "CRServo") d.cr = true; o = kinds[cls] === "motors" ? new DcMotor(this.h, d) : new Servo(this.h, d); } } else if (sens[cls] && s.sensors[name] === sens[cls]) o = cls === "IMU" ? new Imu(this.h) : cls === "Limelight3A" ? new Limelight(this.h, name) : cls === "WebcamName" ? new Webcam(this.h, name) : new Sensor(this.h, name);
    if (!o) {
      const all = kinds[cls] ? Object.keys(s[kinds[cls]]) : Object.keys(s.sensors).filter(k => s.sensors[k] === sens[cls]); const near = all.find(a => a.toLowerCase() === String(name).toLowerCase());
      throw new RunError("IllegalArgumentException", `Unable to find a hardware device with name "${name}" and type ${cls}`, near ? `Names must match exactly, capitals included: "${near}"` : all.length ? `This robot's ${cls} names: ${all.map(a => `"${a}"`).join(", ")}` : `This robot has no ${cls}.`);
    }
    this.cache.set(key, o); return o;
  }
}
class Telemetry {
  constructor(host) { this.h = host; this.items = []; this.autoClear = true; }
  fmtArgs(a) { return a.length > 1 && typeof a[0] === "string" ? [jformat(a[0], a.slice(1)), null] : [str(a[0]), typeof unbox(a[0]) === "number" ? unbox(a[0]) : null]; }
  addData(c, ...a) { const [v, n] = this.fmtArgs(a); const num = n ?? (a.length === 2 && typeof unbox(a[1]) === "number" ? unbox(a[1]) : null); this.items.push({k: c, v, n: num}); return this; }
  addLine(s = "") { this.items.push({k: null, v: s, n: null}); return this; }
  setAutoClear(b) { this.autoClear = b; } clear() { this.items = []; } clearAll() { this.items = []; }
  update() { this.h.rt.debt += 0.2; this.h.publish(this.items); if (this.autoClear) this.items = []; return true; }
}
class ElapsedTime {
  constructor(rt, res) { this.h = rt.host; this.k = res?.name === "MILLISECONDS" ? 1000 : 1; this.reset(); }
  reset() { this.t0 = this.h.now(); } seconds() { return this.h.now() - this.t0; } milliseconds() { return (this.h.now() - this.t0) * 1000; } time() { return (this.h.now() - this.t0) * this.k; } startTime() { return this.t0; } toString() { return this.seconds().toFixed(4) + " seconds"; }
}
export class JStr {                                          // methods on String values
  constructor(s) { this.s = String(s); }
  length() { return this.s.length; } equals(o) { return this.s === o; } equalsIgnoreCase(o) { return o !== null && this.s.toLowerCase() === o.toLowerCase(); } toUpperCase() { return this.s.toUpperCase(); } toLowerCase() { return this.s.toLowerCase(); }
  contains(o) { return this.s.includes(o); } startsWith(o) { return this.s.startsWith(o); } endsWith(o) { return this.s.endsWith(o); } isEmpty() { return !this.s; } trim() { return this.s.trim(); } indexOf(o) { return this.s.indexOf(o); } toString() { return this.s; }
  charAt(i) { if (i < 0 || i >= this.s.length) throw new RunError("StringIndexOutOfBoundsException", "index " + i + ", length " + this.s.length); return this.s[i]; } substring(a, b) { return this.s.substring(a, b); } replace(a, b) { return this.s.split(a).join(b); }
}
class JList {
  constructor() { this.items = []; this.jtype = "ArrayList"; } chk(i) { if (i < 0 || i >= this.items.length) throw new RunError("IndexOutOfBoundsException", `Index ${i} out of bounds for length ${this.items.length}`); }
  add(a, b) { if (b === undefined) this.items.push(a); else { if (a !== this.items.length) this.chk(a); this.items.splice(a, 0, b); } return true; } get(i) { this.chk(i); return this.items[i]; } set(i, v) { this.chk(i); const o = this.items[i]; this.items[i] = v; return o; } remove(i) { this.chk(i); return this.items.splice(i, 1)[0]; }
  size() { return this.items.length; } isEmpty() { return !this.items.length; } clear() { this.items = []; } contains(v) { return this.items.includes(v); } indexOf(v) { return this.items.indexOf(v); } toString() { return "[" + this.items.map(i => str(i, this.of)).join(", ") + "]"; }
}
/** a line of things for Queue and Deque: the front is items[0]. add/offer join the back; push, poll, pop and remove all use the front. */
class JQueue {
  constructor(type) { this.items = []; this.jtype = type; }
  front(what) { if (!this.items.length) throw new RunError("NoSuchElementException", `${what}() on an empty ${this.jtype}`, "There's nothing in it. Check size() first, or use poll(), which gives back null instead."); return this.items[0]; }
  add(v) { this.items.push(v); return true; } offer(v) { return this.add(v); } addLast(v) { this.items.push(v); } push(v) { this.items.unshift(v); } addFirst(v) { this.items.unshift(v); }
  poll() { return this.items.length ? this.items.shift() : null; } pollFirst() { return this.poll(); } pollLast() { return this.items.length ? this.items.pop() : null; }
  remove() { this.front("remove"); return this.items.shift(); } pop() { this.front("pop"); return this.items.shift(); } removeFirst() { this.front("removeFirst"); return this.items.shift(); } removeLast() { this.front("removeLast"); return this.items.pop(); }
  peek() { return this.items.length ? this.items[0] : null; } peekFirst() { return this.peek(); } peekLast() { return this.items.length ? this.items.at(-1) : null; } element() { return this.front("element"); } getFirst() { return this.front("getFirst"); } getLast() { this.front("getLast"); return this.items.at(-1); }
  size() { return this.items.length; } isEmpty() { return !this.items.length; } clear() { this.items = []; } contains(v) { return this.items.includes(v); } toString() { return "[" + this.items.map(i => str(i, this.of)).join(", ") + "]"; }
}

// ------------------------------------------------------------------ RoadRunner 1.0
export class Vector2d { constructor(x, y) { this.x = x; this.y = y; } norm() { return Math.hypot(this.x, this.y); } plus(o) { return new Vector2d(this.x + o.x, this.y + o.y); } minus(o) { return new Vector2d(this.x - o.x, this.y - o.y); } times(k) { return new Vector2d(this.x * k, this.y * k); } toString() { return `Vector2d(x=${this.x.toFixed(2)}, y=${this.y.toFixed(2)})`; } }
class Rotation2d { constructor(a) { this.a = a; } toDouble() { return wrap(this.a); } log() { return wrap(this.a); } toString() { return `Rotation2d(${deg(wrap(this.a)).toFixed(1)} deg)`; } }
export class Pose2d { constructor(a, b, c) { if (a instanceof Vector2d) { c = b; this.position = a; } else this.position = new Vector2d(a, b); if (c instanceof Rotation2d) c = c.a; this.heading = new Rotation2d(c); } toString() { return `Pose2d(${this.position.x.toFixed(2)}, ${this.position.y.toFixed(2)}, ${deg(wrap(this.heading.a)).toFixed(1)} deg)`; } }

const LIM = {v: 50, a: 50, d: 30, w: Math.PI, aw: Math.PI};
const ease = u => u * u * u * (10 - 15 * u + 6 * u * u);
const angTo = (a, b) => a + wrap(b - a);

/** Turn a list of touching path pieces into samples with times: {x,y,h,t,vx,vy,w} */
export function timePath(segs) {
  const pts = [];
  for (const s of segs) {
    const N = s.line ? Math.max(8, Math.ceil(s.len)) : 160, raw = []; let len = 0, px, py;
    for (let i = 0; i <= N; i++) { const p = s.at(i / N); if (i) len += Math.hypot(p.x - px, p.y - py); px = p.x; py = p.y; raw.push({...p, s: len}); }
    let ph = null; raw.forEach((p, i) => { const u = len ? p.s / len : 0; let h = s.head(u, p.tan); if (ph !== null) h = ph + wrap(h - ph); ph = h; if (i || !pts.length) pts.push({x: p.x, y: p.y, h, s: p.s + (s.s0 || 0)}); }); s.len = len;
  }
  let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); pts[i].s = acc; pts[i].h = pts[i - 1].h + wrap(pts[i].h - pts[i - 1].h); } if (pts.length) pts[0].s = 0;
  const n = pts.length, v = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], k = Math.abs(b.h - a.h) / Math.max(1e-6, b.s - a.s); return Math.min(LIM.v, k > 1e-6 ? LIM.w / k : 1e9); });
  v[0] = 0; v[n - 1] = 0; for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * LIM.a * (pts[i].s - pts[i - 1].s))); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * LIM.d * (pts[i + 1].s - pts[i].s)));
  pts[0].t = 0; for (let i = 1; i < n; i++) { const ds = pts[i].s - pts[i - 1].s; pts[i].t = pts[i - 1].t + (ds > 0 ? 2 * ds / Math.max(0.5, v[i] + v[i - 1]) : 0); } return pts;
}
function sampleAt(pts, t) {
  if (t <= 0) return {...pts[0], vx: 0, vy: 0, w: 0}; const n = pts.length; if (t >= pts[n - 1].t) return {...pts[n - 1], vx: 0, vy: 0, w: 0};
  let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pts[m].t <= t) a = m; else b = m; } const p = pts[a], q = pts[b], d = q.t - p.t || 1e-6, u = (t - p.t) / d;
  return {x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, h: p.h + (q.h - p.h) * u, vx: (q.x - p.x) / d, vy: (q.y - p.y) / d, w: (q.h - p.h) / d};
}
const track = r => s => { const p = s.pose, K = 6; return {x: r.vx + K * (r.x - p.x), y: r.vy + K * (r.y - p.y), h: r.w + K * wrap(r.h - p.h)}; };
class FollowAction {                                         // follows timed samples; keeps correcting, so a shove gets recovered
  constructor(host, pts) { this.h = host; this.pts = pts; this.dur = pts[pts.length - 1].t; this.t0 = null; }
  *run(p) {
    const h = this.h; if (this.t0 === null) { this.t0 = h.now(); h.rrBusy = this; h.sim.follow = s => track(sampleAt(this.pts, s.t - this.t0))(s); } const t = h.now() - this.t0, e = this.pts[this.pts.length - 1], q = h.sim.pose;
    if (t < this.dur || (t < this.dur + 1 && (Math.hypot(e.x - q.x, e.y - q.y) > 0.35 || Math.abs(wrap(e.h - q.h)) > 0.03))) return true;
    if (h.rrBusy === this) { h.sim.follow = null; h.sim.wheels?.forEach(m => { m.vel = 0; m.power = 0; }); } return false;
  }
}
class SeqAction { constructor(h, a) { this.h = h; this.a = a; this.i = 0; } *run(p) { while (this.i < this.a.length) { if (yield* callRun(this.h, this.a[this.i], p)) return true; this.i++; } return false; } }
class ParAction { constructor(h, a) { this.h = h; this.a = a.slice(); } *run(p) { const left = []; for (const a of this.a) if (yield* callRun(this.h, a, p)) left.push(a); this.a = left; return left.length > 0; } }
class SleepAction { constructor(h, s) { this.h = h; this.s = s; this.t0 = null; } *run() { if (this.t0 === null) this.t0 = this.h.now(); return this.h.now() - this.t0 < this.s; } }
function* callRun(h, a, p) { if (a === null || a === undefined) throw new RunError("NullPointerException", "the action is null"); return a instanceof JObj ? yield* h.rt.call(a, "run", [p]) : yield* a.run(p); }

class Builder {
  constructor(host, pose) { Object.assign(this, {host, x: pose.position.x, y: pose.position.y, h: pose.heading.a, tan: pose.heading.a, segs: [], acts: [], side: []}); }
  flush() { if (this.segs.length) { const pts = timePath(this.segs); this.acts.push(new FollowAction(this.host, pts)); this.host.planned.push(pts); this.segs = []; } return this; }
  fresh() { return this.flush(); } endTrajectory() { return this.flush(); }
  add(seg, x, y, startTan, endTan, h1) {
    if (this.segs.length && Math.abs(wrap(startTan - this.segEnd)) > 0.05) this.flush();        // a corner: stop, then carry on
    this.segs.push(seg); this.segEnd = endTan; this.x = x; this.y = y; this.h = h1; this.tan = endTan; return this;
  }
  line(x, y, mode, h1) {
    const x0 = this.x, y0 = this.y, h0 = this.h, len = Math.hypot(x - x0, y - y0); if (len < 1e-6) throw new RunError("IllegalArgumentException", "This line has zero length", "The robot is already at that point."); const tan = Math.atan2(y - y0, x - x0), hd = this.heads(mode, h0, h1, tan);
    return this.add({line: true, len, at: u => ({x: x0 + (x - x0) * u, y: y0 + (y - y0) * u, tan}), head: hd}, x, y, tan, tan, hd(1, tan));
  }
  heads(mode, h0, h1, tan0) { const d = h1 === undefined ? 0 : wrap(h1 - h0), off = h0 - tan0; return mode === "const" ? () => h0 : mode === "linear" ? u => h0 + d * u : mode === "spline" ? u => h0 + d * ease(u) : (u, t) => t + off; }
  spline(p, endTan, mode, h1) {
    const x0 = this.x, y0 = this.y, t0 = this.tan, D = Math.hypot(p.x - x0, p.y - y0); if (D < 1e-6) throw new RunError("IllegalArgumentException", "This spline has zero length", "The robot is already at that point.");
    const q = (a, da, b, db) => { const A = b - a; const c3 = 10 * A - 6 * da - 4 * db, c4 = -15 * A + 8 * da + 7 * db, c5 = 6 * A - 3 * da - 3 * db; return [u => a + da * u + c3 * u ** 3 + c4 * u ** 4 + c5 * u ** 5, u => da + 3 * c3 * u ** 2 + 4 * c4 * u ** 3 + 5 * c5 * u ** 4]; };
    const [X, dX] = q(x0, Math.cos(t0) * D, p.x, Math.cos(endTan) * D), [Y, dY] = q(y0, Math.sin(t0) * D, p.y, Math.sin(endTan) * D), hd = this.heads(mode, this.h, h1, t0);
    return this.add({at: u => ({x: X(u), y: Y(u), tan: Math.atan2(dY(u), dX(u))}), head: hd}, p.x, p.y, t0, endTan, mode === "const" ? this.h : h1 === undefined ? this.h + wrap(endTan - t0) : h1);
  }
  axis(v, ax, mode, h1) {
    const c = ax === "x" ? Math.cos(this.tan) : Math.sin(this.tan); if (Math.abs(c) < 1e-6) throw new RunError("IllegalStateException", `lineTo${ax.toUpperCase()}: the path tangent is perpendicular to the ${ax} axis`, `The robot is set to travel along ${ax === "x" ? "y" : "x"}. Put .setTangent(Math.toRadians(${ax === "x" ? 0 : 90})) before it.`);
    const d = (v - this[ax]) / c; return this.line(this.x + Math.cos(this.tan) * d, this.y + Math.sin(this.tan) * d, mode, h1);
  }
  lineToX(x) { return this.axis(x, "x", "const"); } lineToY(y) { return this.axis(y, "y", "const"); } lineToXConstantHeading(x) { return this.lineToX(x); } lineToYConstantHeading(y) { return this.lineToY(y); }
  lineToXLinearHeading(x, h) { return this.axis(x, "x", "linear", h); } lineToYLinearHeading(y, h) { return this.axis(y, "y", "linear", h); } lineToXSplineHeading(x, h) { return this.axis(x, "x", "spline", h); } lineToYSplineHeading(y, h) { return this.axis(y, "y", "spline", h); }
  strafeTo(p) { return this.line(p.x, p.y, "const"); } strafeToConstantHeading(p) { return this.strafeTo(p); } strafeToLinearHeading(p, h) { return this.line(p.x, p.y, "linear", h); } strafeToSplineHeading(p, h) { return this.line(p.x, p.y, "spline", h); }
  splineTo(p, t) { return this.spline(p, t, "tangent"); } splineToConstantHeading(p, t) { return this.spline(p, t, "const"); } splineToLinearHeading(q, t) { return this.spline(q.position, t, "linear", q.heading.a); } splineToSplineHeading(q, t) { return this.spline(q.position, t, "spline", q.heading.a); }
  setTangent(t) { this.tan = t; return this; } setReversed(b) { this.tan = b ? this.h + Math.PI : this.h; return this; }
  turn(a) {
    this.flush(); const {x, y, h} = this, A = Math.abs(a), tr = Math.min(LIM.w / LIM.aw, Math.sqrt(A / LIM.aw)), T = A > LIM.w * tr ? 2 * tr + (A - LIM.w * tr) / LIM.w : 2 * tr, pts = [];
    for (let i = 0; i <= 60; i++) { const t = T * i / 60, pk = LIM.aw * tr, q = t < tr ? 0.5 * LIM.aw * t * t : t > T - tr ? A - 0.5 * LIM.aw * (T - t) ** 2 : 0.5 * pk * tr + pk * (t - tr); pts.push({x, y, h: h + Math.sign(a) * q, t}); }
    this.acts.push(new FollowAction(this.host, pts)); this.h = h + a; this.tan += a; return this;
  }
  turnTo(h) { return this.turn(wrap(h - this.h)); } waitSeconds(s) { this.flush(); this.acts.push(new SleepAction(this.host, s)); return this; } stopAndAdd(a) { this.flush(); this.acts.push(a); return this; }
  afterTime(dt, a) { this.flushLater = true; const h = this.host; this.side.push({i: this.acts.length, a: new SeqAction(h, [new SleepAction(h, dt), a])}); return this; }
  build() {
    this.flush(); let seq = this.acts; for (const s of [...this.side].reverse()) seq = [...seq.slice(0, s.i), new ParAction(this.host, [new SeqAction(this.host, seq.slice(s.i)), s.a])]; return new SeqAction(this.host, seq);
  }
}
class MecanumDrive {
  constructor(host, pose) { this.h = host; if (!host.sim.wheels) throw new RunError("IllegalArgumentException", "This robot has no drivetrain"); if (host.sim.cfg.wheel.type !== "mecanum") throw new RunError("IllegalStateException", "MecanumDrive needs mecanum wheels", "Pick mecanum wheels in the Robot Builder."); host.setPose(pose); this.localizer = this; }
  actionBuilder(p) { return new Builder(this.h, p); } updatePoseEstimate() { this.h.rt.debt += 1; return null; } getPose() { const p = this.h.sim.pose; return new Pose2d(p.x, p.y, p.h); } get pose() { return this.getPose(); }
}

// ------------------------------------------------------------------ type tables
const D1 = "double(double)", D2 = "double(double,double)";
const mathFns = {toRadians: d => d * Math.PI / 180, toDegrees: deg, abs: Math.abs, max: Math.max, min: Math.min, round: v => Math.floor(v + 0.5), signum: Math.sign, ...Object.fromEntries("sqrt pow sin cos tan asin acos atan atan2 hypot floor ceil exp cbrt log10 random".split(" ").map(n => [n, Math[n]])), log: Math.log, floorMod: (a, b) => ((a % b) + b) % b};
const actionCtor = C => ({pkg: RR, ext: ["Action"], ctor: ["Action..."], make: (rt, ...a) => new C(rt.host, a)});
export const LIB = {
  $enum, $str: JStr,
  $removed: {
    SampleMecanumDrive: "That is RoadRunner 0.5. This lab runs RoadRunner 1.0: use MecanumDrive.", Trajectory: "That is RoadRunner 0.5. In 1.0, build an Action with drive.actionBuilder(...).", TrajectoryBuilder: "That is RoadRunner 0.5. In 1.0 use drive.actionBuilder(...).",
    Motor: "The FTC class is DcMotor.", string: "Java's text type is String, with a capital S.", bool: "Java spells it boolean.", Hardwaremap: "It is HardwareMap, and you already have one called hardwareMap.", PIDCoefficients: "This lab has you write the PID yourself.", InstantAction: "InstantAction needs a lambda. Here, write a small class that implements Action."
  },
  Object: {methods: {toString: "String()", equals: "boolean(Object)"}},
  String: {methods: {length: "int()", equals: "boolean(Object)", equalsIgnoreCase: "boolean(String)", toUpperCase: "String()", toLowerCase: "String()", contains: "boolean(String)", startsWith: "boolean(String)", endsWith: "boolean(String)", isEmpty: "boolean()", trim: "String()", indexOf: "int(String)", charAt: "char(int)", substring: ["String(int)", "String(int,int)"], replace: "String(String,String)", toString: "String()"},
    smethods: {format: "String(String,Object...)", valueOf: "String(Object)"}, impl: () => ({format: (f, ...a) => jformat(f, a), valueOf: v => str(v)})},
  Math: {statics: {PI: ["double", Math.PI], E: ["double", Math.E]}, impl: () => mathFns, smethods: {toRadians: D1, toDegrees: D1, sqrt: D1, pow: D2, sin: D1, cos: D1, tan: D1, asin: D1, acos: D1, atan: D1, atan2: D2, hypot: D2, floor: D1, ceil: D1, exp: D1, log: D1, log10: D1, cbrt: D1, signum: D1, random: "double()", round: ["int(float)", "long(double)"], floorMod: "int(int,int)", abs: ["int(int)", "long(long)", "float(float)", D1], max: ["int(int,int)", "long(long,long)", "float(float,float)", D2], min: ["int(int,int)", "long(long,long)", "float(float,float)", D2]}},
  Integer: {statics: {MAX_VALUE: ["int", 2147483647], MIN_VALUE: ["int", -2147483648]}, smethods: {parseInt: "int(String)", toString: "String(int)", valueOf: "Integer(int)"}, impl: () => ({parseInt: s => { if (!/^[+-]?\d+$/.test(s)) throw new RunError("NumberFormatException", `For input string: "${s}"`); return +s; }, toString: String, valueOf: v => v}), methods: {}},
  Double: {statics: {MAX_VALUE: ["double", Number.MAX_VALUE]}, smethods: {parseDouble: "double(String)", compare: "int(double,double)", isNaN: "boolean(double)"}, impl: () => ({parseDouble: s => { if (s.trim() === "" || isNaN(+s)) throw new RunError("NumberFormatException", `For input string: "${s}"`); return +s; }, compare: (a, b) => a < b ? -1 : a > b ? 1 : 0, isNaN: Number.isNaN})},
  Boolean: {}, Long: {}, Float: {}, Character: {},
  System: {smethods: {currentTimeMillis: "long()", nanoTime: "long()"}, impl: rt => ({currentTimeMillis: () => Math.floor(1.75e12 + rt.host.now() * 1000), nanoTime: () => Math.floor(rt.host.now() * 1e9)}), statics: {out: ["PrintStream", {println() {}, print() {}}]}},
  PrintStream: {methods: {println: ["void()", "void(Object)"], print: "void(Object)"}},
  Thread: {smethods: {sleep: "*void(long)"}, impl: rt => rt.host}, Exception: {ctor: ["String"], make: (rt, m) => new RunError("Exception", m), methods: {getMessage: "String()"}}, RuntimeException: {ext: ["Exception"], ctor: ["String"], make: (rt, m) => new RunError("RuntimeException", m)}, InterruptedException: {ext: ["Exception"]}, IllegalArgumentException: {ext: ["RuntimeException"], ctor: ["String"], make: (rt, m) => new RunError("IllegalArgumentException", m)},
  List: {pkg: "java.util", iface: true, methods: {add: ["boolean(E)", "void(int,E)"], get: "E(int)", set: "E(int,E)", remove: "E(int)", size: "int()", isEmpty: "boolean()", clear: "void()", contains: "boolean(Object)", indexOf: "int(Object)"}}, ArrayList: {pkg: "java.util", ext: ["List"], ctor: [""], make: () => new JList()},
  Queue: {pkg: "java.util", iface: true, methods: {add: "boolean(E)", offer: "boolean(E)", poll: "E()", remove: "E()", peek: "E()", element: "E()", size: "int()", isEmpty: "boolean()", clear: "void()", contains: "boolean(Object)"}},
  Deque: {pkg: "java.util", iface: true, ext: ["Queue"], methods: {push: "void(E)", pop: "E()", addFirst: "void(E)", addLast: "void(E)", pollFirst: "E()", pollLast: "E()", peekFirst: "E()", peekLast: "E()", removeFirst: "E()", removeLast: "E()", getFirst: "E()", getLast: "E()"}},
  LinkedList: {pkg: "java.util", ext: ["Deque"], ctor: [""], make: () => new JQueue("LinkedList")}, ArrayDeque: {pkg: "java.util", ext: ["Deque"], ctor: [""], make: () => new JQueue("ArrayDeque")},

  OpMode: {pkg: EV, fields: {hardwareMap: "HardwareMap", telemetry: "Telemetry", gamepad1: "Gamepad", gamepad2: "Gamepad"}, methods: {getRuntime: "double()", resetRuntime: "void()", requestOpModeStop: "void()"}, over: {init: {must: 1}, loop: {must: 1}, init_loop: {}, start: {}, stop: {}}},
  LinearOpMode: {pkg: EV, fields: {hardwareMap: "HardwareMap", telemetry: "Telemetry", gamepad1: "Gamepad", gamepad2: "Gamepad"}, methods: {waitForStart: "*void()", opModeIsActive: "*boolean()", opModeInInit: "*boolean()", isStopRequested: "boolean()", isStarted: "boolean()", sleep: "*void(long)", idle: "*void()", getRuntime: "double()", resetRuntime: "void()", requestOpModeStop: "void()"}, over: {runOpMode: {must: 1}}},
  TeleOp: {pkg: EV}, Autonomous: {pkg: EV}, Disabled: {pkg: EV},
  HardwareMap: {pkg: HW, methods: {get: "T(Class<T>,String)"}}, Telemetry: {pkg: "org.firstinspires.ftc.robotcore.external", methods: {addData: ["Telemetry(String,Object)", "Telemetry(String,String,Object...)"], addLine: ["Telemetry()", "Telemetry(String)"], update: "boolean()", clear: "void()", clearAll: "void()", setAutoClear: "void(boolean)"}},
  Gamepad: {pkg: HW, fields: {...Object.fromEntries("a b x y dpad_up dpad_down dpad_left dpad_right left_bumper right_bumper left_stick_button right_stick_button start back guide cross circle square triangle".split(" ").map(k => [k, "boolean"])), ...Object.fromEntries("left_stick_x left_stick_y right_stick_x right_stick_y left_trigger right_trigger".split(" ").map(k => [k, "float"]))}, methods: {rumble: "void(int)"}},
  DcMotorSimple: {pkg: HW, hw: true, methods: {setPower: "void(double)", getPower: "double()", setDirection: "void(DcMotorSimple.Direction)", getDirection: "DcMotorSimple.Direction()"}}, "DcMotorSimple.Direction": {enum: ["FORWARD", "REVERSE"]},
  DcMotor: {pkg: HW, hw: true, ext: ["DcMotorSimple"], methods: {getCurrentPosition: "int()", setTargetPosition: "void(int)", getTargetPosition: "int()", isBusy: "boolean()", setMode: "void(DcMotor.RunMode)", getMode: "DcMotor.RunMode()", setZeroPowerBehavior: "void(DcMotor.ZeroPowerBehavior)", getZeroPowerBehavior: "DcMotor.ZeroPowerBehavior()"}},
  "DcMotor.RunMode": {enum: ["RUN_WITHOUT_ENCODER", "RUN_USING_ENCODER", "RUN_TO_POSITION", "STOP_AND_RESET_ENCODER"]}, "DcMotor.ZeroPowerBehavior": {enum: ["UNKNOWN", "BRAKE", "FLOAT"]},
  DcMotorEx: {pkg: HW, hw: true, ext: ["DcMotor"], methods: {getVelocity: "double()", setVelocity: "void(double)"}},
  Servo: {pkg: HW, hw: true, methods: {setPosition: "void(double)", getPosition: "double()", setDirection: "void(Servo.Direction)"}}, "Servo.Direction": {enum: ["FORWARD", "REVERSE"]}, CRServo: {pkg: HW, hw: true, ext: ["DcMotorSimple"]},
  NormalizedRGBA: {pkg: HW, fields: {red: "float", green: "float", blue: "float", alpha: "float"}}, NormalizedColorSensor: {pkg: HW, hw: true, methods: {getNormalizedColors: "NormalizedRGBA()", setGain: "void(float)"}}, ColorSensor: {pkg: HW, hw: true, methods: {red: "int()", green: "int()", blue: "int()", alpha: "int()"}},
  DistanceSensor: {pkg: HW, hw: true, methods: {getDistance: "double(DistanceUnit)"}},
  Limelight3A: {pkg: LL, hw: true, methods: {pipelineSwitch: "boolean(int)", start: "void()", stop: "void()", isRunning: "boolean()", setPollRateHz: "void(int)", getLatestResult: "LLResult()"}},
  WebcamName: {pkg: "org.firstinspires.ftc.robotcore.external.hardware.camera", hw: true},
  VisionProcessor: {pkg: "org.firstinspires.ftc.vision", iface: true},
  VisionPortal: {pkg: "org.firstinspires.ftc.vision", smethods: {easyCreateWithDefaults: "VisionPortal(WebcamName,VisionProcessor...)"}, impl: rt => ({easyCreateWithDefaults: (cam, ...procs) => { if (!cam) throw new RunError("NullPointerException", "The webcam is null"); return new Portal(rt.host, cam, procs.flat()); }}), methods: {stopStreaming: "void()", resumeStreaming: "void()", close: "void()"}},
  AprilTagProcessor: {pkg: "org.firstinspires.ftc.vision.apriltag", ext: ["VisionProcessor"], smethods: {easyCreateWithDefaults: "AprilTagProcessor()"}, impl: rt => ({easyCreateWithDefaults: () => new TagFinder(rt.host)}), methods: {getDetections: "List<AprilTagDetection>()"}},
  AprilTagDetection: {pkg: "org.firstinspires.ftc.vision.apriltag", fields: {id: "int", ftcPose: "AprilTagPoseFtc", metadata: "AprilTagMetadata"}},
  AprilTagPoseFtc: {pkg: "org.firstinspires.ftc.vision.apriltag", fields: Object.fromEntries("x y z yaw pitch roll range bearing elevation".split(" ").map(k => [k, "double"]))},
  AprilTagMetadata: {pkg: "org.firstinspires.ftc.vision.apriltag", fields: {name: "String"}},
  LLResult: {pkg: LL, methods: {isValid: "boolean()", getTx: "double()", getTy: "double()", getTa: "double()", getPipelineIndex: "int()"}}, DistanceUnit: {pkg: NAV, enum: ["METER", "CM", "MM", "INCH"]}, AngleUnit: {pkg: NAV, enum: ["DEGREES", "RADIANS"]},
  IMU: {pkg: HW, hw: true, methods: {initialize: "boolean(IMU.Parameters)", resetYaw: "void()", getRobotYawPitchRollAngles: "YawPitchRollAngles()"}}, "IMU.Parameters": {ctor: ["RevHubOrientationOnRobot"], make: () => ({})}, YawPitchRollAngles: {pkg: NAV, methods: {getYaw: "double(AngleUnit)", getPitch: "double(AngleUnit)", getRoll: "double(AngleUnit)"}},
  RevHubOrientationOnRobot: {pkg: "com.qualcomm.hardware.rev", ctor: ["RevHubOrientationOnRobot.LogoFacingDirection,RevHubOrientationOnRobot.UsbFacingDirection"], make: () => ({})}, "RevHubOrientationOnRobot.LogoFacingDirection": {enum: ["UP", "DOWN", "FORWARD", "BACKWARD", "LEFT", "RIGHT"]}, "RevHubOrientationOnRobot.UsbFacingDirection": {enum: ["UP", "DOWN", "FORWARD", "BACKWARD", "LEFT", "RIGHT"]},
  ElapsedTime: {pkg: UT, ctor: ["", "ElapsedTime.Resolution"], make: (rt, r) => new ElapsedTime(rt, r), methods: {reset: "void()", seconds: "double()", milliseconds: "double()", time: "double()", startTime: "double()"}}, "ElapsedTime.Resolution": {enum: ["SECONDS", "MILLISECONDS"]},
  Range: {pkg: UT, smethods: {clip: ["int(int,int,int)", "double(double,double,double)"], scale: "double(double,double,double,double,double)"}, impl: () => ({clip: (v, a, b) => Math.max(a, Math.min(b, v)), scale: (n, a, b, c, d) => c + (n - a) * (d - c) / (b - a)})},

  Vector2d: {pkg: RR, ctor: ["double,double"], make: (rt, x, y) => new Vector2d(x, y), fields: {x: "double", y: "double"}, methods: {norm: "double()", plus: "Vector2d(Vector2d)", minus: "Vector2d(Vector2d)", times: "Vector2d(double)"}}, Rotation2d: {pkg: RR, methods: {toDouble: "double()", log: "double()"}},
  Pose2d: {pkg: RR, ctor: ["double,double,double", "Vector2d,double", "Vector2d,Rotation2d"], make: (rt, a, b, c) => new Pose2d(a, b, c), fields: {position: "Vector2d", heading: "Rotation2d"}},
  Action: {pkg: RR, iface: true, methods: {run: "*boolean(TelemetryPacket)"}, over: {run: {must: 1}}}, SequentialAction: actionCtor(SeqAction), ParallelAction: actionCtor(ParAction), SleepAction: {pkg: RR, ext: ["Action"], ctor: ["double"], make: (rt, s) => new SleepAction(rt.host, s)},
  Actions: {pkg: RR + ".ftc", smethods: {runBlocking: "*void(Action)"}, impl: rt => ({*runBlocking(a) { const h = rt.host, p = new Packet(h); while (!h.stopping && (yield* callRun(h, a, p))) { rt.debt += 8; yield* rt.pay(); } h.sim.follow = null; }})},
  TelemetryPacket: {pkg: "com.acmerobotics.dashboard.telemetry", ctor: [""], make: rt => new Packet(rt.host), methods: {put: "void(String,Object)", addLine: "void(String)"}},
  MecanumDrive: {pkg: "org.firstinspires.ftc.teamcode", ctor: ["HardwareMap,Pose2d"], make: (rt, hw, p) => new MecanumDrive(rt.host, p), fields: {localizer: "Localizer"}, methods: {actionBuilder: "TrajectoryActionBuilder(Pose2d)", updatePoseEstimate: "Object()"}}, Localizer: {methods: {getPose: "Pose2d()"}},
  TrajectoryActionBuilder: {pkg: RR, methods: {...Object.fromEntries("lineToX lineToY lineToXConstantHeading lineToYConstantHeading setTangent turn turnTo waitSeconds".split(" ").map(n => [n, "TrajectoryActionBuilder(double)"])), ...Object.fromEntries("lineToXLinearHeading lineToYLinearHeading lineToXSplineHeading lineToYSplineHeading".split(" ").map(n => [n, "TrajectoryActionBuilder(double,double)"])), strafeTo: "TrajectoryActionBuilder(Vector2d)", strafeToConstantHeading: "TrajectoryActionBuilder(Vector2d)", strafeToLinearHeading: "TrajectoryActionBuilder(Vector2d,double)", strafeToSplineHeading: "TrajectoryActionBuilder(Vector2d,double)", splineTo: "TrajectoryActionBuilder(Vector2d,double)", splineToConstantHeading: "TrajectoryActionBuilder(Vector2d,double)", splineToLinearHeading: "TrajectoryActionBuilder(Pose2d,double)", splineToSplineHeading: "TrajectoryActionBuilder(Pose2d,double)", setReversed: "TrajectoryActionBuilder(boolean)", stopAndAdd: "TrajectoryActionBuilder(Action)", afterTime: "TrajectoryActionBuilder(double,Action)", fresh: "TrajectoryActionBuilder()", endTrajectory: "TrajectoryActionBuilder()", build: "Action()"}}
};
LIB.NonNull = {pkg: "androidx.annotation"}; LIB.Override = {};
class Packet { constructor(h) { this.h = h; } put(k, v) { this.h.packet(k, v); } addLine() {} }

// ------------------------------------------------------------------ the robot controller: everything an OpMode inherits
export const blankPad = () => ({a: false, b: false, x: false, y: false, dpad_up: false, dpad_down: false, dpad_left: false, dpad_right: false, left_bumper: false, right_bumper: false, left_stick_button: false, right_stick_button: false, start: false, back: false, guide: false, left_stick_x: 0, left_stick_y: 0, right_stick_x: 0, right_stick_y: 0, left_trigger: 0, right_trigger: 0, get cross() { return this.a; }, get circle() { return this.b; }, get square() { return this.x; }, get triangle() { return this.y; }, rumble() {}});
export class Host {
  constructor(sim) { this.sim = sim; this.started = false; this.stopping = false; this.hardwareMap = null; this.telemetry = null; this.gamepad1 = blankPad(); this.gamepad2 = blankPad(); this.screen = []; this.log = []; this.planned = []; this.rrBusy = null; this.packetItems = {}; this.rt0 = 0; }
  ready() { this.hardwareMap = new HardwareMap(this); this.telemetry = new Telemetry(this); }          // like the real robot, these are null until INIT has built your object
  now() { return this.sim.t + this.rt.debt / 1000; }
  setPose(p) { if (this.sim.type === "field") Object.assign(this.sim.pose, {x: p.position.x, y: p.position.y, h: p.heading.a}); this.sim.yaw0 = p.heading.a; }
  publish(items) { this.screen = items.slice(); const nums = {}; for (const i of items) if (i.n !== null && Number.isFinite(i.n)) nums[i.k] = i.n; if (Object.keys(nums).length) { this.log.push({t: this.sim.t, v: nums}); if (this.log.length > 6000) this.log.shift(); } }
  packet(k, v) { const n = unbox(v); if (typeof n === "number") this.log.push({t: this.sim.t, v: {[k]: n}}); }
  flush() { if (this.telemetry.items.length) this.telemetry.update(); }
  *waitForStart() { this.flush(); while (!this.started && !this.stopping) yield; }
  *opModeIsActive() { this.rt.debt += 8; yield* this.rt.pay(); return this.started && !this.stopping; }
  *opModeInInit() { this.rt.debt += 8; yield* this.rt.pay(); return !this.started && !this.stopping; }
  isStopRequested() { return this.stopping; } isStarted() { return this.started; } *idle() { this.rt.debt += 1; yield* this.rt.pay(); } requestOpModeStop() { this.stopping = true; }
  *sleep(ms) { let left = ms; while (left > 0 && !this.stopping) { const d = Math.min(left, STEP_MS); this.rt.debt += d; left -= d; yield* this.rt.pay(); } }
  getRuntime() { return this.now() - this.rt0; } resetRuntime() { this.rt0 = this.now(); }
}
