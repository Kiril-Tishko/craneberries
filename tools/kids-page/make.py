#!/usr/bin/env python3
"""Build a kids' picture-slide page (the old "Do You Like Pizza?" engine, base.html) from a decks file.

  python3 tools/kids-page/make.py <work-dir> "<Title>" <save-key> [audio]

<work-dir>/decks.js holds TABS, FORTUNE, LIKES, VET and DECKS (see example-decks.js). Writes <work-dir>/page/index.html.
With "audio", the AUDIO map comes from <work-dir>/audio-map.js (voice.py writes it) and audio/all.wav is used.
Adds: calm movement on some pictures (v.anim: sneeze, cough, drive, sleep, hop, shiver, snow, roll) and drawn pictures
(v.svg instead of v.emo, for things no emoji shows)."""
import sys, os, pathlib, re, shutil
here = pathlib.Path(__file__).parent
work, title, key = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]
audio = len(sys.argv) > 4 and sys.argv[4] == 'audio'
s = (here / 'base.html').read_text()
def once(a, b):
    global s
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b, 1)
once('<title>Do You Like Pizza?</title>', '<title>' + title + '</title>')
once("const KEY = 'likes-v4';", "const KEY = '" + key + "';")
once("""    return '<div class="emo' + (n > 1 ? ' row' : '') + (n > 2 ? ' n3' : '') + '">' + v.emo.repeat(v.n || 1) + '</div>';""",
     """    return '<div class="emo' + (n > 1 ? ' row' : '') + (n > 2 ? ' n3' : '') + (v.anim ? ' an-' + v.anim : '') + '">' + v.emo.repeat(v.n || 1) + '</div>';""")
once("""  if (v.emo){""", """  if (v.svg) return '<div class="emo">' + v.svg + '</div>';
  if (v.emo){""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.emo svg{width:1em;height:1em;vertical-align:middle}
.an-sneeze{animation:sneeze 2.4s ease-in-out infinite;transform-origin:50% 90%}
.an-cough{animation:cough 2s ease-in-out infinite;transform-origin:50% 90%}
.an-drive{animation:drive 3.2s linear infinite}
.an-sleep{animation:sleepy 3s ease-in-out infinite;transform-origin:50% 100%}
.an-hop{animation:hop 1.2s ease-in-out infinite;transform-origin:50% 100%}
.an-shiver{animation:shiver .5s linear infinite}
.an-snow{animation:snowfall 3.5s ease-in-out infinite}
.an-roll{animation:roll 3.4s linear infinite}
@keyframes sneeze{0%,60%{transform:none}70%{transform:scale(1.06) rotate(-4deg)}78%{transform:scale(.94) translateY(6px) rotate(3deg)}88%,100%{transform:none}}
@keyframes cough{0%,50%,100%{transform:none}55%{transform:translateY(5px) scale(.97)}62%{transform:none}67%{transform:translateY(5px) scale(.97)}74%{transform:none}}
@keyframes drive{0%{transform:translateX(-35vw)}100%{transform:translateX(35vw)}}
@keyframes sleepy{0%,100%{transform:scale(1)}50%{transform:scale(1.04,.97) translateY(3px)}}
@keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-34px) rotate(-4deg)}60%{transform:translateY(-34px) rotate(4deg)}}
@keyframes shiver{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes snowfall{0%{transform:translateY(-26px);opacity:.3}50%{opacity:1}100%{transform:translateY(26px);opacity:.3}}
@keyframes roll{0%{transform:translateX(-30vw) rotate(0)}100%{transform:translateX(30vw) rotate(720deg)}}
@media (prefers-reduced-motion:reduce){.an-shiver,.an-snow,.an-roll{animation:none}}""")
# Nov 30: "choose what happens next" cards, letter tiles (secret code), drawn scenes, a hint only when given
once("""    case 'end':""", """    case 'choose': {
      if (c.pick == null) return vis(c.v, 'small') + '<div class="q sm">' + c.q + '</div><div class="opts long">' +
        c.opts.map((o, k) => '<button class="opt ch" data-ch="' + k + '"><span class="che">' + o[0] + '</span><span>' + o[1] + '</span></button>').join('') + '</div>';
      const o = c.opts[c.pick];
      if (o[2] && typeof o[2] === 'object') return vis(o[2]) +   // a drawn picture ({svg} / {emo}), Dec 14: it showed "[object Object]"
        '<div class="line"><div class="story">' + o[3].map(l => '<div class="sent">' + l + '</div>').join('') + '</div></div>' +
        '<button class="quiet" data-chagain>↩ The other one?</button>';
      return '<div class="emo' + (o[2][0] !== '<' && glyphs(o[2]) > 1 ? ' row' : '') + '">' + o[2] + '</div>' +
        '<div class="line"><div class="story">' + o[3].map(l => '<div class="sent">' + l + '</div>').join('') + '</div></div>' +
        '<button class="quiet" data-chagain>↩ The other one?</button>';
    }
    case 'end':""")
