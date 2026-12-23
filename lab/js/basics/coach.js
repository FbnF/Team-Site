// Reads what someone is typing and says what's next, or what's wrong with it, in a few plain words. null: nothing to say.
const KINDS = ["int", "double", "boolean", "String", "float", "long", "char"], FIRST = "Start with int, double, boolean or String";
const MEANT = {int: "int", integer: "int", bool: "boolean", boolean: "boolean", string: "String", str: "String", text: "String", double: "double", float: "float", decimal: "double", char: "char", long: "long"};
const NAMES = {int: "age", double: "height", boolean: "likesPizza", String: "favoriteFood"};
const VALUE = {int: "Now a whole number, like 10", long: "Now a whole number, like 10", double: "Now a number, like 5.5", float: "Now a number, like 5.5f", boolean: "Now true or false", String: "Now some words in quotes", char: "Now one letter, like 'a'"};
const TAKEN = new Set("abstract boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import int interface long new null package private protected public return short static super switch this throw try void while true false".split(" "));
const clean = s => s.replace(/\/\/.*/, "");
const camel = s => s.trim().split(/\s+/).map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w).join("");

/** One line that makes a variable. known: names that were made on the lines above. goal: the one they've been asked for, if there is one. */
export function declaration(raw, known = [], goal = null) {
  const say = piece(raw, known, goal), first = goal ? goal.first : FIRST;
  return say === FIRST ? first : say;
}
function piece(raw, known, goal) {
  const t = clean(raw).trim();
  if (!t) return FIRST;
  if (/^(if|for|while|else|switch|return)\b|^do\s*\{|^[{}]/.test(t)) return null;
  const used = t.match(/^([A-Za-z_]\w*)\s*([-+*/]?=|\+\+|--|\.|\()/);
  if (used && !KINDS.includes(used[1])) return known.includes(used[1]) || /[.(]/.test(used[2]) ? null : `Put the kind before ${used[1]}, like int`;
  const m = t.match(/^([A-Za-z]\w*)(?:\s+([^]*))?$/);
  if (!m) return /^\w+$/.test(t) || !/^[A-Za-z]/.test(t) ? FIRST : "Put a space after the kind";
  const [, kind, rest = ""] = m;
  if (!KINDS.includes(kind)) {
    if (!rest && KINDS.some(k => k.startsWith(kind))) return FIRST;
    const meant = MEANT[kind.toLowerCase()];
    if (meant === "String" && kind === "string") return "String needs a capital S";
    if (meant && kind.toLowerCase() === meant.toLowerCase()) return `It's ${meant}, with no capitals`;
    if (meant) return `In Java it's ${meant}`;
    return rest || kind.length > 7 ? `${kind} isn't a kind. Try int or String` : FIRST;
  }
  const wanted = goal?.kind === kind;
  if (goal && !wanted && !rest) return `This one needs ${goal.kind}`;
  if (!rest) return wanted ? `Now type the word ${goal.name}` : `Now a name, like ${NAMES[kind] || "age"}`;
  const eq = rest.search(/=/), name = (eq < 0 ? rest : rest.slice(0, eq)).trim();
  if (!name) return "It needs a name before the =";
  if (/^\d/.test(name)) return "A name can't start with a number";
  if (/^\w+\s*;/.test(name)) return "It's empty. Put = and what to store before the ;";
  if (/\s/.test(name)) return /\s(-?[\d.]+|".*|true|false);?$/.test(name) ? "Put an = after the name" : /^[\w\s]+$/.test(name) ? `A name can't have spaces. Try ${camel(name)}` : "A name can only have letters and numbers";
  if (/\W/.test(name)) return "A name can only have letters and numbers";
  if (TAKEN.has(name)) return `Java already uses the word ${name}. Pick another name`;
  if (known.includes(name)) return `You already have one called ${name}. Pick another name`;
  if (wanted && eq < 0 && name !== goal.name) return goal.name.startsWith(name) ? `Keep going: ${goal.name}` : goal.mixed(name);
  if (eq < 0) return wanted ? "Now an =" : "Then = and what to store";
  const after = rest.slice(eq + 1);
  if (after[0] === "=") return "Just one =";
  const v = after.trim();
  if (!v || v === ";") return wanted ? goal.value : VALUE[kind];
  if (/[“”‘’]/.test(v)) return "Those are curly quotes. Java needs straight ones: \"";

  if (kind === "String") {
    if (v[0] === "'") return "Use double quotes: \"";
    if (v[0] !== '"') return known.some(k => v.startsWith(k)) ? null : `Put quotes around it, like "${v.replace(/;$/, "").replace(/"/g, "").slice(0, 14)}"`;
    const close = v.indexOf('"', 1);
    if (close < 0) return "Close it with another \"";
    const tail = v.slice(close + 1).trim();
    return !tail ? "Finish with a ;" : tail[0] === ";" ? more(tail.slice(1), [...known, name]) : tail[0] === "+" ? null : "Put all the words inside the quotes";
  }
  if (kind === "char") return null;
  if (v.includes('"')) return /^"/.test(v) ? `Take off the quotes. ${kind === "boolean" ? "true and false aren't words" : "They're for words"}` : "Just the number, nothing after it";
  const semi = v.indexOf(";"), b = (semi < 0 ? v : v.slice(0, semi)).trim(), done = () => semi < 0 ? "Finish with a ;" : more(v.slice(semi + 1), [...known, name]);
  if (kind === "boolean") {
    if (b === "true" || b === "false") return done();
    if (/^(true|false)$/i.test(b)) return `Use ${b.toLowerCase()}, with no capitals`;
    if (semi < 0 && ["true", "false"].some(w => w.startsWith(b))) return VALUE.boolean;
    return /[<>=!&|]/.test(b) || known.includes(b) ? null : "It has to be true or false";
  }
  if (b === "true" || b === "false") return "true and false need a boolean";
  if (/^-?\d+(,\d+)+$/.test(b)) return kind === "double" || kind === "float" ? "Use a point, not a comma" : "Leave out the comma";
  if (/^-?\d+[lL]?$/.test(b)) return kind === "int" && Math.abs(parseInt(b)) > 2147483647 ? "That's too big for an int. It stops at 2147483647" : done();
  if (/^-?(\d+\.\d*|\.\d+)$/.test(b)) return kind === "int" || kind === "long" ? "That has a decimal point. Use double" : kind === "float" ? "Put an f after the number" : done();
  if (/^-?[\d.]+[fFdD]$/.test(b)) return kind === "int" ? "An int has to be a whole number" : done();
  if (/^-?\d*\.\d*\.[\d.]*$/.test(b)) return "A number can only have one decimal point";
  if (/^-?[\d.]+\s*['a-zA-Z]/.test(b)) return "Just the number, nothing after it";
  if (/^-$/.test(b)) return VALUE[kind];
  if (/^[A-Za-z]\w*$/.test(b) && !known.includes(b)) return "This has to be a number, not a word";
  return /[-+*/(]\s*$/.test(b) ? "Finish the math" : semi < 0 ? "Finish with a ;" : null;
}
const more = (rest, known) => clean(rest).replace(/;/g, "").trim() ? declaration(rest, known) : null;

/** A whole page of variables. Returns [row, what to say] for the first line that needs something. */
export function variablesCoach(code, goal = null) {
  const lines = code.split("\n"), known = [];
  for (const [row, text] of lines.entries()) {
    if (!clean(text).trim()) continue;
    const say = declaration(text, known, goal);
    if (say) return [row, say];
    for (const [, name] of text.matchAll(/\b(?:int|double|float|boolean|String|long|char)\s+(\w+)\s*=/g)) known.push(name);
  }
  return known.length || code.trim() ? null : [lines.length - 1, FIRST];
}

const forParts = (inside, until) => {
  const parts = inside.split(";");
  if (parts.length < 2) return /^\s*int\s+\w+\s*=\s*\d+\s*,/.test(inside) ? "Use ; between the parts, not a comma" : /^\s*int\s+\w+\s*=\s*\d+\s*$/.test(inside) ? "Now a ;" : "First, where i starts: int i = 0;";
  if (parts.length < 3) return /[<>]=?\s*(\d+|\w+\s*\.\s*length(\s*-\s*1)?)\s*$/.test(parts[1]) ? "Now a ;" : until ? `Next, how long to keep going: ${until}` : "Next, how long to keep going";
  return parts[2].trim() ? "Close it with a )" : "Last, add 1 to i: i++";
};
/** Writing an if or a loop. words: what it can start with. body: what goes inside it. sample: a name to check. */
export function blockCoach(code, {words, body, names = [], until = ""}) {
  const lines = code.split("\n"), first = `Start with ${words.join(" or ")}`;
  // skip the variables at the top
  const top = lines.findIndex(l => clean(l).trim() && !/^\s*(int|double|boolean|String|float)\b/.test(l));
  if (top < 0) return [lines.length - 1, first];
  const line = clean(lines[top]).trim(), word = line.match(/^\w*/)[0], say = text => [top, text];
  if (!words.includes(word)) {
    if (words.includes(word.toLowerCase())) return say(`It's ${word.toLowerCase()}, with no capitals`);
    return word === line && words.some(w => w.startsWith(word)) || !word ? say(first) : names.includes(word) ? null : say(first);
  }
  const rest = lines.map((l, i) => i < top ? "" : clean(l)).slice(top).join("\n").trimStart().slice(word.length), t = rest.trimStart();
  if (!t) return say(word === "for" ? "Now a (" : "Now ( and what to check");
  if (t[0] !== "(") return say("What it checks goes inside ( )");
  let depth = 0, end = -1;
  for (let i = 0; i < t.length && t[i] !== "{" && t[i] !== "\n"; i++) { if (t[i] === "(") depth++; if (t[i] === ")" && --depth === 0) { end = i; break; } }
  const inside = t.slice(1, end < 0 ? t.search(/[{\n]|$/) : end);
  if (word === "for") {
    const next = forParts(inside, until);
    if (end < 0 || next !== "Close it with a )") return say(next);
  } else {
    if (!inside.trim()) return say(`Now what to check, like ${names[0]}`);
    if (/[^<>=!]=[^=]/.test(inside + " ")) return say("To check if it's the same, use two: ==");
    if (/^\s*\w+\s*$/.test(inside)) return say("Now > or < and a number");
    if (/[<>=]\s*$/.test(inside)) return say("Now a number");
    if (end < 0) return say("Close it with a )");
  }
  const tail = t.slice(end + 1).trimStart();
  if (tail[0] === ";") return say("Take out this ;");
  if (tail[0] !== "{") return tail ? null : say("Now a {");
  let level = 0, stop = -1;
  for (let i = 0; i < tail.length; i++) { if (tail[i] === "{") level++; if (tail[i] === "}" && --level === 0) { stop = i; break; } }
  const inner = tail.slice(1, stop < 0 ? undefined : stop), rows = lines.length;
  let row = top + 1;
  while (row < rows - 1 && !clean(lines[row]).trim() && inner.trim()) row++;
  if (!inner.trim()) return [row < rows && !clean(lines[row]).trim() ? row : top, body];
  const last = inner.trimEnd().split("\n").length - 1 + top, text = clean(lines[Math.min(last, rows - 1)]).trim();
  const again = inner.match(/\b(?:int|double|boolean|String)\s+(\w+)\s*=/);
  if (again && names.includes(again[1])) return [lines.findIndex((l, i) => i > top && l.includes(again[0])), `Just ${again[1]}, without the kind`];
  if (!/[;{}]$/.test(text)) return [Math.min(last, rows - 1), /^\w+$/.test(text) ? names.includes(text) ? "Now = and what to store" : body : /[=+\-*/]$/.test(text) ? "Keep going" : "Finish with a ;"];
  return stop < 0 ? [rows - 1, "Close it with a }"] : null;
}

/** Writing a method after runOpMode. name: what to call it. body: what to say when it's empty. */
export function methodCoach(code, {name, body}) {
  const lines = code.split("\n"), text = lines.map(clean).join("\n"), main = text.search(/\brunOpMode\b/), open = text.indexOf("{", main);
  if (main < 0 || open < 0) return null;
  let depth = 0, end = -1;
  for (let i = open; i < text.length; i++) { if (text[i] === "{") depth++; if (text[i] === "}" && --depth === 0) { end = i + 1; break; } }
  if (end < 0) return null;
  const after = text.slice(end), t = after.trim().replace(/^public\s+|^private\s+/, ""), rowOf = i => text.slice(0, i).split("\n").length - 1;
  if (new RegExp(`\\bvoid\\s+${name}\\b`).test(text.slice(0, main))) return null;                  // it's above runOpMode, which is fine too
  if (!t) return [lines.length - 1, "Start with void"];
  const top = rowOf(end + after.search(/\S/)), say = s => [top, s];
  const [, kind, rest = ""] = t.match(/^(\w+)([^]*)$/) || [];
  if (!kind) return say("Start with void");
  if (kind !== "void") return kind.toLowerCase() === "void" ? say("It's void, with no capitals") : "void".startsWith(kind) ? say("Start with void") : ["int", "double", "boolean", "String"].includes(kind) ? say("It doesn't give anything back, so use void") : say(kind === name ? `Put void in front of ${name}` : "Start with void");
  const [, called, tail = ""] = rest.match(/^\s+(\w+)([^]*)$/) || [];
  if (!called) return say(`Now its name, ${name}`);
  if (called !== name) return name.startsWith(called) && !tail.trim() ? say(`Keep going: ${name}`) : new RegExp(`\\bvoid\\s+${name}\\b`).test(tail) ? null : say(called.toLowerCase() === name.toLowerCase() ? `Check the capitals: ${name}` : `Call it ${name}`);
  let u = tail.trimStart();
  if (u[0] !== "(") return say("Now ( )");
  const close = u.indexOf(")");
  if (close < 0) return say("Close it with a )");
  if (u.slice(1, close).trim()) return say("Nothing goes in the ( ) this time");
  u = u.slice(close + 1).trimStart();
  if (u[0] === ";") return say("Take out this ;");
  if (u[0] !== "{") return u ? null : say("Now a {");
  const stop = u.indexOf("}"), inner = u.slice(1, stop < 0 ? undefined : stop);
  const start = text.trimEnd().length - u.trimEnd().length + 1, row = rowOf(start);
  if (!inner.trim()) return [!clean(lines[row + 1] ?? "x").trim() ? row + 1 : row, body, stop >= 0];
  const lastRow = rowOf(start + inner.trimEnd().length), end_ = inner.trimEnd();
  if (!/[;}]$/.test(end_)) return [lastRow, /[=+\-*/]$/.test(end_) ? "Keep going" : "Finish with a ;"];
  return stop < 0 ? [lines.length - 1, "Close it with a }"] : null;
}

/** A Java error in plain words. text: the line it's on. lines: all of them. */
export function explain({message, hint}, n, lines) {
  const text = lines[n - 1] || "", code = lines.map(clean).join("\n").replace(/"[^"\n]*"/g, ""), count = c => code.split(c).length - 1;
  const at = (row, say) => `Line ${row}: ${say}${/[.:";]$/.test(say) ? "" : "."}`;
  if (count("}") !== count("{")) return count("}") > count("{") ? "There's an extra } in your code. Every } needs its own {." : "There's a } missing. Every { needs a } after it.";
  if (/lossy conversion from \w+ to int/.test(message)) return at(n, 'This number has a decimal point, but an int has to be a whole number. Java calls this a "lossy conversion"');
  if (/lossy conversion from int to Double|int cannot be converted to Double/.test(message)) return at(n, "A Double needs a decimal point, like 1.0 instead of 1");
  if (/lossy conversion from double to float/.test(message)) return at(n, "A float needs an f after the number, like 1.0f");
  if (/by zero/.test(message)) return at(n, "You can't divide a whole number by 0. Not even Java can");
  const empty = message.match(/NullPointerException: ([\w.]+) is null/)?.[1];
  if (empty && new RegExp(`\\b${empty}\\s*=\\s*\\w+\\s*\\.\\s*(left|right)\\b`).test(code)) return at(n, `${empty} is null, so there's no pile there to look at`);
  if (/(^|\.)(left|right)$/.test(empty || "")) return at(n, `${empty} is null, so there's no pile there yet`);
  if (empty) return at(n, `${empty} is null, so there's nothing in it to use. Put something in it with new first`);
  const unset = message.match(/variable (\w+) might not have been initialized/)?.[1];
  if (unset) { const kind = code.match(new RegExp(`\\b([A-Z]\\w*)\\s+${unset}\\s*;`))?.[1]; return at(n, `${unset} doesn't have anything in it yet${kind ? `. Make one with new: ${kind} ${unset} = new ${kind}();` : ""}`); }
  const build = message.match(/^method ([A-Z]\w*) cannot be applied to given types/)?.[1];
  if (build) return at(n, `What's in the ( ) after new ${build} doesn't match the constructor. Look at ${build}( ) in the class to see what it needs`);
  const [, listed, does] = text.match(/\b(\w+)\s*\.\s*(get|set|remove|add)\s*\(/) || [];
  if (/^IndexOutOfBounds/.test(message) && listed) {
    const [, k, n_] = message.match(/Index (-?\d+) out of bounds for length (\d+)/);
    return at(n, +n_ === 0 ? `${listed} is empty, so there's nothing in it to ${does === "remove" ? "take out" : does}` : `There's no number ${k} in ${listed}. It has ${n_} thing${+n_ === 1 ? "" : "s"} in it, ${+n_ === 1 ? "and that one is number 0" : `numbered 0 to ${n_ - 1}`}`);
  }
  if (/ArrayList/.test(message) || /\bArrayList\b/.test(text)) {   // mixing up a list and an array, mostly
    const [, name, spot, set] = text.match(/\b(\w+)\s*\[\s*([^\]]*?)\s*\]\s*(=(?!=))?/) || [];
    if (/array required/.test(message) && name) return at(n, `[ ] only works on arrays. ${name} is an ArrayList, so ${set ? `change what's in it with ${name}.set(${spot}, ...)` : `use ${name}.get(${spot})`}`);
    const of = text.match(/\b(\w+)\s*\.\s*(?:length|size)\b/)?.[1];
    if (/variable (length|size)\b/.test(message) && of) return at(n, `${/length/.test(message) ? "An ArrayList doesn't have length" : "size needs ( ) after it"}. Use ${of}.size()`);
    const plain = message.match(/required a class, found (\w+)/)?.[1], big = {int: "Integer", double: "Double", boolean: "Boolean"}[plain];
    if (big) return at(n, `An ArrayList can't have ${plain} inside the < >. Use ${big}`);
    if (/method add .*cannot be applied/.test(message)) return at(n, /got \(int\)/.test(hint) ? "This list is for numbers with a decimal point, so write it like 1.0 instead of 1" : /got \(double\)/.test(hint) ? "This list is for whole numbers, so it can't have a decimal point" : "Put one thing in the ( ), the one you want to add, and it has to be the kind that's in the < >");
    if (/method set .*cannot be applied/.test(message)) return at(n, "set needs two things in the ( ): which number to change, then what to change it to");
    if (/method (get|remove) .*cannot be applied/.test(message)) return at(n, `${message.match(/method (\w+)/)[1]} needs one thing in the ( ): which number it is`);
  }
  const [, index, size] = message.match(/Index (-?\d+) out of bounds for length (\d+)/) || [];
  if (index !== undefined) {
    const name = text.match(/\b(\w+)\s*\[/)?.[1] || "This array";
    return at(n, +size === 0 ? `${name} is empty, so there's nothing in it to get` : +index < 0 ? `There's no ${name}[${index}]. The first spot is ${name}[0]` : `There's no ${name}[${index}]. The array only has ${size} spot${+size === 1 ? "" : "s"}, numbered 0 to ${size - 1}`);
  }
  const planned = [...code.matchAll(/\b(?:class|enum)\s+(\w+)/g)].map(m => m[1]);
  for (const row of [n, n - 1]) {                            // Java often notices a line late
    const line = lines[row - 1];
    if (/^\s*(void\b|[A-Za-z]\w*\s+\w+\s*\()/.test(line || "")) continue;                 // that's a method
    if (planned.includes(line?.match(/^\s*(\w+)/)?.[1])) continue;                          // a kind they made with a class
    if (!line || !/^\s*[A-Za-z]\w*\s+[A-Za-z_\d]/.test(line) || /^\s*(if|for|while|else|return|new)\b/.test(line)) continue;
    const say = declaration(line);
    if (say && say !== FIRST) return at(row, say);
  }
  if (/^\s*void\s+\w+\s*(\{|$)/.test(text)) return at(n, "A method needs ( ) after its name");
  if (/class Void\b/.test(message)) return at(n, "It's void, with no capitals");
  if (/missing method body/.test(message)) return at(n, "Take out the ; before the {, or the method ends right there");
  if (/^method \w+\(.*already defined/.test(message)) return at(n, `You already have a method called ${message.match(/method (\w+)/)[1]}. Take one out, or give it a different name`);
  if (/<identifier> expected/.test(message) && !/\bvoid\b/.test(text)) return at(n, "This line isn't inside a method, so Java doesn't know when to run it. Move it between the { and } of runOpMode");
  if (/not a statement/.test(message) && /^\s*\w+\s*;/.test(text)) return at(n, "To run a method, it needs ( ) after its name");
  if (/theOpMode/.test(message) && /cannot find/.test(message)) return "Java starts at runOpMode, so your code needs one. Put it back, or press Start over.";
  if (/kept calling itself|StackOverflowError/.test(message)) { const name = message.match(/(\w+)\(\) kept/)?.[1] || text.match(/\b(\w+)\s*\(/)?.[1] || "This method"; return at(n, `${name} calls itself, and it never stops, so Java ran out of room. Take that call out, or make each call get closer to where it stops`); }
  if (/missing return statement/.test(message)) { const [, name, kind] = hint?.match(/^(\w+)\(\) promises to return an? (\w+)/) || []; return `${name} says ${kind}, so it has to return ${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}. If it has nothing to give back, it should say void.`.replace("theOpMode", "runOpMode"); }
  if (/unexpected return value/.test(message)) return at(n, "This method says void, so it can't return anything");
  if (/void' type not allowed/.test(message)) return at(n, "That method says void, so it doesn't give anything back to store");
  if (/cannot be applied to given types/.test(message)) return at(n, "What's in the ( ) doesn't match what the method needs. Check the ( ) where the method is written");
  if (/illegal start of expression/.test(message) && /\bvoid\b/.test(text)) return at(n, "A method can't go inside another method. Move it below the } of the one above it");
  const word = text.match(/\b(if|while|for)\b/)?.[1];
  if (/int cannot be converted to boolean/.test(message) && word) return at(n, "To check if two numbers are the same, use two equals signs: ==");
  if (/'\(' expected/.test(message) && word) return at(n, `What comes after ${word} has to go inside ( )`);
  if (/';' expected/.test(message) && /\bfor\b.*,/.test(text)) return at(n, "A for loop has semicolons between its parts, not commas");
  if (/not a statement|';' expected/.test(message) && /\belse\s*\(/.test(text)) return at(n, "An else doesn't check anything, so take out the ( ) part");
  if (/';' expected/.test(message) && !/;\s*$/.test(clean(text))) return at(n, "It needs a ; at the end");
  if (/already defined/.test(message)) { const name = message.match(/variable (\w+)/)?.[1]; return at(n, `You already made ${name}. To change it, leave off the first word and start the line with ${name}`); }
  const [, missing, plan] = message.match(/cannot find symbol: (?:method|variable) (\w+)(?:\(.*?\))? in class ([A-Z]\w*)/) || [];
  if (missing && !/^(Classes|Methods|Kinds|Variables|Wheels|Drive)$/.test(plan)) return at(n, `${plan} doesn't have ${message.includes("method") ? `a ${missing} method` : `anything called ${missing}`} yet. Add it to the class, or check the spelling`);
  const lost = message.match(/cannot find symbol: (?:variable|class|method) (\w+)/)?.[1];
  if (lost) { const close = hint?.match(/Did you mean '(\w+)'/)?.[1]; return at(n, close ? `Java doesn't know ${lost}. Did you mean ${close}?`.replace(/\?$/, "?") : `Java doesn't know what ${lost} is. Check the spelling, or make it first`).replace("?.", "?"); }
  return `Line ${n}: ${message}${hint ? ". " + hint : ""}`;
}
