// The webcam guide: plug a webcam into USB, find an AprilTag with FTC's VisionPortal, then read two at once.
// The code follows FTC's ConceptAprilTagEasy sample, cut down to what a first program needs. What each field of a
// step does is explained in guide.js.
import {line, END, NAME, skeleton, given, wait, loop, plugBattery, take} from "./common.js";

const AT = "aprilTag";
const V = "org.firstinspires.ftc.vision.";
const L = {
  wait, loop,
  finder: line(["AprilTagProcessor ", "The type. An AprilTagProcessor looks for AprilTags in the camera's pictures."], [AT, "The name you picked.", NAME], [" = ", ""], ["AprilTagProcessor.easyCreateWithDefaults()", "Makes one with FTC's usual settings."], [END, ""]),
  portal: line(["VisionPortal ", "The type. A VisionPortal connects a camera to the things that look at its pictures."], ["visionPortal = ", "The name for it."], ["VisionPortal.easyCreateWithDefaults(", "Makes one with FTC's usual settings. It needs a camera and something to look for."], ['hardwareMap.get(WebcamName.class, "Webcam 1")', "The camera: the webcam named Webcam 1 in the robot's configuration."], [`, ${AT}`, "What to look for: AprilTags."], [");", ""]),
  list: line(["List<AprilTagDetection> ", "The type: a list of AprilTags it found."], ["detections = ", "The name for the list."], [`${AT}.getDetections()`, "Every tag in the newest picture. If there are none, the list is empty."], [END, ""]),
  count: line(['telemetry.addData("Tags", ', "Shows a line labeled Tags on the Driver Station."], ["detections.size()", "How many things are in the list."], [");", ""]),
  each: line(["for (", "Runs the code between { and } once for each thing in a list."], ["AprilTagDetection ", "The type of each thing in the list."], ["detection", "Each time around, detection is the next tag in the list."], [" : ", "Read the : as \"in\"."], ["detections", "The list to go through."], [") {", ""]),
  pose: line(["if (", ""], ["detection.ftcPose != null", "ftcPose is where the tag is. It's null when the camera can't work that out, like for a tag FTC doesn't know the size of."], [") {", ""]),
  x: line(['telemetry.addData("x", ', "A line labeled x."], ["detection.ftcPose.x", "How far right of the camera the tag is, in inches. Left is negative."], [");", ""]),
  y: line(['telemetry.addData("y", ', "A line labeled y."], ["detection.ftcPose.y", "How far in front of the camera the tag is, in inches."], [");", ""]),
  update: line(["telemetry.update()", "Sends the lines above to the Driver Station screen."], [END, ""])
};

