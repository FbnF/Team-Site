// The parts in the bin. Each kind builds one part and returns:
//   body: what you slide around the mat. home: [x, z] where it goes if you don't drop it somewhere. foot: how far it reaches
//   from where it stands, so it stays on the mat. grab: the box you pick it up by.
//   plugs: its connectors {mesh, lift: height while dragging, loose(): where it lies unplugged, accepts(spot), turn(spot)}.
//   spots: places on it that other connectors go. wires(run): draws its wires. update(dt): moves what moves, after the
//   simulator (world.js) has changed its `state`. Sets `changed` when it needs drawing again (2: and its shadow).
// Hub spots are "power", "m0" to "m3" (motor ports), "s0" to "s5" (servo ports) and "i0" to "i3" (I2C ports).
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {V, RED, BLACK, HUB, paint, block, decal, controlHub, battery} from "./bench.js";
import {SPLINE_Y, HUB_Y, PITCH} from "./claw.js";
import {BALL_R, WHEEL_R, WHEEL_W, WHEEL_Y, FLY_R, FLY_W, MOTOR} from "./shooter.js";

THREE.Cache.enabled = true;                                 // every motor is the same file, so only download it once

// what's in the bin, in order. Blocks come in four colors.
// ---- robot build parts. Each is built pointing along +x; the frame's seat turns it into place. ----
const ALU = 0xb9bdc1, TURN_Q = Math.PI / 4;
// goBILDA's pattern on a channel face: a 14 mm hole every 24 mm, with four small holes on the 16 mm pattern around it
function holes(length) {
  const t = new THREE.CanvasTexture((() => {
    const c = document.createElement("canvas"), k = 4;
    c.width = 24 * k; c.height = 48 * k;
    const g = c.getContext("2d");
    g.fillStyle = "#bfc3c7"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#2c2f33";
    const dot = (x, y, r) => { g.beginPath(); g.arc(x * k, y * k, r * k, 0, 7); g.fill(); };
    dot(12, 24, 7);
    for (const [x, y] of [[4, 16], [20, 16], [4, 32], [20, 32]]) dot(x, y, 2);
    for (const y of [8, 40]) dot(12, y, 2);
    return c;
  })());
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(length / 24, 1);
  return new THREE.MeshStandardMaterial({map: t, roughness: 0.45, metalness: 0.55});
}
function uChannel(length) {
  const g = new THREE.Group(), face = holes(length), plain = paint(ALU, 0.45, 0.55);
  const base = new THREE.Mesh(new THREE.BoxGeometry(length, 48, 2.5), [plain, plain, plain, plain, face, face]);
  base.position.z = 22.75;                                   // the closed side; the open side faces -z
  g.add(base);
  for (const y of [-22.75, 22.75]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(length, 2.5, 48), [plain, plain, face, face, plain, plain]);
    f.position.y = y;
    g.add(f);
  }
  return g;
}
function wheelOf(radius, width, tread, core) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 40), paint(tread, 0.9));
  const hubDisc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius * 0.7, width + 0.6, 32), paint(core, 0.5, 0.3));
  const sonic = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, width + 6, 6), paint(ALU, 0.35, 0.7));
  for (const m of [tire, hubDisc, sonic]) { m.rotation.z = Math.PI / 2; g.add(m); }
  return g;
}

// A USB cable from a camera's side (sx, sy on its body) to a USB-A plug for the hub's top edge
function usbCable(body, plugged, shade, sx, sy) {
  const plug = new THREE.Group();
  plug.add(block(12, 4.5, 9, 0xc9ccce, 0, 0, 5), block(15, 7, 14, 0x17181a, 0, 0, -6));     // metal goes into the port, cable out the back
  shade(plug);
  return {
    wire: 1.6,
    plugs: {plug: {mesh: plug, lift: 24, loose: () => at(body, sx + 17, 4, -34), accepts: s => /^u\d$/.test(s)}},
    wires(run) {
      const p = plug.position, b = body.position, on = plugged("plug");
      if (!on || b.z < HUB.z - 56) return run("usb", BLACK, V(b.x + sx, sy, b.z), V(b.x + sx + 22, sy - 2, b.z), V(p.x, p.y + 8, p.z - 30), V(p.x, p.y, p.z - 13));
      const side = b.x < HUB.x ? HUB.x - 82 : HUB.x + 82;    // around the hub's side, then along its top edge
      run("usb", BLACK, V(b.x + sx, sy, b.z), V(b.x + sx + 14, 4, b.z), V(side, 3, Math.min(b.z, HUB.z + 40)), V(side, 3, p.z - 22), V(p.x - 10, p.y - 10, p.z - 24), V(p.x, p.y, p.z - 13));
    }
  };
}

