// Homepage, Learn to program: types a few lines of a guide's code, plays the clip of it running, then goes on to the next one.
// The clips were recorded on the guides' own benches running this code. `at` is which line of `code` was running, from how many seconds in.
(() => {
  const PARTS = {
    motor: {at: [[0, 1], [2, 3], [4, 1]],
      code: "motor.setPower(0.5);    // half power\nsleep(2000);            // for 2 seconds\nmotor.setPower(-0.5);   // the other way\nsleep(2000);"},
    servo: {at: [[0, 1], [1.2, 3], [2.4, 1], [3.6, 3]],
      code: "servo.setPosition(1);   // all the way over\nsleep(1200);            // give it time to move\nservo.setPosition(0);   // and back\nsleep(1200);"},
    color: {at: [[0, 0], [1.03, 3], [2.77, 0], [3.8, 6]],
      code: 'NormalizedRGBA c = sensor.getNormalizedColors();\nif (c.green > 0.2) {\n    telemetry.addData("Block", "green");\n}\nif (c.blue > 0.2) {\n    telemetry.addData("Block", "blue");\n}\ntelemetry.update();'},
    distance: {at: [[0, 4], [1.17, 2], [4.33, 4]],
      code: "if (sensor.getDistance(DistanceUnit.CM) < 10) {\n    motor.setPower(0.5);\n} else {\n    motor.setPower(0);\n}"}
  };
  const box = document.getElementById("learn-show"), code = document.getElementById("learn-code"), pause = document.getElementById("learn-pause");
  const tabs = [...box.querySelectorAll("[data-part]")], names = Object.keys(PARTS), clip = n => document.getElementById("learn-" + n);
  let part = "", turn = 0, near = false, paused = matchMedia("(prefers-reduced-motion: reduce)").matches, lines = [], typing = [];

  const paint = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/(\/\/.*)|("[^"]*")|\b(while|if|else)\b|(-?\b\d+(?:\.\d+)?\b)/g, (m, note, str, key) => `<span class="${note ? "c" : str ? "s" : key ? "k" : "n"}">${m}</span>`);
  const light = n => lines.forEach((l, i) => l.classList.toggle("now", n && i === n));

  function show(name) {
    part = name;
    const me = ++turn, p = PARTS[name], v = clip(name);
    names.forEach(n => { clip(n).hidden = n !== name; clip(n).pause(); });
    tabs.forEach(t => t.setAttribute("aria-pressed", t.dataset.part === name));
    code.innerHTML = ["while (opModeIsActive()) {", ...p.code.split("\n").map(l => "    " + l), "}"].map(l => `<div><span>${paint(l)}</span></div>`).join("");
    lines = [...code.children];
    code.classList.toggle("short", lines.length < 8);
    try { v.currentTime = 0; } catch { /* not loaded yet */ }
    typing = [];
    if (paused) return;
    let wait = 250;
    typing = lines.map(l => {
      const text = l.firstChild, n = text.textContent.trim().length, long = 80 + n * 16;
      const a = text.animate({clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"]}, {duration: long, delay: wait, easing: `steps(${Math.max(n, 1)})`, fill: "backwards"});
      wait += long;
      return a;
    });
    if (!near) typing.forEach(a => a.pause());
    typing.at(-1).finished.then(() => { if (me === turn) go(); }, () => {});
  }
  function go() {
    if (paused || !near) return;
    const me = turn, name = part, v = clip(name);
    v.play().then(function follow() {
      if (me !== turn || v.paused) return;
      light(PARTS[name].at.filter(([t]) => t <= v.currentTime).at(-1)[1]);
      requestAnimationFrame(follow);
    }).catch(() => {});
  }
  const typed = () => typing.every(a => a.playState === "finished");
  function hold() { typing.forEach(a => { if (a.playState === "running") a.pause(); }); clip(part).pause(); }
  function carryOn() {
    if (paused || !near) return;
    if (!typed()) typing.forEach(a => { if (a.playState === "paused") a.play(); });
    else if (clip(part).ended) next(); else go();
  }
  const next = () => show(names[(names.indexOf(part) + 1) % names.length]);
  for (const n of names) clip(n).addEventListener("ended", () => { const me = turn; setTimeout(() => { if (me === turn && !paused && near) next(); }, 900); });

  tabs.forEach(t => t.addEventListener("click", () => show(t.dataset.part)));
  const label = () => { pause.textContent = paused ? "Play" : "Pause"; };
  pause.addEventListener("click", () => { paused = !paused; label(); paused ? hold() : carryOn(); });
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (near) { names.forEach(n => { clip(n).preload = "auto"; }); carryOn(); } else hold();
  }, {threshold: 0.35}).observe(box);
  // the button types itself out the first time it's on screen
  const start = document.querySelector(".learn-start");
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { start.classList.add("typing"); me.disconnect(); } }, {threshold: 1}).observe(start);
  label();
  show("motor");
})();
