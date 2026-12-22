// The servo guide.
// What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, skeleton, given, wait, loop, pressed, otherwise, plugBattery, take, ports} from "./common.js";

const S = "myServo";
const MINE = "The servo you named at the top.";
const GO = "Tells the servo where to turn to, from 0 to 1.";
const spot = text => {
  const n = +text;
  if (n < 0 || n > 1) return `A servo only goes from 0 to 1, so this is treated as ${n < 0 ? 0 : 1}.`;
  return n === 0 ? "One end of its range." : n === 1 ? "The other end of its range." : n === 0.5 ? "Halfway between the two ends." : `${Math.round(n * 100)}% of the way from one end to the other.`;
};
const to = n => line([S, MINE], [".setPosition(", GO], [n, spot, NUMBER], [");", ""]);

const L = {
  wait, loop, pressed, otherwise,
  declare: line(["Servo ", "The type. It tells Java that this is a servo."], [S, "The name you picked. You'll use it whenever you want this servo to move.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${S} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub, like motors and sensors."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["Servo.class, ", "The type of thing to look for: a servo."], ['"servo"', "The name to look for. We already set up servo port 0 with this name."], [");", ""]),
  start: to("0"),
  move: to("1"),
  lastA: line(["boolean ", "The type. A boolean is either true or false."], ["lastA = ", "The name. It remembers whether A was down the last time through the loop."], ["false", "Nobody has pressed it yet."], [END, ""]),
  toggle: line(["boolean ", "The type. A boolean is either true or false."], ["toggle = ", "The name. It remembers whether the servo should be open."], ["false", "It starts out closed."], [END, ""]),
  once: line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["gamepad1.a", "True while A is held down."], [" && ", "Means and. Both sides have to be true."], ["!lastA", "The ! means not, so this is true if A was not down last time."], [") {", ""]),
  flip: line(["toggle = ", "Changes toggle to whatever comes after the =."], ["!toggle", "The opposite of what it is now. True becomes false, and false becomes true."], [END, ""]),
  save: line(["lastA = ", "Changes lastA to whatever comes after the =."], ["gamepad1.a", "Whether A is down right now. The next time through the loop, this is the old value."], [END, ""]),
  open: line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["toggle", "True after one press, false after the next."], [") {", ""]),
  // the same lines, for a continuous servo
  crDeclare: line(["CRServo ", "The type. A CRServo is a servo that spins all the way around, like a motor."], [S, "The name you picked.", NAME], [END, ""]),
  crGet: line([`${S} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list."], ["CRServo.class, ", "The type of thing to look for: a continuous servo."], ['"servo"', "The name to look for, the same servo port as before."], [");", ""]),
  spin: line([S, MINE], [".setPower(", "How fast to spin. 1 is full speed, -1 is full speed the other way, and 0 stops it."], ["1", "Full speed.", NUMBER], [");", ""]),
  halt: line([S, MINE], [".setPower(", "How fast to spin. 1 is full speed, -1 is full speed the other way, and 0 stops it."], ["0", "Stopped.", NUMBER], [");", ""])
};

const there = now => now.running && now.mode === "S" && Math.abs(now.pos - now.target) < 0.02;
// counts how long it has been spinning at full speed
const spun = (now, seen, also = true) => {
  seen.spin = also && now.mode === "C" && Math.abs(now.speed) > 0.9 ? (seen.spin || 0) + 1 : 0;
  return seen.spin > 45;
};
const steps = [
  // ---- wire ----
  plugBattery,
  take("servo", "Get a servo", "Drag the servo onto the mat. A motor keeps spinning, but a servo turns to one spot and stays there.", [-104, 34]),
  {
    phase: 0, title: "Plug in the servo", text: "Drag its plug into servo port 0. The servo ports are along the bottom of the hub.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's servo port ${now.port}. Move it left to port 0.`
  },
  // ---- code ----
  {phase: 1, title: "Tell the code there's a servo", text: "Your code doesn't know about the servo yet, so make a variable for it. Type this on the empty line:", lines: [L.declare], after: /^publicclassServos/},
  {phase: 1, title: "Find it on the robot", text: "So far it's only a name. This line connects it to the real servo in port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Give it a starting spot", text: "A motor gets a power. A servo gets a position to turn to, and this one runs as soon as you press INIT.", lines: [L.start], after: L.get},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.start},
  {phase: 1, title: "Keep it running", text: "When a program runs out of lines, it ends. A <code>while</code> loop keeps it going until someone presses stop.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Move the servo", text: "Once it's running, send it to the other end.", lines: [L.move], after: L.loop},
  // ---- run ----
  {
    phase: 2, title: "Run it", text: "Press INIT and watch it go to 0. Then press play.",
    done: now => there(now) && now.target > 0.05,
    end: "It turned to the spot you gave it and stopped there by itself. A motor would have kept spinning."
  },
  {
    phase: 2, title: "Try another spot", text: "Press stop. Change the number inside the loop to 0.5, then run it again.",
    done: now => there(now) && now.target > 0.05 && now.target < 0.95,
    end: "Any number from 0 to 1 works. On a real robot, you try a few until the claw or the arm ends up where you want it."
  },
  // ---- drive ----
  {phase: 3, title: "Let the driver move it", text: "Press stop. We only want it to move when A is pressed.", lines: [L.pressed], before: L.move, within: L.loop, wrap: true},
  {
    phase: 3, title: "Press A", text: "Run it. Press A on the gamepad, then let go.",
    done: (now, seen) => {
      if (now.running && now.pad.a && now.target > 0.05) seen.a = true;
      return there(now) && seen.a && !now.pad.a && now.target > 0.05;
    },
    end: "You let go and it stayed there. A servo holds the last position it was given."
  },
  {phase: 3, title: "Bring it back", text: "Press stop. When A isn't pressed, it should go back to 0.", lines: [L.otherwise, L.start], after: L.pressed, block: true},
  {
    phase: 3, title: "Hold A", text: "Run it. Hold A, then let go.",
    done: (now, seen) => {
      if (there(now) && now.pad.a && now.target > 0.05) seen.a = true;
      return there(now) && seen.a && !now.pad.a && now.target < 0.05;
    },
    end: "Now it only stays open while you hold the button."
  },
  {phase: 3, title: "Remember the button", text: "Press stop. Next we'll make one press open it and another press close it. The code has to remember two things:", lines: [L.lastA, L.toggle], after: L.wait},
  {phase: 3, title: "Count each press once", text: "The loop runs many times during one press, and we only want the first one. The loop is empty again for this.", lines: [L.once, L.flip], after: L.loop, clear: true},
  {phase: 3, title: "Save it for next time", text: "This goes after the if, so it runs every time through the loop.", lines: [L.save], after: L.once, block: true},
  {phase: 3, title: "Open it", text: "If toggle is true, the servo opens.", lines: [L.open, L.move], after: L.save},
  {phase: 3, title: "Close it", text: "If it's false, the servo closes.", lines: [L.otherwise, L.start], after: L.open, block: true},
  {
    phase: 3, title: "Press A twice", text: "Run it. Press A once, let go, then press it again.",
    done: (now, seen) => {
      if (there(now) && !now.pad.a && now.target > 0.05) seen.open = true;
      return there(now) && seen.open && !now.pad.a && now.target < 0.05;
    },
    end: "One button, two positions. That's how you'd open and close a claw."
  },
  // ---- spin: continuous mode ----
  {...take("programmer", "Get the programmer", "Press stop. goBILDA's dual mode servo can also spin all the way around, like a motor. You switch it with a servo programmer. Drag one onto the mat.", [-48, 64]), phase: 4},
  {
    phase: 4, title: "Plug it into the programmer",
    text: "Move the servo's plug onto the programmer's right pins.",
    part: "plug", id: "prog", done: now => now.port === "prog"
  },
  {
    phase: 4, title: "Test it", view: "programmer", text: "Press S twice. When the S light blinks slowly, it's in the 3 point test. Then press L and R.",
    done: (now, seen) => {
      if (now.test === 2 && now.signal === 0) seen.l = true;
      if (now.test === 2 && now.signal === 1) seen.r = true;
      return seen.l && seen.r && now.mode === "S" && Math.abs(now.pos - now.signal) < 0.02;
    },
    end: "L and R send it to each end, and P sends it to the middle. That's servo mode."
  },
  {
    phase: 4, title: "Switch it to continuous", view: "programmer", text: "Press S until the light goes out. Then slide the switch to C, and press P. The P light blinks 3 times when it's done.",
    done: now => now.mode === "C",
    oops: now => now.test && now.switch === "C" && "The programmer is still testing. Press S until the light goes out, then press P.",
    end: "It's a continuous servo now. It stays that way, even unplugged, until you program it again with the switch on S."
  },
  {
    phase: 4, title: "Spin it", view: "programmer", text: "Press S twice, then press L. P stops it, and R spins it the other way.",
    done: (now, seen) => spun(now, seen, now.test === 2),
    end: "Same buttons as before, but now L and R are speeds, not positions."
  },
  {
    phase: 4, title: "Back to the hub", text: "Press S until the light goes out. Then plug the servo back into port 0.",
    part: "plug", id: 0, done: now => now.port === 0
  },
  {
    phase: 4, title: "Run your code", text: "Run the same program as before, and press A.",
    done: (now, seen) => {
      if (now.pad.a) seen.pressed = true;
      return spun(now, seen, now.running && seen.pressed);
    },
    end: "<code>setPosition</code> doesn't mean a position anymore. 0.5 is stopped, 1 is full speed, and 0 is full speed the other way."
  },
  {
    phase: 4, title: "Use CRServo", text: "Press stop. FTC has its own type for a continuous servo, called CRServo. Change <code>Servo</code> to <code>CRServo</code> in the two lines at the top.",
    done: now => /\bCRServo\s+\w+\s*;/.test(now.code) && /\.get\s*\(\s*CRServo\s*\.\s*class/.test(now.code),
    end: "Now the code won't run yet. A CRServo doesn't have <code>setPosition</code>, so that's next."
  },
  {
    phase: 4, title: "Give it a power", text: "A CRServo gets a power, like a motor. Change every <code>setPosition</code> to <code>setPower</code>. Keep the numbers.",
    done: now => /\.setPower\s*\(/.test(now.code) && !/\.setPosition\s*\(/.test(now.code),
    end: "Now 1 means full speed and 0 means stopped, the same as a motor."
  },
  {
    phase: 4, title: "Press A", text: "Run it. Press A to start it, and press it again to stop it.",
    done: (now, seen) => {
      if (spun(now, seen, now.running)) seen.went = true;
      return seen.went && now.running && Math.abs(now.speed) < 0.05;
    },
    end: "One press starts it, the next one stops it. That's how you'd run an intake with a servo."
  },
  {phase: 4, title: "Play around", text: "It's all yours. Try <code>setPower(-1)</code>, or <code>setPower(gamepad1.right_trigger)</code>. To get it back to servo mode, use the programmer with the switch on S. When you're ready, the <a href=\"color.html\">color sensor</a> is next."}
];

// The servo's mode and where it is are on the part itself (devices.js), and world.js moves it.
const blank = {mode: "S", pos: 0.3, target: 0.3, speed: 0, signal: null};
export default {
  name: "Servos", file: "Servos.java", type: "Servo", varName: S, saved: "fbnf-servos", kind: "servo",
  phases: ["Wire", "Code", "Run", "Drive", "Spin"],
  skeleton: skeleton("Servos", "Servo", "Servo", "CRServo"), given: given("Servos", "Servo"), lines: L, steps,
  config: {servo: {0: "servo"}},
  kit: [["servo", [-104, 34]], ["programmer", [-48, 64]]],   // what the page had before the parts bin
  now(world, w) {
    const s = w.item?.state || blank, p = world.main("programmer")?.state;
    return {pos: s.pos, target: s.target, mode: s.mode, speed: s.speed, signal: s.signal, port: w.plug, test: p?.test ?? 0, switch: p?.switch ?? "S"};
  },
  readout(world) {
    const s = world.main("servo")?.state;
    return !s ? "" : s.mode === "S" ? `Position ${s.pos.toFixed(2)}` : `Speed ${s.speed.toFixed(2)}`;
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no servo on the mat.";
    if (w.plug === null) return "The code is running, but the servo isn't plugged in.";
    if (w.plug === "prog") return "The code is running, but the servo is plugged into the programmer.";
    if (w.plug !== 0) return `The code is moving servo port 0, but the servo is plugged into port ${w.plug}.`;
    return "Running.";
  },
  selects: [{label: "Servo plug", options: [...ports(6), ["prog", "programmer"]], get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : v === "prog" ? v : +v)}]
};
