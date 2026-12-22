// The motors beside the second lesson, already wired up. Only loaded when that lesson is opened, because the 3D parts are big.
import {createBench} from "../bench.js";
import {make} from "../devices.js";
import {createWorld, defaultConfig} from "../world.js";
import {TPR} from "../sim.js";
import {MOTORS} from "./variables.js";
import {Plot} from "../plot.js";

const AT = [[46, 42], [46, 83]];
// close enough to see the shafts turn, with the hub still in the picture
const one = () => ({at: {x: 22, y: 0, z: 0}, far: 430, fit: 1.25}), two = () => ({at: {x: 22, y: 0, z: 14}, far: 460, fit: 1.25});

/** A joystick in the corner. Returns where it is, using the names gamepad1 has. */
function joystick(el) {
  const at = {left_stick_x: 0, left_stick_y: 0}, base = document.createElement("div"), top = document.createElement("span");
  base.className = "drive-stick";
  base.tabIndex = 0;
  base.setAttribute("role", "application");
  base.setAttribute("aria-label", "Joystick. Use the arrow keys.");
  base.append(top);
  el.append(base);
  const set = (x, y) => {
    const d = Math.max(1, Math.hypot(x, y));
    at.left_stick_x = x / d;
    at.left_stick_y = y / d;                                 // up is negative, same as a real one
    top.style.transform = `translate(${x / d * 24}px, ${y / d * 24}px)`;
  };
  const move = e => { const r = base.getBoundingClientRect(); set((e.clientX - r.left - r.width / 2) / 34, (e.clientY - r.top - r.height / 2) / 34); };
  const KEYS = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]};
  base.addEventListener("pointerdown", e => { base.setPointerCapture(e.pointerId); move(e); });
  base.addEventListener("pointermove", e => { if (base.hasPointerCapture(e.pointerId)) move(e); });
  base.addEventListener("lostpointercapture", () => set(0, 0));
  base.addEventListener("keydown", e => { if (KEYS[e.key]) { e.preventDefault(); set(...KEYS[e.key]); } });
  base.addEventListener("keyup", () => set(0, 0));
  base.addEventListener("blur", () => set(0, 0));
  return at;
}

const INCHES = Math.PI * 3.78 / TPR;
/** A graph of how far motor1 has gone, like the one on FTC Dashboard. The dashed line, or Target if the code sends one, is where it's trying to go. */
function chart(el, endless) {
  const box = Object.assign(document.createElement("figure"), {className: "basics-graph"}), canvas = document.createElement("canvas"), legend = document.createElement("figcaption");
  box.append(legend, canvas);
  el.append(box);
  const plot = Object.assign(new Plot(canvas, legend), {empty: "How far it's gone shows up here."});
  let log = [], ran = null;
  return {
    start(session, target) { ran = session; log = []; plot.reset(["Inches", "Target"], Number.isFinite(target) ? target : undefined); },
    frame(session) {
      if (session !== ran) { ran = session; log = []; }       // the motors loaded after it started
      const t = session.sim.t - session.startT, m = session.sim.motors.motor1, aim = parseFloat(session.host.screen.find(i => i.k === "Target")?.v);
      if (session.state === "running" && (t <= 5 || endless) && m && (!log.length || t - log[log.length - 1].t >= 0.02)) log.push({t, v: {Inches: m.ticks * INCHES, ...Number.isFinite(aim) && {Target: aim}}});
      if (log.length > 800) log.splice(0, 100);
      plot.draw(log, Math.max(0, t - 10));                  // the last 10 seconds, if they keep driving it
    }
  };
}

export function motorStage(el, onError, lesson) {
  const bench = createBench(el, {make, allowed: () => false, onChange() {}, onError});
  const world = createWorld(bench, defaultConfig({motor: MOTORS}));
  bench.connect("battery", "power");
  const rpm = [...el.querySelectorAll("output")];
  const tags = MOTORS.map(m => Object.assign(document.createElement("b"), {className: "basics-tag", textContent: m, hidden: true}));
  tags.forEach(t => t.setAttribute("aria-hidden", "true"));
  el.append(...tags);
  const stick = lesson.joystick ? joystick(el) : null, ds = lesson.telemetry ? el.querySelector(".basics-ds") : null;
  if (ds) { ds.hidden = false; el.classList.add("has-ds"); }
  const graph = lesson.graph ? chart(el, lesson.joystick) : null;
  return {
    bench, world,
    open(step) {
      const n = step.two ? 2 : 1, on = () => world.of("motor").length;
      while (on() < n) {
        const i = on(), {id} = bench.add("motor", AT[i], MOTORS[i]);
        bench.connect(id + ".plug", "m" + i);
        bench.connect(id + ".red", id + ".red");
        bench.connect(id + ".black", id + ".black");
      }
      while (on() > n) bench.remove(MOTORS[on() - 1]);
      rpm[1].parentElement.hidden = n < 2;
      const pad = el.querySelector(".drive-stick");
      if (pad) pad.hidden = !!step.noStick;
      bench.look(n < 2 ? one : two);
    },
    start(session, code) { world.start(session); graph?.start(session, lesson.graph(code || "")); },
    frame(dt, session, step) {
      if (stick) Object.assign(session.host.gamepad1, stick);
      world.tick(dt, session, step);
      MOTORS.forEach((m, i) => {
        const it = bench.items.get(m), text = `${it ? Math.round(it.state.vel / TPR * 60) || 0 : 0} RPM`;
        if (rpm[i].textContent !== text) rpm[i].textContent = text;
      });
      graph?.frame(session);
      if (ds) {
        const text = session.host.screen.map(i => i.k == null ? i.v : `${i.k} : ${i.v}`).join("\n"), out = ds.lastElementChild;
        if (out.textContent !== text) out.textContent = text;
      }
      bench.draw();
      const box = bench.canvas.getBoundingClientRect();
      tags.forEach((t, i) => {                               // the names stay on the motors as the camera moves
        t.hidden = !bench.items.has(MOTORS[i]);
        if (t.hidden) return;
        const [x, y] = bench.where(MOTORS[i]);
        t.style.transform = `translate(${Math.round(x - box.left)}px, ${Math.round(y - box.top)}px) translate(-50%, -50%)`;
      });
    }
  };
}
