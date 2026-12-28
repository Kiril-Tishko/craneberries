// Real video clips: native speakers say the word in short YouTube clips, played in our own player.
// The clips live in a shared library, one file per word: words/<slug>.json (words/index.json lists them all).
//   …/real-video/                          the whole library
//   …/real-video/?words=rip-off,excuse     a lesson's words, in this order
//     &title=At the shop                   the lesson's name at the top
//     &notes=ua                            💡 notes in Ukrainian where a clip has one (otherwise English)
//     &from=lesson                         a "← Lesson" button that closes this tab, back to the lesson page
//   #w=excuse                              open this word first
//   ?mute                                  plays without sound (for testing)
//   &listen                                listen first: each clip plays with its caption hidden (blurred), which
//                                          shows only on a tap on it (not at the clip's end: his rule, Nov 21)
//   &embed                                 inside a lesson screen (below)
// CC beside the timeline hides the subtitles (blurred) everywhere: every clip, every lesson, after a reload too, until
// CC is tapped again (kept in this browser). A tap on the blurred line shows just that one.
// Tapping the top-left corner 5 times opens edit mode (edit.js): click the text on the page and type, times and Save
// in a small bar under the video.
'use strict';
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const slugify = (t) => String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const Q = new URLSearchParams(location.search);
// ?embed: inside a lesson slide (the student site): no heading (one word) or just the row of words, then the video
// and its controls (index.html CSS).
const EMBED = Q.has('embed');
if (EMBED) document.body.classList.add('embed');
// ?embed: the video is as big as the screen's height allows once the timeline, the caption and the buttons have their
// room. Those keep the slide's whole width, so their height doesn't change with the video's width: one measure fits.
// A low, wide screen (a phone on its side) puts the caption and the buttons beside the video instead ('short').
function fitEmbed(){
  if (!EMBED) return;
  const app = document.querySelector('.app'), video = document.querySelector('.video'), B = document.body.classList;
  const W = document.documentElement.clientWidth, H = innerHeight, short = H < 340 && W > H * 1.6;
  B.toggle('short', short);
  // The clip arrows: beside the video when there is room, otherwise on its edges ('ovl').
  B.toggle('ovl', short || W < 560);
  // Edit mode's ⋯ panel doesn't take the video's room: the page scrolls down to it (Dec 16: with ⋯ open the video shrank
  // to its smallest size).
  const ed = document.getElementById('edit'), skip = B.contains('editing') && ed && !ed.hidden ? ed.getBoundingClientRect().height + 8 : 0;
  for (let k = 0; k < 3; k++) {
    const others = app.getBoundingClientRect().height - video.getBoundingClientRect().height - skip;
    const side = !B.contains('ovl') && !B.contains('single') ? 2 * (46 + 8) : 0;
    const w = Math.max(160, Math.min(short ? Math.floor(W * 0.58) : W - side, 1100, Math.floor((H - others - 4) * 16 / 9)));
    if (app.style.getPropertyValue('--vw') === `${w}px`) break;
    app.style.setProperty('--vw', `${w}px`);
  }
}
if (EMBED) { addEventListener('resize', fitEmbed); if (document.fonts) document.fonts.ready.then(fitEmbed); }
// Edit mode's bar and ⋯ panel come and go and change height (Dec 16: after Save and ✕ the video stayed small, and the first
// − / + of a time resized it): the video is fitted again whenever they do.
if (EMBED && window.ResizeObserver) {
  let fitT = 0;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(fitEmbed); });
  ['etools', 'edit'].forEach((id) => { const el = document.getElementById(id); if (el) ro.observe(el); });
}
const NOTES = ['ua', 'ru'].includes(Q.get('notes')) ? Q.get('notes') : 'en';
// Russian (notes=ru): only for the one student whose lessons are in Russian (Nov 24): her 💡 notes (noteRu), the yellow
// word (ru), the taps on every other word (glossRu, same shape as gloss) and on phrases kept together (togetherRu).
// Everyone else keeps Ukrainian.
const RU = NOTES === 'ru';
const noteOf = (c) => (RU && c.noteRu ? c.noteRu : NOTES === 'ua' && c.noteUa ? c.noteUa : c.note || '');
const MUTE = Q.has('mute');   // …?mute plays without sound (for testing)
// Hidden subtitles: the caption is blurred (it keeps its place, so nothing moves); a tap on it shows it at once.
// ?listen: every clip starts hidden and its caption stays hidden at the end too, until it is tapped (Nov 21).
// CC: hides them for this clip and the next ones (they stay hidden at the end), until CC is tapped again.
// capHidden = the caption shown now is blurred; subsOff = CC is on, so each new clip starts blurred. Edit mode always shows it.
const LISTEN = Q.has('listen');
const SUBS = 'clips-subs-off';
const subsSaved = () => { try { return localStorage.getItem(SUBS) === '1'; } catch (e) { return false; } };
let capHidden = false, subsOff = subsSaved();
function saveSubs(){ try { if (subsOff) localStorage.setItem(SUBS, '1'); else localStorage.removeItem(SUBS); } catch (e) {} }
// The page's base: here, or this folder when the student site (kiril-tishko/lessons site/clips/) shows this page.
const LIB = new URL('words/', document.baseURI);

// Exact times (with decimals, from Caption Search or set in edit mode): start just before the line and stop when it
// ends, before the next line. Whole-second times (YouGlish): start a bit early, stop about a second later (or at the
// next line). A clip counts as exact when either of its times has decimals (Dec 16: 752 → 752.48 is exact; 21 clips like
// it ran a second into the next line).
const EXACT_BEFORE = 0.1, EXACT_AFTER = 0.12, PAD_BEFORE = 0.4, PAD_AFTER = 1.2, LONGER_BEFORE = 6, LONGER_AFTER = 4;
const STEP = 1; // ← → and double-tap move this many seconds

let INDEX = [], ORDER = [], cur = '', word = null;
// The whole library (no ?words, not in a lesson): its words come in topics, words/groups.json = [{name, pic, words}].
const SHELF = !Q.get('words') && !Q.has('embed');
let GROUPS = [], shelf = '', shelfFor = null;
const WORDS = {};
// Words under the video that are slang, rude or just too hard to learn now say so in their tap bubble: a dot and a
// short, small note under the translation, the dot bigger the stronger the slang (his wish, Nov 24: nothing in the
// captions themselves, only "when you hit on that word"). words/tags.json = {slang: [...], vslang: [...], rude: [...],
// hard: [...]} for the whole library (words and `together` phrases, written like gloss keys); a word file's own
// "tags": {"word": "slang" | "vslang" | "rude" | "hard" | ""} wins for its clips ("" = nothing there).
let TAGS = new Map();
const TAG_SAY = RU ? {
  slang: 'сленг · можно не учить',
  vslang: 'очень сленговое · не учить',
  rude: 'грубое слово · не использовать',
  hard: 'сложное · можно не учить',
} : {
  slang: 'сленг · можна не вчити',
  vslang: 'дуже сленгове · не вчити',
  rude: 'грубе слово · не вживати',
  hard: 'складне · можна не вчити',
};
function tagMap(t){
  const m = new Map();
  if (t && typeof t === 'object') for (const kind of Object.keys(TAG_SAY)) for (const k of t[kind] || []) m.set(wbase(String(k)), kind);
  return m;
}
function tagOf(key){
  const own = word && word.tags;
  const k = wbase(key).replace(/^’+|’+$/g, '');
  for (const x of [k, k.replace(/’s$/, '')]) {
    if (own && Object.prototype.hasOwnProperty.call(own, x)) return TAG_SAY[own[x]] ? own[x] : '';
    if (TAGS.has(x)) return TAGS.get(x);
  }
  return '';
}
const tagAttr = (kind) => (kind ? `" data-tag="${kind}` : '');   // nothing shows in the caption: the bubble reads it
let clipN = 0, rate = 1, wantPlay = null, longerMode = false;
// "With context" is for this clip only; press and hold it, and it stays on for the next clips too.
let contextHeld = false;
// The line now in the caption bar: null = the clip's own line, else one of its lines around (with context).
let lineRef = null;
let range = null, started = false, ended = false, endedAt = 0, shown = null, loadedAt = 0, dragging = false;
// `intent` is what you last asked for (play or pause). Play/pause buttons follow it, not the player's state, so a
// press counts even while a clip is still loading.
let intent = false;
// Where the clip is, for the lesson page (his 👀 Follow goes to her very second, Dec 8): right after a jump the player
// still says the old time for a moment, so the second it was sent to counts then. pressAt: when a play was asked for
// (how long it took to start goes to her trail: is loading ahead working, on her iPhone too).
let tFrom = 0, tFromAt = -1e9, pressAt = 0, waitSent = true, timeSent = 0;
const jumped = (t) => { tFrom = t; tFromAt = performance.now(); };

