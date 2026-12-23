// The picture beside the lessons: some balls, a sign and the lights. Above it, a box for every variable with what's inside.
import {variables} from "./kinds.js";
import {createJuggler} from "./juggler.js";
import {drawTree, shape, row} from "./tree.js";

const make = (tag, className, text = "") => Object.assign(document.createElement(tag), {className, textContent: text});

/** "{3, 1, 4}" as ["3", "1", "4"], or null if it isn't an array */
const items = text => /^\{.*\}$/.test(text || "") ? text.slice(1, -1).trim() ? text.slice(1, -1).split(", ") : [] : null;
/** "Pile{balls=3, color=red}" as [["balls", "3"], ["color", "red"]], or null if it isn't an object */
export const fieldsOf = text => { const m = /^[A-Z]\w*\{(.*)\}$/.exec(text || ""); return m ? m[1].split(", ").map(f => [f.slice(0, f.indexOf("=")), f.slice(f.indexOf("=") + 1)]) : null; };
// a color field paints the balls: it keeps each ball's light and shadow and multiplies in the color. Yellow is how they already look.
const PAINT = {red: "#e0302b", orange: "#f5841f", green: "#2aa84a", blue: "#2a6fe0", purple: "#8a3fd1", pink: "#ef6bb4", white: "#ffffff", black: "#3a3d40"};
const TINT = {yellow: "", ...Object.fromEntries(Object.keys(PAINT).map(c => [c, `url(#paint-${c})`]))};
function paints() {                                          // the filters go on the page once
  if (document.getElementById("paint-red")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), row = c => `${.39 * c} ${.767 * c} ${.143 * c} 0 0`;      // light times the color, a bit brighter so it isn't dull
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position: absolute; width: 0; height: 0";
  svg.innerHTML = Object.entries(PAINT).map(([name, hex]) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return `<filter id="paint-${name}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${row(r)} ${row(g)} ${row(b)} 0 0 0 1 0"/></filter>`; }).join("");
  document.body.append(svg);
}
export const COLORS = Object.keys(TINT);
/** the piles of balls: from an array or an ArrayList called piles, from pile0, pile1, ..., or from objects with balls in them. [label, how many, color] */
function pilesOf(v) {
  const list = items(v.piles), grows = lined(v.piles);
  if (list) return list.map((n, i) => [`piles[${i}]`, n]);
  if (grows) return grows.map((n, i) => [`get(${i})`, n]);                 // an ArrayList
  const out = [];
  for (let i = 0; `pile${i}` in v; i++) out.push([`pile${i}`, v[`pile${i}`]]);
  for (const [name, text] of Object.entries(v)) { const f = Object.fromEntries(fieldsOf(text) || []); if ("balls" in f) out.push([name, f.balls, f.color]); }
  return out.length ? out : null;
}
const again = (el, className) => { el.classList.remove(className); void el.offsetWidth; el.classList.add(className); };
/** Draws the piles. New balls drop in and the ones taken away pop out. Gives back the labels of the piles that changed.
 *  memo.before: each pile from last time, so a change can be seen happening. null: draw it as it is, without moving anything. */
function drawPiles(home, piles, memo) {
  const changed = new Set();
  home.hidden = !piles;
  if (!piles) { memo.before = null; return changed; }
  while (home.children.length > Math.min(12, piles.length)) home.lastChild.remove();
  const now = [];
  piles.slice(0, 12).forEach(([label, n, color = ""], i) => {
    const pile = home.children[i] || home.appendChild(make("div", "pile")), count = Math.max(0, Math.min(12, Math.floor(+n) || 0));
    if (!pile.firstChild) pile.append(make("div", "pile-balls"), make("small", ""));
    const balls = pile.firstChild, live = [...balls.children].filter(b => !b.classList.contains("leave")), moving = !!memo.before;
    now.push(`${label}|${count}|${color}`);
    for (const b of live.slice(count)) { if (!moving) { b.remove(); continue; } b.classList.add("leave"); setTimeout(() => b.remove(), 320); }
    for (let k = live.length; k < count; k++) {
      const ball = Object.assign(make("img", "pic-ball"), {src: "../Images/learn/ball.webp", alt: ""});
      if (moving) { ball.classList.add("drop"); ball.style.animationDelay = `${(k - live.length) * 0.07}s`; }
      balls.append(ball);
    }
    if (color) paints();
    balls.style.filter = TINT[color.toLowerCase()] || "";
    const [, name, at] = label.match(/^(\w+)(\[\d+\])$/) || [, "", label];
    if (pile.lastChild.textContent !== label) pile.lastChild.replaceChildren(...(name ? [make("span", "", name)] : []), at);
    if (moving && memo.before[i] !== now[i]) { changed.add(label); again(pile, "changed"); }
  });
  home.classList.toggle("many", piles.length > 4);
  memo.before = now;
  return changed;
}
/** A variable's box. An array gets a spot for each thing in it, with its number under it, and an object a spot for each of its variables.
 *  was: what it was last time, so the spots that changed light up. changed: plain variables whose pile changed. */