once("""  const b = t.closest('.opt');""", """  const chb = t.closest('[data-ch]');
  if (chb && c.t === 'choose'){ c.pick = +chb.dataset.ch; c.done = true; render(0, true); return; }
  if (t.closest('[data-chagain]') && c.t === 'choose'){ c.pick = null; render(0); return; }
  const b = t.closest('.opt');""")
once("""  if (c.t === 'glass'){ c.done = false; c.level = 0; }""", """  if (c.t === 'glass'){ c.done = false; c.level = 0; }
  if (c.t === 'choose'){ c.done = false; c.pick = null; }""")
once("""(c.done ? c.words.join(' ') : line || '&nbsp;') + '</div>' +
        (c.done ? '' : '<div class="pool">' + pool + '</div>');""", """(c.done ? c.words.join(c.letters ? '' : ' ') : line || '&nbsp;') + '</div>' +
        (c.done ? '' : '<div class="pool' + (c.letters ? ' let' : '') + '">' + pool + '</div>');""")
once("""(c.tries && !c.bank ? '<div class="hint">am · is · are</div>' : '')""", """(c.tries && c.hint ? '<div class="hint">' + c.hint + '</div>' : '')""")
once("""(c.who ? c.who[who === 'm' ? 1 : 0] : who === 'm' ? '👧' : '🧑‍💼')""", """(c.who ? c.who[who === 'm' ? 1 : 0] : who === 'm' || who === 'me' ? '👧' : '🧑‍💼')""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.opt.ch{display:flex;align-items:center;gap:12px;text-align:left;justify-content:flex-start}
.opt.ch .che{font-family:var(--emoji);font-size:1.5em;line-height:1}
.pool.let .wt{min-width:2.2em;text-transform:lowercase;font-size:clamp(22px,4.4vh,34px)}
.built:has(+ .pool.let),.built.ok{letter-spacing:.04em}
.emo svg.scn{width:2.3em;height:1.45em}
.opt.p .emo{font-size:clamp(44px,8vh,66px)}
.opt .emo svg.scn{width:2.4em;height:1.5em}
.rows.pic .emo.mini svg.scn{width:1.9em;height:1.2em}""")

# Nov 30, his rule: Next does nothing until the answer is right (quizzes, typing, building, choices, Done). His own
# browser (lessons-teacher, set by his page) is never held back.
once("""function go(d){
  const deck = DECKS[cur];""", """const GATE = ['quiz', 'listen', 'type', 'build', 'choose', 'match', 'sort', 'show', 'like', 'pick'];
const TEACHER = (() => { try { return !!localStorage.getItem('lessons-teacher'); } catch (e) { return false; } })();
const held = c => !TEACHER && GATE.includes(c.t) && !c.done;
function go(d){
  const deck = DECKS[cur];
  if (d > 0 && held(deck[pos[cur]])){ next.classList.remove('shake'); void next.offsetWidth; next.classList.add('shake'); return; }""")
once("""  next.classList.toggle('go', !!(c.done || c.revealed));""", """  next.classList.toggle('go', !!(c.done || c.revealed));
  next.classList.toggle('wait', held(c));""")
once('.fxbox{display:flex;justify-content:center}', '.fxbox{display:flex;justify-content:center}\\n#next.wait{opacity:.3}')

# Dec 2, his wish ("show me what she answers"; "add a bit of writing … so she can write right on there"): every answer of
# hers (a tap, a typed word, a built sentence, a choice, her writing) goes to her account (the lesson's answers row, `a`)
# and to his page live (live.js 'lesson-typed'); his page shows it on the card (wrong tries crossed out, then ✓), live and
# later. pen_ = a "finish my sentence" box: the start is given, she types the rest; he sees it as she types and can
# ✏️ Correct it (live.js gives every [data-typed] box that).
once("""const FIELDS = ['done',""", """const FIELDS = ['txt', 'done',""")
once("""  if (c.t === 'glass'){ c.done = false; c.level = 0; }""", """  if (c.t === 'glass'){ c.done = false; c.level = 0; }
  if (c.t === 'pen'){ c.done = false; c.txt = ''; }""")
once("""    case 'end':""", """    case 'pen': {
      const k = AK(c), a = ansMem[k] || {}, rest = TEACHER ? (a.rest || '') : (c.txt || '');
      return cue('write') + (c.v ? vis(c.v, 'small') : '') + (c.q ? '<div class="q sm">' + c.q + '</div>' : '') +
        '<div class="penbox"><span class="penstart">' + c.start + '</span>' +
        '<textarea class="pen" id="pen" data-typed="' + k + '" rows="2" maxlength="400" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' +
        (TEACHER ? ' readonly placeholder="(she hasn’t written yet)"' : ' placeholder="…"') + '>' + esc(rest) + '</textarea></div>' +
        (TEACHER ? '' : '<button class="dice did' + (c.done ? ' on' : '') + '" data-pendone>' + (c.done ? '⭐ Great!' : '✓ Done') + '</button>');
    }
    case 'end':""")
once("""  card.innerHTML = body(c, pop);""", """  card.innerHTML = body(c, pop) + (TEACHER ? '<div class="herans" id="herans"></div>' : '');
  drawHer();""")
once("""    const k = +b.dataset.k;
    if (k === c.a){""", """    const k = +b.dataset.k;
    { const _a = ansMem[AK(c)] || {};
      herAns(c, k === c.a ? {t: optText(c, k), r: optText(c, c.a), ok: !(_a.w || []).length} : {w: (_a.w || []).concat(optText(c, k)), r: optText(c, c.a), ok: false}); }
    if (k === c.a){""")
once("""  if (c.ans.includes(v)){ c.done = true; render(0, true); setDone(c); return; }""", """  { const _a = ansMem[AK(c)] || {}, _r = c.text.replace('_', c.ans[0]);
    herAns(c, c.ans.includes(v) ? {t: c.text.replace('_', v), r: _r, ok: !(_a.w || []).length} : {w: (_a.w || []).concat(c.text.replace('_', v)), r: _r, ok: false}); }
  if (c.ans.includes(v)){ c.done = true; render(0, true); setDone(c); return; }""")
once("""    if (c.picked.length === c.words.length){""", """    if (c.picked.length === c.words.length){
      { const _j = c.letters ? '' : ' ', _s = c.picked.map(x => c.words[x]).join(_j), _r = c.words.join(_j), _a = ansMem[AK(c)] || {};
        herAns(c, _s === _r ? {t: _s, r: _r, ok: !(_a.w || []).length} : {w: (_a.w || []).concat(_s), r: _r, ok: false}); }""")
once("""  if (chb && c.t === 'choose'){ c.pick = +chb.dataset.ch; c.done = true; render(0, true); return; }""",
     """  if (chb && c.t === 'choose'){ c.pick = +chb.dataset.ch; c.done = true; herAns(c, {t: c.opts[c.pick][1], ok: true, choice: 1}); render(0, true); return; }
  if (t.closest('[data-pendone]') && c.t === 'pen'){
    if ((c.txt || '').trim().length < 2){ const pe = document.getElementById('pen'); if (pe){ pe.classList.remove('shake'); void pe.offsetWidth; pe.classList.add('shake'); pe.focus(); } return; }
    c.done = true; render(0, true); setDone(c); return;
  }""")
once("""const GATE = ['quiz',""", """var ansMem = {};
const AK = c => { for (const id of ORDER){ const k = DECKS[id].indexOf(c); if (k >= 0) return id + '-' + k; } return ''; };
const plain = s => String(s == null ? '' : s).replace(/<[^>]+>/g, '');
const optText = (c, k) => { const o = c.opts[k]; return typeof o === 'string' ? plain(o) : Array.isArray(o) ? o[1] : o && o.emo ? o.emo : 'picture ' + (k + 1); };
let ansT = 0;
function herAns(c, ch){
  if (TEACHER) return;
  const k = AK(c); if (!k) return;
  const r = ansMem[k] = Object.assign(ansMem[k] || {q: plain(c.q || c.text || c.start || TAB[cur].label).slice(0, 40)}, ch, {at: Date.now()});
  try { document.dispatchEvent(new CustomEvent('lesson-typed', {detail: {k, e: r}})); } catch (e) {}
  clearTimeout(ansT);
  ansT = setTimeout(() => { if (window.LessonStore && !window.LessonStore.readOnly) window.LessonStore.set({a: ansMem, at: Date.now()}).catch(() => {}); }, 600);
}
function drawHer(){
  const el = document.getElementById('herans'); if (!el) return;
  const c = DECKS[cur][pos[cur]], a = ansMem[AK(c)];
  if (c.t === 'pen'){ const pe = document.getElementById('pen'); if (pe && a && pe.value !== (a.rest || '')) pe.value = a.rest || ''; }
  if (!a || c.t === 'pen'){ el.innerHTML = ''; el.classList.remove('on'); return; }
  el.classList.add('on');
  el.innerHTML = '<span>👧</span>' + (a.w || []).map(x => '<s>' + esc(x) + '</s>').join('') + (a.t ? '<b>' + (a.choice ? '👉 ' : '✓ ') + esc(a.t) + '</b>' : '');
}
(window.Lesson = window.Lesson || {}).typed = (k, e) => { if (k && e) { ansMem[k] = e; drawHer(); } };
try {
  if (window.LessonStore) window.LessonStore.get().then(d => {
    const a = (d && d.data && d.data().a) || {};
    for (const [k, v] of Object.entries(a)) if (TEACHER || !ansMem[k]) ansMem[k] = v;
    drawHer();
  }).catch(() => {});
} catch (e) {}
// his page also reads her answers again every 15 s (a live word can be lost while a page reconnects)
setInterval(() => { if (!TEACHER || document.visibilityState !== 'visible' || !window.LessonStore) return;
  window.LessonStore.get().then(d => { const a = (d && d.data && d.data().a) || {}; Object.assign(ansMem, a); drawHer(); }).catch(() => {}); }, 15000);
card.addEventListener('input', e => {
  if (e.target.id !== 'pen' || TEACHER) return;
  const c = DECKS[cur][pos[cur]]; if (c.t !== 'pen') return;
  c.txt = e.target.value; save();
  const rest = c.txt.trim();
  herAns(c, {rest: c.txt, t: rest ? c.start + ' ' + rest : '', ok: true, pen: 1});
});
const GATE = ['quiz',""")
once("""const GATE = ['quiz', 'listen', 'type', 'build', 'choose',""", """const GATE = ['pen', 'quiz', 'listen', 'type', 'build', 'choose',""")
once("""  if (t.closest('.dice')){
    c.items.forEach(k => {""", """  if (t.closest('.dice') && c.items && !t.closest('[data-pendone]')){
    c.items.forEach(k => {""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
#card{position:relative}
.herans{position:absolute;left:10px;right:10px;bottom:8px;display:none;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:center;
  font:700 clamp(13px,2.2vh,17px)/1.25 system-ui,sans-serif;background:rgba(255,255,255,.92);color:#1f2937;border:2px dashed #94a3b8;border-radius:12px;padding:4px 10px;pointer-events:none;z-index:3}
.herans.on{display:flex}
.herans s{color:#b42318;text-decoration-thickness:2px}
.herans b{color:#067647}
.penbox{display:flex;flex-direction:column;align-items:stretch;gap:6px;width:min(100%,520px)}
.penstart{font-weight:800;font-size:clamp(22px,4.4vh,36px);text-align:left}
textarea.pen{font:700 clamp(22px,4.2vh,34px)/1.25 var(--display, system-ui);color:var(--ink);background:var(--paper, #fff);border:3px dashed var(--muted);border-radius:14px;padding:8px 12px;resize:none;width:100%;box-sizing:border-box}
textarea.pen:focus{outline:none;border-color:var(--blue);border-style:solid}""")

# Dec 7, his wish ("give a hint, like the first letter"): a type card with `first` ("s _ _") gets a 💡 Hint button that
# shows the first letter and the blanks in its place; a wrong try shows it too.
once("""'<button class="dice" data-check>✓ Check</button>' + (c.tries && c.hint ?""",
     """'<button class="dice" data-check>✓ Check</button>' + (c.first ? hintLine(c) : '') + (c.tries && c.hint ?""")
once("""  if (t.closest('[data-check]')){ checkTyped(); return; }""",
     """  if (t.closest('[data-khint]')){ if (!TEACHER) return; const iv = (document.getElementById('blank') || {}).value || ''; c.hl = hintN(c) + 1; save(); render(0); const bl = document.getElementById('blank'); if (bl){ bl.value = iv; }
    try { window.Lesson && window.Lesson.sendOpen && window.Lesson.sendOpen('[data-khint]', {n: c.hl}); } catch (e) {} return; }
  if (t.closest('[data-check]')){ checkTyped(); return; }""")
once("""const FIELDS = ['txt', 'done',""", """const FIELDS = ['rv', 'hl', 'showH', 'txt', 'done',""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.hint.first{font-size:1.7em;letter-spacing:.12em;font-weight:800;color:#b45309;margin-top:.35em;min-height:1.6em}
.dice.hb{margin-top:.35em}""")

# Dec 9, his wish ("I should be able to write under every open ended question"): every open-ended card (show_ / draw,
# tell_, write_) gets the same writing box as pen_: she types, he sees it live and has ✏️ Correct it under it.
once("""        '<div class="btns"><button class="dice did' + (c.done ? ' on' : '') + '" data-did>' + (c.done ? '⭐ Great!' : '👍 Done!') + '</button>' +
        (c.pool ? '<button class="dice" data-shownext>🎲 New one</button>' : '') + '</div>';""",
     """        openBox(c) + '<div class="btns"><button class="dice did' + (c.done ? ' on' : '') + '" data-did>' + (c.done ? '⭐ Great!' : '👍 Done!') + '</button>' +
        (c.pool ? '<button class="dice" data-shownext>🎲 New one</button>' : '') + '</div>';""")
once("""        '<div class="chips">' + c.frames.map(f => '<span class="chip">' + f + '</span>').join('') + '</div>';
    case 'rule':""", """        '<div class="chips">' + c.frames.map(f => '<span class="chip">' + f + '</span>').join('') + '</div>' + openBox(c);
    case 'rule':""")
