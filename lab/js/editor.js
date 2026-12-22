// The code editor: CodeMirror, plus an explanation under the line being typed, gray text that finishes the current word (Tab takes it),
// and a list of real FTC names for everything else.
import {follow, names, squash, indentOf} from "./suggest.js";

const open = text => text.split("{").length > text.split("}").length;   // a { still needs its }

/**
 * guide(): {now: [lines of the current step], all: [every line worth explaining]}
 * known(): declarations the list of names should know about, when they aren't in the editor.
 * onEnter(row): called when Enter is pressed; return true if it's been dealt with, or a string to show under the line.
 * onFollow(line, progress): what's being typed, whenever that changes.
 */
export function createEditor(area, {guide, known = () => "", onChange, onEnter, onFollow}) {
  const CM = window.CodeMirror;
  let mark = null, under = null, at = null, bad = null, note = "";

  const cm = CM.fromTextArea(area, {
    mode: "text/x-java", theme: "darcula", lineNumbers: true, indentUnit: 4, lineWrapping: true,
    extraKeys: {Tab: tab, "Shift-Tab": "indentLess", Enter: enter, "Ctrl-Space": () => list()}
  });
  // long lines wrap, and the rest of the line starts a little further in than the line does
  cm.on("renderLine", (_, line, el) => {
    const w = (CM.countColumn(line.text.match(/^\s*/)[0], null, 4) + 4) * cm.defaultCharWidth();
    el.style.textIndent = -w + "px";
    el.style.paddingLeft = w + 4 + "px";
    const indent = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    if (indent) indent.data = indent.data.replace(/^[ \u00a0]+/, s => "\u00a0".repeat(s.length));      // so it doesn't wrap right after the indent
  });
  cm.refresh();
  const lines = () => cm.getValue().split("\n");
  const row = () => cm.getCursor().line;

  // ---- what's on this line? ----
  function read(text) {
    const {now, all} = guide();
    const tries = now.map(line => ({line, f: follow(line, text), now: true}));
    return tries.find(t => t.f.on && t.f.parts.length) || all.map(line => ({line, f: follow(line, text)})).find(t => t.f.done)
      || tries.find(t => t.f.parts.length || t.f.caps) || null;
  }

  function refresh() {
    const c = cm.getCursor(), text = cm.getLine(c.line);
    at = text.trim() ? read(text) : null;
    mark?.clear();
    mark = null;
    const end = !cm.somethingSelected() && !text.slice(c.ch).trim();
    if (at?.now && end) {
      if (at.f.fill && squash(text).length > 1) key(c, at.f.fill, "Tab", tab);
      else if (at.f.done) key(c, "", "Enter", enter);
    }
    explain(c.line, text);
    onFollow(at?.now ? at.line : null, at?.f);
  }

  function key(pos, text, name, act) {
    const el = document.createElement("span"), k = document.createElement("kbd");
    el.className = "ghost";
    el.setAttribute("aria-hidden", "true");
    el.textContent = text;
    k.textContent = name;
    el.append(k);
    el.addEventListener("mousedown", e => { e.preventDefault(); act(); cm.focus(); });
    mark = cm.setBookmark(pos, {widget: el, insertLeft: true, handleMouseEvents: false});
  }

  function explain(line, text) {
    const rows = (at?.f.parts || []).filter(p => p.say), extra = note || (at?.f.caps ? `Capital letters matter. It's ${at.f.caps}` : at?.f.gap || "");
    const want = rows.length || extra ? JSON.stringify([rows, extra, indentOf(text)]) : "";
    if (under && (under.want !== want || cm.getLineNumber(under.widget.line) !== line)) { under.widget.clear(); under = null; }
    if (!want || under) return;
    const el = document.createElement("div");
    el.className = "explain";
    el.style.marginLeft = indentOf(text) + "ch";
    for (const p of rows) {
      const d = document.createElement("div"), code = document.createElement("code");
      code.textContent = p.code;
      d.append(code, p.say);
      el.append(d);
    }
    if (extra) {
      const d = document.createElement("div");
      d.className = "extra";
      d.textContent = extra;
      el.append(d);
    }
    under = {want, widget: cm.addLineWidget(line, el, {noHScroll: true})};
  }

  // ---- keys ----
  function tab() {
    const c = cm.getCursor(), text = cm.getLine(c.line);
    if (cm.somethingSelected()) return cm.indentSelection("add");
    const t = at || (!text.trim() && guide().now[0] ? {now: true, f: follow(guide().now[0], "")} : null);
    if (!t?.now || !t.f.on || text.slice(c.ch).trim() || !(t.f.fill || t.f.next)) return cm.execCommand("insertSoftTab");
    let add = t.f.fill;
    if (!add) add = /\s$/.test(text) || !text ? t.f.next.trimStart() : (t.f.space ? " " : "") + t.f.next;
    cm.replaceRange(add.trimEnd(), c, c, "+input");
  }

  function enter() {
    const r = row(), said = onEnter(r);
    if (said === true) return;
    if (said) { note = said; refresh(); note = ""; return; }
    const text = cm.getLine(r);
    if (text.trimEnd().endsWith("{") && cm.getCursor().ch >= text.trimEnd().length && open(cm.getValue())) openAfter(r);
    else cm.execCommand("newlineAndIndent");
  }

  // ---- moving around and filling in ----
  const put = (text, r) => cm.replaceRange(text, {line: r, ch: 0}, {line: r}, "+input");
  /** Makes an empty line under row r (inside it, if it opens a block) and puts the cursor there. */
  function openAfter(r) {
    const text = cm.getLine(r), block = text.trimEnd().endsWith("{"), pad = " ".repeat(indentOf(text) + (block ? 4 : 0));
    const close = block && open(cm.getValue()) ? "\n" + " ".repeat(indentOf(text)) + "}" : "";
    cm.operation(() => {
      if (cm.getLine(r + 1)?.trim() === "") put(pad + close, r + 1);
      else cm.replaceRange("\n" + pad + close, {line: r}, {line: r}, "+input");
      cm.setCursor(r + 1, pad.length);
    });
  }
  function openBefore(r) {
    const pad = " ".repeat(indentOf(cm.getLine(r)));
    cm.operation(() => { cm.replaceRange(pad + "\n", {line: r, ch: 0}, undefined, "+input"); cm.setCursor(r, pad.length); });
  }
  /** The row of the } that closes the block starting on row r. */
  function closeOf(r) {
    const all = lines();
    for (let i = r, depth = 0; i < all.length; i++) {
      depth += all[i].split("{").length - all[i].split("}").length;
      if (depth <= 0) return i;
    }
    return r;
  }

  // ---- list of names ----
  // picking a method adds its ); so if someone types those too, use theirs and drop the extra one
  let added = null;
  function dropExtra(ch) {
    const c = cm.getCursor(), spot = added?.find();
    if (!spot || CM.cmpPos(spot, c) || cm.getLine(c.line)[c.ch] !== ch) return;
    cm.replaceRange("", c, {line: c.line, ch: c.ch + 1}, "+input");
  }
  function hint() {
    const c = cm.getCursor(), before = cm.getLine(c.line).slice(0, c.ch), after = cm.getLine(c.line).slice(c.ch);
    const {word, items, note} = names(known() + cm.getValue(), before);
    const from = {line: c.line, ch: c.ch - word.length};
    if (note) return {from, to: c, list: [{text: word, className: "note", displayText: note, hint() {}}]};
    return {from, to: c, list: items.map(x => ({
      text: x.name,
      render(li) {
        const type = document.createElement("i");
        type.textContent = x.kind;
        li.append(x.name + (x.call ? "()" : ""), type);
      },
      hint() {
        const semi = x.call && x.kind === "void" && !after.trim() ? ";" : "", brackets = x.call && after[0] !== "(" ? "()" : "";
        cm.replaceRange(x.name + brackets + semi, from, c, "+input");
        cm.setCursor(c.line, from.ch + x.name.length + (brackets ? (x.args ? 1 : 2 + semi.length) : 0));
        added?.clear();
        added = brackets && x.args ? cm.setBookmark(cm.getCursor(), {insertLeft: true}) : null;
      }
    }))};
  }
  function list() {
    cm.showHint?.({hint, completeSingle: false, alignWithWord: true, closeCharacters: /[\s()\[\]{};,]/});
  }
  cm.on("inputRead", (_, change) => {
    if (/^[);]$/.test(change.text.join("\n"))) dropExtra(change.text[0]);
    const c = cm.getCursor(), before = cm.getLine(c.line).slice(0, c.ch);
    if (change.origin !== "+input" || !/[\w.]$/.test(before) || /\b\d[\w.]*$/.test(before)) return;
    if (/comment|string/.test(cm.getTokenTypeAt(c) || "") || cm.state.completionActive) return;
    refresh();
    if (at?.now && (at.f.on || at.f.gap)) return;                          // the guide is already helping with this line
    list();
  });

  let queued = false;
  const later = () => { if (!queued) { queued = true; setTimeout(() => { queued = false; refresh(); }); } };
  cm.on("cursorActivity", later);
  cm.on("changes", () => { onChange(); later(); });

  return {
    cm, lines, refresh, openAfter, openBefore, closeOf,
    text: () => cm.getValue(),
    /** Replaces everything, with the package and imports folded out of the way. */
    set(code) {
      cm.setValue(code);
      const last = lines().findLastIndex(l => l.startsWith("import "));
      const fold = document.createElement("span");
      fold.className = "fold";
      fold.textContent = "import ...";
      fold.title = "Show the package and imports";
      const m = cm.markText({line: 0, ch: 0}, {line: last}, {replacedWith: fold, inclusiveLeft: true, atomic: true});
      fold.onmousedown = e => { e.preventDefault(); m.clear(); };
    },
    write(code) { const r = row(); put(" ".repeat(indentOf(cm.getLine(r))) + code, r); cm.setCursor(r); },
    /** Pulls the next line into the block that starts on row r, and closes it. */
    wrapNext(r) {
      const pad = " ".repeat(indentOf(cm.getLine(r)));
      let n = r + 1;
      cm.operation(() => {
        while (cm.getLine(n)?.trim() === "") cm.replaceRange("", {line: n, ch: 0}, {line: n + 1, ch: 0}, "+input");
        put(pad + "    " + cm.getLine(n).trim() + "\n" + pad + "}", n);
        cm.setCursor(r);
      });
    },
    clearBlock(r) {
      const end = closeOf(r), pad = " ".repeat(indentOf(cm.getLine(r)) + 4);
      cm.operation(() => { cm.replaceRange("\n" + pad + "\n", {line: r}, {line: end, ch: 0}, "+input"); cm.setCursor(r + 1, pad.length); });
    },
    goTo(r) { cm.setCursor(r); },
    /** Scrolls the cursor's line into view inside the editor, without moving the page. */
    show() {
      const y = cm.charCoords(cm.getCursor(), "local").top, {clientHeight: h, top} = cm.getScrollInfo();
      if (y < top + 30 || y > top + h - 170) cm.scrollTo(0, Math.max(0, y - h * 0.45));
    },
    markLine(n) {
      bad = cm.addLineClass(n - 1, "background", "bad");
      cm.scrollTo(0, Math.max(0, cm.charCoords({line: n - 1, ch: 0}, "local").top - 100));
    },
    clearLine() { if (bad) cm.removeLineClass(bad, "background", "bad"); bad = null; },
    focus: () => cm.focus()
  };
}
