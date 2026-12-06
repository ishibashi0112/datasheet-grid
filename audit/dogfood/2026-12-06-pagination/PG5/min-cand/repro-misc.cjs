const { open } = require('../app/pw/common.cjs');
const filt = (logs) => logs.filter((l) => l.startsWith('[warning]') || l.startsWith('[error]') || l.startsWith('[pageerror]')).map((l) => l.split('\n')[0].slice(0, 260));
(async () => {
  const base = process.argv[2];
  const which = process.argv[3];
  if (which === 'editor') {
    const { browser, page, logs } = await open(`${base}/`);
    await page.waitForTimeout(800);
    await page.evaluate(() => { const g = window.__min.grid(); g.selectCell(2, 0); g.focus(); });
    await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.type('読み込み前に打った');
    await page.evaluate(() => window.__min.reload());
    await page.waitForTimeout(300);
    console.log('editor still focused:', await page.evaluate(() => document.activeElement?.className), 'loading:', await page.evaluate(() => !!document.querySelector('.ssg-root--loading')));
    await page.keyboard.type('+続き');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    console.log('after Enter during loading: row 3 name =', JSON.stringify(await page.evaluate(() => window.__min.rows()[2].name)), 'editor open?', await page.evaluate(() => document.activeElement?.className));
    await page.waitForTimeout(2200);
    console.log('after loading ends: row 3 name =', JSON.stringify(await page.evaluate(() => window.__min.rows()[2].name)));
    console.log(filt(logs).join('\n'));
    await browser.close();
  }
  if (which === 'unmount') {
    const { browser, page, logs } = await open(`${base}/?pg=1`);
    await page.waitForTimeout(800);
    await page.evaluate(() => window.__min.grid().setPage(3));
    await page.waitForTimeout(200);
    console.log('mounted   getState page/pageSize', JSON.stringify(await page.evaluate(() => { const s = window.__min.grid().getState(); return [s.page, s.pageSize]; })), 'getPageInfo', JSON.stringify(await page.evaluate(() => window.__min.grid().getPageInfo())));
    await page.evaluate(() => window.__min.hide());
    await page.waitForTimeout(200);
    console.log('unmounted getState page/pageSize', JSON.stringify(await page.evaluate(() => { const s = window.__min.grid().getState(); return [s.page ?? 'なし', s.pageSize ?? 'なし']; })), 'getPageInfo', JSON.stringify(await page.evaluate(() => window.__min.grid().getPageInfo())));
    console.log(filt(logs).join('\n'));
    await browser.close();
  }
  if (which === 'shrink') {
    const { browser, page, logs } = await open(`${base}/?pg=1`);
    await page.waitForTimeout(800);
    await page.evaluate(() => window.__min.grid().setPage(9));
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__min.shrink());
    await page.waitForTimeout(300);
    console.log('after shrink', JSON.stringify(await page.evaluate(() => window.__min.grid().getPageInfo())));
    console.log(filt(logs).join('\n'));
    await browser.close();
  }
  if (which === 'async') {
    const { browser, page, logs } = await open(`${base}/?async=1${process.argv[4] || ''}`);
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const g = window.__min.grid(); g.selectCell(2, 0); g.focus(); });
    await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.type('x'); await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__min.refetch());
    await page.waitForTimeout(800);
    console.log(filt(logs).join('\n') || '(警告なし)');
    await browser.close();
  }
})();