export const BIN = [
  {kind: "motor", name: "Yellow Jacket motor", part: "goBILDA 5203-2402-0019"},
  {kind: "servo", name: "Dual mode servo", part: "goBILDA 2000 series"},
  {kind: "programmer", name: "Servo programmer", part: "goBILDA 3102-0001-0001"},
  {kind: "servohub", name: "Servo hub", part: "goBILDA 1908-0025-0032, 32 mm, 25 tooth spline"},
  {kind: "beam:9", name: "Flat beam, 9 hole", part: "goBILDA 1102-0009-0072, 72 mm"},
  {kind: "beam:13", name: "Flat beam, 13 hole", part: "goBILDA 1102-0013-0104, 104 mm"},
  {kind: "tallblock", name: "Tall wood block", part: "30 x 30 x 60 mm, for a claw to grab"},
  {kind: "flymotor", name: "Yellow Jacket, 6000 RPM", part: "goBILDA 5203-2402-0001, shaft down on a stand"},
  {kind: "hogback", name: "96mm FlatTop Hogback wheel", part: "goBILDA 3635-0014-0096, 86 g"},
  {kind: "flywheel", name: "82mm steel flywheel", part: "goBILDA 3628-0032-0082, 152 g"},
  {kind: "ball", name: "Foam ball", part: "70 mm, something to shoot"},
  {kind: "color", name: "Color Sensor V3", part: "REV-31-1557"},
  {kind: "distance", name: "2m Distance Sensor", part: "REV-31-1505"},
  {kind: "limelight", name: "Limelight 3A", part: "Limelight 3A smart camera"},
  {kind: "webcam", name: "Webcam", part: "Logitech C270 HD webcam"},
  // the robot build's parts, only in its bin
  {kind: "channel:15", name: "U-channel, 15 hole", part: "goBILDA 1120-0015-0384, 384 mm", robot: true},
  {kind: "channel:11", name: "U-channel, 11 hole", part: "goBILDA 1120-0011-0288, 288 mm", robot: true},
  {kind: "drivemotor", name: "Yellow Jacket motor", part: "goBILDA 5203-2402-0019, 312 RPM", robot: true},
  {kind: "mecanum:left", name: "104mm mecanum, left slant", part: "goBILDA GripForce mecanum wheel, from set 3625-0202-0104", robot: true},
  {kind: "mecanum:right", name: "104mm mecanum, right slant", part: "goBILDA GripForce mecanum wheel, from set 3625-0202-0104", robot: true},
  {kind: "rhino", name: "96mm Thin Rhino wheel", part: "goBILDA 3619-0014-0096, on a 1309-0016-4008 Sonic Hub", robot: true},
  {kind: "omni", name: "96mm omni wheel", part: "goBILDA 3624-0014-0096", robot: true},
  {kind: "controlhub", name: "Control Hub and battery", part: "REV Control Hub and a 12 V battery", robot: true},
  {kind: "apriltag", name: "AprilTag", part: "A printed 36h11 AprilTag on a stand"},
  {kind: "block", name: "Wood block", colors: ["orange", "green", "blue", "red"]}
];
export const PAINT = {orange: 0xd9a03a, green: 0x2f9e4f, blue: 0x2a63c9, red: 0xc8372d};

export function make(kind, ctx) {
  const [k, variant] = kind.split(":");
  return KINDS[k](ctx, variant);
}

const at = (body, x, y, z) => body.position.clone().add(V(x, y, z));

// a bullet connector pointing along -z
function bullet(color, pin) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 15, 20), paint(color, 0.5));
  sleeve.rotation.x = Math.PI / 2;
  g.add(sleeve);
  const gold = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, pin ? 8 : 0.6, 16), paint(0xd9a93a, 0.3, 0.8));
  gold.rotation.x = Math.PI / 2;
  gold.position.z = pin ? -11 : 7.4;
  g.add(gold);
  return g;
}

function hubPlug() {
  const g = new THREE.Group();
  g.add(block(8, 9, 8.4, 0xf3f2ee, 0, 0, 0), block(1.2, 5, 4, 0xdcdad4, 4.4, 1, 0));
  return g;
}

