// The workbench: a Control Hub, a battery, and whatever parts are taken out of the bin (see devices.js). Drag a connector to plug it in.
// All sizes are in millimeters.
import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";
import {SPLINE_Y, HUB_Y, holeOver, splineNear} from "./claw.js";
import {SHAFT_NEAR} from "./shooter.js";

export const HUB = {x: 40, z: -35};
export const I2C_Z = k => -4.6 - k * 5.4;                       // I2C port k, on the hub's right edge
export const PORT_Z = [-16, -2.5, 11.3, 25.8];                    // motor ports 0 to 3, top to bottom like the real hub
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const POWER = V(HUB.x - 64, 26, HUB.z - 30);                // the battery port
const BATTERY_Z = -145;                                         // far enough back to leave room for a USB plug
const LOOSE = V(-62, 6, -122);
const USB_X = [-20, -5];                                        // in the end of the lid on the top edge, the one by the battery
export const RED = 0xc4231c, BLACK = 0x1b1c1e;

export const paint = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({color, roughness, metalness});

export function block(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(color));
  m.position.set(x, y, z);
  return m;
}

// a flat drawing laid on top of something
export function decal(w, d, draw, scale = 8) {
  const c = document.createElement("canvas");
  c.width = w * scale;
  c.height = d * scale;
  const g = c.getContext("2d");
  g.scale(scale, scale);
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({map: t, transparent: true, roughness: 0.7}));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function controlHub() {
  const hub = new THREE.Group();
  hub.add(block(143, 12, 103, 0x1a1b1d, 0, 6, 0));

  const s = new THREE.Shape(), w = 50, d = 44, c = 7;       // lid with cut corners
  [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]]
    .forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: 15, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 2}), paint(0x202124));
  lid.rotation.x = -Math.PI / 2;
  lid.position.set(-1.5, 12, -6);
  hub.add(lid);
  const top = decal(96, 84, g => {
    g.fillStyle = "#e0602b";
    g.beginPath(); g.moveTo(58, 0); g.lineTo(88, 0); g.lineTo(44, 84); g.lineTo(8, 84); g.fill();
    g.fillStyle = "#f4f4f2";
    g.beginPath(); g.moveTo(34, 37); g.lineTo(96, 37); g.lineTo(96, 62); g.lineTo(21, 62); g.fill();
    g.fillStyle = "#17181a";
    g.font = "italic 800 10px Arial, sans-serif";
    g.fillText("CONTROL", 36, 48.5);
    g.fillText("HUB", 31, 58.5);
  });
  top.position.set(-1.5, 28.1, -6);
  hub.add(top);

  hub.add(block(9, 9, 11, 0xe3b11f, -64, 16, -30));         // battery
  PORT_Z.forEach((z, i) => {
    if (i % 2) hub.add(block(19, 0.4, 13, 0xe0602b, -61.5, 12.1, z + 1.5));
    hub.add(block(9, 2, 9, 0xe9e8e3, -65, 13, z), block(1.4, 8, 9, 0xe9e8e3, -69, 15, z));
    for (const k of [-2, 2]) hub.add(block(1, 8, 1, 0xc9ccce, -64.5, 16, z + k));
    hub.add(block(8, 5, 4, 0xe9e8e3, -56.5, 14, z + 5.5));  // encoder port
    const n = decal(7, 7, g => { g.fillStyle = "#fff"; g.font = "700 7.5px Arial, sans-serif"; g.textAlign = "center"; g.fillText(i, 3.5, 6.2); }, 16);
    n.position.set(-56.5, 12.6, z - 1);
    hub.add(n);
  });
  for (let i = 0; i < 6; i++) hub.add(block(8, 5, 4, 0x0c0c0d, -40 + i * 10.5, 14, 45));
  for (let i = 0; i < 6; i++) {                             // servo ports 0 to 5
    const n = decal(6, 4.5, g => { g.fillStyle = "#fff"; g.font = "700 4.6px Arial, sans-serif"; g.textAlign = "center"; g.fillText(i, 3, 4); }, 20);
    n.position.set(-40 + i * 10.5, 12.5, 49.4);
    hub.add(n);
  }
  for (const [i, inside] of [[0, 0x111214], [1, 0x2f62c9]]) {        // USB 2.0 and USB 3.0, the blue one
    hub.add(block(12.5, 5.6, 6, 0xb9bdc0, USB_X[i], 19, -48.8), block(10, 1.6, 6.2, inside, USB_X[i], 18.4, -48.8));
    const n = decal(15, 4.5, g => { g.fillStyle = "#fff"; g.font = "700 3.4px Arial, sans-serif"; g.textAlign = "center"; g.fillText(i ? "USB 3.0" : "USB 2.0", 7.5, 3.5); }, 20);
    n.rotation.set(0, Math.PI, 0);                            // on the end of the lid, above the port
    n.position.set(USB_X[i], 25, -51.9);
    hub.add(n);
  }
  hub.add(block(64, 0.4, 8, 0xe0602b, -13.7, 12.1, 45));
  // the white 4 pin ports, top to bottom like REV's picture: RS485, I2C 3 to 0, digital, analog
  for (let i = 0; i < 14; i++) if (i !== 2 && i !== 7) hub.add(block(8, 5, 4.2, 0xe9e8e3, 57, 14, -37 + i * 5.4));
  hub.add(block(4, 0.4, 22, 0xe0602b, 66.5, 12.1, I2C_Z(0) - 8.1));
  for (let k = 0; k < 4; k++) {
    const n = decal(5, 5, g => { g.fillStyle = "#fff"; g.font = "700 4.6px Arial, sans-serif"; g.textAlign = "center"; g.fillText(k, 2.5, 4.2); }, 20);
    n.position.set(62.5, 12.5, I2C_Z(k));
    hub.add(n);
  }
  const i2c = decal(8, 4, g => { g.fillStyle = "#fff"; g.font = "700 3.4px Arial, sans-serif"; g.textAlign = "center"; g.fillText("I2C", 4, 3.2); }, 20);
  i2c.rotation.z = Math.PI / 2;
  i2c.position.set(66.5, 12.4, I2C_Z(0) - 8.1);
  hub.add(i2c);
  const led = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({color: 0x35d05a}));
  led.position.set(66, 12.6, -31);
  hub.add(led);
  for (const x of [-65, 65]) for (const z of [-45, 45]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.4, 20), paint(0xd5d7d8));
    hole.position.set(x, 12, z);
    hub.add(hole);
  }
  hub.position.set(HUB.x, 0, HUB.z);
  return hub;
}

