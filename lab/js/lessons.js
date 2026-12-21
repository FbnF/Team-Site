// Lesson content, adapted from the team's four guides: Programming Components, State Machines, PID and RoadRunner.
// To add a lesson: copy one, give it a new id, and run `node --test tests/lab.test.mjs` (it proves the starter fails and the solution passes).
// check(r, src) gets the finished run and returns true, or a sentence saying what went wrong.

const IMP = {
  LinearOpMode: "com.qualcomm.robotcore.eventloop.opmode.LinearOpMode", TeleOp: "com.qualcomm.robotcore.eventloop.opmode.TeleOp", Autonomous: "com.qualcomm.robotcore.eventloop.opmode.Autonomous",
  DcMotor: "com.qualcomm.robotcore.hardware.DcMotor", Servo: "com.qualcomm.robotcore.hardware.Servo", NormalizedColorSensor: "com.qualcomm.robotcore.hardware.NormalizedColorSensor", NormalizedRGBA: "com.qualcomm.robotcore.hardware.NormalizedRGBA",
  DistanceSensor: "com.qualcomm.robotcore.hardware.DistanceSensor", IMU: "com.qualcomm.robotcore.hardware.IMU", ElapsedTime: "com.qualcomm.robotcore.util.ElapsedTime",
  DistanceUnit: "org.firstinspires.ftc.robotcore.external.navigation.DistanceUnit", AngleUnit: "org.firstinspires.ftc.robotcore.external.navigation.AngleUnit",
  Action: "com.acmerobotics.roadrunner.Action", ParallelAction: "com.acmerobotics.roadrunner.ParallelAction", SequentialAction: "com.acmerobotics.roadrunner.SequentialAction", Pose2d: "com.acmerobotics.roadrunner.Pose2d", Vector2d: "com.acmerobotics.roadrunner.Vector2d", Actions: "com.acmerobotics.roadrunner.ftc.Actions",
  MecanumDrive: "org.firstinspires.ftc.teamcode.MecanumDrive", TelemetryPacket: "com.acmerobotics.dashboard.telemetry.TelemetryPacket"
};
/** Build a full OpMode file. Pieces are written without indentation of their own beyond what's inside them. */
export function op({cls, name = cls, kind = "TeleOp", use = "", fields = "", init = "", loop = null, run = "", methods = ""}) {
  const ind = (s, n) => s.trim().split("\n").map(l => l ? " ".repeat(n) + l : l).join("\n");
  const imports = ["LinearOpMode", kind, ...use.split(" ").filter(Boolean)].map(i => `import ${IMP[i]};`).join("\n");
  let body = init ? ind(init, 8) + "\n\n" : ""; body += "        waitForStart();\n";
  if (run) body += "\n" + ind(run, 8) + "\n"; if (loop !== null) body += "\n        while (opModeIsActive()) {\n" + ind(loop || "", 12) + "\n        }\n";
  return `package org.firstinspires.ftc.teamcode;\n\n${imports}\n\n@${kind}(name = "${name}")\npublic class ${cls} extends LinearOpMode {\n${fields ? ind(fields, 4) + "\n\n" : ""}    @Override\n    public void runOpMode() {\n${body}    }\n${methods ? "\n" + ind(methods, 4) + "\n" : ""}}\n`;
}
const D4 = "DcMotor leftFront, leftRear, rightFront, rightRear;";
const MAP4 = `leftFront  = hardwareMap.get(DcMotor.class, "leftFrontMotor");
leftRear   = hardwareMap.get(DcMotor.class, "leftRearMotor");
rightFront = hardwareMap.get(DcMotor.class, "rightFrontMotor");
rightRear  = hardwareMap.get(DcMotor.class, "rightRearMotor");`;
const BRAKES = `
leftFront.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
leftRear.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
rightFront.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
rightRear.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);`;
const ALL = `private void setAllPower(double lf, double lr, double rf, double rr) {
    leftFront.setPower(lf);
    leftRear.setPower(lr);
    rightFront.setPower(rf);
    rightRear.setPower(rr);
}`;
const AVG = `private int avgTicks() {
    return (leftFront.getCurrentPosition()
          + leftRear.getCurrentPosition()
          + rightFront.getCurrentPosition()
          + rightRear.getCurrentPosition()) / 4;
}`;
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
const tele = (r, key) => r.last.tele.find(i => i.k === key), says = (p, re) => p.tele.some(i => re.test((i.k || "") + " " + i.v));
const near = (a, b, tol) => Math.abs(a - b) <= tol, ang = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180), n0 = v => Math.round(v);
const mot = (r, t, m) => r.at(t).m[m];
const peak = (r, f) => Math.max(...r.trace.map(f));

export const TRACKS = [
  {id: "components", title: "Programming Components", color: "#00857d", blurb: "Motors, servos and sensors, starting from an empty file. No experience needed."},
  {id: "states", title: "State Machines", color: "#b45309", blurb: "Stop guessing with timers. Make the robot decide what to do next."},
  {id: "pid", title: "PID Control", color: "#1d4ed8", blurb: "Get to the target fast, stop exactly on it, and stay there."},
  {id: "roadrunner", title: "RoadRunner Paths", color: "#be185d", blurb: "Lines, turns and curves across the whole field with RoadRunner 1.0."}
];