// Shared with edit.js.
const App = {
  editing: false, WORDS, slugify, esc, NOTES,
  get INDEX(){ return INDEX; }, get ORDER(){ return ORDER; }, get word(){ return word; },
  get clipN(){ return clipN; }, set clipN(n){ clipN = n; },
  list: () => list(), clip: () => clip(), now: () => (ready() ? P().getCurrentTime() : 0),
  getJSON: (path) => fetch(new URL(path, LIB), {cache: 'no-cache'}).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
};

/* ---------- the library ---------- */
function norm(w, slug){
  w.slug = slug; w.clips = Array.isArray(w.clips) ? w.clips : [];
  try { w.re = new RegExp(w.hl || escRe(w.en || slug), 'gi'); } catch (e) { w.re = new RegExp(escRe(w.en || slug), 'gi'); }
  return w;
}
App.norm = norm;
// Hidden clips are skipped, except in edit mode.
// ?only=<YouTube id>,… = a lesson shows just these clips of the word (Nov 24, his wish: about 3 clips a word, not every
// clip the library has); an id that isn't there is ignored, and with none left the word shows all its clips.
const ONLY = (Q.get('only') || '').split(',').filter(Boolean);
const list = () => {
  if (!word) return [];
  if (App.editing) return word.clips;
  const vis = word.clips.filter((c) => !c.hidden), pick = ONLY.length ? vis.filter((c) => ONLY.includes(c.v)) : vis;
  return pick.length ? pick : vis;
};
const clip = () => list()[clipN];
const label = (slug) => {
  const w = WORDS[slug] || INDEX.find((x) => x.slug === slug);
  return w ? `${w.pic ? w.pic + ' ' : ''}${w.en}` : slug.replace(/-/g, ' ');
};

