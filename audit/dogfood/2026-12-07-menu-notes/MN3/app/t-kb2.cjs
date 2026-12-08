const { open, activeInfo, click } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0');
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  // メモの無いセルで: textarea → Tab → 保存 → Tab → ?
  await click(page, 'T000008', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  await page.keyboard.type('Tab で出るメモ');
  const seq = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    seq.push({ f: await activeInfo(page), open: await page.evaluate(() => !!document.querySelector('[role=dialog]')), text: await page.evaluate(() => document.activeElement.textContent?.slice(0, 20)) });
  }
  console.log('Tab sequence', JSON.stringify(seq, null, 1));
  console.log('changes', JSON.stringify(await g(() => window.__mn3.noteChanges.map((x) => x.change))));
  await page.keyboard.press('Escape');
  // Shift+Tab from textarea
  await page.evaluate(() => window.__mn3.grid().focus());
  await click(page, 'T000009', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  await page.keyboard.type('Shift+Tab のメモ');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(250);
  console.log('after Shift+Tab', JSON.stringify(await activeInfo(page)), 'open', await page.evaluate(() => !!document.querySelector('[role=dialog]')));
  console.log('changes', JSON.stringify(await g(() => window.__mn3.noteChanges.map((x) => x.change.rowKey + ':' + x.change.note?.text))));
  await page.screenshot({ path: 'shots/kb-shift-tab.png' });
  await browser.close();
})();