function box(x, value, was, changed) {
  const list = x.kind.endsWith("[]") ? items(value) : /^ArrayList\b/.test(x.kind) && lined(value), fields = !list && fieldsOf(value), li = make("li", !list && !fields && changed.has(x.name) ? "changed" : "");
  li.dataset.name = x.name;
  li.append(make("small", "", x.kind), make("b", "", x.name));
  if (!list && !fields) { li.append(make("span", "", value)); return li; }
  const spots = list ? list.map((v, i) => [String(i), v]) : fields, old = list ? (items(was) || lined(was) || []).map((v, i) => [String(i), v]) : fieldsOf(was) || [], before = Object.fromEntries(old);
  const cells = make("span", "cells");
  cells.append(...(spots.length ? spots : [["", ""]]).map(([key, v]) => {
    const c = make("i", !spots.length ? "empty" : was !== undefined && key in before && before[key] !== v || was !== undefined && !(key in before) ? "changed" : "", v);
    if (spots.length) c.append(make("sub", "", key));
    return c;
  }));
  li.classList.add(list ? "array" : "object");
  li.append(cells);
  return li;
}

// goBILDA's 96 mm Thin Rhino wheel from the side, the same as the 3D one: tire, hub, 4 spokes and the hex Sonic Hub
export const RHINO = `<svg class="wheel" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#1e1f21"/>${Array.from({length: 24}, (_, i) => `<rect x="-2" y="-49" width="4" height="5" fill="#2c2e31" transform="rotate(${i * 15})"/>`).join("")}<circle r="34" fill="#3a3d40"/>${[0, 90, 180, 270].map(a => `<rect x="-4" y="-31" width="8" height="18" rx="1.5" fill="#55595e" transform="rotate(${a})"/>`).join("")}<polygon points="${Array.from({length: 6}, (_, i) => `${16 * Math.cos(i * Math.PI / 3)},${16 * Math.sin(i * Math.PI / 3)}`).join(" ")}" fill="#b9bec3"/><circle r="4.5" fill="#6d7378"/></svg>`;
const TILE = 24;                                                // an FTC floor tile is 24 inches
/** the wheel on the floor tiles, rolled out to `inches`. Its size goes with the diameter, but bigger than real so you can see it. */
function drawRoll(road, inches, diameter) {
  const span = Math.min(6, Math.max(4, Math.ceil(Math.max(0, inches) / TILE))) * TILE;
  if (+road.dataset.span !== span) {
    road.dataset.span = span;
    const marks = Array.from({length: span / 12 + 1}, (_, i) => `<b style="left:${i * 12 / span * 100}%">${i * 12}${i * 12 === span ? " in" : ""}</b>`).join("");
    road.innerHTML = `${road.querySelector(".wheel")?.outerHTML || RHINO}<div class="tiles">${"<i></i>".repeat(span / TILE)}</div><div class="ruler">${marks}</div>`;
  }
  const at = Math.max(0, Math.min(span, inches)), wheel = road.querySelector(".wheel");
  wheel.style.left = `${at / span * 100}%`;
  wheel.style.setProperty("--d", Math.max(0.4, Math.min(2, diameter / 3.78)));
  wheel.style.transform = `translateX(-50%) rotate(${at / (Math.PI * diameter) * 360}deg)`;
}

/** Each call as a box, with a line to the call that made it. One after another, they make a stack. Two from each one, a tree.
 *  Each leaf gets its own column, and a call sits over the middle of the calls it made. */