// Word files asked for ahead (the first word of ?words, while the rest loads): slug → its fetch.
const PRE = {};
async function init(){
  // Everything the first clip needs is asked for at once (it waited for each file in turn: slower, Nov 24).
  const want = Q.get('words');
  const firstSlug = want ? slugify(want.split(',')[0]) : '';
  // (a word that isn't in the library fails here and is handled where it's read: no "uncaught" error meanwhile, Dec 17)
  if (firstSlug) { PRE[firstSlug] = App.getJSON(`${firstSlug}.json`); PRE[firstSlug].catch(() => {}); }
  const [idx, gr, tg] = await Promise.all([App.getJSON('index.json').catch(() => []),
    SHELF ? App.getJSON('groups.json').catch(() => []) : Promise.resolve([]), App.getJSON('tags.json').catch(() => null)]);
  INDEX = Array.isArray(idx) ? idx : [];
  GROUPS = Array.isArray(gr) ? gr : [];
  TAGS = tagMap(tg);
  ORDER = want ? want.split(',').map(slugify).filter(Boolean) : INDEX.map((x) => x.slug);
  if (Q.get('title')) { $('ltitle').textContent = `🎬 ${Q.get('title')}`; $('ltitle').hidden = false; }
  if (Q.get('from') === 'lesson') $('back').hidden = false;
  renderChips();
  const h = slugify(decodeURIComponent(location.hash.replace(/^#w=/, '')));
  // The whole library opens on the first topic's first word.
  const first = SHELF && GROUPS.length ? GROUPS.flatMap((g) => g.words || []).find((s) => ORDER.includes(s)) || ORDER[0] : ORDER[0];
  if (ORDER.length) await pick(ORDER.includes(h) ? h : first, false);
  else showLine('', 'No words yet.');
  // Inside a lesson screen: tell the lesson the clips are laid out, so it swaps its grey placeholders for them.
  if (EMBED && parent !== window) setTimeout(() => parent.postMessage({clipsReady: true}, '*'), 150);
}
function renderChips(){
  // In a lesson screen (?embed) with one word: no heading at all (the lesson's screen before it shows the word), so
  // the video gets that room.
  if (EMBED && ORDER.length === 1) { document.body.classList.add('one'); $('words').innerHTML = ''; fitEmbed(); return; }
  const chip = (s) => `<button data-w="${esc(s)}" aria-current="${s === cur}">${esc(label(s))}</button>`;
  if (!SHELF || !GROUPS.length) { $('words').innerHTML = ORDER.map(chip).join(''); return; }
  // The whole library: a row of topics, and under it the words of one topic (the current word's, until another
  // topic is tapped). Words in no topic yet (a new one, say) go under "More".
  const shelves = GROUPS.map((g) => ({name: g.name, pic: g.pic, words: (g.words || []).filter((s) => ORDER.includes(s))}));
  const more = ORDER.filter((s) => !shelves.some((g) => g.words.includes(s)));
  if (more.length) shelves.push({name: 'More', pic: '✨', words: more});
  const list = shelves.filter((g) => g.words.length);
  if (cur !== shelfFor) { shelfFor = cur; shelf = (list.find((g) => g.words.includes(cur)) || list[0] || {}).name; }
  const open = list.find((g) => g.name === shelf) || list[0];
  $('words').classList.add('shelf');
  $('words').innerHTML = `<div class="gtabs" role="tablist" aria-label="Topics">${list.map((g) => `<button role="tab" data-g="${esc(g.name)}"
    aria-selected="${g === open}"><span aria-hidden="true">${esc(g.pic || '')}</span>${esc(g.name)}<small>${g.words.length}</small></button>`).join('')}</div>
    <div class="gwords" role="tabpanel">${open.words.map(chip).join('')}</div>`;
  // Where a row scrolls sideways (a phone), the open topic and the current word are brought into view (sideways only:
  // the page itself never jumps).
  const show = (row, el) => { if (row && el && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, el.offsetLeft - row.offsetLeft - 40); };
  show($('words').querySelector('.gtabs'), $('words').querySelector('[aria-selected="true"]'));
  show($('words').querySelector('.gwords'), $('words').querySelector('.gwords [aria-current="true"]'));
}
App.renderChips = renderChips;
$('words').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.g) { shelf = b.dataset.g; renderChips(); return; }
  pick(b.dataset.w, true);
};

let pickSeq = 0;
async function pick(slug, play){
  const seq = ++pickSeq;
  let w = WORDS[slug];
  if (!w) {
    try { const pre = PRE[slug]; delete PRE[slug]; w = norm(await (pre || App.getJSON(`${slug}.json`)), slug); } catch (e) { w = null; }
    if (seq !== pickSeq) return;
    if (WORDS[slug]) w = WORDS[slug];   // a newer copy came while it loaded (takeWord)
    if (!w) {
      // Not in the library: say so, with an empty card and player (edit mode offers to create it).
      cur = slug; word = null; range = null; started = ended = intent = false;
      if (S().ready) P().pauseVideo();
      renderChips(); $('pic').textContent = ''; $('en').textContent = slug.replace(/-/g, ' '); $('ua').hidden = true;
      setNote(''); drawTimeline(0); setCover(); drawCount(0, 0);
      showLine('', `“${slug.replace(/-/g, ' ')}” isn’t in the library yet.`);
      if (App.editing && App.missing) App.missing(slug);
      return;
    }
    WORDS[slug] = w;
  }
  cur = slug; word = w; clipN = 0; resetContext();
  if (!ORDER.includes(slug)) ORDER.push(slug); // a word found with the search joins the row
  renderChips(); renderCard(); sizeCaption(); fitEmbed();
  const u = new URL(location.href); u.hash = `w=${slug}`; history.replaceState(null, '', u.href);
  showClip(play);
}
App.pick = pick;
function renderCard(){
  $('pic').textContent = word.pic || ''; $('en').textContent = word.en || ''; $('ua').textContent = (RU ? word.ru : word.ua) || '';
  $('ua').hidden = !(RU ? word.ru : word.ua) && !App.editing;
}
App.renderCard = renderCard;

/* ---------- one clip ---------- */
// Which clip of how many: "2 / 4", and inside a lesson the lesson's own progress dots instead.
function drawCount(n, i){
  $('count').textContent = n ? `${i + 1} / ${n}` : '0 / 0';
  $('cdots').innerHTML = n > 1 ? Array.from({length: n}, (_, k) => `<i class="${k === i ? 'on' : ''}" data-k="${k}"></i>`).join('') : '';
  // Inside a lesson: the arrows beside the video (none back on the first clip, none forward on the last).
  $('sprev').disabled = i <= 0; $('snext').disabled = i >= n - 1;
  if (EMBED && document.body.classList.toggle('single', n < 2) !== single) { single = !single; fitEmbed(); }
}
let single = false;
function showClip(play, at){
  const L = list();
  drawCount(L.length, clipN);
  // A clip still playing stops first (Dec 16: a word with every clip hidden, or his save hiding the clip she was playing,
  // left it playing on to the end of the video, with nothing on the page able to stop it).
  if (S().ready && started && !ended) P().pauseVideo();
  started = false; ended = false; intent = false; stallSince = 0; nudges = 0;
  if (!play) wantPlay = null;
  if (!L.length) {
    range = null; showLine('', 'No clips for this word yet.'); setNote(''); drawTimeline(0); setCover();
    if (App.onClip) App.onClip();
    return;
  }
  clipN = Math.min(Math.max(clipN, 0), L.length - 1);
  const c = L[clipN];
  setNote(noteOf(c));
  capHidden = (LISTEN || subsOff) && !App.editing; drawCC();
  document.querySelector('.video').classList.toggle('tall', !!c.tall);   // a YouTube Short: index.html moves the crop up
  loadSong(c);
  showLine(lineOf(c));
  range = rangeOf(c, longerMode); drawTimeline(range.from);
  // The next clip may already be waiting in the hidden player: then it simply comes to the front.
  const other = slots[1 - act];
  if (other.ready && other.vid === c.v) {
    if (S().ready) { P().pauseVideo(); P().mute(); }
    act = 1 - act;
    slots.forEach((s, i) => s.p && s.p.getIframe().classList.toggle('on', i === act));
  }
  if (play) playClip(at); else warm(S(), c, loadFrom(c));
  setCover();
  if (L.length > 1) { const n = L[(clipN + 1) % L.length]; loadSong(n); warm(slots[1 - act], n, loadFrom(n)); }
  if (App.onClip) App.onClip();
}
App.showClip = showClip;
// After an edit: show the clip's new text and times without reloading the video.
App.refresh = () => {
  const c = clip(); if (!c) { showClip(false); return; }
  range = rangeOf(c, longerMode); shown = null;
  if (!started) drawTimeline(range.from);
  showLine(lineOf(c)); setNote(noteOf(c)); sizeCaption();
  drawCount(list().length, clipN);
};
// In edit mode the note is always open, so it can be clicked and typed in.
function setNote(text){
  // Inside a lesson: 💡 opens the note over the video (closed again for every clip).
  $('tipnote').textContent = text; $('tipnote').hidden = true; $('tipe').setAttribute('aria-pressed', 'false');
  $('tipe').style.visibility = text ? 'visible' : 'hidden';
  $('note').textContent = text; $('note').classList.toggle('off', !App.editing);
  $('tipbtn').setAttribute('aria-expanded', String(App.editing));
  $('tip').style.visibility = text || App.editing ? 'visible' : 'hidden';
}
function showLine(text, plain, ref){
  lineRef = ref || null; hidePop();
  const cens = capHidden && !plain && !App.editing && !!word;
  $('capbar').classList.toggle('cens', cens);
  if (cens) {
    $('capbar').innerHTML = `<span aria-hidden="true">${tapLine(text)}</span>`
      + '<button class="peek" aria-label="Show the subtitles" title="Show the subtitles"><svg><use href="#i-eye"/></svg></button>';
    return;
  }
  const ed = App.editing && !plain ? ' contenteditable="plaintext-only" spellcheck="false"' : '';
  $('capbar').innerHTML = plain
    ? `<span class="err">${esc(plain)}</span>`
    : App.editing ? `<span${ed}>${esc(text).replace(word.re, (m) => `<mark>${m}</mark>`)}</span>`
    : `<span>${tapLine(text)}</span>`;
}

/* ---------- Tap a word under the video: its Ukrainian, or why a grammar word is there ---------- */
// Each word file has its own small dictionary: gloss = {word: Ukrainian, or {"*": usual, "<words around it in a
// line>": for that line}}, together = {"phrasal verb or set phrase": Ukrainian} (a tap on any of its words takes the
// whole phrase). The lesson word itself (yellow) is always taken whole, with the word's Ukrainian.
const wbase = (t) => t.toLowerCase().replace(/'/g, '’').replace(/\s+/g, ' ').trim();
function findIn(text, phrases){              // → [[from, to, index]] where each phrase is in the text (whole words only)
  const out = [];
  phrases.forEach((w, k) => {
    const pat = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[’']/g, '[’\']').replace(/\s+/g, '\\s+');
    const re = new RegExp(`(^|[^\\w’'])(${pat})(?![\\w’'])`, 'gi');
    let m; while ((m = re.exec(text))) { const a = m.index + m[1].length; out.push([a, a + m[2].length, k]); }
  });
  return out;
}
function glossFor(w, line, at){
  const G = (word && (RU ? word.glossRu : word.gloss)) || {};
  let key = wbase(w).replace(/^’+|’+$/g, '');
  if (G[key] == null && G[key.replace(/’s$/, '')] != null) key = key.replace(/’s$/, '');
  const v = G[key];
  if (v == null || typeof v === 'string') return v || '';
  for (const [ctx, t] of Object.entries(v)) if (ctx !== '*' && findIn(line, [ctx]).some(([a, b]) => at >= a && at < b)) return t;
  return v['*'] || '';
}
let phraseN = 0;
// The caption words she tapped (inside a lesson, shown on the teacher's side only: the lesson sends them, Nov 27).
const tapped = new Set();
function tapLine(text){
  const n = text.length, mk = new Array(n).fill(false), gp = new Array(n).fill(0), gtag = {};
  text.replace(word.re, (m, ...r) => { const a = r[r.length - 2]; for (let c = a; c < a + m.length; c++) mk[c] = true; return m; });
  const tk = Object.keys(word.together || {});
  findIn(text, tk).forEach(([a, b, k]) => {
    for (let c = a; c < b; c++) if (mk[c] || gp[c]) return;   // never inside the yellow word or another phrase
    const g = ++phraseN; for (let c = a; c < b; c++) gp[c] = g;
    gtag[g] = tagOf(tk[k]);   // a slang / hard phrase gets one dot, at its end
  });
  const re = /[A-Za-z0-9’']+|[^A-Za-z0-9’']+/g;
  let h = '', open = false, og = 0, m;
  while ((m = re.exec(text))) {
    const a = m.index, t = m[0], g = gp[a];
    if (og && g !== og) { h += '</span>'; og = 0; }
    if (mk[a] !== open) { h += open ? '</mark>' : '<mark>'; open = mk[a]; }
    if (g && g !== og) { h += `<span class="ph${tagAttr(gtag[g])}">`; og = g; }
    // A word on its own (not the yellow word, not inside a phrase) can carry a dot too.
    const tw = !g && !mk[a] && /[A-Za-z]/.test(t) ? tagAttr(tagOf(t)) : '';
    h += /[A-Za-z0-9]/.test(t) ? `<span class="tw${tapped.has(text + '|' + a) ? ' tapd' : ''}${tw}" data-o="${a}">${esc(t)}</span>` : esc(t);
  }
  return h + (og ? '</span>' : '') + (open ? '</mark>' : '');
}
function tapGloss(el){
  const mk = el.closest('mark');
  const wt = RU ? word.ru : word.ua;
  // A yellow form with a meaning of its own ("that’s" among this · these): hlUa has its Ukrainian.
  const own = mk && !RU && (word.hlUa || {})[wbase(mk.textContent)];
  if (mk) return own || wt ? {en: mk.textContent, ua: own || wt, box: mk} : null;
  const ph = el.closest('.ph');
  if (ph) {
    const k = Object.keys(word.together || {}).find((x) => wbase(x) === wbase(ph.textContent));
    const tt = RU ? (word.togetherRu || {})[k] : word.together[k];
    if (k && tt) return {en: ph.textContent, ua: tt, box: ph};
  }
  const cap = el.closest('#capbar > span'), r = document.createRange();
  r.selectNodeContents(cap); r.setEndBefore(el);
  const ua = glossFor(el.textContent, cap.textContent, r.toString().length);
  return ua ? {en: el.textContent, ua, box: el} : null;
}
// Hidden subtitles: show (or blur again) the caption that belongs to this moment (with context, the line being said).
function redrawLine(){
  const l = range && range.lines && started && !ended ? shown : null;
  if (l) showLine(l[2], null, l); else if (clip()) showLine(lineOf(clip()));
}
function showCaption(){
  if (!capHidden) return;
  capHidden = false; drawCC(); redrawLine();
}
// The button shows what is on the screen now: a caption tapped open shows CC on, so one press hides it again
// (Nov 24: it used to stay "off", and the first press only switched CC back on with nothing to see).
function drawCC(){
  const off = capHidden && !App.editing;
  $('cc').setAttribute('aria-pressed', String(off));
  $('ccicon').setAttribute('href', off ? '#i-ccoff' : '#i-cc');
  const t = off ? 'Show subtitles' : 'Hide subtitles';
  $('cc').setAttribute('aria-label', t); $('cc').title = t;
}
function setSubs(off){
  subsOff = off; capHidden = off && !App.editing; drawCC(); if (clip()) redrawLine();
}
$('cc').onclick = () => { setSubs(App.editing ? !subsOff : !capHidden); saveSubs(); };
// CC changed in another clip page (another screen of the lesson, already loaded): this one follows.
addEventListener('storage', (e) => { if (e.key === SUBS && (e.newValue === '1') !== subsOff) setSubs(e.newValue === '1'); });
// The lesson moved on to another screen: a clip left playing here stops.
addEventListener('message', (e) => {
  const d = e.data; if (!d) return;
  if (d.clipsPause) App.pause();
  if (d.clipsCmd) { remote = true; try { lessonCmd(d.clipsCmd); } finally { remote = false; } }
  if (d.clipsWord && typeof d.clipsWord.slug === 'string') takeWord(d.clipsWord.slug, d.clipsWord.data);
});
// A word saved in edit mode somewhere else (Dec 16, his wish: a clip he deleted or hid stayed on her page until a
// reload): from the lesson (his save, sent to her page live) or from another tab of this site. The clips on show take it
// at once and stay on the clip that was on (unless it is gone: then the one in its place). Not while editing here.
try { new BroadcastChannel('rv-words').onmessage = (e) => { (Array.isArray(e.data) ? e.data : []).forEach((x) => x && takeWord(x.slug, x.data)); }; } catch (e) {}
function takeWord(slug, data){
  if (!slug || !data || typeof data !== 'object' || !Array.isArray(data.clips) || App.editing) return;
  const src = JSON.stringify(data), old = WORDS[slug];
  if (old && old.src === src) return;   // the same copy again (it can come two ways)
  const nw = norm(JSON.parse(src), slug); nw.src = src;
  WORDS[slug] = nw;
  if (App.onTake) App.onTake(slug, nw);   // edit mode's "as last saved" copy of it follows (edit.js)
  // The word on show wasn't in the library yet when this page opened ("isn't in the library yet"): it shows now.
  if (!old && cur === slug && !word) { pick(slug, false); tellLesson('time'); return; }
  if (!old || word !== old) return;
  const was = clip();
  word = nw;
  const L = list(), i = was ? L.findIndex((c) => c.v === was.v && Math.abs(c.s - was.s) < 1) : -1;
  renderCard(); renderChips(); sizeCaption();
  if (i >= 0) { clipN = i; loadSong(clip()); App.refresh(); }
  else { clipN = Math.min(clipN, Math.max(0, L.length - 1)); resetContext(); showClip(false); }
  tellLesson('time');
}
// Inside a lesson: what she does here (another clip, ▶ / ❚❚) goes to the lesson page, so the teacher sees it and his
// 👀 Follow follows it; the lesson page moves this page the same way: {k, playing, flash} (Nov 24, his wish).
// Every message also says where the clip is: t = the second in the video, run = it is really playing (not loading),
// rate = the speed, v = the video; while it plays, a 'time' message every 2 s (Dec 8: his clip goes to her second).
let remote = false;
const running = () => started && !ended && ready() && P().getPlayerState() === YT.PlayerState.PLAYING;
function curT(){
  if (!started || !ready() || !range) return null;
  if (ended) return range.to;
  return performance.now() - tFromAt < 500 ? tFrom : P().getCurrentTime();
}
function tellLesson(kind, more){
  if (!EMBED || parent === window || remote) return;
  const c = clip();
  try {
    // (s = where the clip starts: with v it finds the same clip on his page even when the two list them differently.)
    parent.postMessage({clipsEv: kind, k: clipN, n: list().length, playing: isPlaying(), ctx: longerMode, held: contextHeld,
      t: curT(), run: running(), rate, v: c ? c.v : '', s: c ? c.s : null, ...more}, '*');
  } catch (e) {}
  if (kind !== 'word') timeSent = performance.now();
}
let seekT = 0;
const tellSeek = () => { clearTimeout(seekT); seekT = setTimeout(() => tellLesson('seek'), 200); };
function flashCtl(what){
  const el = /^rate:/.test(what) ? $('speed').querySelector(`[data-r="${what.slice(5)}"]`)
    : $({play: 'pp', pause: 'pp', next: 'snext', prev: 'sprev', ctx: 'longer'}[what] || 'pp');
  if (!el || !el.animate) return;
  el.animate([{boxShadow: '0 0 0 0 rgb(30 142 78 / 0)'}, {boxShadow: '0 0 0 7px rgb(30 142 78 / .85)', offset: .25},
    {boxShadow: '0 0 0 0 rgb(30 142 78 / 0)'}], {duration: 1500});
}
// His side: each change her clips make here remembers when it came and what was there before, so a press of his that
// crossed hers on the way (both pressed With context, ▶ or the next clip at the same moment) counts from what he saw,
// not a second time (Dec 8, his words: "the button is clicked twice").
const RACE = 900, rx = {};
function remoteSet(what, was){
  const now = performance.now();
  if (!rx[what] || now - rx[what].at > RACE) rx[what] = {at: now, was}; else rx[what].at = now;
}
const raced = (what) => !!rx[what] && performance.now() - rx[what].at < RACE;
// Her second now (with 👀 Follow), from what she last said: where it was, and how long ago (tAt, this browser's clock).
function herT(c){
  if (typeof c.t !== 'number') return null;
  return c.t + (c.run ? Math.max(0, Date.now() - (c.tAt || Date.now())) / 1000 * (c.rate || rate) : 0);
}
// Where to start his clip so it is where hers is: nothing (= from its start) when she is at the start or the clip differs.
function atOf(c){
  const cl = clip(), t = herT(c);
  if (t == null || !cl || (c.v && c.v !== cl.v)) return undefined;
  const r = rangeOf(cl, longerMode);
  return t <= r.from + 0.3 ? undefined : Math.min(t + (c.run ? 0.3 : 0), r.to - 0.6);
}
// Her second, while both play: his clip jumps only when it is more than 0.8 s off (a jump makes a video wait a moment),
// and never just after his clip started loading (it is corrected at her next message). Both paused: her very frame.
// His own pause stays: her messages only move his clip, they don't start it (her presses do, above).
function syncTime(c){
  const cl = clip(), t0 = herT(c);
  if (t0 == null || !cl || !range || !ready() || (c.v && c.v !== cl.v) || performance.now() - loadedAt < 700) return;
  const now = curT();
  if (c.run) {
    const t = t0 + 0.2;
    if (!running() || t >= range.to - 0.3 || Math.abs(now - t) < 0.8) return;
    jumped(t); shown = null; P().seekTo(t, true); drawTimeline(t);
  } else if (c.end) {
    // Hers has ended: his ends by itself, unless it is far behind.
    if (isPlaying() && now < range.to - 1.5) { jumped(range.to - 0.3); P().seekTo(range.to - 0.3, true); }
  } else if (!c.playing && !isPlaying()) {
    const t = Math.min(Math.max(t0, range.from), range.to - 0.1);
    if (!started) { if (t > range.from + 0.3) { warm(S(), cl, t); drawTimeline(t); } return; }
    if (Math.abs(now - t) < 0.15) return;
    ended = false; jumped(t); shown = null; P().seekTo(t, true); drawTimeline(t); setCover();
  }
}
// Her clip on this page: the one with her video and start (Dec 16: for a moment after a save, or on an older page, the two
// pages can list a word's clips differently, and her clip's place then pointed at another clip here), else her place.
function herClip(c){
  const L = list();
  if (c.v) {
    const same = L.map((x, i) => (x.v === c.v ? i : -1)).filter((i) => i >= 0);
    const at = typeof c.s === 'number' ? same.find((i) => Math.abs(L[i].s - c.s) < 0.6) : undefined;
    if (at !== undefined) return at;
    if (same.length && !same.includes(c.k)) return same[0];
  }
  return c.k >= 0 && c.k < L.length ? c.k : -1;
}
function lessonCmd(c){
  // In edit mode her clips never move his (Dec 16): his clip stays where he is editing; her presses only light up.
  if (App.editing) {
    if (Array.isArray(c.marks) && c.marks.length) c.marks.forEach((m) => { if (m && m.ln != null) tapped.add(m.ln + '|' + m.o); });
    if (c.flash) flashCtl(c.flash);
    return;
  }
  const ctx = typeof c.ctx === 'boolean';
  // Her "With context" (Nov 27, his wish): his clips take it too; with 👀 Follow her press plays his clip again that way.
  // His clip takes the new range at once (Dec 16: a clip paused mid-way went on the old way, and with Follow it was
  // pulled back and forth between the two).
  if (ctx && (c.ctx !== longerMode || (c.ctx && !!c.held !== contextHeld))) {
    remoteSet('ctx', longerMode); contextHeld = c.ctx && !!c.held; setMode(c.ctx);
    const cl = clip();
    if (cl) { range = rangeOf(cl, longerMode); shown = null; drawTimeline(curT() ?? range.from); }
  }
  if (Array.isArray(c.marks) && c.marks.length) {
    c.marks.forEach((m) => { if (m && m.ln != null) tapped.add(m.ln + '|' + m.o); });
    if (clip() && !$('capbar').querySelector('[contenteditable]')) redrawLine();
  }
  if (typeof c.rate === 'number' && c.rate !== rate) setRate(c.rate);
  const k = typeof c.k === 'number' ? herClip(c) : -1;
  if (k >= 0 && k !== clipN) {
    remoteSet('clip', clipN); remoteSet('play', isPlaying());
    clipN = k; if (!ctx) resetContext();
    const cl = clip(), at = c.playing ? atOf(c) : undefined;
    showClip(!!c.playing, at);
    if (!c.playing && cl) syncTime(c);
  } else if (c.replay) { remoteSet('play', isPlaying()); rx.replay = {at: performance.now()}; playClip(); }
  else if (c.playing === true && !isPlaying()) {
    remoteSet('play', false);
    const at = atOf(c);
    if (started && !ended && ready()) {
      intent = true; P().playVideo(); setCover();
      if (at != null && Math.abs(curT() - at) > 0.5) { jumped(at); shown = null; P().seekTo(at, true); }
    } else playClip(at);
  } else if (c.playing === false) { if (isPlaying()) remoteSet('play', true); App.pause(); syncTime(c); }
  else syncTime(c);
  if (c.flash) flashCtl(c.flash);
}
function hidePop(){ const p = $('pop'); if (p) p.hidden = true; document.querySelectorAll('#capbar .on').forEach((x) => x.classList.remove('on')); }
function showPop(el){
  const g = tapGloss(el);
  hidePop();
  // Inside a lesson the tapped word goes to the lesson page: the teacher sees a small mark on it (Nov 27, his wish).
  const cap = el.closest('#capbar > span');
  if (cap && el.dataset.o != null) tellLesson('word', {w: el.textContent, ln: cap.textContent, o: +el.dataset.o, ws: word && word.slug});
  if (!g) return;
  const p = $('pop'), r = el.getBoundingClientRect(), why = g.ua.length > 32;
  // A short translation sits beside the word; a longer explanation (why a grammar word is there) goes under it.
  const kind = g.box.dataset.tag;   // slang / rude / hard: said under the translation
  p.innerHTML = `<b>${esc(g.en)}</b><span class="${why ? 'why' : 'pua'}">${esc(g.ua)}</span>`
    + (TAG_SAY[kind] ? `<span class="tagl tg-${kind}">${TAG_SAY[kind]}</span>` : '');
  p.classList.toggle('long', why); p.hidden = false;
  const half = p.offsetWidth / 2 + 8;
  p.style.left = `${Math.min(innerWidth - half, Math.max(half, r.left + r.width / 2))}px`;
  // Over the word, or under it when there is no room over it (Dec 16: a long one went off the top of a low screen).
  const below = r.top - 8 - p.offsetHeight < 4 && innerHeight - r.bottom > r.top;
  p.classList.toggle('below', below);
  p.style.top = `${below ? r.bottom + 8 : r.top - 8}px`;
  g.box.classList.add('on');
}
// The bubble is solid: a click (or selecting its text) inside it keeps it open; tapping the same word again closes it.
document.addEventListener('click', (e) => {
  if (e.target.closest('#pop')) return;
  if (capHidden && e.target.closest('#capbar')) { showCaption(); return; }
  const w = !App.editing && e.target.closest('#capbar .tw');
  if (w) { if (w.classList.contains('on') || w.closest('#capbar .on')) hidePop(); else showPop(w); return; }
  hidePop();
});
addEventListener('scroll', hidePop, {passive: true});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hidePop();
  if (e.key === 'Enter' && capHidden && e.target.closest && e.target.closest('#capbar')) showCaption();
});
// Edit mode: what is typed in the caption bar goes to the line that is shown there.
// (With his own context range the lines shown are copies: `src` is the line itself. Dec 16: a line around it went into
// the clip's own line.)
App.setShownLine = (text) => {
  const c = clip(); if (!c) return;
  const ref = lineRef && (lineRef.src || lineRef);
  if (ref && (c.around || []).includes(ref)) ref[2] = text; else c.line = text;
};
const capFocus = () => $('capbar').contains(document.activeElement);
// The caption bar keeps the height of this word's longest line, so nothing below it moves from clip to clip. Only the
// clips this page shows count (Dec 16: hidden clips and the ones a lesson leaves out made the bar, and so the video,
// lose room for lines nobody sees); in edit mode that is all of them.
function sizeCaption(){
  if (!word) return;
  const bar = $('capbar'), probe = bar.cloneNode(false);
  probe.removeAttribute('id');
  probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;top:0;width:${bar.clientWidth}px;min-height:0`;
  document.body.appendChild(probe);
  let h = 0;
  for (const c of list()) for (const t of [c.line || '', ...(c.around || []).map((l) => l[2]), ...(c.near || []).map((l) => l[2])]) {
    probe.innerHTML = `<span>${esc(t).replace(word.re, (m) => `<mark>${m}</mark>`)}</span>`;
    h = Math.max(h, probe.getBoundingClientRect().height);
  }
  probe.remove(); bar.style.minHeight = `${Math.ceil(h)}px`;
  fitEmbed();
}
App.sizeCaption = sizeCaption;
/* ---------- Song clips: the words come live from lrclib.net, like the song pages (lyrics never go in the repo) ---------- */
// A clip from a song has song = {lrclib: <lrclib.net id>, shift: <seconds the video is later than the lyrics>} and the
// line "♪". When it is shown, its sung lines are loaded and kept on the clip in this page only (c.sung, never saved);
// the caption bar then follows the line being sung, and every word taps like any other (the word file's gloss).
// Edit mode shows "♪", so nothing typed there can put lyrics in the file.
const lyricsCache = new Map();
function lyricsOf(id){
  if (!lyricsCache.has(id)) {
    lyricsCache.set(id, fetch(`https://lrclib.net/api/get/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const ls = ((d && d.syncedLyrics) || '').split('\n').map((l) => {
        const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
        return m ? [+m[1] * 60 + +m[2], 0, m[3].replace(/'/g, '’')] : null;
      }).filter(Boolean);
      ls.forEach((l, n) => { l[1] = ls[n + 1] ? ls[n + 1][0] : l[0] + 5; });
      return ls.filter((l) => l[2].trim());
    }).catch(() => []));
  }
  return lyricsCache.get(id);
}
function loadSong(c){
  if (!c || !c.song || c.allSung || c.songLoading) return;
  c.songLoading = true;
  lyricsOf(c.song.lrclib).then((ls) => {
    const sh = +c.song.shift || 0;
    c.allSung = ls.map((l) => [l[0] + sh, l[1] + sh, l[2]]);
    c.sung = c.allSung.filter((l) => l[1] > c.s + 0.2 && l[0] < c.e - 0.2);
    c.near = c.allSung.filter((l) => l[1] > c.s - LONGER_BEFORE + 0.2 && l[0] < c.e + LONGER_AFTER - 0.2);   // with context too: the caption bar fits them all
    c.songLoading = false;
    if (word && word.clips.includes(c)) sizeCaption();
    if (clip() === c && !started) App.refresh();
  });
}
// The line a clip shows when it isn't playing: its own, or for a song the sung line with the word in it.
function lineOf(c){
  if (!c.sung || !c.sung.length || App.editing) return c.line;
  return (c.sung.find((l) => l[2].search(word.re) >= 0) || c.sung[0])[2];
}
// What a play covers: just the line, or with context the lines around it too.
// "With context" plays from … to …: the clip's own `ctx: [start, end]` when he set it in edit mode (Nov 24: "how long
// the with context clip is, to adjust it a little bit"), else the lines around it, else 6 s before and 4 s after.
function ctxOf(c){
  if (Array.isArray(c.ctx) && c.ctx.length === 2 && c.ctx[0] < c.ctx[1]) return [Math.min(c.ctx[0], c.s), Math.max(c.ctx[1], c.e)];
  const around = c.around || [];
  if (around.length && !c.song) {
    const lines = [...around.filter((l) => l[0] < c.s), [c.s, c.e], ...around.filter((l) => l[0] > c.s)];
    return [lines[0][0], lines[lines.length - 1][1]];
  }
  return [Math.max(0, c.s - LONGER_BEFORE), c.e + LONGER_AFTER];
}
App.ctxOf = ctxOf;
function rangeOf(c, longer){
  const own = longer && Array.isArray(c.ctx) && c.ctx.length === 2 && c.ctx[0] < c.ctx[1];
  if (own) {
    // His own range: exactly from his start to his end. The caption follows the lines inside it (the first and last
    // stretch to its edges, so a line always shows).
    const [from, to] = ctxOf(c);   // never shorter than the clip itself
    const src = c.sung && c.sung.length && !App.editing ? c.allSung
      : [...(c.around || []).filter((l) => l[0] < c.s), [c.s, c.e, c.line], ...(c.around || []).filter((l) => l[0] > c.s)];
    // (copies, so the edges can stretch; each keeps its own line as `src`, where edit mode's typing goes)
    const lines = src.filter((l) => l[1] > from + 0.05 && l[0] < to - 0.05).map((l) => Object.assign([l[0], l[1], l[2]], {src: l}));
    if (lines.length) { lines[0][0] = Math.min(lines[0][0], from); lines[lines.length - 1][1] = Math.max(lines[lines.length - 1][1], to); }
    return {from: Math.max(0, from), to, lines: lines.length > 1 ? lines : null, c, longer};
  }
  if (c.sung && c.sung.length && !App.editing) {
    const from = longer ? c.s - LONGER_BEFORE : c.s, to = longer ? c.e + LONGER_AFTER : c.e;
    const lines = c.allSung.filter((l) => l[1] > from + 0.2 && l[0] < to - 0.2).map((l) => [Math.max(l[0], from), l[1], l[2]]);
    return {from: Math.max(0, from - EXACT_BEFORE), to: to + 0.1, lines: lines.length ? lines : null, c, longer};
  }
  const around = c.around || [], exact = !Number.isInteger(c.s) || !Number.isInteger(c.e);
  const before = around.filter((l) => l[0] < c.s), after = around.filter((l) => l[0] > c.s);
  if (longer && around.length) {
    const lines = [...before, [c.s, c.e, c.line], ...after];
    return {from: Math.max(0, lines[0][0] - EXACT_BEFORE), to: lines[lines.length - 1][1] + 0.1, lines, c, longer};
  }
  if (longer) return {from: Math.max(0, c.s - LONGER_BEFORE), to: c.e + LONGER_AFTER, lines: null, c, longer};
  let to = c.e + (exact ? EXACT_AFTER : PAD_AFTER);
  // Stop before the next line starts, unless the clip's end was set past it on purpose (edit mode).
  if (after.length && c.e <= after[0][0]) to = Math.min(to, after[0][0]);
  return {from: Math.max(0, c.s - (exact ? EXACT_BEFORE : PAD_BEFORE)), to: Math.max(to, c.s + 0.3), lines: null, c, longer};
}
// Where a clip loads ahead from (Dec 16, his choice; her trail: the clip itself started in 0.1 s, With context after
// about 1 s and up to 2.3 s, because only the clip's own line was loaded): the earlier of its own start and its
// context's, so ▶ and With context both find the video already loaded.
const loadFrom = (c) => Math.min(rangeOf(c, false).from, rangeOf(c, true).from);

