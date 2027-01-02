// Every screen of a built lesson page as plain text, for reading it through before he uses it (Nov 30, his wish:
// "check the lesson if everything is okay, if there are some nonsensical questions"), plus a few checks a machine can
// do. Reading it is the real check: every prompt and its answer as a native speaker would say them, a Ukrainian
// line that says what the English says, nothing odd, nothing that gives away or contradicts the answer.
//   node tools/lesson-page/review.js <work-dir>     (the folder prep.py filled) → prints it and writes review.txt there
// Flags: brackets that don't close, a recall with nothing hidden, Cyrillic in English or English words in a prompt,
// Russian letters on a Ukrainian page (ы э ъ ё) and Ukrainian ones on a Russian page (і ї є ґ), the same prompt on two
// practice screens, an answer with no capital or no full stop, a flip whose start doesn't lead to its answer.
const fs = require('fs'); const path = require('path'); const { chromium } = require('playwright');
const dir = path.resolve(process.argv[2]);
fs.writeFileSync(dir + '/review.html', `<!doctype html><html><head><meta charset=utf8></head><body>${fs.readFileSync(dir + '/page.html', 'utf8')}</body></html>`);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file://' + dir + '/review.html'); await p.waitForTimeout(400);
  const {S, ru} = await p.evaluate(() => ({S: JSON.parse(JSON.stringify(SECTIONS)), ru: typeof LANG !== 'undefined' && LANG === 'ru'}));
  await b.close(); fs.unlinkSync(dir + '/review.html');
  const plain = (t) => String(t == null ? '' : t).replace(/\{([^|}]*)\|[^}]*\}/g, '$1').replace(/<[^>]+>/g, '');
  const flat = (x) => (Array.isArray(x) ? x.map(flat).join(' / ') : typeof x === 'object' && x ? Object.values(x).map(flat).join(' / ') : plain(x));
  const out = [], flags = [], seen = {};
  const flag = (where, what) => flags.push(`${where}: ${what}`);
  const ENG = new Set(['en', 'ans', 'subj', 'hear', 'answer']), UA = new Set(['ua', 'from']);
  S.forEach((sec, si) => {
    out.push(`\n${si + 1}. ${sec.label}${sec.home ? ' (🏠 at home)' : ''}${sec.extra ? ' (➕ in reserve)' : ''} · ${sec.slides.length} screens`);
    sec.slides.forEach((o, i) => {
      const where = `${si + 1}.${i + 1} ${sec.label}`;
      const ask = o.ua || o.from || o.q || o.label || o.title || '';
      const ans = o.en || o.ans || '';
      const rest = Object.entries(o).filter(([k]) => !['t', 'ua', 'from', 'en', 'ans', 'pic', 'anim', 'svg', 'q', 'label', 'title', 'dots', 'hint', 'type', 'listen', 'only', 'notes'].includes(k));
      out.push(`  ${i + 1}. [${o.t}] ${plain(ask)}${ans ? `  →  ${plain(ans)}` : ''}`);
      for (const [k, v] of rest) {
        const t = k === 'items' && Array.isArray(v) && v.every(Array.isArray) ? v.map((x) => x.map(plain).join(' — ')).join(' · ') : flat(v);
        if (t) out.push(`        ${k}: ${t.slice(0, 500)}`);
      }
      // checks
      const strings = [];
      const walk = (k, v) => { if (typeof v === 'string') strings.push([k, v]); else if (Array.isArray(v)) v.forEach((x) => walk(k, x)); else if (v && typeof v === 'object') Object.entries(v).forEach(([k2, x]) => walk(k2, x)); };
      Object.entries(o).forEach(([k, v]) => { if (!['svg', 'pic'].includes(k)) walk(k, v); });
      for (const [k, v] of strings) {
        const t = plain(v);
        if ((t.match(/\[/g) || []).length !== (t.match(/\]/g) || []).length) flag(where, `brackets don't close in ${k}: "${t}"`);
        if (/ {2,}| [,.?!]/.test(t.replace(/~~/g, ''))) flag(where, `odd spacing in ${k}: "${t}"`);
        if (ENG.has(k) && /[Ѐ-ӿ]/.test(t)) flag(where, `Cyrillic in the English (${k}): "${t}"`);
        if (UA.has(k) && /\b[A-Za-z]{3,}\b/.test(t.replace(/~~[^~]*~~/g, ''))) flag(where, `English words in the prompt (${k}): "${t}" (fine if meant)`);
        if (!ru && /[ыэъёЫЭЪЁ]/.test(t)) flag(where, `Russian letters on a Ukrainian page (${k}): "${t}"`);
        if (ru && /[іїєґІЇЄҐ]/.test(t)) flag(where, `Ukrainian letters on a Russian page (${k}): "${t}"`);
      }
      if (o.t === 'phrase' && /[\[\]]/.test(o.en || '')) flag(where, `brackets show as they are on this screen: "${o.en}"`);
      if (o.t === 'recall' && !/\[[^\]]+\]/.test(o.en || '')) flag(where, `recall with nothing hidden: "${o.en}"`);
      // Make a sentence (Dec 25): his choice, 🏠 homework only; its 💡 example has the word in it
      if (o.t === 'make' && !sec.home) flag(where, `Make a sentence outside 🏠 homework (his choice: homework only)`);
      if (o.t === 'say' && !sec.home) flag(where, `speaking screen outside 🏠 homework (his choice: homework only)`);
      if (o.t === 'say' && o.ua) flag(where, `a translation on a speaking screen (his wish, Dec 27: English only): "${plain(o.ua)}"`);
      if (o.t === 'make' && o.ex && !plain(o.ex).toLowerCase().includes(plain(o.w).replace(/…|\.\.\./g, '').trim().toLowerCase().split(' ')[0])) flag(where, `the example doesn't use "${o.w}": "${o.ex}"`);
      if (['recall', 'flip'].includes(o.t) && ans) {
        const a = plain(ans).replace(/[[\]~]/g, '').trim();
        if (a && /^[a-z]/.test(a)) flag(where, `answer starts small: "${a}"`);
        if (a && !/[.?!…"”)]$/.test(a)) flag(where, `answer has no full stop: "${a}"`);
      }
      if (o.t === 'flip' && o.subj && o.ans) {
        const s = plain(o.subj).replace(/~~/g, ''), a = plain(o.ans).replace(/[[\]]/g, '');
        if (!o.btn && !/_|…|\.\.\./.test(s) && !a.toLowerCase().startsWith(s.toLowerCase().replace(/[.?!]$/, '')) && !/~~/.test(o.subj)) flag(where, `the start "${s}" doesn't lead to "${a}"`);
      }
      if (['recall', 'flip'].includes(o.t) && ask && !/before you go/i.test(sec.label)) {   // the final check repeats on purpose
        const key = plain(ask).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
        if (seen[key]) flag(where, `same prompt as ${seen[key]}: "${plain(ask)}"`); else seen[key] = where;
      }
    });
  });
  const text = out.join('\n') + '\n\n' + (flags.length ? `To look at (${flags.length}):\n- ${flags.join('\n- ')}` : 'Nothing flagged: now read it through.') + '\n';
  fs.writeFileSync(dir + '/review.txt', text);
  process.stdout.write(text);
})();
