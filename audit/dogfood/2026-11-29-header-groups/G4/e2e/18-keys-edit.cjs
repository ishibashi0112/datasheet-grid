const { open, BASE } = require('./lib.cjs');
const bar = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).slice(2, 4).join(' | '));
const active = (page) => page.evaluate(() => { const a = document.querySelector('[aria-selected="true"].ssg-body-cell, .ssg-body-cell--active'); return a ? a.getAttribute('data-ssg-col-key') : null; });
(async () => {
  const { browser, page, logs } = await open({ clipboard: true });
  await page.goto(BASE + (process.argv[2] || '/employees'));
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1200);
  // 連絡先を閉じる(内線が隠れる)
  await page.evaluate(() => window.__grid.setColumnGroupOpen('contact', false));
  await page.waitForTimeout(200);
  const c = await page.locator('.ssg-body-cell[data-ssg-col-key="email"]').first().boundingBox();
  await page.mouse.click(c.x + 20, c.y + c.height / 2);
  const seq = [];
  for (const k of ['ArrowRight', 'ArrowLeft', 'Tab', 'Shift+Tab', 'Control+ArrowRight', 'Home', 'End']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(120);
    seq.push(k + '→' + (await bar(page)));
  }
  console.log(seq.join('\n'));
  // 今月の残業を編集
  await page.evaluate(() => window.__grid.setColumnGroupOpen('contact', true));
  const e = await page.locator('.ssg-body-cell[data-ssg-col-key="curOvertime"]').first().boundingBox();
  await page.mouse.dblclick(e.x + 20, e.y + e.height / 2);
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('12.5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const v1 = await page.locator('.ssg-body-cell[data-ssg-col-key="curOvertime"]').first().textContent();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  const v2 = await page.locator('.ssg-body-cell[data-ssg-col-key="curOvertime"]').first().textContent();
  console.log('edit', v1, 'undo', v2);
  // 今月を閉じて、出勤(残る列)から右へ範囲を貼り付け(TSV 3 列)
  await page.evaluate(() => window.__grid.setColumnGroupOpen('attCur', false));
  await page.waitForTimeout(200);
  const w = await page.locator('.ssg-body-cell[data-ssg-col-key="curWorkDays"]').nth(1).boundingBox();
  await page.mouse.click(w.x + 20, w.y + w.height / 2);
  await page.evaluate(() => navigator.clipboard.writeText('20\t21\t22\n'));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  const row2 = await page.evaluate(() => { const r = window.__grid.getState; return null; });
  await page.evaluate(() => window.__grid.setColumnGroupOpen('attCur', true));
  await page.waitForTimeout(300);
  const cells = await page.evaluate(() => {
    const row = document.querySelectorAll('.ssg-body-row[data-row-key="E00002"]');
    const out = {};
    row.forEach((r) => r.querySelectorAll('.ssg-body-cell').forEach((c) => { out[c.getAttribute('data-ssg-col-key')] = c.textContent; }));
    return ['curWorkDays', 'curOvertime', 'curPaidLeave', 'prevWorkDays', 'prevOvertime'].map((k) => k + '=' + out[k]).join(' ');
  });
  console.log('after paste into closed group (E00002):', cells);
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
