// Every card at phone and laptop size: no scrolling, no JS errors; shot-<n>.png of cards 15, 18 and 60 on the phone.
//   node tools/kids-page/check.js <work-dir>
const { chromium } = require('playwright');
const D = require('path').resolve(process.argv[2]) + '/';
(async () => {
  const b = await chromium.launch();
  for (const [name, vp] of [['phone', {width: 390, height: 740}], ['laptop', {width: 1280, height: 680}]]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + D + 'page/index.html'); await p.waitForTimeout(800);
    const shots = name === 'phone' ? [15, 18, 60] : [];
    let over = 0;
    for (let i = 0; i < 260; i++) {
      const v = await p.evaluate(() => { const d = document.documentElement; return [d.scrollHeight - d.clientHeight, d.scrollWidth - d.clientWidth]; });
      if (v[0] > 2 || v[1] > 2) { over++; if (name === 'phone') { console.log('over at', i, v, await p.evaluate(() => (document.querySelector('.card, main') || document.body).innerText.slice(0, 120).replace(/\n/g, ' | '))); await p.screenshot({ path: D + 'over-' + i + '.png' }); } }
      if (shots.includes(i)) await p.screenshot({ path: D + 'shot-' + i + '.png' });
      // finish the slide so Next works: tap the right answer / Done / reveal when present
      await p.evaluate(() => { const q = (s) => document.querySelector(s); const did = q('[data-did]'); if (did) did.click(); const rv = q('.reveal'); if (rv) rv.click(); });
      await p.evaluate(() => { const n = document.querySelector('#next'); if (n) n.click(); });
      await p.waitForTimeout(120);
    }
    console.log(name, 'overflow screens:', over, 'errors:', errs.length ? errs : 'none');
    await p.close();
  }
  await b.close();
})();
