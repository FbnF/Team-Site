// The Limelight 3A guide: plug it into USB, read where a block is in the picture, then switch pipelines.
// The code follows Limelight's own FTC example. What each field of a step does is explained in guide.js.
import {line, END, NUMBER, NAME, skeleton, given, wait, loop, otherwise, plugBattery, take} from "./common.js";
import {PIPELINES} from "../world.js";

const LV = "limelight";
const LL = "com.qualcomm.hardware.limelightvision.";
const L = {
  wait, loop, otherwise,
  declare: line(["Limelight3A ", "The type. It tells Java this is a Limelight camera."], [LV, "The name you picked.", NAME], [END, "Marks the end of the instruction."]),
  get: line([`${LV} = `, typed => `Whatever comes after the = is what ${typed.replace("=", "")} will talk to.`], ["hardwareMap", "The robot's list of everything plugged into the Control Hub."], [".get(", "Finds one thing on that list. You tell it the type and the name."], ["Limelight3A.class, ", "The type of thing to look for."], ['"limelight"', "The name to look for. We already set up the USB 3.0 port with this name."], [");", ""]),
  pipeline: line([`${LV}.pipelineSwitch(`, "Picks which pipeline the camera runs. A pipeline is a saved set of settings for what to look for."], ["0", "Pipeline 0. On this robot it looks for orange blocks.", NUMBER], [");", ""]),
  start: line([`${LV}.start()`, "Turns the camera on. Without this line you never get a result."], [END, ""]),
  result: line(["LLResult ", "The type. An LLResult holds what the camera saw in one picture."], ["result = ", "The name for it, set to whatever comes after the =."], [`${LV}.getLatestResult()`, "Asks the camera for its newest picture's result."], [END, ""]),
  valid: line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["result != null", "There is a result. It's null until the camera has sent one."], [" && ", "And. Both sides have to be true."], ["result.isValid()", "The camera found what the pipeline is looking for."], [") {", ""]),
  tx: line(['telemetry.addData("tx", ', "Shows a line on the Driver Station, labeled tx."], ["result.getTx()", "How far left or right of the middle of the picture the block is, in degrees. Right is positive."], [");", ""]),
  ta: line(['telemetry.addData("ta", ', "Another line, labeled ta."], ["result.getTa()", "How much of the picture the block fills, in percent. Bigger means closer."], [");", ""]),
  none: line(['telemetry.addData("Limelight", ', "Shows a line labeled Limelight."], ['"No Targets"', "What to show when it doesn't see anything."], [");", ""]),
  update: line(["telemetry.update()", "Sends the lines above to the Driver Station screen."], [END, ""])
};