once("""        (c.frames ? '<div class="chips">' + c.frames.map(f => '<span class="chip">' + f + '</span>').join('') + '</div>' : '');
    case 'jump': {""", """        (c.frames ? '<div class="chips">' + c.frames.map(f => '<span class="chip">' + f + '</span>').join('') + '</div>' : '') + openBox(c);
    case 'jump': {""")
once("""  if (c.t === 'pen'){ c.done = false; c.txt = ''; }""", """  if (c.t === 'pen'){ c.done = false; c.txt = ''; }
  if (['show', 'tell', 'write'].includes(c.t)) c.txt = '';""")
once("""  if (c.t === 'pen'){ const pe = document.getElementById('pen'); if (pe && a && pe.value !== (a.rest || '')) pe.value = a.rest || ''; }
  if (!a || c.t === 'pen'){""", """  const _pen = c.t === 'pen' || ['show', 'tell', 'write'].includes(c.t);
  if (_pen){ const pe = document.getElementById('pen'); if (pe && a && pe.value !== (a.rest || '')) pe.value = a.rest || ''; }
  if (!a || _pen){""")
once("""  const c = DECKS[cur][pos[cur]]; if (c.t !== 'pen') return;
  c.txt = e.target.value; save();
  const rest = c.txt.trim();
  herAns(c, {rest: c.txt, t: rest ? c.start + ' ' + rest : '', ok: true, pen: 1});""",
     """  const c = DECKS[cur][pos[cur]]; if (c.t !== 'pen' && !['show', 'tell', 'write'].includes(c.t)) return;
  c.txt = e.target.value; save();
  const rest = c.txt.trim();
  herAns(c, {rest: c.txt, t: rest ? (c.start ? c.start + ' ' : '') + rest : '', ok: true, pen: 1});""")
once("""function drawHer(){""", """function openBox(c){
  const k = AK(c), a = ansMem[k] || {}, txt = TEACHER ? (a.rest || '') : (c.txt || '');
  return '<div class="penbox open"><textarea class="pen" id="pen" data-typed="' + k + '" rows="2" maxlength="400" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"' +
    (TEACHER ? ' readonly placeholder="(she hasn’t written yet)"' : ' placeholder="✍️ …"') + '>' + esc(txt) + '</textarea></div>';
}
function drawHer(){""")

# Dec 12, his wish ("give me an ability to give her one more letter as a hint every time, till the very last word"):
# 💡 Hint shows the first letter, then each tap one more letter ("s h _"), until the whole word is there.
once("""function drawHer(){""", """function hintN(c){ return Math.max(c.hl || 0, c.showH ? 1 : 0); }
function hintLine(c){
  const w = String(c.ans[0]), n = Math.min(hintN(c), w.length);
  const line = '<div class="hint first">' + (n ? w.split('').map((ch, i) => i < n ? ch : '_').join(' ') : '') + '</div>';
  return line + (TEACHER && n < w.length ? '<button class="dice hb" data-khint="' + n + '">' + (n ? '💡 One more letter' : '💡 Hint') + '</button>' : '');
}
// her page: his 💡 tap (live.js 'open') gives her the letters he has given; his 👁 shows her a quiz's answers
(window.Lesson = window.Lesson || {}).kidsOpen = (sel, p) => {
  if (TEACHER) return; const c = DECKS[cur][pos[cur]]; if (!c) return;
  if (sel === '[data-khint]' && typeof p.n === 'number') return window.Lesson.hintTo(p.n);
  if (sel === '[data-kshow]' && c.t === 'quiz' && !c.rv){ c.rv = true; save(); render(0); }
};
window.Lesson.hintTo = n => {
  if (TEACHER) return; const c = DECKS[cur][pos[cur]]; if (!c || c.t !== 'type' || !c.first || c.done) return;
  const iv = (document.getElementById('blank') || {}).value || '';
  c.hl = Math.max(hintN(c), n); save(); render(0); const bl = document.getElementById('blank'); if (bl) bl.value = iv;
};
function drawHer(){""")

# Dec 12, his wish ("for the tests with double answer, hide the possible answers. I want her to answer me, if she can't I
# will show it to her. show the possible answers as censored"): a quiz with two written answers shows them blurred on her
# page and can't be tapped; he sees them plainly with 👁 Show her the answers, which unblurs them on hers (live.js 'open').
# Picture quizzes stay as they are.
once("""function options(c, long){
  return '<div class="opts' + (long ? ' long' : '') + '">' + c.opts.map((o, k) => {""", """function options(c, long){
  const cen = c.t === 'quiz' && !c.pics && !c.rv && c.opts.length === 2 && (TEACHER || !c.done);   // his 👁 stays after he answers (Dec 14)
  return '<div class="opts' + (long ? ' long' : '') + (cen ? (TEACHER ? ' censT' : ' cens') : '') + '">' + c.opts.map((o, k) => {""")
