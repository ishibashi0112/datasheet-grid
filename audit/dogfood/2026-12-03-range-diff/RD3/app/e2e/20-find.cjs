// セル内検索(Ctrl+F)と削除の行・↑↓ の読み飛ばし
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.evaluate(() => window.__app.grid().scrollToRow(246, { align: 'start' }));
  await sleep(400);
  // ↓ で削除の行を飛ばすか
  await page.locator('.ssg-body-row[data-row-key="P000253"] [data-ssg-col-key="name"]').click();
  await page.keyboard.press('ArrowDown');
  await sleep(200);
  const ac = await page.evaluate(() => { const a = window.__app.grid().getActiveCell(); return document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`)?.getAttribute('data-row-key'); });
  console.log('ArrowDown from P000253 ->', ac);
  await page.keyboard.press('ArrowUp');
  await sleep(200);
  console.log('ArrowUp ->', await page.evaluate(() => { const a = window.__app.grid().getActiveCell(); return document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`)?.getAttribute('data-row-key'); }));
  // 削除の行だけにある文字「靴下 緑」? 削除の行 P000254 の品名
  const name = await page.evaluate(() => window.__app.baseline().find((r) => r.code === 'P000254').name);
  console.log('removed row name', name);
  await page.keyboard.press('Control+f');
  await sleep(300);
  await page.keyboard.type('P000254');
  await sleep(1500);
  const findInfo = await page.evaluate(() => ({ status: document.querySelector('.ssg-find-bar, [class*="find"]')?.textContent?.slice(0, 80), marks: [...document.querySelectorAll('mark.ssg-find-mark')].map((m) => m.closest('.ssg-body-row')?.getAttribute('data-row-key')) }));
  console.log('find P000254:', JSON.stringify(findInfo));
  await shot(page, '20-find-removed');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('靴下');
  await sleep(2000);
  const f2 = await page.evaluate(() => ({ status: document.querySelector('.ssg-find-bar, [class*="find"]')?.textContent?.slice(0, 80), marksRemoved: [...document.querySelectorAll('.ssg-body-row--removed mark.ssg-find-mark')].length }));
  console.log('find 靴下:', JSON.stringify(f2));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