const shows = now => now.running && /tx :|No Targets/.test(now.screen);
const sees = now => now.running && /tx :/.test(now.screen);
const steps = [
  // ---- wire ----
  plugBattery,
  take("limelight", "Get a Limelight", "Drag the Limelight onto the mat. It's a camera that finds things and tells your code where they are. It looks toward the back of the mat.", [-100, 62]),
  {
    phase: 0, title: "Plug it into the hub", view: "usb",
    text: "Drag the plug at the end of its cable into the blue USB 3.0 port, on the top edge of the hub, by the battery.",
    part: "plug", id: 3, done: now => now.port === 3,
    oops: now => now.port === 2 && "That's the USB 2.0 port. Use the blue one next to it, USB 3.0. It's the faster of the two."
  },
  take("block:orange", "Get an orange block", "Drag an orange block onto the mat. Put it farther back than the Limelight, so the camera can see it.", [-100, -40]),
  // ---- code ----
  {phase: 1, title: "Tell the code there's a Limelight", text: "Your code doesn't know about the camera yet, so make a variable for it. Type this on the empty line:", lines: [L.declare], after: /^publicclassLimelights/},
  {phase: 1, title: "Find it on the robot", text: "This line connects the name to the camera on the USB 3.0 port.", lines: [L.get], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Pick a pipeline and start it", text: "A pipeline tells the Limelight what to look for. It can store 10 of them, so you pick one, then turn the camera on.", lines: [L.pipeline, L.start], after: L.get},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.start},
  {phase: 1, title: "Keep it running", text: "A loop keeps asking the camera what it sees.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Get the newest result", text: "The camera takes 90 pictures a second. This asks for the latest one.", lines: [L.result], after: L.loop},
  {phase: 1, title: "If it found something", text: "Show where the block is, but only when there's a result and it found something.", lines: [L.valid, L.tx, L.ta], after: L.result},
  {phase: 1, title: "If it didn't", text: "Say so on the screen.", lines: [L.otherwise, L.none], after: L.valid, block: true},
  {phase: 1, title: "Send it to the screen", text: "This goes after the else, so it runs every time.", lines: [L.update], after: L.otherwise, block: true},
  // ---- run ----
  {phase: 2, title: "Run it", text: "Press INIT, then play. If the block is in the picture, you'll see tx and ta.", done: shows},
  {
    phase: 2, title: "Slide it left and right", text: "Slide the block to the left of the camera, then to the right. Watch tx.",
    done: (now, seen) => {
      if (sees(now) && now.tx < -5) seen.left = true;
      if (sees(now) && now.tx > 5) seen.right = true;
      return seen.left && seen.right;
    },
    end: "Left is negative and right is positive, in degrees. A robot can turn until tx is 0, and then it's pointing right at the block."
  },
  {
    phase: 2, title: "Bring it closer", text: "Slide the block toward the camera until ta is more than 25.",
    done: now => sees(now) && now.ta > 25,
    end: "The closer it is, the more of the picture it fills. ta tells you roughly how far away it is."
  },
  {
    phase: 2, title: "Hide it", text: "Slide it out of the picture, off to one side.",
    done: (now, seen) => { if (sees(now)) seen.saw = true; return seen.saw && now.running && /No Targets/.test(now.screen); },
    end: "The camera sees 54.5 degrees from side to side. Past 27 degrees either way, it's out of the picture."
  },
  // ---- pipelines ----
  {...take("block:blue", "Get a blue block", "Press stop. Put a blue block next to the orange one, where the camera can see both.", [-140, -40]), phase: 3},
  {
    phase: 3, title: "Look for blue", text: "Pipeline 1 on this robot looks for blue. Change the 0 in <code>pipelineSwitch(0)</code> to 1.",
    done: now => /\.pipelineSwitch\s*\(\s*1\s*\)/.test(now.code)
  },
  {
    phase: 3, title: "Run it", text: "Run it. Now it only sees the blue block. Move the blue one around and watch tx.",
    done: (now, seen) => { if (sees(now) && now.pipeline === 1 && now.valid) seen.blue = (seen.blue || 0) + 1; return seen.blue > 30; },
    end: "Same camera, same code, different pipeline. On a game field you'd make one pipeline for each color of game piece."
  },
  {phase: 3, title: "Play around", text: "It's all yours. Add <code>result.getTy()</code> to see how far up or down it is, or switch pipelines with a gamepad button: <code>if (gamepad1.a) limelight.pipelineSwitch(0);</code> When you're ready, the <a href=\"webcam.html\">webcam</a> is next."}
];

export default {
  name: "Limelight", file: "Limelights.java", type: "Limelight3A", varName: LV, saved: "fbnf-limelight", kind: "limelight", pad: false,
  phases: ["Wire", "Code", "Run", "Pipelines"],
  skeleton: skeleton("Limelights", "Limelight", LL + "Limelight3A", LL + "LLResult"), given: given("Limelights", "Limelight"), lines: L, steps,
  config: {usb: {1: {kind: "limelight", name: "limelight"}}},
  now(world, w, session) {
    const cam = session?.sim.cams && Object.values(session.sim.cams)[0], seen = world.camera(w.item, cam?.pipeline ?? 0);
    return {port: w.plug, pipeline: cam?.pipeline ?? 0, valid: !!seen?.valid, tx: seen?.tx ?? 0, ta: seen?.ta ?? 0};
  },
  readout(world, session) {
    const it = world.main("limelight");
    if (!it) return "";
    const cam = session?.sim.cams && Object.values(session.sim.cams)[0], p = cam?.pipeline ?? 0, seen = world.camera(it, p);
    if (!seen) return "Not connected";
    return seen.valid ? `${PIPELINES[p] || "?"}: tx ${seen.tx.toFixed(1)}°  ta ${seen.ta.toFixed(1)}%` : `No ${PIPELINES[p] || ""} target`.replace("  ", " ");
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no Limelight on the mat.";
    if (w.plug === null) return "The code is running, but the Limelight isn't plugged in.";
    return "Running.";
  },
  selects: [{label: "USB plug", options: [["", "unplugged"], [2, "USB 2.0"], [3, "USB 3.0"]], get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
