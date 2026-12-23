// A small Java compiler + runner for the Code Lab.
// It covers the part of Java that FTC OpModes use: classes, inner classes, enums, methods, loops, switch, arrays,
// with static types, so mistakes are reported the way Android Studio reports them.
//
// Running code is a generator. Every `yield` means "let 5 ms of robot time pass", so loops can never freeze the page,
// sleep() is exact, and Stop always works. Time that code uses is charged to rt.debt (in ms).

export const STEP_MS = 5;

export class JavaError extends Error {
  constructor(msg, line, hint) { super(msg); this.line = line || 0; this.hint = hint || ""; }
}
export class RunError extends Error {            // an exception while the OpMode runs
  constructor(type, msg, hint) { super(msg); this.type = type; this.hint = hint || ""; this.line = 0; }
}

// ------------------------------------------------------------------ lexer
const KEYWORDS = new Set(("abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if " +
  "implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true try false void while").split(" "));
const PRIMS = new Set(["int", "long", "double", "float", "boolean", "char", "short", "byte"]);
const OPS = [">>>=", "<<=", ">>=", "...", "->", "::", "++", "--", "&&", "||", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
  "<<", "+", "-", "*", "/", "%", "=", "<", ">", "!", "~", "?", ":", ";", ",", ".", "(", ")", "{", "}", "[", "]", "@", "&", "|", "^"];
const ESC = {n: "\n", t: "\t", r: "\r", b: "\b", "0": "\0", "\\": "\\", "'": "'", '"': '"'};

function lex(src) {
  const toks = []; let i = 0, line = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith("//", i)) { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (src.startsWith("/*", i)) {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) throw new JavaError("unclosed comment", line, "A /* comment needs a matching */ to end it.");
      line += src.slice(i, end).split("\n").length - 1; i = end + 2; continue;
    }
    if (/[“”‘’]/.test(c)) throw new JavaError(`illegal character: '${c}'`, line, "That is a curly quote, which usually comes from copying out of a document. Retype it as a straight quote: \"");
    if (/[A-Za-z_$]/.test(c)) {
      let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++;
      const v = src.slice(i, j); toks.push({k: KEYWORDS.has(v) ? "kw" : "id", v, line, at: i, end: j}); i = j; continue;
    }
    if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1] || ""))) {
      const m = /^(0[xX][\da-fA-F_]+|(?:\d[\d_]*)?(?:\.\d[\d_]*|\.(?![A-Za-z_]))?(?:[eE][+-]?\d+)?)([fFdDlL]?)/.exec(src.slice(i));
      const raw = m[1].replace(/_/g, ""), suf = m[2].toLowerCase(), hex = /^0x/i.test(raw);
      let t = hex ? "int" : /[.eE]/.test(raw) ? "double" : "int";
      if (suf === "f") t = "float"; else if (suf === "d") t = "double"; else if (suf === "l") t = "long";
      const v = Number(raw);
      if (t === "int" && v > 2147483648) throw new JavaError("integer number too large: " + raw, line, "An int only goes up to 2147483647.");
      toks.push({k: "num", t, v, line, at: i, end: i + m[0].length}); i += m[0].length; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1, s = "";
      while (src[j] !== c) {
        if (j >= src.length || src[j] === "\n") throw new JavaError(c === '"' ? "unclosed string literal" : "unclosed character literal", line, `Add the closing ${c} before the end of the line.`);
        if (src[j] === "\\") { const e = src[j + 1]; if (!(e in ESC)) throw new JavaError("illegal escape character", line); s += ESC[e]; j += 2; } else s += src[j++];
      }
      if (c === "'" && s.length !== 1) throw new JavaError("unclosed character literal", line, 'Single quotes hold one character. For text use double quotes: "..."');
      toks.push({k: c === '"' ? "str" : "chr", v: s, line, at: i, end: j + 1}); i = j + 1; continue;
    }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) throw new JavaError(`illegal character: '${c}'`, line);
    toks.push({k: "op", v: op, line, at: i, end: i + op.length}); i += op.length;
  }
  toks.push({k: "eof", v: "end of file", line});
  return toks;
}

// ------------------------------------------------------------------ parser
class Parser {
  constructor(src) { this.t = lex(src); this.p = 0; }
  get tok() { return this.t[this.p]; }
  peek(n = 1) { return this.t[Math.min(this.p + n, this.t.length - 1)]; }
  is(v) { const t = this.tok; return (t.k === "op" || t.k === "kw") && t.v === v; }
  accept(v) { if (this.is(v)) { this.p++; return true; } return false; }
  expect(v) {
    if (this.is(v)) return this.t[this.p++];
    const prev = this.t[Math.max(0, this.p - 1)];
    if (this.tok.k === "eof") throw new JavaError("reached end of file while parsing", prev.line, "A closing } is probably missing. Count your { and }.");
    if (v === ";") throw new JavaError("';' expected", prev.line, "Java statements end with a semicolon.");
    throw new JavaError(`'${v}' expected`, v === ")" ? prev.line : this.tok.line, `Found ${this.desc()} instead.`);
  }
  desc() { const t = this.tok; return t.k === "eof" ? "the end of the file" : t.k === "str" ? `"${t.v}"` : `'${t.v}'`; }
  ident() {
    if (this.tok.k !== "id") throw new JavaError("<identifier> expected", this.tok.line, `A name should go here, but found ${this.desc()}.`);
    return this.t[this.p++].v;
  }
  qname() { let s = this.ident(); while (this.is(".") && (this.peek().k === "id")) { this.p++; s += "." + this.ident(); } return s; }

  unit() {
    const u = {pkg: null, imports: [], classes: []};
    if (this.accept("package")) { u.pkg = this.qname(); this.expect(";"); }
    while (this.is("import")) {
      const line = this.tok.line; this.p++; const st = this.accept("static"); let n = this.qname();
      if (this.accept(".")) { this.expect("*"); n += ".*"; }
      this.expect(";"); u.imports.push({name: n, st, line});
    }
    while (this.tok.k !== "eof") {
      if (this.accept(";")) continue;
      if (this.is("import")) throw new JavaError("class, interface, or enum expected", this.tok.line, "Imports go at the top, before the class.");
      if (this.is("}")) throw new JavaError("class, interface, or enum expected", this.tok.line, "There is one } too many somewhere above this line.");
      const mods = this.mods();
      if (!this.is("class") && !this.is("enum") && !this.is("interface"))
        throw new JavaError("class, interface, or enum expected", this.tok.line, "Code has to live inside a class. Check for an extra } above this line.");
      u.classes.push(this.cls(mods));
    }
    if (!u.classes.length) throw new JavaError("No class found", 1, "Start with: public class MyOpMode extends LinearOpMode { }");
    return u;
  }
  mods() {
    const m = {ann: [], set: new Set()};
    for (;;) {
      if (this.is("@") && !(this.peek().v === "interface")) {
        const line = this.tok.line; this.p++; const name = this.qname(); const args = {};
        if (this.accept("(")) {
          while (!this.is(")")) {
            if (this.tok.k === "id" && this.peek().v === "=") { const k = this.ident(); this.p++; args[k] = this.ternary(); } else args.value = this.ternary();
            if (!this.accept(",")) break;
          }
          this.expect(")");
        }
        m.ann.push({name, args, line});
      } else if (this.tok.k === "kw" && ["public", "private", "protected", "static", "final", "abstract"].includes(this.tok.v)) { m.set.add(this.tok.v); this.p++; } else return m;
    }
  }
  type() {
    let t;
    if (this.tok.k === "kw" && PRIMS.has(this.tok.v)) t = this.t[this.p++].v;
    else if (this.tok.k === "id") {
      t = this.qname();
      if (this.is("<")) { this.p++; const a = []; if (!this.is(">")) do a.push(this.type()); while (this.accept(",")); this.expect(">"); t += "<" + a.join(",") + ">"; }
    } else throw new JavaError("<identifier> expected", this.tok.line, `A type such as int, double or DcMotor should go here, but found ${this.desc()}.`);
    if (t === "short" || t === "byte") t = "int";
    while (this.is("[") && this.peek().v === "]") { this.p += 2; t += "[]"; }
    return t;
  }
  cls(mods) {
    const line = this.tok.line, kind = this.t[this.p++].v, c = {kind, name: this.ident(), line, mods, ext: null, impl: [], fields: [], methods: [], ctors: [], inner: [], consts: [], init: []};
    if (this.accept("extends")) { c.ext = this.type(); while (this.accept(",")) c.impl.push(this.type()); }
    if (this.accept("implements")) do c.impl.push(this.type()); while (this.accept(","));
    this.expect("{");
    if (kind === "enum") {
      while (this.tok.k === "id") { const l = this.tok.line, n = this.ident(); let args = []; if (this.is("(")) args = this.args(); c.consts.push({name: n, args, line: l}); if (!this.accept(",")) break; }
      if (!this.is("}")) this.expect(";");
    }
    while (!this.is("}")) {
      if (this.tok.k === "eof") throw new JavaError("reached end of file while parsing", this.tok.line, "A closing } is probably missing. Count your { and }.");
      if (this.accept(";")) continue;
      const m = this.mods(), l = this.tok.line, at = this.tok.at;
      if (this.is("class") || this.is("enum") || this.is("interface")) { c.inner.push(this.cls(m)); continue; }
      if (this.is("{")) { c.init.push(this.block()); continue; }
      if (this.tok.k === "id" && this.tok.v === c.name && this.peek().v === "(") { this.p++; c.ctors.push({line: l, mods: m, name: "<init>", params: this.params(), ret: "void", body: (this.throws(), this.block())}); continue; }
      if (this.tok.k === "kw" && !PRIMS.has(this.tok.v) && this.tok.v !== "void")
        throw new JavaError("illegal start of type", l, `'${this.tok.v}' can't sit directly inside a class. Statements belong inside a method such as runOpMode().`);
      const ty = this.accept("void") ? "void" : this.type();
      if (ty !== "void" && (this.is(".") || this.is("(") || this.is("=")))
        throw new JavaError("<identifier> expected", l, "Statements can't sit directly inside a class. Put them inside a method such as runOpMode(), and check for an extra } above.");
      const name = this.ident();
      if (this.is("(")) {
        const params = this.params(); this.throws(); const top = [at, this.tok.end];
        const body = this.is("{") ? this.block() : (this.expect(";"), null);
        if (!body && kind !== "interface" && !m.set.has("abstract")) throw new JavaError("missing method body, or declare abstract", l);
        c.methods.push({line: l, mods: m, name, params, ret: ty, body, top, end: [this.t[this.p - 1].at, this.t[this.p - 1].end], endLine: this.t[this.p - 1].line}); continue;
      }
      let n = name, first = true;
      do { if (!first) n = this.ident(); first = false; let t2 = ty; while (this.accept("[")) { this.expect("]"); t2 += "[]"; } c.fields.push({line: l, mods: m, name: n, t: t2, init: this.accept("=") ? this.varInit() : null}); } while (this.accept(","));
      this.expect(";");
    }
    this.expect("}");
    return c;
  }
  throws() { if (this.accept("throws")) do this.qname(); while (this.accept(",")); }
  params() {
    this.expect("("); const ps = [];
    if (!this.is(")")) do { this.mods(); let t = this.type(); if (this.accept("...")) t += "[]"; const name = this.ident(); while (this.accept("[")) { this.expect("]"); t += "[]"; } ps.push({t, name}); } while (this.accept(","));
    this.expect(")"); return ps;
  }
  varInit() { return this.is("{") ? this.arrInit() : this.expr(); }
  arrInit() { const line = this.tok.line; this.expect("{"); const els = []; while (!this.is("}")) { els.push(this.varInit()); if (!this.accept(",")) break; } this.expect("}"); return {k: "arrinit", els, line}; }
  block() { const line = this.tok.line; this.expect("{"); const b = []; while (!this.is("}")) { if (this.tok.k === "eof") this.expect("}"); b.push(this.stmt()); } this.expect("}"); return {k: "block", b, line}; }