/* ---------- two YouTube players ---------- */
// Two players on top of each other: the one you see, and a hidden one that already loads the next clip, so
// "Next clip" starts at once. A clip is "warmed": loaded muted and stopped on its first frame.
const slots = [{el: 'yt0'}, {el: 'yt1'}];
let act = 0;
const S = () => slots[act];
const P = () => slots[act].p;
const ready = () => !!slots[act].ready;
// `loaded`: the slot's video has really started once, so jumping in it is safe. While a video is still loading,
// YouTube ignores a jump and may start from 0:00, so then the clip is loaded again at the right second instead.
function warm(s, c, from){
  s.jumpTo = null;
  if (!s.ready) { s.pending = {c, from}; return; }
  if (s.vid === c.v) {
    if (!s.loaded) s.warmFrom = from;
    else if (s !== S() || !started) s.p.seekTo(from, true);
    return;
  }
  s.vid = c.v; s.loaded = false; s.warming = true; s.warmFrom = from; s.frac = 0;
  s.p.mute(); s.p.loadVideoById({videoId: c.v, startSeconds: from});
}
// Play the clip from its start (or from `at`). If its video is already loaded, it just jumps there: no reload.
function playClip(at){
  const c = clip(), s = S();
  if (!c) return;
  s.jumpTo = null;
  range = rangeOf(c, longerMode); shown = null;
  // The players are still loading: the press counts, the clip starts the moment they are ready (the cover says so).
  if (!s.ready) { wantPlay = {at}; setCover(); return; }
  started = true; ended = false; intent = true; loadedAt = pressAt = performance.now(); waitSent = false;
  stallSince = 0; nudges = 0;   // a stall of the clip before is not this one's
  showLine(lineOf(c));
  const from = at ?? range.from;
  jumped(from);
  const warming = s.warming;
  s.warming = false; if (MUTE || App.silent) s.p.mute(); else s.p.unMute();
  try { s.p.setVolume(vol); } catch (e) {}
  if (s.vid === c.v && s.loaded) { s.p.seekTo(from, true); s.p.playVideo(); loadedAt -= 150; }
  // Still loading ahead (muted) from this very second: it just plays on, with sound, instead of loading again (Dec 8:
  // a press on ▶ while the clip was still loading started the load over, so she waited longer).
  else if (s.vid === c.v && warming && Math.abs(from - s.warmFrom) < 0.3) s.p.playVideo();
  // Still loading ahead from a little earlier (its context's start, Dec 16): it plays on from there without sound and
  // jumps to this second the moment it really plays (a jump while it loads can send YouTube back to 0:00).
  else if (s.vid === c.v && warming && from > s.warmFrom && from - s.warmFrom < 60) { s.jumpTo = from; s.p.mute(); s.p.playVideo(); }
  else { s.vid = c.v; s.loaded = false; s.frac = 0; s.p.loadVideoById({videoId: c.v, startSeconds: from}); }
  s.p.setPlaybackRate(rate);
  setCover();
}
App.playClip = playClip;
const isPlaying = () => started && !ended && intent;
// Stop: the clip on show, or a press still waiting for the players. A player that plays with no clip started stops too
// (Dec 16: the lesson's "pause" missed one that was left playing).
App.pause = () => {
  const had = !!wantPlay; wantPlay = null; waitSent = true;
  if (isPlaying()) { intent = false; P().pauseVideo(); setCover(); return; }
  if (had) setCover();
  if (ready() && !S().warming && P().getPlayerState() === YT.PlayerState.PLAYING) P().pauseVideo();
};
// Edit mode's 🔇: no sound while she edits (students always have sound).
App.silent = false;
App.setSilent = (on) => {
  App.silent = on;
  if (ready() && started) { if (on || MUTE) P().mute(); else P().unMute(); }
};
// Play/pause: a paused clip goes on from where it stopped; a finished one plays again.
// A press that comes just as the clip ends was meant as "pause": it stays stopped instead of starting over.
function toggle(){
  if (!range) return;
  // The players are still loading (Dec 16: a tap on ▶ then did nothing): the press counts and the clip starts as soon as
  // they are ready; a second press takes it back.
  if (!ready()) {
    if (!clip()) return;
    wantPlay = wantPlay ? null : {at: undefined};
    setCover(); tellLesson(wantPlay ? 'play' : 'pause');
    return;
  }
  // His press crossed hers on the way (his 👀 Follow): she just did what he meant, so it stays that way.
  if (raced('play') && rx.play.was !== isPlaying()) { setCover(); return; }
  if (isPlaying()) { intent = false; waitSent = true; P().pauseVideo(); }
  else if (started && !ended) { intent = true; P().playVideo(); }
  else if (!(ended && performance.now() - endedAt < 700)) playClip();
  setCover();
  tellLesson(isPlaying() ? 'play' : 'pause');
}
// Where the clip is. Right after a jump the player still says the second it was at before for a moment, so for half a
// second it is counted from the jump (Dec 16: quick ← ← lost a step, and ← just as a clip ended could end it).
function estT(playing){
  const dt = performance.now() - tFromAt;
  return dt < 500 ? tFrom + (playing ? dt / 1000 * rate : 0) : P().getCurrentTime();
}
// 1 second back or forward, inside the clip. A paused clip stays paused.
function seekBy(d){
  if (!ready() || !started || performance.now() - loadedAt < 400) return;
  const t = Math.min(range.to - 0.05, Math.max(range.from, estT(running()) + d));
  if (t < range.to - 0.1) ended = false;
  jumped(t); shown = null; P().seekTo(t, true); drawTimeline(t); setCover();
  flash(d < 0 ? 'flashl' : 'flashr');
  tellSeek();
}
function flash(id){
  const f = $(id); f.classList.add('on'); clearTimeout(f.t); f.t = setTimeout(() => f.classList.remove('on'), 350);
}
// A clip that should be playing but hangs (YouTube sometimes stalls after a jump, mostly with context): after 2.5 s it
// gets the nudge a ← → gives (a jump to where it is), and after two nudges it loads again from there. A video that has
// not started yet is given longer (6 s) and only asked to play, no jump (a jump while it loads can make YouTube start at
// 0:00), and it is loaded again only when nothing more has come in since the last look (Dec 16: on a slow line it is
// still on its way, and loading it again starts over).
let stallSince = 0, nudges = 0;
function nudge(t){
  const s = S(), c = range.c, from = Math.min(range.to - 0.2, Math.max(range.from, t || range.from));
  const frac = typeof s.p.getVideoLoadedFraction === 'function' ? +s.p.getVideoLoadedFraction() || 0 : -1;
  const coming = frac > (s.frac || 0); s.frac = frac;
  if (++nudges <= 2 || coming) { if (s.loaded) s.p.seekTo(from, true); s.p.playVideo(); }
  else { nudges = 0; s.vid = c.v; s.loaded = false; s.frac = 0; s.p.loadVideoById({videoId: c.v, startSeconds: from}); }
  s.p.setPlaybackRate(rate);
}
// The clip has ended: at its line's end, or at the end of the video itself (Dec 16: a clip set to stop after its video
// ends went round and round). It stops there, ↻ shows, and the lesson hears it.
function endClip(){
  P().pauseVideo(); ended = true; intent = false; endedAt = performance.now(); stallSince = 0; nudges = 0;
  // Listen first: the caption stays hidden at the end too; only a tap on it shows it (his rule, Nov 21).
  if (range.lines) { showLine(lineOf(range.c)); shown = null; }
  drawTimeline(range.to); setCover(); tellLesson('end');
}
// The video's own end counts only when no jump or start came in the last moment (the player can still say "ended"
// right after ↻).
const videoEnded = (st) => st === YT.PlayerState.ENDED && started && !ended && !!range && performance.now() - tFromAt > 700;
// One clock for everything: stop at the end, move the timeline, and with context follow the lines.
setInterval(() => {
  // Right after a load the player can still report the old clip's time for a moment: wait for the new one.
  if (!ready() || !range || !started || performance.now() - loadedAt < 300) return;
  const st = P().getPlayerState(), playing = st === YT.PlayerState.PLAYING, t = estT(playing);
  if (videoEnded(st)) { endClip(); return; }
  if (intent && !ended && !playing && !dragging) {
    const now = performance.now();
    if (!stallSince) stallSince = now;
    else if (now - stallSince > (S().loaded ? 2500 : 6000)) { stallSince = now; nudge(t); return; }
  } else { stallSince = 0; if (playing) nudges = 0; }
  // Safety net: if the video ever plays outside the clip (YouTube started it somewhere else), bring it back.
  if (playing && (t < range.from - 0.5 || t > range.to + 0.5)) { P().seekTo(range.from, true); return; }
  if (playing && t >= range.to - 0.06) { endClip(); return; }
  if (playing && EMBED && performance.now() - timeSent > 2000) tellLesson('time');
  if (!ended && !dragging) drawTimeline(t);
  if (range.lines && !ended && !capFocus()) {
    const l = range.lines.reduce((on, x) => (t >= x[0] - 0.1 ? x : on), range.lines[0]);
    if (l !== shown) { shown = l; showLine(l[2], null, l); }
  }
}, 50);
function drawTimeline(t){
  const r = range;
  if (!r) { $('tlfill').style.width = '0%'; $('tldot').style.left = '0%'; $('tlword').hidden = true; $('tltime').textContent = ''; return; }
  const len = r.to - r.from, f = Math.min(1, Math.max(0, (t - r.from) / len));
  $('tlfill').style.width = `${f * 100}%`; $('tldot').style.left = `${f * 100}%`;
  // The yellow part (the word's line) shows only with context, where it is a part of the whole.
  const ws = Math.max(0, (r.c.s - r.from) / len), we = Math.min(1, (r.c.e - r.from) / len);
  $('tlword').hidden = !r.longer;
  $('tlword').style.left = `${ws * 100}%`; $('tlword').style.width = `${Math.max(0, we - ws) * 100}%`;
  $('tltime').textContent = `${(f * len).toFixed(1)} / ${len.toFixed(1)} s`;
}
// ▶ before it starts or while paused, ❚❚ while playing, ↻ when it has ended. A press waiting for the players to load
// ('wait'): the big ▶ breathes softly and the small button shows ❚❚ (a second press takes it back).
function setCover(){
  const playing = isPlaying(), wait = !!wantPlay && !started, on = playing || wait, icon = on ? 'pause' : ended ? 'again' : 'play';
  $('cover').classList.toggle('playing', playing);
  $('cover').classList.toggle('dim', !playing && started);
  $('cover').classList.toggle('wait', wait);
  $('cover').setAttribute('aria-label', on ? 'Pause' : ended ? 'Play again' : 'Play');
  $('bigicon').setAttribute('href', `#i-${ended ? 'again' : 'play'}`);
  $('ppicon').setAttribute('href', `#i-${icon}`);
  $('pp').setAttribute('aria-label', on ? 'Pause' : ended ? 'Play again' : 'Play');
}
function setMode(longer){
  longerMode = longer; if (!longer) contextHeld = false;
  $('longer').setAttribute('aria-pressed', longer);
  $('longer').classList.toggle('held', longer && contextHeld);
  if (App.onMode) App.onMode();   // edit mode shows the context's Start / End while it is on
}
Object.defineProperty(App, 'longer', {get: () => longerMode});
// Another clip or word: "With context" goes off again, unless it was pressed and held.
function resetContext(){ if (longerMode && !contextHeld) setMode(false); }

