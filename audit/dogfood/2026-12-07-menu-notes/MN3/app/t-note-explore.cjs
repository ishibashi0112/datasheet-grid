const { open, click, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('rows=2000');
  await click(page, 'T000005', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(600);
  const d = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return dlg ? { html: dlg.outerHTML.slice(0, 1500), r: dlg.getBoundingClientRect().toJSON() } : null;
  });
  console.log(JSON.stringify(d, null, 1));
  console.log('focus', JSON.stringify(await activeInfo(page)));
  await page.screenshot({ path: 'shots/note-open.png' });
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