  isDecl() {                                                 // does a local variable declaration start here?
    const s = this.p; let ok = false;
    if (this.tok.k === "kw" && PRIMS.has(this.tok.v)) return this.peek().v !== ".";
    if (this.tok.k !== "id") return false;
    try { this.type(); ok = this.tok.k === "id"; } catch { ok = false; }
    this.p = s; return ok;
  }
  localDecl() {
    const line = this.tok.line, ty = this.type(), vars = [];
    do { const name = this.ident(); let t = ty; while (this.accept("[")) { this.expect("]"); t += "[]"; } vars.push({name, t, init: this.accept("=") ? this.varInit() : null, line}); } while (this.accept(","));
    return {k: "local", vars, line};
  }
  // where a piece of code starts and ends, so a page can highlight it while it runs
  span(read) { const at = this.tok.at, n = read(); n.from = at; n.to = this.t[this.p - 1].end; return n; }
  test() { return this.span(() => this.expr()); }
  stmt() { return this.span(() => this.stmt0()); }
  stmt0() {
    const t = this.tok, line = t.line;
    if (this.is("{")) return this.block();
    if (this.accept(";")) return {k: "empty", line};
    if (t.k === "kw") {
      switch (t.v) {
        case "if": { this.p++; this.expect("("); const c = this.test(); this.expect(")"); const semi = this.is(";"); const a = this.stmt(); return {k: "if", c, a, b: this.accept("else") ? this.stmt() : null, semi, line}; }
        case "while": { this.p++; this.expect("("); const c = this.test(); this.expect(")"); const semi = this.is(";") && this.peek().v === "{"; return {k: "while", c, b: this.stmt(), semi, line}; }
        case "do": { this.p++; const b = this.stmt(); this.expect("while"); this.expect("("); const c = this.test(); this.expect(")"); this.expect(";"); return {k: "do", c, b, line}; }
        case "for": {
          this.p++; this.expect("("); let init = [];
          if (this.is("final")) this.p++;
          if (this.isDecl()) {
            const s = this.p, ty = this.type(), n = this.ident();
            if (this.accept(":")) { const e = this.expr(); this.expect(")"); return {k: "foreach", t: ty, name: n, e, b: this.stmt(), line}; }
            this.p = s; init = [this.span(() => this.localDecl())];
          } else if (!this.is(";")) do init.push(this.span(() => ({k: "expr", e: this.expr(), line}))); while (this.accept(","));
          this.expect(";"); const c = this.is(";") ? null : this.test(); this.expect(";");
          const upd = []; if (!this.is(")")) do upd.push(this.span(() => ({k: "expr", e: this.expr(), line}))); while (this.accept(","));
          this.expect(")"); return {k: "for", init, c, upd, b: this.stmt(), line};
        }
        case "switch": {
          this.p++; this.expect("("); const e = this.expr(); this.expect(")"); this.expect("{"); const cases = [];
          while (!this.is("}")) {
            const l = this.tok.line, labels = [];
            if (this.accept("default")) labels.push(null);
            else { this.expect("case"); do labels.push(this.ternary()); while (this.accept(",")); }
            if (this.is("->")) throw new JavaError("arrow cases are not supported here", l, "Use the classic form: case IDLE: ... break;");
            this.expect(":"); const b = [];
            while (!this.is("case") && !this.is("default") && !this.is("}")) { if (this.tok.k === "eof") this.expect("}"); b.push(this.stmt()); }
            cases.push({labels, b, line: l});
          }
          this.expect("}"); return {k: "switch", e, cases, line};
        }
        case "break": case "continue": this.p++; this.expect(";"); return {k: t.v, line};
        case "return": { this.p++; const e = this.is(";") ? null : this.expr(); this.expect(";"); return {k: "return", e, line}; }
        case "throw": { this.p++; const e = this.expr(); this.expect(";"); return {k: "throw", e, line}; }
        case "try": {
          this.p++; const b = this.block(), cs = [];
          while (this.accept("catch")) { this.expect("("); this.mods(); const ty = [this.type()]; while (this.accept("|")) ty.push(this.type()); const n = this.ident(); this.expect(")"); cs.push({ty, n, b: this.block()}); }
          return {k: "try", b, cs, fin: this.accept("finally") ? this.block() : null, line};
        }
        case "else": throw new JavaError("illegal start of expression: 'else' without 'if'", line, "Check the { } around the if above, or a stray ; after its condition.");
        case "case": case "default": throw new JavaError(`orphaned ${t.v}`, line, "case labels only work inside switch (...) { }.");
        case "public": case "private": case "protected": case "static":
          throw new JavaError("illegal start of expression", line, "Methods can't go inside other methods. Close the method above with } first.");
        case "class": case "enum": throw new JavaError(`${t.v} types must not be local`, line, "Move it out of the method, directly into the class.");
        case "final": this.p++; { const d = this.localDecl(); d.final = true; this.expect(";"); return d; }
      }
    }
    if (this.isDecl()) { const d = this.localDecl(); this.expect(";"); return d; }
    const e = this.expr();
    if (!["assign", "call", "new", "inc", "superctor"].includes(e.k)) throw new JavaError("not a statement", line, e.k === "field" || e.k === "name" ? "This names something but doesn't do anything with it. Did you mean to call a method with () or assign with = ?" : "");
    this.expect(";"); return {k: "expr", e, line};
  }

  expr() {
    const l = this.ternary(), t = this.tok;
    if (t.k === "op" && /^(=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=)$/.test(t.v)) { this.p++; return {k: "assign", op: t.v.slice(0, -1), l, r: this.expr(), line: t.line}; }
    return l;
  }
  ternary() {
    const c = this.bin(0);
    if (this.is("?")) { const line = this.tok.line; this.p++; const a = this.ternary(); this.expect(":"); return {k: "cond", c, a, b: this.ternary(), line}; }
    if (this.is("->") || this.is("::")) throw new JavaError("lambdas are not supported in the browser lab", this.tok.line, "They work in Android Studio. Here, write a small class that implements Action instead.");
    return c;
  }
  bin(lv) {
    const L = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">=", "instanceof"], ["+", "-"], ["*", "/", "%"]];
    if (lv >= L.length) return this.unary();
    let a = this.bin(lv + 1);
    while (L[lv].some(o => this.is(o))) { const t = this.t[this.p++]; if (t.v === "instanceof") { a = {k: "instanceof", e: a, t: this.type(), line: t.line}; continue; } a = {k: "bin", op: t.v, a, b: this.bin(lv + 1), line: t.line}; }
    return a;
  }
  unary() {
    const t = this.tok;
    if (t.k === "op") {
      if (t.v === "-" && this.peek().k === "num") { this.p++; const n = this.tok; this.p++; return this.postfix({k: "lit", t: n.t, v: -n.v, line: t.line}); }
      if (["-", "+", "!", "~"].includes(t.v)) { this.p++; return {k: "un", op: t.v, e: this.unary(), line: t.line}; }
      if (t.v === "++" || t.v === "--") { this.p++; return {k: "inc", op: t.v, pre: true, e: this.unary(), line: t.line}; }
      if (t.v === "(") {                                     // cast?
        const s = this.p; this.p++;
        if (this.tok.k === "kw" && PRIMS.has(this.tok.v)) { const ty = this.type(); if (this.accept(")")) return {k: "cast", t: ty, e: this.unary(), line: t.line}; } else if (this.tok.k === "id") {
          try { const ty = this.type(); if (this.accept(")") && (["id", "str", "num", "chr"].includes(this.tok.k) || this.is("(") || this.is("new") || this.is("this"))) return {k: "cast", t: ty, e: this.unary(), line: t.line}; } catch { /* not a cast */ }
        }
        this.p = s;
      }
    }
    return this.postfix(this.primary());
  }
  args() { this.expect("("); const a = []; if (!this.is(")")) do a.push(this.expr()); while (this.accept(",")); this.expect(")"); return a; }
  primary() {
    const t = this.tok, line = t.line;
    if (t.k === "num") { this.p++; return {k: "lit", t: t.t, v: t.v, line}; }
    if (t.k === "str") { this.p++; return {k: "lit", t: "String", v: t.v, line}; }
    if (t.k === "chr") { this.p++; return {k: "lit", t: "char", v: t.v, line}; }
    if (t.k === "id") { this.p++; if (this.is("(")) return {k: "call", o: null, name: t.v, args: this.args(), line}; return {k: "name", name: t.v, line}; }
    if (this.accept("(")) { const e = this.expr(); this.expect(")"); return {k: "paren", e, line}; }
    if (t.k === "kw") {
      if (t.v === "true" || t.v === "false") { this.p++; return {k: "lit", t: "boolean", v: t.v === "true", line}; }
      if (t.v === "null") { this.p++; return {k: "lit", t: "null", v: null, line}; }
      if (t.v === "this") { this.p++; if (this.is("(")) throw new JavaError("this(...) calls are not supported here", line); return {k: "this", line}; }
      if (t.v === "super") { this.p++; if (this.is("(")) return {k: "superctor", args: this.args(), line}; this.expect("."); return {k: "call", sup: true, name: this.ident(), args: this.args(), line}; }
      if (t.v === "new") {
        this.p++; let ty = PRIMS.has(this.tok.v) ? this.t[this.p++].v : this.qname();
        if (this.is("<")) { let d = 0, s = ""; do { if (this.is("<")) d++; if (this.is(">")) d--; s += this.tok.v; this.p++; } while (d > 0); ty += s; }
        if (this.is("[")) {
          const dims = []; let extra = 0;
          while (this.accept("[")) { if (this.accept("]")) extra++; else { dims.push(this.expr()); this.expect("]"); } }
          if (!dims.length) { const a = this.arrInit(); a.t = ty + "[]".repeat(extra); return a; }
          return {k: "newarr", t: ty, dims, extra, line};
        }
        const args = this.args();
        if (this.is("{")) throw new JavaError("anonymous classes are not supported in the browser lab", line, `Write a named class instead: class MyAction implements ${ty} { ... }`);
        return {k: "new", t: ty, args, line};
      }
      if (PRIMS.has(t.v)) throw new JavaError("illegal start of expression", line, `'${t.v}' starts a declaration and can't be used here.`);
    }
    throw new JavaError("illegal start of expression", line, `Didn't expect ${this.desc()} here.`);
  }
  postfix(e) {
    for (;;) {
      const line = this.tok.line;
      if (this.accept(".")) {
        if (this.accept("class")) { e = {k: "classlit", e, line}; continue; }
        const l2 = this.tok.line, name = this.ident();
        e = this.is("(") ? {k: "call", o: e, name, args: this.args(), line: l2} : {k: "field", o: e, name, line: l2};
      } else if (this.accept("[")) { const i = this.expr(); this.expect("]"); e = {k: "index", a: e, i, line}; } else if (this.is("++") || this.is("--")) { const op = this.tok.v; this.p++; e = {k: "inc", op, pre: false, e, line}; } else return e;
    }
  }
}

