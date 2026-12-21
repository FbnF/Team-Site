// Progress and saved code live only in this browser.
const K = "fbnf-lab"; let d; try { d = JSON.parse(localStorage.getItem(K)) || {}; } catch { d = {}; } d.done ||= {}; d.code ||= {};
const save = () => { try { localStorage.setItem(K, JSON.stringify(d)); } catch { /* storage off */ } };
export const isDone = id => !!d.done[id], markDone = id => { d.done[id] = 1; save(); }, getCode = id => d.code[id], setCode = (id, s) => { if (s === null) delete d.code[id]; else d.code[id] = s; save(); };
export const flash = (b, t) => { const o = b.dataset.t || (b.dataset.t = b.textContent); b.textContent = t; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = o; }, 1800); };
export async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } }
