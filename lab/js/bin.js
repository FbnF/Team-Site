// The sidebar next to the bench: the parts bin, what's on the mat, and the robot's configuration.
// Click a part to put it on the mat, or drag it to where you want it.
import {BIN, PAINT} from "./devices.js";
import {portNumber, KIND_NAMES} from "./world.js";
import {picture} from "./thumbs.js";

const PLACES = {m: "motor port", s: "servo port", i: "I2C port"};
const SIDE = {left: ", left", right: ", right"};
const nameOf = kind => kind.startsWith("block:") ? kind.slice(6)[0].toUpperCase() + kind.slice(7) + " block"
  : BIN.find(b => b.kind === kind)?.name || (BIN.find(b => b.kind === kind.split(":")[0])?.name ?? kind) + (SIDE[kind.split(":")[1]] || "");
const hex = n => "#" + n.toString(16).padStart(6, "0");

/** el: the <aside>. bench, world: from bench.js and world.js. busy(): true while the code runs. say(text, error): a message. */
export function createBin(el, {bench, world, busy, say, changed, spotFor = () => undefined, dropped = () => {}}) {
  el.innerHTML = `
    <button class="bin-toggle" type="button" aria-expanded="true" aria-controls="bin-body"><span>Parts</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    <div class="bin-body" id="bin-body">
      <p class="bin-none" hidden>The parts you need will show up here.</p>
      <ul class="bin-parts"></ul>
      <button class="bin-all" type="button" hidden>Show all the parts</button>
      <h3>${bench.robot ? "On the robot" : "On the mat"}</h3>
      <ul class="bin-mat"></ul>
      <details class="bin-config">
        <summary>Robot configuration</summary>
        <p>The names your code uses. Changes count the next time you press INIT.</p>
        <div class="bin-ports"></div>
      </details>
    </div>`;
  const $ = s => el.querySelector(s);
  const toggle = $(".bin-toggle");
  const open = yes => {
    el.classList.toggle("shut", !yes);
    toggle.setAttribute("aria-expanded", yes);
    try { localStorage.setItem("fbnf-bin", yes ? "open" : "shut"); } catch { /* fine */ }
  };
  let was = null, lit = "";
  try { was = localStorage.getItem("fbnf-bin"); } catch { /* fine */ }
  open(was ? was === "open" : innerWidth > 900);
  toggle.onclick = () => open(el.classList.contains("shut"));

  // ---- the bin: a picture of each part ----
  const pic = (kind, alt = "") => {
    const img = Object.assign(document.createElement("img"), {alt, width: 200, height: 150, draggable: false});
    picture(kind, url => { img.src = url; });
    return img;
  };
  for (const p of BIN.filter(p => !!p.robot === !!bench.robot)) {
    const li = document.createElement("li");
    li.dataset.part = p.kind;
    if (p.colors) {
      li.className = "blocks";
      const b = Object.assign(document.createElement("button"), {type: "button", className: "part"});
      b.dataset.kind = "block:" + p.colors[0];
      b.append(pic(b.dataset.kind), Object.assign(document.createElement("b"), {textContent: p.name}));
      grabbable(b, b.dataset.kind);
      const row = Object.assign(document.createElement("div"), {className: "colors"});
      for (const c of p.colors) {
        const sw = Object.assign(document.createElement("button"), {type: "button", className: "swatch"});
        sw.dataset.kind = "block:" + c;
        sw.style.setProperty("--c", hex(PAINT[c]));
        sw.setAttribute("aria-label", "Put a " + c + " block on the mat");
        grabbable(sw, sw.dataset.kind);
        row.append(sw);
      }
      li.append(b, row);
    } else {
      const b = Object.assign(document.createElement("button"), {type: "button", className: "part", title: p.part});
      b.dataset.kind = p.kind;
      b.append(pic(p.kind), Object.assign(document.createElement("b"), {textContent: p.name}));
      grabbable(b, p.kind);
      li.append(b);
    }
    $(".bin-parts").append(li);
  }

  // only the parts the guide has gotten to, in the order it uses them. The rest are one click away.
  let only = null, all = false;
  const fits = (li, kinds) => kinds.findIndex(k => k === li.dataset.part || k.split(":")[0] === "block" && li.dataset.part === "block");
  function shelf() {
    const ul = $(".bin-parts"), rows = [...ul.children], some = only && !all;
    let hidden = 0;
    rows.forEach(li => { li.hidden = !!some && fits(li, only) < 0; hidden += li.hidden; });
    if (some) ul.prepend(...rows.filter(li => !li.hidden).sort((a, b) => fits(a, only) - fits(b, only)));
    $(".bin-all").hidden = !hidden;
    $(".bin-none").hidden = hidden < rows.length;
  }
  $(".bin-all").onclick = () => { all = true; shelf(); };

  // click to put it in the first free place, or drag it onto the mat
  function grabbable(b, kind) {
    b.addEventListener("pointerdown", e => {
      if (e.button) return;
      const start = [e.clientX, e.clientY];
      let ghost = null;
      b.setPointerCapture(e.pointerId);
      const move = m => {
        if (!ghost && Math.hypot(m.clientX - start[0], m.clientY - start[1]) < 6) return;
        if (!ghost) {
          ghost = Object.assign(document.createElement("div"), {className: "bin-ghost"});
          const img = b.querySelector("img");
          if (img) ghost.append(img.cloneNode());
          ghost.append(nameOf(kind));
          bench.aimFor(kind);
          document.body.append(ghost);
        }
        ghost.style.left = m.clientX + "px";
        ghost.style.top = m.clientY + "px";
        ghost.classList.toggle("ok", !!bench.ground(m.clientX, m.clientY, kind));
      };
      const up = u => {
        b.removeEventListener("pointermove", move);
        b.removeEventListener("pointerup", up);
        b.removeEventListener("pointercancel", up);
        if (u.type === "pointercancel") { ghost?.remove(); return dropped(); }
        if (!ghost) return add(kind);
        ghost.remove();
        const at = bench.ground(u.clientX, u.clientY, kind);
        if (at) add(kind, at);
        dropped();
      };
      b.addEventListener("pointermove", move);
      b.addEventListener("pointerup", up);
      b.addEventListener("pointercancel", up);
    });
    b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); add(kind); } });
  }
  function add(kind, at) {
    if (!bench.add(kind, at || spotFor(kind))) return say("There's no place left on the robot for another " + nameOf(kind) + ".", true);   // a click puts it where the guide's step wants it, if it says
    changed();
  }

  // ---- what's on the mat ----
  function where(item) {
    const s = world.spot(item), n = portNumber(s);
    if (item.kind === "programmer") return world.inSpot(item.id + ".servo") ? "a servo is on its pins" : "";
    if (!item.plugs) return "";
    if (!s) return "not plugged in";
    if (n === null) return "on the programmer";
    const c = world.config, d = s[0] === "i" ? c.i2c[n] : s[0] === "u" ? c.usb[n - 2] : null;
    const name = s[0] === "m" ? c.motor[n] : s[0] === "s" ? c.servo[n] : d.kind === item.kind ? d.name : "";
    return (s[0] === "u" ? `USB ${n}.0 port` : `${PLACES[s[0]]} ${n}`) + (name ? `, "${name}"` : d ? ", not set up for it" : "");
  }
  function list() {
    const ul = $(".bin-mat"), items = world.all();
    ul.replaceChildren(...items.map(item => {
      const li = document.createElement("li");
      const x = Object.assign(document.createElement("button"), {type: "button", className: "put-back", textContent: "×"});
      x.setAttribute("aria-label", "Put the " + nameOf(item.kind) + " back in the bin");
      x.onclick = () => {
        if (busy() && Object.keys(item.plugs || {}).some(p => world.spot(item, p))) return say("Press stop before you unplug anything.", true);
        bench.remove(item.id);
        changed();
      };
      li.append(Object.assign(document.createElement("span"), {innerHTML: `${nameOf(item.kind)}<small>${where(item)}</small>`}), x);
      return li;
    }));
    if (!items.length) ul.innerHTML = "<li class=\"empty\">Nothing yet.</li>";
  }

  // ---- configuration: one name per port, like Configure Robot on the Driver Station ----
  function ports() {
    const c = world.config, box = $(".bin-ports");
    if (box.contains(document.activeElement)) return;        // don't redraw what they're typing in
    const field = (value, set, label) => {
      const i = Object.assign(document.createElement("input"), {value, spellcheck: false});
      i.setAttribute("aria-label", label);
      i.onchange = () => { set(i.value.trim()); changed(); };
      return i;
    };
    const group = (title, rows) => {
      const g = document.createElement("fieldset");
      g.append(Object.assign(document.createElement("legend"), {textContent: title}), ...rows);
      return g;
    };
    const row = (n, ...inputs) => {
      const r = document.createElement("label");
      r.append(Object.assign(document.createElement("span"), {textContent: n}), ...inputs);
      return r;
    };
    box.replaceChildren(
      group("Motor ports", c.motor.map((v, i) => row(i, field(v, x => { c.motor[i] = x; }, "Motor port " + i)))),
      group("Servo ports", c.servo.map((v, i) => row(i, field(v, x => { c.servo[i] = x; }, "Servo port " + i)))),
      group("I2C ports", c.i2c.map((d, i) => {
        const pick = document.createElement("select");
        pick.append(new Option("nothing", ""), ...Object.entries(KIND_NAMES).map(([k, t]) => new Option(t, k)));
        pick.value = d.kind;
        pick.setAttribute("aria-label", "I2C port " + i + " type");
        pick.onchange = () => { d.kind = pick.value; if (d.kind && !d.name) d.name = d.kind === "color" ? "sensor_color" : "distance"; ports(); changed(); };
        return row(i, pick, field(d.name, x => { d.name = x; }, "I2C port " + i + " name"));
      })),
      group("USB ports", c.usb.map((d, i) => {
        const pick = document.createElement("select");
        pick.append(new Option("nothing", ""), new Option("Limelight", "limelight"), new Option("Webcam", "webcam"));
        pick.value = d.kind;
        pick.setAttribute("aria-label", `USB ${i + 2}.0 port type`);
        pick.onchange = () => { d.kind = pick.value; if (d.kind && !d.name) d.name = d.kind === "webcam" ? "Webcam 1" : "limelight"; ports(); changed(); };
        return row(i + 2, pick, field(d.name, x => { d.name = x; }, `USB ${i + 2}.0 port name`));
      }))
    );
    box.querySelectorAll("input, select").forEach(i => { i.disabled = busy(); });
  }

  return {
    refresh() { list(); ports(); },
    /** show just these kinds, or null for all of them */
    only(kinds) { if (JSON.stringify(kinds) !== JSON.stringify(only)) { only = kinds; shelf(); } },
    /** light up these kinds in the bin, or nothing */
    point(kinds) {
      kinds = kinds ? [kinds].flat() : [];
      el.querySelectorAll("[data-kind]").forEach(b => {
        const d = b.dataset.kind;                            // "block" lights up the wood block itself, not each color
        b.classList.toggle("here", kinds.some(k => d === k || (!k.includes(":") && b.classList.contains("part") && d.startsWith(k + ":"))));
      });
      const key = kinds.join();
      if (key && key !== lit) { open(true); const li = el.querySelector(".here")?.closest("li"), box = $(".bin-body"); if (li) box.scrollTop += li.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; }
      lit = key;
    }
  };
}