function drawCalls(svg, nodes) {
  const kids = nodes.map(() => []), roots = [];
  for (const n of nodes) (n.parent < 0 ? roots : kids[n.parent]).push(n);
  const x = [], depth = [];
  let col = 0;
  const place = (n, d) => { depth[n.id] = d; kids[n.id].forEach(k => place(k, d + 1)); x[n.id] = kids[n.id].length ? (x[kids[n.id][0].id] + x[kids[n.id].at(-1).id]) / 2 : col++; };
  roots.forEach(r => place(r, 0));
  const wide = col > 4, label = n => wide ? n.args : `${n.name}(${n.args})`, W = Math.max(30, ...nodes.filter(n => !n.more).map(n => label(n).length * 9.3 + 16)), H = 30, GAP_X = wide ? 10 : 22, GAP_Y = 22, deep = Math.max(...depth) + 1;
  const cx = n => x[n.id] * (W + GAP_X) + W / 2, cy = n => depth[n.id] * (H + GAP_Y) + H / 2, esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const vw = col * (W + GAP_X) - GAP_X + 60, vh = deep * (H + GAP_Y) - GAP_Y + 4;
  svg.setAttribute("viewBox", `-2 -2 ${vw} ${vh}`);
  svg.style.setProperty("--tall", deep);
  svg.innerHTML = nodes.map(n => n.parent < 0 ? "" : `<line ${n.more || nodes[n.parent].more ? 'class="gap" ' : ""}x1="${cx(nodes[n.parent])}" y1="${cy(nodes[n.parent]) + H / 2}" x2="${cx(n)}" y2="${cy(n) - H / 2}"/>`).join("") +
    nodes.map(n => n.more ? `<text class="more" x="${cx(n) - W / 2}" y="${cy(n) + 5}">${n.more} more calls, all waiting</text>` : `<g class="${n.state}" transform="translate(${cx(n) - W / 2} ${cy(n) - H / 2})"><rect width="${W}" height="${H}" rx="5"/><text x="${W / 2}" y="${H / 2 + 5}">${esc(label(n))}</text>${n.value !== undefined ? `<text class="gave" x="${W + 6}" y="${H / 2 + 5}">${esc("→ " + n.value)}</text>` : ""}</g>`).join("");
}

/** Each Queue as a tube, with new ones going in at the back and coming out the front, and each Deque used as a stack as a pile with
 *  its top up. list: [{name, kind, items}], front first, the way Java's toString lists them. */
function drawQueues(home, list) {
  home.hidden = !list.length;
  home.replaceChildren(...list.map(({name, kind, items}) => {
    const stack = /^Deque\b/.test(kind), row = make("div", stack ? "stack" : "queue"), slots = make("div", "slots");
    const shown = stack ? items : [...items].reverse();          // a queue reads back to front, so the front is next to "out"
    slots.append(...(shown.length ? shown.map((v, i) => {
      const slot = make("span", "slot"), ball = Object.assign(make("img", "pic-ball"), {src: "../Images/learn/ball.webp", alt: ""}), color = v.toLowerCase();
      if (TINT[color]) { paints(); ball.style.filter = TINT[color]; }
      if (stack ? i === 0 : i === shown.length - 1) slot.classList.add("next");
      slot.append(ball, make("small", "", v));
      return slot;
    }) : [make("span", "nothing", "empty")]));
    row.append(make("b", "", name), ...(stack ? [make("i", "end", "top"), slots] : [make("i", "end", "in"), slots, make("i", "end", "out")]));
    return row;
  }));
}
/** "[purple, green]" as ["purple", "green"], or null */
const lined = text => /^\[.*\]$/.test(text || "") ? text.slice(1, -1).trim() ? text.slice(1, -1).split(", ") : [] : null;

