// The Code Lab page: lesson text, editor, simulator and checks.
import {TRACKS, LESSONS, lessonById, grade} from "./lessons.js";
import {build, runHeadless, Session} from "./runner.js";
import {Sim, PIECE_COLORS, DEFAULT_ROBOT} from "./sim.js";
import {Plot} from "./plot.js";
import {loadRobot, cleanRobot, hardware, starterCode, SANDBOX_SCENES, pack, unpack} from "./robot.js";
import {isDone, markDone, getCode, setCode, flash, copyText} from "./store.js";

const $ = id => document.getElementById(id), el = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
let L = null, robot = DEFAULT_ROBOT, ses = null, view = null, acc = 0, lastT = 0, ed = null, showing = false, marks = [], sceneId = "pieces", bench = {}, shared = null;
const plot = new Plot($("plot"), $("keys"));

// ------------------------------------------------------------------ editor (plain textarea if the CDN is blocked)
const ta = $("src");
if (window.CodeMirror) {
  ed = window.CodeMirror.fromTextArea(ta, {mode: "text/x-java", lineNumbers: true, indentUnit: 4, tabSize: 4, matchBrackets: true, autoCloseBrackets: true, viewportMargin: 40, inputStyle: "contenteditable",
    extraKeys: {Tab: c => c.somethingSelected() ? c.execCommand("indentMore") : c.execCommand("insertSoftTab"), "Shift-Tab": "indentLess", Esc: () => { ed.getInputField().blur(); $("check").focus(); }, "Cmd-Enter": check, "Ctrl-Enter": check, "Cmd-/": "toggleComment"}});
  ed.getInputField().setAttribute("aria-label", "Java code. Press Escape to leave the editor."); ed.on("change", changed);
} else ta.addEventListener("input", changed);
const src = () => ed ? ed.getValue() : ta.value, setSrc = s => { if (ed) { ed.setValue(s); ed.clearHistory(); } else ta.value = s; unmark(); };
function changed() { if (L && !showing && !loading) setCode(L.id, src()); unmark(); }
function home() { if (ed) { const n = src().split("\n").findIndex(l => /^@(TeleOp|Autonomous)/.test(l)); ed.refresh(); ed.scrollTo(0, Math.max(0, ed.heightAtLine(Math.max(0, n - 1), "local"))); } }
function unmark() { if (ed) marks.forEach(h => ed.removeLineClass(h, "background")); marks = []; }
function markLine(n, cls = "cm-err") { if (ed && n > 0 && n <= ed.lineCount()) { const h = ed.getLineHandle(n - 1); ed.addLineClass(h, "background", cls); marks.push(h); } }
function goto(n) { tab("code"); if (ed) { ed.focus(); ed.setCursor(n - 1, 0); ed.scrollIntoView(null, 120); } else ta.focus(); }

