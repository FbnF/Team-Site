// Ties a compiled OpMode to a simulated robot. Session = one INIT → START → STOP. runHeadless = the same thing, fast, for checks.
import {compile, Runtime, RunError, STEP_MS} from "./java.js";
import {LIB, Host, blankPad} from "./ftc.js";
import {Sim} from "./sim.js";

export const build = (src, options) => compile(src, LIB, options);

export class Session {
  constructor(compiled, scene, robot) {
    this.sim = new Sim(scene, robot); this.host = new Host(this.sim); this.rt = new Runtime(compiled.prog, this.host); this.host.rt = this.rt; this.rt.trace = compiled.trace ? [] : null;
    this.gen = this.rt.main(); this.state = "init"; this.error = null; this.startT = 0; this.stopT = 0; this.compiled = compiled;
  }
  start() { if (this.state === "init") { this.state = "running"; this.host.started = true; this.startT = this.sim.t; this.host.rt0 = this.sim.t; } }
  stop() { if (this.state === "init" || this.state === "running") { this.host.stopping = true; this.stopT = this.sim.t; this.state = "stopping"; } }
  fail(e) {
    if (e instanceof RunError) this.error = {line: this.rt.line, message: `${e.type}: ${e.message}`, hint: e.hint};
    else if (e instanceof RangeError) this.error = {line: this.rt.line, message: "StackOverflowError", hint: "A method keeps calling itself."};
    else { console.error(e); this.error = {line: this.rt.line, message: "The lab hit a problem running this line: " + e.message, hint: "This may be a bug in the lab and not in your code."}; }
    this.end();
  }
  end() { this.state = "done"; this.sim.stopAll(); }
  step() {                                                   // one 5 ms slice of robot time
    if (this.state !== "done") {
      try { if (this.gen.next().done) this.end(); } catch (e) { this.fail(e); }
      if (this.state === "stopping" && this.sim.t - this.stopT > 1) this.end();
    }
    this.sim.step(STEP_MS / 1000);
  }
}

/** Run a compiled OpMode without drawing it. input: [[seconds, {gamepad fields}]], events: [[seconds, sim => ...]]. Returns a trace for checks. */
export function runHeadless(compiled, {scene, robot, input = [], events = [], dur = 5, init = 0.3} = {}) {
  const s = new Session(compiled, scene, robot), trace = []; let ii = 0, ei = 0;
  const snap = () => ({t: s.sim.t - s.startT, x: s.sim.pose.x, y: s.sim.pose.y, h: s.sim.pose.h * 180 / Math.PI, on: s.state === "running", lift: s.sim.lift ? s.sim.lift.ticks : 0,
    m: Object.fromEntries(Object.entries(s.sim.motors).map(([k, m]) => [k, {p: m.power, pos: m.ticks, v: m.vel * m.dir, brake: m.brake, mode: m.mode}])), s: Object.fromEntries(Object.entries(s.sim.servos).map(([k, m]) => [k, m.target])), tele: s.host.screen});
  while (s.sim.t < init && s.state === "init") s.step();
  const early = Object.values(s.sim.motors).some(m => Math.abs(m.pos) > 5); s.start(); if (s.state === "running") trace.push(snap()); let n = 0, limit = Date.now() + 8000;
  while (s.sim.t - s.startT < dur) {
    const t = s.sim.t - s.startT; while (ii < input.length && input[ii][0] <= t) Object.assign(s.host.gamepad1, input[ii++][1]); while (ei < events.length && events[ei][0] <= t) events[ei++][1](s.sim);
    s.step(); if (++n % 4 === 0) trace.push(snap()); if (n % 200 === 0 && Date.now() > limit) { s.error = {line: s.rt.line, message: "This took too long to run", hint: "Look for a loop that never ends."}; break; }
  }
  trace.push(snap()); return {trace, session: s, sim: s.sim, host: s.host, error: s.error, early, at: t => trace.find(p => p.t >= t) || trace[trace.length - 1], last: trace[trace.length - 1]};
}
export {blankPad};
