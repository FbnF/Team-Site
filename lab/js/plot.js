// A small live line chart for telemetry numbers, like FTC Dashboard. Each series has its own color; the goal is a dashed line.
const COL = ["#00857d", "#c2410c", "#4338ca"];
export class Plot {
  constructor(canvas, legend) { this.c = canvas; this.l = legend; this.want = null; this.off = new Set(); this.keys = []; this.sig = ""; }
  reset(want, target) { this.want = want || null; this.target = target; this.off.clear(); this.keys = []; this.sig = ""; this.l.replaceChildren(); this.draw([], 0); }
  draw(log, t0) {
    const c = this.c, d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = w * d; c.height = h * d; } const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    const last = log.length ? log[log.length - 1].v : {}; for (const k of Object.keys(last)) if (!this.keys.includes(k) && this.keys.length < 3 && (!this.want || this.want.includes(k))) this.keys.push(k); if (!this.want && this.keys.length > 1 && !this.sig) this.keys.slice(1).forEach(k => this.off.add(k)); this.legend(last);
    const on = this.keys.filter(k => !this.off.has(k)), pts = log.filter(p => p.t >= t0); x.font = "11px system-ui, sans-serif"; x.fillStyle = "#5b6b6d";
    if (!on.length || pts.length < 2) { x.fillText(this.empty || "Numbers you send with addData show up here.", 10, h / 2 + 4); return; }
    let lo = Infinity, hi = -Infinity; for (const p of pts) for (const k of on) { const v = p.v[k]; if (v !== undefined) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } if (this.target !== undefined) { lo = Math.min(lo, this.target, 0); hi = Math.max(hi, this.target); } if (hi - lo < 1e-6) { hi += 1; lo -= 1; } if (this.fix) [lo, hi] = this.fix; if (this.least && hi - lo < this.least) { const mid = (hi + lo) / 2; hi = mid + this.least / 2; lo = mid - this.least / 2; } const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    const L = 44, T = 6, R = w - 8, B = h - 18, t1 = Math.max(2, pts[pts.length - 1].t - t0), X = t => L + (t - t0) / t1 * (R - L), Y = v => B - (v - lo) / (hi - lo) * (B - T);
    const raw = (hi - lo) / 4, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(q => q * m).find(q => q >= raw); x.strokeStyle = "#e3eaea"; x.lineWidth = 1; x.textAlign = "right"; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(R, Y(v)); x.stroke(); x.fillText(+v.toFixed(3), L - 5, Y(v) + 4); }
    x.textAlign = "center"; const ts = t1 > 12 ? 5 : t1 > 5 ? 2 : 1; for (let t = 0; t <= t1; t += ts) x.fillText(t + "s", X(t0 + t), h - 4); if (this.target !== undefined) { x.setLineDash([5, 4]); x.strokeStyle = "#8a979a"; x.beginPath(); x.moveTo(L, Y(this.target)); x.lineTo(R, Y(this.target)); x.stroke(); x.setLineDash([]); }
    const step = Math.max(1, Math.floor(pts.length / (R - L))); for (const k of on) { x.strokeStyle = (this.cols || COL)[this.keys.indexOf(k)]; x.lineWidth = 2; x.beginPath(); let go = false; pts.forEach((p, i) => { if (i % step && i !== pts.length - 1) return; const v = p.v[k]; if (v === undefined) return; go ? x.lineTo(X(p.t), Y(v)) : x.moveTo(X(p.t), Y(v)); go = true; }); x.stroke(); }
  }
  legend(last) {
    const sig = this.keys.map(k => k + this.off.has(k)).join("|"); if (sig !== this.sig) { this.sig = sig; this.l.replaceChildren(...this.keys.map((k, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "key"; b.setAttribute("aria-pressed", String(!this.off.has(k))); b.style.setProperty("--c", (this.cols || COL)[i]); b.append(Object.assign(document.createElement("i")), k + " ", document.createElement("output")); b.onclick = () => { this.off.has(k) ? this.off.delete(k) : this.off.add(k); this.sig += "x"; }; return b; })); }
    this.keys.forEach((k, i) => { const o = this.l.children[i]?.querySelector("output"); if (o && last[k] !== undefined) o.textContent = +last[k].toFixed(2); });
  }
}
