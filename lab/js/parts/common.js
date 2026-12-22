// Lines and steps that more than one guide uses.

// a line of code, cut into parts with an explanation each. `is` matches a part that can be written more than one way.
export const line = (...parts) => ({parts: parts.map(([code, say, is]) => ({code, say, is})), code: parts.map(p => p[0]).join("")});
export const END = ";";
export const NUMBER = /-?\d*\.?\d+/;
export const NAME = /[A-Za-z_]\w*/;

export const skeleton = (cls, show, ...types) => `package org.firstinspires.ftc.teamcode.Sensors;

import com.qualcomm.robotcore.eventloop.opmode.LinearOpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
${types.map(t => `import ${t.includes(".") ? t : "com.qualcomm.robotcore.hardware." + t};`).join("\n")}

@TeleOp(name = "Sensor: ${show}", group = "Sensor")
public class ${cls} extends LinearOpMode {


    @Override
    public void runOpMode() {

    }
}`;

// lines that are already there. Click one to see what it's for.
export const given = (cls, show) => [
  line(["@TeleOp(", "Adds this program to the TeleOp list on the Driver Station."], [`name = "Sensor: ${show}", `, "The program's name in that list."], ['group = "Sensor"', "Programs with the same group are listed together."], [")", ""]),
  line([`public class ${cls} `, `Java code goes inside a class. Its name has to match the file, ${cls}.java.`], ["extends LinearOpMode ", "Makes this an FTC program that runs from top to bottom."], ["{", ""]),
  line(["@Override", "Tells Java that the method below replaces one FTC already wrote."]),
  line(["public void runOpMode() ", "The program starts here when someone presses INIT."], ["{", ""])
];

export const wait = line(["waitForStart()", "The program waits on this line until the driver presses play."], [END, ""]);
export const loop = line(["while (", "Repeats the code between { and } as long as what's in the ( ) is true."], ["opModeIsActive()", "True while the program is running. It turns false when someone presses stop."], [") {", "The repeating part starts here and ends at the matching }."]);
export const pressed = line(["if (", "Runs the code between { and } only when what's in the ( ) is true."], ["gamepad1.a", "The A button on the first controller. It's true while the button is held down."], [" == true", "Checks that it's true. The code works the same without this part.", /(==true)?/], [") {", ""]);
export const otherwise = line(["else {", "Runs the code between { and } when the if above it isn't true."]);

// take a part out of the bin. fresh: new since the bin, so older saved visits skip it.
export const take = (kind, title, text, at) => ({phase: 0, title, text, take: kind, at, fresh: true});
export const plugBattery = {phase: 0, title: "Plug in the battery", text: "Drag the yellow plug into the Control Hub. The hub is the robot's computer, and the battery gives power to everything.", part: "battery", id: 0, done: now => now.battery};
export const ports = n => [["", "unplugged"], ...Array.from({length: n}, (_, i) => [i, "port " + i])];