// Volume (Nov 27, his wish): a small slider, kept in this browser for every clip page. iPhones and iPads let only their
// own buttons change the sound, so it isn't shown there.
const VOLK = 'clips-volume';
let vol = 100, volBefore = 100;
try { const v = localStorage.getItem(VOLK); if (v !== null && +v >= 0 && +v <= 100) vol = +v; } catch (e) {}
if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) document.body.classList.add('novol');
function applyVol(){ slots.forEach((s) => { if (s.ready && s.p && s.p.setVolume) try { s.p.setVolume(vol); } catch (e) {} }); }
function drawVol(){ $('vol').value = vol; $('volicon').setAttribute('href', vol ? '#i-vol' : '#i-volx'); }
function setVol(v){ vol = Math.max(0, Math.min(100, Math.round(v))); try { localStorage.setItem(VOLK, String(vol)); } catch (e) {} applyVol(); drawVol(); }
$('vol').oninput = () => { setVol(+$('vol').value); if (vol) volBefore = vol; };
$('volb').onclick = () => {
  if (matchMedia('(max-width:560px)').matches) { $('volw').classList.toggle('open'); return; }
  if (vol) { volBefore = vol; setVol(0); } else setVol(volBefore || 100);
};
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#volw')) $('volw').classList.remove('open'); });
addEventListener('storage', (e) => { if (e.key === VOLK && e.newValue !== null && +e.newValue !== vol) { vol = +e.newValue; applyVol(); drawVol(); } });
drawVol();

