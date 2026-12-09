// A book whose pages turn. The text is poured into columns, one column per page, and a turning page is
// a row of narrow strips hinged together so the paper bends. One page on a phone, two side by side on a wide screen.
const STRIPS = 8, el = (cls, kids = []) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; };
export function openBook(src, { start = 0, onTurn, onPast }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, kids = [...src.children], whole = el('flow reader whole', kids.map((c) => c.cloneNode(true)));
  // A window onto one page. x0 is how far into the page the window starts, so a strip can show just its slice.
  const view = (cls) => { const flow = el('flow reader'); const clip = el('clip', [flow]), no = el('no'), sheet = el('sheetin', [clip, no]), box = el('pg ' + cls, [sheet]); return { box, sheet, flow, no }; };
  const left = view('L'), right = view('R'), leaf = el('leaf'), ruler = el('pg ruler', [el('clip', [whole])]), strips = []; let parent = leaf;
  for (let k = 0; k < STRIPS; k++) { const f = view('front'), b = view('back'), sh = el('shade'), sh2 = el('shade'); f.box.append(sh); b.box.append(sh2); const s = el('slat', [f.box, b.box]); parent.append(s); parent = s; strips.push({ s, f, b, sh, sh2 }); }
  const cast = el('cast'), book = el('book', [ruler, left.box, right.box, cast, leaf]), count = document.createElement('span'), prev = document.createElement('button'), next = document.createElement('button'), bar = el('pgbar', [prev, count, next]);
  prev.className = next.className = 'btn alt'; prev.textContent = 'Back'; next.textContent = 'Next'; prev.setAttribute('aria-label', 'Previous page'); next.setAttribute('aria-label', 'Next page'); count.setAttribute('role', 'status');
  book.setAttribute('aria-hidden', 'true'); src.classList.add('sr'); src.after(book, bar); document.body.classList.add('paged');
  let W, H, pad, gap, two, total = 1, cur = 0, turn = null, vw = 0, vh = 0, at = start;

  let col = [], tops = [];
  // Long chapters have hundreds of paragraphs, so each view only holds the few that touch its page, placed exactly where the full layout has them.
  function put(v, n, x0 = 0) {
    v.sheet.style.left = -x0 + 'px'; const ok = n >= 0 && n < total; v.no.textContent = ok ? n + 1 : ''; if (!ok) return v.flow.replaceChildren();
    let i = 0, j = 0; for (let k = 0; k < col.length; k++) { if (col[k] < n) i = k; if (col[k] <= n) j = k; }
    const part = kids.slice(i, j + 1).map((c) => c.cloneNode(true)), gapTop = el('gaptop'); gapTop.style.height = tops[i] + 'px'; part[0].style.setProperty('margin-top', '0', 'important'); v.flow.replaceChildren(gapTop, ...part); v.flow.style.left = -((n - col[i]) * (W - 2 * pad + gap)) + 'px';
  }
  const step = () => (two ? 2 : 1), last = () => (two ? Math.floor((total - 1) / 2) * 2 : total - 1);
  function rest() { leaf.hidden = cast.hidden = true; if (two) { put(left, cur); put(right, cur + 1); } else put(right, cur); count.textContent = two && cur + 1 < total ? `Pages ${cur + 1} and ${cur + 2} of ${total}` : `Page ${cur + 1} of ${total}`; }
  function layout() {
    if (turn) end(turn.to); vw = innerWidth; vh = innerHeight; two = vw >= 960; book.classList.toggle('two', two);
    const room = book.parentElement.clientWidth, dock = document.querySelector('.dock')?.offsetHeight || 0, top = book.getBoundingClientRect().top + scrollY;
    H = Math.round(Math.max(340, Math.min(two ? 760 : 900, vh - top - dock - (two ? 96 : 62)))); const sw = Math.floor((two ? Math.min(room / 2, H * 0.74) : Math.min(room, 620)) / STRIPS); W = sw * STRIPS; pad = two ? 46 : 20; gap = 40;
    book.style.width = (two ? 2 * W : W) + 'px'; book.style.height = H + 'px'; for (const [k, v] of Object.entries({ w: W, h: H, sw, pad, gap })) book.style.setProperty('--' + k, v + 'px');
    const each = W - 2 * pad + gap; total = Math.max(1, Math.round((whole.scrollWidth + gap) / each)); col = []; tops = []; for (const c of whole.children) { col.push(Math.floor((c.offsetLeft + 2) / each)); tops.push(c.offsetTop); }
    cur = Math.min(last(), Math.floor(Math.round(at * Math.max(1, total - 1)) / step()) * step()); rest();
  }
  // Where the loose edge is for a given p, from 1 (flat right) to -1 (flat left), so the paper stays under the finger.
  const angle = (p, k) => 180 * Math.min(1, Math.max(0, p * 1.34 - 0.34 * (1 - k / (STRIPS - 1)))), edge = (p) => strips.reduce((t, _, k) => t + Math.cos((angle(p, k) * Math.PI) / 180), 0) / STRIPS;
  const under = (want) => { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (edge(m) > want) lo = m; else hi = m; } return (lo + hi) / 2; };
  // p runs 0 (flat on the right) to 1 (turned over). The outer edge lifts first and the spine follows.
  function pose(p) {
    let before = 0; strips.forEach((x, k) => { const a = angle(p, k); x.s.style.transform = `rotateY(${-(a - before)}deg)`; before = a; const d = Math.sin((a * Math.PI) / 180); const e = Math.sin((angle(p, Math.min(STRIPS - 1, k + 1)) * Math.PI) / 180); x.sh.style.background = `linear-gradient(90deg,rgba(19,26,34,${0.2 * d}),rgba(19,26,34,${0.2 * e}))`; x.sh2.style.background = `linear-gradient(270deg,rgba(19,26,34,${0.16 * d}),rgba(19,26,34,${0.16 * e}))`; });
    cast.style.opacity = Math.sin(p * Math.PI) * 0.5;
  }
  function begin(way) {
    if (turn) end(turn.to); const to = cur + way * step(); if (to < 0 || to > last()) return false;
    const a = Math.min(cur, to), b = Math.max(cur, to), sw = W / STRIPS; if (two) { put(left, a); put(right, b + 1); } else put(right, b);
    strips.forEach((x, k) => { put(x.f, two ? a + 1 : a, k * sw); put(x.b, two ? b : -1, (STRIPS - 1 - k) * sw); });
    turn = { way, to, from: cur, p: way > 0 ? 0 : 1 }; leaf.hidden = cast.hidden = false; pose(turn.p); return true;
  }
  function end(n) { cancelAnimationFrame(turn?.raf); turn = null; if (n !== cur) { cur = n; at = total > 1 ? (cur >= last() ? 1 : cur / (total - 1)) : 1; onTurn?.(at); } rest(); }
  function run(goal) { const t = turn, p0 = t.p, t0 = performance.now(), ms = 120 + 620 * Math.abs(goal - p0), done = (goal === 1) === (t.way > 0) ? t.to : t.from; if (calm) return end(done); const tick = (now) => { const q = Math.min(1, Math.max(0, (now - t0) / ms)), e = q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2; t.p = p0 + (goal - p0) * e; pose(t.p); if (q < 1) t.raf = requestAnimationFrame(tick); else end(done); }; t.raf = requestAnimationFrame(tick); }
  function go(way) { if (begin(way)) run(way > 0 ? 1 : 0); else onPast?.(way); }

  let d = null; const stop = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: stop.signal });
  on(book, 'pointerdown', (e) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, drag: 0 }; });
  on(book, 'pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x; if (!d.drag) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return; d.drag = dx < 0 ? 1 : -1; book.setPointerCapture(d.id); d.ok = begin(d.drag); } if (!d.ok || !turn) return; const far = Math.min(1, Math.max(0, (-dx * d.drag) / (W * (two ? 1.9 : 1)))); turn.p = d.drag > 0 ? under(1 - far * (two ? 2 : 1.15)) : under(two ? 2 * far - 1 : far * 1.15 - 0.15); pose(turn.p); d.far = far; });
  on(book, 'pointerup', (e) => { const g = d; d = null; if (!g || e.pointerId !== g.id) return; if (g.drag) { if (!g.ok) return onPast?.(g.drag); if (!turn) return; const keep = g.far > 0.3 || (g.far > 0.05 && e.timeStamp - g.t < 280); return run(keep === g.drag > 0 ? 1 : 0); } if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 10 && e.timeStamp - g.t < 500) { const r = book.getBoundingClientRect(); go(e.clientX - r.left > r.width * (two ? 0.5 : 0.33) ? 1 : -1); } });
  on(book, 'pointercancel', () => { const g = d; d = null; if (g?.ok && turn) run(g.drag > 0 ? 0 : 1); });
  on(prev, 'click', () => go(-1)); on(next, 'click', () => go(1));
  on(document, 'keydown', (e) => { if (e.target.closest?.('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); } });
  // Phones change height as the address bar hides. Only re-lay the pages when it really matters.
  on(window, 'resize', () => { if (innerWidth !== vw || Math.abs(innerHeight - vh) > 140) layout(); });
  const pageOf = (p) => col[kids.indexOf(p)];
  layout();
  return { layout, atEnd: () => cur >= last(), firstOnPage: () => { const ps = [...src.querySelectorAll('p:not(.br)')]; return ps.find((p) => pageOf(p) >= cur) || ps.at(-1); },
    show(p) { if (turn) end(turn.to); rest(); const n = Math.floor(pageOf(p) / step()) * step(); if (n > cur) go(1); else if (n < cur) { end(n); } },
    close() { cancelAnimationFrame(turn?.raf); stop.abort(); book.remove(); bar.remove(); src.classList.remove('sr'); document.body.classList.remove('paged'); } };
}