const KINDS = {
  // goBILDA's Yellow Jacket lying on its side. Its cable goes from a hub plug to two bullet sockets, and the motor's own
  // red and black leads plug into those.
  motor({id, plugged, redraw, shade, onError}) {
    const shaft = new THREE.Group(), body = new THREE.Group();
    body.position.y = 19;
    new GLTFLoader().load("models/5203-2402-0019.glb", ({scene: model}) => {
      const all = new THREE.Group();
      all.add(model, shaft);
      shaft.add(model.getObjectByName("shaft"));
      const tape = block(15, 9, 0.5, 0x1f5fbf, 9, 62, 0);   // tape on the shaft, so you can see it turn
      shaft.add(tape);
      all.rotation.z = -Math.PI / 2;
      shade(all);
      tape.castShadow = false;
      body.add(all);
      redraw();
    }, undefined, onError);

    const SOCKET = {red: V(-128, -14, -44), black: V(-106, -14, -44)};   // the cable's bullet ends, from the motor's middle
    const ends = {red: bullet(RED), black: bullet(BLACK)};
    for (const k of ["red", "black"]) { ends[k].position.copy(SOCKET[k]); body.add(ends[k]); }
    const spots = ["red", "black"].map(c => ({id: `${id}.${c}`, at: () => at(body, SOCKET[c].x, SOCKET[c].y, SOCKET[c].z + 17)}));
    const own = s => s === `${id}.red` || s === `${id}.black`;
    const plugs = {
      plug: {mesh: hubPlug(), lift: 24, loose: () => at(body, -118, -14, -95), accepts: s => /^m\d$/.test(s)},
      red: {mesh: bullet(RED, true), lift: 10, loose: () => at(body, -132, -14, 4), accepts: own},
      black: {mesh: bullet(BLACK, true), lift: 10, loose: () => at(body, -108, -14, 16), accepts: own}
    };
    shade(plugs.plug.mesh);
    const state = {turns: 0, vel: 0};
    let drawn = 0;
    return {
      body, plugs, spots, state, home: [46, 47], hide: Object.values(ends),   // hide: left out of the bin's picture
      foot: {x: [-76, 76], z: [-20, 20]},
      grab: {size: [145, 38, 38]},
      save: () => ({turns: state.turns % 1}),
      load(s) { state.turns = +s.turns || 0; },
      update() {
        if (state.turns === drawn) return;
        drawn = state.turns;
        shaft.rotation.y = state.turns * 2 * Math.PI;
        this.changed ||= 1;
      },
      wires(run) {
        const p = plugs.plug.mesh.position, m = body.position;
        for (const [k, c, dz] of [["red", RED, -2], ["black", BLACK, 2]]) {
          const s = at(body, SOCKET[k].x, SOCKET[k].y, SOCKET[k].z), b = plugs[k].mesh.position, y = k === "red" ? -7 : 2;
          run("hub" + k, c, V(p.x, p.y + 4, p.z + dz), V(p.x - 4, p.y + 24, p.z + dz), V(s.x, s.y + 6, s.z - 45), V(s.x, s.y, s.z - 7));
          run("motor" + k, c, V(b.x, b.y, b.z + 7), V(b.x, b.y, b.z + 34), V(m.x - 101, m.y + y, m.z + dz * 4), V(m.x - 70, m.y + y, m.z + dz * 2));
        }
      },
      polarity() {                                           // 1 red to red, -1 crossed, 0 not connected
        const r = plugged("red"), b = plugged("black");
        return !r || !b ? 0 : r === `${id}.red` ? 1 : -1;
      }
    };
  },

  // A standard size servo standing up. Its mode (servo or continuous) and where it is are in `state`.
  servo({plugged, shade}) {
    const body = new THREE.Group(), horn = new THREE.Group();
    const CASE = 0x1d1f22, slab = (w, h, d, color, y, z) => body.add(block(w, h, d, color, 0, y, z));
    slab(20.2, 27, 40.5, CASE, 13.5, 10);
    slab(20.2, 2.6, 54.5, 0x25282c, 28.3, 10);              // mounting tabs
    slab(20.2, 8, 40.5, CASE, 33.6, 10);
    for (const z of [-14.5, 34.5]) for (const x of [-5, 5]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.3, 18), paint(0x4c9189));
      hole.position.set(x, 29.7, z);
      body.add(hole);
    }
    const label = decal(16, 18, g => {
      g.fillStyle = "#e9b818"; g.fillRect(0, 0, 16, 18);
      g.fillStyle = "#17181a"; g.textAlign = "center"; g.font = "800 4px Arial, sans-serif"; g.fillText("SERVO", 8, 8);
      g.font = "600 2.6px Arial, sans-serif"; g.fillText("4.8 - 7.4 V", 8, 13);
    }, 20);
    label.position.set(0, 37.8, 20);
    body.add(label);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5, 24), paint(0xd9a93a, 0.35, 0.8));
    post.position.y = 40;
    const round = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 3, 32), paint(0x2b2e33, 0.4));
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1, 20), paint(0xb9bdc0, 0.3, 0.8));
    screw.position.y = 2;
    const s = new THREE.Shape();
    s.moveTo(0, -5.5); s.lineTo(-31, -2.6); s.absarc(-31, 0, 2.6, -Math.PI / 2, Math.PI / 2, true); s.lineTo(0, 5.5); s.lineTo(0, -5.5);
    const arm = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: 2.4, bevelEnabled: false}), paint(0xe0602b, 0.5));
    arm.rotation.x = -Math.PI / 2;
    arm.position.y = -1.2;
    horn.add(round, screw, arm);
    horn.position.y = 43;
    body.add(post, horn);
    shade(body);

    // three wires in one plug: ground, power, signal
    const COLORS = [[BLACK, -2.5], [RED, 0], [0xe9b818, 2.5]];
    const plug = new THREE.Group();
    plug.add(block(8, 13, 3.4, 0x17181a, 0, 0, 0), block(6.6, 1, 2.2, 0x3a3d40, 0, 6.6, 0));
    shade(plug);
    const onProgrammer = s => /\.servo$/.test(s);
    const plugs = {plug: {mesh: plug, lift: 26, loose: () => at(body, 46, 8, -22), accepts: s => /^s\d$/.test(s) || onProgrammer(s), turn: s => onProgrammer(s) && [Math.PI / 2, 0, 0]}};
    const state = {mode: "S", pos: 0.3, target: 0.3, angle: 0, speed: 0, signal: null};
    let drawn = null;
    return {
      body, plugs, state, horn, wire: 1.1, home: [-104, 34], turns: true,
      foot: {x: [-12, 12], z: [-14, 34]},
      grab: {size: [50, 46, 84], at: V(0, 23, -4)},
      save: () => ({mode: state.mode, pos: state.pos}),
      load(s) { state.mode = s.mode === "C" ? "C" : "S"; state.pos = +s.pos || 0.3; },
      update() {
        if (state.angle === drawn) return;
        drawn = horn.rotation.y = state.angle;
        this.changed = 2;
      },
      wires(run) {
        const p = plug.position, flat = onProgrammer(plugged("plug"));
        const out = (x, y, z) => body.localToWorld(V(x, y, z));   // the wires leave its back end, whichever way it's turned
        body.updateMatrixWorld();
        COLORS.forEach(([c, d], i) => run("wire" + i, c, out(d, 6, 30), out(d, 4, 56),
          flat ? V(p.x - d, p.y + 10, p.z - 40) : V(p.x + d, p.y + 46, p.z + 26),
          flat ? V(p.x - d, p.y, p.z - 7) : V(p.x + d, p.y + 6, p.z)));
      }
    };
  },

  // goBILDA's Dual Mode Servo Programmer (3102-0001-0001) with its 4 AA battery tray.
  // It works like the real one: slide the switch, press the buttons. Its state is in `state`.
  programmer({id, holding, shade}) {
    const body = new THREE.Group(), board = new THREE.Group(), tray = new THREE.Group();
    const PIN = {battery: 2.5, servo: 11};                   // the two headers, across the board
    body.add(board, tray);
    const TOP = 4.6;                                         // foam tape under a 1.6 mm board
    board.add(block(33, 3, 33, 0xd6d8d6, 0, 1.5, 0), block(33, 1.6, 33, 0x111214, 0, 3.8, 0));
    const print = decal(33, 33, g => {
      g.fillStyle = "#f2f2f2"; g.strokeStyle = "#f2f2f2"; g.lineWidth = 0.25;
      const text = (t, x, y, size, weight = 600, align = "left") => { g.font = `${weight} ${size}px Arial, sans-serif`; g.textAlign = align; g.fillText(t, x, y); };
      text("C", 0.8, 6, 3.6, 500); text("S", 12.6, 6, 3.6, 500);
      for (const x of [PIN.battery, PIN.servo]) {
        g.strokeRect(16.5 + x - 4.5, 3.4, 9, 4.4);
        text("S + -", 16.5 + x, 9.6, 2, 500, "center");
      }
      text("L", 1.6, 13.2, 2.8); text("P", 11.6, 13.2, 2.8); text("R", 21.6, 13.2, 2.8); text("S", 11.6, 22.2, 2.8);
      text("goBILDA", 1.4, 25.8, 2.6, 800);
      text("Dual Mode", 1.4, 28.6, 2.1, 700); text("Servo Programmer", 1.4, 30.4, 1.4); text("3102-0001-0001", 1.4, 32.1, 1.4);
      for (const [i, t] of ["C: Continuous", "S: Servo", "+-: 4.8V-7.2V", "S: Signal"].entries()) text(t, 21.4, 25 + i * 1.9, 1.5, 500);
    }, 24);
    print.material.transparent = true;
    print.position.y = TOP + 0.02;
    board.add(print);
    board.add(block(8, 1.2, 4, 0x24262a, -8.5, TOP + 0.6, 0.5));   // the chip

    // slide switch, C on the left and S on the right
    board.add(block(7, 2.4, 3.6, 0xb9bdc0, -8.5, TOP + 1.2, -12));
    const knob = block(2.4, 1.6, 2, 0x3a3d40, 0, TOP + 3, -12);
    board.add(knob);

    // two right-angle headers on the back edge: the battery on the left one, the servo on the right
    for (const x of [PIN.battery, PIN.servo]) {
      board.add(block(7.6, 2.5, 2.5, 0x111214, x, TOP + 1.25, -15.2));
      for (const dx of [-2.54, 0, 2.54]) board.add(block(0.64, 0.64, 7, 0xd9a93a, x + dx, TOP + 1.6, -19.5));
    }
    const batteryPlug = new THREE.Group();                   // already plugged in, like in goBILDA's picture
    batteryPlug.add(block(8, 3.4, 13, 0x17181a, 0, 0, 0));
    batteryPlug.position.set(PIN.battery, 6.2, -23);
    board.add(batteryPlug);

    // buttons and the two lights
    const BUTTONS = {L: [-10, 0], P: [0, 0], R: [10, 0], S: [0, 9]};
    const caps = {}, buttons = [];
    const hit = (k, x, z, size) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(size, 8, size), new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false}));
      m.position.set(x, TOP + 3, z);
      m.userData.press = () => press(k);
      board.add(m);
      return m;
    };
    for (const [k, [x, z]] of Object.entries(BUTTONS)) {
      board.add(block(6, 3.4, 6, 0x9a9da0, x, TOP + 1.7, z));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.4, 20), paint(0x1b1c1e, 0.5));
      cap.position.set(x, TOP + 4, z);
      board.add(cap);
      caps[k] = cap;
      buttons.push(hit(k, x, z, 9));
    }
    buttons.push(hit("switch", -8.5, -12, 9));
    const light = (x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 0.9), new THREE.MeshBasicMaterial({color: 0x3a2a22}));
      m.position.set(x, TOP + 0.35, z);
      board.add(m);
      return m;
    };
    const lights = {S: light(-6, 11), P: light(5, -4.6)};

    // 4 AA battery tray
    tray.position.set(62, 0, 6);
    tray.add(block(58, 2, 31, 0x141517, 0, 1, 0));
    for (const x of [-28, 28]) tray.add(block(2.5, 30, 31, 0x141517, x, 15, 0));
    for (const z of [-14.5, 14.5]) tray.add(block(58, 12, 2, 0x141517, 0, 7, z));
    for (const z of [-7.2, 7.2]) for (const y of [8.5, 22.5]) {
      const cell = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 50, 24), paint(y > 10 ? 0x2c6e3f : 0x333333, 0.45));
      cell.rotation.z = Math.PI / 2;
      cell.position.set(0, y, z);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.4, 14), paint(0xc8ccce, 0.3, 0.8));
      tip.rotation.z = Math.PI / 2;
      tip.position.set(25.6, y, z);
      tray.add(cell, tip);
    }
    shade(body);

    // what the real one does. test: 0 off, 1 sweep, 2 three point test. `program` is a mode for the servo on its pins.
    const state = {switch: "S", test: 0, signal: null, program: null};
    let time = 0, sweep = 0, flashUntil = -1;
    const pressed = {};
    const SPOT = `${id}.servo`;
    function press(k) {
      if (k === "switch") state.switch = state.switch === "S" ? "C" : "S";
      else {
        pressed[k] = time + 0.15;
        if (k === "S") {
          state.test = (state.test + 1) % 3;
          sweep = 0;
          state.signal = state.test === 2 ? 0.5 : state.test === 1 ? 0 : null;
        } else if (state.test === 2) state.signal = {L: 0, P: 0.5, R: 1}[k];
        else if (k === "P" && state.test === 0 && holding(SPOT)) {
          state.program = state.switch;                      // short press: the P light blinks 3 times when it's done
          flashUntil = time + 1.5;
        }
      }
      api.changed = 2;
    }
    const api = {
      body, buttons, state, home: [-48, 64],
      spots: [{id: SPOT, r: 6, at: () => at(body, PIN.servo, 6.2, -23)}],
      foot: {x: [-18, 92], z: [-26, 22]},
      grab: {size: [108, 30, 40], at: V(37, 15, 2)},
      save: () => ({switch: state.switch}),
      load(s) { state.switch = s.switch === "C" ? "C" : "S"; },
      // close enough to press the buttons
      view: () => ({at: at(body, 10, 8, -10), far: 200, fit: 1.25}),
      update(dt) {
        time += dt;
        if (state.test === 1) { sweep += dt; state.signal = 0.5 - 0.5 * Math.cos(sweep * Math.PI); }
        const was = [knob.position.x, ...Object.values(caps).map(c => c.position.y), lights.S.material.color.getHex(), lights.P.material.color.getHex()].join();
        knob.position.x = state.switch === "C" ? -10 : -7;
        for (const [k, cap] of Object.entries(caps)) cap.position.y = TOP + (pressed[k] > time ? 3.4 : 4);
        const blink = rate => Math.floor(time * rate) % 2 === 0;
        lights.S.material.color.set(state.test && blink(state.test === 1 ? 8 : 2) ? 0x4bd2ff : 0x3a2a22);
        lights.P.material.color.set(flashUntil > time && blink(4) ? 0xff4a3d : 0x3a2a22);
        if ([knob.position.x, ...Object.values(caps).map(c => c.position.y), lights.S.material.color.getHex(), lights.P.material.color.getHex()].join() !== was) this.changed ||= 1;
      },
      wires(run) {
        const t = at(body, 62, 0, 6), q = at(body, PIN.battery, 6.2, -23);
        for (const [k, c, d] of [["trayRed", RED, 0], ["trayBlack", BLACK, 2.5]])
          run(k, c, V(t.x - 30, 22, t.z - 6 + d), V(t.x - 46, 26, t.z - 6 + d), V(q.x + d, q.y + 10, q.z - 36), V(q.x + d, q.y, q.z - 7));
      }
    };
    return api;
  },

  // REV's Color Sensor V3, on its side with its window facing right
  color: ctx => revSensor(ctx, "color", 1),
  // REV's 2m Distance Sensor (5 to 200 cm, 25 degree view), on its side looking left
  distance: ctx => revSensor(ctx, "distance", -1),

  // The Limelight 3A (72.11 x 48.11 x 16.8 mm) standing on its edge at the front of the mat, looking toward the back.
  // A USB-C to USB-A cable goes from its side to one of the hub's USB ports.
  limelight({plugged, shade}) {
    const body = new THREE.Group();
    body.add(block(76, 3, 24, 0x8a8f94, 0, 1.5, 0));         // aluminum bracket
    body.add(block(72.11, 48.11, 16.8, 0x1c1d1f, 0, 3 + 24.05, 0));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.2, 32), paint(0x2b2e33, 0.4, 0.3));
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1.4, 32), paint(0x0b0d16, 0.08, 0.4));
    for (const m of [ring, glass]) { m.rotation.x = Math.PI / 2; m.position.set(0, 28, -8.9); body.add(m); }
    const label = decal(60, 14, g => {
      g.fillStyle = "#7fd14b"; g.font = "800 7px Arial, sans-serif"; g.fillText("LIMELIGHT", 2, 9);
      g.fillStyle = "#c9ccce"; g.font = "600 5px Arial, sans-serif"; g.fillText("3A", 46, 9);
    }, 16);
    label.rotation.x = 0;                                    // on the side facing you
    label.position.set(0, 30, 8.45);
    body.add(label, block(3, 4, 9, 0x6b6f73, 36.5, 20, 0)); // the USB-C port on its side
    shade(body);
    return {
      body, ...usbCable(body, plugged, shade, 38, 20), home: [-100, 62],
      foot: {x: [-38, 38], z: [-12, 12]},
      grab: {size: [76, 52, 22], at: V(0, 26, 0)}
    };
  },

  // Logitech C270 webcam on its clip, about 73 x 32 x 27 mm, lens toward the back of the mat. FTC's docs list it
  // as a tested webcam with a 60 degree view.
  webcam({plugged, shade}) {
    const body = new THREE.Group();
    body.add(block(30, 4, 28, 0x2b2c2e, 0, 2, 0), block(10, 14, 6, 0x2b2c2e, 0, 9, 4));      // the clip, folded flat
    body.add(block(72.9, 31.9, 26, 0x1b1c1e, 0, 16 + 16, 0));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 1.2, 32), paint(0x3a3c40, 0.35, 0.3));
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.4, 32), paint(0x0b0d16, 0.08, 0.4));
    for (const m of [ring, glass]) { m.rotation.x = Math.PI / 2; m.position.set(-8, 32, -13.4); body.add(m); }
    const light = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), paint(0x2c2e31, 0.4));
    light.position.set(14, 38, -13.2);
    body.add(light);
    shade(body);
    return {
      body, ...usbCable(body, plugged, shade, 36.5, 26), home: [-100, 62],
      foot: {x: [-37, 37], z: [-14, 14]},
      grab: {size: [74, 50, 28], at: V(0, 25, 0)}
    };
  },

  // A printed AprilTag (36h11 family) on a little wood stand, facing the front of the mat. Black square 40 mm across.
  apriltag({shade}) {
    const body = new THREE.Group();
    body.add(block(50, 4, 22, 0xc8a06a, 0, 2, 4), block(54, 54, 3, 0xf2f2ef, 0, 4 + 27, 0));
    const tag = decal(40, 40, g => {
      g.fillStyle = "#111"; g.fillRect(0, 0, 40, 40);
      g.fillStyle = "#f2f2ef";                               // 8 x 8 cells: a black border around 6 x 6. This pattern is made up; a real one spells the tag's ID
      const bits = "0110100111010010101101100100101110010110100111011";
      for (let i = 0; i < 36; i++) if (bits[i] === "1") g.fillRect(5 * (1 + i % 6), 5 * (1 + Math.floor(i / 6)), 5, 5);
    }, 8);
    tag.rotation.x = 0;
    tag.position.set(0, 31, 1.6);
    body.add(tag);
    shade(body);
    return {
      body, home: [-100, -100], tag: {size: 40, y: 31},
      foot: {x: [-27, 27], z: [-8, 15]},
      grab: {size: [56, 58, 24], at: V(0, 29, 2)}
    };
  },

  // goBILDA 1120 U-channel, 48 mm square. variant: how many holes long ("15" is 384 mm: 24 mm a hole, plus 24)
  channel({shade}, holesLong = "15") {
    const length = 24 * (+holesLong + 1), body = new THREE.Group();
    body.add(uChannel(length));
    shade(body);
    return {body, home: [0, 0], rest: -24, foot: {x: [-length / 2, length / 2], z: [-24, 24]}, grab: {size: [length, 48, 48]}};
  },

  // A Yellow Jacket for a drivetrain: its leads are already in its cable, which ends in a plug for a motor port.
  // The body's middle is the motor's face, so the 8 mm REX shaft sticks out along +x.
  drivemotor({id, redraw, shade, onError}, side = "right") {
    const body = new THREE.Group(), all = new THREE.Group();
    new GLTFLoader().load("models/5203-2402-0019.glb", ({scene: model}) => {
      all.add(model);
      all.rotation.z = -Math.PI / 2;
      const box = new THREE.Box3().setFromObject(all);
      all.position.x = 24 - box.max.x;                         // shaft tip 24 mm past the face
      all.position.y = -(box.max.y + box.min.y) / 2;
      all.position.z = -(box.max.z + box.min.z) / 2;
      shade(all);
      body.add(all);
      redraw();
    }, undefined, onError);
    const plug = hubPlug();
    shade(plug);
    const back = () => V(-132, 0, 0).applyEuler(body.rotation).add(body.position);   // where its cable comes out, on the robot
    const state = {turns: 0, vel: 0};
    return {
      body, side, state, home: [0, 0], rest: -24, wire: 1.5,
      polarity: () => 1,                                       // its leads come already joined to its cable
      foot: {x: [-130, 24], z: [-19, 19]},
      grab: {size: [150, 40, 40], at: V(-60, 0, 0)},
      plugs: {plug: {mesh: plug, lift: 24, loose: () => back().add(V(0, 70, 0)), accepts: s => /^m\d$/.test(s)}},
      wires(run) {
        const b = back(), p = plug.position;
        for (const [k, c, dz] of [["red", RED, -2], ["black", BLACK, 2]])
          run(k, c, V(b.x, b.y + 8, b.z + dz), V(b.x, b.y + 60, b.z + dz), V(p.x, p.y + 40, p.z + dz), V(p.x, p.y + 4, p.z + dz));
      }
    };
  },

  // goBILDA's 96 mm Thin Rhino wheel, 16 mm wide, on a Sonic Hub that grips the motor's 8 mm REX shaft
  rhino({shade}, side = "right") {
    const body = new THREE.Group(), wheel = wheelOf(48, 16, 0x1e1f21, 0x3a3d40);
    body.add(wheel);
    for (let i = 0; i < 4; i++) wheel.add(block(17, 6, 3, 0x55595e, 0, Math.cos(i * TURN_Q) * 28, Math.sin(i * TURN_Q) * 28));   // spokes, so you can see it turn
    shade(body);
    const state = {turns: 0};
    return {body, side, state, home: [0, 0], wheel: {size: 96, width: 16, grip: "traction"}, foot: {x: [-8, 8], z: [-48, 48]}, grab: {size: [20, 96, 96]},
      update() { wheel.rotation.x = -state.turns * 2 * Math.PI; this.changed ||= 1; }};
  },

  // goBILDA's 96 mm omni wheel. It isn't driven: its rollers let it slide sideways while the robot turns.
  omni({shade}, side = "right") {
    const body = new THREE.Group(), turning = new THREE.Group(), core = wheelOf(40, 24, 0x2e3033, 0x2e3033);
    body.add(turning);
    turning.add(core);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 10; i++) {
      const a = (i + row / 2) / 10 * Math.PI * 2, r = new THREE.Mesh(new THREE.CapsuleGeometry(4.5, 9, 4, 10), paint(0x17181a, 0.85));
      r.position.set(row ? 6 : -6, Math.cos(a) * 43.5, Math.sin(a) * 43.5);
      r.rotation.x = a;
      turning.add(r);
    }
    shade(body);
    const state = {turns: 0};
    return {body, side, state, home: [0, 0], wheel: {size: 96, width: 24, grip: "omni"}, foot: {x: [-12, 12], z: [-48, 48]}, grab: {size: [26, 96, 96]},
      update() { turning.rotation.x = -state.turns * 2 * Math.PI; this.changed ||= 1; }};
  },

  // goBILDA's 104 mm GripForce mecanum wheel: 11 rollers, each at 45 degrees. A left slant wheel's top rollers lean left
  // (like \ seen from above, front at the top), a right slant one's lean right (/). The width isn't on goBILDA's page,
  // so 38 mm is a guess.
  mecanum({shade}, slant = "left") {
    const body = new THREE.Group(), turning = new THREE.Group(), R = 52, h = slant === "left" ? 1 : -1;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 38, 24), paint(0x1f2124, 0.45, 0.4));
    plate.rotation.z = Math.PI / 2;
    const sonic = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 44, 6), paint(ALU, 0.35, 0.7));
    sonic.rotation.z = Math.PI / 2;
    turning.add(plate, sonic);
    const along = V(1, 0, -h).normalize(), roller = new THREE.CapsuleGeometry(7.5, 30, 4, 12), rubber = paint(0x3c3f43, 0.9);
    for (let i = 0; i < 11; i++) {                            // each roller, built at the bottom and turned around the axle
      const g = new THREE.Group(), r = new THREE.Mesh(roller, rubber);
      r.position.set(0, -R + 7.5, 0);
      r.quaternion.setFromUnitVectors(V(0, 1, 0), along);
      g.add(r);
      g.rotation.x = i / 11 * Math.PI * 2;
      turning.add(g);
    }
    body.add(turning);
    shade(body);
    const state = {turns: 0};
    return {body, slant, state, home: [0, 0], wheel: {size: 104, width: 38, grip: "mecanum", slant: h}, foot: {x: [-19, 19], z: [-52, 52]}, grab: {size: [40, 104, 104]},
      update() { turning.rotation.x = -state.turns * 2 * Math.PI; this.changed ||= 1; }};
  },

  // stands for the Control Hub and battery: the bench shows its own once one of these is on the robot
  controlhub({shade}) {
    const body = new THREE.Group(), both = new THREE.Group(), hub = controlHub();
    both.add(hub, battery(HUB.z - 168));
    both.position.set(-HUB.x, 0, -HUB.z);                    // both are built where they sit on the bench, around HUB
    body.add(both);
    shade(body);
    return {body, home: [0, 0], rest: 0, led: hub.children.find(m => m.geometry.type === "SphereGeometry"),
      foot: {x: [-71, 71], z: [-190, 51]}, grab: {size: [1, 1, 1], at: V(0, -400, 0)}};
  },

  // a painted wood block to put in front of a sensor
  // goBILDA's 1908 servo hub: 32 mm across and 6 mm thick, with holes on the 16 mm pattern. It goes on a servo's spline.
  servohub({shade}) {
    const body = new THREE.Group(), metal = paint(ALU, 0.35, 0.7);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, HUB_Y, 40), metal);
    disc.position.y = HUB_Y / 2;
    const face = decal(32, 32, g => {
      g.fillStyle = "#2c2f33";
      const dot = (x, y, r) => { g.beginPath(); g.arc(16 + x, 16 + y, r, 0, 7); g.fill(); };
      dot(0, 0, 4);                                          // the servo screw sits down in this one
      for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, -8], [0, 8], [-8, 0], [8, 0]]) dot(x, y, 1.9);
    }, 12);
    face.position.y = HUB_Y + 0.05;
    body.add(disc, face);
    shade(body);
    return {body, home: [-150, 40], foot: {x: [-16, 16], z: [-16, 16]}, grab: {size: [34, 12, 34], at: V(0, 4, 0)}, hub: true, wires() {}};
  },

  // goBILDA's 1102 flat beam: 8 mm wide, 4 mm thick, a hole every 8 mm. Bolted to a servo hub it turns with the servo.
  // Anywhere else it stands on a post, as if it were bolted to the robot, at the same height as one on a hub.
  beam({shade}, count = "9") {
    const holes = +count, length = holes * PITCH, body = new THREE.Group();
    const s = new THREE.Shape(), h = PITCH / 2;
    s.absarc(length / 2 - h, 0, h, -Math.PI / 2, Math.PI / 2);
    s.absarc(-length / 2 + h, 0, h, Math.PI / 2, Math.PI * 1.5);
    for (let i = 0; i < holes; i++) { const c = new THREE.Path(); c.absarc(-length / 2 + h + i * PITCH, 0, 2.15, 0, Math.PI * 2, true); s.holes.push(c); }
    const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: 4, bevelEnabled: false, curveSegments: 12}), paint(ALU, 0.35, 0.7));
    bar.rotation.x = -Math.PI / 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, SPLINE_Y + HUB_Y, 6), paint(0x8a8f94, 0.4, 0.6));
    post.position.set(-length / 2 + h + Math.floor(holes / 2) * PITCH, -(SPLINE_Y + HUB_Y) / 2, 0);
    body.add(bar, post);
    body.position.y = SPLINE_Y + HUB_Y;
    shade(body);
    return {
      body, post, length, holes, home: [-120, 70], turns: true, on: null, hole: 0, rel: 0,
      foot: {x: [-length / 2, length / 2], z: [-4, 4]},
      grab: {size: [length + 4, 14, 16], at: V(0, -2, 0)},
      wires() {}
    };
  },

  // A 6000 RPM Yellow Jacket held up on a stand with its shaft pointing down, so a wheel on it lies flat just above the
  // mat. The stand is made up. It uses the 312 RPM motor's model; the real 6000 RPM one is shorter.
  flymotor({redraw, shade, onError}) {
    const body = new THREE.Group(), face = WHEEL_Y + WHEEL_W / 2 + FLY_W + 3, out = 64, metal = paint(ALU, 0.35, 0.7);
    let top = face + 105;
    new GLTFLoader().load("models/5203-2402-0019.glb", ({scene: model}) => {
      const all = new THREE.Group();
      all.add(model);
      all.rotation.x = Math.PI;
      const box = new THREE.Box3().setFromObject(all);
      all.position.y = face - 24 - box.min.y;                  // the shaft sticks 24 mm out of its face
      top = all.position.y + box.max.y;
      shade(all);
      body.add(all);
      redraw();
    }, undefined, onError);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, face, 6), paint(0x8a8f94, 0.4, 0.6)), arm = new THREE.Mesh(new THREE.BoxGeometry(out + 8, 3, 16), metal);
    post.position.set(out, face / 2, 0);
    arm.position.set(out / 2, face + 1.5, 0);
    body.add(post, arm);
    shade(body);
    const plug = hubPlug();
    shade(plug);
    const state = {turns: 0, vel: 0};
    return {
      body, state, tpr: MOTOR.tpr, turns: true, home: [-120, -35], wire: 1.5, out,
      polarity: () => 1,                                       // its leads come already joined to its cable
      foot: {x: [-WHEEL_R, out + 4], z: [-WHEEL_R, WHEEL_R]},   // leaves room for a wheel
      grab: {size: [40, 110, 40], at: V(0, face + 55, 0)},
      plugs: {plug: {mesh: plug, lift: 24, loose: () => at(body, 0, 4, 78), accepts: s => /^m\d$/.test(s)}},
      save: () => ({turns: state.turns % 1}),
      load(s) { state.turns = +s.turns || 0; },
      wires(run) {
        const b = at(body, 0, top, 0), p = plug.position;
        for (const [k, c, dz] of [["red", RED, -2], ["black", BLACK, 2]])
          run(k, c, V(b.x, b.y - 2, b.z + dz), V(b.x, b.y + 18, b.z + dz), V((b.x + p.x) / 2, 90, (b.z + p.z) / 2 + dz), V(p.x, p.y + 34, p.z + dz), V(p.x, p.y + 4, p.z + dz));
      }
    };
  },

  // goBILDA's 96 mm FlatTop Hogback, lying flat. Dropped on a 6000 RPM motor's shaft, it turns with it.
  hogback({shade}) {
    const body = new THREE.Group(), turning = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W, 48), paint(0x1e1f21, 0.9));
    const core = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, WHEEL_W + 0.6, 32), paint(0x3a3d40, 0.5, 0.2));
    turning.add(tire, core);
    for (let i = 0; i < 5; i++) {                             // so you can see it turn
      const spoke = block(20, 0.6, 6, i ? 0x6b7075 : 0xe9e6dc, 0, 0, 0), a = i / 5 * Math.PI * 2;
      spoke.position.set(Math.cos(a) * 24, WHEEL_W / 2 + 0.5, Math.sin(a) * 24);
      spoke.rotation.y = -a;
      turning.add(spoke);
    }
    body.add(turning);
    body.position.y = WHEEL_W / 2;
    shade(body);
    return {body, turning, home: [-130, 50], radius: WHEEL_R, rests: WHEEL_W / 2, on: null,
      foot: {x: [-WHEEL_R, WHEEL_R], z: [-WHEEL_R, WHEEL_R]}, grab: {size: [92, WHEEL_W + 4, 92]}, wires() {}};
  },

  // goBILDA's 82 mm steel flywheel. It bolts to the top of a Hogback and keeps it going when a ball slows it down.
  flywheel({shade}) {
    const body = new THREE.Group(), turning = new THREE.Group(), steel = paint(0x9a9fa5, 0.3, 0.85);
    const ring = new THREE.Shape();
    ring.absarc(0, 0, FLY_R, 0, Math.PI * 2);
    for (const [x, y, r] of [[0, 0, 8], ...[0, 1, 2, 3].map(i => [Math.cos(i * TURN_Q * 2 + TURN_Q) * 24, Math.sin(i * TURN_Q * 2 + TURN_Q) * 24, 7])]) {
      const c = new THREE.Path(); c.absarc(x, y, r, 0, Math.PI * 2, true); ring.holes.push(c);
    }
    const disc = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, {depth: FLY_W, bevelEnabled: false, curveSegments: 40}), steel);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -FLY_W / 2;
    turning.add(disc);
    body.add(turning);
    body.position.y = FLY_W / 2;
    shade(body);
    return {body, turning, home: [-60, 60], radius: FLY_R, rests: FLY_W / 2, on: null, steel: true,
      foot: {x: [-FLY_R, FLY_R], z: [-FLY_R, FLY_R]}, grab: {size: [80, FLY_W + 6, 80]}, wires() {}};
  },

  ball({shade}) {
    const body = new THREE.Group(), foam = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 40, 28), paint(0xc9d64a, 0.95));
    foam.position.y = BALL_R;
    body.add(foam);
    shade(body);
    return {body, foam, home: [-20, 66], state: {vx: 0, vz: 0, away: 0}, foot: {x: [-BALL_R, BALL_R], z: [-BALL_R, BALL_R]},
      grab: {size: [62, 68, 62], at: V(0, BALL_R, 0)}, wires() {}};
  },

  // something tall enough for the claw's fingers to reach
  tallblock({shade}, color = "orange") {
    const body = new THREE.Group();
    body.add(block(30, 60, 30, PAINT[color] ?? PAINT.orange, 0, 30, 0));
    shade(body);
    return {body, color, tall: 60, home: [-60, 80], foot: {x: [-15, 15], z: [-15, 15]}, grab: {size: [32, 62, 32], at: V(0, 30, 0)}, wires() {}};
  },

  block({shade}, color = "orange") {
    const body = new THREE.Group();
    body.add(block(30, 30, 30, PAINT[color] ?? PAINT.orange, 0, 15, 0));
    shade(body);
    return {
      body, color, home: {orange: [-40, 86], green: [96, 30], blue: [100, 92], red: [130, 30]}[color] || [0, 80],
      foot: {x: [-15, 15], z: [-15, 15]},
      grab: {size: [32, 32, 32], at: V(0, 15, 0)},
      wires() {}
    };
  }
};