window.onYouTubeIframeAPIReady = () => {
  slots.forEach((s, i) => {
    s.p = new YT.Player(s.el, {
      width: '100%', height: '100%',
      playerVars: {controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, rel: 0, playsinline: 1, cc_load_policy: 0, modestbranding: 1},
      events: {
        onReady: () => {
          s.ready = true; s.p.getIframe().classList.toggle('on', i === act);
          try { s.p.setVolume(vol); } catch (e) {}
          if (s === S() && wantPlay) { const w = wantPlay; wantPlay = null; playClip(w.at); }
          else if (s.pending) { const q = s.pending; s.pending = null; warm(s, q.c, q.from); }
        },
        onStateChange: (e) => {
          // A clip being warmed stops on its first frame as soon as it starts.
          if (s.warming && e.data === YT.PlayerState.PLAYING) {
            s.warming = false; s.loaded = true; s.p.pauseVideo(); s.p.seekTo(s.warmFrom, true); return;
          }
          if (e.data === YT.PlayerState.PLAYING) s.loaded = true;
          // ▶ came while it was loading ahead from the context's start: now it plays, so it can jump to the clip, with sound
          if (e.data === YT.PlayerState.PLAYING && s.jumpTo != null) {
            const t = s.jumpTo; s.jumpTo = null;
            if (s === S() && started && !ended) { jumped(t); s.p.seekTo(t, true); if (!(MUTE || App.silent)) s.p.unMute(); }
          }
          if (s !== S()) return;
          // The video itself has ended (the clip was set to stop after it): the clip ends there.
          if (videoEnded(e.data)) { endClip(); return; }
          // It started although you pressed pause while it was loading: pause it now.
          if (e.data === YT.PlayerState.PLAYING && !isPlaying()) s.p.pauseVideo();
          // It really plays now: the lesson page hears where (and, after ▶, how long it took to start).
          else if (e.data === YT.PlayerState.PLAYING && started) {
            if (!waitSent) { waitSent = true; tellLesson('started', {w: Math.round(performance.now() - pressAt)}); }
            else if (performance.now() - timeSent > 400) tellLesson('time');
          }
          // Paused: once the player says where it stopped (a moment later), that exact second goes too.
          else if (e.data === YT.PlayerState.PAUSED && started && !ended) setTimeout(() => { if (!isPlaying() && started && !ended) tellLesson('time'); }, 350);
          setCover();
          if (e.data === YT.PlayerState.PLAYING && s.p.getPlaybackRate() !== rate) s.p.setPlaybackRate(rate);
        },
        onError: () => {
          if (s !== S()) { s.vid = null; s.warming = false; return; }
          // The clip on show didn't load (gone, private, not allowed outside YouTube): nothing waits for it or tries
          // again by itself (Dec 16: it showed as playing over YouTube's error and was loaded again every few seconds);
          // the cover stays dark with ▶, and a press tries once more.
          s.vid = null; s.warming = false; s.loaded = false; s.frac = 0;
          const was = started || !!wantPlay;
          wantPlay = null; stallSince = 0; nudges = 0; started = false; ended = false; intent = false;
          setCover(); if (range) drawTimeline(range.from);
          showLine('', 'This clip didn’t load. Try the next one →');
          if (was) tellLesson('time');
        }
      }
    });
  });
};