once("""    return '<button class="opt' + cls + '" data-k="' + k + '"' + off + '>' + (c.pics ? vis(o) : o) + '</button>';
  }).join('') + '</div>';
}""", """    return '<button class="opt' + cls + '" data-k="' + k + '"' + off + '>' + (c.pics ? vis(o) : o) + '</button>';
  }).join('') + '</div>' + (cen && TEACHER ? '<button class="dice ks" data-kshow>👁 Show her the answers</button>' : '');
}""")
once("""  const b = t.closest('.opt');""", """  if (t.closest('[data-kshow]')){ if (!TEACHER) return; c.rv = true; save(); render(0);
    try { window.Lesson && window.Lesson.sendOpen && window.Lesson.sendOpen('[data-kshow]', {}); } catch (e) {} return; }
  if (!TEACHER && t.closest('.opts.cens')) return;
  const b = t.closest('.opt');""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.opts.cens .opt{filter:blur(9px);pointer-events:none;user-select:none}
.opts.censT .opt{outline:2px dashed #94a3b8;outline-offset:-5px}
.dice.ks{margin-top:.35em}""")

# Dec 14, his wish ("add the word different in the + section"): a tab with `optional: true` is kept in reserve. Next never
# goes there; only his page shows it, as "➕ <label>" at the end of the tab bar, and a tap opens it (with 📡 Lead her page
# goes there too, which shows it on hers).
once("""  tabsEl.innerHTML = ORDER.filter(id => shown.has(id)).map(id =>
    '<button class="tab" role="tab" data-tab="' + id + '" aria-selected="' + (id === cur) + '">' + TAB[id].label + '</button>').join('');""",
     """  tabsEl.innerHTML = ORDER.filter(id => shown.has(id) || (TEACHER && TAB[id].optional)).map(id =>
    '<button class="tab" role="tab" data-tab="' + id + '"' + (TAB[id].optional ? ' data-plus="1"' : '') + ' aria-selected="' + (id === cur) + '">' + (TAB[id].optional ? '➕ ' : '') + TAB[id].label + '</button>').join('');""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.tab[data-plus]{opacity:.7;border:1.5px dashed currentColor}
.tab[data-plus][aria-selected="true"]{opacity:1}
.emo .pair{display:inline-flex;align-items:flex-end;gap:.08em;line-height:1}
.emo .who{display:inline-flex;flex-direction:column;align-items:center;border-radius:.12em;padding:.02em .04em}
.emo .who.hi{background:rgba(250,204,21,.45);box-shadow:0 0 0 .03em rgba(202,138,4,.6)}
.emo .who small{font:800 max(15px,.16em)/1.1 system-ui,sans-serif;color:var(--ink);margin-top:.04em}""")

