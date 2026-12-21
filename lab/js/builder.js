// Robot Builder: a form that edits the saved robot, with a live 3D model of it.
import {loadRobot, saveRobot, cleanRobot, PRESETS, hardware, pack, unpack} from "./robot.js";
import {Sim} from "./sim.js";
import {flash, copyText} from "./store.js";
const $ = id => document.getElementById(id), el = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
let r = loadRobot(), V = null, view = null, model = null, cage = null, showBox = true, moving = false;
if (location.hash.startsWith("#r=")) { const d = unpack(location.hash.slice(3)); if (d) { r = cleanRobot(d); history.replaceState(null, "", location.pathname); } }

const get = p => p.split(".").reduce((o, k) => o[k], r), set = (p, v) => { const k = p.split("."), q = k.pop(); k.reduce((o, j) => o[j], r)[q] = v; changed(); };
function slider(name, path, lo, hi, step, unit) { const o = el("output"), i = el("input", {type: "range", min: lo, max: hi, step, value: get(path)}), f = () => { o.textContent = get(path) + unit; }; i.oninput = () => { set(path, +i.value); f(); }; f(); return el("label", {className: "row"}, name, i, o); }
function toggle(name, path, ...sub) { const i = el("input", {type: "checkbox", checked: get(path)}), b = el("div", {className: "sub", hidden: !i.checked}, ...sub); i.onchange = () => { set(path, i.checked); b.hidden = !i.checked; }; return el("div", {}, el("label", {className: "chk"}, i, name), ...(sub.length ? [b] : [])); }
function pick(name, path, opts) { const s = el("select", {}, ...opts.map(([v, t]) => el("option", {value: v, textContent: t}))); s.value = get(path); s.onchange = () => set(path, isNaN(+s.value) ? s.value : +s.value); return el("label", {className: "row"}, name, s); }
function color(name, path) { const i = el("input", {type: "color", value: get(path)}); i.oninput = () => set(path, i.value); return el("label", {className: "row"}, name, i); }
const group = (t, ...k) => el("div", {className: "grp"}, el("h2", {textContent: t}), ...k);

