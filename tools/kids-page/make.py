#!/usr/bin/env python3
"""Build a kids' picture-slide page (the old "Do You Like Pizza?" engine, base.html) from a decks file.

  python3 tools/kids-page/make.py <work-dir> "<Title>" <save-key> [audio]

<work-dir>/decks.js holds TABS, FORTUNE, LIKES, VET and DECKS (see example-decks.js). Writes <work-dir>/page/index.html.
With "audio", the AUDIO map comes from <work-dir>/audio-map.js (voice.py writes it) and audio/all.wav is used.
Adds: calm movement on some pictures (v.anim: sneeze, cough, drive, sleep, hop, shiver, snow, roll) and drawn pictures
(v.svg instead of v.emo, for things no emoji shows)."""
import sys, os, pathlib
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

a = s.index('const TABS = ['); b = s.index('if (!SOUND) Object.keys(DECKS)')
s = s[:a] + (work / 'decks.js').read_text() + '\n' + s[b:]
a = s.index('const AUDIO = {'); b = s.index('\n};', a) + 3
s = s[:a] + ((work / 'audio-map.js').read_text() if audio else 'const AUDIO = {};') + s[b:]
os.makedirs(work / 'page' / 'audio', exist_ok=True)
(work / 'page' / 'index.html').write_text(s)
print('ok', work / 'page' / 'index.html')
