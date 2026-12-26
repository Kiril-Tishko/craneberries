// Prints every card of a kids page's decks.js as text, each quiz with ✓ on the answer the page takes as right.
// Read it all before publishing (Dec 21: a helper had the answers backwards). Usage: node answers.js <work>/decks.js
const fs = require('fs'); const src = fs.readFileSync(process.argv[2], 'utf8');
const vis = v => v == null ? '' : typeof v === 'string' ? v : v.emo || (v.svg ? v.svg.replace(/<[^>]+>/g, '') : v.img ? '🖼️ ' + v.img.replace(/\.\w+$/, '') : v.art || JSON.stringify(v));
const story_ = (v, lines, g) => ({t:'story', v, lines}), quiz_ = (set, o) => Object.assign({t:'quiz'}, o),
  type_ = (set, v, text, ans, o) => ({t:'type', v, text, ans, o}), build_ = (set, v, w, mix) => ({t:'build', v, w}),
  listen_ = (set, say, opts, a, o) => ({t:'quiz', q:'🔊 ' + say, opts, a, pics:true});
eval(src.replace(/^const /gm, 'var '));
for (const t of TABS) { console.log('\n== ' + t.id + ' · ' + t.label);
  (DECKS[t.id] || []).forEach((c, i) => {
    if (c.t === 'quiz') console.log(' Q', vis(c.v), '|', c.q, '|', c.opts.map((o, k) => (k === c.a ? '✓' : '✗') + (c.pics ? vis(o) : o)).join('  '));
    else if (c.t === 'type') console.log(' T', vis(c.v), '|', c.text, '→', c.ans, c.o && c.o.bank ? '[' + c.o.bank + ']' : '');
    else if (c.t === 'story') console.log(' S', vis(c.v), '|', [].concat(c.lines).join(' / '));
    else if (c.t === 'choose') console.log(' C', vis(c.v), '|', c.q);
    else if (c.t === 'build') console.log(' B', vis(c.v), '|', c.w.join(' '));
    else console.log(' ' + c.t, c.q || '');
  }); }
