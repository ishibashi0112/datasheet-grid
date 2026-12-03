const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const tries = ['午後3時', '９：３０', '９３０', '午前9時15分', '15時', '3:30pm', '3:30 P.M.', '21:5', '7'];
  for (const t of tries) {
    await (await cell(page, 2, 'time')).click();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    const v = (await editorInfo(page)).value;
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const ed = await editorInfo(page);
    console.log(JSON.stringify(t), 'typed=', JSON.stringify(v), '->', JSON.stringify((await row(page, 2)).time), ed && ed.tag === 'INPUT' ? 'STILL EDITING' : '');
    if (ed && ed.tag === 'INPUT') await page.keyboard.press('Escape');
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
