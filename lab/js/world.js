// What the robot does with whatever is on the mat. The code finds things by name, like the real robot: the robot's
// configuration gives each port a name, and whatever is plugged into that port is what the code talks to.
// No drawing in here, so the tests can use it with stand-in parts.
import {TPR} from "./sim.js";
import {SPLINE_Y, HUB_Y, rect, overlap, beamPose} from "./claw.js";
import {BALL_R, WHEEL_R, WHEEL_W, WHEEL_Y, FLY_W, SPIN, MOTOR, spinUp, squeeze, kick} from "./shooter.js";

const PORTS = {motor: 4, servo: 6, i2c: 4, usb: 2};
const HUB_AT = {x: 40, z: -35};                            // the middle of a robot build, where its Control Hub goes (HUB in bench.js)
// the least squares fit of rows [a, b, c, v] for a*vx + b*vz + c*turn = v. A little pull toward 0 keeps it steady when
// the wheels leave a direction free, like sideways on omni wheels.
function fit(rows) {
  const scale = [1, 1, 300], M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0];
  for (const row of rows) for (let i = 0; i < 3; i++) {
    B[i] += row[i] / scale[i] * row[3];
    for (let j = 0; j < 3; j++) M[i][j] += row[i] / scale[i] * row[j] / scale[j];
  }
  for (let i = 0; i < 3; i++) M[i][i] += 1e-6;
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  return [0, 1, 2].map(k => det(M.map((r, i) => r.map((v, j) => j === k ? B[i] : v))) / D / scale[k]);
}
export function defaultConfig(change = {}) {
  const c = {
    motor: [0, 1, 2, 3].map(i => "motor" + i),
    servo: [0, 1, 2, 3, 4, 5].map(i => "servo" + i),
    i2c: [0, 1, 2, 3].map(() => ({kind: "", name: ""})),
    usb: [0, 1].map(() => ({kind: "", name: ""}))            // the USB 2.0 and 3.0 ports
  };
  for (const [k, ports] of Object.entries(change)) for (const [i, v] of Object.entries(ports)) c[k][i] = typeof v === "object" ? {...v} : v;
  return c;
}
// keeps only what makes sense, for a configuration read back from a visit
export function cleanConfig(saved, fallback) {
  const c = defaultConfig();
  for (const k of Object.keys(PORTS)) for (let i = 0; i < PORTS[k]; i++) {
    const v = saved?.[k]?.[i] ?? fallback[k][i];
    const kinds = k === "usb" ? USB_KINDS : ["color", "distance"];
    c[k][i] = k === "i2c" || k === "usb" ? {kind: kinds.includes(v?.kind) ? v.kind : "", name: String(v?.name ?? "")} : String(v ?? "");
  }
  return c;
}
// the robot's list of hardware, for the simulator
export const hardware = c => [
  ...c.motor.filter(Boolean).map(name => ({name, type: "motor"})),
  ...c.servo.filter(Boolean).map(name => ({name, type: "servo"})),
  ...[...c.i2c, ...c.usb].filter(d => d.kind && d.name).map(d => ({name: d.name, type: d.kind}))
];

// "m0" is motor port 0, "s3" servo port 3, "i1" I2C port 1, "u3" the USB 3.0 port, "servo2.servo" the pins on a programmer
export const portNumber = spot => /^[msiu]\d$/.test(spot || "") ? +spot[1] : null;
export const KIND_NAMES = {color: "color sensor", distance: "distance sensor"};
const DEFAULT_NAME = {color: "sensor_color", distance: "distance", limelight: "limelight", webcam: "Webcam 1"};
const USB_KINDS = ["limelight", "webcam"];
const WEBCAM = {x: 60, y: 46.8};                             // a C270 at 640 x 480, in degrees
// what each Limelight pipeline is set up to find, on this page. On a real one you set them up on its own web page.
export const PIPELINES = {0: "orange", 1: "blue"};
const FOV = {x: 54.5, y: 42};                                // the Limelight 3A's view, in degrees

