// The shooter guide: put a wheel on a 6000 RPM motor, give the ball something to squeeze against, and shoot it. The page
// works out the wheel's edge speed and the ball's speed. Direct drive only for now. The fields are explained in guide.js.
import {line, END, NUMBER, NAME, wait, loop, plugBattery, take, ports} from "./common.js";
import {MOTOR, rim} from "../shooter.js";

const S = "shooter";
const MINE = "The motor you named at the top.";
const rpmOf = ticks => ticks / MOTOR.tpr * 60;
const amount = text => {
  const n = +text;
  if (!n) return "Zero, so it stops.";
  const rpm = Math.round(rpmOf(Math.abs(n)));
  if (rpm > MOTOR.rpm) return `That's ${rpm} RPM. This motor can't go past ${MOTOR.rpm}.`;
  return `In encoder ticks a second. This motor has ${MOTOR.tpr} ticks a turn, so this is ${rpm} RPM${n < 0 ? ", backward" : ""}.`;
};
const SPEED = "Sets how fast the motor turns. The hub gives it more or less power to stay at that speed.";
const button = b => line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], [`gamepad1.${b}`, `True while ${b.toUpperCase()} is held down.`], [") {", ""]);
const L = {
  wait, loop,
  declare: line(["DcMotorEx ", "The type. It's a motor that can also be told how fast to turn."], [S, "The name for the motor that spins the wheel.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${S} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["DcMotorEx.class, ", "The type of thing to look for."], [`"${S}"`, "The name to look for. Motor port 0 is set up with this name."], [");", ""]),
  ifA: button("a"),
  go: line([S, MINE], [".setVelocity(", SPEED], ["1400", amount, NUMBER], [");", ""]),
  ifB: button("b"),
  stop: line([S, MINE], [".setVelocity(", SPEED], ["0", amount, /0(\.0)?/], [");", ""])
};

const skeleton = `package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorEx;

@TeleOp(name = "Shooter", group = "Shooter")
public class Shooter extends LinearOpMode {


    @Override
    public void runOpMode() {

    }
}`;
const given = [
  line(["@TeleOp(", "Adds this program to the TeleOp list on the Driver Station."], ['name = "Shooter", ', "The program's name in that list."], ['group = "Shooter"', "Programs with the same group are listed together."], [")", ""]),
  line(["public class Shooter ", "Java code goes inside a class. Its name has to match the file, Shooter.java."], ["extends LinearOpMode ", "Makes this an FTC program that runs from top to bottom."], ["{", ""]),
  line(["@Override", "Tells Java that the method below replaces one FTC already wrote."]),
  line(["public void runOpMode() ", "The program starts here when someone presses INIT."], ["{", ""])
];

const missed = now => now.running && (now.missed === "loose" ? "The wheel knocked it away. Put a block on the other side of the ball, close enough to squeeze it."
  : now.missed === "cancel" && "Both wheels turn the same way, so the ball just spins between them. Reverse one of the motors.");
// a new shot since this step started watching
let from = 0;
const shotNow = (now, seen) => { from = seen.from ??= now.shots; return now.shots > from; };
const steps = [
  // ---- build ----
  plugBattery,
  take("flymotor", "Get a fast motor", "Drag the fast motor onto the mat. It spins 100 times every second. It's on a stand with its shaft pointing down. The shaft is the metal rod that spins.", [-120, -35]),
  {
    phase: 0, title: "Put a wheel on it", uses: ["hogback"], onto: "hogback",
    text: "Drag the wheel under the motor and drop it on the yellow circle, so it goes on the shaft. Every time the motor turns once, the wheel turns once too. That's called direct drive.",
    done: now => now.wheelOn,
    end: "It's on the shaft. When the motor spins, the wheel spins.",
    oops: now => now.wheels && "Almost. Pick up the wheel and drop its middle right on the yellow circle, under the motor."
  },
  {
    phase: 0, title: "Plug in the motor", text: "Drag the motor's plug into motor port 0, on the left side of the hub.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's port ${now.port}. Move it to port 0.`
  },
  {
    phase: 0, title: "Give the ball something to squeeze against", uses: ["tallblock"],
    text: "Drag a tall wood block next to the wheel. The ball has to get squeezed between them, so leave a gap that's a bit smaller than the ball. You can move it any time.",
    done: now => now.walls > 0,
    end: "That works. Where you put the block decides which way the ball goes."
  },
  take("ball", "Get a ball", "Drag the foam ball onto the mat. Keep it away from the wheel for now.", [-20, 66]),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a motor", text: "Make a variable for the motor. This kind is called <code>DcMotorEx</code>, and you can tell it exactly how fast to spin. Type this on the empty line:", lines: [L.declare], after: /^publicclassShooter/},
  {phase: 1, title: "Find it on the robot", text: "So far it's only a name. This line connects it to the real motor in port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits until someone presses play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "The loop checks the buttons again and again, until someone presses stop.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "A spins it up", text: "If you press A, the motor starts. <code>setPower</code> only says how hard to push. <code>setVelocity</code> says how fast to spin, so every shot can be the same.", lines: [L.ifA, L.go], after: L.loop},
  {phase: 1, title: "B stops it", text: "If you press B, the motor stops. A speed of 0 means stopped.", lines: [L.ifB, L.stop], after: L.ifA, block: true},
  // ---- run ----
  {
    phase: 2, title: "Spin it up", text: "Press INIT, then play. Press A and wait for the number in the corner to stop climbing.",
    done: now => now.running && now.target > 0 && now.rpm > 300 && Math.abs(now.rpm - now.target) < now.target * 0.03,
    end: "The corner also shows how fast the edge of the wheel is moving. The edge is the part that touches the ball, so that's the speed that matters."
  },
  {
    phase: 2, title: "Shoot", text: "With the wheel spinning, drag the ball into the gap between the wheel and the block, and let go.",
    done: shotNow, oops: missed,
    end: "The ball left at half the speed of the wheel's edge, because the wheel pushed one side and the block just stood there. The wheel slowed down too, because it gave some of its speed to the ball."
  },
  {
    phase: 2, title: "Make it heavier", uses: ["flywheel"], onto: "flywheel",
    text: "Press stop. Drag the steel flywheel onto the middle of the wheel. It's heavy, and it's harder to slow down something heavy. Run it, press A, wait until it stops speeding up, and shoot again.",
    done: (now, seen) => { const shot = shotNow(now, seen); return shot && now.heavy; },
    oops: missed,
    end: "The wheel slowed down less this time, so the next ball would go almost as fast. But it also takes longer to get up to speed."
  },
  {
    phase: 2, title: "Hit 10 m/s", text: "Now pick the speed. The ball gets half the edge speed, so what does the edge need? Change 1400 until a shot leaves at 10 m/s, give or take 0.5. Press A and let it get up to speed before each shot.",
    done: (now, seen) => { const shot = shotNow(now, seen); return shot && Math.abs(now.speed - 10) <= 0.5; },
    oops: (now) => missed(now) || (now.running && now.shots > from && Math.abs(now.speed - 10) > 0.5 && `That one left at ${now.speed.toFixed(1)} m/s. The ball gets half the edge speed. Press stop, change the number, and try again.`),
    end: "Double the number and the ball goes twice as fast. This page leaves out the ball slipping and squishing, so a real one comes out slower. Measure yours."
  },
  {phase: 2, title: "Play around", text: "It's yours. Try a second motor and wheel instead of the block. Motor port 1 is named <code>shooter2</code>, and one of the two has to be reversed. When you're ready, the <a href=\"drivetrain.html\">drivetrain</a> is next."}
];

const rpm = it => it ? Math.abs(it.state.vel) / it.tpr * 60 : 0;
export default {
  name: "Shooter", file: "Shooter.java", type: "DcMotorEx", varName: S, saved: "fbnf-shooter", kind: "flymotor",
  phases: ["Build", "Code", "Run"],
  skeleton, given, lines: L, steps,
  config: {motor: {0: S, 1: "shooter2"}},
  now(world, w, session) {
    const wheels = world.of("hogback"), m = world.simMotor(session, 0), shot = world.shot;
    return {
      rpm: rpm(w.item), port: w.plug, target: rpmOf(Math.abs(m?.velTarget || 0)),
      wheels: wheels.length, wheelOn: wheels.some(x => x.on),
      walls: world.of("tallblock").length + world.of("block").length + world.of("beam").length + Math.max(0, wheels.length - 1),
      shots: shot?.n || 0, speed: shot?.speed || 0, heavy: !!shot?.heavy, missed: world.missed
    };
  },
  readout(world) {
    const m = world.main("flymotor"), shot = world.shot;
    if (!m) return "";
    const out = [`${Math.round(rpm(m))} RPM`];
    if (world.wheelOn(m)) out.push(`Wheel edge ${rim(rpm(m)).toFixed(1)} m/s`);
    if (shot) out.push(`Last ball ${shot.speed.toFixed(1)} m/s`, `Wheel ${Math.round(shot.before)} to ${Math.round(shot.after)} RPM`);
    return out.join("\n");
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no motor on the mat.";
    if (w.plug === null) return "The code is running, but the motor isn't plugged in.";
    if (w.plug > 1) return `The code is running motor port 0, but the motor is plugged into port ${w.plug}.`;
    return "Running.";
  },
  selects: [{label: "Motor plug", options: ports(4), get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
