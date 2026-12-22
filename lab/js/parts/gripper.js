// The gripper guide: build a claw on the mat from a servo, a servo hub and flat beams, any way you like, then find the
// numbers that open it and close it on a block. What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, wait, loop, plugBattery, take, ports} from "./common.js";

const C = "claw";
const GO = "Tells the servo where to turn to, from 0 to 1.";
const to = (n, why) => line([C, "The servo you named at the top."], [".setPosition(", GO], [n, why, NUMBER], [");", ""]);
const button = b => line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], [`gamepad1.${b}`, `True while ${b.toUpperCase()} is held down.`], [") {", ""]);
const L = {
  wait, loop,
  declare: line(["Servo ", "The type. It tells Java that this is a servo."], [C, "The name for the servo that moves the claw.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${C} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will control.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["Servo.class, ", "The type of thing to look for: a servo."], [`"${C}"`, "The name to look for. Servo port 0 is set up with this name."], [");", ""]),
  ifA: button("a"),
  open: to("0", "One end. You'll change it once you see which way your claw goes."),
  ifB: button("b"),
  close: to("1", "The other end, for now.")
};

const skeleton = `package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.Servo;

@TeleOp(name = "Gripper", group = "Claw")
public class Gripper extends LinearOpMode {


    @Override
    public void runOpMode() {

    }
}`;
const given = [
  line(["@TeleOp(", "Adds this program to the TeleOp list on the Driver Station."], ['name = "Gripper", ', "The program's name in that list."], ['group = "Claw"', "Programs with the same group are listed together."], [")", ""]),
  line(["public class Gripper ", "Java code goes inside a class. Its name has to match the file, Gripper.java."], ["extends LinearOpMode ", "Makes this an FTC program that runs from top to bottom."], ["{", ""]),
  line(["@Override", "Tells Java that the method below replaces one FTC already wrote."]),
  line(["public void runOpMode() ", "The program starts here when someone presses INIT."], ["{", ""])
];

// the servo got where it was sent, without anything in the way
const there = now => now.running && Math.abs(now.pos - now.target) < 0.02;
const steps = [
  // ---- build ----
  plugBattery,
  take("servo", "Get a servo", "Drag a servo onto the mat. A servo turns to one spot and stays there. This one is going to open and close your claw.", [-104, 34]),
  {
    phase: 0, title: "Put a servo hub on it", uses: ["servohub"], onto: "servohub",
    text: "Drag the servo hub onto the servo and drop it on the yellow circle. That's the part of the servo that turns. The hub is a small round plate with holes in it, so you can bolt things to it.",
    done: now => now.hubOn,
    end: "It's on. When the servo turns, the hub turns with it.",
    oops: now => now.hubs && "Almost. Pick up the hub and drop it right on the yellow circle, on top of the servo."
  },
  {
    phase: 0, title: "Bolt on a finger", uses: ["beam:9"], onto: "beam",
    text: "Drag a flat beam to the hub, so one of its holes is on the yellow circle. It bolts on, and now you have a finger. Click the beam to turn it.",
    done: now => now.moving > 0,
    end: "That's your first finger. It turns when the servo turns. Click it to point it a different way.",
    oops: now => now.beams && "Almost. Pick up the beam and drop it so one of its holes is on the yellow circle."
  },
  {
    phase: 0, title: "Give it something to squeeze against", uses: ["beam:9", "beam:13"],
    text: "One finger can't grab anything by itself. Put another beam on the mat where the first one can swing into it. This one doesn't move. It stands on its own post, like it's bolted to the robot.",
    done: now => now.beams >= 2,
    end: "Now your claw has two sides. You can still drag this beam or click it to turn it."
  },
  {
    phase: 0, title: "Plug in the servo", text: "Drag the servo's plug into servo port 0. The servo ports are along the bottom of the Control Hub.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's servo port ${now.port}. Move it left to port 0.`
  },
  take("tallblock", "Get something to grab", "Drag the tall wood block onto the mat. This is what your claw is going to grab. Leave it off to the side for now.", [-60, 80]),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a servo", text: "Your code doesn't know about the servo yet, so make a variable for it. Type this on the empty line:", lines: [L.declare], after: /^publicclassGripper/},
  {phase: 1, title: "Find it on the robot", text: "So far it's only a name. This line connects it to the real servo in port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits until someone presses play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "The loop checks the buttons again and again, until someone presses stop.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "A opens it", text: "If you're holding A, the servo turns all the way to one end.", lines: [L.ifA, L.open], after: L.loop},
  {phase: 1, title: "B closes it", text: "If you're holding B, it turns to the other end.", lines: [L.ifB, L.close], after: L.ifA, block: true},
  // ---- run ----
  {
    phase: 2, title: "See which way it goes", text: "Press INIT, then play. Hold A, then hold B, and watch the finger swing.",
    done: (now, seen) => {
      if (now.running && now.pad.a) seen.a = true;
      if (now.running && now.pad.b) seen.b = true;
      return seen.a && seen.b && !now.pad.b;
    },
    end: "Going from 0 to 1 is most of the way around a circle, so the finger swings a long way. It stops if it hits something."
  },
  {
    phase: 2, title: "Open it", text: "Press stop. Change the number under A so the claw opens enough for the block to fit. It can be anything from 0 to 1, like 0.4. Run it and hold A to see. It'll take a few tries.",
    done: (now, seen) => {
      if (now.running && now.pad.a) seen.a = true;
      return seen.a && there(now) && !now.pushing && now.grip.moving === 0;
    },
    end: "That's your open number. It depends on how you built your claw, so everyone's is different. You find it by trying."
  },
  {
    phase: 2, title: "Close it on the block", text: "Drag the tall block between the fingers. Then run it and hold B. If B opens the claw instead, swap the two numbers.",
    done: now => now.grip.held,
    oops: now => now.running && now.grip.touching === 1 && !now.grip.held && "Only one finger is touching the block. Move it so it's between both fingers.",
    end: "The finger stopped at the block, but the servo is still trying to get to its number. That push is what holds the block."
  },
  {
    phase: 2, title: "Don't squeeze too hard", text: "The numbers in the corner show where the finger stopped, and where the servo is still trying to go. If those are far apart, a real servo pushes too hard and gets hot. Change B's number so it's only a little past where the finger stopped. Run it and hold B.",
    done: now => now.grip.held && Math.abs(now.target - now.pos) < 0.06,
    end: "It still holds the block, but it isn't pushing so hard. Teams do the same thing on a real robot: try a number, watch, change it."
  },
  {phase: 2, title: "Play around", text: "It's yours. Try a longer beam, turn the fingers, put a second servo on the other side, or use the toggle from the <a href=\"servo.html\">servo guide</a> so one button opens and closes it. When you're ready, the <a href=\"shooter.html\">shooter</a> is next."}
];

const blank = {pos: 0.3, target: 0.3, pushing: false};
export default {
  name: "Gripper", file: "Gripper.java", type: "Servo", varName: C, saved: "fbnf-gripper", kind: "servo",
  phases: ["Build", "Code", "Run"],
  skeleton, given, lines: L, steps,
  config: {servo: {0: C}},
  now(world, w) {
    const s = w.item?.state || blank, hubs = world.all().filter(i => i.hub), beams = world.of("beam");
    return {
      pos: s.pos, target: s.target, pushing: !!s.pushing, port: w.plug,
      hubs: hubs.length, hubOn: hubs.some(h => h.on), beams: beams.length, moving: beams.filter(b => world.servoOf(b)).length,
      grip: world.grip()
    };
  },
  readout(world) {
    const s = world.main("servo")?.state;
    if (!s) return "";
    return s.pushing ? `Stopped at ${s.pos.toFixed(2)}, pushing toward ${s.target.toFixed(2)}` : `Position ${s.pos.toFixed(2)}`;
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no servo on the mat.";
    if (w.plug === null) return "The code is running, but the servo isn't plugged in.";
    if (w.plug !== 0) return `The code is moving servo port 0, but the servo is plugged into port ${w.plug}.`;
    return "Running.";
  },
  selects: [{label: "Servo plug", options: ports(6), get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
