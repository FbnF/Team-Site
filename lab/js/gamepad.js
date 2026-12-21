// On-screen gamepad. `pad` uses the same names as gamepad1 in the FTC SDK.
export const pad = {left_stick_x: 0, left_stick_y: 0, right_stick_x: 0, right_stick_y: 0, left_trigger: 0, right_trigger: 0};

const isPress = e => e.key === " " || e.key === "Enter";

for (const b of document.querySelectorAll("[data-button]")) {
  const name = b.dataset.button;
  let presses = 0;
  const set = on => {
    if (on) presses++;
    pad[name] = name.endsWith("trigger") ? +on : on;
    b.classList.toggle("down", on);
  };
  set(false);
  // a quick tap can be over before the program looks, so hold it until it has
  const release = () => { const n = presses; requestAnimationFrame(() => requestAnimationFrame(() => { if (n === presses) set(false); })); };
  b.addEventListener("pointerdown", e => { b.setPointerCapture(e.pointerId); set(true); });
  b.addEventListener("lostpointercapture", release);
  b.addEventListener("keydown", e => { if (isPress(e)) { e.preventDefault(); set(true); } });
  b.addEventListener("keyup", e => { if (isPress(e)) release(); });
  b.addEventListener("blur", () => set(false));
  b.addEventListener("contextmenu", e => e.preventDefault());
}

for (const s of document.querySelectorAll("[data-stick]")) {
  const name = s.dataset.stick;
  const set = (x, y) => {
    const d = Math.max(1, Math.hypot(x, y));
    pad[name + "_x"] = x / d;
    pad[name + "_y"] = y / d;                               // up is negative, same as a real gamepad
    s.firstElementChild.style.transform = `translate(${x / d * 13}px, ${y / d * 13}px)`;
  };
  const move = e => {
    const r = s.getBoundingClientRect();
    const reach = r.width * 0.42;
    set((e.clientX - r.left - r.width / 2) / reach, (e.clientY - r.top - r.height / 2) / reach);
  };
  const ARROWS = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]};
  s.addEventListener("pointerdown", e => { s.setPointerCapture(e.pointerId); move(e); });
  s.addEventListener("pointermove", e => { if (s.hasPointerCapture(e.pointerId)) move(e); });
  s.addEventListener("lostpointercapture", () => set(0, 0));
  s.addEventListener("keydown", e => { if (ARROWS[e.key]) { e.preventDefault(); set(...ARROWS[e.key]); } });
  s.addEventListener("keyup", () => set(0, 0));
  s.addEventListener("blur", () => set(0, 0));
}

// Both sticks at once, which a mouse can't do: W A S D move the left stick and the arrow keys the right one,
// unless you're typing somewhere. A real controller plugged into the computer works too (see poll).
const KEYS = {w: ["left", 0, -1], s: ["left", 0, 1], a: ["left", -1, 0], d: ["left", 1, 0],
  ArrowUp: ["right", 0, -1], ArrowDown: ["right", 0, 1], ArrowLeft: ["right", -1, 0], ArrowRight: ["right", 1, 0]};
const held = new Set();
const typing = e => e.target.closest?.("input, textarea, select, .CodeMirror, [data-stick]");
function keysToSticks() {
  for (const side of ["left", "right"]) {
    let x = 0, y = 0;
    for (const k of held) if (KEYS[k][0] === side) { x += KEYS[k][1]; y += KEYS[k][2]; }
    const d = Math.max(1, Math.hypot(x, y));
    pad[side + "_stick_x"] = x / d;
    pad[side + "_stick_y"] = y / d;
    const s = document.querySelector(`[data-stick="${side}_stick"]`);
    if (s) s.firstElementChild.style.transform = `translate(${x / d * 13}px, ${y / d * 13}px)`;
  }
}
addEventListener("keydown", e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (!KEYS[k] || typing(e) || e.metaKey || e.ctrlKey || !document.querySelector(".gamepad")?.offsetParent) return;
  e.preventDefault();
  held.add(k);
  keysToSticks();
});
addEventListener("keyup", e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (held.delete(k)) keysToSticks();
});
addEventListener("blur", () => { if (held.size) { held.clear(); keysToSticks(); } });

let real = false;
/** copies a real controller's sticks and triggers into pad, once a frame. Standard layout: axes 0-3 are the sticks. */
export function poll() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!g) return void (real = false);
  const dead = v => Math.abs(v) < 0.08 ? 0 : v;
  const moved = g.axes.some(v => Math.abs(v) > 0.08) || g.buttons.some(b => b.pressed);
  if (!moved && !real) return;                             // leave the on-screen one alone until the real one is used
  real = true;
  [pad.left_stick_x, pad.left_stick_y, pad.right_stick_x, pad.right_stick_y] = [0, 1, 2, 3].map(i => dead(g.axes[i] || 0));
  pad.left_trigger = g.buttons[6]?.value || 0;
  pad.right_trigger = g.buttons[7]?.value || 0;
  const BUTTONS = {a: 0, b: 1, x: 2, y: 3, left_bumper: 4, right_bumper: 5, dpad_up: 12, dpad_down: 13, dpad_left: 14, dpad_right: 15};
  for (const [k, i] of Object.entries(BUTTONS)) pad[k] = !!g.buttons[i]?.pressed;
  for (const side of ["left", "right"]) {
    const s = document.querySelector(`[data-stick="${side}_stick"]`);
    if (s) s.firstElementChild.style.transform = `translate(${pad[side + "_stick_x"] * 13}px, ${pad[side + "_stick_y"] * 13}px)`;
  }
}