// a wood bench top with a cutting mat on it, marked in inches
function workbench() {
  const g = new THREE.Group();
  const wood = decal(900, 600, c => {
    c.fillStyle = "#c9ab82";
    c.fillRect(0, 0, 900, 600);
    let seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let y = 0; y < 600; y += 60) {                     // planks, each with its own tone and grain
      c.fillStyle = `rgba(${rnd() < 0.5 ? "90,55,20" : "255,235,200"},${0.04 + rnd() * 0.1})`;
      c.fillRect(0, y, 900, 60);
      for (let i = 0; i < 26; i++) {
        const gy = y + rnd() * 60, bend = rnd() * 8 - 4;
        c.strokeStyle = `rgba(95,60,25,${0.05 + rnd() * 0.13})`;
        c.lineWidth = 0.3 + rnd() * 0.9;
        c.beginPath(); c.moveTo(0, gy); c.bezierCurveTo(300, gy + bend, 600, gy - bend, 900, gy + bend / 2); c.stroke();
      }
      c.fillStyle = "rgba(60,35,10,.45)";
      c.fillRect(0, y, 900, 0.8);
    }
  }, 2);
  wood.position.y = -2;
  const IN = 25.4, W = 15 * IN, D = 11 * IN;
  const mat = decal(W, D, c => {
    c.fillStyle = "#1d6f68";
    c.beginPath(); c.roundRect(0, 0, W, D, 6); c.fill();
    c.translate(IN / 2, IN / 2);
    for (let i = 0; i <= 28; i++) { c.fillStyle = `rgba(255,255,255,${i % 2 ? 0.13 : 0.34})`; c.fillRect(i * IN / 2 - 0.2, 0, 0.4, D - IN); }
    for (let i = 0; i <= 20; i++) { c.fillStyle = `rgba(255,255,255,${i % 2 ? 0.13 : 0.34})`; c.fillRect(0, i * IN / 2 - 0.2, W - IN, 0.4); }
    c.fillStyle = "rgba(255,255,255,.75)";
    c.font = "600 5.5px Arial, sans-serif";
    c.textAlign = "center";
    for (let i = 0; i <= 14; i++) c.fillText(i, i * IN, D - IN + 8);
    for (let i = 1; i <= 10; i++) c.fillText(i, -6, D - IN - i * IN + 2);
  }, 6);
  mat.position.set(2, -0.3, -34);
  for (const m of [wood, mat]) { m.material.roughness = 0.95; m.material.envMapIntensity = 0.55; m.receiveShadow = true; g.add(m); }
  return g;
}

function batteryPlug() {
  const g = new THREE.Group();
  g.add(block(9, 12, 11, 0xe9b818, 0, 0, 0), block(7, 4, 9, 0xd19f0c, 0, -7, 0));
  return g;
}

// 12 V pack, lying behind the hub with its lead coming out on the left
export function battery(z = BATTERY_Z) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.absarc(-12, 0, 11, Math.PI / 2, Math.PI * 1.5);
  s.absarc(12, 0, 11, -Math.PI / 2, Math.PI / 2);
  const pack = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: 128, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 3, curveSegments: 16}), paint(0x2b2e33, 0.45));
  pack.rotation.y = Math.PI / 2;
  g.add(pack);
  const label = decal(92, 22, c => {
    c.fillStyle = "#e8e6e0"; c.fillRect(0, 0, 92, 22);
    c.fillStyle = "#c4231c"; c.fillRect(0, 0, 92, 4);
    c.fillStyle = "#17181a"; c.font = "800 11px Arial, sans-serif"; c.fillText("12V", 5, 17);
    c.font = "600 5.5px Arial, sans-serif"; c.fillText("3000 mAh NiMH", 36, 16);
  });
  label.position.set(66, 12.8, 0);
  g.add(label);
  g.position.set(-14, 13, z);
  return g;
}

// Every place a connector can go on the hub. Parts add their own (a motor's bullet sockets, the programmer's pins).
const HUB_SPOTS = [
  {id: "power", at: POWER},
  ...PORT_Z.map((z, i) => ({id: "m" + i, label: i, at: V(HUB.x - 65, 19, HUB.z + z)})),
  ...[0, 1, 2, 3, 4, 5].map(i => ({id: "s" + i, r: 5, at: V(HUB.x - 40 + i * 10.5, 22, HUB.z + 45)})),
  ...[0, 1, 2, 3].map(k => ({id: "i" + k, r: 2.8, at: V(HUB.x + 57, 19.5, HUB.z + I2C_Z(k))})),
  ...USB_X.map((x, i) => ({id: "u" + (i + 2), r: 7, at: V(HUB.x + x, 19, HUB.z - 56)}))
];
// where parts can't go: the hub and the battery
const MAT = {x: [-186, 190], z: [-171, 103]};
const KEEP_OUT = [{x: [-36, 116], z: [-91, 21]}, {x: [-30, 122], z: [BATTERY_Z - 19, BATTERY_Z + 21]}];
// ---- the robot build: parts go wherever you put them, on field tiles ----
// goBILDA 1120 U-channel is 48 mm square with a hole every 24 mm, so parts snap to a 24 mm grid. The frame's top is at
// y = 0, where the Control Hub sits, and the axles are in the middle of the channel, at y = -24. The robot rests on its
// wheels once it has three, and on the frame before that.
const FLOOR = -72, H = HUB, TURN = Math.PI / 2, FIELD_HALF = 3 * 609.6;   // a full field: 6 by 6 tiles
const GRID = 24;                                              // goBILDA's hole spacing
const snap = (v, o) => o + Math.round((v - o) / GRID) * GRID;
const UP = V(0, 1, 0);
// a few gray foam field tiles, 24 inches square
function fieldTiles() {
  const T = 609.6, g = new THREE.Group(), S = FIELD_HALF * 2;
  const tile = decal(S, S, c => {
    c.fillStyle = "#8b8f93"; c.fillRect(0, 0, S, S);
    let seed = 3;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 30000; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,255,255"},0.05)`; c.fillRect(rnd() * S, rnd() * S, 3, 3); }
    c.fillStyle = "#6c7074";
    for (let i = 1; i < 6; i++) { c.fillRect(i * T - 3, 0, 6, S); c.fillRect(0, i * T - 3, S, 6); }
  }, 0.5);
  tile.position.set(H.x, FLOOR, H.z);
  for (const [x, z, w, d] of [[0, -1, S + 40, 20], [0, 1, S + 40, 20], [-1, 0, 20, S], [1, 0, 20, S]]) {   // the field's walls, 12 inches tall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 305, d), new THREE.MeshStandardMaterial({color: 0xdfe6ea, roughness: 0.2, transparent: true, opacity: 0.35}));
    wall.position.set(H.x + x * (FIELD_HALF + 10), FLOOR + 152, H.z + z * (FIELD_HALF + 10));
    g.add(wall);
  }
  tile.material.roughness = 0.95;
  tile.receiveShadow = true;
  g.add(tile);
  return g;
}

