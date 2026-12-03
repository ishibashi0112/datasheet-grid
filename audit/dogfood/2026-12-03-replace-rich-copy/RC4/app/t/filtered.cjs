// 絞り込み中のすべて置換(見えている行だけか)
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('main .ssg-bar-input').fill('勤怠');
  await page.waitForTimeout(600);
  const visible = await page.evaluate(() => document.querySelector('main .ssg-bar-chip')?.textContent);
  console.log('絞り込み:', visible);
  await page.locator('main .ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('申請');
  await page.waitForTimeout(400);
  console.log('当たり:', await page.evaluate(() => document.querySelector('main .ssg-find-bar-count')?.textContent));
  await page.locator('main .ssg-find-bar-input').nth(1).fill('届');
  await page.locator('main .ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const diffs = window.__app.rowsChangeLog.flatMap((e) => e.diffs);
    return { msg: document.querySelector('main .ssg-find-bar-message')?.textContent, cells: diffs.length, rows: [...new Set(diffs.map((d) => d.id))].length, outside: diffs.filter((d) => !window.__app.rows().find((r) => r.id === d.id).term.includes('勤怠') && !String(d.before).includes('勤怠')).length };
  });
  console.log(r);
  await browser.close();
})();