/** What a camera sees: each AprilTag on its own row, as far from the camera as it says. The closest one so far is yellow. */
const TAG = `<svg viewBox="0 0 8 8" aria-hidden="true"><path fill="#fff" d="M0 0h8v8H0z"/><path fill="#15191c" d="M.7.7h6.6v6.6H.7z"/><path fill="#fff" d="M2 2h1v1H2zM4 2h2v1H4zM3 3h1v1H3zM5 4h1v1H5zM2 4h2v1H2zM2 5h1v1H2zM4 5h1v1H4z"/></svg>`;
function drawSeen(home, seen, closest, at) {
  home.hidden = !seen;
  if (!seen) return;
  const span = Math.min(6, Math.max(3, Math.ceil(Math.max(0, ...seen) / TILE))) * TILE, shown = seen.slice(0, 6);
  const rows = shown.map((d, i) => `<div class="${d === closest ? "closest" : ""}${i === at ? " looking" : ""}"><i style="width:${Math.max(0, Math.min(1, d / span)) * 100}%"></i>${TAG}<small>${d} in</small></div>`).join("");
  const marks = Array.from({length: span / TILE + 1}, (_, i) => `<b style="left:${i / (span / TILE) * 100}%">${i * TILE}${i * TILE === span ? " in" : ""}</b>`).join("");
  home.innerHTML = `<img src="../Images/learn/part-webcam.webp" alt=""><div class="lanes">${rows || "<p>No tags in sight</p>"}<div class="tiles">${"<i></i>".repeat(span / TILE)}</div><div class="ruler">${marks}</div></div>`;
}

/** A long line of calls, like one that never stops, as its first few, how many more, and the last one. A tree stops at 40. */
function few(calls) {
  if (!calls) return null;
  if (calls.length <= 9 || !calls.every((n, i) => n.parent === i - 1)) return calls.slice(0, 40);
  const last = calls.at(-1);
  return [...calls.slice(0, 6), {id: 6, parent: 5, more: calls.length - 7}, {...last, id: 7, parent: 6}];
}