# Dec 20, his words ("the amount of bugs is astonishing … check how it should work on Julia's page and implement the
# solutions from there, but as for a child"): the page moves the way the lesson engine's pages do.
# - The tab row: his page shows every part from the start; the row keeps where it was scrolled and moves only when the
#   open part is out of view; the mouse wheel and a drag scroll it on a computer (a drag is not a tap); faded edges show
#   there is more. Her page still shows the parts as she gets to them.
# - Parts kept in reserve (`optional: true`) work like the engine's: ➕ on his tabs opens one (on her page too, with or
#   without Lead, and her Next goes into it like any other part), ✕ puts it away, and it stays open on that page for
#   good (live.js keeps it in his --fix row: Lesson.extras / setExtras / onExtras).
# - ← → move the lesson, but not while typing in a box or with Ctrl / Alt / ⌘; a clicked Next / Back / tab doesn't keep
#   the focus; a swipe doesn't start in a box, with two fingers, zoomed in or from the screen's edge.
# - Writing boxes have autocorrect off; a low screen (a phone on its side) gets a slimmer tab row.
once("""    if (TAB[n].optional) continue;""", """    if (TAB[n].optional && !openX.has(n)) continue;""")
once("""function drawTabs(){
  tabsEl.innerHTML = ORDER.filter(id => shown.has(id) || (TEACHER && TAB[id].optional)).map(id =>
    '<button class="tab" role="tab" data-tab="' + id + '"' + (TAB[id].optional ? ' data-plus="1"' : '') + ' aria-selected="' + (id === cur) + '">' + (TAB[id].optional ? '➕ ' : '') + TAB[id].label + '</button>').join('');
  const b = tabsEl.querySelector('[aria-selected="true"]');
  if (b) tabsEl.scrollLeft = b.offsetLeft - (tabsEl.clientWidth - b.offsetWidth) / 2;
}""", """const openX = new Set();   // parts kept in reserve that are open now
function tabFades(){
  const max = tabsEl.scrollWidth - tabsEl.clientWidth;
  tabsEl.classList.toggle('more-l', tabsEl.scrollLeft > 2);
  tabsEl.classList.toggle('more-r', tabsEl.scrollLeft < max - 2);
}
function openPart(id){
  if (!TAB[id] || !TAB[id].optional || openX.has(id)) return;
  openX.add(id); save();
  if (TEACHER && window.Lesson && window.Lesson.onExtras) window.Lesson.onExtras();
}
function closePart(id){
  if (!openX.has(id)) return;
  openX.delete(id);
  if (cur === id){
    let p = ORDER[0];
    for (let j = ORDER.indexOf(id) - 1; j >= 0; j--){ const x = ORDER[j]; if (!TAB[x].optional || openX.has(x)){ p = x; break; } }
    cur = p;
  }
  save(); render(0);
  if (TEACHER && window.Lesson && window.Lesson.onExtras) window.Lesson.onExtras();
}
(() => {
  const L = window.Lesson = window.Lesson || {};
  L.extras = () => ORDER.map((id, n) => TAB[id].optional && openX.has(id) ? n : -1).filter(n => n >= 0);
  L.setExtras = (list) => {
    const want = new Set((list || []).map(n => ORDER[n]).filter(id => id && TAB[id].optional));
    if (TAB[cur].optional) want.add(cur);
    if (want.size === openX.size && [...want].every(x => openX.has(x))) return;
    openX.clear(); want.forEach(x => openX.add(x));
    save(); render(0);
  };
})();
function drawTabs(){
  const keepX = tabsEl.scrollLeft;   // the row keeps where it was scrolled
  const open = id => !TAB[id].optional || openX.has(id);
  const on = id => id === cur || (open(id) ? (TEACHER || shown.has(id)) : TEACHER);
  tabsEl.innerHTML = ORDER.filter(on).map(id => {
    const x = TAB[id].optional, op = open(id);
    return '<button class="tab" role="tab" data-tab="' + id + '"' + (!op ? ' data-plus="1"' : '') + ' aria-selected="' + (id === cur) + '">' +
      (!op ? '➕ ' : '') + TAB[id].label + (x && op && TEACHER ? '<span class="shut" data-shut="' + id + '" title="Put this part away">✕</span>' : '') + '</button>';
  }).join('');
  tabsEl.scrollLeft = keepX;
  const b = tabsEl.querySelector('[aria-selected="true"]');   // and always shows the part that is open
  if (b && (b.offsetLeft < tabsEl.scrollLeft + 28 || b.offsetLeft + b.offsetWidth > tabsEl.scrollLeft + tabsEl.clientWidth - 28))
    tabsEl.scrollLeft = b.offsetLeft - (tabsEl.clientWidth - b.offsetWidth) / 2;
  tabFades();
}""")
once("""function render(dir, pop){""", """function render(dir, pop){
  if (TAB[cur].optional && !openX.has(cur)){ if (TEACHER) openPart(cur); else openX.add(cur); }""")
once("""    localStorage.setItem(KEY, JSON.stringify({cur, pos, shown: [...shown], s}));""",
     """    localStorage.setItem(KEY, JSON.stringify({cur, pos, shown: [...shown], ox: [...openX], s}));""")
once("""    (d.shown || []).forEach(id => { if (TAB[id]) shown.add(id); });""",
     """    (d.shown || []).forEach(id => { if (TAB[id]) shown.add(id); });
    (d.ox || []).forEach(id => { if (TAB[id] && TAB[id].optional) openX.add(id); });""")
once("""back.addEventListener('click', () => go(-1));
next.addEventListener('click', () => go(1));""", """back.addEventListener('click', e => { if (e.detail > 0) back.blur(); go(-1); });
next.addEventListener('click', e => { if (e.detail > 0) next.blur(); go(1); });""")
once("""  if (e.target.tagName === 'INPUT'){ if (e.key === 'Enter') checkTyped(); return; }
  if (e.key === 'ArrowRight') go(1);""", """  if (e.target.tagName === 'INPUT'){ if (e.key === 'Enter') checkTyped(); return; }
  if (e.target.closest && e.target.closest('textarea, select, [contenteditable]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (e.key === 'ArrowRight') go(1);""")