// ------------------------------------------------------------------ lessons
let loading = false;
const sandbox = {id: "sandbox", title: "Sandbox"};
function load(id) {
  stopRun(); L = id === "sandbox" ? sandbox : lessonById(id) || LESSONS[0]; showing = false; $("solve").textContent = "Solution"; $("out").replaceChildren(); robot = L === sandbox ? shared?.robot || loadRobot() : DEFAULT_ROBOT; loading = true;
  if (L === sandbox) { L.starter = starterCode(robot); } setSrc((L === sandbox && shared?.code) || getCode(L.id) || L.starter); loading = false; home(); if (L === sandbox && shared) { setCode("sandbox", src()); }
  document.title = `${L.title} | FbnF Code Lab`; $("pick").value = L.id; const i = LESSONS.indexOf(L), sb = L === sandbox; $("check").hidden = $("solve").hidden = sb; $("share").hidden = !sb;
  const p = $("prev"), n = $("next"); p.style.visibility = !sb && i > 0 ? "" : "hidden"; n.style.visibility = sb ? "hidden" : ""; if (!sb) { if (i) p.href = "#" + LESSONS[i - 1].id; n.href = "#" + (LESSONS[i + 1]?.id || "sandbox"); n.textContent = LESSONS[i + 1] ? "Next →" : "Open the sandbox →"; }
  const t = TRACKS.find(t => t.id === L.track); $("lesson").scrollTop = 0;
  if (sb) sandboxInfo(); else $("lesson").innerHTML = `<div class="track">${t.title} · ${t.lessons.indexOf(L) + 1} of ${t.lessons.length}</div><h1>${L.title}</h1>${L.learn}<div class="task"><h2>Your turn</h2><ol>${L.task.map(x => `<li>${x}</li>`).join("")}</ol></div><details><summary>Need a hint?</summary><p></p></details><div id="after"${isDone(L.id) && L.after ? "" : " hidden"}><p>${L.after || ""}</p></div>`;
  if (!sb) { $("lesson").querySelector("details p").textContent = L.hint; $("lesson").querySelectorAll("a").forEach(a => { a.target = "_blank"; }); }
  const sc = scene(); bench = {}; $("l-color").hidden = !(L.bench || []).includes("color"); $("l-dist").hidden = !(L.bench || []).includes("distance"); $("b-color").value = sc.color || "green"; $("b-dist").value = sc.distance || 20; $("b-batt").value = 100; knobs(); $("l-batt").hidden = !(sb || L.conditions); $("bump").hidden = !(sb || L.track === "pid" && L.id !== "i" || L.track === "roadrunner" || L.id === "transitions");
  fresh(); refreshFile(); plot.reset(L.plot, L.targetLine);
}
function sandboxInfo() {
  const b = $("lesson"); b.replaceChildren(el("div", {className: "track", textContent: "Sandbox"}), el("h1", {textContent: `Code ${robot.name}`}), el("p", {textContent: "No tasks here. This is the robot from your Robot Builder, with a working driver program to start from. Change anything."}));
  const s = el("select", {className: "btn"}); for (const [k, v] of Object.entries(SANDBOX_SCENES)) s.append(el("option", {value: k, textContent: v.name})); s.value = sceneId; s.setAttribute("aria-label", "Field setup"); s.onchange = () => { sceneId = s.value; stopRun(); fresh(); };
  const r = el("button", {className: "btn", type: "button", textContent: "New program for this robot"}); r.onclick = () => { if (confirm("Replace the code in the editor with a fresh program for this robot?")) { setSrc(L.starter); setCode("sandbox", null); refreshFile(); } };
  const tb = el("table", {}, el("tr", {}, el("th", {textContent: "Name in code"}), el("th", {textContent: "Type"}))); for (const [n, t, d] of hardware(robot)) tb.append(el("tr", {}, el("td", {}, el("code", {textContent: n}), el("div", {textContent: d, style: "color:var(--mut);font-size:.8rem"})), el("td", {textContent: t})));
  b.append(el("p", {}, s), el("p", {}, r, " ", el("a", {href: "builder.html", textContent: "Change the robot"})), el("h2", {textContent: "Hardware map"}), tb, el("h2", {textContent: "Good to know"})); const ul = el("ul"); b.append(ul);
  for (const t of ["Plug in a real gamepad over USB or Bluetooth and press a button. It works here too.", "Everything in the lessons works here, including RoadRunner with MecanumDrive.", "Lambdas and anonymous classes work in Android Studio but not in this lab."]) ul.append(el("li", {textContent: t}));
}
const scene = () => L === sandbox ? SANDBOX_SCENES[sceneId] : L.scene;
const refreshFile = () => { $("file").textContent = (/class\s+(\w+)/.exec(src())?.[1] || "OpMode") + ".java"; pad(); };
function pad() { $("pad").hidden = !/gamepad[12]/.test(src()); }

