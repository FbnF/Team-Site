// Robot physics for the Code Lab. Units: inches, seconds, radians. Field centre is (0,0), +x east, +y north,
// heading counter-clockwise from east (the RoadRunner convention). Nothing here is tied to one FTC season.

export const TPR = 537.7;                         // encoder ticks per output turn (goBILDA 5203-style 312 rpm)
export const FIELD = 72;                          // half of the 144 in field
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const DEFAULT_ROBOT = {
  name: "Lab Bot", chassis: {l: 16, w: 16, h: 3}, wheel: {type: "mecanum", dia: 3.78, rpm: 312},
  lift: {on: true, height: 24}, arm: {on: false, length: 12}, claw: {on: true}, intake: {on: true}, flywheel: {on: false, angle: 50, rpm: 4500},
  sensors: {distance: true, color: true}, colors: {body: "#20262e", accent: "#00a39a"}, parts: []
};

export class Motor {
  constructor(name, o = {}) {
    Object.assign(this, {name, rpm: 312, tau: 0.12, coast: 0.7, ks: 0.04, load: null, min: -Infinity, max: Infinity, ticksPerRev: TPR}, o);
    this.maxTps = this.rpm / 60 * this.ticksPerRev; this.power = 0; this.pos = 0; this.vel = 0; this.zero = 0; this.target = 0; this.dir = 1;
    this.brake = false; this.mode = "RUN_WITHOUT_ENCODER"; this.velTarget = null;
    this.wire = 1;                                           // 1 = red to red, -1 = leads swapped, 0 = not connected
  }
  /** the power from `lag` seconds ago: a real robot's commands take a loop or two to reach the motor, and that's what makes a big kP shake */
  lagged(dt) {
    if (!this.lag) return this.power;
    this.clock = (this.clock || 0) + dt; (this.sent ||= []).push([this.clock, this.power]);
    while (this.sent.length > 1 && this.sent[1][0] <= this.clock - this.lag) this.sent.shift();
    return this.sent[0][0] <= this.clock - this.lag ? this.sent[0][1] : 0;
  }
  get ticks() { return Math.round((this.pos - this.zero) * this.dir); }
  get busy() { return this.mode === "RUN_TO_POSITION" && Math.abs(this.target - (this.pos - this.zero) * this.dir) > 10; }
  step(dt, batt) {
    const load = this.load ? this.load(this) : 0; let u = this.lagged(dt) * this.dir;
    if (this.mode === "STOP_AND_RESET_ENCODER") u = 0;
    if (this.mode === "RUN_TO_POSITION") { const e = this.target * this.dir + this.zero - this.pos; u = clamp(e / 250, -1, 1) * Math.abs(this.power); if (Math.abs(e) < 4) u = 0; }
    const closed = this.velTarget !== null || (this.mode !== "RUN_WITHOUT_ENCODER" && u !== 0);
    const want = this.velTarget !== null ? this.velTarget * this.dir : u * this.maxTps; let v = this.vel;
    if ((u === 0 && this.velTarget === null) || !this.wire) {                // no power: brake holds, float spins down
      if (this.brake && this.wire) { v -= v * Math.min(1, dt / (this.tau * 0.75)); if (Math.abs(v) < 8 && Math.abs(load) < 0.2) v = 0; } else {
        const inf = Math.abs(load) > this.ks ? -(load - Math.sign(load) * this.ks) * this.maxTps : 0, rub = inf ? 0 : this.ks * this.maxTps * dt / this.coast;      // friction slows it down, and stops it once it's slow
        v += (inf - v) * dt / this.coast; v = inf ? v : Math.sign(v) * Math.max(0, Math.abs(v) - rub); if (Math.abs(v) < 8 && !inf) v = 0;
      }
    } else if (closed) {                                     // the hub's own velocity loop: fights load and battery sag up to full power
      const top = this.maxTps * Math.max(0, batt - Math.abs(load) * 0.5), t = this.wire < 0 ? -Math.sign(want) * top : clamp(want, -top, top); v += (t - v) * dt / this.tau;
    } else {                                                 // raw power: battery, gravity and friction all matter
      const d = u * this.wire * batt - load;
      if (Math.abs(v) < 12 && Math.abs(d) < this.ks) v = 0; else { const s = Math.abs(v) < 12 ? Math.sign(d) : Math.sign(v); v += ((d - this.ks * s) * this.maxTps - v) * dt / this.tau; }
    }
    this.vel = v; this.pos += v * dt;
    if (this.pos < this.min) { this.pos = this.min; this.vel = 0; } if (this.pos > this.max) { this.pos = this.max; this.vel = 0; }
  }
}

