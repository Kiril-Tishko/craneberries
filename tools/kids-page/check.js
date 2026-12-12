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
      // answer it right, so the page lets Next through (Nov 30: Next waits for the right answer)
      await p.evaluate(() => { const c = DECKS[cur][pos[cur]]; if (c.done) return;
        if (c.t === 'quiz' && !c.rv && document.querySelector('.opts.cens')){ c.rv = true; render(0); }
        if (c.t === 'quiz' || c.t === 'listen'){ const b = document.querySelector('.opt[data-k="' + c.a + '"]'); if (b) b.click(); }
        else if (c.t === 'choose'){ const b = document.querySelector('[data-ch="0"]'); if (b) b.click(); }
        else if (c.t === 'type'){ const i = document.getElementById('blank'); if (i){ i.value = c.ans[0]; checkTyped(); } }
        else if (c.t === 'build'){ for (let k = 0; k < c.words.length; k++){ const b = [...document.querySelectorAll('[data-pick]')].find(x => x.textContent === c.words[k] && !(c.picked || []).includes(+x.dataset.pick)); if (b) b.click(); } }
        else if (c.t === 'pen'){ const pe = document.getElementById('pen'); if (pe){ pe.value = 'a vet'; pe.dispatchEvent(new Event('input', {bubbles: true})); } const d = document.querySelector('[data-pendone]'); if (d) d.click(); }
        else if (c.t === 'like'){ const b = document.querySelector('[data-like="y"]'); if (b) b.click(); }
      });
      const stuck = await p.evaluate(() => { const c = DECKS[cur][pos[cur]]; return held(c) ? c.t + ': ' + (c.q || c.text || '') : ''; });
      if (stuck) console.log('cannot answer', i, stuck);
      await p.evaluate(() => { const n = document.querySelector('#next'); if (n) n.click(); });
      await p.waitForTimeout(120);
    }
    console.log(name, 'overflow screens:', over, 'errors:', errs.length ? errs : 'none');
    await p.close();
  }
  await b.close();
})();