// ------------------------------------------------------------------ problems and checks
function report(c, rest = []) {
  unmark(); const ul = el("ul"); for (const e of c.errors || []) { markLine(e.line); ul.append(item("no", e.line, e.message, e.hint)); } for (const w of c.warnings || []) ul.append(item("wr", w.line, w.msg)); ul.append(...rest); $("out").replaceChildren(...(ul.children.length ? [ul] : [])); if (c.errors?.length) tabHint();
}
function item(cls, line, msg, why) { const li = el("li", {className: cls}); if (line) { const b = el("button", {className: "ln", type: "button", textContent: `Line ${line}`}); b.onclick = () => goto(line); li.append(b, ": "); } li.append(el("span", {className: "msg", textContent: msg})); if (why) li.append(el("span", {className: "why", textContent: why})); return li; }
function tabHint() { if (matchMedia("(max-width:1020px)").matches) tab("code"); }
function check() {
  if (L === sandbox) return; refreshFile(); const g = grade(L, src(), build, runHeadless); if (!g.compile.ok) return report(g.compile);
  const err = g.results.find(r => r.error)?.error; report({warnings: g.compile.warnings, errors: []}); const ul = el("ul"); if (err) { markLine(err.line); ul.append(item("no", err.line, err.message, err.hint)); } else for (const r of g.results) ul.append(el("li", {className: r.ok ? "ok" : "no"}, r.name, ...(r.ok ? [] : [el("span", {className: "why", textContent: r.why})])));
  const all = !err && g.results.every(r => r.ok), kids = [ul, ...$("out").children]; if (all && !showing) { markDone(L.id); fillPick(); $("after").hidden = !L.after; const i = LESSONS.indexOf(L), nx = LESSONS[i + 1]; kids.unshift(el("div", {className: "win"}, el("p", {}, el("b", {textContent: "All checks pass."}), " Nice work."), el("a", {className: "btn primary", href: "#" + (nx?.id || "sandbox"), textContent: nx ? `Next: ${nx.title}` : "Open the sandbox"}))); }
  $("out").replaceChildren(...kids); $("out").scrollTop = 0; tabHint();
}

// ------------------------------------------------------------------ running
const live = () => ses && ses.state !== "done";
function fresh() { acc = 0; const s = {...scene(), ...bench, battery: $("b-batt").value / 100}; idle = new Sim(s, robot); ses = null; view?.build(idle); $("tele").replaceChildren(); ui(); }
let idle = null;
function go() {
  if (!ses || ses.state === "done") {
    const c = build(src()); refreshFile(); if (!c.ok) { report(c); status("Fix the errors first."); return; } report(c); fresh(); ses = new Session(c, idle.scene, robot); ses.name = c.name; view?.build(ses.sim); plot.reset(L.plot, L.targetLine); $("tele").replaceChildren(); if (ed) ed.getInputField().blur(); $("go").focus(); tabRobot();
  } else if (ses.state === "init") ses.start(); else if (ses.state === "running") ses.stop(); ui();
}
function tabRobot() { if (matchMedia("(max-width:1020px)").matches) tab("robot"); }
function stopRun() { if (live()) { ses.end(); } ses = null; release(); }
function status(t) { $("st").textContent = t; }
function ui() {
  const b = $("go"), s = ses?.state; b.className = "btn primary" + (s === "init" ? " start" : s === "running" || s === "stopping" ? " stop" : ""); b.textContent = s === "init" ? "▶ START" : s === "running" || s === "stopping" ? "■ STOP" : "INIT";
  if (!ses) status("Press INIT to load your code."); else if (s === "init") status(`"${ses.name}" is ready. Press START.`); else if (s === "done") { if (ses.error) { const e = ses.error; status("Your code stopped with an error."); report({errors: [{line: e.line, message: e.message, hint: e.hint}]}); } else status("OpMode finished."); }
}
let lastState = "";
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - lastT) / 1000 || 0); lastT = now;
  if (ses) {
    if (live()) { pads(); acc += dt * $("speed").value; } else if (Object.values(ses.sim.motors).some(m => Math.abs(m.vel) > 5) || ses.sim.pieces.some(q => q.state === "air")) acc += dt; else acc = 0;
    let n = 0; while (acc >= 0.005 && n++ < 20) { ses.step(); acc -= 0.005; } if (n >= 20) acc = 0;
    if (n) { view?.update(); view?.paths(ses.host.planned); if (ses.host.screen !== lastScreen) { lastScreen = ses.host.screen; $("tele").replaceChildren(...lastScreen.map(i => el("div", {textContent: i.k === null ? i.v : `${i.k} : ${i.v}`}))); } if ((fr = (fr + 1) % 4) === 0 || !live()) plot.draw(ses.host.log, ses.startT); }
    if (ses.state === "running") { const t = (ses.sim.t - ses.startT).toFixed(1), sc = ses.sim.goals.length ? `, score ${ses.sim.score}` : ""; $("st").innerHTML = `Running <b>${t} s</b>${sc}`; }
    if (ses.state !== lastState) { lastState = ses.state; ui(); }
  } else lastState = ""; view?.render();
}
let fr = 0, lastScreen = null;

