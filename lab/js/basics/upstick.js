// Why telemetry matters: up on the joystick is a negative number, and nobody guesses that.
import telemetry, {probe, shows, has, lines} from "./telemetry.js";

const Y = "gamepad1.left_stick_y";
const code = more => `while (opModeIsActive()) {\n    double power = 0;\n\n    if (${Y} > 0.5) {\n        power = 0.8;\n    }\n    motor1.setPower(power);\n${more}}\n`;
const LOOK = `    telemetry.addData("Stick", ${Y});\n    telemetry.update();\n`;
const look = now => now.error ? null : probe(now.code, "left_stick_y");          // [let go, pulled down, pushed up]

const steps = [
  {
    title: "What does the robot see?", start: code(""), row: 6,
    text: `Push the joystick up. The motor should spin, but nothing happens. The code says to spin when the joystick is more than 0.5, and that looks right. So don't guess. Show <code>${Y}</code> with telemetry, then push up again.`,
    point: now => now.error ? null : shows(look(now), 1) ? now.up < 0.5 && ["stick", "Push this up"] : !has(now.code, "addData") ? [/(motor1\s*\.\s*setPower\s*\([^;\n]*;)/, "Add the 2 telemetry lines under this"] : !has(now.code, "update") && [/(telemetry\s*\.\s*addData\s*\([^;\n]*;)/, "Now send it with telemetry.update();"],
    done: now => shows(look(now), 1) && now.up > 0.5,
    holds: now => shows(look(now), 1),
    oops: now => {
      const p = look(now);
      if (!p || shows(p, 1)) return p ? "Now the Driver Station shows the joystick. Push it all the way up and read the number." : "";
      if (has(now.code, "addData") && has(now.code, "update")) return /addData[^;]*left_stick_x/.test(now.code) ? "That's sideways. Up and down is <code>left_stick_y</code>." : `The screen isn't showing the joystick. Put both lines inside the loop: <code>telemetry.addData("Stick", ${Y});</code> and then <code>telemetry.update();</code>`;
      return has(now.code, "addData") && "It's ready, but nothing sends it yet. Add <code>telemetry.update();</code> under it.";
    },
    end: "Up is -1.0, not 1.0. So it was never more than 0.5 when you pushed up, and the <code>if</code> never ran. You can't see that by looking at the code."
  },
  {
    title: "Now fix it", start: code(LOOK),
    text: "Up is a negative number. So the <code>if</code> should check for less than -0.5. Change it, then push up.",
    point: (now, ok) => ok ? now.up < 0.5 && ["stick", "Push this up"] : !now.error && [/left_stick_y\s*(>\s*0?\.5)/, "Change this to < -0.5"],
    done: now => { const p = look(now); return !!p && p[0].power === 0 && p[1].power === 0 && p[2].power > 0; },
    oops: now => {
      const p = look(now);
      if (!p || p[0].power === 0 && p[1].power > 0 && p[2].power === 0 && /left_stick_y\s*>\s*0?\.5/.test(now.code)) return "";
      if (p[0].power !== 0) return "Now the motor spins when nobody's touching the joystick. It should only spin when it's less than -0.5.";
      if (p[1].power !== 0 && p[2].power !== 0) return "It spins when you push up, but also when you pull down. It should only check for less than -0.5.";
      return p[2].power === 0 ? p[1].power ? "It still only spins when you pull down. You need the <code>&lt;</code> and the minus sign: <code>&lt; -0.5</code>" : "Now it never spins. When you push all the way up, it says -1.0. Is that less than your number?" : "It spins backward now. Leave <code>power = 0.8;</code> how it was.";
    },
    end: "Every FTC team runs into this one. You could stare at that code all day and it would still look right. Telemetry showed you the number, and then it was easy. That's why it matters. When the robot does something weird, show the number."
  }
];

export default {...telemetry, id: "upstick", saved: "fbnf-upstick", lines: lines("Stick", Y), steps};
