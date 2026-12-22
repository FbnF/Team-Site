// Trees for the search tree lessons: works out what the tree looks like at each moment of the playback, and draws it.

/** Adds to each piece that ran: e.tree, the tree right then, and e.seen, runOpMode's variables plus the ones in the method it's in. */
export function grow(trace) {
  const frames = [];
  let main = [], root = null, last = null;
  for (const e of trace) {
    if (e.kind === "enter") frames.push(e);
    e.making = !!frames.length && e.self !== frames.at(-1).self;           // a constructor doesn't write down when it starts
    const inMain = frames.at(-1)?.name === "theOpMode" && !e.making, edge = e.kind === "enter" || e.kind === "leave";
    if (inMain && !edge) main = e.vars;
    if (e.globals) main = main.map(v => { const g = e.globals.find(g => g.name === v.name); return g ? {...v, value: g.value} : v; });
    if (!e.making && frames.some(f => f.name === "theOpMode")) {
      const node = e.nodes?.find(n => n.id === e.self), at = main.find(v => v.name === "at");
      root = main.find(v => v.name === "top")?.id ?? root ?? e.nodes?.[0]?.id ?? null;
      e.seen = inMain ? main : [...main, ...e.vars.filter(v => !(node && v.name in node) && !main.some(m => m.name === v.name))];
      e.tree = {nodes: e.nodes || [], root, here: at ? at.id ?? null : e.self ?? null, search: !!at};
      last = e;
    }
    if (e.kind === "leave" || e.kind === "return") frames.pop();
  }
  return last;
}

/** The tree as {balls, left, right}, or null. It stops if a pile ends up under itself. */
export function shape({nodes, root}, seen = new Set()) {
  const n = nodes.find(n => n.id === root);
  if (!n || seen.has(root)) return null;
  seen.add(root);
  return {id: n.id, balls: +n.balls, left: shape({nodes, root: n.left}, seen), right: shape({nodes, root: n.right}, seen)};
}
/** the balls in each pile, going left to right */
export const row = t => t ? [...row(t.left), t.balls, ...row(t.right)] : [];
export const depth = t => t ? 1 + Math.max(depth(t.left), depth(t.right)) : 0;
/** is everything on the left smaller, and nothing on the right smaller, all the way down? */
export const sorted = (t, lo = -Infinity, hi = Infinity) => !t || t.balls >= lo && t.balls < hi && sorted(t.left, lo, t.balls) && sorted(t.right, t.balls, hi);
const holds = (t, id) => !!t && (t.id === id || holds(t.left, id) || holds(t.right, id));

/** Draws the tree, the first pile at the top. here: the pile it's on. search: gray out the ones it doesn't have to look at anymore. */
export function drawTree(svg, tree, old) {
  const top = shape(tree), deep = depth(top), H = 58, R = 21, spots = [];
  // up to 4 levels, every spot has its own place, so nothing moves when a pile is added. Deeper than that, one column each.
  const levels = Math.max(3, deep), wide = levels <= 4 ? 2 ** levels - 1 : row(top).length;
  let col = 0;
  const place = (t, d, x, step, from) => {
    if (!t) return null;
    const under = !!from?.under || t.id === tree.here, spot = {t, d, from, under, skip: tree.search && tree.here !== null && !under && !holds(t, tree.here)};      // the ones it's been to and the ones under it aren't skipped
    place(t.left, d + 1, x - step, step / 2, spot);
    spot.x = levels <= 4 ? x : ++col;
    spots.push(spot);
    place(t.right, d + 1, x + step, step / 2, spot);
    return spot;
  };
  place(top, 0, (wide + 1) / 2, (wide + 1) / 4, null);
  const W = 46, cx = s => s.x * W, cy = s => s.d * H + R + 3;
  svg.setAttribute("viewBox", `0 0 ${(wide + 1) * W} ${levels * H - H + 2 * R + 6}`);
  svg.style.setProperty("--tall", levels);
  svg.innerHTML = spots.filter(s => s.from).map(s => `<line${s.skip ? ' class="skip"' : ""} x1="${cx(s.from)}" y1="${cy(s.from)}" x2="${cx(s)}" y2="${cy(s)}"/>`).join("") +
    spots.map(s => `<g class="${[s.t.id === tree.here ? "here" : "", s.skip ? "skip" : "", old && !old.has(s.t.id) ? "new" : ""].join(" ").trim()}" transform="translate(${cx(s)} ${cy(s)})"><circle r="${R}"/><text y="6">${s.t.balls}</text></g>`).join("");
  return new Set(spots.map(s => s.t.id));
}
