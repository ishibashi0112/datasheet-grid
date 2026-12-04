// Solid 版と React 版で同じ操作をして、見た目と動きを並べる
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const tag = process.argv[2];
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  const out = {};
  await shot(page, `cmp-${tag}-top`);
  out.bar = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.outerHTML);
  out.nav = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((b) => b.outerHTML));
  out.rootClass = await page.evaluate(() => document.querySelector('.ssg-root').className);
  // ▼ の順
  const seq = [];
  for (let i = 0; i < 25; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(80); seq.push(await page.evaluate(() => { const t = document.querySelector('.ssg-body-row--change-target'); if (t) return 'R:' + t.getAttribute('data-row-key'); const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el ? el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key') : null; })); }
  out.nextSeq = seq.join(' ');
  out.scrollAfterNext = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop);
  const pseq = [];
  for (let i = 0; i < 5; i++) { await page.click('[data-test=prev]'); await page.waitForTimeout(80); pseq.push(await page.evaluate(() => { const t = document.querySelector('.ssg-body-row--change-target'); if (t) return 'R:' + t.getAttribute('data-row-key'); const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el ? el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key') : null; })); }
  out.prevSeq = pseq.join(' ');
  // 端から反対の端へ: 最初で ▲
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  await page.keyboard.press('Control+Home');
  await page.click('[data-test=prev]'); await page.waitForTimeout(200);
  out.prevFromTop = await page.evaluate(() => { const t = document.querySelector('.ssg-body-row--change-target'); if (t) return 'R:' + t.getAttribute('data-row-key'); const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key'); });
  // 削除の行の周り
  for (let i = 0; i < 40; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(60); if (await page.evaluate(() => document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key') === 'S-00282')) break; }
  await page.waitForTimeout(400);
  await shot(page, `cmp-${tag}-removed`);
  out.removedHeader = await page.evaluate(() => document.querySelector('.ssg-row-header-cell--removed')?.outerHTML);
  // 追加の行の行番号
  out.addedHeader = await page.evaluate(() => document.querySelector('.ssg-row-header-cell--added')?.outerHTML);
  // ツールチップ(変更のセルにポインタ)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 65 * 36 - 300; });
  await page.waitForTimeout(300);
  const c = page.locator('.ssg-body-row[data-row-key="S-00066"] [data-ssg-col-key="slot"]');
  await c.hover(); await page.waitForTimeout(1200);
  out.tooltip = await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], .ssg-tooltip')].map((e) => e.textContent).join(' | '));
  await shot(page, `cmp-${tag}-tooltip`);
  // changedOnly
  await page.locator('label', { hasText: '変更だけ' }).locator('input').check();
  await page.waitForTimeout(500);
  out.changedOnlyCount = await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent);
  await shot(page, `cmp-${tag}-changedOnly`);
  await page.locator('label', { hasText: '変更だけ' }).locator('input').uncheck();
  // 公開(1 回目は成功する)して baseline 差し替え → 0 件
  await page.evaluate(() => { window.__forceFail = false; });
  await page.click('[data-test=publish]'); await page.waitForTimeout(1300);
  out.afterPublish = await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent + ' / nav disabled=' + [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((b) => b.disabled || b.getAttribute('aria-disabled')).join(','));
  out.nextWhenNone = await page.evaluate(() => window.__app.grid.goToNextChange());
  await shot(page, `cmp-${tag}-after-publish`);
  for (const [k, v] of Object.entries(out)) console.log(k, '=', typeof v === 'string' ? v : JSON.stringify(v));
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http/.test(l)).join('\n').slice(0, 3000));
  await browser.close();
})();
