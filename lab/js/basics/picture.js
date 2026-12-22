// The picture beside the lessons: some balls, a sign and the lights. Above it, a box for every variable with what's inside.
import {variables} from "./kinds.js";
import {createJuggler} from "./juggler.js";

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
/** the piles of balls: from an array called piles, from pile0, pile1, ..., or from objects with balls in them. [label, how many, color] */
function pilesOf(v) {
  const list = items(v.piles);
  if (list) return list.map((n, i) => [`piles[${i}]`, n]);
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
  const list = x.kind.endsWith("[]") && items(value), fields = !list && fieldsOf(value), li = make("li", !list && !fields && changed.has(x.name) ? "changed" : "");
  li.dataset.name = x.name;
  li.append(make("small", "", x.kind), make("b", "", x.name));
  if (!list && !fields) { li.append(make("span", "", value)); return li; }
  const spots = list ? list.map((v, i) => [String(i), v]) : fields, old = list ? (items(was) || []).map((v, i) => [String(i), v]) : fieldsOf(was) || [], before = Object.fromEntries(old);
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
const RHINO = `<svg class="wheel" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#1e1f21"/>${Array.from({length: 24}, (_, i) => `<rect x="-2" y="-49" width="4" height="5" fill="#2c2e31" transform="rotate(${i * 15})"/>`).join("")}<circle r="34" fill="#3a3d40"/>${[0, 90, 180, 270].map(a => `<rect x="-4" y="-31" width="8" height="18" rx="1.5" fill="#55595e" transform="rotate(${a})"/>`).join("")}<polygon points="${Array.from({length: 6}, (_, i) => `${16 * Math.cos(i * Math.PI / 3)},${16 * Math.sin(i * Math.PI / 3)}`).join(" ")}" fill="#b9bec3"/><circle r="4.5" fill="#6d7378"/></svg>`;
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

export function pictureStage(el, owner) {
  const table = el.querySelector(".pic-table"), tag = el.querySelector(".pic-name"), boxes = el.querySelector(".pic-boxes"), heaps = el.querySelector(".pic-piles"), signal = el.querySelector(".pic-light"), road = el.querySelector(".pic-roll");
  const canvas = el.querySelector(".pic-juggler"), rounds = el.querySelector(".pic-rounds");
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
      shown = ""; last = {}; memo.before = memo.values = null;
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
      if (session !== ran || (!now.boxes && (owner?.declared || variables)(now.code).length && !session.host.screen?.length)) return;
      const v = last = {...now.values}, all = Math.max(0, Math.min(60, +v.balls || 0));
      const want = JSON.stringify([v, now.code, now.boxes]);
      if (want === shown) return;
      shown = want;
      const piles = on ? null : pilesOf(v), n = on || piles ? 0 : Math.max(0, Math.min(60, Math.floor(+v.balls) || 0)), size = Math.max(0.1, Math.min(4, +(v.size ?? 1) || 0.1));
      while (table.children.length > n) table.lastChild.remove();
      while (table.children.length < n) table.append(Object.assign(make("img", "pic-ball"), {src: "../Images/learn/ball.webp", alt: ""}));
      table.style.setProperty("--size", size);
      table.classList.toggle("many", all > 12);
      tag.textContent = on ? "" : v.sign ?? v.name ?? "";
      tag.hidden = !tag.textContent;
      const changed = drawPiles(heaps, piles, memo), lamp = !on && /^(RED|YELLOW|GREEN)$/.test(v.light) ? v.light.toLowerCase() : null;
      const inches = !on && !piles && !lamp && "inches" in v && Number.isFinite(+v.inches) ? +v.inches : null, diameter = +v.diameter > 0 ? +v.diameter : 3.78;
      road.hidden = inches === null;
      if (inches !== null) drawRoll(road, inches, diameter);
      signal.hidden = !lamp;
      for (const i of signal.children) i.classList.toggle("on", i.className.startsWith(lamp));
      el.classList.toggle("just-boxes", !on && !piles && !lamp && inches === null && !("balls" in v || "lightsOn" in v || tag.textContent));     // nothing to draw, so the boxes get the room
      el.classList.toggle("just-sign", !on && !piles && !lamp && inches === null && !("balls" in v));
      el.classList.toggle("dark", v.lightsOn === "false");
      boxes.replaceChildren(...(now.boxes || variables(now.code)).filter(x => x.name in v).map(x => box(x, v[x.name], memo.values?.[x.name], changed)));
      memo.values = v;
      el.querySelector(".pic-say").textContent = inches !== null ? `The wheel went ${Math.round(inches * 10) / 10} inches${inches < 0 ? ", backward" : inches > 144 ? ", past the end of the field" : ""}.` : lamp ? `The light is ${lamp}.` : piles ? `${piles.length} pile${piles.length === 1 ? "" : "s"} of balls: ${piles.map(p => +p[1] || 0).join(", ")}.` : on ? `A robot${v.name ? ` with ${v.name} on its sign` : ""}, juggling ${+v.balls || 0} balls${v.onFire === "true" ? " that are on fire" : ""}.` : `${n} ball${n === 1 ? "" : "s"}, size ${size}. The lights are ${v.lightsOn === "false" ? "off" : "on"}.${tag.textContent ? ` The sign says ${tag.textContent}.` : ""}`;
    }
  };
}
