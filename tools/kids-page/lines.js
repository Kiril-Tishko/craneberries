// List every line that needs a recording (the engine's phrases(): rule examples, listening, plus the dialogue
// bubbles that play when tapped) and write <work-dir>/phrases.json. Also reports JS errors.
//   node tools/kids-page/lines.js <work-dir>
const { chromium } = require('playwright');
const path = require('path');
const D = path.resolve(process.argv[2]);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + D + '/page/index.html'); await p.waitForTimeout(800);
  const lines = await p.evaluate(() => {
    const out = phrases().map((x) => x.text);
    ORDER.forEach((id) => DECKS[id].forEach((c) => { if (c.t === 'chat') c.lines.forEach(([, t]) => { const s = spoken(t); if (!out.includes(s)) out.push(s); }); }));
    return out;
  });
  require('fs').writeFileSync(D + '/phrases.json', JSON.stringify(lines));
  console.log(lines.length, 'lines; errors:', errs);
  await b.close();
})();