export function pictureStage(el, owner) {
  const table = el.querySelector(".pic-table"), tag = el.querySelector(".pic-name"), boxes = el.querySelector(".pic-boxes"), heaps = el.querySelector(".pic-piles"), signal = el.querySelector(".pic-light"), road = el.querySelector(".pic-roll");
  const canvas = el.querySelector(".pic-juggler"), rounds = el.querySelector(".pic-rounds"), calls = el.querySelector(".pic-calls"), lines = el.querySelector(".pic-queues"), trunk = el.querySelector(".pic-tree"), sight = el.querySelector(".pic-seen");
  let drawn = "", planted = null;
  const memo = {before: null, values: null};
  let shown = "", ran = null, juggler = null, on = false, last = {}, rows = null, lesson = null, wrote = "";
  /** what a variable was each time around the loop, for each place i++ can go. A row stays after they move it, so they can compare. */
  function compare({name}) {
    const want = JSON.stringify(rows);
    if (want === wrote) return;
    wrote = want;
    rounds.replaceChildren(make("p", "", `What ${name} was each time around:`), ...[["bottom", "i++ at the bottom"], ["top", "i++ at the top"]].map(([side, label]) => {
      const row = make("div", "");
      row.append(make("b", "", label), ...(rows[side]?.length ? rows[side].slice(0, 6) : ["?"]).map(v => make("span", v === "?" ? "empty" : "", v)));
      return row;
    }));
  }
  return {
    open(step) {
      shown = ""; last = {}; planted = null; memo.before = memo.values = null;
      lesson = step; rows = step?.rounds ? {} : null;
      wrote = "";
      rounds.hidden = !rows;
      on = !!step?.juggler;
      canvas.hidden = !on;
      el.classList.toggle("juggling", on);
      if (on) juggler ||= createJuggler(canvas);
    }, start(session) { ran = session; },
    frame(dt, session, step, now) {
      step();
      if (on) juggler.draw(dt, last);
      if (rows && now.rounds) { if (now.rounds.side) rows[now.rounds.side] = now.rounds.list; if (now.rounds.side === "top") rows.bottom ||= lesson.rounds.start; compare(now.rounds); }
      const list = few(now.calls), key = JSON.stringify(list);
      if (key !== drawn) {
        drawn = key;
        calls.toggleAttribute("hidden", !list);              // an svg has no .hidden
        el.classList.toggle("with-calls", !!list);
        if (list) drawCalls(calls, list);
      }
      if (session !== ran || (!now.boxes && (owner?.declared || variables)(now.code).length && !session.host.screen?.length)) return;
      const v = last = {...now.values}, all = Math.max(0, Math.min(60, +v.balls || 0));
      const want = JSON.stringify([v, now.code, now.boxes, now.tree]);
      if (want === shown) return;
      shown = want;
      const queues = (now.boxes || (owner?.declared || variables)(now.code)).filter(x => /^(Queue|Deque)\b/.test(x.kind) && lined(v[x.name])).map(x => ({...x, items: lined(v[x.name])}));
      drawQueues(lines, queues);
      const tree = now.tree, shaped = tree && shape(tree);
      trunk.toggleAttribute("hidden", !tree);
      if (tree) planted = drawTree(trunk, tree, planted);
      const seen = lined(v.seen)?.map(Number) || null;
      drawSeen(sight, seen, +v.closest, v.i === undefined ? -1 : +v.i);
      const piles = on || tree || seen ? null : pilesOf(v), n = on || piles || tree ? 0 : Math.max(0, Math.min(60, Math.floor(+v.balls) || 0)), size = Math.max(0.1, Math.min(4, +(v.size ?? 1) || 0.1));
      while (table.children.length > n) table.lastChild.remove();
      while (table.children.length < n) table.append(Object.assign(make("img", "pic-ball"), {src: "../Images/learn/ball.webp", alt: ""}));
      table.style.setProperty("--size", size);
      table.classList.toggle("many", all > 12);
      tag.textContent = on ? "" : v.sign ?? v.name ?? "";
      tag.hidden = !tag.textContent;
      const changed = drawPiles(heaps, piles, memo), look = piles && owner?.looking?.(v), lamp = !on && /^(RED|YELLOW|GREEN)$/.test(v.light) ? v.light.toLowerCase() : null;
      const inches = !on && !piles && !lamp && "inches" in v && Number.isFinite(+v.inches) ? +v.inches : null, diameter = +v.diameter > 0 ? +v.diameter : 3.78;
      [...heaps.children].forEach((pile, k) => {                // a search: the pile it's looking at, and the ones it already knows it can skip
        pile.classList.toggle("looking", !!look && look.at === k);
        pile.classList.toggle("skip", !!look && (k < look.from || k > look.to));
      });
      road.hidden = inches === null;
      if (inches !== null) drawRoll(road, inches, diameter);
      signal.hidden = !lamp;
      for (const i of signal.children) i.classList.toggle("on", i.className.startsWith(lamp));
      el.classList.toggle("just-boxes", !on && !tree && !seen && !piles && !lamp && inches === null && !queues.length && !("balls" in v || "lightsOn" in v || tag.textContent));     // nothing to draw, so the boxes get the room
      el.classList.toggle("just-sign", !on && !tree && !piles && !lamp && inches === null && !queues.length && !("balls" in v));
      el.classList.toggle("dark", v.lightsOn === "false");
      boxes.replaceChildren(...(now.boxes || variables(now.code)).filter(x => x.name in v).map(x => box(x, v[x.name], memo.values?.[x.name], changed)));
      memo.values = v;
      el.querySelector(".pic-say").textContent = seen ? `The camera sees ${seen.length ? `${seen.length} tag${seen.length === 1 ? "" : "s"}, ${seen.join(", ")} inches away` : "no tags"}.` : tree ? `A tree of piles${shaped ? ` with ${shaped.balls} at the top. Left to right: ${row(shaped).join(", ")}` : " with nothing in it"}.` : inches !== null ? `The wheel went ${Math.round(inches * 10) / 10} inches${inches < 0 ? ", backward" : inches > 144 ? ", past the end of the field" : ""}.` : lamp ? `The light is ${lamp}.` : piles ? `${piles.length} pile${piles.length === 1 ? "" : "s"} of balls: ${piles.map(p => +p[1] || 0).join(", ")}.` : on ? `A robot${v.name ? ` with ${v.name} on its sign` : ""}, juggling ${+v.balls || 0} balls${v.onFire === "true" ? " that are on fire" : ""}.` : queues.length ? queues.map(q => `${q.name} has ${q.items.length ? q.items.join(", ") : "nothing"}${q.items.length ? /^Deque/.test(q.kind) ? ", top first" : ", front first" : ""}.`).join(" ") : `${n} ball${n === 1 ? "" : "s"}, size ${size}. The lights are ${v.lightsOn === "false" ? "off" : "on"}.${tag.textContent ? ` The sign says ${tag.textContent}.` : ""}`;
    }
  };
}