// ------------------------------------------------------------------ runtime values
export class JEnum { constructor(type, name, ord) { this.type = type; this.name = name; this.ord = ord; } toString() { return this.name; } }
export class JObj { constructor(cls, outer) { this.cls = cls; this.f = Object.create(null); this.outer = outer; this.host = null; } }
export class JBox { constructor(t, v) { this.t = t; this.v = v; } }      // a double/float/char stored in an Object
export const unbox = v => v instanceof JBox ? v.v : v;
export function fmtDouble(v) {
  if (Number.isNaN(v)) return "NaN"; if (!Number.isFinite(v)) return v > 0 ? "Infinity" : "-Infinity";
  if (v === 0) return Object.is(v, -0) ? "-0.0" : "0.0";
  const a = Math.abs(v);
  if (a >= 1e-3 && a < 1e7) { const s = String(v); return /[.e]/.test(s) ? s : s + ".0"; }
  let [m, e] = v.toExponential().split("e"); if (!m.includes(".")) m += ".0"; return m + "E" + Number(e);
}
// like Java, a float prints with just enough digits to tell it apart from the floats next to it
const shortFloat = v => { for (let n = 1; n < 9; n++) { const s = Number(v.toPrecision(n)); if (Math.fround(s) === v) return s; } return Number(v.toPrecision(9)); };
export function str(v, t) {
  if (v === null || v === undefined) return "null";
  if (v instanceof JBox) return str(v.v, v.t);
  if (typeof v === "number") return t === "double" ? fmtDouble(v) : t === "float" ? fmtDouble(shortFloat(Math.fround(v))) : String(v);
  if (v instanceof JObj) return v.cls.name + "@" + (v.cls.name.length * 7919).toString(16);
  if (Array.isArray(v)) return "[array of " + v.length + "]";
  return String(v);
}
/** for the playback: an array shows what's in it, the way you'd write it: {3, 1, 4} */
// and an object of a class they wrote shows its own variables: Pile{balls=3, color=red}
const own = v => v instanceof JObj && !v.host && v.cls.fields ? [...v.cls.fields].filter(([, f]) => !f.st && (PRIMS.has(f.t) || f.t === "String")) : [];
const listed = (v, t) => Array.isArray(v) && t?.endsWith("[]") ? "{" + v.map(x => listed(x, t.slice(0, -2))).join(", ") + "}"
  : own(v).length ? `${v.cls.name}{${own(v).map(([n, f]) => `${n}=${str(v.f[n], f.t)}`).join(", ")}}` : str(v, t);
/** For the playback, when objects point to each other, like in a tree: every one made so far, which one this method is running on, and
 *  the program's own variables. nodes: [{id, <its variables>, <where it points>: id or null}] */
const linked = r => {
  if (!r.rt.made) return null;
  let main = r.t;
  while (main?.outer) main = main.outer;
  return {
    nodes: r.rt.made.slice(0, 60).map(o => ({id: o.id, ...Object.fromEntries([...o.cls.fields].filter(([, f]) => !f.st).map(([n, f]) => [n, f.t === o.cls.name ? o.f[n]?.id ?? null : str(o.f[n], f.t)]))})),
    self: r.t?.id, globals: main ? [...main.cls.fields].filter(([, f]) => !f.st && (PRIMS.has(f.t) || f.t === "String")).map(([name, f]) => ({name, kind: f.t, value: str(main.f[name], f.t)})) : []
  };
};
export function jformat(fmt, args) {
  let n = 0;
  return String(fmt).replace(/%([-+0, ]*)(\d*)(?:\.(\d+))?([a-zA-Z%])/g, (all, fl, w, pr, c) => {
    if (c === "n") return "\n"; let s;
    if (c === "%") s = "%"; else {
      if (n >= args.length) throw new RunError("MissingFormatArgumentException", `Format specifier '${all}'`, "There are more % placeholders than values.");
      const raw = args[n++], v = unbox(raw), isInt = typeof raw === "number";
      if (c === "d") { if (!isInt) throw new RunError("IllegalFormatConversionException", `d != ${typeof v === "number" ? "java.lang.Double" : "java.lang." + (typeof v === "string" ? "String" : "Object")}`, "%d is for whole numbers. Use %.2f for a double."); s = String(v); } else if (c === "f" || c === "e") { if (typeof v !== "number" || isInt) throw new RunError("IllegalFormatConversionException", `${c} != java.lang.${isInt ? "Integer" : "String"}`, "%f is for doubles. Use %d for an int, %s for text."); s = c === "f" ? v.toFixed(pr === undefined ? 6 : +pr) : v.toExponential(pr === undefined ? 6 : +pr); } else if (c === "s") { s = str(raw); if (pr !== undefined) s = s.slice(0, +pr); } else if (c === "b") s = String(!!v); else if (c === "x") s = (v >>> 0).toString(16); else if (c === "c") s = String(v);
      else throw new RunError("UnknownFormatConversionException", `Conversion = '${c}'`);
      if (fl.includes("+") && typeof v === "number" && v >= 0) s = "+" + s;
      if (fl.includes(",")) s = s.replace(/\B(?=(\d{3})+(?!\d))/, ",");
    }
    if (w) s = fl.includes("-") ? s.padEnd(+w) : s.padStart(+w, fl.includes("0") ? "0" : " ");
    return s;
  });
}

// ------------------------------------------------------------------ types
const NUM = ["int", "long", "float", "double"], rank = t => NUM.indexOf(t), isNum = t => rank(t) >= 0;
const BOXED = {Integer: "int", Double: "double", Boolean: "boolean", Long: "long", Float: "float", Character: "char"};
const base = t => t.replace(/<.*$/, ""), targ = t => { const m = /<(.*)>$/.exec(t); return m ? m[1] : null; };
const unb = t => BOXED[t] || t;

