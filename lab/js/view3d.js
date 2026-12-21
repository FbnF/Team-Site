// 3D drawing for the lab: the robot model (shared by the builder and the simulator), the field, and the test bench.
import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {FIELD, TPR} from "./sim.js";

const PIECE = {purple: 0x7c3aed, green: 0x16a34a, blue: 0x2563eb, red: 0xdc2626, yellow: 0xeab308, white: 0xf8fafc, none: 0x9aa5a8};
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: 0.6, metalness: 0.1, ...o});
const at = (o, x, y, z) => { o.position.set(x, z, -y); return o; };                         // robot/field coords (x fwd/east, y left/north, z up) -> three
const box = (l, w, h, c, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), c.isMaterial ? c : mat(c, o)); m.castShadow = m.receiveShadow = true; return m; };
const cyl = (r, h, c, axis = "z", seg = 28) => { const g = new THREE.CylinderGeometry(r, r, h, seg); if (axis === "y") g.rotateX(Math.PI / 2); if (axis === "x") g.rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, c.isMaterial ? c : mat(c)); m.castShadow = m.receiveShadow = true; return m; };
function label(text, {size = 5, color = "#0f3d3a", bg = "rgba(255,255,255,.92)"} = {}) {
  const c = document.createElement("canvas"), x = c.getContext("2d"), f = "600 44px system-ui, sans-serif"; x.font = f; const w = Math.ceil(x.measureText(text).width) + 36; c.width = w; c.height = 68; x.font = f; x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, 68, 16); x.fill(); x.fillStyle = color; x.textBaseline = "middle"; x.fillText(text, 18, 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false})); s.scale.set(size * w / 68, size, 1); s.renderOrder = 5; return s;
}
function dispose(o) { o.traverse(m => { m.geometry?.dispose(); for (const k of [m.material].flat()) if (k) { k.map?.dispose(); k.dispose(); } }); }

