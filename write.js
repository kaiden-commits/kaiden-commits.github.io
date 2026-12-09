// Writing in the free preview. Everything is kept in this browser (localStorage), nothing is sent anywhere.
// People can download their book as a text file, and read it back with pages that turn.
import { openBook } from '/flip.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], app = $('#app'), dlg = $('#dlg');
const GENRES = JSON.parse($('#genres').textContent), genre = (id) => GENRES.find((g) => g.id === id) || GENRES[0];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const words = (t) => (t.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || []).length;
const KEY = 'sm-stories';
let shelf = load(), book = null, timer = null;

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(shelf)); return true; }
  catch { say("This browser is full, so the last change wasn't saved. Download your book now to keep it safe."); return false; }
}
function say(msg) { dlg.innerHTML = '<p></p><div class="row"><button class="btn" id="ok">OK</button></div>'; $('p', dlg).textContent = msg; $('#ok').onclick = () => dlg.close(); dlg.showModal(); }
const total = (b) => b.chapters.reduce((n, c) => n + words(c.text), 0);
const note = '<p class="soon"><b>Saved in this browser only.</b> Download a copy now and then so it\'s safe. Publishing your book and AI help are coming soon.</p>';

function route() {
  clearTimeout(timer); app.oninput = null; document.body.classList.remove('reading', 'paged'); scrollTo(0, 0);
  const [, what, id, n] = location.hash.split('/'); book = shelf.find((b) => b.id === id) || null;
  if (what === 'new') return create();
  if (book && what === 'read') return read(Math.max(1, Number(n) || 1));
  if (book) return edit(Math.min(book.chapters.length, Math.max(1, Number(n) || 1)));
  return home();
}

function home() {
  app.innerHTML = `<div class="row" style="justify-content:space-between;margin-top:0"><h1>Your stories</h1><a class="btn sun" href="#/new">Start a story</a></div>${note}${shelf.length ? `<div class="books">${shelf.map((b) => { const g = genre(b.genre); return `<a class="book" href="#/book/${b.id}"><div class="face" style="--c:${g.colour};--k:${g.ink}">${esc(b.title)}</div><b>${esc(b.title)}</b><small>${esc(g.name)}. ${b.chapters.length} ${b.chapters.length === 1 ? 'chapter' : 'chapters'}, ${total(b).toLocaleString('en-GB')} words</small></a>`; }).join('')}</div>` : '<p class="sub">Nothing here yet. Start with a title. You can change it later.</p>'}`;
}

