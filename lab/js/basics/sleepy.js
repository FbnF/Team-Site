// Why sleep is dangerous: while it waits, the robot doesn't look at anything. It keeps doing the last thing you told it, and the Driver Station shows old numbers.
import telemetry, {probe, shows, lines} from "./telemetry.js";

const X = "gamepad1.left_stick_x";
const START = `while (opModeIsActive()) {\n    motor1.setPower(${X});\n\n    telemetry.addData("Stick", ${X});\n    telemetry.update();\n    sleep(2000);\n}\n`;
const plain = code => code.replace(/\/\/.*/g, "");
const sleeps = code => /\bsleep\s*\(/.test(plain(code));
const near = (a, b) => Math.abs(a - b) < 0.01;
/** does motor1 follow the joystick right away, and does the screen show it right away? */
const quick = now => { const p = !now.error && probe(now.code); return !!p && shows(p, 1) && [0, 1, -1].every((s, i) => near(p[i].power, s)); };
const SLEEP = /(sleep\s*\(\s*\d+\s*\)\s*;)/;

let pushedAt = -1e9;                                         // when they last pushed the joystick all the way
const pushed = () => Date.now() - pushedAt < 3000;
const steps = [
  {
    title: "It keeps going", start: START, lines: lines("Stick", X),
    text: "Someone added <code>sleep(2000);</code> so the number on the Driver Station is easier to read. Push the joystick all the way, then let go. Watch <code>motor1</code>.",
    point: (now, ok) => !ok && sleeps(now.code) && ["stick", pushed() ? "Now let go" : "Push this all the way"],
    done: now => !now.error && sleeps(now.code) && pushed() && Math.abs(now.stick) < 0.1 && Math.abs(now.power[0]) > 0.3,
    holds: now => !now.error,
    oops: now => !now.error && !sleeps(now.code) && "Without the sleep, it stops right away. That's the fix, and it's coming up. Press Start over to see the problem first.",
    end: "You let go, and the motor kept spinning. While <code>sleep</code> waits, the robot doesn't look at the joystick at all. It keeps doing the last thing you told it. On a real robot, that's up to 2 seconds of driving with nobody in control. That's how robots hit walls, other robots, and people."
  },
  {
    title: "The screen is behind", start: START, lines: lines("Stick", X),
    text: "Now watch the Driver Station while you move the joystick back and forth. Compare the number on the screen with where the joystick really is.",
    point: (now, ok) => !ok && sleeps(now.code) && ["stick", "Move this back and forth"],
    done: now => !now.error && sleeps(now.code) && now.behind,
    holds: now => !now.error,
    oops: now => !now.error && !sleeps(now.code) && "Without the sleep, the screen keeps up. Press Start over to see the problem first.",
    end: "The screen only changes every 2 seconds, so most of the time it shows where the joystick used to be. Telemetry is how you find bugs, so a screen that's behind sends you looking in the wrong place."
  },
  {
    title: "Take it out", start: START, lines: lines("Stick", X),
    text: "Delete the <code>sleep(2000);</code> line. Then push the joystick and let go again.",
    point: (now, ok) => ok ? ["stick", "Push it and let go"] : sleeps(now.code) && [SLEEP, "Delete this line"],
    done: now => !sleeps(now.code) && quick(now),
    oops: now => {
      if (now.error || quick(now) && !sleeps(now.code)) return "";
      if (sleeps(now.code)) return plain(now.code).trim() !== plain(START).trim() && "Any <code>sleep</code> in the loop makes the robot slow to react. Take the whole line out.";
      return !/motor1\s*\.\s*setPower\s*\(\s*gamepad1\s*\.\s*left_stick_x\s*\)/.test(plain(now.code)) ? `Keep <code>motor1.setPower(${X});</code> in the loop, so the motor follows the joystick.` : "Keep both telemetry lines in the loop, so the Driver Station shows the joystick.";
    },
    end: "Now it stops the moment you let go, and the screen is always right. But sometimes the robot really does need to wait, like while a shooter spins up. For that, you use a timer. That's next."
  }
];

export default {
  ...telemetry, id: "sleepy", saved: "fbnf-sleepy", lines: lines("Stick", X), steps, status: () => "",
  now(session, text) {
    const now = telemetry.now(session, text), shown = parseFloat(session?.host.screen?.find(i => i.k === "Stick")?.v);
    if (Math.abs(now.stick) > 0.8) pushedAt = Date.now();
    return {...now, behind: !Number.isNaN(shown) && Math.abs(shown - now.stick) > 0.8};
  }
};