/** Robot built from a config. group sits on the floor, facing +x. pose(sim) moves its mechanisms. */
export function robotModel(cfg) {
  const g = new THREE.Group(), {l, w, h} = cfg.chassis, r = cfg.wheel.dia / 2, body = mat(cfg.colors.body), acc = mat(cfg.colors.accent), metal = mat(0xb4bcc2, {metalness: 0.5, roughness: 0.35}), dark = mat(0x1d2328), rubber = mat(0x2b2f33, {roughness: 0.95}), m = {wheels: []}, base = r * 0.75;
  const add = (o, x, y, z, p = g) => { p.add(at(o, x, y, z)); return o; };
  add(box(l - 1, w - 4.4, 0.3, metal), 0, 0, base);
  for (const s of [-1, 1]) { add(box(l, 0.35, h, body), 0, s * (w / 2 - 2.1), base + h / 2 - 0.4); add(box(l, 0.25, h, body), 0, s * (w / 2 - 0.15), base + h / 2 - 0.4); add(box(l, 0.1, 0.5, acc), 0, s * (w / 2), base + h - 0.9); }
  add(box(0.5, w - 4.4, h * 0.8, body), -l / 2 + 0.5, 0, base + h / 2 - 0.4);
  for (const [fx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {                               // order: LF, LR, RF, RR
    const W = new THREE.Group(); W.add(cyl(r * 0.8, 1.4, dark, "y")); W.add(cyl(r * 0.28, 1.6, acc, "y"));
    if (cfg.wheel.type === "mecanum") for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI, ro = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.19, 1.15, 3, 8), rubber); ro.castShadow = true; ro.position.set(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0); ro.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a), Math.cos(a), fx * sy).normalize()); W.add(ro); } else { const t = cyl(r, 1.3, rubber, "y"); W.add(t); W.add(box(r * 1.1, 1.5, 0.3, acc)); }
    add(W, fx * (l / 2 - r - 0.3), sy * (w / 2 - 1.15), r); m.wheels.push(W);
  }
  const top = base + h; const hub = add(box(4.5, 3.2, 1.2, 0xe8750a), -l / 2 + 4, w / 5.5, base + 0.8); hub.material.roughness = 0.8; add(box(5, 2.6, 1.6, 0x14181b), -l / 2 + 4, -w / 5.5, base + 1);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2, 3), acc); nose.rotation.z = -Math.PI / 2; nose.rotation.x = Math.PI / 2; add(nose, l / 2 - 1.6, 0, top + (cfg.lift.on ? -h + 0.6 : -h + 0.6));
  let carry = g, cx = l / 2 - 4;                             // what the arm or claw is bolted to
  if (cfg.lift.on) {
    const H = cfg.lift.height, rail = Math.max(6, H / 2 + 3); for (const s of [-1, 1]) add(box(0.8, 0.8, rail, metal), cx - 1, s * 4, base + rail / 2);
    add(box(0.8, 8.8, 0.8, metal), cx - 1, 0, base + rail); m.stage = new THREE.Group(); for (const s of [-1, 1]) add(box(0.5, 0.5, rail, 0x8a949b), cx - 1, s * 3.3, base + rail / 2, m.stage); add(box(0.5, 6.6, 0.6, acc), cx - 1, 0, base + rail, m.stage); g.add(m.stage);
    m.carriage = new THREE.Group(); add(box(1.2, 6, 2, acc), cx - 0.4, 0, 3, m.carriage); g.add(m.carriage); carry = m.carriage; m.H = H;
  }
  if (cfg.arm.on) { m.arm = new THREE.Group(); at(m.arm, cx, 0, 2 + (cfg.lift.on ? 1 : 0)); if (!cfg.lift.on) for (const s of [-1, 1]) add(box(1.4, 0.4, 4, body), cx, s * 1.2, 2.6); m.arm.add(cyl(0.7, 3, dark, "y")); const a = box(cfg.arm.length, 1, 1, metal); a.position.x = cfg.arm.length / 2; m.arm.add(a); carry.add(m.arm); }
  if (cfg.claw.on) {
    const c = new THREE.Group(); m.jaws = []; const bx = box(1.6, 2.6, 1.2, dark); c.add(bx); if (!cfg.arm.on) { const reach = box(4.4, 0.8, 0.8, metal); reach.position.x = -2.4; c.add(reach); }
    for (const s of [-1, 1]) { const j = new THREE.Group(); const f = box(3.2, 0.35, 1.1, acc); f.position.x = 1.6; j.add(f); const tip = box(0.4, 0.8, 1.1, acc); tip.position.set(3, 0, s * 0.3); j.add(tip); j.position.set(0.6, 0, -s * 0.9); c.add(j); m.jaws.push([j, s]); }
    if (cfg.arm.on) { c.position.x = cfg.arm.length; m.arm.add(c); m.clawOnArm = c; } else add(c, l / 2 + 1.4, 0, 2.2, carry);
  }
  if (cfg.intake.on) {
    m.roller = new THREE.Group(); m.roller.add(cyl(0.5, w - 2, metal, "y")); for (let k = -2; k <= 2; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * Math.PI, f = box(1.2, (w - 4) / 6, 0.18, acc); const p = new THREE.Group(); f.position.x = 1; p.add(f); p.rotation.z = a + k * 0.5; p.position.z = k * (w - 4) / 5; m.roller.add(p); }
    add(m.roller, l / 2 + 0.6, 0, 3.4); for (const s of [-1, 1]) add(box(4, 0.3, 1, body), l / 2 - 0.6, s * (w / 2 - 0.8), 3.4);
  }
  if (cfg.flywheel.on) {
    const x = -l / 2 + 5, z = Math.max(top + 4, 9.5); for (const s of [-1, 1]) add(box(5.5, 0.3, z - base + 1.5, body), x, s * 2.6, (z + base) / 2 + 0.6); m.fly = new THREE.Group(); m.fly.add(cyl(2, 1.6, rubber, "y")); m.fly.add(box(3.2, 1.7, 0.5, acc)); add(m.fly, x, 0, z);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 4.8, 24, 1, true, 0, Math.PI * 0.6), mat(cfg.colors.accent, {side: THREE.DoubleSide, transparent: true, opacity: 0.75})); hood.rotation.x = Math.PI / 2; const hg = new THREE.Group(); hg.add(hood); hg.rotation.z = Math.PI * 0.25 + (cfg.flywheel.angle - 50) * Math.PI / 180; add(hg, x, 0, z);
  }
  if (cfg.sensors.distance) { add(box(0.6, 1.8, 0.8, dark), l / 2 + 0.1, 0, base + 0.7); for (const s of [-1, 1]) add(cyl(0.25, 0.1, 0x7dd3fc, "x", 12), l / 2 + 0.45, s * 0.45, base + 0.7); }
  for (const p of cfg.parts) add(p.shape === "cyl" ? cyl(Math.max(p.l, p.w) / 2, p.h, p.color) : box(p.l, p.w, p.h, p.color), p.x, p.y, p.z + p.h / 2);
  const pose = sim => {
    if (!sim?.wheels) return; sim.wheels.forEach((q, i) => { m.wheels[i].rotation.z = -q.pos / TPR * 2 * Math.PI; }); const lh = sim.liftHeight;
    if (m.carriage) { m.carriage.position.y = lh; m.stage.position.y = lh / 2; } if (m.arm) { m.arm.rotation.z = sim.armAngle; if (m.clawOnArm) m.clawOnArm.rotation.z = -sim.armAngle; }
    if (m.jaws && sim.claw) for (const [j, s] of m.jaws) j.rotation.y = s * (1 - sim.claw.pos) * 0.6 ; if (m.roller && sim.intake) m.roller.rotation.z = -sim.intake.pos / TPR * 2 * Math.PI; if (m.fly && sim.fly) m.fly.rotation.z = -sim.fly.pos / 28 * 2 * Math.PI;
  };
  if (m.jaws) for (const [j, s] of m.jaws) j.rotation.y = s * 0.6;
  return {group: g, pose};
}

