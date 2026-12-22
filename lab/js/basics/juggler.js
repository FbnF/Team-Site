// The juggling robot at the end of the first lesson, made of real parts. Each variable they write changes one thing: the name on its sign, how many balls,
// how fast, and whether they're on fire. This file has the picture, and what to ask for next.
import {declaration, variablesCoach} from "./coach.js";

const mod = (a, n) => ((a % n) + n) % n, mix = (a, b, t) => a + (b - a) * t;

// ---- what to make ----
const KIND = "int|double|float|boolean|String|long|char", MADE = new RegExp(`\\b(${KIND})\\s+(\\w+)\\s*=\\s*([^=;\\s][^;\\n]*);`, "g");
const made = code => [...code.replace(/\/\/.*/g, "").matchAll(MADE)].map(([, kind, name, value]) => ({kind, name, value: value.trim().replace(/^"(.*)"$/, "$1"), whole: `${kind} ${name} = ${value};`}));
export const GOALS = [
  {kind: "String", name: "name", first: "Type String", value: "Now a name in quotes and a ; like \"Sam\";", mixed: n => `Type the word name here. ${n} goes in the quotes:\nString name = "${n}";`,
    text: "Let's use everything so far to make a robot that juggles. First, give it a name. Type <code>String name = \"Sam\";</code> but put your robot's name inside the quotes. Don't forget the <code>;</code> at the end. Java needs one after every variable you make.",
    why: "A name is words, so it has to be a <code>String</code>.", bad: v => !v.trim() && ["There's nothing between the quotes, so its sign is blank. Put a name in there.", "Put a name in the quotes"]},
  {kind: "int", name: "balls", first: "Type int", value: "Now how many balls and a ; like 3;", mixed: () => "Call this one balls:\nint balls = 3;",
    text: "Now give your robot something to juggle. On the next line, make an <code>int</code> called <code>balls</code> and pick how many. End it with a <code>;</code> like the first one.",
    why: "You can't juggle half a ball, so it has to be an <code>int</code>.", bad: v => +v < 1 && [+v < 0 ? "You can't juggle less than 0 balls. Try 3." : "With 0 balls there's nothing to juggle. Try 3.", "Try 3"]},
  {kind: "double", name: "speed", first: "Type double", value: "Now how fast and a ; like 1.5;", mixed: () => "Call this one speed:\ndouble speed = 1.5;",
    text: "Now set how fast it juggles. Make a <code>double</code> called <code>speed</code>. 1.0 is the normal speed, and 2.0 is twice as fast. Don't forget the <code>;</code>.",
    why: "It has to be a <code>double</code>, so you can use numbers like 1.5.", bad: v => +v === 0 && ["A speed of 0 freezes the balls in the air. Try 1.5.", "Try 1.5"]},
  {kind: "boolean", name: "onFire", first: "Type boolean", value: "Now true and a ; like true;", mixed: () => "Call this one onFire:\nboolean onFire = true;",
    text: "One more. Let's light the balls on fire. They're either on fire or they're not, so make a <code>boolean</code> called <code>onFire</code> and set it to <code>true</code>. End it with a <code>;</code> too.",
    why: "There are only two choices, so it has to be a <code>boolean</code>.", bad: v => v === "false" && ["It's <code>false</code>, so there's no fire. Change it to <code>true</code>.", "Change this to true"]}
];
const same = (a, b) => { a = a.toLowerCase(); b = b.toLowerCase(); return a === b || a + "s" === b || b + "s" === a; };
/** the first thing that isn't right yet: {goal, has, bad}, or undefined when it's all there */
function next(code, values) {
  const list = made(code).filter(v => values || !declaration(v.whole));        // without values it didn't run, so skip lines that can't be right
  for (const goal of GOALS) {
    const has = list.find(v => v.name === goal.name), value = values?.[goal.name] ?? has?.value;
    if (!has || has.kind !== goal.kind) return {goal, has, list};
    const bad = goal.bad(String(value));
    if (bad) return {goal, has, list, bad};
  }
}
/** what the step says while they're still working on it */
export function jugglerSays({code, values, error}) {
  const now = next(code, error ? null : values);
  if (!now) return "";
  const {goal, has, list, bad} = now;
  if (bad) return bad[0];
  if (has) return `<code>${goal.name}</code> is ${/^i/.test(has.kind) ? "an" : "a"} <code>${has.kind}</code> right now. ${goal.why}`;
  const other = list.filter(v => v.kind === goal.kind && !GOALS.some(g => g.name === v.name)).at(-1);
  return other ? `You made <code>${other.name}</code>, and it works. But the robot is looking for one called <code>${goal.name}</code>, spelled just like that.` : goal.text;
}
export const jugglerDone = ({code, values, error}) => !error && !next(code, values) && GOALS.every(g => g.name in values);
export const jugglerHolds = ({code, values, error}) => !error && GOALS.every(g => g.name in values && made(code).some(v => v.name === g.name && v.kind === g.kind));
/** [row, what to say, soft]. soft: it's only what's next, so a real mistake matters more */
export function jugglerCoach(code) {
  const now = next(code), wrong = variablesCoach(code, now?.goal);
  if (wrong && code.trim()) return code.split("\n")[wrong[0]].trim() ? wrong : [...wrong, true];
  if (!now) return null;
  const {goal, has, list, bad} = now, lines = code.split("\n"), last = lines.length - 1;
  const rowOf = name => lines.findIndex(l => new RegExp(`\\b(${KIND})\\s+${name}\\s*=`).test(l));
  if (bad) return [rowOf(goal.name), bad[1], true];
  if (has) return [rowOf(goal.name), `Change ${has.kind} to ${goal.kind}`, true];
  const close = list.find(v => v.kind === goal.kind && same(v.name, goal.name));
  if (close) return [rowOf(close.name), `Call it ${goal.name}`, true];
  const other = list.filter(v => v.kind === goal.kind && !GOALS.some(g => g.name === v.name)).at(-1);
  if (other) return [rowOf(other.name), `Change ${other.name} to ${goal.name}`, true];
  return lines[last].trim() ? [last, "Press Enter for a new line", true] : [last, goal.first, true];
}