/* ---------- controls ---------- */
// Tap the video = play/pause, at once. Double-tap the left or right half = 1 s back or forward (more taps = more
// seconds): the second tap undoes the first tap's play/pause, then moves.
let lastTap = 0, seeking = 0, tapWas = null;
$('cover').onclick = (e) => {
  const now = performance.now(), box = $('cover').getBoundingClientRect();
  const dir = e.clientX - box.left < box.width / 2 ? -1 : 1;
  if (started && (now - seeking < 500 || now - lastTap < 300)) {
    if (tapWas === 'playing') { intent = true; P().playVideo(); } else if (tapWas === 'paused') { intent = false; P().pauseVideo(); }
    tapWas = null; lastTap = 0; seeking = now; seekBy(dir * STEP); return;
  }
  // (While the players load, a quick second tap is part of a double tap: it doesn't take the press back.)
  if (!started && wantPlay && now - lastTap < 300) return;
  lastTap = now;
  tapWas = isPlaying() ? 'playing' : started && !ended ? 'paused' : null;
  toggle();
};
$('pp').onclick = () => toggle();
// The timeline: tap or drag to move; letting go plays from there.
const pointT = (e) => {
  const box = $('tl').getBoundingClientRect();
  return range.from + Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (range.to - range.from);
};
// (Before the players are ready a press on it counts too: the clip starts from there once they are.)
$('tlhit').onpointerdown = (e) => {
  if (!range || !clip()) return;
  dragging = true; $('tlhit').setPointerCapture(e.pointerId); drawTimeline(pointT(e));
};
$('tlhit').onpointermove = (e) => { if (dragging) drawTimeline(pointT(e)); };
$('tlhit').onpointerup = (e) => {
  if (!dragging) return;
  dragging = false; const t = pointT(e);
  if (!started) { playClip(t); tellLesson('play'); return; }
  ended = false; intent = true; shown = null; drawTimeline(t); jumped(t);
  P().seekTo(t, true); P().playVideo(); setCover(); tellLesson('play');
};
$('tlhit').onpointercancel = () => { dragging = false; };
// "With context": a tap turns it on or off for this clip and plays the clip again the new way. Press and hold: it
// stays on for the next clips too (a small dot on the button) until it is tapped off.
let holdT = 0, held = false;
const stopHold = () => clearTimeout(holdT);
$('longer').onpointerdown = (e) => {
  if (e.button) return;
  held = false; stopHold();
  holdT = setTimeout(() => {
    held = true; contextHeld = true;
    if (longerMode) setMode(true); else { setMode(true); playClip(); }
    tellLesson('ctx');
  }, 550);
};
$('longer').onpointerup = stopHold;
$('longer').onpointerleave = stopHold;
$('longer').onpointercancel = stopHold;
$('longer').oncontextmenu = (e) => e.preventDefault();
$('longer').onclick = () => {
  if (held) { held = false; return; }
  // Her press just switched it the way he meant (his press crossed hers): it stays; the clip plays that way once.
  if (raced('ctx') && rx.ctx.was !== longerMode) { if (!raced('replay')) playClip(); return; }
  contextHeld = false; setMode(!longerMode); playClip(); tellLesson('ctx');
};
// Another clip, counted from the clip he saw when her move crossed his press (it doesn't go two clips on).
const baseClip = () => (raced('clip') ? rx.clip.was : clipN);
const step = (d) => {
  const n = list().length; if (!n) return;
  const k = (baseClip() + d + n) % n; if (k === clipN && raced('clip')) return;
  clipN = k; resetContext(); showClip(true);
};
$('next').onclick = () => { step(1); tellLesson('next'); };
$('prev').onclick = () => { step(-1); tellLesson('prev'); };
// The arrows beside the video and the dots (inside a lesson) go to a clip without going round.
const goClip = (k) => { const n = list().length; if (k < 0 || k >= n || k === clipN) return; clipN = k; resetContext(); showClip(true); };
$('snext').onclick = () => { goClip(baseClip() + 1); tellLesson('next'); };
$('sprev').onclick = () => { goClip(baseClip() - 1); tellLesson('prev'); };
// (A tap on the dot of the clip that is on changes nothing, so the lesson hears nothing: Dec 16, it said "prev".)
$('cdots').onclick = (e) => { const d = e.target.closest('[data-k]'); if (d) { const k = clipN; goClip(+d.dataset.k); if (clipN !== k) tellLesson(clipN > k ? 'next' : 'prev'); } };
function setRate(r){
  const b = $('speed').querySelector(`[data-r="${r}"]`); if (!b) return;
  rate = r;
  $('speed').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  if (ready()) P().setPlaybackRate(rate);
}
$('speed').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  setRate(+b.dataset.r); tellLesson('rate');
};
$('about').onclick = () => {
  $('credits').hidden = !$('credits').hidden; $('about').setAttribute('aria-expanded', !$('credits').hidden);
};
$('tipe').onclick = () => {
  const open = $('tipnote').hidden && !!$('tipnote').textContent;
  $('tipnote').hidden = !open; $('tipe').setAttribute('aria-pressed', String(open));
};
$('tipnote').onclick = () => { $('tipnote').hidden = true; $('tipe').setAttribute('aria-pressed', 'false'); };
$('tipbtn').onclick = () => {
  const open = $('note').classList.toggle('off') === false;
  $('tipbtn').setAttribute('aria-expanded', open);
};
// Back to the lesson: this tab was opened from the lesson page, so closing it shows the lesson again.
$('back').onclick = () => { window.close(); setTimeout(() => history.back(), 300); };