const running = now => now.running && /Tags :/.test(now.screen);
const count = now => +(now.screen.match(/Tags : (\d+)/)?.[1] ?? -1);
const xs = now => [...now.screen.matchAll(/^x : (-?[\d.]+)/gm)].map(m => +m[1]);
const ys = now => [...now.screen.matchAll(/^y : (-?[\d.]+)/gm)].map(m => +m[1]);
const steps = [
  // ---- wire ----
  plugBattery,
  take("webcam", "Get a webcam", "Drag the webcam onto the mat. It's a normal computer camera, and your code can look through it. It looks toward the back of the mat.", [-100, 62]),
  {
    phase: 0, title: "Plug it into the hub", view: "usb",
    text: "Drag the plug at the end of its cable into the blue USB 3.0 port, on the top edge of the hub.",
    part: "plug", id: 3, done: now => now.port === 3,
    oops: now => now.port === 2 && "That's USB 2.0. It would work, but FIRST says to use USB 3.0 for a webcam: static from a camera on the 2.0 port can drop the robot's Wi-Fi."
  },
  take("apriltag", "Get an AprilTag", "Drag an AprilTag onto the mat. Put it farther back than the webcam, so the camera can see it. It's a printed square, a bit like a QR code, and the camera can work out how far away it is.", [-100, -100]),
  // ---- code ----
  {phase: 1, title: "Make an AprilTag finder", text: "Type this inside runOpMode:", lines: [L.finder], after: /^publicvoidrunOpMode/},
  {phase: 1, title: "Connect it to the webcam", text: "This one's long. It starts the camera and hands its pictures to the AprilTag finder.", lines: [L.portal], after: L.finder},
  {phase: 1, title: "Wait for the driver", text: "Everything after this line waits for play.", lines: [L.wait], after: L.portal},
  {phase: 1, title: "Keep it running", text: "A loop keeps checking the newest picture.", lines: [L.loop], after: L.wait},
  {phase: 1, title: "Get the tags it sees", text: "Ask for every tag in the picture, then show how many there are.", lines: [L.list, L.count], after: L.loop},
  {phase: 1, title: "Go through them", text: "There could be more than one tag, so look at them one at a time.", lines: [L.each], after: L.count},
  {phase: 1, title: "Show where it is", text: "If the camera could work out where the tag is, show how far right (x) and in front (y) it is.", lines: [L.pose, L.x, L.y], after: L.each},
  {phase: 1, title: "Send it to the screen", text: "This goes after the for loop's }, so it runs once each time around the while loop.", lines: [L.update], after: L.each, block: true},
  // ---- run ----
  {phase: 2, title: "Run it", text: "Press INIT, then play. You should see Tags : 1, then x and y.", done: now => running(now) && count(now) === 1 && ys(now).length === 1},
  {
    phase: 2, title: "Slide it left and right", text: "Slide the tag left of the webcam, then right. Watch x.",
    done: (now, seen) => { const x = xs(now)[0]; if (x < -0.8) seen.left = true; if (x > 0.8) seen.right = true; return running(now) && seen.left && seen.right; },
    end: "Left of the camera is negative, right is positive, in inches. A robot can drive sideways until x is 0, and then the tag is straight ahead."
  },
  {
    phase: 2, title: "Bring it closer", text: "Slide the tag straight toward the webcam, keeping it in front of the lens, until y is less than 4.",
    done: now => running(now) && ys(now)[0] < 4,
    end: "y is how far away the tag is, straight out from the lens. A robot can drive forward until y is the distance it wants. Too close, though, and part of the tag falls out of the picture."
  },
  {
    phase: 2, title: "Hide it", text: "Slide it out of the picture, off to one side.",
    done: (now, seen) => { if (count(now) > 0) seen.saw = true; return running(now) && seen.saw && count(now) === 0; },
    end: "The C270 sees 60 degrees from side to side. Once part of the tag is out of the picture, it can't read it, and the list is empty."
  },
  // ---- two tags ----
  {...take("apriltag", "Get a second tag", "Press stop. Put another tag next to the first, where the webcam can see both.", [-150, -100]), phase: 3, more: 2},
  {
    phase: 3, title: "Run it", text: "Run it again. Tags shows 2, and the for loop shows x and y once for each tag.",
    done: now => running(now) && count(now) === 2 && xs(now).length === 2,
    end: "The for loop ran twice, once for each tag in the list. With one tag it runs once, and with none it doesn't run at all."
  },
  {phase: 3, title: "Play around", text: "It's all yours. Try showing <code>detection.ftcPose.bearing</code>: how many degrees the robot would turn to face the tag. Or <code>detection.id</code>, the number printed in the tag. When you're ready, the <a href=\"gripper.html\">gripper</a> is next."}
];

export default {
  name: "Webcam", file: "Webcams.java", type: "AprilTagProcessor", varName: AT, saved: "fbnf-webcam", kind: "webcam", pad: false,
  phases: ["Wire", "Code", "Run", "Two tags"],
  skeleton: skeleton("Webcams", "Webcam", "org.firstinspires.ftc.robotcore.external.hardware.camera.WebcamName", V + "VisionPortal", V + "apriltag.AprilTagDetection", V + "apriltag.AprilTagProcessor", "java.util.List"),
  given: given("Webcams", "Webcam"), lines: L, steps,
  config: {usb: {1: {kind: "webcam", name: "Webcam 1"}}},
  now(world, w) {
    const seen = world.tags(w.item) || [];
    return {port: w.plug, tags: seen.length, x: seen[0]?.pose.x ?? 0, y: seen[0]?.pose.y ?? 0};
  },
  readout(world) {
    const it = world.main("webcam");
    if (!it) return "";
    const seen = world.tags(it);
    if (!seen) return "Not connected";
    if (!seen.length) return "No tags";
    return seen.map(t => `x ${t.pose.x.toFixed(1)}  y ${t.pose.y.toFixed(1)} in`).join("   ");
  },
  status(world, w) {
    if (!w.item) return "The code is running, but there's no webcam on the mat.";
    if (w.plug === null) return "The code is running, but the webcam isn't plugged in.";
    return "Running.";
  },
  selects: [{label: "USB plug", options: [["", "unplugged"], [2, "USB 2.0"], [3, "USB 3.0"]], get: w => w.plug, set: (v, connect) => connect("plug", v === "" ? null : +v)}]
};
