import { draw } from '/cover.js';
import { openBook } from '/flip.js';
import { burstFrom, openCover } from '/fx.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], dlg = $('#dlg'), page = $('[data-book]'), signedIn = !!document.body.dataset.user;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const here = () => encodeURIComponent(location.pathname), ref = () => ({ book: page?.dataset.book, num: Number(page?.dataset.num) || 0 });
async function api(path, body) {
  let r; try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('You seem to be offline. Try again.'); }
  const d = await r.json().catch(() => ({})); if (r.status === 401) { location.href = '/app?next=' + here(); throw new Error('Sign in first.'); } if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong.'), { code: r.status }); return d;
}
function box(htmlText) { dlg.innerHTML = htmlText; dlg.showModal(); $$('#dlg [data-close]').forEach((b) => (b.onclick = () => dlg.close())); }
const tell = (msg) => { box('<p></p><div class="row"><button class="btn" data-close>OK</button></div>'); $('p', dlg).textContent = msg; };
/** Comments and publishing need a public name. Ask once, then carry on with what they were doing. */
function askName(then) {
  box('<h2>Choose your public name</h2><p class="sub">Other readers see this instead of your email.</p><form><label for="hn">Name</label><input type="text" id="hn" minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" autocapitalize="off" required><p class="note bad" hidden></p><div class="row"><button class="btn">Save</button><button type="button" class="link" data-close>Cancel</button></div></form>');
  $('form', dlg).onsubmit = async (e) => { e.preventDefault(); try { await api('s/profile', { handle: $('#hn').value }); dlg.close(); then(); } catch (x) { const n = $('.note', dlg); n.hidden = false; n.textContent = x.message; } };
}
const act = async (b, fn) => { if (b.disabled) return; b.disabled = true; try { await fn(); } catch (e) { if (e.code === 428) askName(() => act(b, fn)); else tell(e.message); } finally { b.disabled = false; } };

const see = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { see.unobserve(e.target); draw(e.target, { ...JSON.parse(e.target.dataset.cover), width: Math.min(640, Math.round(e.target.clientWidth * devicePixelRatio)) || 300 }).catch(() => {}); } }), { rootMargin: '300px' });
$$('.cov').forEach((c) => see.observe(c));

let book = null;
const size = (d) => { const v = Math.min(1.6, Math.max(0.8, (Number(store.get('size')) || 1) + d)); store.set('size', v); document.documentElement.style.setProperty('--size', v); book?.layout(); };
const night = (on) => { document.body.classList.toggle('night', on); store.set('night', on ? 1 : ''); };
if ($('.chapter')) { size(0); night(!!store.get('night')); }