export class ServoSim {
  constructor(name, o = {}) { this.name = name; this.target = o.start ?? 0; this.pos = this.target; this.speed = 2.2; this.rev = false; this.cr = !!o.cr; this.power = 0; this.turn = 0; this.wire = true; }
  step(dt) { if (!this.wire) return; if (this.cr) { this.turn += this.power * 6 * dt; return; } const t = this.rev ? 1 - this.target : this.target; this.pos += clamp(t - this.pos, -this.speed * dt, this.speed * dt); }
}

const COLORS = {purple: [0.42, 0.22, 0.62], green: [0.12, 0.55, 0.22], blue: [0.10, 0.24, 0.62], red: [0.62, 0.13, 0.10], yellow: [0.62, 0.52, 0.10], white: [0.6, 0.6, 0.6], none: [0.03, 0.03, 0.03]};
export const PIECE_COLORS = Object.keys(COLORS).filter(c => c !== "none");

export class Sim {
  /** scene: {type:"field"|"bench", hw:[names], start:[x,y,deg], pieces:[[x,y,color]], goals:[{x,y,r,h,name}], battery, color, distance} */
  constructor(scene = {}, robot = DEFAULT_ROBOT) {
    this.scene = scene; this.cfg = robot; this.t = 0; this.type = scene.type || "field"; this.battery = scene.battery ?? 1; this.motors = {}; this.servos = {}; this.sensors = {};
    const [x, y, d] = scene.start || [0, 0, 0]; this.pose = {x, y, h: d * Math.PI / 180}; this.vel = {x: 0, y: 0, h: 0}; this.yaw0 = this.pose.h; this.follow = null; this.override = null;
    this.pieces = (scene.pieces || []).map(([x, y, color], i) => ({id: i, x, y, z: 1.4, vx: 0, vy: 0, vz: 0, r: 1.4, color, state: "floor"})); this.held = []; this.clawHeld = null; this.score = 0; this.goals = scene.goals || []; this.nextEject = 0; this.lastFeed = 0; this.shots = 0;
    this.benchColor = scene.color || "none"; this.benchDistance = scene.distance ?? 60;                // inches
    if (this.type === "bench") {
      for (const h of scene.hw || ["frontMotor"]) {             // a name, or {name, type} to say what it is
        const n = h.name ?? h, type = h.type || (/servo/i.test(n) ? "servo" : /color/i.test(n) ? "color" : /dist/i.test(n) ? "distance" : "motor");
        if (type === "servo") this.servos[n] = new ServoSim(n); else if (type === "motor") this.motors[n] = new Motor(n, {coast: 0.9, ...scene.motor}); else this.sensors[n] = type;
      }
      this.sensors.imu = "imu";
    } else this.buildRobot(robot);
  }
  buildRobot(c) {
    const W = o => ({rpm: c.wheel.rpm, tau: 0.14, coast: 0.35, ks: 0.045, ...o});
    this.wheels = ["leftFrontMotor", "leftRearMotor", "rightFrontMotor", "rightRearMotor"].map(n => (this.motors[n] = new Motor(n, W())));
    this.inPerTick = Math.PI * c.wheel.dia / TPR;
    if (c.lift?.on) { this.liftTicks = 3000; this.lift = this.motors.liftMotor = new Motor("liftMotor", {min: 0, max: 3000, load: () => 0.14, tau: 0.1, ks: 0.04, rpm: 435}); }
    if (c.arm?.on) this.arm = this.motors.armMotor = new Motor("armMotor", {min: -100, max: 1500, tau: 0.1, ks: 0.04, rpm: 60, load: m => 0.2 * Math.cos((m.pos / TPR) * 2 * Math.PI * 0.2)});
    if (c.intake?.on) this.intake = this.motors.intakeMotor = new Motor("intakeMotor", {coast: 0.4});
    if (c.flywheel?.on) { this.fly = this.motors.flywheelMotor = new Motor("flywheelMotor", {rpm: 6000, ticksPerRev: 28, tau: 0.45, coast: 2, ks: 0.02}); this.feeder = this.servos.feederServo = new ServoSim("feederServo"); }
    if (c.claw?.on) this.claw = this.servos.clawServo = new ServoSim("clawServo");
    if (c.sensors?.distance !== false) this.sensors.distance = "distance"; if (c.sensors?.color !== false) this.sensors.sensor_color = "color"; this.sensors.imu = "imu";
  }
  get armAngle() { return this.arm ? this.arm.pos / TPR * 2 * Math.PI * 0.2 : 0; }      // 5:1 gearbox after the encoder, 0 = level
  get liftHeight() { return this.lift ? this.lift.pos / this.liftTicks * this.cfg.lift.height : 0; }
  front(d = 0, side = 0) { const {x, y, h} = this.pose, l = this.cfg.chassis.l / 2 + d; return {x: x + Math.cos(h) * l - Math.sin(h) * side, y: y + Math.sin(h) * l + Math.cos(h) * side}; }

