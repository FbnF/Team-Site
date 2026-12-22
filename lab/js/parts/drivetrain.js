// The drivetrain guide: build a four-motor mecanum robot from goBILDA parts, however you like, then measure it, work out
// how fast it goes, write the drive code, and drive it. What each field of a step does is explained in guide.js.
import {line, END, wait, loop, plugBattery} from "./common.js";

const MIDDLE = {x: 40, z: -35};                              // where the Control Hub goes, the middle of the robot
const CORNERS = ["frontLeft", "backLeft", "frontRight", "backRight"];   // motor ports 0 to 3
const SAY = {frontLeft: "front left", backLeft: "back left", frontRight: "front right", backRight: "back right"};
const cornerOf = item => (item.body.position.z < MIDDLE.z ? "front" : "back") + (item.body.position.x < MIDDLE.x ? "Left" : "Right");
// seen from above, the rollers on top make an X: front left and back right lean like \, the other two like /
const SLANT = {frontLeft: "left", backRight: "left", frontRight: "right", backLeft: "right"};

const POWER = "Sets how hard the motor runs, from -1 to 1.";
const motorLine = (name, first) => line(["DcMotor ", first ? "The type. It tells Java that this is a motor." : ""], [name, first ? "The name for the front left motor." : ""], [END, first ? "Marks the end of the instruction." : ""]);
const getLine = (name, port, first) => line([`${name} = `, first ? typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.` : ""], ["hardwareMap.get(", first ? "Finds something plugged into the Control Hub, by its type and name." : ""], ["DcMotor.class, ", ""], [`"${name}"`, `Port ${port} is set up with this name.`], [");", ""]);
const setLine = (name, sum, why) => line([name, ""], [".setPower(", POWER], [`(${sum})`, why], [" / denominator", "Scales it down so no wheel is asked for more than 1."], [");", ""]);
const L = {
  wait, loop,
  fl: motorLine("frontLeft", true), bl: motorLine("backLeft"), fr: motorLine("frontRight"), br: motorLine("backRight"),
  getFl: getLine("frontLeft", 0, true), getBl: getLine("backLeft", 1), getFr: getLine("frontRight", 2), getBr: getLine("backRight", 3),
  y: line(["double ", "A number that can have a decimal."], ["y = ", "Forward and back."], ["-gamepad1.left_stick_y", "The left stick, up and down. Controllers count up as negative, so the minus makes up positive."], [END, ""]),
  x: line(["double ", ""], ["x = ", "Sideways, which only mecanum wheels can do."], ["gamepad1.left_stick_x", "The left stick, left and right."], [END, ""]),
  rx: line(["double ", ""], ["rx = ", "Turning."], ["gamepad1.right_stick_x", "The right stick, left and right."], [END, ""]),
  denominator: line(["double ", ""], ["denominator = ", "What to divide every power by."], ["Math.max(", "The bigger of the two numbers inside."], ["Math.abs(y) + Math.abs(x) + Math.abs(rx), 1", "How much is being asked for altogether, or 1 if that's less. Math.abs drops the minus sign."], [")", ""], [END, ""]),
  setFl: setLine("frontLeft", "y + x + rx", "Forward, plus sideways, plus turning. Each wheel adds them up its own way, because of which way its rollers lean."),
  setBl: setLine("backLeft", "y - x + rx", "The back left wheel's rollers lean the other way, so sideways is minus."),
  setFr: setLine("frontRight", "y - x - rx", "On the right side, turning is minus: turning right means the right side goes back."),
  setBr: setLine("backRight", "y + x - rx", "Leans like the front left, so sideways is plus again."),
  flipFl: line(["frontLeft", "The front left motor."], [".setDirection(", "Sets which way the motor turns for a positive power."], ["DcMotor.Direction.REVERSE", "The opposite of the normal direction, which is FORWARD."], [");", ""]),
  flipBl: line(["backLeft", "The back left motor."], [".setDirection(", ""], ["DcMotor.Direction.REVERSE", ""], [");", ""])
};

const skeleton = `package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;

@TeleOp(name = "Mecanum Drive", group = "Drive")
public class Drivetrain extends LinearOpMode {


    @Override
    public void runOpMode() {

    }
}`;
const given = [
  line(["@TeleOp(", "Adds this program to the TeleOp list on the Driver Station."], ['name = "Mecanum Drive", ', "The program's name in that list."], ['group = "Drive"', "Programs with the same group are listed together."], [")", ""]),
  line(["public class Drivetrain ", "Java code goes inside a class. Its name has to match the file, Drivetrain.java."], ["extends LinearOpMode ", "Makes this an FTC program that runs from top to bottom."], ["{", ""]),
  line(["@Override", "Tells Java that the method below replaces one FTC already wrote."]),
  line(["public void runOpMode() ", "The program starts here when someone presses INIT."], ["{", ""])
];

const PER_TURN = 104 * Math.PI, TOP = PER_TURN * 312 / 60;
const moved = (now, seen) => Math.hypot(now.pose.x - seen.from.x, now.pose.z - seen.from.z);
// how far it went to its own right since `seen.from`
const sideways = (now, seen) => {
  const dx = now.pose.x - seen.from.x, dz = now.pose.z - seen.from.z, h = seen.from.h;
  return Math.cos(h) * dx - Math.sin(h) * dz;
};
const turned = (now, seen) => Math.abs(now.pose.h - seen.from.h);
const start = (now, seen) => { seen.from ||= now.pose; return now.running; };
const list = names => names.map(n => SAY[n]).join(", ").replace(/, ([^,]*)$/, " and $1");

const steps = [
  // ---- build ----
  {
    phase: 0, title: "Build a frame",
    uses: ["channel:15", "channel:11"],
    text: "First, build a rectangle. Drag in two long U-channels (15 hole) for the sides, and two short ones (11 hole) to go across. They snap into place. Click one to turn it, or point at it and press R.",
    done: now => now.count.channel >= 4,
    end: "That's a frame. You can add more channel whenever you want."
  },
  {
    phase: 0, title: "Four motors",
    uses: ["drivemotor"],
    text: "Put a motor in each corner, inside the frame. Its shaft is the metal rod that spins, and it should point out through the side. Click a motor to turn it.",
    done: now => now.count.drivemotor >= 4
  },
  {
    phase: 0, title: "Mecanum wheels",
    uses: ["mecanum:left", "mecanum:right"],
    text: "Drop a wheel next to each motor's shaft and it locks on. These are mecanum wheels. The small rollers on them let the robot slide sideways. There are two kinds, left slant and right slant. Use two of each.",
    done: now => now.mounted >= 4,
    oops: now => now.count.mecanum > now.mounted && `${now.count.mecanum - now.mounted} of the wheels aren't on a motor. Drop each one right next to a motor's shaft.`
  },
  {
    phase: 0, title: "Make an X",
    text: "Look down from above. The rollers on top of the four wheels should make an X: front left and back right lean like \\, front right and back left lean like /. If one's wrong, put it back in the bin and use the other kind.",
    done: now => now.mounted >= 4 && !now.wrongSlant.length,
    oops: now => now.wrongSlant.length > 0 && `The ${list(now.wrongSlant)} wheel${now.wrongSlant.length > 1 ? "s lean" : " leans"} the wrong way.`,
    end: "That's the X. Any other way, the robot can still drive and turn, but it can't slide sideways."
  },
  {phase: 0, title: "The Control Hub", uses: ["controlhub"], text: "Drag in the Control Hub. That's the robot's computer. It goes in the middle of the robot, with the battery in front of it.", done: now => now.count.controlhub > 0},
  plugBattery,
  {
    phase: 0, title: "Plug in the motors", view: "robotPorts",
    text: "Drag each motor's plug into the hub: front left in port 0, back left in 1, front right in 2 and back right in 3.",
    done: now => now.ports.length >= 4 && now.ports.every(p => p.ok),
    oops: now => { const p = now.ports.find(p => p.port !== null && !p.ok); return p && `The ${SAY[p.corner]} motor is in port ${p.port}. It goes in port ${CORNERS.indexOf(p.corner)}.`; }
  },
  {
    phase: 0, title: "Measure it",
    text: "A robot has to fit in an 18 inch box at the start of a match. Click <b>Measure</b>, then click the outside of a left wheel and the outside of the right wheel across from it.",
    done: now => now.measured > 10,
    end: "Under 18 inches fits. Measure anything else you want, then click Next."
  },
  {
    phase: 0, title: "How fast will it go?",
    text: `Each turn of a wheel rolls it once around its outside: 104 mm × π = ${Math.round(PER_TURN)} mm.<br>The Yellow Jacket turns 312 times a minute, which is 5.2 times a second.<br>So the top speed forward is ${Math.round(PER_TURN)} × 5.2 = ${Math.round(TOP)} mm a second, about ${(TOP / 304.8).toFixed(1)} feet. A real robot is a bit slower, and slower still sideways.`
  },
  // ---- code ----
  {phase: 1, title: "Name the four motors", text: "Your code needs a variable for each motor, one for each corner. Type these on the empty lines:", lines: [L.fl, L.bl, L.fr, L.br], after: /^publicclassDrivetrain/},
  {phase: 1, title: "Find them on the robot", text: "These lines connect each name to the real motor in ports 0 to 3.", lines: [L.getFl, L.getBl, L.getFr, L.getBr], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.getBr},
  {phase: 1, title: "Keep it running", text: "A loop reads the sticks over and over.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Read the sticks", text: "Forward and sideways come from the left stick, turning from the right one.", lines: [L.y, L.x, L.rx], after: L.loop},
  {phase: 1, title: "Keep it in range", text: "A motor's power only goes up to 1. When the sticks ask for more than that, this scales every wheel down the same amount.", lines: [L.denominator], after: L.rx},
  {phase: 1, title: "Power each wheel", text: "Each wheel gets its own mix of forward, sideways and turning.", lines: [L.setFl, L.setBl, L.setFr, L.setBr], after: L.denominator},
  // ---- run ----
  {
    phase: 2, title: "Drive it forward",
    text: "Press INIT, then play. Push the left stick up. With a mouse, use the keys: W A S D are the left stick and the arrow keys the right one. A real controller plugged into the computer works too.",
    done: (now, seen) => start(now, seen) && now.pad.left_stick_y < -0.5 && turned(now, seen) > 1.5,
    end: "It spins! The left motors are turned around compared to the right ones, so the same power rolls them backward. Click Next to fix it."
  },
  {phase: 2, title: "Turn the left motors around in code", text: "Press stop. These go after the hardwareMap lines.", lines: [L.flipFl, L.flipBl], after: L.getBr},
  {
    phase: 2, title: "Try again", text: "Press INIT, then play, and push the left stick up.",
    done: (now, seen) => start(now, seen) && moved(now, seen) > 500 && turned(now, seen) < 0.3,
    end: "Straight ahead. Every FTC drivetrain reverses one side, for the same reason."
  },
  {
    phase: 2, title: "Slide sideways", text: "Push the left stick to the right (D on the keyboard).",
    done: (now, seen) => start(now, seen) && sideways(now, seen) > 400 && turned(now, seen) < 0.3,
    end: "Sideways without turning. Each wheel pushes at 45 degrees, and the pushes forward and back cancel out."
  },
  // ---- drive ----
  {
    phase: 3, title: "Turn in place", text: "Push the right stick left or right (the arrow keys).",
    done: (now, seen) => start(now, seen) && turned(now, seen) > Math.PI && moved(now, seen) < 150,
    end: "Spinning on the spot."
  },
  {phase: 3, title: "Drive around", text: "The field is 12 feet across. Try going forward and sideways at once, or sliding while you turn."}
];

export default {
  name: "Drivetrain", file: "Drivetrain.java", type: "DcMotor", varName: "frontLeft", saved: "fbnf-drivetrain-4", kind: "drivemotor", robot: true,
  phases: ["Build", "Code", "Run", "Drive"],
  skeleton, given, lines: L, steps,
  config: {motor: {0: "frontLeft", 1: "backLeft", 2: "frontRight", 3: "backRight"}},
  now(world) {
    const count = {};
    for (const i of world.all()) { const k = i.kind.split(":")[0]; count[k] = (count[k] || 0) + 1; }
    const wheels = world.of("mecanum").filter(w => w.on);
    const ports = world.of("drivemotor").map(m => {
      const corner = cornerOf(m), s = world.spot(m), port = /^m\d$/.test(s || "") ? +s[1] : null;
      return {corner, port, ok: port === CORNERS.indexOf(corner)};
    });
    return {count, mounted: wheels.length, wrongSlant: wheels.filter(w => w.slant !== SLANT[cornerOf(w)]).map(cornerOf), ports};
  },
  readout(world) {
    return world.of("drivemotor").length ? `${Math.round((world.speed || 0) / 25.4)} in/s` : "";
  },
  status(world, w, session) {
    if (![0, 1, 2, 3].some(n => world.simMotor(session, n)?.power)) return "Running. Push the sticks.";
    if (!world.all().some(i => i.wheel && i.on)) return "The motors are turning, but there are no wheels on them.";
    if (world.all().filter(i => i.wheel).length < 3) return "The motors are turning, but the robot is sitting on its frame. It needs at least three wheels.";
    return "Running.";
  },
  selects: []
};
