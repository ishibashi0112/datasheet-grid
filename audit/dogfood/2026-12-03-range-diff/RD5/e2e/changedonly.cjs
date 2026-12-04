// changedOnly で変更を打ち直して消したとき(行が外れる)のアクティブセルと Enter の移動
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}${process.argv[3] ? "&follows=" + process.argv[3] : ""}`);
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  await page.locator('label', { hasText: '変更だけ' }).locator('input').check();
  await page.waitForTimeout(400);
  const act = () => page.evaluate(() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el ? el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key') + ' #' + el.closest('[data-row-key]').querySelector('.ssg-row-header-cell')?.textContent : '(none)'; });
  // S-00082 の担当(text)を baseline に打ち直す
  const base = await page.evaluate(() => window.__app.baseline().find((r) => r.id === 'S-00082').staff);
  await page.locator('.ssg-body-row[data-row-key="S-00082"] [data-ssg-col-key="staff"]').click();
  console.log('before', await act());
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type(base); await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('after Enter (row S-00082 should vanish):', await act(), 'visible S-00082?', await page.evaluate(() => !!document.querySelector('.ssg-body-row[data-row-key="S-00082"]')), JSON.stringify(await page.evaluate(() => window.__mydiff().problems)));
  // そのまま打つ(次の行に入るか)
  await page.keyboard.type('zz'); await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // Ctrl+Z で戻すと行が戻るか
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  console.log('after undo:', await act(), 'visible S-00082?', await page.evaluate(() => !!document.querySelector('.ssg-body-row[data-row-key="S-00082"]')));
  // changedOnly で変更の無い行を外から変える → 行が現れる
  await page.evaluate(() => { const a = window.__app; const r = a.rawRows().map((x) => (x.id === 'S-00002' ? { ...x, memo: '外から' } : x)); a.setRows(r); a.flush(); });
  await page.waitForTimeout(400);
  console.log('external change shows S-00002?', await page.evaluate(() => !!document.querySelector('.ssg-body-row[data-row-key="S-00002"]')), 'chip', await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent));
  await shot(page, `changedonly-${mode}`);
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http|HUGE_FAN_IN/.test(l)).join('\n').slice(0, 2500));
  await browser.close();
})();