  step(dt) {
    this.t += dt; for (const m of Object.values(this.motors)) m.step(dt, this.battery); for (const s of Object.values(this.servos)) s.step(dt);
    if (this.type === "bench") return; this.drive(dt); this.handle(dt);
  }
  drive(dt) {
    const [lf, lr, rf, rr] = this.wheels, k = this.inPerTick, c = this.cfg, half = (c.chassis.l * 0.75 + c.chassis.w) / 2 * 0.95, p = this.pose; let vx, vy, w;
    const cmd = this.follow ? this.follow(this) : null;
    if (cmd) {                                               // RoadRunner is steering: move the body, then spin the wheels to match
      const a = Math.min(1, dt / 0.05); this.vel.x += (cmd.x - this.vel.x) * a; this.vel.y += (cmd.y - this.vel.y) * a; this.vel.h += (cmd.h - this.vel.h) * a;
      const C = Math.cos(p.h), S = Math.sin(p.h); vx = this.vel.x * C + this.vel.y * S; vy = -this.vel.x * S + this.vel.y * C; w = this.vel.h;
      [[lf, vx - vy - w * half], [lr, vx + vy - w * half], [rf, vx + vy + w * half], [rr, vx - vy + w * half]].forEach(([m, v]) => { m.vel = v / k; });
    } else {
      const [a, b, d, e] = [lf.vel * k, lr.vel * k, rf.vel * k, rr.vel * k], mec = c.wheel.type === "mecanum";
      vx = (a + b + d + e) / 4; vy = mec ? (-a + b + d - e) / 4 * 0.88 : 0; w = (-a - b + d + e) / (4 * (mec ? half : c.chassis.w / 2 * 1.35));
      const C = Math.cos(p.h), S = Math.sin(p.h); this.vel = {x: vx * C - vy * S, y: vx * S + vy * C, h: w};
    }
    p.x += this.vel.x * dt; p.y += this.vel.y * dt; p.h = wrap(p.h + this.vel.h * dt);
    const C = Math.abs(Math.cos(p.h)), S = Math.abs(Math.sin(p.h)), ex = (c.chassis.l * C + c.chassis.w * S) / 2, ey = (c.chassis.l * S + c.chassis.w * C) / 2;
    this.hitWall = Math.abs(p.x) > FIELD - ex || Math.abs(p.y) > FIELD - ey; p.x = clamp(p.x, ex - FIELD, FIELD - ex); p.y = clamp(p.y, ey - FIELD, FIELD - ey);
  }
  bump(dx = 5, dy = 5, dh = 0.25) { if (this.type === "field") { this.pose.x += dx; this.pose.y += dy; this.pose.h = wrap(this.pose.h + dh); } }
  local(q) { const {x, y, h} = this.pose, dx = q.x - x, dy = q.y - y; return {f: dx * Math.cos(h) + dy * Math.sin(h), s: -dx * Math.sin(h) + dy * Math.cos(h)}; }
  handle(dt) {                                               // game pieces: push, intake, claw, launch, score
    const c = this.cfg, L = c.chassis.l / 2, W = c.chassis.w / 2, spin = this.intake ? this.intake.vel / this.intake.maxTps : 0;
    for (const q of this.pieces) {
      if (q.state === "air") {
        q.vz -= 386.1 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const z0 = q.z; q.z += q.vz * dt;
        for (const g of this.goals) if (q.vz < 0 && z0 >= g.h && q.z <= g.h && Math.hypot(q.x - g.x, q.y - g.y) < g.r) { q.state = "scored"; q.x = g.x; q.y = g.y; q.z = Math.max(q.r, g.h - 2); this.score++; }
        if (q.state === "air" && q.z < q.r) { q.z = q.r; if (Math.abs(q.vz) > 40) { q.vz *= -0.45; q.vx *= 0.7; q.vy *= 0.7; } else { q.state = "floor"; q.vz = 0; } }
        for (const a of ["x", "y"]) if (Math.abs(q[a]) > FIELD - q.r) { q[a] = Math.sign(q[a]) * (FIELD - q.r); q["v" + a] *= -0.4; } continue;
      }
      if (q.state !== "floor") continue;
      const f = Math.exp(-dt / 0.35); q.x = clamp(q.x + q.vx * dt, q.r - FIELD, FIELD - q.r); q.y = clamp(q.y + q.vy * dt, q.r - FIELD, FIELD - q.r); q.vx *= f; q.vy *= f;
      const {f: lx, s: ly} = this.local(q);
      if (this.intake && spin > 0.08 && lx > L - 3 && lx < L + 3.5 && Math.abs(ly) < W && this.held.length < 3) { q.state = "held"; this.held.push(q); continue; }
      const px = L + q.r - Math.abs(lx), py = W + q.r - Math.abs(ly);   // pushed by the chassis
      if (px > 0 && py > 0) { const h = this.pose.h, [a, b] = px < py ? [Math.sign(lx) * px, 0] : [0, Math.sign(ly) * py]; q.x += a * Math.cos(h) - b * Math.sin(h); q.y += a * Math.sin(h) + b * Math.cos(h); q.vx = this.vel.x; q.vy = this.vel.y; }
    }
    if (spin < -0.08 && this.held.length && this.t > this.nextEject) {
      const q = this.held.pop(), at = this.front(5), h = this.pose.h; Object.assign(q, {state: "floor", x: at.x, y: at.y, z: q.r, vx: Math.cos(h) * 25 - Math.sin(h) * 75, vy: Math.sin(h) * 25 + Math.cos(h) * 75}); this.nextEject = this.t + 0.35; this.ejected = (this.ejected || []).concat(q.color);
    }
    if (this.fly && this.feeder.pos > 0.6 && this.lastFeed <= 0.6 && this.held.length) {
      const q = this.held.shift(), sp = Math.abs(this.fly.vel) / 28 * Math.PI * 4 * 0.5, a = c.flywheel.angle * Math.PI / 180, h = this.pose.h, at = this.front(-4);
      Object.assign(q, {state: "air", x: at.x, y: at.y, z: 14, vx: Math.cos(h) * Math.cos(a) * sp + this.vel.x, vy: Math.sin(h) * Math.cos(a) * sp + this.vel.y, vz: Math.sin(a) * sp}); this.fly.vel *= 0.86; this.shots++;
    }
    if (this.feeder) this.lastFeed = this.feeder.pos;
    if (this.claw) {                                         // claw: 0 = open, 1 = closed
      const closed = this.claw.pos > 0.6, hz = this.clawPoint();
      if (closed && !this.clawHeld && !this.clawWas && hz.z < 6) { const q = this.pieces.find(q => q.state === "floor" && Math.hypot(q.x - hz.x, q.y - hz.y) < 4.5); if (q) { q.state = "claw"; this.clawHeld = q; } }
      if (this.clawHeld) { Object.assign(this.clawHeld, {x: hz.x, y: hz.y, z: hz.z}); if (!closed) { Object.assign(this.clawHeld, {state: "air", vx: 0, vy: 0, vz: 0}); this.clawHeld = null; } } this.clawWas = closed;
    }
    for (const q of this.held) { q.x = this.pose.x; q.y = this.pose.y; q.z = 5 + 3 * this.held.indexOf(q); }
  }
  clawPoint() { const r = this.arm ? Math.cos(this.armAngle) * this.cfg.arm.length - 4 : 3.5, p = this.front(r); return {...p, z: 2 + this.liftHeight + (this.arm ? Math.max(0, Math.sin(this.armAngle)) * this.cfg.arm.length : 0)}; }
  readDistance() {                                           // inches; 2 m range like the REV sensor
    if (this.type === "bench") return this.benchDistance; const o = this.front(0), dx = Math.cos(this.pose.h), dy = Math.sin(this.pose.h); let best = Infinity;
    if (dx) best = Math.min(best, ((dx > 0 ? FIELD : -FIELD) - o.x) / dx); if (dy) best = Math.min(best, ((dy > 0 ? FIELD : -FIELD) - o.y) / dy);
    for (const q of this.pieces) if (q.state === "floor") { const rx = q.x - o.x, ry = q.y - o.y, t = rx * dx + ry * dy, d = Math.abs(-rx * dy + ry * dx); if (t > 0 && d < q.r + 0.6) best = Math.min(best, Math.max(0, t - q.r)); }
    return best > 78.7 ? 322 : Math.max(0, best);
  }
  readColor() { const c = this.type === "bench" ? this.benchColor : this.held.length ? this.held[this.held.length - 1].color : "none"; return {rgb: COLORS[c] || COLORS.none, alpha: c === "none" ? 0.05 : 0.8, name: c}; }
  stopAll() { for (const m of Object.values(this.motors)) { m.power = 0; m.velTarget = null; } for (const s of Object.values(this.servos)) s.power = 0; this.follow = null; }
}
