// 再現: やり直す(Ctrl+Shift+Z)は直したセルではなく「元に戻すを押したときの選択」へ戻る
const { open } = require('../app/pw/common.cjs');
(async () => {
  const url = process.argv[2];
  const { browser, page, logs } = await open(url);
  await page.waitForTimeout(800);
  const st = () => page.evaluate(() => { const g = window.__min.grid(); const s = g.getSelection(); return { page: g.getPageInfo?.()?.page, active: s?.range?.start.row, scrollTop: g.getScrollPosition()?.top, value: window.__min.rows()[44].name }; });
  const goto = async (i) => { await page.evaluate((i) => { const g = window.__min.grid(); g.selectCell(i, 0, { scrollIntoView: true }); g.focus(); }, i); await page.waitForTimeout(300); };
  await goto(44);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.type('直した'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('edit row 45     ', JSON.stringify(await st()));
  await goto(1);
  await page.keyboard.press('Control+Z'); await page.waitForTimeout(300);
  console.log('undo (from row 2)', JSON.stringify(await st()));
  await goto(84);
  await page.keyboard.press('Control+Shift+Z'); await page.waitForTimeout(300);
  console.log('redo (from row 85)', JSON.stringify(await st()));
  await goto(150);
  await page.keyboard.press('Control+Z'); await page.waitForTimeout(300);
  console.log('undo (from row 151)', JSON.stringify(await st()));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 1500));
  await browser.close();
})();
