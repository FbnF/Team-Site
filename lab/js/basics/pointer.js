// The bubble that points at what to look at next. A step's `point` says where: a pattern whose ( ) part is the spot in the code,
// "end" for the empty last line, or "box:name" for a variable's box above the picture, "stick" for the joystick, "ds" for the Driver Station screen, "graph" for the graph, "road" for the wheel and flag, "walk" for the Next button under the code, or {row} for the end of a line.
const GAP = 12;

export function createPointer(home, {cm}) {
  const el = Object.assign(document.createElement("div"), {className: "pointer", hidden: true}), text = document.createElement("span");
  el.setAttribute("aria-hidden", "true");                    // the step's text already says it
  el.append(text);
  home.append(el);
  let ring = null, room = null, spot = "", from = null, to = null;

  // clicking it selects the spot, so whatever they type replaces it
  el.addEventListener("mousedown", e => { e.preventDefault(); if (from) { cm.focus(); cm.setSelection(from, to); } });

  function unmark() { ring?.clear(); room?.clear(); ring = room = from = null; spot = ""; }
  function hide() { el.hidden = true; unmark(); }
  function place(x, y, side) {
    const fresh = el.style.visibility === "hidden";
    if (fresh) el.style.transition = "none";
    el.dataset.side = side;
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (fresh) { el.offsetWidth; el.style.transition = el.style.visibility = ""; }
  }
  const appear = say => {                                    // it has to be on the page to be measured
    text.textContent = say;
    if (el.hidden) { el.style.visibility = "hidden"; el.hidden = false; }
  };

  return {
    el, hide,
    show(want) {
      if (!want) return hide();
      const [target, say] = want;
      if (typeof target === "string" && target.startsWith("box:")) {
        const box = [...home.querySelectorAll(".pic-boxes li")].find(li => li.dataset.name === target.slice(4))?.getBoundingClientRect();
        if (!box?.width) return hide();
        unmark();
        appear(say);
        const frame = home.getBoundingClientRect();
        return place(Math.min(box.left - frame.left + 8, frame.width - el.offsetWidth - 8), box.bottom - frame.top + GAP, "under");
      }
      if (target === "stick" || target === "walk" || target === "ds" || target === "graph" || target === "road") {
        const box = home.querySelector({stick: ".drive-stick", walk: ".run-next", ds: ".basics-ds", graph: ".basics-graph", road: ".basics-road"}[target])?.getBoundingClientRect();
        if (!box?.width) return hide();
        unmark();
        appear(say);
        const frame = home.getBoundingClientRect();
        if (target === "road") return place(box.left - frame.left + 8, box.top - frame.top - el.offsetHeight - GAP, "over");
        if (target === "graph") return place(box.left - frame.left + 8, box.bottom - frame.top + GAP, "under");
        if (target === "ds" || home.querySelector(".has-ds") && target === "stick") return place(box.left - frame.left, box.top - frame.top - el.offsetHeight - GAP, "over");       // not on top of the screen
        if (box.right - frame.left + GAP * 2 + el.offsetWidth > frame.width) return place(box.left - frame.left, box.bottom - frame.top + GAP, "under");
        return place(box.right - frame.left + GAP, (box.top + box.bottom) / 2 - frame.top - el.offsetHeight / 2, "right");
      }
      let a, b;
      if (target === "end") {
        a = b = {line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length};
        if (cm.getLine(a.line).trim()) return hide();
      } else if ("row" in target) {
        const line = Math.min(target.row, cm.lastLine());
        a = b = {line, ch: cm.getLine(line).length};
      } else {
        const at = new RegExp(target.source, target.flags + "d").exec(cm.getValue())?.indices[1];
        if (!at) return hide();
        [a, b] = at.map(i => cm.posFromIndex(i));
      }
      appear(say);
      // beside it if it's the last thing on the line and there's room, otherwise right under it
      const line = cm.getLine(b.line), last = /^"?[\s;)]*$/.test(line.slice(b.ch));
      const end = cm.charCoords({line: b.line, ch: line.length}, "window"), edge = cm.getWrapperElement().getBoundingClientRect().right;
      const beside = last && end.right + GAP * 2 + el.offsetWidth < edge, now = [a.line, a.ch, b.ch, beside, el.offsetHeight].join();
      if (now !== spot || (ring && !ring.find())) {
        unmark();
        if (b.ch > a.ch) ring = cm.markText(a, b, {className: "look", startStyle: "look-start", endStyle: "look-end"});
        if (!beside) room = cm.addLineWidget(a.line, Object.assign(document.createElement("div"), {className: "pointer-room", style: `height: ${el.offsetHeight + 15}px`}), {insertAt: 0, noHScroll: true});   // so it doesn't cover any code
        spot = now;
      }
      from = a; to = b;
      const frame = home.getBoundingClientRect();
      if (beside) return place(end.left - frame.left + GAP + 6, (end.top + end.bottom) / 2 - frame.top - el.offsetHeight / 2, "right");
      const c = cm.charCoords(a, "window"), d = cm.charCoords(b, "window"), mid = b.ch > a.ch ? (c.left + d.left) / 2 : c.left;
      place(Math.max(4, Math.min(mid - frame.left - 19.5, frame.width - el.offsetWidth - 8)), c.bottom - frame.top + GAP - 1, "under");
    }
  };
}
