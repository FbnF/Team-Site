// Why queues matter: an autonomous is a plan, a queue of steps done one at a time, in order.
import telemetry, {UPDATE} from "./telemetry.js";
import {line, END} from "../parts/common.js";
import {build, runHeadless} from "../runner.js";
import {SCENE} from "./variables.js";

const PLAN = (...steps) => `Queue<Double> plan = new LinkedList<>();
${steps.map(p => `plan.add(${p});`).join("\n")}

double power = plan.poll();
ElapsedTime timer = new ElapsedTime();

while (opModeIsActive()) {
    if (timer.seconds() > 1.5) {
        timer.reset();
        power = 0;
        if (plan.size() > 0) {
            power = plan.poll();
        }
    }
    motor1.setPower(power);

    telemetry.addData("Power", power);
    telemetry.addData("Plan", plan);
    telemetry.update();
}
`;
const START = PLAN("0.5", "0.0", "-0.5"), LAST = 3;           // the row of the last add
const LINES = [
  line(["Queue", "A line. Things join at the back and leave from the front."], ["<Double>", "What goes in it. Here, numbers with a decimal point."], [" plan", "The steps, in order."], [" = new LinkedList<>()", "A new, empty queue."], [END, ""]),
  line(["plan", "The queue."], [".add(", "Puts a step at the back of the line."], ["0.5", "The power for that step. It needs a decimal point.", /-?[\d.]+/], [");", ""]),
  line(["double ", ""], ["power", "The power for the step it's doing now."], [" = ", ""], ["plan.poll()", "Takes the first step out of the line."], [END, ""]),
  line(["if (", ""], ["timer.seconds() > 1.5", "Has this step had its 1.5 seconds?", /[^)]+\)/], [") {", ""]),
  line(["if (", ""], ["plan.size() > 0", "Is there another step left?"], [") {", ""]),
  line(["power = ", "The next step's power."], ["plan.poll()", "Takes the next step out of the front of the line."], [END, ""]),
  line(["telemetry", "Sends things to the Driver Station."], [".addData(", ""], ['"Plan"', "The label.", /"[^"]*"/], [", ", ""], ["plan", "The steps that are still waiting.", /\w+/], [");", ""]),
  UPDATE
];

const runs = new Map();
/** the power motor1 gets in the middle of each 1.5 second step, for 5 steps. Null if it doesn't run. */
export function powers(code) {
  if (runs.has(code)) return runs.get(code);
  if (runs.size > 40) runs.clear();
  const program = build(telemetry.wrap(code)), run = program.ok ? runHeadless(program, {scene: SCENE, dur: 7.6}) : null;
  const out = run && !run.error ? [0.75, 2.25, 3.75, 5.25, 6.75].map(t => run.at(t).m.motor1.p) : null;
  runs.set(code, out);
  return out;
}
const near = (a, b) => Math.abs(a - b) < 0.001;

const steps = [
  {
    title: "A plan for autonomous", start: START, noStick: true, row: LAST, lines: LINES,
    text: "An autonomous is a plan: steps done one at a time, in order. A queue is just right for that. Here, each step is a power for the motor. Every 1.5 seconds, the robot takes the next step off the front of the line. When there's nothing left, it stops. Watch the Driver Station. Then add one more step at the end: full speed, 1.0.",
    point: (now, ok) => ok ? ["ds", "Your step runs last"] : [{row: LAST}, "Under this, type plan.add(1.0);"],
    done: now => { const p = !now.error && powers(now.code); return !!p && [0.5, 0, -0.5, 1, 0].every((v, i) => near(p[i], v)); },
    oops: now => {
      const p = !now.error && powers(now.code);
      if (!p || [0.5, 0, -0.5, 0, 0].every((v, i) => near(p[i], v))) return "";
      if (near(p[3], 1)) return "Your step is there, but the ones before it changed. Leave 0.5, 0.0 and -0.5 how they were.";
      return near(p[0], 1) ? "Your step went first. <code>add</code> puts it at the back, so write it after the other three." : "Add <code>plan.add(1.0);</code> under the last one.";
    },
    end: "Your step ran last, because it joined the back of the line. Real FTC autonomous code works the same way with bigger steps, like \"drive 24 inches\" or \"shoot\": a queue of things to do, one at a time, in order. To change the plan, you only change the list."
  }
];

export default {...telemetry, id: "plan", saved: "fbnf-plan", joystick: false, lines: LINES, steps, status: () => ""};