once("""stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, {passive:true});""",
     """stage.addEventListener('touchstart', e => {
  const t = e.target, x = e.touches[0].clientX;
  if (e.touches.length !== 1 || (t.closest && t.closest('input, textarea')) || (window.visualViewport && visualViewport.scale > 1.05) ||
      x < 20 || x > innerWidth - 20){ sx = null; return; }
  sx = x; sy = e.touches[0].clientY;
}, {passive:true});
stage.addEventListener('touchmove', e => { if (e.touches.length > 1) sx = null; }, {passive:true});
/* the tab row: the wheel and a mouse drag scroll it, a drag is not a tap, ✕ puts a reserve part away, a tap leaves no focus */
tabsEl.addEventListener('scroll', tabFades, {passive:true});
addEventListener('resize', tabFades);
tabsEl.addEventListener('wheel', e => {
  if (tabsEl.scrollWidth <= tabsEl.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  tabsEl.scrollLeft += e.deltaY; e.preventDefault();
}, {passive:false});
let tabDrag = null, tabDragged = false;
tabsEl.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  tabDrag = {x: e.clientX, left: tabsEl.scrollLeft, id: e.pointerId}; tabDragged = false;
});
tabsEl.addEventListener('pointermove', e => {
  if (!tabDrag || e.pointerId !== tabDrag.id) return;
  const dx = e.clientX - tabDrag.x;
  if (!tabDragged && Math.abs(dx) > 5){ tabDragged = true; tabsEl.classList.add('drag'); tabsEl.setPointerCapture(e.pointerId); }
  if (tabDragged) tabsEl.scrollLeft = tabDrag.left - dx;
});
const tabDragEnd = () => { tabDrag = null; tabsEl.classList.remove('drag'); };
tabsEl.addEventListener('pointerup', tabDragEnd);
tabsEl.addEventListener('pointercancel', tabDragEnd);
tabsEl.addEventListener('click', e => {
  if (tabDragged){ tabDragged = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
  const x = e.target.closest('[data-shut]');
  if (x){ e.stopImmediatePropagation(); e.preventDefault(); closePart(x.dataset.shut); return; }
  const b = e.target.closest('.tab');
  if (b && e.detail > 0) setTimeout(() => b.blur(), 0);
}, true);""")
once('.fxbox{display:flex;justify-content:center}', """.fxbox{display:flex;justify-content:center}
.tabs{cursor:grab;user-select:none;-webkit-user-select:none}
.tabs.drag{cursor:grabbing}
.tabs.more-r{-webkit-mask-image:linear-gradient(to right,#000 85%,transparent);mask-image:linear-gradient(to right,#000 85%,transparent)}
.tabs.more-l{-webkit-mask-image:linear-gradient(to left,#000 85%,transparent);mask-image:linear-gradient(to left,#000 85%,transparent)}
.tabs.more-l.more-r{-webkit-mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(to right,transparent,#000 12%,#000 88%,transparent)}
.tab .shut{margin-left:7px;font-size:.8em;opacity:.55;padding:0 2px}
.tab .shut:hover{opacity:1}
@media (hover:none){.tab:hover{color:var(--muted)}.tab[aria-selected="true"]:hover{color:var(--card)}}
@media (max-height:450px){.tabs{padding:2px}.tab{padding:4px 10px;font-size:14px}}""")

# Dec 20: her typed "o'clock" (a straight apostrophe, from her keyboard) didn't match "o’clock" and counted as wrong
# twice in Dec 19's lesson; a capital in the answer ("Here") never matched either. Both are the same answer now.
once("""  const v = inp.value.trim().toLowerCase().replace(/[.!?]+$/, '');""",
     """  const _n = x => String(x).toLowerCase().replace(/[‘’ʼ`´]/g, "'").replace(/\\s+/g, ' ').trim();
  const _v = inp.value.trim().toLowerCase().replace(/[.!?]+$/, '');
  const v = c.ans.find(a => _n(a) === _n(_v)) || _v;""")

a = s.index('const TABS = ['); b = s.index('if (!SOUND) Object.keys(DECKS)')
s = s[:a] + (work / 'decks.js').read_text() + '\n' + s[b:]
a = s.index('const AUDIO = {'); b = s.index('\n};', a) + 3
s = s[:a] + ((work / 'audio-map.js').read_text() if audio else 'const AUDIO = {};') + s[b:]
os.makedirs(work / 'page' / 'audio', exist_ok=True)
(work / 'page' / 'index.html').write_text(s)
# Picture files (v.img, Dec 26): found in <work-dir> or tools/pics, copied to page/pics/ (add-page.py publishes the folder).
for name in sorted(set(re.findall(r'''\bimg\s*:\s*['"]([^'"]+)['"]''', (work / 'decks.js').read_text()))):
    if not re.fullmatch(r'[\w.-]+\.(?:jpe?g|png|webp|gif)', name, re.I): sys.exit(f'odd picture name: {name}')
    src = next((d / name for d in (work, here.parent / 'pics') if (d / name).is_file()), None)
    if not src: sys.exit(f'picture not found: {name} (put it in {work} or tools/pics)')
    os.makedirs(work / 'page' / 'pics', exist_ok=True)
    shutil.copyfile(src, work / 'page' / 'pics' / name)
    print('picture', name)
print('ok', work / 'page' / 'index.html')
