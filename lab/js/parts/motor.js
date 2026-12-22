// The motor guide.
// What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, skeleton, given, wait, loop, pressed, otherwise, plugBattery, take, ports} from "./common.js";
import {TPR} from "../sim.js";

const M = "my_Frontmotor";
// Each explanation has to make sense without reading the others.
const MINE = "The motor you named at the top.";
const POWER = "Sets how hard the motor runs, from -1 to 1.";
const amount = text => {
  const n = +text;
  if (!n) return "No power, so the motor stops.";
  if (Math.abs(n) > 1) return `Too high. The motor can't go past ${n > 0 ? 1 : -1}, so it's treated as ${n > 0 ? 1 : -1}.`;
  return `${Math.abs(n) === 0.5 ? "Half" : Math.abs(n) === 1 ? "Full" : Math.round(Math.abs(n) * 100) + "%"} power${n < 0 ? ", in the other direction" : ""}.`;
};

const L = {
  wait, loop, pressed, otherwise,
  declare: line(["DcMotor ", "The type. It tells Java that this is a motor."], [M, "The name you picked. You'll use it whenever you want this motor to do something.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${M} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub, like motors and sensors."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["DcMotor.class, ", "The type of thing to look for: a motor."], ['"frontMotor"', "The name to look for. We already set up port 0 with this name."], [");", ""]),
  power: line([M, MINE], [".setPower(", POWER], ["0.5", amount, NUMBER], [");", ""]),
  flip: line([M, MINE], [".setDirection(", "Sets which way the motor turns."], ["DcMotor.Direction.REVERSE", "The opposite of the normal direction, which is FORWARD."], [");", ""]),
  stop: line([M, MINE], [".setPower(", POWER], ["0", amount, /0(\.0)?/], [");", ""]),
  stick: line(["double ", "The type. It's a number that can have a decimal, like 0.75."], ["power = ", "The name for this number. It's set to whatever comes after the =."], ["-gamepad1.left_stick_y", "How far the left stick is pushed. Controllers count up as negative, so the minus sign makes up positive."], [END, ""]),
  drive: line([M, MINE], [".setPower(", POWER], ["power", "The number from the line above, so the motor follows the stick."], [");", ""])
};
const steps = [
  // ---- wire ----
  plugBattery,
  take("motor", "Get a motor", "Drag the motor onto the mat. It's lit up in the parts list. You'd use one of these to spin a wheel or lift an arm.", [46, 47]),
  {
    phase: 0, title: "Plug in the motor cable", text: "Drag the white plug into motor port 0. The motor ports are on the left side of the hub, and each one has a number.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's port ${now.port}. Move it up to port 0.`
  },
  {
    phase: 0, title: "Connect the motor", text: "Now connect the two wires to the motor. Red goes to red, and black goes to black.",
    part: "red", id: "red", then: ["black", "black"], done: now => now.polarity === 1,
    oops: now => now.polarity === -1 && "Those are crossed. That does something interesting, but let's match the colors for now."
  },
  // ---- code ----
  {phase: 1, title: "Tell the code there's a motor", text: "Your code doesn't know about the motor yet, so make a variable for it. It's like <code>int balls</code>, but this kind is called <code>DcMotor</code>. Type this on the empty line:", lines: [L.declare], after: /^publicclassMotors/},
  {phase: 1, title: "Find it on the robot", text: "So far it's only a name. This line connects it to the real motor in port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Nothing should move until someone presses play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "When a program runs out of lines, it ends. A <code>while</code> loop keeps it going until someone presses stop.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Spin the motor", text: "This is the line that makes it move.", lines: [L.power], after: L.loop},
  // ---- run ----
  {
    phase: 2, title: "Run it", text: "Press INIT on the Driver Station, then the play button. Watch the blue tape on the shaft.",
    done: now => now.running && Math.abs(now.rpm) > 20,
    end: "You just programmed a motor. On full power this one spins at 312 RPM, and the counter on the right shows how fast it's going now."
  },
  {
    phase: 2, title: "Swap the wires", text: "Press stop. Drag the motor's red wire onto the black one, then run the same code again.",
    done: now => now.running && now.polarity === -1 && Math.abs(now.rpm) > 20 && now.power * now.rpm < 0,
    end: "Same code, other direction. The motor turns whichever way the current goes through it, and you just sent it through backward."
  },
  {phase: 2, title: "Fix it in code", text: "Leave the wires crossed and press stop. This line flips the motor back.", lines: [L.flip], after: L.get},
  {
    phase: 2, title: "Run it again", text: "INIT, then play.",
    done: now => now.running && now.reversed && Math.abs(now.rpm) > 20 && now.rpm * now.polarity * now.power < 0,
    end: "Flipped twice, so it's back to normal. On a real robot, match the wire colors and flip it in code. You'll need this on a drivetrain, where one side's motors face the other way."
  },
  // ---- drive ----
  {phase: 3, title: "Let the driver control it", text: "Press stop. We only want it to spin when A is pressed.", lines: [L.pressed], before: L.power, wrap: true},
  {
    phase: 3, title: "Press A", text: "Run it. Press A on the gamepad, then let go.",
    done: (now, seen) => {
      if (now.running && now.pad.a && now.power) seen.a = true;
      return now.running && seen.a && !now.pad.a && now.power !== 0 && Math.abs(now.rpm) > 20;
    },
    end: "You let go and it's still spinning. Nothing in the code tells it to stop, so it keeps the last power it was given."
  },
  {phase: 3, title: "Make it stop", text: "Press stop. What should happen when A isn't pressed?", lines: [L.otherwise, L.stop], after: L.pressed, block: true},
  {
    phase: 3, title: "Try A again", text: "Run it, hold A, then let go.",
    done: (now, seen) => {
      if (now.running && now.pad.a && Math.abs(now.rpm) > 20) seen.a = true;
      return now.running && seen.a && !now.pad.a && now.power === 0;
    },
    end: "Now it stops. Try changing that 0 to -0.5. What does it do when you aren't holding A?"
  },
  {phase: 3, title: "Use the joystick", text: "Press stop. A button is all or nothing, but a stick gives you every number in between. The loop is empty again for this one.", lines: [L.stick, L.drive], after: L.loop, clear: true},
  {
    phase: 3, title: "Drive it", text: "Run it. Push the left stick up, then down.",
    done: (now, seen) => {
      if (now.running && now.pad.left_stick_y < -0.2 && now.power) seen.up = true;
      if (now.running && now.pad.left_stick_y > 0.2 && now.power) seen.down = true;
      return !!(seen.up && seen.down);
    },
    end: "That's how a driver controls every motor on our robot."
  },
  {phase: 3, title: "Play around", text: "It's all yours. Make A, B and Y run at different speeds, try <code>setZeroPowerBehavior</code> with BRAKE and FLOAT, or move the plug to port 2 and work out why it stops. When you're ready, <a href=\"servo.html\">servos</a> are next."}
];

const rpm = it => it ? it.state.vel / TPR * 60 : 0;
export default {
  name: "Motors", file: "Motors.java", type: "DcMotor", varName: M, saved: "fbnf-motors", kind: "motor",
  skeleton: skeleton("Motors", "Motor", "DcMotor"), given: given("Motors", "Motor"), lines: L, steps,
  config: {motor: {0: "frontMotor"}},
  kit: [["motor", [46, 47]]],                                // what the page had before the parts bin
  now(world, w, session) {
    const m = world.simMotor(session, 0);
    return {rpm: rpm(w.item), port: w.plug, polarity: w.item?.polarity() ?? 0, power: m?.power || 0, reversed: m?.dir === -1};
  },
  readout: world => world.main("motor") ? `${Math.round(rpm(world.main("motor"))) || 0} RPM` : "",
  // what the Driver Station says while it runs
  status(world, w, session) {
    const m = world.simMotor(session, 0), polarity = w.item?.polarity() ?? 0;
    if (!m?.power) return "Running. The motor's power is 0.";
    if (!w.item) return "The code is running, but there's no motor on the mat.";
    if (w.plug === null) return "The code is running, but nothing is plugged into the hub.";
    if (!w.red && !w.black) return "The code is running, but the motor's wires aren't connected.";
    if (!polarity) return "Only one wire is connected. The current needs both, one to go in and one to come back.";
    if (w.plug !== 0) return `The code is powering port 0, but the motor is plugged into port ${w.plug}.`;
    return "Running.";
  },
  // the same wiring, for people using a keyboard
  selects: [
    {label: "Hub plug", options: ports(4), get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)},
    {label: "Motor wires", options: [[0, "not connected"], [1, "red to red"], [-1, "crossed"]], get: w => w.item?.polarity() ?? 0, set(v, connect) {
      connect("red", null);
      connect("black", null);
      if (+v) { connect("red", +v > 0 ? "red" : "black"); connect("black", +v > 0 ? "black" : "red"); }
    }}
  ]
};
