// The distance sensor guide, then pairing it with a motor like the doc does.
// What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, skeleton, given, wait, loop, otherwise, plugBattery, take} from "./common.js";
import {TPR} from "../sim.js";

const D = "sensorDistance";
const L = {
  wait, loop, otherwise,
  declare: line(["DistanceSensor ", "The type. It tells Java this is a sensor that measures how far away things are."], [D, "The name you picked.", NAME], [END, "Marks the end of the instruction."]),
  number: line(["double ", "The type. A double is a number that can have a decimal point, like 12.5."], ["currentDistance", "The name. It will hold the latest reading."], [END, ""]),
  get: line([`${D} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will read from.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["DistanceSensor.class, ", "The type of thing to look for."], ['"distance"', "The name to look for. We already set up I2C port 0 with this name."], [");", ""]),
  read: line(["currentDistance = ", "Changes currentDistance to whatever comes after the =."], [`${D}.getDistance(`, "Asks the sensor how far away the thing in front of it is."], ["DistanceUnit.CM", "In centimeters. You could also ask for MM, INCH or METER."], [");", ""]),
  show: line(['telemetry.addData("Distance (cm)", ', "Shows a line on the Driver Station, with this label."], ["currentDistance", "The number to show."], [");", ""]),
  update: line(["telemetry.update()", "Sends the lines above to the Driver Station screen. Without it, you see nothing."], [END, ""]),
  motor: line(["DcMotor ", "The type. It tells Java this is a motor."], ["myMotor", "The name you picked for the motor.", NAME], [END, ""]),
  getMotor: line(["myMotor = ", "Whatever comes after the = is what myMotor will control."], ["hardwareMap.get(", "Finds it on the robot's list."], ["DcMotor.class, ", "The type: a motor."], ['"testMotor"', "The name of motor port 0 on this robot."], [");", ""]),
  close: line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["currentDistance < ", "The reading is less than..."], ["10.0", "...10 cm. Something is close.", NUMBER], [") {", ""]),
  go: line(["myMotor.setPower(", "Turns the motor on at this power."], ["0.5", "Half speed.", NUMBER], [");", ""]),
  stop: line(["myMotor.setPower(", "Turns the motor on at this power."], ["0", "Stopped.", NUMBER], [");", ""])
};

const shows = now => now.running && now.screen.includes("Distance (cm)");
const steps = [
  // ---- wire ----
  plugBattery,
  take("distance", "Get a distance sensor", "Drag the distance sensor onto the mat. It tells your code how far away something is. This one looks to the left.", [124, 86]),
  {
    phase: 0, title: "Plug in the distance sensor", view: "ports",
    text: "Drag the end of its cable into I2C port 0.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's I2C port ${now.port}. Move it to port 0, the bottom one next to the orange I2C label.`
  },
  take("block", "Get a block", "Drag a wood block onto the mat. Put it to the left of the sensor, right in front of it. Any color works.", [-40, 86]),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a distance sensor", text: "Give it a name, and make a place to keep its reading:", lines: [L.declare, L.number], after: /^publicclassDistanceSensors/},
  {phase: 1, title: "Find it on the robot", text: "This line connects the name to the real sensor on I2C port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "A loop keeps reading the sensor over and over.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Take a reading", text: "Each time through the loop, ask how far away things are.", lines: [L.read], after: L.loop},
  {phase: 1, title: "Show it", text: "Put the reading on the Driver Station.", lines: [L.show, L.update], after: L.read},
  // ---- run ----
  {phase: 2, title: "Run it", text: "Press INIT, then play. The reading shows up on the right side of the Driver Station.", done: shows},
  {
    phase: 2, title: "Bring the block closer", text: "Slide the block toward the sensor until it reads less than 10.",
    done: now => shows(now) && now.cm < 10,
    end: "It measures how long its laser takes to bounce back, so the color of the block doesn't matter."
  },
  {
    phase: 2, title: "Move it away", text: "Now slide it all the way to the left.",
    done: (now, seen) => {
      if (shows(now) && now.cm < 10) seen.close = true;
      return seen.close && shows(now) && now.cm > 20;
    },
    end: "This sensor can see up to 2 meters away, so on a robot it can tell how far you are from a wall."
  },
  // ---- pair ----
  {...take("motor", "Get a motor", "Press stop. Now let's turn a motor on when something gets close. Drag a motor onto the mat.", [46, 47]), phase: 3},
  {phase: 3, title: "Plug in the motor", text: "Its white plug goes into motor port 0.", item: "motor", part: "plug", id: 0, done: now => now.motorPort === 0, fresh: true,
    oops: now => now.motorPort > 0 && `That's motor port ${now.motorPort}. Move it up to port 0.`},
  {phase: 3, title: "Connect the motor", text: "Red goes to red, and black goes to black.", item: "motor", part: "red", id: "red", then: ["black", "black"], done: now => now.polarity === 1, fresh: true},
  {phase: 3, title: "Add the motor", text: "Now the code. First, tell it there's a motor:", lines: [L.motor], after: L.number},
  {phase: 3, title: "Find the motor", text: "It's on motor port 0, named testMotor.", lines: [L.getMotor], after: L.get},
  {phase: 3, title: "When something is close", text: "Check the reading. This goes after the line that shows it.", lines: [L.close, L.go], after: L.show},
  {phase: 3, title: "Otherwise, stop", text: "When nothing is close, the motor stops.", lines: [L.otherwise, L.stop], after: L.close, block: true},
  {
    phase: 3, title: "Try it", text: "Run it. Bring the block close, then move it away.",
    done: (now, seen) => {
      if (now.running && now.cm < 10 && now.rpm > 100) seen.on = true;
      return seen.on && now.running && now.cm > 12 && now.power === 0;
    },
    end: "The sensor turns the motor on and off by itself. That's how a robot can run an intake only when a game piece shows up."
  },
  {phase: 3, title: "Play around", text: "It's all yours. Change 10.0 to start it from farther away, or make the motor go faster the closer the block gets. Try <code>myMotor.setPower(1 - currentDistance / 20)</code>. When you're ready, the <a href=\"limelight.html\">Limelight</a> is next."}
];

// What it reads is worked out in world.js, from the blocks on the mat.
const cm = (world, it) => { const s = it?.sees(world.of("block")); return s ? s.d / 10 : null; };
export default {
  name: "Distance Sensors", file: "DistanceSensors.java", type: "DistanceSensor", varName: D, saved: "fbnf-distance", kind: "distance",
  phases: ["Wire", "Code", "Run", "Pair"], pad: false,
  skeleton: skeleton("DistanceSensors", "DistanceSens", "DistanceSensor", "DcMotor", "org.firstinspires.ftc.robotcore.external.navigation.DistanceUnit"),
  given: given("DistanceSensors", "DistanceSens"), lines: L, steps,
  config: {motor: {0: "testMotor"}, i2c: {0: {kind: "distance", name: "distance"}}},
  // what the page had before the parts bin: the motor was already wired
  kit: [["distance", [124, 86]], ["block:orange", [-40, 86]], ["motor", [46, 47], {plug: 0, red: "red", black: "black"}]],
  now(world, w, session, view) {
    const motor = view("motor"), seen = cm(world, w.item);
    return {port: w.plug, cm: seen ?? world.FAR, rpm: motor.item ? motor.item.state.vel / TPR * 60 : 0, power: world.simMotor(session, 0)?.power ?? 0,
      motorPort: motor.plug, polarity: motor.item?.polarity() ?? 0};
  },
  readout(world) {
    const it = world.main("distance"), seen = cm(world, it);
    return !it ? "" : seen === null ? "Nothing in front" : `${seen.toFixed(1)} cm away`;
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no distance sensor on the mat.";
    if (w.plug === null) return "The code is running, but the distance sensor isn't plugged in.";
    if (w.plug !== 0) return `The code is reading I2C port 0, but the sensor is plugged into port ${w.plug}.`;
    return "Running.";
  },
  selects: [{label: "Sensor cable", options: [["", "unplugged"], ...[0, 1, 2, 3].map(i => [i, "I2C port " + i])], get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
