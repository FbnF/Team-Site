// The color sensor guide.
// What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, skeleton, given, wait, loop, plugBattery, take} from "./common.js";

const C = "myColorSens";
const say = k => [`telemetry.addData("${k}", "%.3f", `, `Shows a line on the Driver Station. "${k}" is its label, and "%.3f" means 3 numbers after the dot.`];
const show = (k, f) => line(say(k), [`c.${f}`, f === "alpha" ? "How much light comes back overall, from 0 to 1." : `How much ${f} light the sensor saw, from 0 to 1.`], [");", ""]);
const more = (f, other) => [
  ["if (", "Runs the code between { and } only when what's in the ( ) is true."],
  [`c.${f} > `, `The ${f} reading has to be more than...`], ["0.20", "...this much, so a faraway or dark block doesn't count.", NUMBER],
  [" && ", "Means and. Both sides have to be true."],
  [`c.${f} > c.${other} * `, `...and more than the ${other} reading times...`], ["1.3", `...this much, so it has to be clearly more ${f} than ${other}.`, NUMBER], [") {", ""]
];

const L = {
  wait, loop,
  declare: line(["NormalizedColorSensor ", "The type. It tells Java this is a color sensor that gives readings from 0 to 1."], [C, "The name you picked. You'll use it whenever you want a reading.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${C} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will read from.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["NormalizedColorSensor.class, ", "The type of thing to look for."], ['"sensor_color"', "The name to look for. We already set up I2C port 0 with this name."], [");", ""]),
  read: line(["NormalizedRGBA ", "The type. It holds four numbers: red, green, blue and alpha."], ["c = ", "The name, c for color. It gets a new reading every time through the loop."], [`${C}.getNormalizedColors()`, "Asks the sensor what it sees right now."], [END, ""]),
  red: show("R", "red"), green: show("G", "green"), blue: show("B", "blue"), alpha: show("Alpha", "alpha"),
  update: line(["telemetry.update()", "Sends the lines above to the Driver Station screen. Without it, you see nothing."], [END, ""]),
  guess: line(["String ", "The type. A String is text."], ["guess = ", "The name. It holds the color we think we see."], ['"Unknown"', "Until a rule below matches, we don't know."], [END, ""]),
  ifGreen: line(...more("green", "blue")),
  isGreen: line(["guess = ", "Changes guess to..."], ['"Green"', "...this text."], [END, ""]),
  ifBlue: line(["else ", "Only checked if the green rule above wasn't true."], ...more("blue", "green")),
  isBlue: line(["guess = ", "Changes guess to..."], ['"Blue"', "...this text."], [END, ""]),
  showGuess: line(['telemetry.addData("Guess", ', 'Shows a line labeled "Guess".'], ["guess", "Whatever the rules decided."], [");", ""])
};

const shows = (now, text) => now.running && now.screen.includes(text);
const steps = [
  // ---- wire ----
  plugBattery,
  take("color", "Get a color sensor", "Drag the color sensor onto the mat. It shines a light on something and checks what color comes back. The small window on its right side is what it looks through.", [36, 60]),
  {
    phase: 0, title: "Plug in the color sensor", view: "ports", text: "Drag the end of its cable into I2C port 0, on the right side of the hub. Sensors like this one plug in there.",
    part: "plug", id: 0, done: now => now.port === 0,
    oops: now => now.port > 0 && `That's I2C port ${now.port}. Move it to port 0, the bottom one next to the orange I2C label.`
  },
  take(["block:green", "block:blue"], "Get two blocks", "Drag a green block and a blue block onto the mat. Put them to the right of the sensor, so it can see them. The small squares under the wood block pick the color."),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a color sensor", text: "Your code doesn't know about the sensor yet, so make a variable for it. Type this on the empty line:", lines: [L.declare], after: /^publicclassColorSensors/},
  {phase: 1, title: "Find it on the robot", text: "So far it's only a name. This line connects it to the real sensor on I2C port 0.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.get},
  {phase: 1, title: "Keep it running", text: "A loop keeps reading the sensor over and over.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Take a reading", text: "Each time through the loop, ask the sensor what it sees.", lines: [L.read], after: L.loop},
  {phase: 1, title: "Show the numbers", text: "Put each reading on the Driver Station so you can watch it.", lines: [L.red, L.green, L.blue, L.alpha], after: L.read},
  {phase: 1, title: "Send them to the screen", text: "One more line, after the other four.", lines: [L.update], after: L.alpha},
  // ---- run ----
  {
    phase: 2, title: "Run it", text: "Press INIT, then play. The numbers show up on the right side of the Driver Station.",
    done: now => shows(now, "Alpha")
  },
  {
    phase: 2, title: "Show it a color", text: "Slide the green block right up to the sensor's window.",
    done: now => shows(now, "Alpha") && now.sees?.color === "green" && now.sees.d < 10,
    end: "G is the biggest number. Green paint sends back more green light than red or blue."
  },
  {
    phase: 2, title: "Move it away", text: "Now slide it slowly to the right, away from the sensor.",
    done: (now, seen) => {
      if (shows(now, "Alpha") && now.sees?.d < 10) seen.close = true;
      return seen.close && shows(now, "Alpha") && (!now.sees || now.sees.d > 45);
    },
    end: "All the numbers drop as it gets farther. Alpha is how much light comes back overall. Past about 10 cm, the sensor can't really tell."
  },
  // ---- guess ----
  {phase: 3, title: "Make a guess", text: "Press stop. Now let the code decide what color it sees. Start with a guess of Unknown:", lines: [L.guess], after: L.read},
  {phase: 3, title: "A rule for green", text: "These numbers are a starting point. You'll check them in a minute.", lines: [L.ifGreen, L.isGreen], after: L.guess},
  {phase: 3, title: "A rule for blue", text: "The same idea, with blue and green swapped.", lines: [L.ifBlue, L.isBlue], after: L.ifGreen, block: true},
  {phase: 3, title: "Show the guess", text: "Put it on the screen too, before <code>telemetry.update()</code>.", lines: [L.showGuess], after: L.alpha},
  {
    phase: 3, title: "Try them", text: "Run it. Hold the green block close, then the blue one.",
    done: (now, seen) => {
      if (shows(now, "Guess : Green")) seen.green = true;
      if (shows(now, "Guess : Blue")) seen.blue = true;
      return seen.green && seen.blue;
    },
    end: "Both work. Now take a red block out of the bin and try it. It still says Unknown, because there's no rule for red yet."
  },
  {phase: 3, title: "Play around", text: "It's all yours. Add an <code>else if</code> for red, using the numbers you see for the red block. Or move a block back until the guess stops working, and change 0.20 so it works from farther away. When you're ready, the <a href=\"distance.html\">distance sensor</a> is next."}
];

// What it reads is worked out in world.js, from the blocks on the mat.
const seen = (world, it) => it ? it.sees(world.of("block")) : null;
export default {
  name: "Color Sensors", file: "ColorSensors.java", type: "NormalizedColorSensor", varName: C, saved: "fbnf-color", kind: "color",
  phases: ["Wire", "Code", "Run", "Guess"], pad: false,
  skeleton: skeleton("ColorSensors", "ColorSensor", "NormalizedColorSensor", "NormalizedRGBA"), given: given("ColorSensors", "ColorSensor"), lines: L, steps,
  config: {i2c: {0: {kind: "color", name: "sensor_color"}}},
  kit: [["color", [36, 60]], ["block:green", [96, 30]], ["block:blue", [100, 92]], ["block:red", [130, 30]]],
  now: (world, w) => ({port: w.plug, sees: seen(world, w.item)}),
  readout(world) {
    const it = world.main("color"), sees = seen(world, it);
    return !it ? "" : sees ? `${(sees.d / 10).toFixed(1)} cm away` : "Nothing in front";
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no color sensor on the mat.";
    if (w.plug === null) return "The code is running, but the color sensor isn't plugged in.";
    if (w.plug !== 0) return `The code is reading I2C port 0, but the sensor is plugged into port ${w.plug}.`;
    return "Running.";
  },
  selects: [{label: "Sensor cable", options: [["", "unplugged"], ...[0, 1, 2, 3].map(i => [i, "I2C port " + i])], get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