function create() {
  let pick = new URLSearchParams(location.search).get('genre') || '';
  app.innerHTML = `<h1>Start a story</h1><div class="lab">Genre</div><div class="pick">${GENRES.map((g) => `<button type="button" data-g="${g.id}" style="--c:${g.colour};--k:${g.ink}"><b>${esc(g.name)}</b><span>${esc(g.tagline)}</span></button>`).join('')}</div><form class="narrow"><label for="ti">Title<span class="hint">You can change it later.</span></label><input type="text" id="ti" maxlength="200" required><label for="au">Author name<span class="hint">A pen name is fine.</span></label><input type="text" id="au" maxlength="120" required><label for="bl">What's it about?<span class="hint">A few lines. You can leave this for now.</span></label><textarea id="bl" rows="4" maxlength="4000"></textarea><div class="row"><button class="btn sun">Start writing</button><a class="link" href="#/">Cancel</a></div></form>`;
  const paint = () => $$('[data-g]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.g === pick));
  $$('[data-g]').forEach((b) => (b.onclick = () => { pick = b.dataset.g; paint(); })); paint();
  $('form').onsubmit = (e) => {
    e.preventDefault(); if (!pick) return say('Pick a genre first.');
    const b = { id: Math.random().toString(36).slice(2, 10), genre: pick, title: $('#ti').value.trim(), author: $('#au').value.trim(), blurb: $('#bl').value.trim(), created: Date.now(), chapters: [{ title: 'Chapter 1', text: '' }] };
    shelf.unshift(b); if (save()) location.hash = `#/book/${b.id}/1`;
  };
}

function edit(n) {
  const c = book.chapters[n - 1], g = genre(book.genre);
  app.innerHTML = `<p class="crumb"><a href="#/">Your stories</a></p><div class="row" style="justify-content:space-between;margin-top:6px"><h1 style="margin:0">${esc(book.title)}</h1><div class="row" style="margin:0"><a class="btn alt" href="#/read/${book.id}/${n}">Read it as a book</a><button class="btn alt" id="dl">Download</button></div></div><p class="sub">${esc(g.name)} by ${esc(book.author)}. <span id="tw">${total(book).toLocaleString('en-GB')}</span> words in all.</p>${note}
  <div class="seg" id="chs" style="margin:18px 0">${book.chapters.map((x, i) => `<button type="button" data-n="${i + 1}" aria-pressed="${i + 1 === n}">${i + 1}. ${esc(x.title || 'Untitled')}</button>`).join('')}<button type="button" id="add">+ New chapter</button></div>
  <label for="et" style="margin-top:0">Chapter title</label><input type="text" id="et" maxlength="200" value="${esc(c.title)}"><label for="ed">Chapter ${n}<span class="hint" id="wc"></span></label><textarea id="ed" class="pad" rows="20" placeholder="Start here.">${esc(c.text)}</textarea>
  <details class="tools" style="margin-top:22px"><summary><b>Book details</b></summary><label for="bt">Title</label><input type="text" id="bt" maxlength="200" value="${esc(book.title)}"><label for="ba">Author name</label><input type="text" id="ba" maxlength="120" value="${esc(book.author)}"><label for="bb">What's it about?</label><textarea id="bb" rows="4" maxlength="4000">${esc(book.blurb)}</textarea><div class="row">${book.chapters.length > 1 ? '<button class="btn alt" id="delch">Delete this chapter</button>' : ''}<button class="btn alt" id="delbook">Delete the whole story</button></div></details>`;
  const count = () => { $('#wc').textContent = `${words($('#ed').value).toLocaleString('en-GB')} words. Saved as you type.`; $('#tw').textContent = total(book).toLocaleString('en-GB'); };
  const keep = () => { c.title = $('#et').value; c.text = $('#ed').value; Object.assign(book, { title: $('#bt').value.trim() || book.title, author: $('#ba').value.trim() || book.author, blurb: $('#bb').value }); book.updated = Date.now(); count(); clearTimeout(timer); timer = setTimeout(save, 400); };
  app.oninput = keep; count();
  $$('#chs [data-n]').forEach((b) => (b.onclick = () => { save(); location.hash = `#/book/${book.id}/${b.dataset.n}`; }));
  $('#add').onclick = () => { book.chapters.push({ title: `Chapter ${book.chapters.length + 1}`, text: '' }); if (save()) location.hash = `#/book/${book.id}/${book.chapters.length}`; };
  $('#dl').onclick = () => download(book);
  if ($('#delch')) $('#delch').onclick = () => { if (!confirm(`Delete chapter ${n}? This can't be undone.`)) return; book.chapters.splice(n - 1, 1); save(); location.hash = `#/book/${book.id}/${Math.max(1, n - 1)}`; };
  $('#delbook').onclick = () => { if (!confirm(`Delete "${book.title}" and every chapter in it? This can't be undone. Download it first if you want a copy.`)) return; shelf = shelf.filter((b) => b !== book); save(); location.hash = '#/'; };
  addEventListener('beforeunload', save, { once: true });
}

function download(b) {
  const text = `${b.title}\nby ${b.author}\n\n${b.blurb ? b.blurb + '\n\n' : ''}${b.chapters.map((c, i) => `\n${i + 1}. ${c.title}\n\n${c.text.trim()}\n`).join('\n')}`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = (b.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'My book') + '.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

let reader = null;
function read(n) {
  reader?.close(); reader = null;
  const c = book.chapters[n - 1]; if (!c) { location.hash = `#/book/${book.id}`; return; }
  const paras = c.text.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean), next = book.chapters[n], prev = book.chapters[n - 2];
  document.body.classList.add('reading');
  app.innerHTML = `<article class="chapter"><p class="crumb"><a href="#/book/${book.id}/${n}">Back to writing</a></p><div class="reader" id="text"><h1><small>${n}</small>${esc(c.title)}</h1>${paras.map((p, i) => (/^(\*\s*){3}$|^-{3,}$/.test(p) ? '<p class="br">* * *</p>' : `<p${i === 0 ? ' class="first"' : ''}>${esc(p)}</p>`)).join('') || '<p class="first">Nothing written in this chapter yet.</p>'}</div><div class="acts">${next ? `<a class="btn sun" href="#/read/${book.id}/${n + 1}" rel="next">Next: ${esc(next.title)}</a>` : '<p class="end">That\'s as far as you\'ve got.</p>'}${prev ? `<a class="btn alt" href="#/read/${book.id}/${n - 1}" rel="prev">Back</a>` : ''}</div></article>`;
  document.fonts.ready.then(() => { if (!$('#text')) return; reader = openBook($('#text'), { onPast: (way) => { const a = $(way > 0 ? 'a[rel=next]' : 'a[rel=prev]'); if (a) location.hash = a.getAttribute('href'); } }); });
}

addEventListener('hashchange', () => { reader?.close(); reader = null; route(); });
navigator.serviceWorker?.register('/sw.js').catch(() => {});
route();
