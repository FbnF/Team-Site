// Queues and stacks: a line where the first one in is the first one out, and a pile where the last one in is the first one out.
import {line, END, NAME} from "../parts/common.js";
import kinds, {outside, variables} from "./kinds.js";
import loops from "./loops.js";

/** every Queue or Deque made outside { }: [{kind: "Queue<String>", name}] */
export const queues = code => [...outside(code).matchAll(/\b(Queue|Deque)\s*<\s*(\w+)\s*>\s*([A-Za-z_]\w*)\s*=/g)].map(([, kind, of, name]) => ({kind: `${kind}<${of}>`, name}));
const declared = code => { const text = outside(code), at = v => text.search(new RegExp(`\\b${v.name}\\s*=`)); return [...variables(code), ...queues(code)].sort((a, b) => at(a) - at(b)); };
// afterward it reports each one, [purple, green], so the page can show what's in it
const wrap = code => kinds.wrap(`${code}\n${queues(code).map(q => `telemetry.addData("${q.name}", ${q.name});`).join(" ")}`);

const plain = code => code.replace(/\/\/.*/g, "");
const count = (code, what) => (plain(code).match(what) || []).length;
const said = list => `<code>${list}</code>`;

const make = (kind, name, of, say) => line([kind, say], ["<String>", "What goes in it. Here, words."], [" ", ""], [name, "The name of this one.", NAME], [" = new ", "Makes a new, empty one."], [of, kind === "Queue" ? "The kind of list Java uses for a queue." : "The kind of list Java uses for a stack. Say it like \"array deck\"."], ["<>()", "The <> means the same kind as on the left."], [END, ""]);
const LINES = [
  make("Queue", "intake", "LinkedList", "A line. Things join at the back and leave from the front."),
  make("Deque", "pile", "ArrayDeque", "A list you can use as a stack. Say it like \"deck\"."),
  make("Deque", "flip", "ArrayDeque", "A list you can use as a stack. Say it like \"deck\"."),
  line(["intake", "The queue.", NAME], [".add(", "Puts one at the back of the line."], ['"purple"', "What to put in.", /"[^"]*"/], [");", ""]),
  line(["shot", "The variable to change.", NAME], [" = ", "Stores what's on the right in the variable on the left."], ["intake", "The queue."], [".poll()", "Takes the one at the front out of the line, and gives it back. If it's empty, it gives back null."], [END, ""]),
  line(["String ", "Words."], ["shot", "The variable.", NAME], [" = ", ""], ["intake", "The queue."], [".poll()", "Takes the one at the front out of the line, and gives it back. If it's empty, it gives back null."], [END, ""]),
  line(["intake", "The queue."], [".remove()", "Takes the one at the front out, like poll. If it's empty, Java stops with an error."], [END, ""]),
  line(["while (", "Keeps going as long as this is true."], ["shots < 4", "What it checks each time around.", /[^)]+\)?/], [") {", ""]),
  line(["pile", "The stack.", NAME], [".push(", "Puts one on top."], ['"purple"', "What to put on.", /[^)]+/], [");", ""]),
  line(["String ", "Words."], ["top", "The variable.", NAME], [" = ", ""], ["pile", "The stack."], [".pop()", "Takes the one on top off, and gives it back."], [END, ""]),
  line(["flip", "The stack.", NAME], [".push(", "Puts one on top."], ["intake.poll()", "Takes the front one out of the intake. Whatever it gives back goes on top of flip.", /[^;]+(?=\))/], [");", ""])
];

const INTAKE = 'Queue<String> intake = new LinkedList<>();\nintake.add("purple");\nintake.add("green");\nintake.add("purple");\n';
const SHOOT = `${INTAKE}\nint shots = 0;\nwhile (shots < 4) {\n    intake.remove();\n    shots = shots + 1;\n}\n`;
const PILE = 'Deque<String> pile = new ArrayDeque<>();\npile.push("purple");\npile.push("green");\n\nString top = pile.pop();\n';
const FLIP = 'Queue<String> intake = new LinkedList<>();\nintake.add("purple");\nintake.add("green");\nintake.add("green");\n\nDeque<String> flip = new ArrayDeque<>();\nwhile (intake.size() > 0) {\n    intake.poll();\n}\n';
const FLIP_ROW = 8;                                           // the line in the loop

