// Follows what someone is typing: which part of a line they're on and what it means, how it could be finished, and a list of real FTC names.
import {LIB} from "./ftc.js";

const squash = s => s.replace(/\s+/g, "");
const indentOf = s => s.match(/^\s*/)[0].length;

/** What's left of `line` after `typed`, ignoring spacing, so "if(gamepad1" still matches "if (gamepad1.a == true) {". null if it doesn't fit. */
export function rest(line, typed) {
  let i = 0;
  for (const ch of squash(typed)) {
    while (line[i] === " ") i++;
    if (line[i++] !== ch) return null;
  }
  return /\s$/.test(typed) ? line.slice(i).trimStart() : line.slice(i);
}

/** What someone named their motor (or whatever `type` is), or `fallback` if they haven't yet. */
export const nameOf = (src, type, fallback) => src.match(new RegExp(`\\b${type}\\s+([A-Za-z_]\\w*)\\s*;`))?.[1] || fallback;

/** A line of the guide, with `name` in place of `standard`. */
export function using(line, standard, name) {
  if (name === standard) return line;
  const word = new RegExp(`(?<![\\w"])${standard.replace(/\W/g, "\\$&")}(?![\\w"])`);   // the name itself, not inside a "string"
  const parts = line.parts.map(p => ({...p, code: p.code.replace(word, name)}));
  return {parts, code: parts.map(p => p.code).join("")};
}

/**
 * Follows someone typing a line, part by part, ignoring spacing.
 * Returns {parts: [{code, say}] typed so far, fill: what's left of the current part, done, on: still on track, caps: right letters but wrong capitals, gap: what's wrong with the spaces}.
 */
export function follow(line, typed) {
  const out = track(line, typed);
  const quoted = typed.match(/"[^"]*"/g) || [];
  for (const p of out.parts) p.code = quoted.find(q => squash(q) === p.code) || p.code;       // the spaces inside a "string" are real
  // spaces don't matter, except when they join two words or split one
  for (const p of out.parts) {
    const word = (p.typed.match(/\w+/g) || []).find(w => !new RegExp(`\\b${w}\\b`).test(typed));
    if (!word || p.code.includes('"')) continue;                // inside a "string", a space is part of the text
    const split = new RegExp(`\\b${[...word].join("\\s*")}\\b`).test(typed);
    out.gap = !split ? `${word} needs a space ${new RegExp(`\\b${word}`).test(typed) ? "after" : "before"} it.`
      : p.name ? `A name can't have a space in it. Try ${word}.` : `${word} is one word, with no space in it.`;
    out.done = out.on = false;
    out.fill = "";
    break;
  }
  return out;
}

function track(line, typed) {
  let left = squash(typed);
  const out = {parts: [], fill: "", done: false, on: true, caps: "", gap: ""};
  for (const [i, p] of line.parts.entries()) {
    if (!left) { out.next = p.code; return out; }
    const code = squash(p.code), last = i === line.parts.length - 1;
    const hit = p.is ? left.match(new RegExp(`^(?:${p.is.source})`))?.[0] : left.startsWith(code) ? code : undefined;
    if (hit !== undefined && (hit || !code.startsWith(left[0]))) {
      if (hit) out.parts.push({code: hit === code ? p.code.trim() : hit, typed: hit === code ? p.code : hit, name: !!p.is, say: typeof p.say === "function" ? p.say(hit) : p.say});
      left = left.slice(hit.length);
      if (last) {
        out.done = out.on = !left;
      }
      if (!left && !last && hit !== code && code.startsWith(hit)) out.fill = p.code.trimEnd().slice(hit.length);
      if (!left && !last) { out.next = line.parts[i + 1].code; out.space = /\s$/.test(p.code); return out; }
      continue;
    }
    if (code.startsWith(left)) {
      out.parts.push({code: p.code.trim(), typed: left, say: typeof p.say === "function" ? p.say(code) : p.say});
      out.fill = rest(p.code, left);
      return out;
    }
    if (code.toLowerCase().startsWith(left.toLowerCase()) || left.toLowerCase().startsWith(code.toLowerCase())) out.caps = p.code.trim();
    out.on = false;
    return out;
  }
  return out;
}