const FAR = 819;                                             // what the 2m sensor reads when nothing is in range, in cm
const jitter = () => (Math.random() - 0.5) * 0.004;
const COLOR = {green: [0.12, 0.55, 0.22], blue: [0.10, 0.24, 0.62], red: [0.62, 0.13, 0.10], orange: [0.62, 0.36, 0.10]};
// FTC sends 600 to 2400 microseconds for positions 0 to 1, and goBILDA's servo turns 0.15 degrees a microsecond: 270 degrees
const RANGE = 270 * Math.PI / 180;
const angleOf = pos => -Math.PI / 2 - (pos - 0.5) * RANGE;   // where the horn points, from the servo's own front
const TURNS = 0.85;                                          // continuous mode, full speed, in turns a second

/** bench: {items: Map, wiring, live()}. config: from defaultConfig. */
export function createWorld(bench, config) {
  const all = () => [...bench.items.values()];
  const of = kind => all().filter(i => i.kind === kind || i.kind.split(":")[0] === kind);
  const motorParts = () => [...of("motor"), ...of("drivemotor"), ...of("flymotor")];
  const tprOf = item => item.tpr || TPR;                     // encoder ticks per turn of its shaft
  const spot = (item, plug = "plug") => item ? bench.wiring[item.id + "." + plug] ?? null : null;
  const inSpot = id => all().find(i => Object.keys(i.plugs || {}).some(p => bench.wiring[i.id + "." + p] === id));
  const on = s => s && (s.state === "init" || s.state === "running");

  // what a sensor on the mat reads right now. Zeros, or the far reading, when it has no power.
  function color(item) {
    if (!bench.live() || portNumber(spot(item)) === null) return {rgb: [0, 0, 0], alpha: 0};
    const sees = item.sees(of("block"));
    const k = sees ? Math.max(0, 1 - Math.max(0, sees.d - 5) / 95) ** 2 : 0;
    const p = COLOR[sees?.color] || [0, 0, 0];
    const v = x => Math.max(0, Math.min(1, 0.012 + x + jitter()));
    return {rgb: p.map(x => v(x * k * 0.6)), alpha: v(k * 0.7)};
  }
  function distance(item) {
    const sees = item && bench.live() && portNumber(spot(item)) !== null && item.sees(of("block"));
    return sees ? Math.round(Math.max(0, sees.d + (Math.random() - 0.5) * 2)) / 10 : FAR;   // it measures whole millimeters
  }
  // what the Limelight sees with this pipeline: the biggest block of that color, how far left or right (tx) and up or
  // down (ty) it is in degrees, and how much of the picture it fills (ta, in %). null when it isn't connected.
  function camera(item, pipeline) {
    if (!item || !bench.live() || portNumber(spot(item)) === null) return null;
    const want = PIPELINES[pipeline], c = item.body.position, lens = {x: c.x, y: 28, z: c.z - 9};
    let best = {valid: false, tx: 0, ty: 0, ta: 0};
    for (const b of of("block")) {
      const p = b.body.position, ahead = lens.z - p.z;      // it looks toward the back of the mat
      if (b.color !== want || ahead < 25) continue;
      const deg = Math.atan2(p.x - lens.x, ahead) * 180 / Math.PI, up = Math.atan2(15 - lens.y, ahead) * 180 / Math.PI;
      const size = 2 * Math.atan(15 / ahead) * 180 / Math.PI;
      if (Math.abs(deg) > FOV.x / 2 || Math.abs(up) > FOV.y / 2) continue;
      const ta = Math.min(100, size / FOV.x * size / FOV.y * 100);
      if (ta > best.ta) best = {valid: true, tx: deg, ty: up, ta};
    }
    const n = () => (Math.random() - 0.5) * 0.06;            // a little noise, like a real picture
    return best.valid ? {valid: true, tx: +(best.tx + n()).toFixed(2), ty: +(best.ty + n()).toFixed(2), ta: +(best.ta * (1 + n())).toFixed(2)} : best;
  }
  // the AprilTags this webcam can see, left to right, the way FTC's ftcPose reports them: x to the right, y straight
  // out of the lens, z up, in inches, and bearing (positive to the left) and elevation in degrees. Each tag has to be
  // all the way in the picture, and not hidden behind another one.
  function tags(item) {
    if (!item || !bench.live() || portNumber(spot(item)) === null) return null;
    const c = item.body.position, lens = {x: c.x - 8, y: 32, z: c.z - 13.4}, out = [];
    const all = of("apriltag").map((t, i) => ({t, i, p: t.body.position, ahead: lens.z - t.body.position.z}));
    for (const {t, i, p, ahead} of all) {
      if (ahead < 45) continue;
      const x = p.x - lens.x, z = t.tag.y - lens.y, half = Math.atan(t.tag.size / 2 / ahead) * 180 / Math.PI;
      if (Math.abs(Math.atan2(x, ahead) * 180 / Math.PI) + half > WEBCAM.x / 2 || Math.abs(Math.atan2(z, ahead) * 180 / Math.PI) + half > WEBCAM.y / 2) continue;
      if (all.some(o => o.t !== t && o.ahead < ahead && Math.abs((o.p.x - lens.x) / o.ahead - x / ahead) * ahead < 22)) continue;
      const n = () => (Math.random() - 0.5) * 0.04, X = x / 25.4 + n(), Y = ahead / 25.4 + n(), Z = z / 25.4;
      const r = v => Math.round(v * 100) / 100, deg = Math.PI / 180;
      out.push({id: i + 1, name: "Tag " + (i + 1), pose: {x: r(X), y: r(Y), z: r(Z), yaw: 0, pitch: 0, roll: 0, range: r(Math.hypot(X, Y)), bearing: r(Math.atan2(-X, Y) / deg), elevation: r(Math.atan2(Z, Y) / deg)}});
    }
    return out.sort((a, b) => a.pose.x - b.pose.x);
  }
  // the part the code gets when it reads this name, if it's plugged in where the configuration says
  function sensorFor(name, kind) {
    const usb = USB_KINDS.includes(kind), list = usb ? config.usb : config.i2c;
    const k = list.findIndex(d => d.name === name && d.kind === kind), item = k < 0 ? null : inSpot(usb ? "u" + (k + 2) : "i" + k);
    if (item?.kind === kind) return item;
    // a USB camera is found by its serial number, not its port, so it works in the other USB port too
    return usb && k >= 0 ? of(kind).find(i => /^u\d$/.test(spot(i) || "")) || null : null;
  }

  let wired = null;
  return {
    config, all, of, spot, inSpot, color, distance, camera, tags, FAR,
    /** the first part of this kind on the mat */
    main: kind => of(kind)[0] || null,
    /** the motor port's motor in the simulator, the one the code drives */
    simMotor: (session, port) => session?.sim.motors[config.motor[port]] || null,
    /** call once a new Session has been made */
    start(session) {
      for (const m of Object.values(session.sim.motors)) {
        if (session.sim.scene.motor) continue;               // the lesson already said how heavy it is
        m.ks = 0;                                            // 312 RPM is already the no-load speed, friction included
        if (bench.robot) m.tau = 0.3;                         // a whole robot takes longer to get going than a motor on its own
      }
      for (const item of motorParts()) {
        const n = portNumber(spot(item)), m = n === null ? null : session.sim.motors[config.motor[n]];
        if (m) m.vel = item.state.vel;
      }
      session.sim.readColor = name => color(sensorFor(name, "color")) || {rgb: [0, 0, 0], alpha: 0};
      session.sim.readDistance = name => { const s = sensorFor(name, "distance"); return (s ? distance(s) : FAR) / 2.54; };
      session.sim.readCamera = (name, pipeline) => camera(sensorFor(name, "limelight"), pipeline);
      session.sim.readTags = name => tags(sensorFor(name, "webcam"));
      wired = session;
    },
    /** one frame: sets up the wires, runs the code with step(), then moves everything on the mat */
    tick(dt, session, step = () => {}) {
      if (session && session !== wired) this.start(session);
      const live = bench.live();
      const motors = session ? session.sim.motors : {};
      for (const m of Object.values(motors)) m.wire = 0;
      const driven = new Map();
      for (const item of motorParts()) {
        const n = portNumber(spot(item)), m = n === null ? null : motors[config.motor[n]];
        if (!m) continue;
        m.wire = live ? item.polarity() : 0;
        if (item.tpr) {                                      // the 6000 RPM motor. The more it has to spin, the longer it takes.
          Object.assign(m, {rpm: MOTOR.rpm, ticksPerRev: item.tpr, maxTps: MOTOR.rpm / 60 * item.tpr, tau: spinUp(this.inertia(item))});
          m.coast = m.tau * 4;
        }
        driven.set(item, m);
      }
      step();
      for (const item of motorParts()) {
        const m = driven.get(item), s = item.state;
        if (m) {
          if (s.from !== m) { s.from = m; s.seen = m.pos; }
          s.turns += (m.pos - s.seen) / tprOf(item);
          s.seen = m.pos;
          s.vel = m.vel;
        } else {                                             // nothing driving it: it coasts to a stop
          s.from = null;
          s.vel -= s.vel * Math.min(1, dt / (item.tpr ? spinUp(this.inertia(item)) * 4 : 0.9));
          if (Math.abs(s.vel) < 8) s.vel = 0;
          s.turns += s.vel / tprOf(item) * dt;
        }
      }
      for (const p of of("programmer")) {
        p.update(dt);
        if (p.state.program) {                               // the P button was pressed: set the servo's mode
          const servo = inSpot(p.id + ".servo");
          if (servo?.kind === "servo") servo.state.mode = p.state.program;
          p.state.program = null;
        }
      }
      for (const item of of("servo")) this.servo(item, session, dt);
      this.pose();
      for (const b of of("ball")) this.roller(b, driven, dt);
      if (bench.robot) this.roll(dt);
      for (const item of all()) if (item.kind !== "programmer") item.update?.(dt);
    },
    /**
     * The robot build: works out how the robot moves from every wheel on it. A wheel on a motor shaft pushes along the way
     * it rolls. A normal wheel won't slide sideways and an omni wheel's rollers let it. A mecanum wheel's bottom roller spins
     * freely across itself, so the wheel only pushes along that roller, at 45 degrees. The robot moves whichever way fits all of them best.
     * A positive power rolls a wheel forward when its motor's shaft points right. Turn the motor around and the same
     * power rolls it backward, which is why drive code reverses the motors on one side.
     */
    roll(dt) {
      const wheels = all().filter(i => i.wheel), rows = [];
      const motorOf = w => w.on ? all().find(i => i.id === w.on) : null;
      for (const w of wheels) {
        const c = Math.cos(w.body.rotation.y), s = Math.sin(w.body.rotation.y);
        const a = [c, -s], d = [-s, -c];                     // its axle's direction, and the way it rolls for a positive power (x, z)
        const r = [w.body.position.x - HUB_AT.x, w.body.position.z - HUB_AT.z];
        const m = motorOf(w), speed = m ? m.state.vel / TPR * Math.PI * w.wheel.size : null;   // mm/s along d
        w.spin = {a, d, r, m};
        const row = (n, v) => rows.push([n[0], n[1], n[0] * r[1] - n[1] * r[0], v]);   // n . (vx + w z, vz - w x) = v
        if (w.wheel.grip === "traction") { row(a, 0); if (m) row(d, speed); }
        if (w.wheel.grip === "omni" && m) row(d, speed);
        if (w.wheel.grip === "mecanum" && m) {
          const h = w.wheel.slant, q = [a[0] + h * d[0], a[1] + h * d[1]].map(v => v / Math.SQRT2);   // along its bottom roller
          row(q, speed * (q[0] * d[0] + q[1] * d[1]));
        }
      }
      const twist = wheels.length >= 3 && rows.length ? fit(rows) : [0, 0, 0];   // fewer than three wheels: it's sitting on its frame
      const [vx, vz, spin] = twist;
      this.speed = Math.hypot(vx, vz);
      for (const w of wheels) {                                // every wheel turns as far as the ground under it goes
        const {d, r, m} = w.spin;
        w.state.turns = m ? m.state.turns : (w.state.turns || 0) + (d[0] * (vx + spin * r[1]) + d[1] * (vz - spin * r[0])) * dt / (Math.PI * w.wheel.size);
      }
      if (vx || vz || spin) bench.move(vx * dt, vz * dt, spin * dt);
      return twist;
    },
    // a servo only gets a signal from 0 to 1. What it does with it depends on its mode.
    servo(item, session, dt) {
      const where = spot(item), n = portNumber(where), s = item.state;
      let x = null;
      if (n !== null && where[0] === "s") {
        const sim = session?.sim.servos[config.servo[n]];
        if (on(session) && bench.live() && sim?.sent) x = sim.rev ? 1 - sim.target : sim.target;
      } else if (where) x = bench.items.get(where.replace(/\.servo$/, ""))?.state.signal ?? null;   // on a programmer's pins
      s.signal = x;
      if (x !== null) s.target = x;
      if (s.mode === "S") {
        s.speed = 0;
        const was = s.pos;
        if (x !== null) s.pos += Math.max(-1.4 * dt, Math.min(1.4 * dt, x - s.pos));
        if (s.pos !== was) {                                 // its fingers stop at whatever they run into, and it keeps pushing
          const got = this.reach(item, was, s.pos);
          s.pushing = got !== s.pos;
          s.pos = got;
        } else if (x === null || Math.abs(x - s.pos) < 1e-6) s.pushing = false;
        s.angle = angleOf(s.pos);
      } else {
        s.pushing = false;
        s.speed = x === null || Math.abs(x - 0.5) < 0.02 ? 0 : (x - 0.5) * 2;   // no signal, or close to the middle: stopped
        s.angle -= s.speed * TURNS * 2 * Math.PI * dt;
      }
    },
    // ---- a claw: servo hubs on servo splines, beams bolted to the hubs ----
    hubOf: beam => beam.on ? all().find(i => i.id === beam.on && i.hub) || null : null,
    servoOf(beam) { const h = this.hubOf(beam); return h?.on ? all().find(i => i.id === h.on) || null : null; },
    fingers(servo) { return of("beam").filter(b => this.servoOf(b) === servo); },
    beamRect: (b, at = b.body.position, r = b.body.rotation.y) => rect(at.x, at.z, r, b.length / 2, 4),
    blockRect: b => rect(b.body.position.x, b.body.position.z, b.body.rotation.y, 15, 15),
    // how far the servo can get from `from` toward `to` before one of its fingers runs into a tall block or another beam.
    // Something it's already touching doesn't stop it, so it can't get stuck.
    reach(servo, from, to) {
      const mine = this.fingers(servo);
      if (!mine.length) return to;
      const p = servo.body.position;
      const at = pos => mine.map(b => { const q = beamPose({x: p.x, z: p.z, r: servo.body.rotation.y + angleOf(pos)}, b); return this.beamRect(b, q, q.r); });
      const now = at(from);
      const things = [...of("tallblock").map(b => this.blockRect(b)), ...of("beam").filter(b => !mine.includes(b)).map(b => this.beamRect(b))]
        .filter(o => !now.some(f => overlap(f, o)));
      const n = Math.ceil(Math.abs(to - from) / 0.003);
      for (let i = 1; i <= n; i++) if (at(from + (to - from) * i / n).some(f => things.some(o => overlap(f, o)))) return from + (to - from) * (i - 1) / n;
      return to;
    },
    // puts every hub on its servo's spline and every beam on its hub
    pose() {
      this.spin();
      for (const s of of("servo")) if (s.horn) s.horn.visible = !all().some(h => h.hub && h.on === s.id);
      for (const h of all().filter(i => i.hub)) {
        const s = h.on && all().find(i => i.id === h.on);
        if (!s) { if (h.on) { h.on = null; h.body.position.y = 0; h.changed = 2; } continue; }
        const r = s.body.rotation.y + (s.state.angle || 0);
        if (h.body.position.x === s.body.position.x && h.body.position.z === s.body.position.z && h.body.rotation.y === r) continue;
        h.body.position.set(s.body.position.x, SPLINE_Y, s.body.position.z);
        h.body.rotation.y = r;
        h.changed = 2;
      }
      for (const b of of("beam")) {
        const h = this.hubOf(b);
        if (b.post) b.post.visible = !h;
        if (!h) { b.on = null; continue; }
        const q = beamPose({x: h.body.position.x, z: h.body.position.z, r: h.body.rotation.y}, b), y = h.body.position.y + HUB_Y;
        if (b.body.position.x === q.x && b.body.position.z === q.z && b.body.position.y === y && b.body.rotation.y === q.r) continue;
        b.body.position.set(q.x, y, q.z);
        b.body.rotation.y = q.r;
        b.changed = 2;
      }
    },
    // ---- a shooter: wheels on 6000 RPM motors, flywheels on the wheels, and a ball squeezed between a wheel and something ----
    wheelOn: motor => of("hogback").find(w => w.on === motor.id) || null,
    flyOn: wheel => wheel && of("flywheel").find(f => f.on === wheel.id) || null,
    inertia(motor) { const w = this.wheelOn(motor); return SPIN.rotor + (w ? SPIN.wheel : 0) + (this.flyOn(w) ? SPIN.flywheel : 0); },
    motorUnder: wheel => wheel.on ? all().find(i => i.id === wheel.on) || null : null,
    // puts wheels on their motors and flywheels on their wheels, and turns them
    spin() {
      const put = (item, x, y, z, turned) => {
        const p = item.body.position;
        if (p.x !== x || p.y !== y || p.z !== z) { p.set(x, y, z); item.changed = 2; }
        if (item.turning && item.turning.rotation.y !== turned) { item.turning.rotation.y = turned; item.changed ||= 1; }
      };
      for (const w of of("hogback")) {
        const m = this.motorUnder(w), p = (m || w).body.position;
        if (!m) w.on = null;
        w.turned = m ? -m.state.turns * 2 * Math.PI : w.turned || 0;
        put(w, p.x, m ? WHEEL_Y : WHEEL_W / 2, p.z, w.turned);
      }
      for (const f of of("flywheel")) {
        const w = f.on && all().find(i => i.id === f.on), p = (w || f).body.position;
        if (!w) f.on = null;
        f.turned = w ? w.turned : f.turned || 0;
        put(f, p.x, w ? p.y + (WHEEL_W + FLY_W) / 2 : FLY_W / 2, p.z, f.turned);
      }
    },
    /** the last ball that was shot: its speed in m/s, and the wheel's RPM before and after */
    shot: null,
    // one ball, one frame. After it's shot it flies off the mat, and comes back to where it started.
    roller(ball, driven, dt) {
      const p = ball.body.position, s = ball.state;
      if (bench.held === ball) { Object.assign(s, {vx: 0, vz: 0, away: 0, spent: false, why: ""}); return; }
      if (s.away) {
        s.away -= dt;
        if (s.away <= 0) { s.away = 0; ball.body.visible = true; p.x = ball.home[0]; p.z = ball.home[1]; ball.changed = 2; }
        return;
      }
      if (!s.spent) this.feed(ball, driven);
      if (!s.vx && !s.vz) return;
      p.x += s.vx * dt;
      p.z += s.vz * dt;
      ball.changed = 2;
      if (s.spent) {
        if (Math.hypot(p.x, p.z) > 700) { Object.assign(s, {vx: 0, vz: 0, away: 1}); ball.body.visible = false; }
        return;
      }
      const slow = Math.exp(-dt / 0.35);
      s.vx *= slow; s.vz *= slow;
      if (Math.hypot(s.vx, s.vz) < 5) s.vx = s.vz = 0;
      p.x = Math.max(-186 + BALL_R, Math.min(190 - BALL_R, p.x));               // a slow one stays on the mat
      p.z = Math.max(-171 + BALL_R, Math.min(103 - BALL_R, p.z));
    },
    feed(ball, driven) {
      const s = ball.state, at = {x: ball.body.position.x, z: ball.body.position.z}, D = 2 * Math.PI;
      const wheels = of("hogback").map(item => {
        const m = this.motorUnder(item), q = item.body.position;
        return {item, m, x: q.x, z: q.z, r: WHEEL_R, w: m ? -m.state.vel / m.tpr * D : 0};
      });
      s.why = "";
      for (const wheel of wheels) {
        const d = Math.hypot(at.x - wheel.x, at.z - wheel.z);
        if (Math.abs(wheel.w) < 5 || d >= WHEEL_R + BALL_R || d < 1) continue;
        const sides = wheels.filter(o => o !== wheel).map(o => {
          const dx = at.x - o.x, dz = at.z - o.z, k = o.r / (Math.hypot(dx, dz) || 1);
          return {x: o.x + dx * k, z: o.z + dz * k, w: o.w, cx: o.x, cz: o.z, wheel: o};
        });
        for (const o of [...of("tallblock"), ...of("block"), ...of("beam")]) {
          const q = o.holes ? this.beamRect(o) : this.blockRect(o), c = Math.cos(q.r), n = Math.sin(q.r), dx = at.x - q.x, dz = at.z - q.z;
          const u = Math.max(-q.hx, Math.min(q.hx, dx * c - dz * n)), v = Math.max(-q.hz, Math.min(q.hz, dx * n + dz * c));
          sides.push({x: q.x + u * c + v * n, z: q.z - u * n + v * c});
        }
        const hit = sides.map(o => ({o, v: squeeze(at, wheel, o)})).find(h => h.v);
        if (!hit) {                                          // nothing behind it: the wheel only knocks it away
          const nx = (at.x - wheel.x) / d, nz = (at.z - wheel.z) / d, edge = Math.max(-900, Math.min(900, wheel.w * WHEEL_R)) * 0.4;
          s.vx = nx * 250 + nz * edge;
          s.vz = nz * 250 - nx * edge;
          s.why = "loose";
          this.missed = "loose";
          return;
        }
        const speed = Math.hypot(...hit.v), both = Math.abs(hit.o.w || 0) >= 5;
        if (speed < 300) { s.why = this.missed = both ? "cancel" : ""; continue; }
        const rpm = w => Math.abs(w.m.state.vel) / w.m.tpr * 60, before = rpm(wheel);
        for (const w of both ? [wheel, hit.o.wheel] : [wheel]) {   // the speed the ball got came out of the wheel
          const lost = kick(speed, this.inertia(w.m), WHEEL_R, both ? 0.5 : 1) / D * w.m.tpr, sim = driven.get(w.m), v = w.m.state.vel;
          w.m.state.vel = Math.sign(v) * Math.max(0, Math.abs(v) - lost);
          if (sim) sim.vel = w.m.state.vel;
        }
        Object.assign(s, {vx: hit.v[0], vz: hit.v[1], spent: true});
        this.missed = "";
        this.shot = {n: (this.shot?.n || 0) + 1, speed: speed / 1000, before, after: rpm(wheel), wheels: both ? 2 : 1, heavy: !!this.flyOn(wheel.item)};
        return;
      }
    },
    /** the tall block the claw is on: how many beams touch it (and how many of those are on a servo), whether a servo is pushing on it, and if that holds it */
    grip() {
      let best = {touching: 0, moving: 0, pushing: false, held: false};
      for (const block of of("tallblock")) {
        const on = of("beam").filter(f => overlap(this.beamRect(f), this.blockRect(block), 1.5));
        const pushing = on.some(f => this.servoOf(f)?.state.pushing);
        const v = {touching: on.length, moving: on.filter(f => this.servoOf(f)).length, pushing, held: on.length >= 2 && pushing};
        if (v.held || (!best.held && v.touching > best.touching)) best = v;
      }
      return best;
    },
    // plugging a sensor into an I2C port nobody has set up gives that port a name, like adding it to the configuration
    autoName(item) {
      const s = spot(item), n = portNumber(s), usb = s?.[0] === "u", list = usb ? config.usb : config.i2c, k = usb ? n - 2 : n;
      if (n === null || !DEFAULT_NAME[item.kind] || (usb !== USB_KINDS.includes(item.kind)) || !list[k] || list[k].kind) return false;
      const used = new Set([...config.i2c, ...config.usb].map(d => d.name));
      let name = DEFAULT_NAME[item.kind];
      for (let i = 1; used.has(name); i++) name = item.kind === "webcam" ? "Webcam " + (i + 1) : DEFAULT_NAME[item.kind] + i;
      list[k] = {kind: item.kind, name};
      return true;
    }
  };
}
