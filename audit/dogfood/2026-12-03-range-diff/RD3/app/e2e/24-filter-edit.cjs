// 比較: 全体フィルターで同じこと(行が外れる編集の後の Enter)
const { open, sleep } = require('./lib.cjs');
const where = (page) => page.evaluate(() => { const a = window.__app.grid().getActiveCell(); if (!a) return null; const r = document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`); return { ...a, key: r?.getAttribute('data-row-key') }; });
(async () => {
  const { browser, page } = await open({ query: '?track=true&deco=none&rows=3000' });
  await sleep(800);
  await page.locator('input[placeholder="グローバルフィルター"]').click();
  await page.keyboard.type('業務用 ハンマー');
  await sleep(1200);
  const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => a.getAttribute('data-row-index') - b.getAttribute('data-row-index')).slice(0, 4).map((r) => r.getAttribute('data-row-key')));
  console.log('first rows', keys);
  await page.locator(`.ssg-body-row[data-row-key="${keys[1]}"] [data-ssg-col-key="name"]`).dblclick();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('別の名前');
  await page.keyboard.press('Enter');
  await sleep(600);
  console.log('after Enter', JSON.stringify(await where(page)), 'expected', keys[2]);
  await browser.close();
})();