/** Is this line of code the one from the guide? */
export const matches = (line, text) => !!text.trim() && follow(line, text).done;
/** The row a guide line (or a pattern, spaces removed) is on, looking below row `from`, or -1. */
export const rowOf = (lines, what, from = -1) => lines.findIndex((l, i) => i > from && (what instanceof RegExp ? what.test(squash(l)) : matches(what, l)));
export {squash, indentOf};

// ---- the list of names ----
const WORDS = ["if", "else", "while", "for", "double", "int", "float", "boolean", "String", "true", "false", "return", "new", "void"];
const parents = t => [...(LIB[t]?.ext || []).flatMap(parents), t];
const sigOf = s => (Array.isArray(s) ? s[0] : s).replace(/^\*/, "");
const method = (name, sig) => {
  const [, returns, args] = sigOf(sig).match(/^(.*?)\((.*)\)$/);
  return {name, kind: returns, args: args !== "", call: true};
};

function variables(src) {
  const out = {};
  for (const [, type, name] of src.matchAll(/\b([A-Z]\w*|int|double|boolean|float|long)\s+(\w+)\s*[;=,)]/g)) out[name] = type;
  return out;
}
const fieldsOf = t => Object.assign({}, ...parents(t).map(p => LIB[p]?.fields || {}));
const nested = t => parents(t).flatMap(p => Object.keys(LIB).filter(k => k.startsWith(p + ".")).map(k => [k.slice(p.length + 1), k]));

function resolve(path, vars) {
  const [first, ...more] = path;
  let at = vars[first] ? {type: vars[first]} : fieldsOf("LinearOpMode")[first] ? {type: fieldsOf("LinearOpMode")[first]} : LIB[first] ? {type: first, cls: true} : null;
  for (const name of more) {
    if (!at) return null;
    const inner = at.cls && nested(at.type).find(([n]) => n === name);
    at = inner ? {type: inner[1], cls: true} : !at.cls && fieldsOf(at.type)[name] ? {type: fieldsOf(at.type)[name]} : null;
  }
  return at;
}

function members(at) {
  const info = LIB[at.type];
  if (!info) return [];
  if (info.enum && at.cls) return info.enum.map(name => ({name, kind: at.type.split(".").pop()}));
  if (at.cls) return [...nested(at.type).map(([name]) => ({name, kind: ""})), ...Object.entries(info.smethods || {}).map(([n, s]) => method(n, s)), ...Object.entries(info.statics || {}).map(([name, [kind]]) => ({name, kind})), {name: "class", kind: ""}];
  return [...Object.entries(fieldsOf(at.type)).map(([name, kind]) => ({name, kind})), ...parents(at.type).flatMap(p => Object.entries(LIB[p]?.methods || {}).map(([n, s]) => method(n, s)))];
}

/** Names that could finish the word at the end of `before`. Returns {word, items, note}. */
export function names(src, before) {
  const [, path, word] = before.match(/((?:\w+\.)*)(\w*)$/);
  const vars = variables(src);
  let items, note = "";
  if (path) {
    const parts = path.slice(0, -1).split("."), at = resolve(parts, vars);
    if (at && /^(boolean|int|float|double)$/.test(at.type)) {
      note = at.type === "boolean" ? `${parts.join(".")} is already true or false` : `${parts.join(".")} is already a number`;
      return {word, items: [], note};
    }
    items = at ? members(at) : [];
  } else {
    if (word.length < 2) return {word, items: [], note};
    const op = LIB.LinearOpMode;
    items = [...WORDS.map(name => ({name, kind: ""})), ...Object.entries(vars).map(([name, kind]) => ({name, kind})), ...Object.entries(op.fields).map(([name, kind]) => ({name, kind})),
      ...Object.entries(op.methods).map(([n, s]) => method(n, s)), ...["DcMotor", "Servo", "Math"].map(name => ({name, kind: "class"}))];
  }
  const w = word.toLowerCase();
  items = items.filter((x, i) => x.name.toLowerCase().startsWith(w) && items.findIndex(y => y.name === x.name) === i);
  if (items.length === 1 && items[0].name === word) items = [];
  return {word, items, note};
}