export class View {
  constructor(el) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({antialias: true, alpha: false}); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; el.prepend(r.domElement); r.domElement.setAttribute("aria-label", "3D view of the robot"); r.domElement.setAttribute("role", "img");
    this.s = new THREE.Scene(); this.s.background = new THREE.Color(0xe9f1f0); this.cam = new THREE.PerspectiveCamera(38, 1, 1, 1200); this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.maxPolarAngle = Math.PI / 2 - 0.03; this.ctl.enableDamping = false; this.ctl.minDistance = 15; this.ctl.maxDistance = 420;
    this.s.add(new THREE.HemisphereLight(0xffffff, 0x9db5b2, 1.9)); const d = this.sun = new THREE.DirectionalLight(0xffffff, 1.9); d.position.set(70, 160, 90); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, {left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400}); d.shadow.bias = -0.0006; this.s.add(d);
    this.world = new THREE.Group(); this.s.add(this.world); this.follow = false; new ResizeObserver(() => this.resize()).observe(el); this.resize(); this.ctl.addEventListener("change", () => { this.dirty = true; });
  }
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.dirty = true; if (this.home && !this.touched) this.look(this.home); }
  look(k) { this.home = k; const a = Math.max(1, 1.35 / this.cam.aspect), V = {iso: [[0, 148 * a, 150 * a], [0, 0, 9]], top: [[0, 236 * a, 0.01], [0, 0, 0]], lift: [[46 * a, 30 * a, 40 * a], [0, 13, 0]], robot: [[34 * a, 24 * a, 34 * a], [0, 5, 0]], bench: [[0, 20 * a, this.benchD * a], [0, 4, 0]]}[k] || [[0, 118, 128], [0, 0, 0]]; this.ctl.minPolarAngle = 0; this.cam.position.set(...V[0]); this.ctl.target.set(...V[1]); this.ctl.update(); this.dirty = true; }
  clear() { for (const c of [...this.world.children]) { this.world.remove(c); dispose(c); } this.robot = null; this.pieces = []; this.bench = null; this.trail = null; this.pathN = 0; }
  floor(size, tile) {
    const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"), n = size / tile, s = 1024 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? "#8d999b" : "#959fa1"; x.fillRect(i * s, j * s, s, s); x.strokeStyle = "#79868a"; x.lineWidth = 3; x.strokeRect(i * s, j * s, s, s); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({map: t, roughness: 1})); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
  }
  build(sim, opts = {}) {                                    // draw a fresh scene for this simulation
    this.clear(); this.sim = sim; const W = this.world;
    if (sim.type === "bench") { this.buildBench(sim); if (this.homeFor !== "bench") { this.homeFor = "bench"; this.look("bench"); } return this.update(); }
    W.add(this.floor(144, 24)); const wall = new THREE.MeshStandardMaterial({color: 0xcfe3e1, transparent: true, opacity: 0.35}), rail = mat(0x3a4a4d);
    for (const [x, y, l, w] of [[0, FIELD + 0.5, 146, 1], [0, -FIELD - 0.5, 146, 1], [FIELD + 0.5, 0, 1, 146], [-FIELD - 0.5, 0, 1, 146]]) { const g = box(l, w, 11, wall); g.castShadow = false; W.add(at(g, x, y, 5.5)); const t = box(l, w, 0.8, rail); W.add(at(t, x, y, 11.4)); }
    const E = at(label("East, +x", {size: 7}), 54, -80, 3), N = at(label("North, +y", {size: 7}), -56, 72, 17); W.add(E, N);
    for (const k of sim.scene.marks || []) { const R = k.r || 5, ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.9, R, 40), new THREE.MeshBasicMaterial({color: 0xf2c230, side: THREE.DoubleSide})); ring.rotation.x = -Math.PI / 2; W.add(at(ring, k.x, k.y, 0.12)); W.add(at(label(k.label), k.x, k.y + R + 5, 4)); }
    for (const g of sim.goals) { const b = new THREE.Mesh(new THREE.CylinderGeometry(g.r, g.r * 0.8, 8, 32, 1, true), mat(0x00a39a, {side: THREE.DoubleSide, transparent: true, opacity: 0.7})); W.add(at(b, g.x, g.y, g.h - 4)); W.add(at(cyl(1, g.h - 8, 0x3a4a4d), g.x, g.y, (g.h - 8) / 2)); W.add(at(label("Goal"), g.x, g.y, g.h + 6)); }
    this.robot = robotModel(sim.cfg); W.add(this.robot.group); this.pieces = sim.pieces.map(q => { const m = new THREE.Mesh(new THREE.SphereGeometry(q.r, 24, 16), mat(PIECE[q.color])); m.castShadow = true; W.add(m); return m; });
    const g = new THREE.BufferGeometry(); this.trailPts = new Float32Array(3 * 3000); g.setAttribute("position", new THREE.BufferAttribute(this.trailPts, 3)); g.setDrawRange(0, 0); this.trail = new THREE.Line(g, new THREE.LineBasicMaterial({color: 0xffffff})); this.trail.frustumCulled = false; this.trailN = 0; W.add(this.trail);
    const v = sim.scene.view || "iso"; if (this.homeFor !== v) { this.homeFor = v; this.touched = false; this.look(v); } this.update();
  }
  paths(planned) { if (!this.robot || planned.length === this.pathN) return; for (const pts of planned.slice(this.pathN)) { const c = new THREE.CatmullRomCurve3(pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1).map(p => new THREE.Vector3(p.x, 0.5, -p.y))); if (c.points.length < 2) continue; const t = new THREE.Mesh(new THREE.TubeGeometry(c, 120, 0.5, 6), new THREE.MeshBasicMaterial({color: 0xf2c230})); this.world.add(t); } this.pathN = planned.length; this.dirty = true; }
  update() {
    const s = this.sim; if (!s) return; this.dirty = true; if (this.bench) return this.bench(); if (!this.robot) return; const g = this.robot.group; g.position.set(s.pose.x, 0, -s.pose.y); g.rotation.y = s.pose.h; this.robot.pose(s);
    s.pieces.forEach((q, i) => { const m = this.pieces[i]; m.position.set(q.x, q.z, -q.y); m.visible = q.state !== "held" || true; });
    const n = this.trailN, a = this.trailPts; if (n < 3000 && (!n || Math.hypot(a[3 * n - 3] - s.pose.x, a[3 * n - 1] + s.pose.y) > 0.4)) { a.set([s.pose.x, 0.35, -s.pose.y], 3 * n); this.trailN++; this.trail.geometry.setDrawRange(0, this.trailN); this.trail.geometry.attributes.position.needsUpdate = true; }
    if (this.follow) { const t = this.ctl.target, dx = s.pose.x - t.x, dz = -s.pose.y - t.z; t.x += dx; t.z += dz; this.cam.position.x += dx; this.cam.position.z += dz; this.ctl.update(); }
  }
  buildBench(sim) {
    const W = this.world, items = [...Object.values(sim.motors), ...Object.values(sim.servos), ...Object.entries(sim.sensors).filter(([k]) => k !== "imu").map(([name, type]) => ({name, type}))], gap = 15, n = items.length, ups = []; this.benchD = 34 + n * 5;
    const wide = Math.max(46, n * gap + 20); const table = box(wide, 26, 1.5, 0xd9c7a8, {roughness: 0.9}); W.add(at(table, 0, 0, -0.8)); const fl = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(0xdfe9e7)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; W.add(at(fl, 0, 0, -18));
    items.forEach((d, i) => {
      const x = (i - (n - 1) / 2) * gap, g = new THREE.Group(); at(g, x, 0, 0); W.add(g); g.add(at(label(d.name, {size: 1.9}), 0, -8.5, 1.4));
      if (d.maxTps) { g.add(at(box(5, 5, 4, 0x3a4a4d), 0, 3, 2)); g.add(at(cyl(1.5, 6, 0x9aa5a8, "y"), 0, 2, 5.5)); const w = new THREE.Group(); w.add(cyl(4, 1, 0x00857d, "y", 40)); const s = box(3.4, 1.1, 0.8, 0xf2c230); s.position.x = 2; w.add(s); w.add(cyl(0.7, 1.4, 0x1d2328, "y")); g.add(at(w, 0, -2, 5.5)); ups.push(() => { w.rotation.z = -d.pos / TPR * 2 * Math.PI; }); } else if (d.type === "color") {
        g.add(at(box(4, 1, 5, 0x3a4a4d), 0, 3, 2.5)); g.add(at(box(3, 5, 1, 0x1d2328), 0, 0.5, 5)); const card = box(7, 5, 0.25, 0xffffff); g.add(at(card, 0, -1, 0.2)); const cone = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4.2, 24, 1, true), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.3})); g.add(at(cone, 0, -1, 2.4)); ups.push(() => { card.material.color.set(PIECE[sim.benchColor]); });
      } else if (d.type === "distance") { g.add(at(box(2, 3, 4, 0x1d2328), -6, 0, 2)); const b = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 16), mat(PIECE.purple)), beam = box(1, 0.15, 0.15, new THREE.MeshBasicMaterial({color: 0xef4444})); beam.castShadow = false; g.add(b, beam); ups.push(() => { const k = Math.min(sim.benchDistance, 24) * 0.45; at(b, -5 + k + 1.7, 0, 2.4); beam.scale.x = Math.max(0.01, k); at(beam, -5 + k / 2, 0, 2.4); }); } else { g.add(at(box(5, 3, 4.5, 0x1d2328), 0, 2, 2.25)); g.add(at(cyl(1, 1, 0x9aa5a8, "y"), 0, 0, 4)); const h = new THREE.Group(), a = box(6, 0.7, 1.1, 0x00857d); a.position.x = 2.5; h.add(a); h.add(cyl(0.9, 0.9, 0xf2c230, "y")); g.add(at(h, 0, -0.9, 4)); ups.push(() => { h.rotation.z = Math.PI - d.pos * Math.PI; }); }
    });
    this.bench = () => ups.forEach(f => f());
  }
  render() { if (!this.dirty) return; this.dirty = false; this.r.render(this.s, this.cam); }
  size() { this.robot && this.robot.group.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(this.robot.group), s = b.getSize(new THREE.Vector3()); return {l: s.x, w: s.z, h: s.y}; }
}
export {THREE, at, box, label};