// ---- the picture ----
const MOST = 60, DARK = "#0b2a33";
const PARTS = ["hub", "webcam", "beam", "claw", "channel", "wheel"];                   // pictures of the real parts, taken from the 3D models in devices.js
function glow(color, size = 32) {
  const c = Object.assign(document.createElement("canvas"), {width: size * 2, height: size * 2}), g = c.getContext("2d"), r = g.createRadialGradient(size, size, 0, size, size, size);
  r.addColorStop(0, color); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, size * 2, size * 2);
  return c;
}
export function createJuggler(canvas) {
  const g = canvas.getContext("2d"), ball = Object.assign(new Image(), {src: "../Images/learn/ball.webp"});
  const parts = Object.fromEntries(PARTS.map(p => [p, Object.assign(new Image(), {src: `../Images/learn/bot-${p}.webp`})]));
  /** draws a part w wide, centered on x, y and turned by a */
  function put(part, x, y, w, a = 0) {
    const im = parts[part];
    if (!im.complete || !im.naturalWidth) return;
    const h = w * im.naturalHeight / im.naturalWidth;
    g.save(); g.translate(x, y); g.rotate(a); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
  }
  const flames = ["rgba(255,175,60,.55)", "rgba(255,95,15,.5)", "rgba(190,30,5,.4)"].map(c => glow(c)), light = glow("rgba(255,120,30,.5)", 128);
  let beat = 0, sparks = [], heat = 0, look = 0;
  return {
    /** v: the variables, as text */
    draw(dt, v) {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); sparks = []; }
      const u = Math.min(w / 340, h / 420), cx = w / 2, n = Math.max(0, Math.min(MOST, Math.floor(+v.balls) || 0));
      const speed = Math.max(-5, Math.min(5, "speed" in v ? +v.speed || 0 : 1)), fire = v.onFire === "true" && n > 0;
      // the timing of a real juggler: hands take turns, and more balls means higher throws
      const held = Math.min(1.2, n * 0.6), high = Math.min(1, 0.32 + n * 0.1) * 265 * u, fly = Math.sqrt(8 * high / (2300 * u)), perBeat = n ? fly / (n - held) : 1;
      beat += dt * speed / perBeat;
      if (!Number.isFinite(beat) || Math.abs(beat) > 1e7) beat = 0;
      const low = h - 92 * u, side = k => mod(k, 2) ? 1 : -1, IN = 62 * u, OUT = 112 * u;
      const carry = (k, t) => [cx + side(k) * mix(OUT, IN, (1 - Math.cos(t * Math.PI)) / 2), low + Math.sin(t * Math.PI) * 20 * u];
      const hand = k => {
        if (!n) return [cx + side(k) * 88 * u, low + 8 * u];
        const q = mod(beat - k, 2);
        if (q >= 2 - held) return carry(k, (q - (2 - held)) / held);
        const t = q / (2 - held);
        return [cx + side(k) * mix(IN, OUT, (1 - Math.cos(t * Math.PI)) / 2), low - Math.sin(t * Math.PI) * 8 * u];
      };
      const balls = Array.from({length: n}, (_, i) => {
        const p = mod(beat - i, n), k = Math.round(beat - p);
        if (p >= n - held) return carry(k + n, (p - (n - held)) / held);
        const t = p / (n - held);
        return [mix(cx + side(k) * IN, cx + side(k + n) * OUT, t), low - 4 * high * t * (1 - t)];
      });

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = DARK; g.fillRect(0, 0, w, h);
      const spot = g.createRadialGradient(cx, h * 0.62, 20 * u, cx, h * 0.55, 330 * u);
      spot.addColorStop(0, "#2f7f84"); spot.addColorStop(1, "rgba(11,42,51,0)");
      g.fillStyle = spot; g.fillRect(0, 0, w, h);

      // the robot: wheels, frame, Control Hub, a webcam for a head, and a sign with its name
      g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(cx, h - 7 * u, 104 * u, 6 * u, 0, 0, 7); g.fill();
      put("wheel", cx - 71 * u, h - 34 * u, 23 * u); put("wheel", cx + 71 * u, h - 34 * u, 23 * u);
      put("channel", cx, h - 40 * u, 124 * u);
      look += ((balls.length ? Math.max(-1, Math.min(1, (balls.reduce((a, b) => b[1] < a[1] ? b : a)[0] - cx) / (60 * u))) : 0) * 0.13 - look) * Math.min(1, dt * 4);        // it watches the highest ball
      put("webcam", cx, h - 151 * u, 62 * u, look);
      put("hub", cx, h - 97 * u, 104 * u);
      const name = String(v.name ?? "").trim();
      g.fillStyle = "#f7f6f4"; g.fillRect(cx - 47 * u, h - 61 * u, 94 * u, 34 * u);
      g.fillStyle = "#8d979c"; for (const x of [-42, 42]) { g.beginPath(); g.arc(cx + x * u, h - 44 * u, 1.8 * u, 0, 7); g.fill(); }
      if (name) {
        const text = [...name].length > 16 ? [...name].slice(0, 15).join("") + "…" : name, font = s => `${s}px Anton, Oswald, sans-serif`;
        g.font = font(26 * u);
        g.font = font(Math.min(26 * u, 26 * u * 76 * u / g.measureText(text).width));
        g.fillStyle = "#05414d"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(text, cx, h - 43 * u);
      }
      for (const k of [0, 1]) {                              // arms: two beams each, bent to reach the hand
        const s = side(k), [x, y] = hand(k), sx = cx + s * 55 * u, sy = h - 122 * u, hx = x, hy = y + 15 * u, L = 46 * u, d = Math.min(L * 1.98, Math.hypot(hx - sx, hy - sy)) || 1;
        const bend = Math.sqrt(L * L - d * d / 4), nx = (hy - sy) / d, ny = -(hx - sx) / d;                // the elbow always points out
        const ex = (sx + hx) / 2 + nx * bend * s, ey = (sy + hy) / 2 + ny * bend * s;
        const beam = (x1, y1, x2, y2) => put("beam", (x1 + x2) / 2, (y1 + y2) / 2, 54 * u, Math.atan2(y2 - y1, x2 - x1));
        beam(sx, sy, ex, ey); beam(ex, ey, hx, hy);
        for (const w of [-1, 1]) put("claw", hx + w * 9 * u, hy - 7 * u, 27 * u, w * -0.75);
        for (const [jx, jy, jr] of [[sx, sy, 9], [ex, ey, 7], [hx, hy, 6]]) {
          g.fillStyle = "#aeb7bb"; g.beginPath(); g.arc(jx, jy, jr * u, 0, 7); g.fill();
          g.fillStyle = "#2a2f33"; g.beginPath(); g.arc(jx, jy, jr * 0.38 * u, 0, 7); g.fill();
        }
      }

      const r = 17 * u * Math.max(0.42, Math.min(1, Math.sqrt(9 / Math.max(1, n))));
      heat = fire ? Math.min(1, heat + dt * 3) : Math.max(0, heat - dt * 3);
      if (heat) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = heat * (0.75 + Math.random() * 0.12);
        g.drawImage(light, cx - 260 * u, low - 400 * u, 520 * u, 520 * u);
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = "source-over";
      if (fire && dt) for (const [x, y] of balls) for (let i = 0; i < (n > 20 ? 1 : 2); i++) sparks.push({x: x + (Math.random() - 0.5) * r * 1.3, y: y + (Math.random() - 0.5) * r, age: 0, life: 0.25 + Math.random() * 0.35, size: r * (0.9 + Math.random() * 0.9)});
      if (sparks.length > 1400) sparks.splice(0, sparks.length - 1400);
      g.globalCompositeOperation = "lighter";
      sparks = sparks.filter(s => (s.age += dt) < s.life);
      for (const s of sparks) {
        const t = s.age / s.life, d = s.size * (1 - t * 0.75);
        g.globalAlpha = 1 - t;
        g.drawImage(flames[t < 0.25 ? 0 : t < 0.6 ? 1 : 2], s.x - d, s.y - t * 60 * u - d, d * 2, d * 2);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      if (ball.complete && ball.naturalWidth) for (const [x, y] of balls) g.drawImage(ball, x - r, y - r, r * 2, r * 2);
      if (heat) {                                            // the ball is burning, not just what's behind it
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = heat * 0.55;
        for (const [x, y] of balls) g.drawImage(flames[1], x - r * 1.7, y - r * 1.7, r * 3.4, r * 3.4);
        g.globalAlpha = 1;
      }
      return {n, speed, fire};
    }
  };
}