function editDist(a, b) { const d = Array.from({length: a.length + 1}, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function suggest(name, options) {
  const low = name.toLowerCase(); let best = null, bd = 99;
  for (const o of new Set(options)) { if (o === name) continue; const d = o.toLowerCase() === low ? 0 : editDist(low, o.toLowerCase()); if (d < bd) { bd = d; best = o; } }
  if (best === null || bd > (name.length < 3 ? 0 : Math.max(1, Math.floor(name.length / 4)))) return "";
  return bd === 0 ? `Java is case-sensitive. Did you mean '${best}'?` : `Did you mean '${best}'?`;
}

// parse "void(double)" / "*void(long)" / "T(Class<T>,String)" once
const sigCache = new Map();
function sig(s) {
  let r = sigCache.get(s); if (r) return r;
  const m = /^(\*?)([^(]*)\((.*)\)$/.exec(s), ps = m[3] ? m[3].split(",") : [];
  r = {gen: !!m[1], ret: m[2], ps: ps.map(p => p.replace("...", "")), varargs: s.includes("...")};
  sigCache.set(s, r); return r;
}

// ------------------------------------------------------------------ compiler: syntax tree -> closures
const BRK = {brk: 1}, CNT = {cnt: 1};
const val = (t, f) => ({t, g: false, f}), gen = (t, f) => ({t, g: true, f});
const un1 = (a, t, op) => a.g ? gen(t, function* (r) { return op(yield* a.f(r), r); }) : val(t, r => op(a.f(r), r));
const bi2 = (a, b, t, op) => !a.g && !b.g ? val(t, r => op(a.f(r), b.f(r))) : gen(t, function* (r) { const x = a.g ? yield* a.f(r) : a.f(r); const y = b.g ? yield* b.f(r) : b.f(r); return op(x, y); });
const list = as => as.some(a => a.g) ? gen("", function* (r) { const o = []; for (const a of as) o.push(a.g ? yield* a.f(r) : a.f(r)); return o; }) : val("", r => as.map(a => a.f(r)));
const npe = (what) => new RunError("NullPointerException", `${what} is null`, `'${what}' was used before it was given a value. For hardware, call hardwareMap.get(...) first.`);

class Compiler {
  constructor(unit, lib) { this.u = unit; this.lib = lib; this.errors = []; this.warnings = []; this.classes = new Map(); this.used = new Map(); }
  err(msg, line, hint) { throw new JavaError(msg, line, hint); }
  guard(fn, fallback) { try { return fn(); } catch (e) { if (!(e instanceof JavaError)) throw e; if (this.errors.length < 20) this.errors.push(e); return fallback; } }

  compile() {
    const add = (c, outer) => {
      if (this.classes.has(c.name)) this.err(`duplicate class: ${c.name}`, c.line);
      const imp = this.u.imports.find(i => i.name.endsWith("." + c.name));
      if (imp && !outer) this.err(`${c.name} is already defined in this compilation unit`, imp.line, `Your class and the imported class are both called ${c.name}. Rename yours, for example ${c.name}Test.`);
      const ci = {name: c.name, decl: c, outer, kind: c.kind, st: c.mods.set.has("static") || c.kind !== "class" || !outer, fields: new Map(), methods: new Map(), statics: Object.create(null), sup: null, libSup: null, impl: c.impl.map(base)};
      this.classes.set(c.name, ci); c.inner.forEach(i => add(i, ci));
    };
    this.u.classes.forEach(c => this.guard(() => add(c, null)));
    for (const ci of this.classes.values()) this.guard(() => this.declare(ci));
    if (this.errors.length) return;
    for (const ci of this.classes.values()) this.guard(() => this.inherit(ci));
    for (const ci of this.classes.values()) this.body(ci);
    this.importWarnings();
  }
  checkType(t, line) {
    const b = base(t).replace(/(\[\])+$/, "");
    if (PRIMS.has(b) || b === "void") return t;
    const a = targ(t); if (a) a.split(",").forEach(x => { if (x) { if (PRIMS.has(x)) this.err(`unexpected type: required a class, found ${x}`, line, `Use ${Object.keys(BOXED).find(k => BOXED[k] === x)} inside < >.`); this.checkType(x, line); } });
    if (this.classes.has(b)) return t;
    const short = b.split(".").pop();
    if (b.includes(".") && this.classes.has(short) && this.classes.has(b.split(".")[0])) return t.replace(b, short);
    if (this.lib[b]) { if (!this.used.has(b)) this.used.set(b, line); return t; }
    this.err(`cannot find symbol: class ${b}`, line, this.lib.$removed?.[b] || suggest(b, [...this.classes.keys(), ...Object.keys(this.lib), "int", "double", "boolean"]));
  }
  declare(ci) {
    const c = ci.decl;
    if (c.ext) {
      const e = base(c.ext); this.checkType(c.ext, c.line);
      if (this.classes.has(e)) ci.sup = this.classes.get(e); else { if (this.lib[e].iface) this.err("no interface expected here", c.line, `Use implements ${e}.`); ci.libSup = e; }
    }
    c.impl.forEach(i => this.checkType(i, c.line));
    for (const f of c.fields) this.guard(() => {
      f.t = this.checkType(f.t, f.line);
      if (ci.fields.has(f.name)) this.err(`variable ${f.name} is already defined in class ${c.name}`, f.line);
      ci.fields.set(f.name, {t: f.t, st: f.mods.set.has("static") || c.kind === "interface", fin: f.mods.set.has("final"), cls: ci});
    });
    for (const m of [...c.methods, ...c.ctors]) this.guard(() => {
      m.ret = this.checkType(m.ret, m.line); m.params.forEach(p => { p.t = this.checkType(p.t, m.line); });
      m.st = m.mods.set.has("static"); m.cls = ci; m.key = m.name + "(" + m.params.map(p => base(p.t)).join(",") + ")";
      if (m.name === "<init>") return;
      if (ci.methods.has(m.key)) this.err(`method ${m.name}(${m.params.map(p => p.t)}) is already defined in class ${c.name}`, m.line);
      ci.methods.set(m.key, m);
    });
    c.consts.forEach((k, i) => { ci.statics[k.name] = new JEnum(c.name, k.name, i); });
  }
  inherit(ci) {
    if (ci.sup) { const seen = new Set([ci]); for (let s = ci.sup; s; s = s.sup) { if (seen.has(s)) this.err("cyclic inheritance involving " + ci.name, ci.decl.line); seen.add(s); } }
    for (const m of ci.methods.values()) {
      const ov = m.mods.ann.find(a => a.name === "Override"); if (!ov) continue;
      let ok = ["toString", "equals"].includes(m.name); const names = [];
      for (let s = ci.sup; s; s = s.sup) { if (s.methods.has(m.key)) ok = true; names.push(...[...s.methods.values()].map(x => x.name)); }
      for (const l of this.libSupers(ci)) { const L = this.lib[l]; if (L.methods?.[m.name] || L.over?.[m.name]) ok = true; names.push(...Object.keys(L.over || {}), ...Object.keys(L.methods || {})); }
      for (const i of ci.impl) if (this.classes.get(i)?.methods.has(m.key)) ok = true;
      if (!ok) this.err("method does not override or implement a method from a supertype", ov.line, suggest(m.name, names) || `Nothing named ${m.name} exists in the parent class.`);
    }
    if (ci.kind === "class" && !ci.decl.mods.set.has("abstract")) {
      const need = []; for (const l of this.libSupers(ci)) for (const [n, o] of Object.entries(this.lib[l].over || {})) if (o.must) need.push([n, l]);
      for (const i of ci.impl) { const I = this.classes.get(i); if (I) for (const m of I.methods.values()) if (!m.body) need.push([m.name, i]); }
      for (const [n, from] of need) if (!this.hasMethod(ci, n)) this.err(`${ci.name} is not abstract and does not override abstract method ${n}() in ${from}`, ci.decl.line, n === "runOpMode" ? (suggest(n, [...ci.methods.values()].map(m => m.name)) ? "Check the spelling and capitals of runOpMode." : "Add: public void runOpMode() { }") : `Add a method called ${n}.`);
    }
  }
  hasMethod(ci, n) { for (let s = ci; s; s = s.sup) for (const m of s.methods.values()) if (m.name === n && m.body) return true; return false; }
  libSupers(ci) { const r = []; for (let s = ci; s; s = s.sup) { if (s.libSup) r.push(s.libSup); r.push(...s.impl.filter(i => this.lib[i])); } return r; }

  body(ci) {
    const c = ci.decl; this.ci = ci;
    const mk = st => { this.m = {scopes: [new Map()], n: 0, st, ret: "void", loop: 0, sw: 0, name: "<init>"}; };
    mk(true); ci.sinit = c.fields.filter(f => ci.fields.get(f.name)?.st).map(f => this.guard(() => ({n: f.name, t: f.t, e: f.init && this.assignTo(f.t, this.initExpr(f.init, f.t), f.line)}), null)).filter(Boolean);
    mk(false); ci.init = c.fields.filter(f => ci.fields.has(f.name) && !ci.fields.get(f.name).st).map(f => this.guard(() => ({n: f.name, t: f.t, line: f.line, e: f.init && this.assignTo(f.t, this.initExpr(f.init, f.t), f.line)}), null)).filter(Boolean);
    ci.initN = this.m.n;
    for (const m of [...c.methods, ...c.ctors]) {
      if (!m.body || !m.cls) continue;
      this.m = {scopes: [new Map()], n: 0, st: m.st, ret: m.ret, loop: 0, sw: 0, name: m.name};
      m.slots = m.params.map(p => this.guard(() => this.declLocal(p.name, p.t, m.line), 0));
      m.vars = this.tracing && m.top ? this.inside() : null;
      m.run = this.stmts(m.body.b);
      if (m.ret !== "void" && this.completes(m.body)) this.guard(() => this.err("missing return statement", m.endLine, `${m.name}() promises to return ${/^[aeiou]/.test(m.ret) ? "an" : "a"} ${m.ret}, but it can reach the end without a return.`));
      m.n = this.m.n;
    }
  }
  completes(s) {                                             // can execution reach the end of this statement?
    if (!s) return true;
    switch (s.k) {
      case "block": return s.b.every(x => this.completes(x));
      case "return": case "throw": return false;
      case "if": return !s.b || this.completes(s.a) || this.completes(s.b);
      case "while": return !(s.c.k === "lit" && s.c.v === true);
      case "try": return this.completes(s.b) || s.cs.some(c => this.completes(c.b));
      case "switch": return !s.cases.some(c => c.labels.includes(null)) || s.cases.some(c => c.b.some(x => x.k === "break")) || !s.cases.length || s.cases[s.cases.length - 1].b.every(x => this.completes(x));
      default: return true;
    }
  }
  importWarnings() {
    const imp = new Set(), stars = [];
    for (const i of this.u.imports) { if (i.name.endsWith(".*")) stars.push(i.name.slice(0, -2)); else imp.add(i.name.split(".").pop()); }
    for (const [n, line] of this.used) { const top = n.split(".")[0], L = this.lib[top]; if (!L?.pkg || imp.has(top) || stars.includes(L.pkg)) continue; imp.add(top); this.warnings.push({line, msg: `${top} isn't imported. Android Studio would need: import ${L.pkg}.${top};`}); }
  }

  // ---- locals
  declLocal(name, t, line) {
    if (this.m.scopes.some(s => s.has(name))) this.err(`variable ${name} is already defined in method ${this.m.name}()`, line, "Remove the type in front to reuse the same variable, or pick a new name.");
    const slot = this.m.n++; this.m.scopes[this.m.scopes.length - 1].set(name, {slot, t}); return slot;
  }
  local(name) { for (let i = this.m.scopes.length - 1; i >= 0; i--) { const v = this.m.scopes[i].get(name); if (v) return v; } return null; }
  scoped(fn) { this.m.scopes.push(new Map()); try { return fn(); } finally { this.m.scopes.pop(); } }

  // ---- assignability
  sub(a, b) {                                                // is class type a usable as b?
    if (a === b || b === "Object" || a === "null") return true;
    if (a.endsWith("[]") || b.endsWith("[]")) return a === b;
    const A = base(a), Bb = base(b);
    if (A === Bb) { const x = targ(a), y = targ(b); return !x || !y || x === y; }
    const ci = this.classes.get(A);
    if (ci) { if (ci.sup && this.sub(ci.sup.name, b)) return true; if (ci.libSup && this.sub(ci.libSup, b)) return true; return ci.impl.some(i => this.sub(i, b)); }
    const L = this.lib[A]; const ta = targ(a);
    return !!L && (L.ext || []).some(e => this.sub(e + (ta ? `<${ta}>` : ""), b));
  }
  cost(from, to) {                                           // -1 = not assignable
    if (from.t === to) return 0;
    const f = unb(from.t), t = unb(to);
    if (isNum(f) && isNum(t)) { if (f === t) return 1; if (BOXED[to]) return -1; return rank(f) <= rank(t) ? 1 + rank(t) - rank(f) : -1; }
    if (PRIMS.has(f) || PRIMS.has(t)) { if (f === t) return 1; return to === "Object" && f !== "null" && from.t !== "void" ? 8 : -1; }
    if (from.t === "void") return -1;
    return this.sub(from.t, to) ? (to === "Object" ? 8 : 1) : -1;
  }
  assignTo(t, e, line, what) {
    if (e.t === "void") this.err("'void' type not allowed here", line, "This method doesn't give back a value, so there is nothing to store.");
    if (this.cost(e, t) < 0) {
      if (isNum(unb(e.t)) && isNum(unb(t))) this.err(`incompatible types: possible lossy conversion from ${e.t} to ${t}`, line, t === "int" ? "An int can't hold decimals. Use double, or cast with (int)." : t === "float" ? "Add an f: 0.5f" : t === "long" ? "This needs a whole number. sleep() counts in milliseconds, so half a second is 500." : "");
      this.err(`incompatible types: ${e.t === "null" ? "<null>" : e.t} cannot be converted to ${t}`, line, what || (e.t === "int" && t === "boolean" ? "Use == to compare, or true / false." : t === "String" ? 'Join it to text with "" + value.' : ""));
    }
    return this.boxFor(t, e);
  }
  boxFor(t, e) { const f = unb(e.t); if (t === "Object" && (f === "double" || f === "float" || f === "char")) return un1(e, "Object", v => v === null ? null : new JBox(f, v)); return {...e, t}; }
  bool(e, line) { if (unb(e.t) !== "boolean") this.err(`incompatible types: ${e.t} cannot be converted to boolean`, line, "A condition has to be true or false. To compare, use == with two equals signs."); return e; }
  initExpr(n, t) { return n.k === "arrinit" ? this.arr(n, n.t || t) : this.ex(n); }
  arr(n, t) {
    if (!t.endsWith("[]")) this.err(`illegal initializer for ${t}`, n.line); const et = t.slice(0, -2); this.checkType(et, n.line);
    const es = list(n.els.map(x => this.assignTo(et, this.initExpr(x, et), n.line))); return un1(es, t, v => v);
  }

  // ---- statements
  stmts(b) {
    const ss = this.scoped(() => b.map((s, i) => {
      if (i && ["return", "break", "continue", "throw"].includes(b[i - 1].k)) this.guard(() => this.err("unreachable statement", s.line, `The ${b[i - 1].k} above always leaves first, so this line can never run.`));
      return this.guard(() => this.st(s), null);
    }).filter(Boolean));
    return {g: true, f: function* (r) { for (const s of ss) { const x = s.g ? yield* s.f(r) : s.f(r); if (x !== undefined) return x; } }};
  }
  at(line, s) {                                              // remember the current line for runtime errors
    return s.g ? {g: true, f: function* (r) { r.rt.line = line; return yield* s.f(r); }} : {g: false, f: r => { r.rt.line = line; return s.f(r); }};
  }
  st(s) {
    if (s.k === "block") return this.stmts(s.b);
    const was = this.now; this.now = s;                      // the statement being compiled, so a call knows where it is
    const x = this.at(s.line, this.st0(s)); this.now = was;
    return this.tracing && ["local", "expr", "break", "return"].includes(s.k) ? this.watch(x, s.k, s) : x;
  }
  /** Writes down each time this runs, and what's in the variables right after, in rt.trace. loop: the loop it's the check for. */
  watch(x, kind, n, loop) {
    if (!this.tracing) return x;
    const vars = this.inside(), {from, to} = n, back = this.m.ret;
    const note = (r, v) => { const T = r.rt.trace; if (T && T.length < MOST_TRACE) T.push({kind, from, to, ok: v, loop: loop && [loop.from, loop.to], vars: vars(r), ...linked(r), ...(kind === "return" && v?.ret !== undefined ? {value: str(v.ret, back)} : {})}); return v; };
    if (this.paced) return {...x, g: true, f: function* (r) {   // stop on each line for a moment before it runs
      yield* r.rt.hold({kind, from, to, vars: vars(r)});
      const v = x.g ? yield* x.f(r) : x.f(r);
      if (n.calls && kind !== "return") yield* r.rt.hold({kind: "back", from, to, vars: vars(r)});
      return v;
    }};
    return x.g ? {...x, f: function* (r) { return note(r, yield* x.f(r)); }} : {...x, f: r => note(r, x.f(r))};
  }
  /** At runtime, gives [{name, kind, value}] for the class's own variables and then the ones in this method. */
  inside() {
    const names = this.m.scopes.flatMap(s => [...s]), fields = [...this.ci.fields].filter(([, f]) => !f.st && (PRIMS.has(f.t.replace("[]", "")) || f.t === "String"));
    return r => [...fields.filter(([name]) => r.t?.f && name in r.t.f).map(([name, f]) => ({name, kind: f.t, value: listed(r.t.f[name], f.t)})),
      ...names.filter(([, {slot}]) => r.l[slot] !== undefined).map(([name, {slot, t}]) => ({name, kind: t, value: listed(r.l[slot], t), ...(r.l[slot]?.id ? {id: r.l[slot].id} : {})}))];
  }
  st0(s) {
    const self = this;
    switch (s.k) {
      case "empty": return {g: false, f: () => undefined};
      case "local": {
        const ds = s.vars.map(v => {
          const t = v.t === "var" ? null : this.checkType(v.t, v.line);
          let e = v.init ? this.initExpr(v.init, t) : null; if (e && t) e = this.assignTo(t, e, v.line);
          return {slot: this.declLocal(v.name, t || e.t, v.line), e};
        });
        return {g: true, f: function* (r) { for (const d of ds) r.l[d.slot] = d.e ? (d.e.g ? yield* d.e.f(r) : d.e.f(r)) : undefined; }};
      }
      case "expr": { const e = this.ex(s.e); return e.g ? {g: true, f: function* (r) { yield* e.f(r); }} : {g: false, f: r => { e.f(r); }}; }
      case "if": {
        if (s.semi) this.warnings.push({line: s.line, msg: "There is a ; right after this if(...), so the if controls nothing."});
        const c = this.watch(this.bool(this.ex(s.c), s.line), "if", s.c), a = this.scoped(() => this.st(s.a)), b = s.b && this.scoped(() => this.st(s.b));
        return {g: true, f: function* (r) { if (c.g ? yield* c.f(r) : c.f(r)) return a.g ? yield* a.f(r) : a.f(r); if (b) return b.g ? yield* b.f(r) : b.f(r); }};
      }
      case "while": case "do": {
        if (s.semi) this.warnings.push({line: s.line, msg: "There is a ; right after this while(...), so it loops on nothing."});
        const c = this.watch(this.bool(this.ex(s.c), s.line), "check", s.c, s); this.m.loop++; const b = this.scoped(() => this.st(s.b)); this.m.loop--; const first = s.k === "do";
        return {g: true, f: function* (r) {
          let skip = first;
          while (skip || (c.g ? yield* c.f(r) : c.f(r))) { skip = false; const x = b.g ? yield* b.f(r) : b.f(r); if (x === BRK) break; if (x !== undefined && x !== CNT) return x; r.rt.debt += 0.01; if (r.rt.debt >= STEP_MS) yield* r.rt.pay(); r.rt.line = s.line; }
        }};
      }
      case "for": return this.scoped(() => {
        const ini = s.init.map(i => this.st(i)), c = s.c && this.watch(this.bool(this.ex(s.c), s.line), "check", s.c, s), up = s.upd.map(i => this.st(i)); this.m.loop++; const b = this.scoped(() => this.st(s.b)); this.m.loop--;
        return {g: true, f: function* (r) {
          for (const i of ini) i.g ? yield* i.f(r) : i.f(r);
          while (!c || (c.g ? yield* c.f(r) : c.f(r))) { const x = b.g ? yield* b.f(r) : b.f(r); if (x === BRK) break; if (x !== undefined && x !== CNT) return x; for (const u of up) u.g ? yield* u.f(r) : u.f(r); r.rt.debt += 0.01; if (r.rt.debt >= STEP_MS) yield* r.rt.pay(); }
        }};
      });
      case "foreach": return this.scoped(() => {
        const e = this.ex(s.e), it = e.t.endsWith("[]") ? e.t.slice(0, -2) : /^(Array)?List</.test(e.t) ? targ(e.t) : this.err("for-each not applicable to expression type", s.line, "It needs an array or an ArrayList."), t = this.checkType(s.t, s.line); this.assignTo(t, val(it, () => 0), s.line);
        const slot = this.declLocal(s.name, t, s.line); this.m.loop++; const b = this.scoped(() => this.st(s.b)); this.m.loop--;
        return {g: true, f: function* (r) { const a = e.g ? yield* e.f(r) : e.f(r); if (a == null) throw npe("the list"); for (const v of a.items || a) { r.l[slot] = v; const x = b.g ? yield* b.f(r) : b.f(r); if (x === BRK) break; if (x !== undefined && x !== CNT) return x; r.rt.debt += 0.01; if (r.rt.debt >= STEP_MS) yield* r.rt.pay(); } }};
      });
      case "switch": {
        const e = this.ex(s.e), et = unb(e.t), isEnum = this.enumNames(et), seen = new Set();
        if (!isEnum && !["int", "String", "char"].includes(et)) this.err(`switch can't be used on ${e.t}`, s.line, "Use an enum, int or String.");
        this.m.sw++;
        const cs = this.scoped(() => s.cases.map(c => ({
          labels: c.labels.map(l => {
            if (l === null) return null; let v;
            if (isEnum) { if (l.k !== "name") this.err("an enum switch case label must be the unqualified name of an enumeration constant", c.line, `Write just the name: case ${l.name || isEnum[0]}:`); if (!isEnum.includes(l.name)) this.err(`cannot find symbol: ${l.name} in enum ${et}`, c.line, suggest(l.name, isEnum) || `${et} has: ${isEnum.join(", ")}`); v = l.name; } else { const x = this.ex(l); this.assignTo(et, x, c.line); v = x.f({rt: {}, l: []}); }
            if (seen.has(v)) this.err("duplicate case label", c.line); seen.add(v); return v;
          }), b: c.b.map(x => this.guard(() => this.st(x), null)).filter(Boolean)
        }))); this.m.sw--;
        s.cases.forEach((c, i) => { if (i < s.cases.length - 1 && c.b.length && c.b.every(x => this.completes(x) && x.k !== "break" && x.k !== "continue")) this.warnings.push({line: c.line, msg: "This case has no break, so it falls through into the next case."}); });
        return {g: true, f: function* (r) {
          let v = e.g ? yield* e.f(r) : e.f(r); if (v == null) throw npe("the switch value"); if (isEnum) v = v.name;
          let i = cs.findIndex(c => c.labels.includes(v)); if (i < 0) i = cs.findIndex(c => c.labels.includes(null)); if (i < 0) return;
          for (; i < cs.length; i++) for (const x of cs[i].b) { const y = x.g ? yield* x.f(r) : x.f(r); if (y === BRK) return; if (y !== undefined) return y; }
        }};
      }
      case "break": if (!this.m.loop && !this.m.sw) this.err("break outside switch or loop", s.line); return {g: false, f: () => BRK};
      case "continue": if (!this.m.loop) this.err("continue outside of loop", s.line); return {g: false, f: () => CNT};
      case "return": {
        if (!s.e) { if (this.m.ret !== "void") this.err("incompatible types: missing return value", s.line, `${this.m.name}() must return a ${this.m.ret}.`); return {g: false, f: () => ({ret: undefined})}; }
        if (this.m.ret === "void") this.err("incompatible types: unexpected return value", s.line, `${this.m.name}() is void, so it can't return a value.`);
        const e = this.assignTo(this.m.ret, this.ex(s.e), s.line); return e.g ? {g: true, f: function* (r) { return {ret: yield* e.f(r)}; }} : {g: false, f: r => ({ret: e.f(r)})};
      }
      case "throw": { const e = this.ex(s.e); return {g: true, f: function* (r) { const v = e.g ? yield* e.f(r) : e.f(r); throw v instanceof Error ? v : new RunError("RuntimeException", "thrown"); }}; }
      case "try": {
        const b = this.st(s.b), cs = s.cs.map(c => this.scoped(() => ({ty: c.ty.map(t => this.checkType(t, s.line)), slot: this.declLocal(c.n, c.ty[0], s.line), b: this.st(c.b)}))), fin = s.fin && this.st(s.fin);
        return {g: true, f: function* (r) {
          let x; try { x = yield* b.f(r); } catch (e) { const h = e instanceof RunError && cs.find(c => c.ty.some(t => ["Exception", "Throwable", "RuntimeException", e.type].includes(t))); if (!h) throw e; r.l[h.slot] = e; x = yield* h.b.f(r); }
          if (fin) { const y = yield* fin.f(r); if (y !== undefined) return y; } return x;
        }};
      }
    }
    self.err("unsupported statement", s.line);
  }
  enumNames(t) { const c = this.classes.get(t); if (c?.kind === "enum") return c.decl.consts.map(k => k.name); return this.lib[t]?.enum || null; }

  // ---- expressions
  ex(n) {
    switch (n.k) {
      case "lit": { const v = n.v; return {...val(n.t, () => v), lit: true, v}; }
      case "paren": return this.ex(n.e);
      case "this": if (this.m.st) this.err("non-static variable this cannot be referenced from a static context", n.line); return val(this.ci.name, r => r.t);
      case "name": case "field": case "index": { const p = this.place(n); if (p.cls) this.err(`cannot find symbol: variable ${p.cls}`, n.line, `${p.cls} is a class. Use an object made from it, or add .something`); return p.get; }
      case "classlit": { const p = this.place(n.e); if (!p.cls) this.err("cannot find symbol: class", n.line, "Use the class name, for example DcMotor.class"); return val(`Class<${p.cls}>`, () => p.cls); }
      case "cond": { const c = this.bool(this.ex(n.c), n.line), a = this.ex(n.a), b = this.ex(n.b); let t = a.t; if (isNum(unb(a.t)) && isNum(unb(b.t))) t = NUM[Math.max(rank(unb(a.t)), rank(unb(b.t)))]; else if (this.cost(b, a.t) < 0) { if (this.cost(a, b.t) < 0) this.err(`incompatible types in ?: (${a.t} and ${b.t})`, n.line); t = b.t; } return gen(t, function* (r) { return (c.g ? yield* c.f(r) : c.f(r)) ? (a.g ? yield* a.f(r) : a.f(r)) : (b.g ? yield* b.f(r) : b.f(r)); }); }
      case "instanceof": { const e = this.ex(n.e), t = this.checkType(n.t, n.line); return un1(e, "boolean", v => v !== null && (v instanceof JObj ? this.sub(v.cls.name, t) : this.sub(v?.jtype || e.t, t))); }
      case "un": {
        const e = this.ex(n.e), t = unb(e.t);
        if (n.op === "!") { if (t !== "boolean") this.err(`bad operand type ${e.t} for unary operator '!'`, n.line); return un1(e, "boolean", v => !v); }
        if (!isNum(t)) this.err(`bad operand type ${e.t} for unary operator '${n.op}'`, n.line);
        return n.op === "-" ? un1(e, t, t === "int" ? v => (-v) | 0 : v => -v) : n.op === "~" ? un1(e, t, v => ~v) : {...e, t};
      }
      case "cast": return this.cast(n);
      case "bin": return this.binary(n.op, n.op === "&&" || n.op === "||" ? this.ex(n.a) : this.ex(n.a), this.ex(n.b), n.line);
      case "assign": return this.assign(n);
      case "inc": { const one = {...val("int", () => 1), lit: true}; return this.assign({l: n.e, op: n.op[0], line: n.line}, one, !n.pre); }
      case "call": return this.call(n);
      case "new": return this.create(n);
      case "newarr": {
        this.checkType(n.t, n.line); const ds = list(n.dims.map(d => this.assignTo("int", this.ex(d), n.line))), t = n.t + "[]".repeat(n.dims.length + n.extra), el = n.extra ? null : this.zero(n.t);
        const mk = (d, i) => { if (d[i] < 0) throw new RunError("NegativeArraySizeException", String(d[i])); return Array.from({length: d[i]}, () => i + 1 < d.length ? mk(d, i + 1) : el); };
        return un1(ds, t, d => mk(d, 0));
      }
      case "arrinit": if (n.t) return this.arr(n, n.t); this.err("illegal start of expression", n.line); break;
      case "superctor": { const as = n.args.map(a => this.ex(a)); const sup = this.ci.sup; if (!sup) return val("void", () => undefined); const m = this.pick(sup.decl.ctors, as, sup.name, n.line); const al = this.coerce(m.params.map(p => p.t), as, n.line); return gen("void", function* (r) { yield* r.rt.invoke(m, r.t, al.g ? yield* al.f(r) : al.f(r)); }); }
    }
    this.err("unsupported expression", n.line);
  }
  zero(t) { return t === "boolean" ? false : isNum(t) ? 0 : t === "char" ? "\0" : null; }
  cast(n) {
    const e = this.ex(n.e), t = this.checkType(n.t, n.line), f = unb(e.t);
    if (isNum(t)) {
      if (e.t === "Object") return un1(e, t, v => unbox(v));
      if (!isNum(f)) this.err(`incompatible types: ${e.t} cannot be converted to ${t}`, n.line, e.t === "String" ? `Use ${t === "int" ? "Integer.parseInt" : "Double.parseDouble"}(...)` : "");
      if (t === "int") return un1(e, t, v => Number.isNaN(v) ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(v))));
      if (t === "long") return un1(e, t, v => Number.isNaN(v) ? 0 : Math.trunc(v)); if (t === "float") return un1(e, t, v => Math.fround(v)); return {...e, t, lit: false};
    }
    if (this.cost(e, t) < 0 && !this.sub(t, e.t)) this.err(`incompatible types: ${e.t} cannot be converted to ${t}`, n.line);
    return un1(e, t, v => { if (v instanceof JObj && this.classes.has(base(t)) && !this.sub(v.cls.name, t)) throw new RunError("ClassCastException", `${v.cls.name} cannot be cast to ${t}`); return unbox(v); });
  }
  binary(op, a, b, line) {
    const ta = unb(a.t), tb = unb(b.t), bad = h => this.err(`bad operand types for binary operator '${op}': ${a.t} and ${b.t}`, line, h);
    if (a.t === "void" || b.t === "void") this.err("'void' type not allowed here", line);
    if (op === "+" && (a.t === "String" || b.t === "String")) return bi2(a, b, "String", (x, y) => str(x, ta) + str(y, tb));
    if (op === "&&" || op === "||") {
      if (ta !== "boolean" || tb !== "boolean") bad(`Both sides of ${op} have to be true/false.`); const or = op === "||";
      return !a.g && !b.g ? val("boolean", r => or ? a.f(r) || b.f(r) : a.f(r) && b.f(r)) : gen("boolean", function* (r) { const x = a.g ? yield* a.f(r) : a.f(r); if (x === or) return x; return b.g ? yield* b.f(r) : b.f(r); });
    }
    if (op === "==" || op === "!=") {
      const ok = (isNum(ta) && isNum(tb)) || ta === tb || (!PRIMS.has(ta) && !PRIMS.has(tb) && (this.sub(a.t, b.t) || this.sub(b.t, a.t)));
      if (!ok) this.err(`incomparable types: ${a.t} and ${b.t}`, line);
      if (a.t === "String" && b.t === "String") this.warnings.push({line, msg: "Compare Strings with .equals(...), not ==. With == Java asks if they are the same object."});
      return op === "==" ? bi2(a, b, "boolean", (x, y) => x === y) : bi2(a, b, "boolean", (x, y) => x !== y);
    }
    if ((op === "&" || op === "|" || op === "^") && ta === "boolean" && tb === "boolean") return bi2(a, b, "boolean", op === "&" ? (x, y) => x && y : op === "|" ? (x, y) => x || y : (x, y) => x !== y);
    if (!isNum(ta) || !isNum(tb)) bad(a.t === "boolean" ? "A true/false value can't be used as a number." : "");
    if (op === "<") return bi2(a, b, "boolean", (x, y) => x < y); if (op === ">") return bi2(a, b, "boolean", (x, y) => x > y);
    if (op === "<=") return bi2(a, b, "boolean", (x, y) => x <= y); if (op === ">=") return bi2(a, b, "boolean", (x, y) => x >= y);
    const t = NUM[Math.max(rank(ta), rank(tb))], I = t === "int", W = I || t === "long";
    const div0 = y => { if (y === 0) throw new RunError("ArithmeticException", "/ by zero"); };
    switch (op) {
      case "+": return bi2(a, b, t, I ? (x, y) => (x + y) | 0 : (x, y) => x + y);
      case "-": return bi2(a, b, t, I ? (x, y) => (x - y) | 0 : (x, y) => x - y);
      case "*": return bi2(a, b, t, I ? Math.imul : (x, y) => x * y);
      case "/":
        if (W && a.lit && b.lit && b.v !== 0 && a.v % b.v !== 0) this.warnings.push({line, msg: `${a.v}/${b.v} is whole-number division and gives ${Math.trunc(a.v / b.v)}. Write ${a.v}.0/${b.v} for a decimal answer.`});
        return bi2(a, b, t, W ? (x, y) => { div0(y); return Math.trunc(x / y); } : (x, y) => x / y);
      case "%": return bi2(a, b, t, W ? (x, y) => { div0(y); return x % y; } : (x, y) => x % y);
      default: if (!W) bad(); return bi2(a, b, t, op === "&" ? (x, y) => x & y : op === "|" ? (x, y) => x | y : (x, y) => x ^ y);
    }
  }
  assign(n, rhs, post) {
    const p = this.place(n.l); if (!p.set) this.err(p.cls ? `cannot find symbol: variable ${p.cls}` : p.fin ? `cannot assign a value to final variable ${p.fin}` : "unexpected type: a variable is required here", n.line, p.fin ? "Something marked final can never change." : "A single = stores a value. To compare two things, use == with two equals signs.");
    const r0 = rhs || (n.r.k === "arrinit" ? this.arr(n.r, p.t) : this.ex(n.r));
    let v;
    if (n.op) { v = this.binary(n.op, p.peek, r0, n.line); if (v.t !== p.t) { if (p.t === "String" || v.t === "boolean") this.assignTo(p.t, v, n.line); else { const t = unb(p.t); v = t === "int" ? un1(v, t, x => Number.isNaN(x) ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(x)))) : t === "long" ? un1(v, t, Math.trunc) : {...v, t}; } } } else v = this.assignTo(p.t, r0, n.line);
    const pre = p.pre, set = p.set, pk = p.peek;
    return gen(p.t, function* (r) {                          // pre evaluates the object/index exactly once
      const ctx = pre ? (pre.g ? yield* pre.f(r) : pre.f(r)) : null, save = r.ctx; r.ctx = ctx; const old = post ? pk.f(r) : 0;
      const x = v.g ? yield* v.f(r) : v.f(r); r.ctx = save; set(r, x, ctx); return post ? old : x;
    });
  }

  // a place is something you can read and maybe assign: {t, get, peek, set, pre} or {cls} for a class name
  place(n) {
    if (n.k === "paren") return this.place(n.e);
    if (n.k === "name") {
      const L = this.local(n.name);
      if (L) { const s = L.slot, name = n.name, g = val(L.t, r => { const v = r.l[s]; if (v === undefined) throw new RunError("Error", `variable ${name} might not have been initialized`, "Give it a starting value where you declare it."); return v; }); return {t: L.t, get: g, peek: g, set: (r, v) => { r.l[s] = v; }}; }
      let up = 0;
      for (let ci = this.ci; ci; ci = ci.outer, up++) { const f = this.findField(ci, n.name); if (f) return this.fieldPlace(f, n.name, up, ci, n.line); }
      if (this.classes.has(n.name)) return {cls: n.name};
      if (this.lib[n.name]) { if (!this.used.has(n.name)) this.used.set(n.name, n.line); return {cls: n.name}; }
      const names = []; this.m.scopes.forEach(s => names.push(...s.keys())); for (let ci = this.ci; ci; ci = ci.outer) for (let s = ci; s; s = s.sup) { names.push(...s.fields.keys()); if (s.libSup) names.push(...Object.keys(this.lib[s.libSup].fields || {})); }
      this.err(`cannot find symbol: variable ${n.name}`, n.line, suggest(n.name, [...names, ...this.classes.keys(), ...Object.keys(this.lib).filter(k => !k.startsWith("$"))]) || "Declare it first, or check the spelling.");
    }
    if (n.k === "index") {
      const a = this.ex(n.a), i = this.assignTo("int", this.ex(n.i), n.line); if (!a.t.endsWith("[]")) this.err(`array required, but ${a.t} found`, n.line, /List/.test(a.t) ? "Lists use .get(i)" : "");
      const t = a.t.slice(0, -2), chk = (A, I) => { if (A == null) throw npe("the array"); if (I < 0 || I >= A.length) throw new RunError("ArrayIndexOutOfBoundsException", `Index ${I} out of bounds for length ${A.length}`, `Arrays count from 0, so the last index here is ${A.length - 1}.`); };
      const pre = bi2(a, i, "", (A, I) => { chk(A, I); return [A, I]; });
      return {t, pre, get: un1(pre, t, ([A, I]) => A[I]), peek: val(t, r => r.ctx[0][r.ctx[1]]), set: (r, v, c) => { c[0][c[1]] = v; }};
    }
    if (n.k === "field") {
      const o = ["name", "field", "paren"].includes(n.o.k) ? this.place(n.o) : {t: null, get: this.ex(n.o)};
      if (o.cls) {
        const ci = this.classes.get(o.cls), L = this.lib[o.cls];
        if (ci) {
          if (ci.statics[n.name]) { const e = ci.statics[n.name]; return {t: ci.name, get: val(ci.name, () => e)}; }
          const f = this.findField(ci, n.name); if (f?.st) { return this.staticPlace(f, n.name); } if (f) this.err(`non-static variable ${n.name} cannot be referenced from a static context`, n.line);
          if (ci.decl.inner.some(i => i.name === n.name)) return {cls: n.name};
          this.err(`cannot find symbol: variable ${n.name} in class ${o.cls}`, n.line, suggest(n.name, Object.keys(ci.statics)));
        }
        if (L.enum?.includes(n.name)) { const v = this.lib.$enum(o.cls, n.name); return {t: o.cls, get: val(o.cls, () => v)}; }
        if (this.lib[o.cls + "." + n.name]) return {cls: o.cls + "." + n.name};
        const s = L.statics?.[n.name]; if (s) return {t: s[0], get: val(s[0], () => s[1])};
        for (const e of L.ext || []) if (this.lib[e + "." + n.name]) return {cls: e + "." + n.name};
        this.err(`cannot find symbol: variable ${n.name} in class ${o.cls}`, n.line, suggest(n.name, [...(L.enum || []), ...Object.keys(L.statics || {})]) || (L.enum ? `Choices: ${L.enum.join(", ")}` : ""));
      }
      const e = o.get, name = n.name, what = this.txt(n.o);
      if (e.t.endsWith("[]")) { if (name !== "length") this.err(`cannot find symbol: variable ${name}`, n.line, "Arrays have .length"); return {t: "int", get: un1(e, "int", v => { if (v == null) throw npe(what); return v.length; })}; }
      const ci = this.classes.get(base(e.t));
      if (ci) {
        const f = this.findField(ci, name); if (!f) this.err(`cannot find symbol: variable ${name} in class ${ci.name}`, n.line, suggest(name, [...ci.fields.keys()]));
        if (f.st) return this.staticPlace(f, name); const rd = v => { if (v == null) throw npe(what); return f.lib ? v.host[name] : v.f[name]; };
        return {t: f.t, pre: e, get: un1(e, f.t, rd), peek: val(f.t, r => rd(r.ctx)), fin: f.fin && name, set: f.fin || f.lib ? null : (r, v, c) => { if (c == null) throw npe(what); c.f[name] = v; }};
      }
      const t = this.libField(base(e.t), name);
      if (!t) { const L = this.lib[base(e.t)]; this.err(`cannot find symbol: variable ${name} in ${e.t}`, n.line, this.libMethods(base(e.t), name).length ? `${name} is a method, so it needs (): ${name}()` : suggest(name, Object.keys(L?.fields || {}))); }
      return {t, get: un1(e, t, v => { if (v == null) throw npe(what); return v[name]; })};
    }
    return {t: null, get: this.ex(n)};
  }
  txt(n) { return n.k === "name" ? n.name : n.k === "field" ? this.txt(n.o) + "." + n.name : n.k === "call" ? n.name + "()" : n.k === "this" ? "this" : "value"; }
  libField(t, name) { const L = this.lib[t]; if (!L) return null; if (L.fields?.[name]) return L.fields[name]; for (const e of L.ext || []) { const r = this.libField(e, name); if (r) return r; } return null; }
  findField(ci, name) {
    for (let s = ci; s; s = s.sup) { if (s.fields.has(name)) return s.fields.get(name); if (s.kind === "enum" && s.statics[name]) return {t: s.name, st: true, fin: true, cls: s}; if (s.libSup) { const t = this.libField(s.libSup, name); if (t) return {t, lib: true}; } }
    return null;
  }
  staticPlace(f, name) { const st = f.cls.statics, g = val(f.t, () => st[name]); return {t: f.t, get: g, peek: g, fin: f.fin && name, set: f.fin ? null : (r, v) => { st[name] = v; }}; }
  fieldPlace(f, name, up, ci, line) {
    if (f.st) return this.staticPlace(f, name);
    if (this.m.st) this.err(`non-static variable ${name} cannot be referenced from a static context`, line, "Remove static from this method.");
    this.reach(up, name, line); const g = val(f.t, r => { let o = r.t; for (let i = 0; i < up; i++) o = o.outer; return f.lib ? o.host[name] : o.f[name]; });
    const init = this.m.name === "<init>";
    return {t: f.t, get: g, peek: g, fin: f.fin && !init && name, set: (f.fin && !init) || f.lib ? null : (r, v) => { let o = r.t; for (let i = 0; i < up; i++) o = o.outer; o.f[name] = v; }};
  }
  reach(up, name, line) { let c = this.ci; for (let i = 0; i < up; i++) { if (c.st) this.err(`non-static variable ${name} cannot be referenced from a static context`, line, `${c.name} is static, so it can't see the OpMode's own variables. Remove static from class ${c.name}, or pass the value in.`); c = c.outer; } }

  // ---- calls
  coerce(ps, as, line) { return list(as.map((a, i) => this.assignTo(ps[i], a, line))); }
  pick(ms, as, name, line) {
    if (!ms.length && !as.length) return {params: [], run: null, n: 0, slots: []};
    let best = null, bc = 1e9; for (const m of ms) { if (m.params.length !== as.length) continue; let c = 0; for (let i = 0; i < as.length; i++) { const k = this.cost(as[i], m.params[i].t); if (k < 0) { c = -1; break; } c += k; } if (c >= 0 && c < bc) { bc = c; best = m; } }
    if (best) return best;
    if (ms.length === 1 && ms[0].params.length === as.length) this.coerce(ms[0].params.map(p => p.t), as, line);
    this.err(`method ${name} cannot be applied to given types`, line, `It needs (${ms.length ? ms.map(m => m.params.map(p => p.t + " " + p.name).join(", ")).join(") or (") : ""}) but got (${as.map(a => a.t).join(", ")}).`);
  }
  userMethods(ci, name) { const r = [], seen = new Set(); for (let s = ci; s; s = s.sup) { for (const m of s.methods.values()) if (m.name === name && !seen.has(m.key)) { seen.add(m.key); r.push(m); } for (const i of s.impl) { const I = this.classes.get(i); if (I) for (const m of I.methods.values()) if (m.name === name && !seen.has(m.key)) { seen.add(m.key); r.push(m); } } } return r; }
  libMethods(t, name, key = "methods") { const L = this.lib[t]; if (!L) return []; const r = L[key]?.[name]; const own = r ? (Array.isArray(r) ? r : [r]) : []; return own.length ? own : (L.ext || []).flatMap(e => this.libMethods(e, name, key)); }
  allNames(t) { const L = this.lib[t]; return L ? [...Object.keys(L.methods || {}), ...(L.ext || []).flatMap(e => this.allNames(e))] : []; }
  call(n) {
    const as = n.args.map(a => this.ex(a)), name = n.name;
    for (const a of as) if (a.t === "void") this.err("'void' type not allowed here", n.line, "That method doesn't give back a value.");
    if (n.sup) { const ms = this.ci.sup ? this.userMethods(this.ci.sup, name) : []; if (!ms.length) this.err(`cannot find symbol: method ${name}()`, n.line); const m = this.pick(ms, as, name, n.line); return this.userCall(m, val("", r => r.t), as, n.line, true); }
    if (!n.o) {
      let up = 0;
      for (let ci = this.ci; ci; ci = ci.outer, up++) {
        const ms = this.userMethods(ci, name), u = up;
        if (ms.length) { const m = this.pick(ms, as, name, n.line); if (!m.st) { if (this.m.st) this.err(`non-static method ${name}() cannot be referenced from a static context`, n.line); this.reach(up, name, n.line); } return this.userCall(m, val("", r => { let o = r.t; for (let i = 0; i < u; i++) o = o?.outer; return o; }), as, n.line); }
        for (const l of this.libSupers(ci)) { const ls = this.libMethods(l, name); if (ls.length) { this.reach(up, name, n.line); return this.libCall(ls, val(l, r => { let o = r.t; for (let i = 0; i < u; i++) o = o.outer; return o.host; }), name, as, n.line, l); } }
      }
      const names = []; for (let ci = this.ci; ci; ci = ci.outer) { names.push(...[...ci.methods.values()].map(m => m.name)); this.libSupers(ci).forEach(l => names.push(...this.allNames(l))); }
      this.err(`cannot find symbol: method ${name}(${as.map(a => a.t).join(", ")})`, n.line, suggest(name, names) || `No method called ${name} exists in this class yet.`);
    }
    const o = ["name", "field", "paren"].includes(n.o.k) ? this.place(n.o) : {get: this.ex(n.o)};
    if (o.cls) {
      const ci = this.classes.get(o.cls);
      if (ci) {
        if (ci.kind === "enum" && name === "values" && !as.length) { const vs = ci.decl.consts.map(k => ci.statics[k.name]); return val(ci.name + "[]", () => vs.slice()); }
        if (ci.kind === "enum" && name === "valueOf" && as.length === 1) return un1(this.assignTo("String", as[0], n.line), ci.name, v => { if (!ci.statics[v]) throw new RunError("IllegalArgumentException", `No enum constant ${ci.name}.${v}`); return ci.statics[v]; });
        const ms = this.userMethods(ci, name); if (!ms.length) this.err(`cannot find symbol: method ${name}() in class ${o.cls}`, n.line, suggest(name, [...ci.methods.values()].map(m => m.name)));
        const m = this.pick(ms, as, name, n.line); if (!m.st) this.err(`non-static method ${name}() cannot be referenced from a static context`, n.line, `Make an object first: ${o.cls} x = new ${o.cls}();`); return this.userCall(m, val("", () => null), as, n.line);
      }
      const ls = this.libMethods(o.cls, name, "smethods"), L = this.lib[o.cls];
      if (!ls.length) this.err(`cannot find symbol: method ${name}() in ${o.cls}`, n.line, this.libMethods(o.cls, name).length ? `Call it on your own variable, not on the class ${o.cls}.` : suggest(name, Object.keys(L.smethods || {})));
      const impl = L.impl; return this.libCall(ls, val(o.cls, r => impl(r.rt)), name, as, n.line, o.cls);
    }
    const e = o.get, t = base(e.t), what = this.txt(n.o), ci = this.classes.get(t);
    if (PRIMS.has(t) || t === "void") this.err(`${t} cannot be dereferenced`, n.line, `${what} is a plain ${t}. It has no methods.`);
    if (e.t.endsWith("[]")) this.err(`cannot find symbol: method ${name}()`, n.line, "Arrays don't have methods. For the size use .length");
    if (ci) {
      if (ci.kind === "enum" && !this.userMethods(ci, name).length) return this.enumCall(e, name, as, n.line);
      const ms = this.userMethods(ci, name); if (ms.length) { const m = this.pick(ms, as, name, n.line); return this.userCall(m, un1(e, "", v => { if (v == null) throw npe(what); return v; }), as, n.line); }
      for (const l of this.libSupers(ci)) { const ls = this.libMethods(l, name); if (ls.length) return this.libCall(ls, un1(e, l, v => { if (v == null) throw npe(what); return v.host; }), name, as, n.line, l); }
      this.err(`cannot find symbol: method ${name}() in class ${ci.name}`, n.line, suggest(name, [...ci.methods.values()].map(m => m.name)));
    }
    if (this.lib[t]?.enum || (name === "toString" && !this.libMethods(t, name).length) || name === "hashCode") return this.enumCall(e, name, as, n.line);
    const ls = this.libMethods(t, name);
    if (!ls.length) this.err(`cannot find symbol: method ${name}(${as.map(a => a.t).join(", ")}) in ${e.t}`, n.line, suggest(name, this.allNames(t)) || (this.allNames(t).length ? `${t} has: ${this.allNames(t).slice(0, 8).join(", ")}` : ""));
    if (t === "String") { const S = this.lib.$str; return this.libCall(ls, un1(e, t, v => { if (v == null) throw npe(what); return new S(v); }), name, as, n.line, t); }
    return this.libCall(ls, un1(e, t, v => { if (v == null) throw npe(what); return v; }), name, as, n.line, e.t);
  }
  enumCall(e, name, as, line) {
    const M = {name: ["String", v => v.name], toString: ["String", v => str(v, e.t)], ordinal: ["int", v => v.ord]}[name];
    if (M && !as.length) return un1(e, M[0], v => { if (v == null) throw npe("the value"); return M[1](v); });
    if (name === "equals" && as.length === 1) return bi2(e, as[0], "boolean", (a, b) => a === b);
    this.err(`cannot find symbol: method ${name}() in ${e.t}`, line);
  }
  userCall(m, obj, as, line, exact) {
    const al = this.coerce(m.params.map(p => p.t), as, line), key = m.key;
    const here = this.tracing && ["local", "expr", "return"].includes(this.now?.k) && this.now, vars = here && this.inside(); if (here) here.calls = true;
    return gen(m.ret, function* (r) {
      const o = obj.g ? yield* obj.f(r) : obj.f(r), av = al.g ? yield* al.f(r) : al.f(r); let t = m;
      if (!m.st && !exact && o) for (let c = o.cls; c; c = c.sup) if (c.methods.has(key)) { t = c.methods.get(key); break; }
      if (here && r.rt.trace?.length < MOST_TRACE) r.rt.trace.push({kind: "call", from: here.from, to: here.to, name: m.name, args: av.map((a, i) => str(a, m.params[i].t)), vars: vars(r), ...linked(r)});
      const ln = r.rt.line, v = yield* r.rt.invoke(t, o, av); r.rt.line = ln; return v;
    });
  }
  libCall(ls, obj, name, as, line, owner) {
    const E = targ(owner); let best = null, bc = 1e9;
    for (const s of ls) {
      const S = sig(s), n = S.ps.length; let ps;
      if (S.varargs) { if (as.length < n - 1) continue; ps = as.map((_, i) => S.ps[Math.min(i, n - 1)]); } else { if (as.length !== n) continue; ps = S.ps; }
      ps = ps.map(p => p === "E" ? E || "Object" : p); let c = S.varargs ? 20 : 0;
      for (let i = 0; i < as.length; i++) { const k = ps[i] === "Class<T>" ? (as[i].t.startsWith("Class<") ? 0 : -1) : this.cost(as[i], ps[i]); if (k < 0) { c = -1; break; } c += k; }
      if (c >= 0 && c < bc) { bc = c; best = {S, ps}; }
    }
    if (!best) {
      const S = sig(ls[0]); if (ls.length === 1 && !S.varargs && S.ps.length === as.length && !S.ps.includes("Class<T>")) this.coerce(S.ps.map(p => p === "E" ? E || "Object" : p), as, line);
      this.err(`method ${name} in ${base(owner)} cannot be applied to given types`, line, `It needs (${ls.map(l => /\((.*)\)/.exec(l)[1].replace(/,/g, ", ").replace(/Class<T>/, "SomeType.class")).join(") or (")}) but got (${as.map(a => a.t).join(", ")}).`);
    }
    const {S, ps} = best, al = list(as.map((a, i) => ps[i] === "Class<T>" ? a : this.boxFor(ps[i], a))); let t = S.ret; if (t === "T") t = targ(as[0].t); if (t === "E") t = E || "Object";
    if (S.gen) return gen(t, function* (r) { const o = obj.g ? yield* obj.f(r) : obj.f(r), a = al.g ? yield* al.f(r) : al.f(r); if (typeof o[name] !== "function") return yield* r.rt.callAction(o, name, a); return yield* o[name](...a); });
    if (/^(Double|Float|Character)$/.test(E) && S.ps.includes("E")) return bi2(obj, al, t, (o, a) => { o.of = BOXED[E]; return o[name](...a); });       // so a list of doubles prints 4.0, not 4
    return bi2(obj, al, t, (o, a) => o[name](...a));
  }
  create(n) {
    const t = this.checkType(n.t.replace(/<>$/, ""), n.line), b = base(t), as = n.args.map(a => this.ex(a)), ci = this.classes.get(b);
    if (ci) {
      if (ci.kind !== "class") this.err(`${ci.kind} types may not be instantiated`, n.line); if (ci.decl.mods.set.has("abstract")) this.err(`${b} is abstract; cannot be instantiated`, n.line);
      const m = this.pick(ci.decl.ctors, as, b, n.line), al = this.coerce(m.params.map(p => p.t), as, n.line); let up = 0, c = this.ci; while (c && c !== ci.outer) { c = c.outer; up++; } const inner = ci.outer && !ci.st && c;
      if (inner && this.m.st) this.err(`non-static class ${b} cannot be created from a static context`, n.line);
      return gen(b, function* (r) { let o = inner ? r.t : null; for (let i = 0; i < up && o; i++) o = o.outer; return yield* r.rt.make(ci, o, al.g ? yield* al.f(r) : al.f(r), m); });
    }
    const L = this.lib[b]; if (!L.ctor) this.err(`${b} cannot be created with new`, n.line, L.iface ? `${b} is an interface.` : L.hw ? `Get it from the robot instead: hardwareMap.get(${b}.class, "name")` : "");
    const self = {g: false, t: b, f: r => ({make: (...a) => L.make(r.rt, ...a)})}; const e = this.libCall(L.ctor.map(p => `${b}(${p})`), self, "make", as, n.line, t.includes("<") ? t : b); return {...e, t: n.t.endsWith("<>") ? b : t};
  }
}