// ------------------------------------------------------------------ gamepad: on-screen, keyboard, and real ones
const held = new Set(), stick = {left: [0, 0], right: [0, 0]}, KEYB = {a: "a", b: "b", x: "x", y: "y", q: "left_bumper", e: "right_bumper", 1: "left_trigger", 2: "right_trigger"}, KEYS = {ArrowUp: ["left", 1, -1], ArrowDown: ["left", 1, 1], ArrowLeft: ["left", 0, -1], ArrowRight: ["left", 0, 1], i: ["right", 1, -1], k: ["right", 1, 1], j: ["right", 0, -1], l: ["right", 0, 1]}, down = new Set();
const btn = n => document.querySelector(`[data-b="${n}"]`);
function press(n, on) { on ? held.add(n) : held.delete(n); btn(n)?.classList.toggle("on", on); }
function release() { [...held].forEach(n => press(n, false)); down.clear(); stick.left = [0, 0]; stick.right = [0, 0]; knobsDraw(); }
function pads() {
  const g = ses.host.gamepad1, real = [...(navigator.getGamepads?.() || [])].find(p => p?.connected), B = ["a", "b", "x", "y", "left_bumper", "right_bumper", null, null, "back", "start", "left_stick_button", "right_stick_button", "dpad_up", "dpad_down", "dpad_left", "dpad_right"];
  B.forEach((n, i) => { if (n) g[n] = held.has(n) || !!real?.buttons[i]?.pressed; }); const ax = (s, i, r) => { const v = stick[s][i]; return v || (real ? real.axes[r] || 0 : 0); };
  g.left_stick_x = ax("left", 0, 0); g.left_stick_y = ax("left", 1, 1); g.right_stick_x = ax("right", 0, 2); g.right_stick_y = ax("right", 1, 3); g.left_trigger = held.has("left_trigger") ? 1 : real?.buttons[6]?.value || 0; g.right_trigger = held.has("right_trigger") ? 1 : real?.buttons[7]?.value || 0; Object.assign(ses.host.gamepad2, {a: g.a && false});
}
function knobsDraw() { document.querySelectorAll(".stick").forEach(s => { const [x, y] = stick[s.dataset.s]; s.firstElementChild.style.transform = `translate(${x * 20}px,${y * 20}px)`; }); }
document.querySelectorAll(".pb").forEach(b => { b.type = "button"; const n = b.dataset.b; b.addEventListener("pointerdown", e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(n, true); }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, () => press(n, false)); b.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(n, true); } }); b.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") press(n, false); }); });
document.querySelectorAll(".stick").forEach(s => { const mv = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), y = (e.clientY - r.top - r.height / 2) / (r.width * 0.36); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } stick[s.dataset.s] = [x, y]; knobsDraw(); }; s.addEventListener("pointerdown", e => { s.setPointerCapture(e.pointerId); mv(e); }); s.addEventListener("pointermove", e => { if (s.hasPointerCapture(e.pointerId)) mv(e); }); s.addEventListener("lostpointercapture", () => { stick[s.dataset.s] = [0, 0]; knobsDraw(); }); });
function key(e, on) {
  if (on && (!live() || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input,select,textarea,.CodeMirror"))) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (KEYB[k]) { press(KEYB[k], on); if (on) e.preventDefault(); } else if (KEYS[k]) { on ? down.add(k) : down.delete(k); if (on) e.preventDefault(); for (const s of ["left", "right"]) for (const a of [0, 1]) stick[s][a] = [...down].reduce((v, q) => KEYS[q][0] === s && KEYS[q][1] === a ? v + KEYS[q][2] : v, 0); knobsDraw(); }
}
addEventListener("keydown", e => key(e, true)); addEventListener("keyup", e => key(e, false)); addEventListener("blur", release);

// ------------------------------------------------------------------ controls
function knobs() { $("o-dist").textContent = Math.round($("b-dist").value * 2.54) + " cm"; $("o-batt").textContent = $("b-batt").value + "%"; }
const sims = () => ses?.sim || idle;
$("b-color").append(...PIECE_COLORS.map(c => el("option", {value: c, textContent: c}))); $("b-color").onchange = e => { bench.color = sims().benchColor = e.target.value; view?.update(); };
$("b-dist").oninput = e => { bench.distance = sims().benchDistance = +e.target.value; knobs(); view?.update(); }; $("b-batt").oninput = e => { sims().battery = e.target.value / 100; knobs(); };
$("bump").onclick = () => { sims().bump((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() < 0.5 ? -1 : 1) * 0.4); view?.update(); };
$("go").onclick = go; $("check").onclick = check; $("copy").onclick = async e => flash(e.target, await copyText(src()) ? "Copied" : "Couldn't copy");
$("share").onclick = async e => { const u = location.href.split("#")[0] + "#s=" + pack({c: src(), r: robot}); flash(e.target, await copyText(u) ? "Link copied" : "Couldn't copy"); };
$("reset").onclick = () => { if (src() !== L.starter && !showing && !confirm("Throw away your changes and go back to the starting code?")) return; stopRun(); showing = false; $("solve").textContent = "Solution"; loading = true; setSrc(L.starter); loading = false; setCode(L.id, null); $("out").replaceChildren(); refreshFile(); fresh(); };
$("solve").onclick = () => { stopRun(); showing = !showing; loading = true; setSrc(showing ? L.solution : getCode(L.id) || L.starter); loading = false; home(); $("solve").textContent = showing ? "Back to mine" : "Solution"; $("out").replaceChildren(); refreshFile(); fresh(); };
document.querySelectorAll("[data-cam]").forEach(b => { b.onclick = () => { if (!view) return; const c = b.dataset.cam; view.follow = c === "robot" && !view.follow && sims().type === "field"; document.querySelector('[data-cam="robot"]').setAttribute("aria-pressed", String(view.follow)); if (view.follow) { view.look("robot"); view.ctl.target.set(0, 5, 0); } else view.look(sims().type === "bench" ? (c === "top" ? "top" : "bench") : c === "top" ? "top" : sims().scene.view || "iso"); view.update(); }; });
function tab(t) { document.querySelector(".panes").dataset.tab = t; document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.t === t))); if (t === "code" && ed) setTimeout(() => ed.refresh(), 0); }
document.querySelectorAll(".tabs button").forEach(b => { b.onclick = () => tab(b.dataset.t); });
function fillPick() { const v = L?.id; $("pick").replaceChildren(...TRACKS.map(t => { const g = el("optgroup", {label: t.title}); g.append(...t.lessons.map(l => el("option", {value: l.id, textContent: (isDone(l.id) ? "✓ " : "") + l.title}))); return g; }), el("optgroup", {label: "Free play"}, el("option", {value: "sandbox", textContent: "Sandbox"}))); if (v) $("pick").value = v; }
$("pick").onchange = e => { location.hash = e.target.value; };
function route() { const h = location.hash.slice(1); if (h.startsWith("s=")) { const d = unpack(h.slice(2)); if (d && typeof d.c === "string") shared = {code: d.c.slice(0, 60000), robot: cleanRobot(d.r)}; history.replaceState(null, "", "#sandbox"); return load("sandbox"); } load(h || LESSONS.find(l => !isDone(l.id))?.id || LESSONS[0].id); tab(matchMedia("(max-width:1020px)").matches ? "lesson" : "code"); }
addEventListener("hashchange", route); fillPick(); route(); requestAnimationFrame(frame);

import("./view3d.js").then(({View}) => { view = new View($("view")); $("msg3d").hidden = true; view.build(ses?.sim || idle); }).catch(e => { console.error(e); $("msg3d").textContent = "The 3D view couldn't load on this device. Your code still runs, and telemetry, the graph and the checks still work."; });
window.__lab = {get ses() { return ses; }, get view() { return view; }, setSrc, go, check, load};