function form() {
  const side = $("side"); side.querySelectorAll(".grp").forEach(e => e.remove()); const nm = el("input", {type: "text", value: r.name, maxLength: 30}); nm.oninput = () => set("name", nm.value || "My Robot");
  const rp = [[223, "223 rpm, strong"], [312, "312 rpm, all-round"], [435, "435 rpm, fast"]]; if (!rp.some(([v]) => v === r.wheel.rpm)) rp.push([r.wheel.rpm, `${r.wheel.rpm} rpm`]);
  side.append(
    group("Start from", el("div", {className: "presets"}, ...PRESETS.map(p => { const b = el("button", {type: "button"}, el("b", {textContent: p.name}), el("span", {textContent: p.note})); b.onclick = () => { r = cleanRobot(p.cfg); form(); changed(); }; return b; }))),
    group("Base", el("label", {className: "row"}, "Name", nm), slider("Length", "chassis.l", 10, 18, 0.5, " in"), slider("Width", "chassis.w", 10, 18, 0.5, " in"), slider("Frame height", "chassis.h", 2, 6, 0.5, " in"), color("Body color", "colors.body"), color("Accent color", "colors.accent")),
    group("Wheels", pick("Type", "wheel.type", [["mecanum", "Mecanum: can slide sideways"], ["tank", "Tank: simple, good at pushing"]]), slider("Diameter", "wheel.dia", 2.5, 5, 0.01, " in"), pick("Motors", "wheel.rpm", rp)),
    group("Mechanisms", toggle("Intake rollers", "intake.on"), toggle("Lift", "lift.on", slider("Reach", "lift.height", 8, 40, 1, " in")), toggle("Arm", "arm.on", slider("Length", "arm.length", 6, 20, 0.5, " in")), toggle("Claw", "claw.on"), toggle("Flywheel launcher", "flywheel.on", slider("Angle", "flywheel.angle", 20, 75, 1, "°"))),
    group("Sensors", toggle("Distance sensor", "sensors.distance"), toggle("Color sensor", "sensors.color")), partsGroup());
}
function partsGroup() {
  const g = group("Your own parts", el("p", {textContent: "Bolt on boxes and cylinders. Sizes and positions are in inches from the center of the robot: x forward, y left, z up.", style: "font-size:.86rem;color:var(--mut);margin-bottom:.6rem"}));
  r.parts.forEach((p, i) => { const c = el("input", {type: "color", value: p.color}); c.setAttribute("aria-label", "Color"); c.oninput = () => { p.color = c.value; changed(); }; const x = el("button", {className: "btn", type: "button", textContent: "Remove"}); x.onclick = () => { r.parts.splice(i, 1); form(); changed(); }; const m = el("div", {className: "mini"}); for (const [k, t, lo, hi] of [["l", "Length", 0.25, 18], ["w", "Width", 0.25, 18], ["h", "Height", 0.25, 18], ["x", "x forward", -15, 15], ["y", "y left", -15, 15], ["z", "z up", 0, 24]]) { const n = el("input", {type: "number", value: p[k], min: lo, max: hi, step: 0.25}); n.oninput = () => { if (n.value !== "" && Number.isFinite(+n.value)) { p[k] = Math.max(lo, Math.min(hi, +n.value)); changed(); } }; n.onchange = () => { n.value = p[k]; }; m.append(el("label", {}, t, n)); } g.append(el("div", {className: "part"}, el("header", {}, c, el("b", {textContent: `${p.shape === "cyl" ? "Cylinder" : "Box"} ${i + 1}`}), x), m)); });
  const add = (shape, t) => { const b = el("button", {className: "btn", type: "button", textContent: t, disabled: r.parts.length >= 30}); b.onclick = () => { r.parts.push({shape, l: 4, w: 4, h: 2, x: 0, y: 0, z: 6, color: r.colors.accent}); form(); changed(); }; return b; }; g.append(add("box", "Add a box"), " ", add("cyl", "Add a cylinder")); return g;
}
function changed() {
  saveRobot(r); const ips = r.wheel.rpm / 60 * Math.PI * r.wheel.dia, s = draw(), L = [];
  const st = (t, v, bad) => { const d = el("div", {className: bad ? "bad" : ""}, el("b", {textContent: v}), t); L.push(d); }; if (s) { const big = Math.max(s.l, s.w, s.h) > 18.05; st(big ? "Starting size. Too big for an 18 in cube" : "Starting size. Fits an 18 in cube", `${s.l.toFixed(1)} × ${s.w.toFixed(1)} × ${s.h.toFixed(1)} in`, big); }
  st("Top speed, unloaded", `${(ips / 12).toFixed(1)} ft/s`); st("Ticks per inch", (537.7 / (Math.PI * r.wheel.dia)).toFixed(1)); if (r.lift.on || r.arm.on) st("Highest reach, about", `${Math.round(3 + (r.lift.on ? r.lift.height : 0) + (r.arm.on ? r.arm.length : 0))} in`); $("stats").replaceChildren(...L);
  $("hw").replaceChildren(el("tr", {}, el("th", {textContent: "Name to use in code"}), el("th", {textContent: "Type"}), el("th", {textContent: "Notes"})), ...hardware(r).map(([n, t, d]) => el("tr", {}, el("td", {}, el("code", {textContent: n})), el("td", {textContent: t}), el("td", {textContent: d}))));
}
let sim = null;
function draw() {
  if (!view) return null; if (model) { view.world.remove(model.group); model.group.traverse(m => { m.geometry?.dispose(); m.material?.dispose?.(); }); } model = V.robotModel(r); view.world.add(model.group); sim = new Sim({type: "field"}, r); view.robot = model; const s = view.size(); cage.visible = showBox; model.pose(sim); view.dirty = true; return s;
}
$("box").onclick = e => { showBox = !showBox; e.target.setAttribute("aria-pressed", String(showBox)); if (cage) cage.visible = showBox; if (view) view.dirty = true; };
$("move").onclick = e => { moving = !moving; e.target.setAttribute("aria-pressed", String(moving)); t0 = 0; if (!moving && model) { sim = new Sim({type: "field"}, r); model.pose(sim); view.dirty = true; } };
$("share").onclick = async e => { const u = location.href.split("#")[0] + "#r=" + pack(r); flash(e.target, await copyText(u) ? "Link copied" : "Couldn't copy"); };
let t0 = 0; function frame(t) {
  requestAnimationFrame(frame); if (!view) return;
  if (moving && sim) { t0 ||= t; const u = (t - t0) / 1000, w = (1 - Math.cos(u * 1.2)) / 2; if (sim.lift) sim.lift.pos = w * 3000; if (sim.arm) sim.arm.pos = w * 700; if (sim.claw) sim.claw.pos = (1 - Math.cos(u * 2.4)) / 2; if (sim.intake) sim.intake.pos = u * 1400; if (sim.fly) sim.fly.pos = u * 90; sim.wheels.forEach(m => { m.pos = u * 400; }); model.pose(sim); view.dirty = true; } view.render();
}
form(); changed(); requestAnimationFrame(frame);
import("./view3d.js").then(v => { V = v; view = new v.View($("view")); $("msg3d").hidden = true; const {THREE} = v; const f = view.floor(72, 24); view.world.add(f); cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(18, 18, 18)), new THREE.LineBasicMaterial({color: 0x00857d})); cage.position.y = 9; view.world.add(cage); view.look("robot"); changed(); }).catch(e => { console.error(e); $("msg3d").textContent = "The 3D view couldn't load on this device. You can still change the robot and code it."; });