export const LESSONS = [
// ================================================================== COMPONENTS
{
  id: "hello", track: "components", title: "Your first OpMode", scene: {type: "bench", hw: ["frontMotor"]},
  learn: `<p>An <b>OpMode</b> is a program your robot can run. Every one has the same skeleton:</p>
<ul><li><code>@TeleOp(name = "...")</code> puts it on the Driver Station list. Forget this line and your program never shows up.</li>
<li><code>extends LinearOpMode</code> gives you FTC's tools: <code>waitForStart()</code>, <code>telemetry</code>, <code>gamepad1</code> and more.</li>
<li><code>runOpMode()</code> is where your code goes. It begins when the driver presses <b>INIT</b>.</li>
<li><code>waitForStart()</code> pauses until the driver presses <b>START</b>.</li></ul>
<p><b>Telemetry</b> is how the robot talks back to you. <code>addData</code> queues a line, and <code>update()</code> sends it to the screen.</p>`,
  task: ["Inside the loop, show a greeting with <code>telemetry.addData(\"Status\", \"Hello robot\");</code>", "Send it with <code>telemetry.update();</code>", "Press <b>INIT</b>, then <b>START</b>, and watch the Driver Station."],
  hint: "Both lines go between the { and } of the while loop. Every statement ends with a semicolon.",
  starter: op({cls: "HelloRobot", name: "Hello Robot", loop: `// Your code goes here`}),
  solution: op({cls: "HelloRobot", name: "Hello Robot", loop: `telemetry.addData("Status", "Hello robot");\ntelemetry.update();`}),
  tests: [{name: "Says hello after START", dur: 1, check: r => says(r.last, /hello/i) || (r.last.tele.length ? "Telemetry works, but nothing on screen says Hello yet." : "Nothing reached the Driver Station. Did you call telemetry.update()?")}]
},
{
  id: "motor", track: "components", title: "Make a motor spin", scene: {type: "bench", hw: ["frontMotor"]},
  learn: `<p>Three steps to use any motor:</p>
<ol><li><b>Declare</b> it: <code>DcMotor my_Frontmotor;</code></li>
<li><b>Hook it up</b> with <code>hardwareMap.get(DcMotor.class, "frontMotor")</code>. The text has to match the name saved on the Control Hub, capitals included. Think of pairing an Xbox controller with your Xbox for the first time.</li>
<li><b>Use</b> it: <code>setPower()</code> takes -1 to 1.</li></ol>
<p><code>gamepad1.a</code> is <code>true</code> while the A button is held down.</p>`,
  task: ["Hook up the motor named <code>\"frontMotor\"</code> before <code>waitForStart()</code>.", "When <code>gamepad1.a</code> is pressed, set its power to 0.5.", "Run it, then press the <b>A</b> key or the on-screen A button."],
  hint: "my_Frontmotor = hardwareMap.get(DcMotor.class, \"frontMotor\"); goes on the line marked Step 1.",
  starter: op({cls: "MotorTest", name: "Motor Test", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `// Step 1: hook up the motor`, loop: `if (gamepad1.a) {\n    // Step 2: run the motor at half power\n}`}),
  solution: op({cls: "MotorTest", name: "Motor Test", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");`, loop: `if (gamepad1.a) {\n    my_Frontmotor.setPower(0.5);\n}`}),
  after: "Notice the motor keeps spinning after you let go of A. Nothing told it to stop, so the last power sticks.",
  tests: [{name: "Waits for the A button", dur: 1, check: r => mot(r, 0.8, "frontMotor").p === 0 || "The motor was already running before A was pressed."},
    {name: "Runs at 0.5 when A is pressed", input: [[0.3, {a: true}]], dur: 1.2, check: r => near(r.last.m.frontMotor.p, 0.5, 0.001) || `With A held, the power was ${r.last.m.frontMotor.p}.`}]
},
{
  id: "else", track: "components", title: "Fix the bug: if and else", scene: {type: "bench", hw: ["frontMotor"]},
  learn: `<p>The goal: forward at 0.5 while A is held, backward at 0.5 when it isn't. The code on the right tries that, but the motor <b>only ever goes backward</b>.</p>
<p>Read it one line at a time, like the robot does. When A is held, the power becomes 0.5. Then the very next line runs too, and sets it to -0.5. That happens about a hundred times a second, so 0.5 never gets a chance.</p>
<p><code>else</code> means "only when the if was false", so just one of the two runs.</p>`,
  task: ["Run the code and hold A to see the problem.", "Use <code>else { }</code> so only one power is set each time around the loop."],
  hint: "if (gamepad1.a) { ... } else { ... }",
  starter: op({cls: "ForwardReverse", name: "Forward / Reverse", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\nmy_Frontmotor.setPower(0);`, loop: `if (gamepad1.a) {\n    my_Frontmotor.setPower(0.5);\n}\nmy_Frontmotor.setPower(-0.5);`}),
  solution: op({cls: "ForwardReverse", name: "Forward / Reverse", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\nmy_Frontmotor.setPower(0);`, loop: `if (gamepad1.a) {\n    my_Frontmotor.setPower(0.5);\n} else {\n    my_Frontmotor.setPower(-0.5);\n}`}),
  tests: [{name: "Backward when A is up", dur: 0.6, check: r => near(r.last.m.frontMotor.p, -0.5, 0.001) || `With A up, the power was ${r.last.m.frontMotor.p}.`},
    {name: "Forward while A is held", input: [[0.2, {a: true}]], dur: 1.2, check: r => (near(r.last.m.frontMotor.p, 0.5, 0.001) && r.last.m.frontMotor.v > 800) || "With A held, the motor still isn't getting a steady 0.5."}]
},
{
  id: "joystick", track: "components", title: "Joystick, brake and float", scene: {type: "bench", hw: ["frontMotor"]},
  learn: `<p>A stick gives a number from -1 to 1. Pushing <b>up</b> gives a <b>negative</b> number, so flip the sign: <code>-gamepad1.left_stick_y</code>.</p>
<p>Sticks rarely rest at exactly 0. Ignoring anything smaller than 0.05 is called a <b>deadband</b>. <code>Math.abs()</code> drops the minus sign so one check covers both directions.</p>
<p>At zero power a motor can do two things:</p>
<ul><li><b>BRAKE</b> stops quickly and resists being pushed. Good for drivetrains and arms.</li><li><b>FLOAT</b> coasts down. Good for flywheels, and for intake rollers that shouldn't jam.</li></ul>`,
  task: ["Set the motor's zero power behavior to <code>BRAKE</code>.", "If the stick is moved more than 0.05, use <code>-gamepad1.left_stick_y</code> as the power.", "Otherwise set the power to 0.", "Then try <code>FLOAT</code> and let go of the stick. Watch how long the wheel keeps turning."],
  hint: "my_Frontmotor.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE); and if (Math.abs(gamepad1.left_stick_y) > 0.05) { ... }",
  starter: op({cls: "JoystickMotor", name: "Joystick Motor", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\n// Choose BRAKE or FLOAT here`, loop: `// Read the stick and set the power\n\ntelemetry.addData("Stick", gamepad1.left_stick_y);\ntelemetry.addData("Speed", my_Frontmotor.getPower());\ntelemetry.update();`}),
  solution: op({cls: "JoystickMotor", name: "Joystick Motor", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\nmy_Frontmotor.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);`, loop: `if (Math.abs(gamepad1.left_stick_y) > 0.05) {\n    double power = -gamepad1.left_stick_y;\n    my_Frontmotor.setPower(power);\n} else {\n    my_Frontmotor.setPower(0);\n}\n\ntelemetry.addData("Stick", gamepad1.left_stick_y);\ntelemetry.addData("Speed", my_Frontmotor.getPower());\ntelemetry.update();`}),
  tests: [{name: "Stick up drives forward", input: [[0.2, {left_stick_y: -0.8}]], dur: 1, check: r => near(r.last.m.frontMotor.p, 0.8, 0.01) || `Stick pushed 80% up should give 0.8, but the power was ${r.last.m.frontMotor.p.toFixed(2)}.`},
    {name: "Tiny stick drift is ignored", input: [[0.1, {left_stick_y: -0.5}], [0.5, {left_stick_y: 0.03}]], dur: 1, check: r => (mot(r, 0.4, "frontMotor").p > 0.4 && r.last.m.frontMotor.p === 0) || "A stick value of 0.03 should count as zero."},
    {name: "Brakes at zero power", dur: 0.3, check: r => r.last.m.frontMotor.brake || "The motor is still set to FLOAT."}]
},
{
  id: "encoder", track: "components", title: "Count with encoders", scene: {type: "bench", hw: ["frontMotor"]}, plot: ["Encoder Position"], targetLine: 1000,
  learn: `<p>An <b>encoder</b> is a step counter for a motor. Forward makes the count go up, backward makes it go down. On this motor, one full turn is 537.7 ticks.</p>
<ul><li><code>STOP_AND_RESET_ENCODER</code> sets the count back to 0.</li><li><code>RUN_USING_ENCODER</code> lets the hub use the encoder to hold a steady speed.</li><li><code>getCurrentPosition()</code> gives the count right now.</li></ul>
<p>With a count, the robot can move a <i>distance</i> and no longer has to guess a <i>time</i>.</p>`,
  task: ["Run the motor at 0.5 <b>while</b> the count is below 1000.", "After that, set the power to 0.", "Look at the number it ends on. Is it exactly 1000?"],
  hint: "while (opModeIsActive() && my_Frontmotor.getCurrentPosition() < 1000) { ... } then setPower(0) after the closing brace.",
  starter: op({cls: "EncoderTest", name: "Encoder Test", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\nmy_Frontmotor.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);\nmy_Frontmotor.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);\nmy_Frontmotor.setMode(DcMotor.RunMode.RUN_USING_ENCODER);`, run: `// Run the motor until it has counted 1000 ticks, then stop it`, loop: `telemetry.addData("Encoder Position", my_Frontmotor.getCurrentPosition());\ntelemetry.update();`}),
  solution: op({cls: "EncoderTest", name: "Encoder Test", use: "DcMotor", fields: "DcMotor my_Frontmotor;", init: `my_Frontmotor = hardwareMap.get(DcMotor.class, "frontMotor");\nmy_Frontmotor.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);\nmy_Frontmotor.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);\nmy_Frontmotor.setMode(DcMotor.RunMode.RUN_USING_ENCODER);`, run: `while (opModeIsActive() && my_Frontmotor.getCurrentPosition() < 1000) {\n    my_Frontmotor.setPower(0.5);\n    telemetry.addData("Encoder Position", my_Frontmotor.getCurrentPosition());\n    telemetry.update();\n}\nmy_Frontmotor.setPower(0);`, loop: `telemetry.addData("Encoder Position", my_Frontmotor.getCurrentPosition());\ntelemetry.update();`}),
  after: "It went past 1000, because a spinning motor can't stop instantly. That is <b>overshoot</b>, and fixing it is what the PID lessons are about.",
  tests: [{name: "Gets to 1000 ticks", dur: 3, check: r => r.last.m.frontMotor.pos >= 1000 || `It only counted ${r.last.m.frontMotor.pos} ticks.`},
    {name: "Then stops", dur: 3, check: r => (r.last.m.frontMotor.pos >= 1000 && r.last.m.frontMotor.p === 0 && r.last.m.frontMotor.pos < 1500) || `After 3 seconds it was at ${r.last.m.frontMotor.pos} ticks with power ${r.last.m.frontMotor.p}.`}]
},
{
  id: "servo", track: "components", title: "Servos and for loops", scene: {type: "bench", hw: ["servo"]},
  learn: `<p>A <b>servo</b> goes to a position and holds it. <code>setPosition(0.0)</code> is one end, <code>1.0</code> is the other, usually about 180° apart.</p>
<p>A <b>for loop</b> repeats with a counter:</p><pre>for (int i = 0; i &lt;= 10; i++)</pre>
<p>Start <code>i</code> at 0, keep going <b>while</b> <code>i &lt;= 10</code> is true, and add 1 each time (<code>i++</code> means <code>i = i + 1</code>).</p>
<p>The divide matters too. <code>i / 10</code> with two whole numbers throws the decimals away, so 7 / 10 is 0. Writing <code>10.0</code> keeps them.</p>
<p>This program should sweep up in steps, then back down in steps. The way down <b>never happens</b>.</p>`,
  task: ["Run it and watch the servo snap back at the end of each sweep.", "Fix the second for loop. Ask yourself: when <code>i</code> starts at 10, is the middle condition true?"],
  hint: "The middle part says when to KEEP going. Counting down from 10, you keep going while i >= 0.",
  starter: op({cls: "ServoSweep", name: "Servo Sweep", use: "Servo", fields: "Servo myServo;", init: `myServo = hardwareMap.get(Servo.class, "servo");\nmyServo.setPosition(0.0);`, loop: `for (int i = 0; i <= 10; i++) {\n    double pos = i / 10.0;\n    myServo.setPosition(pos);\n    telemetry.addData("Servo Position", myServo.getPosition());\n    telemetry.update();\n    sleep(200);\n}\n\nfor (int i = 10; i <= 0; i--) {\n    double pos = i / 10.0;\n    myServo.setPosition(pos);\n    telemetry.addData("Servo Position", myServo.getPosition());\n    telemetry.update();\n    sleep(200);\n}`}),
  get solution() { return this.starter.replace("i <= 0; i--", "i >= 0; i--"); },
  tests: [{name: "Sweeps up in steps", dur: 2.2, check: r => new Set(r.trace.map(p => p.s.servo)).size >= 9 || "The servo should stop at 0.0, 0.1, 0.2 and so on up to 1.0."},
    {name: "Sweeps back down in steps", dur: 4.6, check: r => { const v = r.trace.map(p => p.s.servo); let down = 0; for (let i = 1; i < v.length; i++) if (v[i] < v[i - 1] && v[i - 1] - v[i] < 0.25) down++; return down >= 8 || "It jumps straight from 1.0 to 0.0. The second loop's body never runs."; }}]
},
{
  id: "toggle", track: "components", title: "Toggle with one button", scene: {type: "bench", hw: ["servo"]},
  learn: `<p>We want one button to open and close a claw: press A to open, press A again to close.</p>
<p>The first try flips on <i>every loop</i> while A is down, which is about a hundred flips per press. It chatters, and where it ends up is luck.</p>
<p>The fix is to notice the <b>moment</b> A goes down. Remember last loop's value in a <b>flag</b>: if A is down now and <i>wasn't</i> a moment ago, that is a new press. This is called a <b>rising edge</b>.</p>`,
  task: ["Add <code>boolean lastA = false;</code> before the loop.", "Flip only when <code>gamepad1.a && !lastA</code>.", "Right after that, save <code>lastA = gamepad1.a;</code> for the next time around."],
  hint: "The ! means \"not\". lastA = gamepad1.a; has to run every loop, so put it after the if and outside its braces.",
  starter: op({cls: "ToggleClaw", name: "Toggle Claw", use: "Servo", fields: "Servo myServo;", init: `myServo = hardwareMap.get(Servo.class, "servo");\nboolean toggle = false;   // is the claw open?`, loop: `if (gamepad1.a) {\n    toggle = !toggle;\n}\n\nif (toggle) {\n    myServo.setPosition(1.0);   // open\n} else {\n    myServo.setPosition(0.0);   // closed\n}`}),
  solution: op({cls: "ToggleClaw", name: "Toggle Claw", use: "Servo", fields: "Servo myServo;", init: `myServo = hardwareMap.get(Servo.class, "servo");\nboolean toggle = false;   // is the claw open?\nboolean lastA = false;    // what was A last time around?`, loop: `if (gamepad1.a && !lastA) {\n    toggle = !toggle;\n}\nlastA = gamepad1.a;\n\nif (toggle) {\n    myServo.setPosition(1.0);   // open\n} else {\n    myServo.setPosition(0.0);   // closed\n}`}),
  tests: [{name: "One press opens it, with no chatter", input: [[0.2, {a: true}], [0.7, {a: false}]], dur: 1.2, check: r => { const v = r.trace.map(p => p.s.servo); let n = 0; for (let i = 1; i < v.length; i++) if (v[i] !== v[i - 1]) n++; return n === 1 && r.last.s.servo === 1 || (n > 1 ? `Holding A once made it switch ${n} times.` : "The claw should be open (1.0) after one press."); }},
    {name: "A second press closes it", input: [[0.2, {a: true}], [0.5, {a: false}], [0.9, {a: true}], [1.2, {a: false}]], dur: 1.6, check: r => (r.at(0.7).s.servo === 1 && r.last.s.servo === 0) || "After the second press the claw should be back at 0.0."}]
},
{
  id: "color", track: "components", title: "Color sensor", scene: {type: "bench", hw: ["sensor_color"], color: "green"}, bench: ["color"],
  learn: `<p>A <b>color sensor</b> shines a light and measures how much red, green and blue comes back, each from 0.0 to 1.0. <b>Alpha</b> is overall brightness, and grows as things get closer.</p>
<p>Raw numbers change with lighting, so don't check for one exact value. Compare the colors with each other: "green is bright enough, <b>and</b> clearly bigger than blue."</p>
<p>The <code>&amp;&amp;</code> means both sides have to be true.</p>`,
  task: ["Add an <code>else if</code> that sets <code>guess</code> to <code>\"Blue\"</code> when blue is above 0.20 and at least 1.3 times green.", "Pick different cards under the sensor with the <b>Card</b> menu while it runs."],
  hint: "It is the green rule with the two colors swapped.",
  starter: op({cls: "ColorGuess", name: "Color Guess", use: "NormalizedColorSensor NormalizedRGBA", fields: "NormalizedColorSensor myColorSens;", init: `myColorSens = hardwareMap.get(NormalizedColorSensor.class, "sensor_color");`, loop: `NormalizedRGBA c = myColorSens.getNormalizedColors();\nString guess = "Unknown";\n\nif (c.green > 0.20 && c.green > c.blue * 1.3) {\n    guess = "Green";\n}\n// Add the blue rule here\n\ntelemetry.addData("R", "%.2f", c.red);\ntelemetry.addData("G", "%.2f", c.green);\ntelemetry.addData("B", "%.2f", c.blue);\ntelemetry.addData("Guess", guess);\ntelemetry.update();`}),
  get solution() { return this.starter.replace("\n            // Add the blue rule here", " else if (c.blue > 0.20 && c.blue > c.green * 1.3) {\n                guess = \"Blue\";\n            }"); },
  tests: [["green", "Green"], ["blue", "Blue"], ["red", "Unknown"]].map(([c, want]) => ({name: `${c[0].toUpperCase() + c.slice(1)} card reads ${want}`, scene: {color: c}, dur: 0.5, check: r => tele(r, "Guess")?.v === want || `With a ${c} card, Guess was "${tele(r, "Guess")?.v ?? "missing"}".`}))
},
{
  id: "distance", track: "components", title: "Sensor plus motor", scene: {type: "bench", hw: ["distance", "testMotor"], distance: 20}, bench: ["distance"], plot: ["Distance (cm)"], targetLine: 10,
  learn: `<p>A <b>distance sensor</b> times a pulse of light to measure how far away something is. You choose the units: <code>getDistance(DistanceUnit.CM)</code>.</p>
<p>Sensors get interesting once they <i>control</i> something. This is how an intake can turn itself on when a game piece shows up in front of it.</p>`,
  task: ["When something is closer than 10 cm, run <code>myMotor</code> at 0.5.", "Otherwise set it to 0.", "Drag the <b>Object distance</b> slider while it runs."],
  hint: "if (currentDistance < 10.0) { ... } else { ... }",
  starter: op({cls: "AutoIntake", name: "Auto Intake", use: "DcMotor DistanceSensor DistanceUnit", fields: `DistanceSensor sensorDistance;\nDcMotor myMotor;\ndouble currentDistance;`, init: `sensorDistance = hardwareMap.get(DistanceSensor.class, "distance");\nmyMotor = hardwareMap.get(DcMotor.class, "testMotor");`, loop: `currentDistance = sensorDistance.getDistance(DistanceUnit.CM);\n\n// Turn the motor on or off here\n\ntelemetry.addData("Distance (cm)", currentDistance);\ntelemetry.update();`}),
  get solution() { return this.starter.replace("            // Turn the motor on or off here", "            if (currentDistance < 10.0) {\n                myMotor.setPower(0.5);\n            } else {\n                myMotor.setPower(0);\n            }"); },
  tests: [{name: "Off when nothing is near", scene: {distance: 20}, dur: 0.5, check: r => r.last.m.testMotor.p === 0 || "The motor ran with nothing in front of the sensor."},
    {name: "On when something is close", scene: {distance: 2}, dur: 0.5, check: r => r.last.m.testMotor.p > 0.4 || "An object 5 cm away should start the motor."},
    {name: "Turns off again", scene: {distance: 2}, events: [[0.5, s => { s.benchDistance = 20; }]], dur: 1, check: r => (r.at(0.4).m.testMotor.p > 0.4 && r.last.m.testMotor.p === 0) || "After the object moved away, the motor kept running."}]
},
{
  id: "methods", track: "components", title: "Methods: write it once", scene: {type: "field", start: [-36, 0, 0], marks: [{x: -36, y: 0, label: "Start"}]},
  learn: `<p>Time to drive a whole robot. It has four drive motors, so "go forward" takes four lines, "stop" takes four more, and pretty soon the file is hundreds of lines of copy and paste.</p>
<p>A <b>method</b> is a recipe with a name. Write the steps once, then call it with different <b>parameters</b>:</p>
<pre>driveFB(0.5, 1000);   // forward 1 second
driveFB(-0.5, 1000);  // back 1 second</pre>
<p><code>void</code> means it doesn't hand anything back. It goes inside the class but <i>outside</i> <code>runOpMode()</code>.</p>`,
  task: ["Fill in <code>driveFB</code>: set all four motors to <code>power</code>, <code>sleep(timeMs)</code>, then set all four to 0.", "In <code>runOpMode()</code>, call it twice so the robot goes out and comes back."],
  hint: "Inside driveFB you can call the setAllPower method that is already there: setAllPower(power, power, power, power);",
  starter: op({cls: "DriveMethods", name: "Drive Methods", kind: "Autonomous", use: "DcMotor", fields: D4, init: MAP4 + BRAKES, run: `// Call driveFB twice: forward, then back`, methods: `// A recipe that drives forward or back for some time\npublic void driveFB(double power, long timeMs) {\n\n}\n\n${ALL}`}),
  solution: op({cls: "DriveMethods", name: "Drive Methods", kind: "Autonomous", use: "DcMotor", fields: D4, init: MAP4 + BRAKES, run: `driveFB(0.5, 1000);\ndriveFB(-0.5, 1000);`, methods: `// A recipe that drives forward or back for some time\npublic void driveFB(double power, long timeMs) {\n    setAllPower(power, power, power, power);\n    sleep(timeMs);\n    setAllPower(0, 0, 0, 0);\n}\n\n${ALL}`}),
  tests: [{name: "Drives forward", dur: 6, check: r => peak(r, p => p.x) > -26 || `It only got ${n0(peak(r, p => p.x) + 36)} inches from the start.`},
    {name: "Comes back to the start", dur: 6, check: r => (peak(r, p => p.x) > -26 && near(r.last.x, -36, 5)) || `It finished ${n0(Math.abs(r.last.x + 36))} inches from where it began.`},
    {name: "Reuses driveFB", dur: 0.1, check: (r, src) => (code(src).match(/driveFB\s*\(/g) || []).length >= 3 || "Call driveFB at least twice. That is the point of a method."}]
},
// ================================================================== STATE MACHINES
{
  id: "timing", track: "states", title: "Why sleep() lets you down", scene: {type: "field", start: [-60, 0, 0], marks: [{x: -12, y: 0, label: "Stop here", r: 9}]}, conditions: true, plot: ["Ticks"], targetLine: 2174,
  learn: `<p>"Drive forward for 1.7 seconds" mixes up <b>what</b> you want (reach the mark) with <b>when</b> you hope it happens. On a full battery this code is perfect. Late in a match the battery sags, the robot drives slower, and 1.7 seconds isn't enough.</p>
<p>The fix is to ask the robot where it is. 48 inches is 2174 encoder ticks with these wheels:</p>
<pre>48 / (3.78 × π) × 537.7 = 2174</pre>
<p>You can check that in the <a href="calculator.html#p=gears">calculator</a>.</p>`,
  task: ["Run it at 100% battery. It stops on the mark.", "Drop the <b>Battery</b> slider to 70% and run it again.", "Replace <code>sleep(1700)</code> with a loop that waits <b>while</b> <code>avgTicks()</code> is below the target."],
  hint: "while (opModeIsActive() && avgTicks() < 2000) { } Aim a little early, because the robot coasts after the power is cut.",
  starter: op({cls: "DriveToMark", name: "Drive To Mark", kind: "Autonomous", use: "DcMotor", fields: D4, init: MAP4 + BRAKES, run: `setAllPower(0.5, 0.5, 0.5, 0.5);\nsleep(1700);\nsetAllPower(0, 0, 0, 0);`, loop: `telemetry.addData("Ticks", avgTicks());\ntelemetry.update();`, methods: ALL + "\n\n" + AVG}),
  get solution() { return this.starter.replace("sleep(1700);", "while (opModeIsActive() && avgTicks() < 2050) {\n            telemetry.addData(\"Ticks\", avgTicks());\n            telemetry.update();\n        }"); },
  tests: [["Full battery", 1], ["Battery at 85%", 0.85], ["Battery at 70%", 0.7]].map(([name, battery]) => ({name, scene: {battery}, dur: 6, check: r => near(r.last.x, -12, 5) || `It stopped ${n0(Math.abs(r.last.x + 12))} inches ${r.last.x < -12 ? "short of" : "past"} the mark.`}))
},
{
  id: "switch", track: "states", title: "States with enum and switch", scene: {type: "field", start: [0, 0, 0]},
  learn: `<p>A <b>state machine</b> is always in exactly one state, doing exactly one job. Two Java pieces build it:</p>
<ul><li><code>enum</code> makes a list of names, so a typo is an error and not a mystery.</li><li><code>switch</code> looks at one variable and jumps to the matching <code>case</code>. Think of it as a menu: if it's A do this, if it's B do that.</li></ul>
<p>Every case ends with <code>break;</code>. Leave it out and Java keeps going into the next case as well.</p>
<p>Best part: show the state in telemetry and you always know what the robot <i>thinks</i> it is doing.</p>`,
  task: ["Add a <code>TURN</code> case that spins the robot: left side -0.3, right side 0.3.", "Add a <code>COMPLETE</code> case that stops all the motors.", "Drive it with A, B, X and Y."],
  hint: "case TURN: setAllPower(-0.3, -0.3, 0.3, 0.3); break;",
  starter: op({cls: "SimpleStateMachine", name: "Simple State Machine", use: "DcMotor", fields: `private enum RobotState {\n    IDLE,\n    DRIVE_FORWARD,\n    TURN,\n    COMPLETE\n}\n\nprivate RobotState currentState = RobotState.IDLE;\n${D4}`, init: MAP4, loop: `// ---- Which state should we be in? ----\nif (gamepad1.a) {\n    currentState = RobotState.DRIVE_FORWARD;\n} else if (gamepad1.b) {\n    currentState = RobotState.IDLE;\n} else if (gamepad1.x) {\n    currentState = RobotState.TURN;\n} else if (gamepad1.y) {\n    currentState = RobotState.COMPLETE;\n}\n\n// ---- What happens in each state ----\nswitch (currentState) {\n    case IDLE:\n        setAllPower(0, 0, 0, 0);\n        break;\n\n    case DRIVE_FORWARD:\n        setAllPower(0.3, 0.3, 0.3, 0.3);\n        break;\n\n    // Add TURN and COMPLETE here\n}\n\ntelemetry.addData("Current State", currentState);\ntelemetry.update();`, methods: ALL}),
  get solution() { return this.starter.replace("// Add TURN and COMPLETE here", "case TURN:\n                    setAllPower(-0.3, -0.3, 0.3, 0.3);\n                    break;\n\n                case COMPLETE:\n                    setAllPower(0, 0, 0, 0);\n                    telemetry.addLine(\"Robot has completed all actions!\");\n                    break;"); },
  tests: [{name: "A drives, B stops", input: [[0.1, {a: true}], [0.3, {a: false}], [1.2, {b: true}]], dur: 2, check: r => (r.last.x > 5 && r.last.m.leftFrontMotor.p === 0) || "Keep the IDLE and DRIVE_FORWARD cases working."},
    {name: "X turns in place", input: [[0.1, {x: true}], [0.3, {x: false}]], dur: 1.2, check: r => (Math.abs(r.last.h) > 20 && Math.hypot(r.last.x, r.last.y) < 3) || "Pressing X didn't spin the robot."},
    {name: "Y stops and shows COMPLETE", input: [[0.1, {x: true}], [0.3, {x: false}], [0.8, {y: true}]], dur: 1.5, check: r => (r.last.m.rightRearMotor.p === 0 && says(r.last, /COMPLETE/)) || "After Y, the motors should be at 0 and telemetry should say COMPLETE."}]
},
{
  id: "transitions", track: "states", title: "Let sensors pick the next state", scene: {type: "field", start: [-14, -30, 0]}, plot: ["Distance (in)", "Heading"],
  learn: `<p>In autonomous there is no driver, so <b>sensors</b> decide when a state is finished. Every state answers three questions:</p>
<ol><li>What do I do while I'm here?</li><li>How do I know I'm done?</li><li>Where do I go next?</li></ol>
<p>This robot drives toward the far wall and should stop about a foot away, turn left to 90°, then stop. The distance sensor answers "done driving?" and the <b>IMU</b> (a gyro in the hub) answers "done turning?"</p>`,
  task: ["In <code>DRIVE_TO_WALL</code>: when <code>distance</code> is under 16 inches, go to <code>TURN_90</code>.", "In <code>TURN_90</code>: turn left gently, and when <code>heading</code> passes 80, go to <code>DONE</code>.", "In <code>DONE</code>: stop."],
  hint: "if (distance < 16) { state = State.TURN_90; } The robot coasts a few degrees after you cut the power, which is why 80 works better than 90.",
  starter: op({cls: "WallThenTurn", name: "Wall Then Turn", kind: "Autonomous", use: "DcMotor DistanceSensor DistanceUnit IMU AngleUnit", fields: `private enum State { DRIVE_TO_WALL, TURN_90, DONE }\n\nprivate State state = State.DRIVE_TO_WALL;\n${D4}\nDistanceSensor sensorDistance;\nIMU imu;`, init: MAP4 + BRAKES + `\nsensorDistance = hardwareMap.get(DistanceSensor.class, "distance");\nimu = hardwareMap.get(IMU.class, "imu");\nimu.resetYaw();`, loop: `double distance = sensorDistance.getDistance(DistanceUnit.INCH);\ndouble heading = imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES);\n\nswitch (state) {\n    case DRIVE_TO_WALL:\n        setAllPower(0.4, 0.4, 0.4, 0.4);\n        // When are we done driving?\n        break;\n\n    case TURN_90:\n        // Turn left. When are we done turning?\n        break;\n\n    case DONE:\n        // Stop\n        break;\n}\n\ntelemetry.addData("State", state);\ntelemetry.addData("Distance (in)", distance);\ntelemetry.addData("Heading", heading);\ntelemetry.update();`, methods: ALL}),
  get solution() { return this.starter.replace("// When are we done driving?", "if (distance < 16) {\n                        state = State.TURN_90;\n                    }").replace("// Turn left. When are we done turning?", "setAllPower(-0.25, -0.25, 0.25, 0.25);\n                    if (heading > 80) {\n                        state = State.DONE;\n                    }").replace("// Stop", "setAllPower(0, 0, 0, 0);"); },
  tests: [["Stops, turns and finishes", 1, null], ["Still works on a low battery", 0.8, null], ["Still works after a bump", 1, [[0.8, s => s.bump(-6, 4, 0)]]]].map(([name, battery, ev]) => ({name, scene: {battery}, events: ev || [], dur: 9, check: r => {
    if (peak(r, p => p.x) > 63) return "The robot ran into the wall."; if (peak(r, p => p.x) < 40) return "The robot never got near the wall.";
    if (ang(r.last.h, 90) > 12) return `It finished facing ${n0(r.last.h)}°, not 90°.`; return r.last.m.leftFrontMotor.p === 0 || "The motors are still running at the end.";
  }}))
},
{
  id: "subsystems", track: "states", title: "Two machines at once", scene: {type: "field", start: [-60, 0, 0], pieces: [[-34, 1, "purple"], [-8, -1, "green"], [18, 0.5, "purple"]]},
  learn: `<p>Real robots do several things at the same time. You don't need one giant state machine for that. Give each <b>subsystem</b> its own small one, and run them all in the same loop.</p>
<p>Here the drive machine is finished: it crosses the field. Your job is the intake, which has to think for itself:</p>
<ul><li><b>OFF</b>: wait until the distance sensor sees something close.</li><li><b>INTAKE</b>: pull it in until the color sensor sees a color.</li><li><b>REVERSE</b>: wrong color, so spit it out, then go back to OFF.</li></ul>
<p>Neither machine knows what the other is doing. That is what keeps the code easy to debug.</p>`,
  task: ["<code>OFF</code>: power 0. If <code>distance</code> is under 8, go to <code>INTAKE</code>.", "<code>INTAKE</code>: power 0.8. If we see green, go to <code>REVERSE</code>. Otherwise, if we see purple and nothing is closer than 8, go to <code>OFF</code>.", "<code>REVERSE</code>: power -0.8. When we <b>stop</b> seeing green, go to <code>OFF</code>.", "Finish holding both purple pieces and no green."],
  hint: "The color sensor looks at the newest piece inside. So in INTAKE, wait for distance > 8 before trusting purple: it means the piece in front has been pulled all the way in. In REVERSE, use if (!green).",
  starter: op({cls: "SmartIntake", name: "Smart Intake", kind: "Autonomous", use: "DcMotor DistanceSensor DistanceUnit NormalizedColorSensor NormalizedRGBA", fields: `private enum DriveState { CROSS_FIELD, DONE }\nprivate enum IntakeState { OFF, INTAKE, REVERSE }\n\nprivate DriveState driveState = DriveState.CROSS_FIELD;\nprivate IntakeState intakeState = IntakeState.OFF;\n\n${D4}\nDcMotor intake;\nDistanceSensor sensorDistance;\nNormalizedColorSensor sensorColor;`, init: MAP4 + `\nintake = hardwareMap.get(DcMotor.class, "intakeMotor");\nsensorDistance = hardwareMap.get(DistanceSensor.class, "distance");\nsensorColor = hardwareMap.get(NormalizedColorSensor.class, "sensor_color");`, loop: `double distance = sensorDistance.getDistance(DistanceUnit.INCH);\nNormalizedRGBA c = sensorColor.getNormalizedColors();\nboolean green = c.green > 0.2 && c.green > c.blue * 1.3;\nboolean purple = c.blue > 0.2 && c.blue > c.green * 1.3;\n\n// ---- Drive machine ----\nswitch (driveState) {\n    case CROSS_FIELD:\n        setAllPower(0.25, 0.25, 0.25, 0.25);\n        if (avgTicks() > 4400) driveState = DriveState.DONE;\n        break;\n    case DONE:\n        setAllPower(0, 0, 0, 0);\n        break;\n}\n\n// ---- Intake machine ----\nswitch (intakeState) {\n    case OFF:\n        // power 0, and go to INTAKE when something is close\n        break;\n    case INTAKE:\n        // power 0.8, then decide what to do about the color\n        break;\n    case REVERSE:\n        // power -0.8 until the green one is gone\n        break;\n}\n\ntelemetry.addData("Drive", driveState);\ntelemetry.addData("Intake", intakeState);\ntelemetry.addData("Distance (in)", distance);\ntelemetry.update();`, methods: ALL + "\n\n" + AVG}),
  get solution() { return this.starter.replace("// power 0, and go to INTAKE when something is close", "intake.setPower(0);\n                    if (distance < 8) {\n                        intakeState = IntakeState.INTAKE;\n                    }").replace("// power 0.8, then decide what to do about the color", "intake.setPower(0.8);\n                    if (green) {\n                        intakeState = IntakeState.REVERSE;\n                    } else if (purple && distance > 8) {\n                        intakeState = IntakeState.OFF;\n                    }").replace("// power -0.8 until the green one is gone", "intake.setPower(-0.8);\n                    if (!green) {\n                        intakeState = IntakeState.OFF;\n                    }"); },
  tests: [{name: "Crosses the field", dur: 14, check: r => r.last.x > 25 || "The robot didn't make it across. Leave the drive machine alone."},
    {name: "Collects both purple pieces", dur: 14, check: r => { const n = r.sim.held.filter(q => q.color === "purple").length; return n === 2 || `It finished holding ${n} of 2 purple pieces.`; }},
    {name: "Spits out the green one", dur: 14, check: r => ((r.sim.ejected || []).includes("green") && !r.sim.held.some(q => q.color === "green")) || ((r.sim.ejected || []).includes("purple") ? "It spat out a purple one. Check which color sends you to REVERSE." : "The green piece should be picked up, recognized and pushed back out.")}]
},
// ================================================================== PID
{
  id: "nopid", track: "pid", title: "Full power, then stop", scene: {type: "field", start: [-60, 0, 0], marks: [{x: 6.3, y: 0, label: "3000 ticks", r: 9}]}, conditions: true, plot: ["AvgTicks"], targetLine: 3000,
  learn: `<p>Picture sprinting at full speed and trying to stop on a line. You can't. Your momentum carries you past it, and that is called <b>overshoot</b>.</p>
<p>This program runs all four drive motors at 0.8 until the average encoder reading passes 3000, then cuts the power. First it needs <code>avgTicks()</code>, a method that <b>returns</b> a number. That's why it says <code>int</code> and not <code>void</code>.</p>`,
  task: ["Make <code>avgTicks()</code> return the average of the four encoder readings.", "Run it. How far past 3000 does it stop?", "Change <code>drivePower</code> to 0.4 and 1.0. What happens to the overshoot?"],
  hint: "return (leftFront.getCurrentPosition() + leftRear.getCurrentPosition() + rightFront.getCurrentPosition() + rightRear.getCurrentPosition()) / 4;",
  starter: op({cls: "DriveForward_NoPID", kind: "Autonomous", use: "DcMotor", fields: D4, init: MAP4 + BRAKES + `\n\nint targetTicks = 3000;\ndouble drivePower = 0.8;`, run: `setAllPower(drivePower, drivePower, drivePower, drivePower);\nwhile (opModeIsActive() && avgTicks() < targetTicks) {\n    telemetry.addData("AvgTicks", avgTicks());\n    telemetry.update();\n}\nsetAllPower(0, 0, 0, 0);\n\nsleep(1000);   // let it coast to a stop\ntelemetry.addData("AvgTicks", avgTicks());\ntelemetry.addData("Overshoot", avgTicks() - targetTicks);\ntelemetry.update();\nsleep(2000);`, methods: ALL + `\n\nprivate int avgTicks() {\n    return 0;   // fix me\n}`}),
  get solution() { return this.starter.replace("return 0;   // fix me", AVG.split("\n").slice(1, 5).join("\n").replace(/\n/g, "\n    ").trim()); },
  after: "That gap is the problem the next four lessons solve.",
  tests: [{name: "avgTicks() works, so the robot stops", dur: 5, check: r => (r.last.m.leftFrontMotor.p === 0 && r.last.m.leftFrontMotor.pos > 2900) || (r.last.x > 50 ? "It never saw 3000 ticks and drove into the wall." : "The robot should drive until it passes 3000 ticks.")},
    {name: "You can see the overshoot", dur: 5, check: r => { const o = tele(r, "Overshoot"); return (o && Number(o.v) > 0) || "Telemetry should end by showing the overshoot."; }}]
},
{
  id: "p", track: "pid", title: "P: slow down as you get close", scene: {type: "field", start: [-60, 0, 0], marks: [{x: 6.3, y: 0, label: "3000 ticks", r: 9}]}, conditions: true, plot: ["AvgTicks", "Target"], targetLine: 3000,
  learn: `<p><b>Error</b> is how far you still have to go: <code>target - position</code>. A <b>proportional</b> controller multiplies the error by a number called <b>kP</b> and uses that as the power:</p>
<pre>power = kP × error</pre>
<p>Far away means a big error and lots of power. Close means a small error and a gentle push. The robot slows itself down.</p>
<ul><li><b>kP too small</b>: it crawls, then stalls short, because the last bit of power can't beat friction. That leftover gap is <b>steady-state error</b>.</li><li><b>kP too big</b>: it charges past, comes back, and wobbles.</li></ul>`,
  task: ["Set <code>power</code> to <code>kP * error</code>.", "Tune <code>kP</code>. Try 0.0005, 0.001, 0.002 and 0.01, and watch the graph each time.", "Finish within 60 ticks of 3000 without going more than 60 over."],
  hint: "Power tops out at 1.0. With kP = 0.001 the robot starts slowing down 1000 ticks out, because 0.001 × 1000 = 1.0.",
  starter: op({cls: "DriveForward_P", kind: "Autonomous", use: "DcMotor", fields: `${D4}\n\ndouble kP = 0.0002;   // power per tick of error`, init: MAP4 + BRAKES + `\n\nint targetTicks = 3000;`, loop: `int error = targetTicks - avgTicks();\ndouble power = 0;   // use kP here\n\nsetAllPower(power, power, power, power);\n\ntelemetry.addData("AvgTicks", avgTicks());\ntelemetry.addData("Target", targetTicks);\ntelemetry.addData("Power", power);\ntelemetry.update();`, methods: ALL + "\n\n" + AVG}),
  get solution() { return this.starter.replace("power = 0;   // use kP here", "power = kP * error;").replace("0.0002;", "0.0012;"); },
  tests: [{name: "Stops near 3000 ticks", dur: 5, check: r => near(r.last.m.leftFrontMotor.pos, 3000, 60) || `After 5 seconds it was at ${r.last.m.leftFrontMotor.pos} ticks. ${r.last.m.leftFrontMotor.pos < 2940 ? "Try a bigger kP." : "Try a smaller kP."}`},
    {name: "Doesn't overshoot much", dur: 5, check: r => { const p = peak(r, q => q.m.leftFrontMotor.pos); return (p > 2900 && p <= 3060) || (p > 3060 ? `It reached ${p} ticks before coming back. Try a smaller kP.` : "It has to get close to the target first."); }}]
},
{
  id: "d", track: "pid", title: "D: brake before you arrive", scene: {type: "field", start: [-60, 0, 0], marks: [{x: 6.3, y: 0, label: "3000 ticks", r: 9}]}, conditions: true, plot: ["AvgTicks", "Target"], targetLine: 3000,
  learn: `<p>This robot has a strong kP, so it's fast but it overshoots. The <b>derivative</b> term watches how quickly the error is <i>changing</i>:</p>
<pre>errorRate = (error - lastError) / dt
power = kP × error + kD × errorRate</pre>
<p>While you race toward the target, the error is shrinking, so errorRate is <b>negative</b> and takes some power away. It's a driver who sees the stop sign and brakes early.</p>
<p><code>dt</code> is the time since the last loop, measured with an <code>ElapsedTime</code>. Too much kD on a real robot makes the motors chatter, since encoders aren't perfectly smooth.</p>`,
  task: ["Work out <code>errorRate</code> and add <code>kD * errorRate</code> to the power.", "Leave kP alone. Raise kD from 0 until the overshoot is gone. Start around 1/20 of kP.", "Keep it under 25 ticks of overshoot, and on target within 3 seconds."],
  hint: "double errorRate = (error - lastError) / dt; The last line of the loop already saves lastError for you.",
  starter: op({cls: "DriveForward_PD", kind: "Autonomous", use: "DcMotor ElapsedTime", fields: `${D4}\n\ndouble kP = 0.006;    // power per tick of error\ndouble kD = 0.0;      // power per tick/sec of error change`, init: MAP4 + BRAKES + `\n\nint targetTicks = 3000;`, run: `ElapsedTime timer = new ElapsedTime();\nint lastError = targetTicks - avgTicks();`, loop: `double dt = timer.seconds();\ntimer.reset();\n\nint error = targetTicks - avgTicks();\ndouble errorRate = 0;   // how fast is the error changing?\n\ndouble power = kP * error;\nsetAllPower(power, power, power, power);\nlastError = error;\n\ntelemetry.addData("AvgTicks", avgTicks());\ntelemetry.addData("Target", targetTicks);\ntelemetry.addData("Power", power);\ntelemetry.update();`, methods: ALL + "\n\n" + AVG}),
  get solution() { return this.starter.replace("errorRate = 0;   // how fast is the error changing?", "errorRate = (error - lastError) / dt;").replace("power = kP * error;", "power = kP * error + kD * errorRate;").replace("kD = 0.0; ", "kD = 0.0009;"); },
  tests: [{name: "Overshoot under 25 ticks", dur: 4, check: r => { const p = peak(r, q => q.m.leftFrontMotor.pos); return (p > 2900 && p <= 3025) || (p > 3025 ? `It went ${p - 3000} ticks past. Try more kD.` : "It never got to the target. That is too much kD."); }},
    {name: "On target within 3 seconds", dur: 3, check: r => near(r.last.m.leftFrontMotor.pos, 3000, 40) || `At 3 seconds it was at ${r.last.m.leftFrontMotor.pos} ticks.`},
    {name: "Uses the D term", dur: 0.1, check: (r, src) => /kD\s*\*|\*\s*kD/.test(code(src)) || "Multiply kD by errorRate, and leave kP at its strong value."}]
},
{
  id: "i", track: "pid", title: "I: beat gravity", scene: {type: "field", start: [0, 0, 90], view: "lift"}, plot: ["Lift", "Target"], targetLine: 1500,
  learn: `<p>Now a lift, with gravity always pulling down. P alone stops short: close to the target, its small push exactly balances the weight, and the lift just hangs there. That's <b>steady-state error</b>.</p>
<p>The <b>integral</b> term adds up error over time. Even a small gap grows into a big push if it won't go away:</p>
<pre>integral = integral + error × dt
power = kP × error + kI × integral</pre>
<p>The danger is <b>integral windup</b>. On the long trip up, the sum gets enormous and flings the lift past the target. Two safety rules fix it: only add up when you're <b>close</b>, and <b>clamp</b> the sum to a limit.</p>`,
  task: ["Run it first and see how far short it stops.", "When <code>Math.abs(error) &lt; 300</code>, add <code>error * dt</code> to <code>integral</code>.", "Add <code>kI * integral</code> to the power, and give kI a small value. Try 0.002 to 0.01.", "Settle within 15 ticks of 1500."],
  hint: "if (Math.abs(error) < 300) { integral += error * dt; } For the clamp: integral = Math.max(-100, Math.min(100, integral));",
  starter: op({cls: "LiftHold_PI", kind: "Autonomous", use: "DcMotor ElapsedTime", fields: `DcMotor lift;\n\ndouble kP = 0.002;\ndouble kI = 0.0;`, init: `lift = hardwareMap.get(DcMotor.class, "liftMotor");\nint target = 1500;`, run: `ElapsedTime timer = new ElapsedTime();\ndouble integral = 0;`, loop: `double dt = timer.seconds();\ntimer.reset();\n\nint error = target - lift.getCurrentPosition();\n// Add up the error when we are close to the target\n\ndouble power = kP * error;\nlift.setPower(power);\n\ntelemetry.addData("Lift", lift.getCurrentPosition());\ntelemetry.addData("Target", target);\ntelemetry.addData("Error", error);\ntelemetry.update();`}),
  get solution() { return this.starter.replace("// Add up the error when we are close to the target", "if (Math.abs(error) < 300) {\n                integral += error * dt;\n            }\n            integral = Math.max(-100, Math.min(100, integral));").replace("power = kP * error;", "power = kP * error + kI * integral;").replace("kI = 0.0;", "kI = 0.004;"); },
  tests: [{name: "Settles within 15 ticks of 1500", dur: 5, check: r => near(r.last.lift, 1500, 15) || `After 5 seconds the lift was at ${r.last.lift}, ${Math.abs(1500 - r.last.lift)} ticks ${r.last.lift < 1500 ? "short" : "high"}.`},
    {name: "No windup", dur: 5, check: r => { const p = peak(r, q => q.lift); return (p > 1400 && p < 1620) || (p >= 1620 ? `It shot up to ${p} first. Only add to the integral when you're close.` : "The lift needs to get near 1500."); }},
    {name: "Holds steady", dur: 5, check: r => { const late = r.trace.filter(p => p.t > 4).map(p => p.lift); return (Math.max(...late) - Math.min(...late) < 25 && r.last.lift > 1400) || "It's still bouncing after 4 seconds. Try a smaller kI."; }}]
},
{
  id: "pidclass", track: "pid", title: "A PID you can reuse", scene: {type: "field", start: [0, 0, 0]}, conditions: true, plot: ["Heading", "Target"], targetLine: 90,
  learn: `<p>You've built all three parts:</p><pre>Output = kP × error + kI × integral + kD × errorRate</pre>
<p>The drive, the lift and the turret all need this same math, so put it in a <b>class</b>. Each mechanism gets its own object with its own gains: <code>new PID(0.02, 0, 0.002)</code>.</p>
<p>This one turns the robot to a heading with the IMU. Partway through the check, we <b>shove the robot</b>. A timer would never notice. A controller does.</p>
<p>Tune in this order: <b>P</b> until it's quick and starts to wobble, then <b>D</b> until the wobble is gone, then <b>I</b> only if it keeps stopping short.</p>`,
  task: ["Finish <code>calculate()</code>: update <code>integral</code>, work out the error rate, save <code>lastError</code>, and return P + I + D.", "Tune the three gains where the controller is made.", "While it runs, press <b>Bump</b> and watch it recover."],
  hint: "return kP * error + kI * integral + kD * rate; Good starting gains for degrees: kP 0.02, kI 0.01, kD 0.001.",
  starter: op({cls: "TurnToHeading", name: "Turn To Heading", kind: "Autonomous", use: "DcMotor IMU AngleUnit ElapsedTime", fields: `${D4}\nIMU imu;`, init: MAP4 + `\nimu = hardwareMap.get(IMU.class, "imu");\nimu.resetYaw();`, run: `PID turnPID = new PID(0.005, 0, 0);\ndouble target = 90;`, loop: `double heading = imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES);\ndouble turn = turnPID.calculate(target - heading);\nsetAllPower(-turn, -turn, turn, turn);\n\ntelemetry.addData("Heading", heading);\ntelemetry.addData("Target", target);\ntelemetry.update();`, methods: `class PID {\n    double kP, kI, kD;\n    double integral = 0;\n    double lastError = 0;\n    ElapsedTime timer = new ElapsedTime();\n\n    PID(double p, double i, double d) {\n        kP = p;\n        kI = i;\n        kD = d;\n    }\n\n    double calculate(double error) {\n        double dt = timer.seconds();\n        timer.reset();\n\n        // Finish me\n        return kP * error;\n    }\n}\n\n${ALL}`}),
  get solution() { return this.starter.replace("// Finish me\n            return kP * error;", "if (Math.abs(error) < 15) {\n                integral += error * dt;\n            }\n            integral = Math.max(-20, Math.min(20, integral));\n\n            double rate = (error - lastError) / dt;\n            lastError = error;\n\n            return kP * error + kI * integral + kD * rate;").replace("new PID(0.005, 0, 0)", "new PID(0.02, 0.015, 0.001)"); },
  tests: [{name: "Turns to 90° (within 2°)", dur: 4, check: r => ang(r.last.h, 90) <= 2 || `After 4 seconds it faced ${r.last.h.toFixed(1)}°.`},
    {name: "Recovers from a shove", events: [[3, s => s.bump(3, 3, -0.6)]], dur: 7, check: r => ang(r.last.h, 90) <= 2 || `After being pushed, it ended up at ${r.last.h.toFixed(1)}°.`},
    {name: "Overshoots less than 10°", dur: 4, check: r => { const p = peak(r, q => q.h); return (p > 80 && p < 100) || (p >= 100 ? `It swung out to ${p.toFixed(0)}°. Add some kD.` : "It never got close to 90°."); }}]
},
// ================================================================== ROADRUNNER
{
  id: "pose", track: "roadrunner", title: "Poses and straight lines", scene: {type: "field", start: [0, 0, 0], marks: [{x: 24, y: 0, label: "(24, 0)"}]},
  learn: `<p><b>RoadRunner</b> plans motion. You describe the path, and it works out how fast every wheel should turn at each moment and keeps correcting along the way. Teams spend hours tuning it on a real robot. This one comes pre-tuned.</p>
<p>A <code>Pose2d(x, y, heading)</code> says where the robot is and which way it faces. The center of the field is (0, 0), distances are in inches, and angles are in radians:</p>
<table><tr><th>Way</th><th>Degrees</th></tr><tr><td>East, +x</td><td>0</td></tr><tr><td>North, +y</td><td>90</td></tr><tr><td>West</td><td>180</td></tr><tr><td>South</td><td>270 or -90</td></tr></table>
<p>In version 1.0 you chain moves on an <b>action builder</b>, call <code>.build()</code>, then run it. <code>.lineToX(24)</code> drives until x is 24.</p>`,
  task: ["After <code>.lineToX(24)</code>, add a <code>.lineToX(0)</code> to come back to the start.", "Run it, and watch the planned path and the trail the robot leaves."],
  hint: "Each step goes on its own line before .build(). Only the last line gets a semicolon.",
  starter: op({cls: "FirstPath", name: "First Path", kind: "Autonomous", use: "Action Pose2d Actions MecanumDrive", init: `Pose2d startPose = new Pose2d(0, 0, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .lineToX(24)\n        .build();`, run: `if (isStopRequested()) return;\nActions.runBlocking(path);`}),
  get solution() { return this.starter.replace(".lineToX(24)\n", ".lineToX(24)\n                .lineToX(0)\n"); },
  tests: [{name: "Reaches x = 24", dur: 5, check: r => peak(r, p => p.x) > 23 || `The farthest it got was x = ${peak(r, p => p.x).toFixed(1)}.`},
    {name: "Comes back to the start", dur: 5, check: r => (peak(r, p => p.x) > 23 && Math.hypot(r.last.x, r.last.y) < 1.5) || `It finished at (${r.last.x.toFixed(1)}, ${r.last.y.toFixed(1)}).`}]
},
{
  id: "tangent", track: "roadrunner", title: "Tangents: travel vs facing", scene: {type: "field", start: [0, 0, 0], marks: [{x: 0, y: 24, label: "(0, 24)"}]},
  learn: `<p>Mecanum wheels can slide sideways, so the way a robot <b>travels</b> and the way it <b>faces</b> are two separate things. RoadRunner calls them:</p>
<ul><li><b>Heading</b>: which way the front points.</li><li><b>Tangent</b>: which way the robot is moving.</li></ul>
<p>At the start the tangent equals the heading, so this robot is set to move east. Asking for <code>lineToY(24)</code> can't work, because moving east never changes y. Run it and read the error. You'll see this one on real robots too.</p>
<p><code>.setTangent(Math.toRadians(90))</code> says "travel north from here" without turning the robot.</p>`,
  task: ["Fix the path so the robot strafes north to y = 24 while still facing east.", "Then turn left 90° with <code>.turn(Math.toRadians(90))</code>."],
  hint: "Put .setTangent(Math.toRadians(90)) just before .lineToY(24). Positive angles are counter-clockwise, which is left.",
  starter: op({cls: "Tangents", kind: "Autonomous", use: "Action Pose2d Actions MecanumDrive", init: `Pose2d startPose = new Pose2d(0, 0, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .lineToY(24)\n        .build();`, run: `if (isStopRequested()) return;\nActions.runBlocking(path);`}),
  get solution() { return this.starter.replace(".lineToY(24)", ".setTangent(Math.toRadians(90))\n                .lineToY(24)\n                .turn(Math.toRadians(90))"); },
  tests: [{name: "Strafes to (0, 24) facing east", dur: 6, check: r => { const p = r.trace.find(q => near(q.y, 24, 1.5) && near(q.x, 0, 1.5)); return (p && ang(p.h, 0) < 12) || (p ? "It got there, but it turned on the way." : "It never reached (0, 24)."); }},
    {name: "Then faces north", dur: 6, check: r => (ang(r.last.h, 90) < 4 && near(r.last.y, 24, 1.5)) || `It finished at y = ${r.last.y.toFixed(1)} facing ${n0(r.last.h)}°.`}]
},
{
  id: "spline", track: "roadrunner", title: "Splines: smooth curves", scene: {type: "field", start: [-48, -48, 0], marks: [{x: 0, y: 0, label: "(0, 0)"}]},
  learn: `<p>A <b>spline</b> is a smooth curve. The robot never has to stop and turn, so it's usually the fastest way around a corner.</p>
<pre>.splineTo(new Vector2d(x, y), tangent)</pre>
<p>The <code>Vector2d</code> is where to end up. The tangent is the direction to be <b>moving</b> when you arrive. With plain <code>splineTo</code>, the front of the robot follows the curve, like a car.</p>
<p>The same end point with a different tangent makes a very different curve. It's worth trying a few.</p>`,
  task: ["Spline from the start to (0, 0), arriving while moving <b>north</b> (90°).", "Then change the tangent to 0 or 180 and see how the shape changes. Put it back to 90 before you check."],
  hint: ".splineTo(new Vector2d(0, 0), Math.toRadians(90))",
  starter: op({cls: "SplineDemo", name: "Spline Demo", kind: "Autonomous", use: "Action Pose2d Vector2d Actions MecanumDrive", init: `Pose2d startPose = new Pose2d(-48, -48, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .lineToX(-24)   // replace this with a splineTo\n        .build();`, run: `if (isStopRequested()) return;\nActions.runBlocking(path);`}),
  get solution() { return this.starter.replace(".lineToX(-24)   // replace this with a splineTo", ".splineTo(new Vector2d(0, 0), Math.toRadians(90))"); },
  tests: [{name: "Ends at (0, 0)", dur: 6, check: r => Math.hypot(r.last.x, r.last.y) < 1.5 || `It finished at (${r.last.x.toFixed(1)}, ${r.last.y.toFixed(1)}).`},
    {name: "Arrives heading north", dur: 6, check: r => ang(r.last.h, 90) < 5 || `It finished facing ${n0(r.last.h)}°.`},
    {name: "In one smooth move", dur: 6, check: (r, src) => /splineTo/.test(code(src)) || "Use splineTo. No stopping to turn."}]
},
{
  id: "headings", track: "roadrunner", title: "Turn while you move", scene: {type: "field", start: [-48, 36, 0], marks: [{x: 36, y: -24, label: "Face west here"}]},
  learn: `<p>Say the mechanism is on the front, and you need to arrive facing west to score. Stopping to turn wastes time, so turn <b>during</b> the drive:</p>
<ul><li><code>splineToConstantHeading(vector, tangent)</code> never turns.</li>
<li><code>splineToLinearHeading(pose, tangent)</code> turns at a steady rate the whole way.</li>
<li><code>splineToSplineHeading(pose, tangent)</code> eases in and out of the turn.</li></ul>
<p>The last two take a <code>Pose2d</code>, since they need to know the heading you want at the end.</p>`,
  task: ["Get from the start to (36, -24) in <b>one</b> spline.", "Arrive facing west (180°), still moving east (tangent 0).", "Try both linear and spline heading. Which looks smoother?"],
  hint: ".splineToSplineHeading(new Pose2d(36, -24, Math.toRadians(180)), Math.toRadians(0))",
  starter: op({cls: "HeadingDemo", name: "Heading Demo", kind: "Autonomous", use: "Action Pose2d Vector2d Actions MecanumDrive", init: `Pose2d startPose = new Pose2d(-48, 36, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .splineToConstantHeading(new Vector2d(36, -24), Math.toRadians(0))\n        .build();`, run: `if (isStopRequested()) return;\nActions.runBlocking(path);`}),
  get solution() { return this.starter.replace(".splineToConstantHeading(new Vector2d(36, -24), Math.toRadians(0))", ".splineToSplineHeading(new Pose2d(36, -24, Math.toRadians(180)), Math.toRadians(0))"); },
  tests: [{name: "Gets to (36, -24)", dur: 8, check: r => Math.hypot(r.last.x - 36, r.last.y + 24) < 1.5 || `It finished at (${r.last.x.toFixed(1)}, ${r.last.y.toFixed(1)}).`},
    {name: "Facing west", dur: 8, check: r => ang(r.last.h, 180) < 4 || `It finished facing ${n0(r.last.h)}°.`},
    {name: "Turns on the way, not at the end", dur: 8, check: (r, src) => { const mid = r.trace.find(p => p.x > 15); return (mid && ang(mid.h, 0) > 25 && !/\.turn(To)?\s*\(/.test(code(src))) || "The robot should already be turning while it drives."; }}]
},
{
  id: "parallel", track: "roadrunner", title: "Drive and lift together", scene: {type: "field", start: [-36, 0, 0], marks: [{x: 24, y: 24, label: "(24, 24)"}]}, plot: ["Lift"], targetLine: 2000,
  learn: `<p>Everything in RoadRunner 1.0 is an <b>Action</b>, and you can write your own. An Action has one method, <code>run()</code>, called over and over. Return <code>true</code> for "not done, call me again" and <code>false</code> for "finished".</p>
<p>That lets you combine them:</p>
<ul><li><code>new SequentialAction(a, b)</code> does a, then b.</li><li><code>new ParallelAction(a, b)</code> does both at the same time.</li></ul>
<p>Raising the lift <i>while</i> driving can save seconds in every cycle.</p>`,
  task: ["Finish <code>LiftUp.run()</code>: power the lift at 0.8 and return true while it's below 2000 ticks. After that, set a holding power of 0.2 and return false.", "Change <code>runBlocking</code> to run the path and <code>new LiftUp()</code> with a <code>ParallelAction</code>."],
  hint: "Actions.runBlocking(new ParallelAction(path, new LiftUp())); The small holding power stops gravity from pulling the lift back down.",
  starter: op({cls: "DriveAndLift", name: "Drive And Lift", kind: "Autonomous", use: "DcMotor Action ParallelAction Pose2d Vector2d Actions MecanumDrive TelemetryPacket", fields: `DcMotor lift;\n\nclass LiftUp implements Action {\n    @Override\n    public boolean run(TelemetryPacket packet) {\n        packet.put("Lift", lift.getCurrentPosition());\n        // Keep going until 2000 ticks, then hold\n        return false;\n    }\n}`, init: `lift = hardwareMap.get(DcMotor.class, "liftMotor");\nPose2d startPose = new Pose2d(-36, 0, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .splineTo(new Vector2d(24, 24), Math.toRadians(0))\n        .build();`, run: `if (isStopRequested()) return;\nActions.runBlocking(path);`, loop: `telemetry.addData("Lift", lift.getCurrentPosition());\ntelemetry.update();`}),
  get solution() { return this.starter.replace("// Keep going until 2000 ticks, then hold\n            return false;", "if (lift.getCurrentPosition() < 2000) {\n                lift.setPower(0.8);\n                return true;\n            }\n            lift.setPower(0.2);\n            return false;").replace("runBlocking(path)", "runBlocking(new ParallelAction(path, new LiftUp()))"); },
  tests: [{name: "Drives to (24, 24)", dur: 6, check: r => Math.hypot(r.last.x - 24, r.last.y - 24) < 1.5 || `It finished at (${r.last.x.toFixed(1)}, ${r.last.y.toFixed(1)}).`},
    {name: "Lift goes up and stays up", dur: 6, check: r => r.last.lift > 1800 || `The lift finished at ${r.last.lift} ticks.`},
    {name: "Both happen at once", dur: 6, check: r => { const p = r.trace.find(q => q.lift > 1800); return (p && p.x < 22 && p.x > -35) || "The lift should already be up before the robot arrives."; }}]
},
{
  id: "route", track: "roadrunner", title: "Challenge: beat the clock", scene: {type: "field", start: [-60, -36, 0], marks: [{x: -12, y: -36, label: "1"}, {x: 36, y: 0, label: "2"}, {x: -12, y: 36, label: "3"}]},
  learn: `<p>Put it all together. Autonomous is only 30 seconds long, so every second matters.</p>
<p>Drive the robot's center through markers <b>1, 2 and 3 in order</b>, and finish on marker 3. The starter route works, but it stops at every corner. You can do much better.</p>
<p>Two things slow a path down: <b>corners</b>, which force a full stop, and <b>tight curves</b>. When one spline ends with the same tangent the next one starts with, the robot flows straight through.</p>`,
  task: ["Finish the route in under <b>6 seconds</b>.", "Then keep going. How low can you get it? Compare with a friend."],
  hint: "Three splineTo calls with no turns. At marker 2 the robot is heading north on its way around, so use a tangent of 90° there, and 180° at marker 3.",
  starter: op({cls: "BeatTheClock", name: "Beat The Clock", kind: "Autonomous", use: "Action Pose2d Vector2d Actions MecanumDrive", init: `Pose2d startPose = new Pose2d(-60, -36, 0);\nMecanumDrive drive = new MecanumDrive(hardwareMap, startPose);\n\nAction path = drive.actionBuilder(startPose)\n        .strafeTo(new Vector2d(-12, -36))\n        .turn(Math.toRadians(45))\n        .strafeTo(new Vector2d(36, 0))\n        .turn(Math.toRadians(90))\n        .strafeTo(new Vector2d(-12, 36))\n        .build();`, run: `if (isStopRequested()) return;\nresetRuntime();\nActions.runBlocking(path);\ntelemetry.addData("Time", "%.2f s", getRuntime());\ntelemetry.update();\nsleep(3000);`}),
  get solution() { return this.starter.replace(/\.strafeTo\(new Vector2d\(-12, -36\)\)[\s\S]*?(?=\n\s+\.build)/, ".splineTo(new Vector2d(-12, -36), Math.toRadians(0))\n                .splineTo(new Vector2d(36, 0), Math.toRadians(90))\n                .splineTo(new Vector2d(-12, 36), Math.toRadians(180))"); },
  tests: [{name: "Visits 1, 2 and 3 in order", dur: 12, check: r => { let i = 0; const m = [[-12, -36], [36, 0], [-12, 36]]; for (const p of r.trace) if (i < 3 && Math.hypot(p.x - m[i][0], p.y - m[i][1]) < 3) i++; return i === 3 || `It missed marker ${i + 1}.`; }},
    {name: "Under 6 seconds", dur: 12, check: r => { const p = r.trace.find(q => Math.hypot(q.x + 12, q.y - 36) < 3); return (p && p.t < 6) || (p ? `It took ${p.t.toFixed(1)} seconds.` : "It never reached marker 3."); }}]
}
];
for (const t of TRACKS) t.lessons = LESSONS.filter(l => l.track === t.id);
export const lessonById = id => LESSONS.find(l => l.id === id);

/** Run every check for a lesson against some source. */
export function grade(lesson, src, build, runHeadless) {
  const c = build(src); if (!c.ok) return {compile: c, results: []};
  const results = lesson.tests.map(t => {
    const r = runHeadless(c, {scene: {...lesson.scene, ...(t.scene || {})}, input: t.input, events: t.events, dur: t.dur}); if (r.error) return {name: t.name, ok: false, why: r.error.message, error: r.error};
    if (r.early) return {name: t.name, ok: false, why: "The robot moved before START was pressed. FTC rules don't allow that during INIT."};
    const v = t.check(r, src); return {name: t.name, ok: v === true, why: v === true ? "" : v || "Not quite yet."};
  });
  return {compile: c, results};
}
