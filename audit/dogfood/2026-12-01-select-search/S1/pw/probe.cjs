const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '00-initial');
  // DOM 構造をのぞく
  const info = await page.evaluate(() => {
    const grid = document.querySelector('[aria-label="受注明細"]');
    const r = grid?.querySelector('[role="row"]:nth-of-type(2)');
    const cell = document.querySelector('.ssg-body-cell');
    return {
      gridTag: grid?.tagName, gridRole: grid?.getAttribute('role'),
      rowsCount: grid?.querySelectorAll('[role="row"]').length,
      cellAttrs: cell ? [...cell.attributes].map((a) => `${a.name}=${a.value}`) : null,
      rowAttrs: cell?.closest('[role="row"]') ? [...cell.closest('[role="row"]').attributes].map((a) => `${a.name}=${a.value}`) : null,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