// ------------------------------------------------------------------ runtime
export class Runtime {
  constructor(prog, host) { this.prog = prog; this.host = host; this.debt = 0; this.line = 0; this.depth = 0; }
  *pay() { while (this.debt >= STEP_MS) { this.debt -= STEP_MS; yield; } }
  zero(t) { return t === "boolean" ? false : isNum(t) ? 0 : t === "char" ? "\0" : null; }
  *invoke(m, self, args) {
    if (!m.run) { if (m.name && m.name !== "<init>") throw new RunError("AbstractMethodError", m.name); return; }
    if (++this.depth > 400) throw new RunError("StackOverflowError", `${m.name}() kept calling itself`, "A method that calls itself needs a way to stop.");
    const l = new Array(m.n); m.slots.forEach((s, i) => { l[s] = args[i]; });
    const r = {rt: this, t: self, l, ctx: null}, mark = m.vars && ((kind, [from, to]) => ({kind, from, to, name: m.name, given: m.params.map((p, i) => ({name: p.name, value: str(args[i], p.t)})), vars: m.vars(r), ...linked(r)}));
    if (mark) yield* this.write(mark("enter", m.top));
    const x = yield* m.run.f(r); this.depth--;
    if (mark && !x) yield* this.write(mark("leave", m.end));
    return x?.ret;
  }
  *write(e) { if (this.trace?.length < MOST_TRACE) this.trace.push(e); yield* this.hold(e); }
  /** Waits on this line for as long as onLine says to. The motors keep going. */
  *hold(e) { const until = this.host.sim.t + (this.onLine?.(e) || 0); while (this.host.sim.t < until && !this.host.stopping) yield; }
  *make(ci, outer, args, ctor) {
    const o = new JObj(ci, outer); for (let s = ci; s; s = s.sup) if (s.libSup) o.host = this.host;
    if (this.trace && [...ci.fields.values()].some(f => !f.st && f.t === ci.name)) { (this.made ||= []).push(o); o.id = this.made.length; }
    yield* this.initObj(ci, o, ci, ctor, args); return o;
  }
  *initObj(ci, o, top, ctor, args) {
    for (const f of ci.init) o.f[f.n] = this.zero(f.t);
    if (ci.sup) { const has = JSON.stringify(ctor?.body?.b?.[0]?.e?.k || "") === '"superctor"'; yield* this.initObj(ci.sup, o, top, has ? null : ci.sup.decl.ctors.find(c => !c.params.length), []); }
    const r = {rt: this, t: o, l: new Array(ci.initN), ctx: null};
    for (const f of ci.init) if (f.e) { this.line = f.line; o.f[f.n] = f.e.g ? yield* f.e.f(r) : f.e.f(r); }
    if (ctor) yield* this.invoke(ctor, o, args);
  }
  *call(o, name, args = []) { for (let c = o.cls; c; c = c.sup) for (const m of c.methods.values()) if (m.name === name && m.params.length === args.length) return yield* this.invoke(m, o, args); }
  *callAction(o, name, args) { return o instanceof JObj ? yield* this.call(o, name, args) : yield* o[name](...args); }
  has(o, name) { for (let c = o.cls; c; c = c.sup) for (const m of c.methods.values()) if (m.name === name && m.body) return true; return false; }
  *main() {                                                  // the whole life of one OpMode
    for (const ci of this.prog.classes.values()) for (const f of ci.sinit) { const r = {rt: this, t: null, l: [], ctx: null}; ci.statics[f.n] = f.e ? (f.e.g ? yield* f.e.f(r) : f.e.f(r)) : this.zero(f.t); }
    const ci = this.prog.entry, o = yield* this.make(ci, null, [], ci.decl.ctors.find(c => !c.params.length));
    this.host.ready();
    if (this.prog.kind === "LinearOpMode") { yield* this.call(o, "runOpMode"); return; }
    yield* this.call(o, "init"); this.host.flush();
    while (!this.host.started) { if (this.has(o, "init_loop")) { yield* this.call(o, "init_loop"); this.host.flush(); } this.debt += 8; yield* this.pay(); }
    if (this.has(o, "start")) yield* this.call(o, "start");
    while (!this.host.stopping) { yield* this.call(o, "loop"); this.host.flush(); this.debt += 8; yield* this.pay(); }
    if (this.has(o, "stop")) yield* this.call(o, "stop");
  }
}

