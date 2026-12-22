// Why classes matter: one Wheel plan, two wheels. Each one keeps its own motor and its own direction.
import {line, END} from "../parts/common.js";
import motors, {MOTORS, SCENE} from "./variables.js";
import {renamed} from "./methods.js";

const HEAD = `import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
@TeleOp(name = "Wheels")
public class Wheels extends LinearOpMode {
${MOTORS.map(m => `DcMotor ${m};`).join(" ")}
public void runOpMode() { ${MOTORS.map(m => `${m} = hardwareMap.get(DcMotor.class, "${m}");`).join(" ")} waitForStart(); theOpMode(); while (opModeIsActive()) { idle(); } }
`;
const wrap = code => `${HEAD}${renamed(code)}\n}`;

const MAIN = (more = "") => `void runOpMode() {\n    Wheel left = new Wheel(motor1);\n    Wheel right = new Wheel(motor2);\n${more}\n    left.go(0.5);\n    right.go(0.5);\n}\n\n`;
const GO = "\n    void go(double power) {\n        motor.setPower(power * direction);\n    }\n";
const PLAN = (more = "") => `class Wheel {\n    DcMotor motor;\n    double direction = 1;\n\n    Wheel(DcMotor m) {\n        motor = m;\n    }\n${GO}${more}}\n`;
const LINES = [
  line(["Wheel ", "The kind of thing it stores. Wheel is the class."], ["left", "The name of this wheel."], [" = ", "Stores what's on the right in the variable on the left."], ["new Wheel(motor1)", "Makes a wheel that uses motor1.", /newWheel\(\w+\)/], [END, "A semicolon. It goes at the end of the line."]),
  line(["right", "The wheel to change.", /\w+/], [".direction", "That wheel's own direction.", /\.\w+/], [" = ", "Stores what's on the right in it."], ["-1", "-1 turns the power around.", /[^;]+/], [END, "A semicolon. It goes at the end of the line."]),
  line(["void ", "This method doesn't give anything back."], ["stop", "The name of the method."], ["()", "It doesn't need anything."], [" {", ""]),
  line(["motor", "This wheel's own motor."], [".setPower(", "Sets how fast the motor spins, from -1 to 1."], ["0", "0 is stopped.", /[^)]+/], [");", ""])
];

const plain = code => code.replace(/\/\/.*/g, "");
const near = (a, b) => Math.abs(a - b) < 0.005;
const inPlan = code => { const t = plain(code), at = t.search(/\bclass\s+Wheel\b/); return at < 0 ? "" : t.slice(at); };
const inMain = code => { const t = plain(code), at = t.search(/\bclass\s+Wheel\b/); return at < 0 ? t : t.slice(0, at); };
const goes = code => /\bmotor\s*\.\s*setPower\s*\(\s*power\s*\*\s*direction\s*\)/.test(inPlan(code));
const broken = now => !now.error && (!goes(now.code) ? "Leave <code>go</code> how it was: <code>motor.setPower(power * direction);</code>"
  : !/\bleft\s*\.\s*go\s*\(\s*0?\.5\s*\)/.test(inMain(now.code)) || !/\bright\s*\.\s*go\s*\(\s*0?\.5\s*\)/.test(inMain(now.code)) ? "Keep <code>left.go(0.5);</code> and <code>right.go(0.5);</code> how they were, so you can compare." : "");

const steps = [
  {
    title: "One plan, two wheels", start: MAIN() + PLAN(), two: true, lines: LINES, row: 3,
    text: "On a robot, a class usually holds one part of it: its motors and what it can do. <code>Wheel</code> is a plan for one wheel. The constructor gets the motor it should use, so <code>left</code> drives motor1 and <code>right</code> drives motor2. On a real robot the right side faces the other way, so make right's <code>direction</code> -1: <code>right.direction = -1;</code>",
    point: (now, ok) => !ok && !broken(now) && [/(Wheel\s+right\s*=[^;\n]*;)/, "Type right.direction = -1; under this"],
    done: now => !now.error && !broken(now) && near(now.power[0], 0.5) && near(now.power[1], -0.5) && /\bright\s*\.\s*direction\s*=/.test(inMain(now.code)),
    oops: now => {
      if (now.error) return "";
      if (broken(now)) return broken(now);
      if (!/\bdouble\s+direction\s*=\s*1\s*;/.test(inPlan(now.code))) return "That changed the plan, so both wheels turned around. Put back <code>double direction = 1;</code> and change only <code>right.direction</code>.";
      if (near(now.power[0], -0.5)) return "That's the left wheel. Only right should turn around.";
      return /\bright\s*\.\s*direction\s*=/.test(inMain(now.code)) && !near(now.power[1], -0.5) && "It should be exactly the other way, so use -1.";
    },
    end: "Both wheels use the same plan, but each one has its own motor and its own direction. Now <code>right.go(0.5)</code> spins motor2 the other way, every time, without you thinking about it."
  },
  {
    title: "Add to the plan once", fix: true, first: MAIN("    right.direction = -1;\n") + PLAN(), start: MAIN("    right.direction = -1;\n").replace("    right.go(0.5);\n", "    right.go(0.5);\n    right.stop();\n") + PLAN(), two: true, lines: LINES,
    text: "<code>right.stop();</code> doesn't work yet, because the plan has no <code>stop</code> method. Add one to the class, under <code>go</code>. It should set the power to 0: <code>void stop() {</code>, then <code>motor.setPower(0);</code>, then <code>}</code>.",
    point: (now, ok) => !ok && !/\bvoid\s+stop\b/.test(inPlan(now.code)) && [/motor\s*\.\s*setPower\s*\(\s*power\s*\*\s*direction\s*\)\s*;\s*\n\s*(\})/, "Type the stop method under this }"],
    done: now => !now.error && !broken(now) && /\bvoid\s+stop\s*\(\s*\)/.test(inPlan(now.code)) && near(now.power[0], 0.5) && near(now.power[1], 0) && /\bright\s*\.\s*stop\s*\(\s*\)/.test(inMain(now.code)),
    oops: now => {
      if (now.error) return "";
      if (broken(now)) return broken(now);
      if (!/\bright\s*\.\s*stop\s*\(\s*\)/.test(inMain(now.code))) return "Keep <code>right.stop();</code> at the end of runOpMode. That's what calls your method.";
      if (!near(now.power[0], 0.5)) return "The left wheel should still go. Only right gets stopped.";
      return !near(now.power[1], 0) && "<code>stop</code> runs, but the motor still spins. It should say <code>motor.setPower(0);</code>";
    },
    end: "You wrote <code>stop</code> once, and every wheel has it now. Real FTC code is split up like this: a class for the drivetrain, one for the arm, one for the claw. Each one keeps its own motors and methods, so <code>runOpMode</code> can just say <code>arm.raise();</code> That's why classes matter."
  }
];

export default {...motors, id: "wheels", saved: "fbnf-wheels", wrap, headLines: HEAD.split("\n").length - 1, scene: SCENE, lines: LINES, steps, status: () => ""};