/* ---------- search ---------- */
let hits = [];
function suggest(){
  const q = $('q').value.trim().toLowerCase();
  if (!q) { $('sugg').hidden = true; return; }
  hits = INDEX.filter((x) => `${x.en} ${x.ua || ''}`.toLowerCase().includes(q)).slice(0, 8);
  let html = hits.map((x, i) => `<li><button data-i="${i}">${esc(x.pic || '')} <b>${esc(x.en)}</b> <span>${esc(x.ua || '')}</span></button></li>`).join('');
  if (App.editing && !INDEX.some((x) => x.en.toLowerCase() === q)) html += `<li><button data-new>➕ New word “${esc($('q').value.trim())}”</button></li>`;
  if (!html) html = '<li class="none">Not in the library yet</li>';
  $('sugg').innerHTML = html; $('sugg').hidden = false;
}
function choose(i){
  const x = hits[i]; if (!x) return;
  $('q').value = ''; $('sugg').hidden = true; $('q').blur();
  pick(x.slug, true);
}
$('q').oninput = suggest;
$('q').onfocus = suggest;
$('q').onkeydown = (e) => {
  if (e.key === 'Enter') { e.preventDefault(); if (hits.length) choose(0); else if (App.editing && App.newWord) App.newWord($('q').value.trim()); }
  if (e.key === 'Escape') { $('q').value = ''; $('sugg').hidden = true; $('q').blur(); }
};
$('sugg').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-new')) { const t = $('q').value.trim(); $('q').value = ''; $('sugg').hidden = true; App.newWord(t); }
  else choose(+b.dataset.i);
};
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.search')) $('sugg').hidden = true; });

/* ---------- keys and edit mode ---------- */
// Keys work wherever the focus is (except while typing): Space = play/pause (never "clicks" the last button),
// ← → = 1 second. The volume slider isn't typing (Dec 16: after it was dragged, Space did nothing and ← → changed the
// volume); ↑ ↓ still change it.
const typing = (e) => e.target.closest && e.target.closest('input:not([type="range"]), textarea, select, [contenteditable]');
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
  if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!e.repeat) toggle(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); seekBy(-STEP); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); seekBy(STEP); }
}, true);
document.addEventListener('keyup', (e) => { if (!typing(e) && (e.code === 'Space' || e.key === ' ')) e.preventDefault(); }, true);
// A mouse click or tap doesn't leave the button focused (no ring around it afterwards).
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
// 5 quick taps in the top-left corner: edit mode on or off.
let corner = [];
$('corner').onclick = () => {
  const now = Date.now(); corner = corner.filter((t) => now - t < 3000); corner.push(now);
  if (corner.length < 5) return;
  corner = [];
  // Leaving goes through the same question as ✕ when something isn't saved (Dec 16: the corner left without asking).
  if (App.toggleEdit) { if (App.editing && App.leaveEdit) App.leaveEdit(); else App.toggleEdit(); return; }
  const s = document.createElement('script'); s.src = 'edit.js?v=11'; s.onload = () => App.toggleEdit(); document.head.appendChild(s);
};
let resizeT = null;
window.addEventListener('resize', () => { hidePop(); clearTimeout(resizeT); resizeT = setTimeout(sizeCaption, 150); });
if (document.fonts) document.fonts.ready.then(sizeCaption);

const tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(tag);
init();
