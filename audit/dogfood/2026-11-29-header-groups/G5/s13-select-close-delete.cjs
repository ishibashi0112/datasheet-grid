// 2 月の列を選んで、見出しのボタンで 1 月を閉じ、Delete を押す → どの列の値が消えるか
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const rowValues = (page) =>
  page.evaluate(() => {
    const count = {};
    for (let r = 6; r <= 14; r++) {
      document.querySelectorAll(`.ssg-body-row[aria-rowindex="${r}"] .ssg-body-cell`).forEach((c) => {
        const k = c.dataset.ssgColKey;
        if (/^w2027|Total$/.test(k) && c.textContent.trim() !== '') count[k] = (count[k] || 0) + 1;
      });
    }
    return JSON.stringify(count);
  });
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(700, 0);
  await page.waitForTimeout(500);
  // 2 月の 2/8週 の列のセルから 2/22週 まで 3 行を選ぶ(行 6〜8 = T-0009 など)
  const h1 = await box(page, '.ssg-header-row [data-ssg-col-key="w20270208"]');
  const h2 = await box(page, '.ssg-header-row [data-ssg-col-key="w20270222"]');
  const r6 = await box(page, '.ssg-body-row[aria-rowindex="6"] .ssg-body-cell[data-ssg-col-key="w20270208"]');
  const r14 = await box(page, '.ssg-body-row[aria-rowindex="14"] .ssg-body-cell[data-ssg-col-key="w20270208"]');
  console.log('before rows6-14:', await rowValues(page));
  await page.mouse.click(h1.x + 10, r6.y + 10);
  await page.keyboard.down('Shift');
  await page.mouse.click(h2.x + 10, r14.y + 10);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  const sel = () => page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].map((c) => c.dataset.ssgColKey))].join(','));
  console.log('selected:', await sel());
  // 見出しの 1 月の閉じるボタン
  const jb = await (await page.$('button[aria-label="2027年1月 を閉じる"]')).boundingBox();
  await page.mouse.click(jb.x + 10, jb.y + 10);
  await page.waitForTimeout(700);
  console.log('selected after closing jan by header button:', await sel());
  await shot(page, '13-after-close');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(400);
  // 1 月を開いて値を見る
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(700);
  console.log('after Delete + reopen rows6-14:', await rowValues(page));
  await shot(page, '13-after-delete');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