const steps = [
  {
    title: "First in, first out", start: INTAKE, lines: LINES, needs: ["intake"],
    text: "An array has a set size. A queue doesn't. It's a line: things join at the back and leave from the front, so the first one in is the first one out. That's called FIFO. A robot's intake works like this: the first ball it picks up is the first one it shoots. <code>&lt;String&gt;</code> says what goes in it, and <code>add</code> puts one at the back. Watch it fill up. Then add a green one at the end.",
    point: (now, ok) => !ok && ["end", 'Type intake.add("green");'],
    done: now => !now.error && now.values.intake === "[purple, green, purple, green]",
    oops: now => !now.error && now.values.intake !== "[purple, green, purple]" && `Now it's ${said(now.values.intake)}. It should be the 3 from before, then a green one at the back. Add <code>intake.add("green");</code> at the end.`,
    end: "The green one joined at the back of the line. Nothing moved in front of it, the way a ball can't cut in line in an intake."
  },
  {
    title: "Take one out", start: `${INTAKE}${'intake.add("green");\n'}\nString shot = intake.poll();\n`, lines: LINES, needs: ["intake", "shot"],
    text: "<code>poll</code> takes the one at the front out of the line, and gives it back. Here it goes in <code>shot</code>. Watch the first purple one leave. Then shoot one more: add <code>shot = intake.poll();</code> at the end.",
    point: (now, ok) => !ok && ["end", "Type shot = intake.poll();"],
    done: now => !now.error && now.values.shot === "green" && now.values.intake === "[purple, green]",
    oops: now => !now.error && now.values.intake !== "[green, purple, green]" && (now.values.intake === "[purple, green]" ? `Now <code>shot</code> is ${now.values.shot}. Store it in <code>shot</code>: <code>shot = intake.poll();</code>` : `Now it's ${said(now.values.intake)}. Leave the adds how they were, and only add <code>shot = intake.poll();</code> at the end.`),
    end: "The second one in was the second one out: green. A queue always gives them back in the order they went in."
  },
  {
    title: "Nothing left", start: SHOOT, row: 6, lines: LINES, fix: true,
    text: "Someone wants to shoot 4 times, but there are only 3 balls. <code>remove</code> takes the front one out like <code>poll</code> does, but when there's nothing left, Java stops with a NoSuchElementException. <code>intake.size()</code> is how many are in it right now. Change the loop so it keeps going only while there's still something in the intake.",
    point: (now, ok) => !ok && [/\bwhile\s*\(\s*(shots\s*<\s*4)\s*\)/, "Change this to intake.size() > 0"],
    done: now => !now.error && now.values.intake === "[]" && now.values.shots === "3",
    oops: now => !now.error && (now.values.intake !== "[]" ? `It stopped with ${said(now.values.intake)} still in it. Keep going while <code>intake.size() &gt; 0</code>.` : now.values.shots !== "3" && "Leave <code>shots = shots + 1;</code> in the loop, so you can count the shots."),
    end: "Now it shoots all 3 and stops, however many there are. Any time you take something out of a queue, make sure there's something in it first."
  },
  {
    title: "Last in, first out", start: PILE, row: 3, lines: LINES, needs: ["pile", "top"],
    text: "A stack is the other way around. <code>push</code> puts one on top, and <code>pop</code> takes the top one off, so the last one in is the first one out. That's LIFO. It's like the call stack from the recursion lesson: the last call made was the first one to finish. In Java, an <code>ArrayDeque</code> works as a stack. Push a yellow one right before the <code>pop</code>, and see which one comes off.",
    point: (now, ok) => !ok && [{row: 2}, 'Under this, type pile.push("yellow");'],
    done: now => !now.error && now.values.top === "yellow" && now.values.pile === "[green, purple]",
    oops: now => !now.error && now.values.top !== "green" && (now.values.pile === "[green, purple]" ? `It popped ${now.values.top}. Push <code>"yellow"</code>, so you can see it come right back off.` : `Now the stack is ${said(now.values.pile)} and the top was ${now.values.top}. Put <code>pile.push("yellow");</code> right before the pop.`),
    end: "Yellow went on last, so it came off first. Green and purple are still under it."
  },
  {
    title: "Your turn", start: FLIP, row: FLIP_ROW, lines: LINES, needs: ["intake", "flip"],
    text: "The balls came in purple, green, green, but you need to shoot them green, green, purple. A stack flips the order. Right now the loop takes each ball out of the intake and throws it away. Push it onto <code>flip</code> instead.",
    coach(code) {
      const body = plain(code).match(/\bwhile\s*\(\s*intake\.size\(\)\s*>\s*0\s*\)\s*\{([^}]*)\}/)?.[1];
      return body !== undefined && /^\s*intake\s*\.\s*poll\s*\(\s*\)\s*;\s*$/.test(body) ? [FLIP_ROW, "Change it to flip.push(intake.poll());"] : null;
    },
    point: (now, ok) => ok && ["box:flip", "Top first"],
    done: now => !now.error && now.values.intake === "[]" && now.values.flip === "[green, green, purple]" && count(now.code, /\b(poll|remove)\s*\(/g) > 0,
    oops: now => {
      if (now.error) return "";
      const {intake, flip} = now.values;
      if (flip === "[]" && intake === "[]") return "";
      if (intake !== "[]") return `The intake still has ${said(intake)}. Take each one out with <code>intake.poll()</code>.`;
      if (flip === "[purple, green, green]") return "That's the same order they came in. Use <code>push</code>, so each one goes on top.";
      return `Now <code>flip</code> is ${said(flip)}. Push each one from the intake: <code>flip.push(intake.poll());</code>`;
    },
    end: "Now <code>flip</code> has green, green, purple, top first. Pop them off and they come out in the order you need. A queue keeps the order, and a stack flips it. Next, see why queues matter."
  }
];

export default {
  ...kinds, id: "queues", saved: "fbnf-queues", trace: true, lines: LINES, steps, wrap, declared, stuck: loops.stuck,
  now(session, code) {
    const values = kinds.now(session, code).values, ran = !!session?.host.screen?.length;
    return {code, values, ...(ran ? {boxes: declared(code)} : {})};
  },
  status: () => ""
};
