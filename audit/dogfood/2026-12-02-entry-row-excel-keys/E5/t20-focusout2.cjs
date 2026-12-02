// 下書きから「グリッドの外」へ出る色々な所(編集中 / 編集していない)
const { open, rowsLen } = require('./lib.cjs');
(async () => {
  const targets = [
    ['page blank (body)', async (p) => p.mouse.click(1300, 790)],
    ['global filter (grid top bar)', async (p) => p.click('.ssg-root input[placeholder*=グローバル]')],
    ['subject input', async (p) => p.click('#subject')],
    ['Tab key out (last col of draft)', null],
  ];
  for (const editing of [true, false]) {
    for (const [label, fn] of targets) {
      if (!fn && editing) continue;
      const { browser, page } = await open('?rows=30', { height: 820 });
      await page.click('#btn-add'); await page.keyboard.type('d-1');
      if (!editing) await page.keyboard.press('Tab');
      if (fn) { const b = page.waitForTimeout(0); await fn(page); }
      else { for (let i = 0; i < 6; i++) await page.keyboard.press('Tab'); }
      await page.waitForTimeout(400);
      const st = await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row'));
      console.log(editing ? 'editing    ' : 'not editing', label.padEnd(34), '=> rows', await rowsLen(page), 'state', st, 'focus', await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName + '.' + document.activeElement?.className));
      await browser.close();
    }
  }
})();