// Pages that turn, unless the reader prefers to scroll.
function setMode(m) {
  store.set('mode', m); book?.close(); book = null; const b = $('[data-do=mode]'), key = 'pg' + location.pathname;
  if (m === 'pages') book = openBook($('#text'), { start: location.hash === '#end' ? 1 : Number(store.get(key)) || 0, onTurn: (at) => store.set(key, at >= 1 ? 0 : at),
    onPast: (way) => { const a = $(way > 0 ? 'a[rel=next]' : 'a[rel=prev]'); if (a) { if (way < 0) location.href = a.href + '#end'; else location.href = a.href; } else if (way > 0) $('.chapter .acts').scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  b.hidden = false; b.textContent = book ? 'Scroll' : 'Pages';
}
if ($('.chapter') && !page.dataset.locked) document.fonts.ready.then(() => setMode(store.get('mode') === 'scroll' ? 'scroll' : 'pages'));

// Read aloud with the phone's own voice, a paragraph at a time.
let talking = false;
function listen(b) {
  const s = window.speechSynthesis; if (!s) return tell("This browser can't read aloud. Try Chrome or Safari.");
  if (talking) { talking = false; s.cancel(); $('.now')?.classList.remove('now'); b.textContent = 'Listen'; return; }
  talking = true; b.textContent = 'Stop'; const ps = $$('#text p').filter((p) => !p.classList.contains('br')); let i = Math.max(0, book ? ps.indexOf(book.firstOnPage()) : ps.findIndex((p) => p.getBoundingClientRect().bottom > 80));
  const go = () => { $('.now')?.classList.remove('now'); if (!talking) return; if (i >= ps.length) { talking = false; b.textContent = 'Listen'; return finish(); } const p = ps[i++]; p.classList.add('now'); if (book) book.show(p); else p.scrollIntoView({ block: 'center', behavior: 'smooth' }); const u = new SpeechSynthesisUtterance(p.textContent); u.lang = 'en-GB'; u.onend = go; u.onerror = (e) => { if (talking && e.error !== 'interrupted' && e.error !== 'canceled') { talking = false; b.textContent = 'Listen'; tell('The voice stopped working. Try again.'); } }; s.speak(u); };
  s.cancel(); go();
}
addEventListener('pagehide', () => window.speechSynthesis?.cancel());

// A read counts when someone has been on the page a while and reached the end.
const start = Date.now(); let finished = false;
function finish() { if (finished || !signedIn) return; finished = true; fetch('/api/s/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...ref(), finished: true }), keepalive: true }).catch(() => (finished = false)); }
if ($('.chapter') && !page.dataset.locked && signedIn) {
  api('s/read', ref()).catch(() => {});
  let atEnd = false; new IntersectionObserver((e) => (atEnd = e[0].isIntersecting || e[0].boundingClientRect.top < 0)).observe($('.chapter .acts')); const t = setInterval(() => { if ((book ? book.atEnd() : atEnd) && Date.now() - start > 20000) { clearInterval(t); finish(); } }, 1000);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do === 'like') act(b, async () => { const r = await api('s/like', ref()); if (r.on) burstFrom(b); $$('[data-do=like]').forEach((x) => { x.setAttribute('aria-pressed', r.on); $('span', x).textContent = r.n; }); });
  if (d.do === 'save') act(b, async () => { const r = await api('s/save', ref()); b.setAttribute('aria-pressed', r.on); b.textContent = r.on ? 'Saved' : 'Save'; });
  if (d.do === 'share') act(b, async () => { const url = location.href.split('?')[0]; if (navigator.share) await navigator.share({ title: document.title, url }).catch(() => {}); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } });
  if (d.do === 'unlock') act(b, async () => { await api('s/unlock', ref()); burstFrom(b, 40); setTimeout(() => location.reload(), 700); });
  if (d.do === 'bigger') size(0.1); if (d.do === 'smaller') size(-0.1); if (d.do === 'night') night(!document.body.classList.contains('night')); if (d.do === 'listen') listen(b); if (d.do === 'mode') setMode(book ? 'scroll' : 'pages');
  if (d.follow) act(b, async () => { const r = await api('s/follow', { handle: d.follow }); b.setAttribute('aria-pressed', r.on); b.textContent = r.on ? 'Following' : 'Follow'; });
  if (d.uncomment && confirm('Delete this comment?')) act(b, async () => { await api('s/uncomment', { id: d.uncomment }); b.closest('.com').remove(); });
  if (d.report) { box('<h2>Report this</h2><p class="sub">A person will look at it.</p><form><label for="rr">What\'s wrong with it?</label><textarea id="rr" required minlength="3" maxlength="1000"></textarea><div class="row"><button class="btn">Send report</button><button type="button" class="link" data-close>Cancel</button></div></form>'); $('form', dlg).onsubmit = async (ev) => { ev.preventDefault(); const reason = $('#rr').value; dlg.close(); try { await api('s/report', { kind: d.report, id: d.id, reason }); tell('Thanks. We\'ll take a look.'); } catch (x) { tell(x.message); } }; }
});
document.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; if (a.closest('.bookpage .acts')) { e.preventDefault(); return openCover($('.bookpage .cov'), () => (location.href = a.href)); } const c = /^\/book\/[a-f0-9]+$/.test(new URL(a.href, location).pathname) && a.closest('.post,.mini')?.querySelector('.cov'); if (c) c.style.viewTransitionName = 'cover'; });
addEventListener('pageshow', () => { $$('.opening').forEach((c) => c.classList.remove('opening')); $$('.post .cov,.mini .cov').forEach((c) => (c.style.viewTransitionName = '')); });
if ($('#pubf')) $('#pubf').onsubmit = (e) => { e.preventDefault(); act($('#pubf .btn'), async () => { await api('s/pub-apply', { company: $('#pc1').value, website: $('#pw1').value, about: $('#pa1').value }); location.reload(); }); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-offer]'); if (!b) return; box('<h2></h2><p class="sub">Say who you are, what you liked and what you\'d do with the book. If they say yes, you\'ll get each other\'s email.</p><form><label for="om">Your message</label><textarea id="om" rows="7" required minlength="30" maxlength="2000"></textarea><p class="note bad" hidden></p><div class="row"><button class="btn">Send</button><button type="button" class="link" data-close>Cancel</button></div></form>'); $('h2', dlg).textContent = 'Write to ' + b.dataset.who; $('form', dlg).onsubmit = async (ev) => { ev.preventDefault(); try { await api('s/offer', { book: b.dataset.offer, message: $('#om').value }); dlg.close(); b.disabled = true; b.textContent = 'Sent'; } catch (x) { const n = $('.note', dlg); n.hidden = false; n.textContent = x.message; } }; });
if ($('#cf')) $('#cf').onsubmit = (e) => { e.preventDefault(); act($('#cf .btn'), async () => { await api('s/comment', { ...ref(), text: $('#ct').value }); location.hash = ''; location.reload(); }); };
if ($('#buycoins')) $('#buycoins').onsubmit = (e) => { e.preventDefault(); act($('#buycoins .btn'), async () => { const r = await api('buy', { pack: $('[name=p]:checked').value, agree: $('#ag').checked, back: $('#buycoins').dataset.back }); location.href = r.url; }); };
// The free preview is fixed pages with no server, so searching happens here.
if (document.body.dataset.preview && $('form.find')) {
  const f = $('form.find'), posts = $$('.post'), none = document.createElement('p'); none.className = 'none'; none.hidden = true; none.textContent = 'Nothing matches that. Try fewer words.'; posts.at(-1)?.after(none);
  const run = () => { const q = $('input[name=q]', f).value.trim().toLowerCase(); let n = 0; for (const p of posts) { const hit = !q || p.textContent.toLowerCase().includes(q); p.hidden = !hit; n += hit; } none.hidden = n > 0; };
  f.onsubmit = (e) => { e.preventDefault(); run(); }; $('input[name=q]', f).oninput = run;
}
navigator.serviceWorker?.register('/sw.js').catch(() => {});