const MOST_TRACE = 4000;
/** Compile source. trace: write down every line as it runs, in rt.trace. Returns {ok, errors:[{line,message,hint}], warnings:[{line,msg}], prog} */
export function compile(src, lib, {trace = false, paced = false} = {}) {
  let unit; try { unit = new Parser(src).unit(); } catch (e) { if (e instanceof JavaError) return {ok: false, errors: [e], warnings: []}; throw e; }
  const c = new Compiler(unit, lib); c.tracing = trace || paced; c.paced = paced; c.compile();
  const errors = c.errors.sort((a, b) => a.line - b.line); let entry = null, kind = null, name = "";
  if (!errors.length) {
    const ops = [...c.classes.values()].filter(ci => !ci.decl.mods.set.has("abstract") && c.libSupers(ci).some(l => l === "LinearOpMode" || l === "OpMode"));
    if (!ops.length) errors.push(new JavaError("No OpMode found", unit.classes[0].line, `Make your class an OpMode: public class ${unit.classes[0].name} extends LinearOpMode`));
    else {
      entry = ops.find(o => !o.outer) || ops[0]; kind = c.libSupers(entry).includes("LinearOpMode") ? "LinearOpMode" : "OpMode";
      const an = entry.decl.mods.ann.find(a => a.name === "TeleOp" || a.name === "Autonomous");
      if (!an) errors.push(new JavaError(`${entry.name} won't show up on the Driver Station`, entry.decl.line, 'Put @TeleOp(name = "My OpMode") or @Autonomous(name = "My OpMode") on the line above the class.'));
      else { if (entry.decl.mods.ann.some(a => a.name === "Disabled")) errors.push(new JavaError("This OpMode is @Disabled", an.line, "Remove @Disabled to run it.")); name = an.args.name?.v || entry.name; kind = {kind, mode: an.name}; }
    }
  }
  return {ok: !errors.length, trace, errors, warnings: c.warnings.sort((a, b) => a.line - b.line), name, mode: kind?.mode, prog: errors.length ? null : {classes: c.classes, entry, kind: kind.kind}};
}
