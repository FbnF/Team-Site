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
  take("flymotor", "Get a fast motor", "This Yellow Jacket turns 6000 times a minute, because it has no gears slowing it down. It's on a stand with its shaft pointing down.", [-120, -35]),
  {
    phase: 0, title: "Put a wheel on it", text: "Drag a Hogback wheel out of the bin and drop it right under the motor. It goes on the shaft. That's called direct drive: one turn of the motor is one turn of the wheel.",
    done: now => now.wheelOn,
    oops: now => now.wheels && "Drop the middle of the wheel right under the motor."
  },
  {
    phase: 0, title: "Plug in the motor", text: "Drag its plug into motor port 0.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's port ${now.port}. Move it to port 0.`
  },
  {
    phase: 0, title: "Give the ball something to squeeze against", text: "Get a tall wood block. Leave a gap between it and the wheel that's a bit smaller than the ball. Where you put it decides which way the ball goes. You can move it any time.",
    done: now => now.walls > 0
  },
  take("ball", "Get a ball", "A foam ball. Keep it away from the wheel for now.", [-20, 66]),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a motor", text: "DcMotorEx is a motor you can give a speed. Type this on the empty line:", lines: [L.declare], after: /^publicclassShooter/},
  {phase: 1, title: "Find it on the robot", text: "This connects the name to the motor on port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this waits for play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "A loop, so it keeps checking the buttons.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "A spins it up", text: "setPower only says how hard to push. setVelocity says how fast to go, so every shot can be the same.", lines: [L.ifA, L.go], after: L.loop},
  {phase: 1, title: "B stops it", text: "Zero ticks a second.", lines: [L.ifB, L.stop], after: L.ifA, block: true},
  // ---- run ----
  {
    phase: 2, title: "Spin it up", text: "Press INIT, then play. Press A and wait for the number in the corner to stop climbing.",
    done: now => now.running && now.target > 0 && now.rpm > 300 && Math.abs(now.rpm - now.target) < now.target * 0.03,
    end: "The page works out the edge speed for you. It's how far the edge of the wheel travels in a second: 3.14 x 0.096 m x turns a second."
  },
  {
    phase: 2, title: "Shoot", text: "With the wheel spinning, drag the ball into the gap between the wheel and the block, and let go.",
    done: shotNow, oops: missed,
    end: "The ball left at half the speed of the wheel's edge, because the block side wasn't moving. The wheel also slowed down. The ball's speed came out of the wheel."
  },
  {
    phase: 2, title: "Make it heavier", text: "Press stop. Bolt the steel flywheel on by dropping it on the middle of the wheel. Run it, press A, let it get up to speed, and shoot again.",
    done: (now, seen) => { const shot = shotNow(now, seen); return shot && now.heavy; },
    oops: missed,
    end: "It lost less speed this time, so the next ball would go almost as fast. It also took longer to get up to speed. That's the trade."
  },
  {
    phase: 2, title: "Hit 10 m/s", text: "Now pick the speed. The ball gets half the edge speed, so what does the edge need? Change 1400 until a shot leaves at 10 m/s, give or take 0.5. Press A and let it get up to speed before each shot.",
    done: (now, seen) => { const shot = shotNow(now, seen); return shot && Math.abs(now.speed - 10) <= 0.5; },
    oops: (now) => missed(now) || (now.running && now.shots > from && Math.abs(now.speed - 10) > 0.5 && `That one left at ${now.speed.toFixed(1)} m/s. The ball gets half the edge speed. Press stop, change the number, and try again.`),
    end: "Double the number and the ball goes twice as fast. This page leaves out the ball slipping and squishing, so a real one comes out slower. Measure yours."
  },
  {phase: 2, title: "Play around", text: "It's yours. Try a second motor and wheel instead of the block. Motor port 1 is named <code>shooter2</code>, and one of the two has to be reversed."}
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
