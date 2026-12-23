// Plays back code that already ran, one piece at a time: it highlights what's running, says what that did, and hands the picture the
// variables from that moment. java.js wrote down the pieces: {kind, from, to, ok, loop: [from, to], vars: [{name, kind, value}]}.
const times = n => `${n} time${n === 1 ? "" : "s"}`;

const WAITING = {className: "waiting", startStyle: "waiting-start", endStyle: "waiting-end"};
const isMain = e => /^(run|the)OpMode$/.test(e.name);
/** While Java is inside a method, keeps track of the line it has to come back to. Give it each piece in order. */
function callers() {
  const stack = [];
  let last = null;
  return e => {
    const back = stack.at(-1) || null;
    if (e.kind === "enter") { stack.push(last); last = null; return stack.at(-1); }
    if (e.kind === "leave" || e.kind === "return") stack.pop();
    if (e.from !== undefined) last = [e.from, e.to];
    return back;
  };
}
/** Lights up each line as it really runs, for the motors. note: where to say what it's doing. */
export function createFollower(cm, note, offset, seconds = 1.6) {
  let marks = [];
  const clear = () => { for (const m of marks) m.clear(); marks = []; };
  return {
    clear() { clear(); note.textContent = ""; },
    vars: null,
    /** the variables right now, for the picture */
    view() { return this.vars?.length ? {boxes: this.vars, values: Object.fromEntries(this.vars.map(v => [v.name, v.value]))} : null; },
    start(session, source) {
      const back = callers();
      this.clear();
      this.vars = null;
      session.rt.onLine = e => {
        if (e.from >= offset && e.to <= offset + source.length) this.vars = e.vars;
        if (e.from < offset || e.to > offset + source.length) { this.clear(); return 0; }         // their part is over
        const at = {...e, from: e.from - offset, to: e.to - offset}, from = back(at);
        clear();
        if (cm.getValue() !== source) { note.textContent = ""; return 0; }
        const light = ([a, b], className) => marks.push(cm.markText(cm.posFromIndex(a), cm.posFromIndex(b), {className}));
        if (from) marks.push(cm.markText(cm.posFromIndex(from[0]), cm.posFromIndex(from[1]), WAITING));
        light([at.from, at.to], "running");
        note.textContent = about(at, source);
        return seconds;
      };
    }
  };
}
/** What a line is about to do. */
export function about(e, source) {
  if (e.kind === "enter" || e.kind === "leave") return describe(e, source);
  const code = source.slice(e.from, e.to), [, name, inside] = code.match(/^([\w.]+)\s*\(([^;]*)\)\s*;?$/) || [];
  if (e.kind === "back") return `${name || "The method"} is done, so Java is back here, ready for the next line.`;
  const now = Object.fromEntries(e.vars.map(v => [v.name, v.value])), [, minus, word] = inside?.trim().match(/^(-?)\s*(\w+)$/) || [], n = word && Object.hasOwn(now, word) ? (minus ? -1 : 1) * now[word] || 0 : inside;
  if (/\.setPower$/.test(name)) return `${name.split(".")[0]} gets ${n}.`;
  if (name === "sleep") return `This waits ${n / 1000} second${+n === 1000 ? "" : "s"}. Everything stays how it is until it's done.`;
  const [, test, kind, state] = code.match(/^(\w+)\s*==\s*(\w+)\.(\w+)$/) || [];
  if (test && e.kind === "if") return now[test] === state ? `${test} is ${state}, so it runs the part inside.` : `${test} is ${now[test]}, not ${state}, so it skips this part.`;
  const [, to, named] = code.match(/^(?:\w+\s+)?(\w+)\s*=\s*\w+\.(\w+)\s*;?$/) || [];
  if (to && /^[A-Z_]+$/.test(named)) return `${to} ${e.kind === "local" ? "starts as" : "changes to"} ${named}.`;
  if (e.kind === "check" && /opModeIsActive/.test(code)) return "The robot is on, so it goes around the loop.";
  const [, set, value] = code.match(/^(?:\w+\s+)?(\w+)\s*=\s*(-?[\d.]+|true|false|"[^"]*")\s*;?$/) || [];
  if (set) return `${set} is now ${value}.`;
  return name && !name.includes(".") ? `This calls ${name}${n ? ` with ${n}` : ""}, so Java jumps down to it.` : "Java runs this line.";
}

/** What one piece did, in words. before: the variables just before it. first: is this the first time the loop is checked? */
export function describe(e, source, before = [], first = true) {
  if (e.say) return e.say;
  const code = source.slice(e.from, e.to), was = Object.fromEntries(before.map(v => [v.name, v.value])), now = Object.fromEntries(e.vars.map(v => [v.name, v.value]));
  if (e.tree && e.kind === "if") {                            // is there a pile on that side?
    const [, side, op] = code.match(/^(left|right)\s*(==|!=)\s*null$/) || [];
    if (side) return `${e.ok === (op === "==") ? `There's no pile on the ${side}` : `There's a pile on the ${side}`}, so it ${e.ok ? "runs" : "skips"} the part inside.`;
  }
  if (e.tree && e.kind === "check") {                         // is there still a pile on that side of the one it's at?
    const [, side, op] = code.match(/^at\s*\.\s*(left|right)\s*(==|!=)\s*null$/) || [], pile = fields(now.at)?.balls;
    if (side && pile) return `There's ${e.ok === (op === "!=") ? "a" : "no"} pile on the ${side} of ${pile}, so ${e.ok ? "it keeps going." : "the loop stops."}`;
  }
  if (e.kind === "check" || e.kind === "if") {
    const thing = (all, w, k) => lined(now[w])?.[/^\d+$/.test(k) ? +k : +now[k]] ?? all;
    const item = (w, k) => { const list = /^\{.*\}$/.test(now[w] || "") ? now[w].slice(1, -1).split(", ") : null, at = /^\d+$/.test(k) ? +k : +now[k]; return list && Number.isInteger(at) && at >= 0 && at < list.length ? list[at] : null; };
    const filled = code.replace(/\b(\w+)\s*\.\s*size\s*\(\s*\)/g, (all, w) => lined(now[w])?.length ?? all).replace(/\b(\w+)\s*\.\s*get\s*\(\s*(\w+)\s*\)/g, thing).replace(/\b(\w+)\s*\[\s*(\w+)\s*\]/g, (all, w, k) => item(w, k) ?? all).replace(/\b(\w+)\s*\.\s*(\w+)\b(?!\s*\()/g, (all, w, f) => fields(now[w])?.[f] ?? all).replace(/\b(\w+)\s*\.\s*length\b/g, (all, w) => /^\{/.test(now[w] || "") ? String(count(now[w])) : all).replace(/"[^"]*"|\b[A-Za-z_]\w*\b(?!\s*\()/g, w => Object.hasOwn(now, w) && !fields(now[w]) ? now[w] : w);
    const said = filled === code ? `This is always ${e.ok}` : `${filled} is ${e.ok}`;
    if (e.kind === "if") return `${said}, so it ${e.ok ? "runs" : "skips"} the part inside.`;
    return `${said}, so ${e.ok ? first ? "it goes in the loop." : "it goes around again." : first ? "it never goes in the loop." : "the loop stops."}`;
  }
  if (e.kind === "call") return `This calls ${e.name}${e.args.length ? ` with ${e.args.join(" and ")}` : ""}, so Java jumps down to it.`;
  const pile = e.tree && e.nodes?.find(n => n.id === e.self)?.balls;
  if (e.kind === "enter" && pile) return `Java goes into ${e.name} for the pile with ${pile}. In here, balls is ${pile}${e.given.map(g => ` and ${g.name} is ${g.value}`).join("")}.`;
  if (e.kind === "leave" && pile) return `That's the end of ${e.name} for the pile with ${pile}, so Java goes back to the line that called it.`;
  if (e.kind === "enter" && e.owner) { const f = Object.keys(fields(e.owner.value) || {}); return `Java goes into ${e.name} for ${e.owner.name}.${f.length ? ` In here, ${f.map(k => `${k} means ${e.owner.name}.${k}`).join(", and ")}.` : ""}`; }
  if (e.kind === "enter") return isMain(e) ? "Java starts here, at runOpMode." : `Java goes into ${e.name}.${e.given.length ? ` In here, ${e.given.map(g => `${g.name} is ${g.value}`).join(" and ")}.` : ""}`;
  if (e.kind === "leave") return isMain(e) ? "That's the end of runOpMode, so the program is done." : `That's the end of ${e.name}, so Java goes back to the line that called it.`;
  if (e.kind === "return") return e.value === undefined ? "return gets out of the method." : `This sends ${e.value} back to the line that called it.`;
  if (e.tree && (e.kind === "local" || e.kind === "expr")) {
    const [, to] = code.match(/^(?:Pile\s+)?(at)\s*=/) || [], [, spot, n] = code.match(/^(?:Pile\s+)?([\w.]+)\s*=\s*new\s+Pile\s*\(\s*(\w+)\s*\)/) || [];
    if (to) return fields(now.at) ? `at ${e.kind === "local" ? "starts at" : "moves to"} the pile with ${fields(now.at).balls}.` : "at is null. There's no pile there.";
    const [, ran] = code.match(/^\w+\s*\.\s*(\w+)\s*\([^;]*\)\s*;?$/) || [];
    if (ran) return `${ran} is done, so Java is back here, ready for the next line.`;
    if (/^sign\s*=/.test(code)) return `Now the sign says ${e.seen.find(v => v.name === "sign")?.value.trim() || "nothing"}.`;
    if (spot) return `This makes a pile with ${now[n] ?? n} and stores it in ${spot}${pile ? ` of the pile with ${pile}` : ""}.`;
  }
  const [, row, does, which] = code.match(/^(\w+)\s*\.\s*(set|remove|add)\s*\(\s*(\w+)\b/) || [], old = lined(was[row]), here = lined(now[row]), k = /^\d+$/.test(which) ? +which : +(was[which] ?? now[which]);
  if (e.kind === "expr" && old && here && /^ArrayList/.test(e.vars.find(v => v.name === row).kind)) {
    if (does === "set" && k in old) return `Number ${k} goes from ${old[k]} to ${here[k]}.`;
    if (does === "remove" && here.length === old.length - 1) return `This takes out number ${k}, which was ${old[k]}.${k < here.length ? " Everything after it moves down one." : ""}`;
    if (does === "add" && !old.length) return `${row} was empty. Now it has ${here[0]} in it.`;
    if (does === "add" && here.length === old.length + 1 && !/^[^(]*\([^()]*,/.test(code)) return `This puts ${here.at(-1)} at the end, as number ${old.length}.`;
  }
  const [, who, did] = code.match(/^(\w+)\s*\.\s*(\w+)\s*\([^;]*\)\s*;?$/) || [];
  if (did && e.kind === "expr" && fields(now[who])) return `${did} is done, so Java is back here. Now ${who} has ${said(now[who])}.`;
  const done = code.match(/^(\w+)\s*\([^;]*\)\s*;?$/)?.[1];
  if (done && e.kind === "expr") return `${done} is done, so Java is back here, ready for the next line.`;
  if (e.kind === "break") return "break gets out of the loop.";
  const [, obj, field] = code.match(/^(\w+)\s*\.\s*(\w+)\s*(?:[-+*/%]?=|\+\+|--)/) || [];
  if (obj && fields(now[obj])) {                               // one variable inside an object
    const from = fields(was[obj])?.[field], to = fields(now[obj])[field];
    if (to !== undefined) return from === undefined || from === to ? `${obj}.${field} is ${to}.` : `${obj}.${field} goes from ${from} to ${to}.`;
  }
  const [, list, at] = code.match(/^(\w+)\s*\[\s*(\w+)\s*\]\s*(?:[-+*/%]?=|\+\+|--)/) || [];
  if (list && /^\{/.test(now[list] || "")) {                      // one spot in an array
    const i = /^\d+$/.test(at) ? +at : +(was[at] ?? now[at]), from = spots(was[list])[i], to = spots(now[list])[i];
    if (to !== undefined) return from === undefined || from === to ? `${list}[${i}] is ${to}.` : `${list}[${i}] goes from ${from} to ${to}.`;
  }
  const [name] = code.match(/^(?:\+\+|--)?\s*(?:\w+\s+)?(\w+)\s*(?:$|[-+*/%]?=|\+\+|--)/)?.slice(1) || [], changed = e.vars.find(v => v.name === name) || e.vars.find(v => was[v.name] !== v.value);
  if (!changed) return e.kind === "local" ? "This makes a variable with nothing in it yet." : "";
  if (e.kind === "local" && fields(changed.value)) return `This makes a new ${changed.kind} and stores it in ${changed.name}. It has ${said(changed.value)}.`;
  if (e.kind === "local" && changed.value === "null") return `${changed.name} is null, so there's nothing in it.`;
  if (e.kind === "local" && changed.value === "[]") return `${changed.name} starts out empty.`;
  if (e.kind === "local") return `${changed.name} starts ${/\[\]$/.test(changed.kind) ? "as" : "at"} ${changed.value}.`;
  return was[changed.name] === changed.value ? `${changed.name} is still ${changed.value}.` : `${changed.name} goes from ${was[changed.name]} to ${changed.value}.`;
}

/** "Pile{balls=3, color=red}" as {balls: "3", color: "red"}, or null */
const fields = text => { const m = /^[A-Z]\w*\{(.*)\}$/.exec(text || ""); return m ? Object.fromEntries(m[1].split(", ").map(f => [f.slice(0, f.indexOf("=")), f.slice(f.indexOf("=") + 1)])) : null; };
const said = text => Object.entries(fields(text)).map(([k, v]) => `${k} = ${v}`).join(" and ");
/** "[3, 1]" as ["3", "1"], or null if it isn't a list */
const lined = text => /^\[.*\]$/.test(text || "") ? text.length > 2 ? text.slice(1, -1).split(", ") : [] : null;
const spots = text => /^\{.*\}$/.test(text || "") && text.length > 2 ? text.slice(1, -1).split(", ") : [], count = text => spots(text).length;

/** How many seconds each piece stays up. Slow enough to read what it says, and only a long loop speeds up in the middle. */
const SLOW = 7;
export function pace(i, count, endless) {
  if (i < SLOW) return 2.2;
  if (endless) return 1 / 12;
  if (i >= count - 2) return 2.2;
  if (count <= 26) return 1.7;
  return i < 11 ? 1.2 : Math.min(0.25, 8 / (count - 13));
}

/** Marks each piece with the line waiting for it to come back (e.back), and what's in the objects (see inObjects). */
export function follow(events, source) {
  const back = callers();
  const mine = [];                                           // the variables each waiting method had, since a method that calls itself has its own copy of each one
  for (const e of events) {
    e.back = back(e);
    if (!e.tree) continue;
    if (e.kind === "enter") mine.push([]);
    e.before = mine.at(-1);
    if (mine.length && e.kind !== "enter") mine[mine.length - 1] = e.vars;
    if (e.kind === "leave" || e.kind === "return") mine.pop();
  }
  if (!events.some(e => e.tree)) inObjects(events, source);      // tree.js already worked it out
  return events;
}
/** Inside a method called on an object, like b.add(), Java only sees that object's own variables. So the picture keeps showing
 *  the variables from before the call, with that object's variables changed to match: e.seen. e.owner on the enter: {name, value}. */
function inObjects(events, source) {
  const stack = [];
  let outside = [];
  for (const e of events) {
    if (e.kind === "enter") {
      const caller = source.slice(e.back?.[0] ?? 0, e.back?.[1] ?? 0).match(/^\s*(?:[\w\s]+=\s*)?(\w+)\s*\.\s*\w+\s*\(/)?.[1], mine = outside.find(v => v.name === caller && fields(v.value));
      stack.push(mine ? {name: caller, value: mine.value, outside} : null);
      if (mine) e.owner = {name: caller, value: mine.value};
    }
    const now = stack.at(-1);
    if (now) {
      const was = fields(now.value), here = Object.fromEntries(e.vars.map(v => [v.name, v.value]));
      now.value = `${now.value.match(/^\w+/)[0]}{${Object.keys(was).map(k => `${k}=${k in here ? here[k] : was[k]}`).join(", ")}}`;
      e.seen = now.outside.map(v => v.name === now.name ? {...v, value: now.value} : v);
    }
    if (e.kind === "leave" || e.kind === "return") { const done = stack.pop(); if (done) outside = done.outside.map(v => v.name === done.name ? {...v, value: done.value} : v); }
    else if (!now && e.kind !== "enter") outside = e.vars;
  }
}

/** Changes what the play button says, and its picture. */
export function playLabel(button, say) {
  if (button.lastElementChild.textContent === say) return;
  button.lastElementChild.textContent = say;
  button.dataset.shows = say === "Pause" ? "pause" : say === "Play" ? "play" : "again";
}

export function createPlayer(cm, bar, offset) {
  const [note, prev, play, next, seek] = ["note", "prev", "play", "next", "seek"].map(n => bar.querySelector(".run-" + n));
  let events = [], cut = false, source = "", endless = false, crashed = 0, i = -1, clock = 0, auto = true, ended = true, mark = null, wait = null, around = [], seen = false, far = -1, off = true;
  bar.hidden = false;

  const clear = () => { mark?.clear(); wait?.clear(); mark = wait = null; };
  function light([from, to], className) {
    clear();
    if (cm.getValue() === source && to <= source.length) mark = cm.markText(cm.posFromIndex(from), cm.posFromIndex(to), {className});
  }
  function show() {
    const e = events[i], fast = auto && !!around[i].loop && speed(i) < 0.5;
    if (fast) {                                              // too quick to follow each line, so light up the whole loop
      const loop = around[i].loop;
      if (loop && !(mark && mark.whole === loop.join())) { light(loop, "running-all"); if (mark) mark.whole = loop.join(); }
      note.textContent = endless ? `It's been around ${times(around[i].n)} and it's still going.` : `Going around again. That's ${times(around[i].n)}.`;
      return;
    }
    light([e.from, e.to], e.ok === false ? "running no" : "running");
    if (e.back && mark) wait = cm.markText(cm.posFromIndex(e.back[0]), cm.posFromIndex(e.back[1]), WAITING);
    note.textContent = describe(e, source, e.before || events[i - 1]?.vars, around[i].first);
  }
  function finish() {
    ended = true;
    clear();
    const loops = new Set(events.filter(e => e.loop).map(e => e.loop.join())), n = around.at(-1)?.n || 0;
    const calls = events.filter(e => e.kind === "call"), one = new Set(calls.map(e => e.name)).size === 1;
    if (crashed) {                                           // light up the line it stopped on
      const lines = source.split("\n"), text = lines[crashed - 1];
      if (text !== undefined) { const from = lines.slice(0, crashed - 1).join("\n").length + (crashed > 1) + text.search(/\S|$/); light([from, from + text.trim().length], "running no"); }
      note.textContent = "Java stops on this line with an error. Read the message under the code.";
      return;
    }
    note.textContent = endless ? "It would keep going forever." : calls.length ? `Done.${one && !cut ? ` ${calls[0].name} ran ${times(calls.length)}.` : ""}` : !loops.size ? events.some(e => e.ok === false) ? "Done. It skipped the part inside." : "Done. Each line only ran once." : loops.size > 1 || cut ? "Done." : n ? `Done. The loop went around ${times(n)}.` : "Done. The loop never ran.";
  }
  /** a long loop speeds up, but calls that aren't in a loop, like recursion, stay slow enough to follow, unless there are hundreds */
  const speed = k => around[k]?.loop || events.length > 120 ? pace(k, events.length, endless) : Math.max(0.7, pace(k, events.length, endless));
  function forward() {
    if (i + 1 >= events.length) { seen ||= far >= i; return finish(); }
    if (++i === far + 1) far = i;
    show();
  }
  function rewind(on) { i = far = -1; clock = 0.4; ended = !events.length; off = false; auto = on; clear(); note.textContent = ""; label(); }
  const watching = () => !ended && auto && !(endless && i > SLOW + 36);
  /** Makes the buttons match what's happening. off: they changed the code, so there's nothing to go back through until it runs again. */
  function label() {
    const none = !events.length || cm.getValue() !== source, going = !ended && auto;
    playLabel(play, none || off ? "Play" : ended ? "Play again" : going ? "Pause" : "Play");
    play.disabled = next.disabled = seek.disabled = none;
    prev.disabled = none || off || !ended && i <= 0;
    seek.max = events.length;                                // 0 is before the first piece, and the last spot is when it's done
    seek.value = off ? 0 : ended ? events.length : i + 1;
    seek.style.setProperty("--at", `${events.length ? seek.value / events.length * 100 : 0}%`);
    seek.setAttribute("aria-valuetext", note.textContent || "Before the first line");
  }
  /** stops on piece k and stays there */
  function jump(k) {
    auto = ended = off = false;
    i = Math.max(0, Math.min(k, events.length - 1));
    if (i === far + 1) far = i;
    show();
  }

  play.addEventListener("click", () => {
    if (ended || off) rewind(true);
    else { auto = !auto; clock = auto ? 0.2 : 0; if (i >= 0) show(); }
    label();
  });
  next.addEventListener("click", () => { if (ended || off) rewind(false); auto = false; forward(); label(); });       // from the end, it starts at the top again
  prev.addEventListener("click", () => { jump(ended ? events.length - 1 : i - 1); label(); });
  seek.addEventListener("input", () => {
    const k = +seek.value - 1;
    if (k === events.length - 1 && !endless) { i = k; off = false; auto = false; finish(); } else jump(k);
    label();
  });
  return {
    /** crashed: the line it stopped on with an error, counting from 1, or 0 */
    start(trace, code, stuck, crashed_ = 0) {
      source = code; endless = stuck; crashed = crashed_; cut = trace.length >= 4000;        // java.js stops writing there, so there's no telling how many times it went around
      events = trace.filter(e => e.from >= offset && e.to <= offset + code.length).map(e => ({...e, from: e.from - offset, to: e.to - offset, loop: e.loop?.map(n => n - offset)}));
      let n = 0, loop = null;
      seen = false;
      follow(events, code);
      const turns = new Map();                              // how many times around each loop since Java last got to it. A loop inside a loop starts over.
      around = events.map(e => {
        let first = true;
        if (e.loop) { loop = e.loop; if (e.ok) n++; const k = loop.join(), t = turns.get(k) || 0; first = !t; turns.set(k, e.ok ? t + 1 : 0); }
        if (e.kind === "break" && loop) turns.delete(loop.join());
        return {n, loop, first};
      });
      rewind(true);
    },
    /** they're changing the code, so what's lit up doesn't match anymore */
    stop() { ended = off = true; clear(); note.textContent = ""; label(); },
    tick(dt) {
      if (ended || !auto) return;
      for (clock -= dt; clock <= 0 && !ended; clock += speed(i)) forward();
      label();
    },
    get endless() { return endless; },
    /** did they watch it all the way through, without skipping? */
    get seen() { return seen; },
    /** is it still on its way to the end? One that never ends only counts for the first few seconds. */
    get playing() { return watching(); },
    get busy() { return !ended && !(endless && i > SLOW + 36); },
    /** what `name` was set to each time around, so far */
    rounds(name) {
      const sets = new RegExp(`^(?:\\+\\+|--)?\\s*${name}\\b`);
      return events.slice(0, ended ? undefined : i + 1).filter((e, k) => e.kind === "expr" && around[k].n && sets.test(source.slice(e.from, e.to))).map(e => e.vars.find(v => v.name === name)?.value).filter(v => v !== undefined);
    },
    /** Every call to a method so far, for the picture: [{name, args, parent, state, value}]. state is running, waiting (for a
     *  call it made), done, or stopped (when there's an error). Null if nothing was called. */
    calls() {
      const nodes = [], stack = [];
      for (const e of events.slice(0, ended ? undefined : i + 1)) {
        if (e.kind === "enter" && !isMain(e)) {
          if (stack.length) stack.at(-1).state = "waiting";
          const node = {name: e.name, args: e.given.map(g => g.value).join(", "), parent: stack.at(-1)?.id ?? -1, state: "running", id: nodes.length};
          nodes.push(node);
          stack.push(node);
        } else if ((e.kind === "return" || e.kind === "leave" && !isMain(e)) && stack.length) {
          const node = stack.pop();
          node.state = "done";
          if (e.value !== undefined) node.value = e.value;
          if (stack.length) stack.at(-1).state = "running";
        }
      }
      if (ended && crashed && stack.length) stack.at(-1).state = "stopped";       // the rest are still waiting for it
      return nodes.length ? nodes : null;
    },
    /** the variables at this moment, or null when it's done */
    view() {
      if (ended && !endless && (!crashed || off)) return null;     // after a crash, it stays how it was when it stopped
      const vars = events[i]?.seen || events[i]?.vars || [];
      return {boxes: vars, values: Object.fromEntries(vars.map(v => [v.name, v.value])), ...(events[i]?.tree ? {tree: events[i].tree} : {})};
    }
  };
}
