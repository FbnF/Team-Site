// Code Lab front page: lesson list with progress, and a small live RoadRunner demo.
import {TRACKS, LESSONS} from "./lessons.js";
import {isDone} from "./store.js";
import {build, Session} from "./runner.js";
import {DEFAULT_ROBOT, Sim} from "./sim.js";
const $ = id => document.getElementById(id), el = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
$("tracks").replaceChildren(...TRACKS.map(t => { const d = el("div", {className: "tk"}); d.style.setProperty("--c", t.color); const n = t.lessons.filter(l => isDone(l.id)).length; d.append(el("h3", {textContent: t.title}), el("p", {textContent: t.blurb}), el("ol", {}, ...t.lessons.map(l => { const a = el("a", {href: "code.html#" + l.id}, el("i"), el("span", {textContent: l.title})); if (isDone(l.id)) a.append(el("span", {textContent: "(done)", style: "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"})); return el("li", {className: isDone(l.id) ? "done" : ""}, a); })), el("div", {className: "ct", textContent: `${n} of ${t.lessons.length} done`})); return d; }));
const next = LESSONS.find(l => !isDone(l.id)); if (LESSONS.some(l => isDone(l.id))) { $("start").textContent = next ? "Keep going: " + next.title : "Play in the sandbox"; $("start").href = "code.html#" + (next ? next.id : "sandbox"); }

let view = null, ses = null, acc = 0, last = 0; const scene = {type: "field", start: [-40, -30, 0]};
const code = (x, y, a) => `import com.acmerobotics.roadrunner.*;\nimport com.acmerobotics.roadrunner.ftc.Actions;\nimport com.qualcomm.robotcore.eventloop.opmode.*;\nimport org.firstinspires.ftc.teamcode.MecanumDrive;\n@Autonomous(name = "Demo") public class Demo extends LinearOpMode { public void runOpMode() { Pose2d startPose = new Pose2d(-40, -30, 0); MecanumDrive drive = new MecanumDrive(hardwareMap, startPose); Action path = drive.actionBuilder(startPose).splineTo(new Vector2d(${x}, ${y}), Math.toRadians(${a})).build(); waitForStart(); Actions.runBlocking(path); } }`;
$("run").onclick = () => { const v = ["dx", "dy", "da"].map(i => { const e = $(i), n = Math.max(+e.min, Math.min(+e.max, Number(e.value) || 0)); e.value = n; return n; }); ses = new Session(build(code(...v)), scene, DEFAULT_ROBOT); acc = 0; view?.build(ses.sim); $("say").textContent = "Driving…"; for (let i = 0; i < 10; i++) ses.step(); ses.start(); };
function frame(t) {
  requestAnimationFrame(frame); acc += Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (ses && ses.state !== "done") { let n = 0; while (acc >= 0.005 && n++ < 20) { ses.step(); acc -= 0.005; } view?.update(); view?.paths(ses.host.planned); if (ses.state === "done") { const p = ses.sim.pose; $("say").textContent = ses.error ? ses.error.hint || ses.error.message : `Arrived at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) in ${(ses.sim.t - ses.startT).toFixed(1)} seconds.`; } } else acc = 0; view?.render();
}
requestAnimationFrame(frame);
import("./view3d.js").then(({View}) => { view = new View($("view")); view.ctl.enableZoom = false; $("msg3d").hidden = true; view.build(ses?.sim || new Sim(scene, DEFAULT_ROBOT)); }).catch(e => { console.error(e); $("msg3d").textContent = "The 3D view couldn't load on this device. The lessons still work."; });