const VIEWS = {robotPorts: {at: V(HUB.x - 20, 10, HUB.z + 45), far: 640, fit: 1.1}, ports: {at: V(90, 10, -10), far: 250, fit: 1.1}, usb: {at: V(-5, 10, -30), far: 420, fit: 1.1, dir: V(-0.2, 0.9, -0.45)}};   // from behind, to see the top edge

/**
 * el: the box to draw in. make(kind, ctx): builds a part (see devices.js). onChange(wiring): after anything is plugged, unplugged,
 * added or taken away. allowed(): false blocks rewiring.
 * wiring says which spot each connector is in, or null. A connector is "battery" or "<part id>.<name>", like "motor1.plug".
 */
export function createBench(el, {make, onChange, allowed, onError, robot = false}) {
  const wiring = {battery: null};
  const batteryZ = robot ? H.z - 168 : BATTERY_Z, loose = robot ? V(-90, 8, H.z - 140) : LOOSE;
  const bounds = robot ? {x: [-420, 500], z: [-500, 420]} : MAT;

  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;                    // only redone when something has been moved
  const canvas = renderer.domElement;
  el.prepend(canvas);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(-90, 260, 120);
  sun.castShadow = true;
  scene.add(sun.target);
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.radius = 4;
  const lit = robot ? 420 : 200;
  Object.assign(sun.shadow.camera, {left: -lit, right: lit, top: lit, bottom: -lit, near: 10, far: 900});
  scene.add(sun);
  const table = robot ? fieldTiles() : workbench();
  scene.add(table);
  // the robot build: everything on the robot is in `stage`, which drives around the field. On the bench it is the scene itself.
  // `rig` is the robot itself. Its middle is where the Control Hub goes, and it turns around that.
  const stage = robot ? new THREE.Group() : scene, rig = new THREE.Group(), AXLE = V(H.x, 0, H.z);
  if (robot) {
    rig.position.copy(AXLE);
    stage.position.copy(AXLE).negate();
    rig.add(stage);
    scene.add(rig);
  }

  const camera = new THREE.PerspectiveCamera(28, 1, 10, robot ? 12000 : 3000);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = controls.enableZoom = false;
  controls.target.set(2, 0, -36);
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.1;
  canvas.style.touchAction = "pan-y";                       // a finger can still scroll the page past the bench
  let turned = false, dirty = true;
  const redraw = () => { dirty = renderer.shadowMap.needsUpdate = true; };
  controls.addEventListener("change", () => { dirty = true; });
  controls.addEventListener("start", () => { turned = true; });
  // the whole mat, or a closer look at one thing
  let view = null, gliding = false, driving = false;
  const goal = () => {
    const v = typeof view === "function" ? view() : VIEWS[view];
    return v ? {at: v.at, far: v.far * Math.max(1, v.fit / camera.aspect), dir: v.dir} : everything();
  };
  // close enough to see the hub and every part on the mat. A ball that's been shot doesn't count, so the camera stays put.
  function everything() {
    if (robot) {
      const p = stage.localToWorld(V(H.x, 0, H.z)), wide = driving ? 500 : 0;   // the middle of the robot, wherever it's gone
      return {at: V(p.x, 0, p.z), far: Math.max(1150, (230 + wide) / (Math.tan(14 * Math.PI / 180) * Math.min(1, camera.aspect)))};
    }
    const box = {x: [-40, 122], z: [BATTERY_Z - 19, 22]};
    for (const item of items.values()) if (!item.state?.spent) for (const a of ["x", "z"]) {
      box[a][0] = Math.min(box[a][0], item.body.position[a] + item.foot[a][0]);
      box[a][1] = Math.max(box[a][1], item.body.position[a] + item.foot[a][1]);
    }
    const w = box.x[1] - box.x[0], d = box.z[1] - box.z[0], t = Math.tan(14 * Math.PI / 180);
    return {at: V((box.x[0] + box.x[1]) / 2, 0, (box.z[0] + box.z[1]) / 2 + 6), far: Math.max(380, (w / 2 + 34) / (t * camera.aspect), (d * 0.43 + 34) / t)};
  }
  const FRONT = V(0, 0.86, 0.51).normalize();
  function glide(k) {                                        // k = 1 jumps straight there
    const g = goal(), {at, far} = g, dist = camera.position.distanceTo(controls.target);
    const now = camera.position.clone().sub(controls.target).normalize(), want = g.dir ? g.dir.clone().normalize() : turned ? null : FRONT;
    const d = want ? now.clone().lerp(want, k).normalize() : now;
    controls.target.lerp(at, k);
    camera.position.copy(controls.target).addScaledVector(d, dist + (far - dist) * k);
    controls.update();
    gliding = controls.target.distanceTo(at) > 0.3 || Math.abs(camera.position.distanceTo(controls.target) - far) > 0.5 || (want && d.angleTo(want) > 0.01);
    redraw();
  }
  const sized = new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    glide(1);
  });
  sized.observe(el);

  const hub = controlHub(), pack = battery(batteryZ);
  stage.add(hub, pack);
  const led = hub.children.find(m => m.geometry.type === "SphereGeometry");
  const shade = o => o.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true; });
  scene.traverse(m => { if (m.isMesh && m.parent !== table && !m.material.transparent) m.castShadow = m.receiveShadow = true; });
  const invisible = new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false});

  // ---- parts and their connectors ----
  const items = new Map();                                   // id -> part
  const plugs = {};                                          // connector -> {mesh, lift, loose(), accepts(spot), turn(spot), item}
  const hits = [];
  const ownSpots = new Map();                                // part id -> its spots
  const spotAt = s => typeof s.at === "function" ? s.at() : s.at;
  const allSpots = () => [...HUB_SPOTS, ...[...ownSpots.values()].flat()];
  const spotsFor = k => allSpots().filter(s => plugs[k].accepts(s.id));
  const findSpot = id => allSpots().find(s => s.id === id);

  function addPlug(k, p) {
    plugs[k] = p;
    wiring[k] = null;
    const grab = new THREE.Mesh(new THREE.SphereGeometry(11), invisible);
    grab.userData.part = k;
    p.mesh.add(grab);
    hits.push(grab);
    stage.add(p.mesh);
  }
  addPlug("battery", {mesh: batteryPlug(), loose: () => loose, lift: 30, accepts: id => id === "power"});
  shade(plugs.battery.mesh);

  let made = 0;
  const reframe = () => { if (!view) gliding = true; };
  // ---- the robot build: snapping, turning, and wheels on motor shafts ----
  const shaft = m => V(1, 0, 0).applyAxisAngle(UP, m.body.rotation.y);          // which way a motor's shaft points
  const wheelSpot = (m, w) => m.body.position.clone().addScaledVector(shaft(m), 50 + w.wheel.width / 2).setY(-24);   // through the channel wall
  const wheelOn = m => [...items.values()].find(i => i.on === m.id);
  // puts a part where it's allowed to be: on the grid, a wheel on a motor shaft if it's near one, the hub in the middle
  function settle(item) {
    const p = item.body.position;
    if (item.fixed) { p.copy(item.fixed); return; }
    p.y = item.rest ?? -24;
    if (item.wheel) {
      const m = [...items.values()].filter(o => o.kind.startsWith("drivemotor") && (!wheelOn(o) || wheelOn(o) === item))
        .map(o => ({o, d: wheelSpot(o, item).distanceTo(V(p.x, -24, p.z))})).sort((a, b) => a.d - b.d)[0];
      if (m && m.d < 90) {
        item.on = m.o.id;
        item.body.rotation.y = m.o.body.rotation.y;
        p.copy(wheelSpot(m.o, item));
        return;
      }
      item.on = null;
    }
    p.x = snap(p.x, H.x);
    p.z = snap(p.z, H.z);
    if (item.kind.startsWith("drivemotor")) { const w = wheelOn(item); if (w) { w.body.rotation.y = item.body.rotation.y; w.body.position.copy(wheelSpot(item, w)); } }
  }
  // stands on its wheels once it has three, or on the bottom of the frame
  function lift() {
    const wheels = [...items.values()].filter(i => i.wheel);
    rig.position.y = wheels.length >= 3 ? Math.max(...wheels.map(w => w.wheel.size / 2)) - 48 : -24;
  }
  // a new part with nowhere asked for: beside the robot, where it's out of the way
  function aside() {
    for (let k = 0; k < 40; k++) {
      const x = H.x + (k % 2 ? 420 : -420), z = H.z - 240 + Math.floor(k / 2) * 120;
      if (![...items.values()].some(i => Math.hypot(i.body.position.x - x, i.body.position.z - z) < 100)) return [x, z];
    }
    return [H.x - 420, H.z];
  }
  function turn(item) {
    if (item.fixed || (!robot && !item.turns)) return;
    if (!robot) {                                            // claw parts turn by 45 degrees. A beam on a hub turns on its bolt.
      if (item.on) item.rel += TURN / 2; else item.body.rotation.y += TURN / 2;
      footprint(item);
      if (!item.on) keepIn(item);
      item.changed = 2;
      place();
      return onChange(wiring);
    }
    item.body.rotation.y += TURN;
    settle(item);
    item.body.updateMatrixWorld(true);
    lift();
    place();
    onChange(wiring);
  }
  function add(kind, at, id) {
    if (robot && kind === "controlhub" && [...items.values()].some(i => i.kind === kind)) return null;
    if (!id) do id = kind.split(":")[0] + ++made; while (items.has(id));
    else made = Math.max(made, +id.match(/\d+$/)?.[0] || 0);
    const item = make(kind, {id, shade, redraw, onError, plugged: name => wiring[id + "." + name], holding: spot => Object.keys(wiring).find(k => wiring[k] === spot)});
    Object.assign(item, {id, kind, changed: 2});
    items.set(id, item);
    const box = new THREE.Mesh(new THREE.BoxGeometry(...item.grab.size), invisible);
    box.position.copy(item.grab.at || V(0, 0, 0));
    box.userData.part = "item:" + id;
    item.body.add(box);
    hits.push(box);
    stage.add(item.body, ...(item.extras || []));
    ownSpots.set(id, item.spots || []);
    for (const [name, p] of Object.entries(item.plugs || {})) addPlug(id + "." + name, {...p, item});
    if (robot) {
      const [x, z, r] = at || aside();
      item.body.position.set(x, 0, z);
      item.body.rotation.y = r || 0;
      if (kind === "controlhub") item.fixed = V(H.x, 0, H.z);
      settle(item);
      lift();
    } else {
      item.body.position.x = at?.[0] ?? item.home[0];
      item.body.position.z = at?.[1] ?? item.home[1];
      if (at?.[2]) item.body.rotation.y = at[2];
      footprint(item);
      if (!at) free(item);
      keepIn(item);
      bolt(item);
    }
    item.body.updateMatrixWorld(true);
    place();
    reframe();
    onChange(wiring);
    return item;
  }
  function remove(id) {
    const item = items.get(id);
    if (!item) return;
    for (const k of Object.keys(plugs)) if (plugs[k].item === item) {
      stage.remove(plugs[k].mesh);
      delete plugs[k];
      delete wiring[k];
    }
    const mine = (ownSpots.get(id) || []).map(s => s.id);
    for (const k of Object.keys(wiring)) if (mine.includes(wiring[k])) wiring[k] = null;
    ownSpots.delete(id);
    for (const k of Object.keys(wires)) if (k.startsWith(id + ".")) { stage.remove(wires[k]); wires[k].geometry.dispose(); delete wires[k]; }
    stage.remove(item.body, ...(item.extras || []));
    for (let i = hits.length - 1; i >= 0; i--) if (!hits[i].parent || !scene.getObjectById(hits[i].id)) hits.splice(i, 1);
    items.delete(id);
    if (robot) { for (const w of items.values()) if (w.on === id) { w.on = null; settle(w); } lift(); }
    place();
    reframe();
    onChange(wiring);
  }

  // ---- building a claw on the mat (claw.js): a hub dropped on a servo's spline goes on it, a beam dropped with a hole
  // over a hub bolts to it. world.js keeps them there as the servo turns.
  function bolt(item) {
    const p = item.body.position, all = [...items.values()];
    if (item.hub) {
      const s = splineNear(all.filter(i => i.kind === "servo"), p.x, p.z, s => all.some(h => h !== item && h.hub && h.on === s.id));
      item.on = s?.id || null;
      p.y = s ? SPLINE_Y : 0;
    }
    if (item.holes) {
      for (const h of all.filter(i => i.hub)) {
        const hole = holeOver(item, h.body.position.x, h.body.position.z);
        if (hole === null) continue;
        Object.assign(item, {on: h.id, hole, rel: item.body.rotation.y - h.body.rotation.y});
        return;
      }
      item.on = null;
    }
    if (item.radius) {                                       // a wheel goes on a bare motor shaft, a flywheel on a wheel
      const near = item.steel ? "hogback" : "flymotor";
      const under = all.find(o => o.kind === near && !all.some(w => w !== item && w.radius && w.on === o.id) && Math.hypot(o.body.position.x - p.x, o.body.position.z - p.z) < SHAFT_NEAR);
      item.on = under?.id || null;
      p.y = item.rests;
      item.changed = 2;
    }
  }
  // lifts a part off whatever it was bolted to, once it's dragged
  function unbolt(item) {
    if (!item.on || robot) return;
    item.on = null;
    if (item.hub) item.body.position.y = 0;
    if (item.radius) item.body.position.y = item.rests;
    if (!item.radius) for (const b of items.values()) if (b.on === item.id) b.on = null;   // a hub pulled off a servo takes its beams with it, loose
    footprint(item);
  }
  // how far a turned part reaches each way, from the way it's built
  function footprint(item) {
    const f = item.baseFoot ||= item.foot, c = Math.cos(item.body.rotation.y), s = Math.sin(item.body.rotation.y);
    const xs = [], zs = [];
    for (const x of f.x) for (const z of f.z) { xs.push(x * c + z * s); zs.push(-x * s + z * c); }
    item.foot = {x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)]};
  }

  // keeps a part on the mat and out of the hub. foot: how far it reaches each way from where it stands.
  const reach = (item, a) => item.body.position[a] + item.foot[a][0];
  function keepIn(item) {
    const p = item.body.position;
    for (const a of ["x", "z"]) p[a] = THREE.MathUtils.clamp(p[a], bounds[a][0] - item.foot[a][0], bounds[a][1] - item.foot[a][1]);
    for (const r of KEEP_OUT) {
      const lo = {x: reach(item, "x"), z: reach(item, "z")}, hi = {x: p.x + item.foot.x[1], z: p.z + item.foot.z[1]};
      if (lo.x > r.x[1] || hi.x < r.x[0] || lo.z > r.z[1] || hi.z < r.z[0]) continue;
      const moves = [["x", r.x[0] - hi.x], ["x", r.x[1] - lo.x], ["z", r.z[0] - hi.z], ["z", r.z[1] - lo.z]]
        .filter(([a, d]) => { const n = p[a] + d; return n + item.foot[a][0] >= MAT[a][0] && n + item.foot[a][1] <= MAT[a][1]; })
        .sort((m, n) => Math.abs(m[1]) - Math.abs(n[1]));
      if (moves[0]) p[moves[0][0]] += moves[0][1];
    }
  }
  const overlaps = (a, b) => ["x", "z"].every(k => reach(a, k) < b.body.position[k] + b.foot[k][1] + 6 && reach(b, k) < a.body.position[k] + a.foot[k][1] + 6);
  // a new part goes where it was asked to, or the nearest empty place
  function free(item) {
    const p = item.body.position, tries = [];
    keepIn(item);
    const want = p.clone();
    for (let x = MAT.x[0]; x <= MAT.x[1]; x += 16) for (let z = MAT.z[0]; z <= MAT.z[1]; z += 16) tries.push([x, z]);
    tries.sort((a, b) => Math.hypot(a[0] - want.x, a[1] - want.z) - Math.hypot(b[0] - want.x, b[1] - want.z));
    for (const [x, z] of [[want.x, want.z], ...tries]) {
      p.x = x; p.z = z;
      const was = p.clone();
      keepIn(item);
      if (p.distanceTo(was) < 0.1 && ![...items.values()].some(o => o !== item && overlaps(item, o))) return;
    }
    p.copy(want);
  }

  // where a part of this kind bolts on, for the rings. A part is held at `lift` while it's dragged, so it's never behind what it goes on.
  const liftOf = kind => ({servohub: SPLINE_Y + 8, beam: SPLINE_Y + HUB_Y + 6})[kind.split(":")[0]] ?? null;
  function mounts(kind, self) {
    const k = kind?.split(":")[0], all = [...items.values()].filter(i => i !== self), taken = o => all.some(i => i.on === o.id && !i.holes);
    const [on, y] = {servohub: ["servo", SPLINE_Y], beam: ["servohub", SPLINE_Y + HUB_Y], hogback: ["flymotor", 6], flywheel: ["hogback", 40]}[k] || [];
    return robot || !on ? [] : all.filter(i => i.kind === on && (k === "beam" ? i.on : !taken(i)))
      .map(i => ({id: "mount:" + i.id, r: 13, at: () => V(i.body.position.x, y, i.body.position.z)}));
  }
  const showMounts = (kind, self) => mounts(kind, self).forEach(s => { ringFor(s).visible = true; });

  // rings that show where the connector in your hand can go
  const rings = new Map();
  function ringFor(s) {
    if (!rings.has(s.id)) {
      const r = s.r || 8.5, m = new THREE.Mesh(new THREE.RingGeometry(r - 1, r + 1, 32), new THREE.MeshBasicMaterial({color: 0xffd34d, depthTest: false, transparent: true}));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 5;
      if (s.label !== undefined) {
        const n = decal(13, 13, g => { g.fillStyle = "#00695f"; g.font = "700 14px Arial, sans-serif"; g.textAlign = "center"; g.fillText(s.label, 6.5, 11.5); }, 16);
        n.rotation.x = 0;                                     // the ring is already lying flat
        n.position.x = -17;
        m.add(n);
      }
      stage.add(m);
      rings.set(s.id, m);
    }
    const m = rings.get(s.id);
    m.position.copy(spotAt(s));
    return m;
  }
  const hideRings = () => rings.forEach(m => { m.visible = false; m.scale.setScalar(1); });
  let hand = null, held = null;                             // what's being dragged, and where on the part it was grabbed
  const here = ringFor({id: "here", at: V(0, 0, 0)});       // marks the connector to pick up

  // wires
  const wires = {};
  const run = (k, color, size, ...pts) => {
    if (!wires[k]) {
      wires[k] = new THREE.Mesh(new THREE.BufferGeometry(), paint(color, 0.5));
      wires[k].castShadow = true;
      stage.add(wires[k]);
    }
    wires[k].geometry.dispose();
    const path = pts.length === 4 ? new THREE.CubicBezierCurve3(...pts) : new THREE.CatmullRomCurve3(pts, false, "centripetal");   // 4 points bend like a cable, more go through each one
    wires[k].geometry = new THREE.TubeGeometry(path, pts.length === 4 ? 36 : 24 * pts.length, size, 8);
  };
  function drawWires() {
    redraw();
    for (const item of items.values()) item.wires?.((k, color, ...pts) => run(item.id + "." + k, color, item.wire || 1.5, ...pts));
    const q = plugs.battery.mesh.position;
    for (const [k, c, dz] of [["batteryRed", RED, -2], ["batteryBlack", BLACK, 2]])
      run(k, c, 1.5, V(q.x, q.y + 5, q.z + dz), V(q.x - 2, q.y + 26, q.z + dz), V(-52, 16, batteryZ + dz * 2), V(-14, 14, batteryZ + dz * 2));
    if (robot) {                                             // the Control Hub part brings its own hub and battery; the plug comes with it
      const on = [...items.values()].some(i => i.kind === "controlhub");
      hub.visible = pack.visible = false;
      for (const o of [plugs.battery.mesh, wires.batteryRed, wires.batteryBlack]) o.visible = on;
      led.material.color.set(on && wiring.battery === "power" ? 0x35d05a : 0x3a3d40);
      for (const i of items.values()) if (i.led) i.led.material.color.copy(led.material.color);
    }
  }
  function place() {
    for (const [k, p] of Object.entries(plugs)) {
      const s = wiring[k] && findSpot(wiring[k]);
      if (!s && wiring[k]) wiring[k] = null;
      if (k === hand) continue;
      p.mesh.position.copy(s ? spotAt(s) : p.loose());
      p.mesh.rotation.set(...(s && p.turn?.(s.id) || [0, 0, 0]));
    }
    led.material.color.set(wiring.battery === "power" ? 0x35d05a : 0x3a3d40);
    point();
    drawWires();
  }
  // circles around the connector to pick up and the place it goes
  let target = null, onto = null;
  function point() {
    const on = target && plugs[target.k] && !hand && wiring[target.k] !== target.id;
    here.visible = !!on;
    hideRings();
    if (hand && movable(hand)) showMounts(movable(hand).kind, movable(hand));
    else if (onto && !hand) {
      showMounts(onto);
      const loose = [...items.values()].find(i => i.kind.split(":")[0] === onto.split(":")[0] && !i.on);     // they have one out, but it isn't on yet
      if (loose && mounts(onto).length) { here.visible = true; here.position.copy(loose.body.position).setY(loose.body.position.y + 8); }
    }
    if (!on) return redraw();
    const s = findSpot(target.id);
    if (s) ringFor(s).visible = true;
    here.position.copy(plugs[target.k].mesh.position).setY(plugs[target.k].mesh.position.y + 6);
    redraw();
  }
  function connect(k, to) {
    if (!plugs[k]) return;
    if (to !== null && to !== undefined) {
      for (const o of Object.keys(wiring)) {
        if (o === k || wiring[o] !== to) continue;
        wiring[o] = plugs[o].item && plugs[o].item === plugs[k].item && plugs[o].accepts(wiring[k]) ? wiring[k] : null;   // two ends of one part trade places
      }
    }
    wiring[k] = to ?? null;
    place();
    onChange(wiring);
  }
  place();

  // ---- dragging ----
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), ground = new THREE.Plane(V(0, 1, 0), -12), spot = V(0, 0, 0);
  const aim = e => {
    const r = canvas.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(mouse, camera);
  };
  const under = e => { aim(e); return ray.intersectObjects(hits)[0]?.object.userData.part; };
  const buttons = () => [...items.values()].flatMap(i => i.buttons || []);
  const button = e => { aim(e); return ray.intersectObjects(buttons())[0]?.object.userData.press; };
  const movable = k => k?.startsWith("item:") && !items.get(k.slice(5))?.fixed ? items.get(k.slice(5)) : null;
  let downAt = null, hover = null;
  const nearest = k => spotsFor(k).map(s => ({s, d: Math.hypot(spotAt(s).x - spot.x, spotAt(s).z - spot.z)})).sort((a, b) => a.d - b.d)[0];
  canvas.addEventListener("touchstart", e => { if (button(e.touches[0]) || under(e.touches[0])) e.preventDefault(); }, {passive: false});
  // ---- Measure: click two points on the robot, and it shows how far apart they are, in inches ----
  let measuring = false, ends = [], measured = 0;
  const tape = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: 0xffd34d, depthTest: false}));
  tape.renderOrder = 6;
  tape.visible = false;
  scene.add(tape);
  const dots = [0, 1].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 8), new THREE.MeshBasicMaterial({color: 0xffd34d, depthTest: false})); d.renderOrder = 6; d.visible = false; scene.add(d); return d; });
  const tag = Object.assign(document.createElement("div"), {className: "tape-label", hidden: true});
  const tool = Object.assign(document.createElement("button"), {type: "button", className: "measure-tool", textContent: "Measure", hidden: !robot});
  tool.setAttribute("aria-pressed", "false");
  el.append(tag, tool);
  function measure(on) {
    measuring = on;
    tool.setAttribute("aria-pressed", on);
    canvas.style.cursor = on ? "crosshair" : "";
    if (!on) { ends = []; tape.visible = tag.hidden = true; dots.forEach(d => { d.visible = false; }); redraw(); }
  }
  tool.onclick = () => measure(!measuring);
  const solid = () => { const out = []; scene.traverse(m => { if (m.isMesh && m.visible && m.material !== invisible && !m.material.transparent && m !== tape && !dots.includes(m) && m.parent !== table) out.push(m); }); return out; };
  function showTape() {
    const [a, b] = ends;
    dots.forEach((d, i) => { d.visible = !!ends[i]; if (ends[i]) d.position.copy(ends[i]); });
    tape.visible = ends.length === 2;
    tag.hidden = ends.length < 2;
    if (ends.length === 2) {
      tape.geometry.setFromPoints([a, b]);
      measured = a.distanceTo(b) / 25.4;
      tag.textContent = measured.toFixed(1) + " in";
      placeTag();
    }
    redraw();
    onChange(wiring);
  }
  function placeTag() {
    if (tag.hidden) return;
    const m = ends[0].clone().add(ends[1]).multiplyScalar(0.5).project(camera);
    tag.style.left = (m.x + 1) / 2 * 100 + "%";
    tag.style.top = (1 - m.y) / 2 * 100 + "%";
  }
  controls.addEventListener("change", placeTag);

  canvas.addEventListener("pointerdown", e => {
    if (measuring) {
      aim(e);
      const hit = ray.intersectObjects(solid())[0];
      if (!hit) return;
      e.stopImmediatePropagation();
      if (ends.length === 2) ends = [];
      ends.push(hit.point.clone());
      showTape();
      return;
    }
    const press = button(e), k = !press && under(e);
    if (press) { e.stopImmediatePropagation(); press(); return; }
    if (!k) return;
    e.stopImmediatePropagation();
    if (robot ? !allowed() : !movable(k) && !allowed()) return;
    if (robot && !movable(k) && k.startsWith("item:")) return;
    hand = k;
    downAt = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
    // drag at the height it plugs in at, so it lands where the pointer is
    ground.constant = -(movable(k) ? (robot ? movable(k).body.position.y : 12) : spotAt(spotsFor(k)[0]).y) - (robot ? rig.position.y : 0);
    if (movable(k)) {
      const item = movable(k), up = robot ? null : liftOf(item.kind);
      if (up !== null) ground.constant = -(item.body.position.y + 3);
      ray.ray.intersectPlane(ground, spot);
      if (robot) stage.worldToLocal(spot);
      held = item.body.position.clone().sub(spot);
      if (up !== null) ground.constant = -up;
      return;
    }
    here.visible = false;
    spotsFor(k).forEach(s => { ringFor(s).visible = true; });
    redraw();
  }, {capture: true});
  canvas.addEventListener("pointermove", e => {
    if (!hand) { const u = under(e); hover = movable(u); canvas.style.cursor = button(e) ? "pointer" : u && (!robot || hover || !u.startsWith("item:")) ? "grab" : ""; return; }
    canvas.style.cursor = "grabbing";
    aim(e);
    if (!ray.ray.intersectPlane(ground, spot)) return;
    if (robot) stage.worldToLocal(spot);
    const item = movable(hand);
    if (item) {                                             // slide it around the mat, but not into the hub
      if (item.on && !robot) {
        if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5) return;
        const was = item.body.position.clone();
        unbolt(item);
        held.x = was.x - spot.x;
        held.z = was.z - spot.z;
      }
      item.body.position.x = spot.x + held.x;
      item.body.position.z = spot.z + held.z;
      if (robot) { settle(item); lift(); } else keepIn(item);
      if (!robot) item.body.position.y = liftOf(item.kind) ?? item.body.position.y;
      item.moved?.();
      place();
      return;
    }
    spot.x = THREE.MathUtils.clamp(spot.x, bounds.x[0] + 6, bounds.x[1] - 5);
    spot.z = THREE.MathUtils.clamp(spot.z, bounds.z[0] + 6, bounds.z[1] - 3);
    plugs[hand].mesh.position.set(spot.x, plugs[hand].lift, spot.z);
    plugs[hand].mesh.rotation.set(0, 0, 0);
    const n = nearest(hand);
    spotsFor(hand).forEach(s => ringFor(s).scale.setScalar(s === n?.s && n.d < 14 ? 1.25 : 1));
    drawWires();
  });
  // let go of a lifted part: a hub that isn't over a servo goes down to the mat, right under the pointer
  function land(item, e) {
    if (item.holes) item.body.position.y = SPLINE_Y + HUB_Y;
    if (!item.hub || splineNear([...items.values()].filter(i => i.kind === "servo"), item.body.position.x, item.body.position.z, s => [...items.values()].some(h => h !== item && h.hub && h.on === s.id))) return;
    ground.constant = -3;
    aim(e);
    if (ray.ray.intersectPlane(ground, spot)) { item.body.position.x = spot.x + held.x; item.body.position.z = spot.z + held.z; }
    keepIn(item);
  }
  const drop = e => {
    if (!hand) return;
    const k = hand;
    hand = null;
    if (movable(k)) {
      if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5) turn(movable(k));   // a click, not a drag: turn it
      else if (!robot) { land(movable(k), e); bolt(movable(k)); place(); }
      reframe();
      return onChange(wiring);
    }
    hideRings();
    const n = nearest(k);
    connect(k, e.type === "pointerup" && n && n.d < 14 ? n.s.id : null);
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointerleave", () => { hover = null; });
  const onKey = e => {                              // R turns the part under the pointer, or the one being dragged
    if (e.key.toLowerCase() !== "r" || e.metaKey || e.ctrlKey || e.target.closest?.("input, textarea, select, .CodeMirror")) return;
    const item = movable(hand) || hover;
    if (item && (robot || item.turns) && allowed()) { e.preventDefault(); turn(item); }
  };
  addEventListener("keydown", onKey);
  canvas.addEventListener("pointercancel", drop);

  return {
    wiring, items, add, remove, connect, canvas, robot, turn,
    /** the last thing measured, in inches, and a way to turn Measure on or off */
    get measured() { return measured; }, measure,
    get busy() { return !!hand; },
    /** the part being dragged right now */
    get held() { return hand ? movable(hand) || null : null; },
    /** Takes the bench off the page and gives back the memory it used. A phone only has room for a few of these at once. */
    close() {
      sized.disconnect();
      removeEventListener("keydown", onKey);
      controls.dispose();
      canvas.remove();
      tag.remove();
      tool.remove();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.width = canvas.height = 0;
    },
    live: () => wiring.battery === "power",
    /** point("motor1.plug", "m0") circles the plug and motor port 0. point() clears it. */
    point(k, id) { target = k ? {k, id} : null; point(); },
    /** circles the places a part of this kind bolts on to, like "servohub". aimFor() clears them. */
    aimFor(kind) { onto = kind || null; point(); },
    /** look("ports") or look(() => ({at, far, fit})) moves in close, look() goes back to the whole mat */
    look(v) {
      if ((v || null) === view) return;
      view = v || null;
      gliding = true;
    },
    // where on the mat a point on the page is, or null if it's off the mat
    ground(x, y, kind = "") {
      aim({clientX: x, clientY: y});
      const p = V(0, 0, 0);
      const up = robot ? null : liftOf(kind);
      if (up !== null) {                                     // over something it bolts to? A hub or a beam is held above the mat
        ground.constant = -up;
        if (ray.ray.intersectPlane(ground, p)) {
          const near = mounts(kind).map(s => s.at()).find(s => Math.hypot(s.x - p.x, s.z - p.z) < 18);
          if (near) return [near.x, near.z];
          if (kind.startsWith("beam") && p.x >= bounds.x[0] && p.x <= bounds.x[1] && p.z >= bounds.z[0] && p.z <= bounds.z[1]) return [Math.round(p.x), Math.round(p.z)];
        }
      }
      ground.constant = robot ? -rig.position.y : 0;
      if (!ray.ray.intersectPlane(ground, p)) return null;
      if (robot) stage.worldToLocal(p);
      if (p.x < bounds.x[0] || p.x > bounds.x[1] || p.z < bounds.z[0] || p.z > bounds.z[1]) return null;
      return [Math.round(p.x), Math.round(p.z)];
    },
    draw() {
      if (gliding) glide(0.12);
      let shadows = false, changed = false;
      for (const item of items.values()) {
        if (item.changed) { changed = true; shadows ||= item.changed === 2; item.changed = 0; }
      }
      if (shadows) renderer.shadowMap.needsUpdate = true;
      if (!dirty && !changed) return;
      dirty = false;
      renderer.render(scene, camera);
    },
    /**
     * The robot build only. Moves the robot on the field by dx (mm to its right), dz (mm to its back) and turn (radians to
     * the left), all from where it is and the way it faces. It stops at the walls.
     * pose: where it is, x and z in mm from where it was built and h in radians.
     */
    move(dx, dz, turn) {
      const h = rig.rotation.y, p = rig.position, c = Math.cos(h), s = Math.sin(h);
      p.x += c * dx + s * dz;
      p.z += -s * dx + c * dz;
      rig.rotation.y = h + turn;
      const forward = dx || dz;
      const room = FIELD_HALF - 230;
      p.x = THREE.MathUtils.clamp(p.x, H.x - room, H.x + room);
      p.z = THREE.MathUtils.clamp(p.z, H.z - room, H.z + room);
      sun.position.set(-90 + p.x, 260, 120 + p.z);
      sun.target.position.set(p.x, 0, p.z);
      sun.target.updateMatrixWorld();
      if (driving && (forward || turn)) glide(0.08);
      redraw();
    },
    get pose() { return {x: rig.position.x - AXLE.x, z: rig.position.z - AXLE.z, h: rig.rotation.y}; },
    set pose({x = 0, z = 0, h = 0}) { rig.position.set(AXLE.x + x, rig.position.y, AXLE.z + z); rig.rotation.y = 0; this.move(0, 0, h); },
    /** on: the camera pulls back to show the field around the robot */
    set driving(on) { if (driving !== !!on) { driving = !!on; gliding = true; } },
    // where a connector, a spot or a part is on the page, for tests
    where(k, id) {
      const at = id !== undefined ? spotAt(findSpot(id)) : plugs[k] ? plugs[k].mesh.position : items.get(k).body.position;
      const p = (robot ? stage.localToWorld(at.clone()) : at.clone()).project(camera), r = canvas.getBoundingClientRect();
      return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height];
    }
  };
}