// The Color Sensor V3 and the 2m Distance Sensor share a black case about 40 x 17 x 15 mm. On its side, window facing
// right (side 1) or left (-1), screwed to an aluminum plate. A 4 wire JST PH cable goes to the hub's I2C ports.
// sees(blocks) says which block is in front and how far, in mm.
function revSensor({plugged, shade}, kind, side) {
  const body = new THREE.Group(), sensor = new THREE.Group(), inner = new THREE.Group();
  const CASE = 0x1c1d1f;
  const flange = new THREE.Shape(), c = 3.5, L = kind === "color" ? 20.85 : 19.7, W = 8.5;
  [[-L + c, -W], [L - c, -W], [L, -W + c], [L, W - c], [L - c, W], [-L + c, W], [-L, W - c], [-L, -W + c]].forEach(([x, y], i) => i ? flange.lineTo(x, y) : flange.moveTo(x, y));
  for (const x of [-16, 16]) { const h = new THREE.Path(); h.absarc(x, 0, 1.6, 0, Math.PI * 2, true); flange.holes.push(h); }
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(flange, {depth: 2.5, bevelEnabled: false}), paint(CASE, 0.55));
  plate.rotation.x = -Math.PI / 2;
  inner.add(plate, block(24, 12.5, 17, CASE, 0, 8.75, 0), block(4, 6, 7, 0xe9e8e3, 13.5, 8, 0));   // the cable socket is on the end
  if (kind === "color") {
    const window = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 6, 4, 12), paint(0x050506, 0.15));
    window.rotation.z = Math.PI / 2;
    window.scale.z = 0.3;
    window.position.set(-2, 15, 0);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshBasicMaterial({color: 0xfff3c4}));
    led.position.set(-4, 15, 0);
    inner.add(window, led);
  } else {                                                   // two small lenses: one sends the laser out, one sees it come back
    for (const x of [-5, -1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 16), paint(0x2a1b33, 0.1, 0.3));
      lens.position.set(x, 15.1, 0);
      inner.add(lens);
    }
    const logo = decal(12, 5, g => { g.fillStyle = "#5c5f63"; g.font = "italic 800 4.4px Arial, sans-serif"; g.fillText("REV", 1, 4.2); }, 20);
    logo.position.set(6, 15.05, 0);
    logo.rotation.z = Math.PI / 2;
    inner.add(logo);
  }
  inner.rotation.y = Math.PI / 2;                            // long side front to back
  sensor.add(inner);
  sensor.rotation.z = -side * Math.PI / 2;                   // on its side, window out
  sensor.position.y = 8.5;
  body.add(sensor, block(8, 20, 46, 0x8a8f94, -4.5 * side, 10, 0));
  shade(body);

  const FACE = 15.5;                                         // how far the window is from the middle
  const plug = new THREE.Group();
  plug.add(block(8, 6, 3.6, 0xeeeeea, 0, 0, 0));
  const plugs = {plug: {mesh: plug, lift: 22, loose: () => at(body, 6 * side, 4, -46), accepts: s => /^i\d$/.test(s)}};
  const COLORS = [[BLACK, -2.1], [RED, -0.7], [0xf1f1ee, 0.7], [0x2f62c9, 2.1]];
  return {
    body, plugs, wire: 0.6, home: kind === "color" ? [36, 60] : [124, 86],
    foot: {x: [-10, 10], z: [-24, 24]},
    grab: {size: [16, 22, 48], at: V(0, 11, 0)},
    // the nearest block in front of the window: its color and how many mm away. The color sensor looks straight out,
    // the distance sensor's laser spreads out in a 25 degree cone.
    sees(blocks) {
      const p = body.position;
      let best = null;
      for (const b of blocks) {
        const o = b.body.position, d = side * (o.x - p.x) - 15 - FACE;
        const wide = kind === "color" ? 16 : 15 + Math.max(0, d) * Math.tan(12.5 * Math.PI / 180);
        if (d < -15 || Math.abs(o.z - p.z) >= wide || (kind === "color" && d >= 100)) continue;
        if (!best || d < best.d) best = {color: b.color, d: Math.max(0, d)};
      }
      return best;
    },
    wires(run) {
      const q = plug.position, b = body.position, out = plugged("plug") ? 20 * (side < 0 ? 1 : 0) : 0;
      COLORS.forEach(([c, d], i) => run("i2c" + i, c, V(b.x + d, 12, b.z - 24), V(b.x + d, 10, b.z - 50), V(q.x + d + out, q.y + 30, q.z + 20), V(q.x + d, q.y + 3, q.z)));
    }
  };
}
