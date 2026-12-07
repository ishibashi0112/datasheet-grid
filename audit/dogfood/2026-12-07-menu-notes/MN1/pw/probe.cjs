const { open } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.screenshot({ path: '../shots/01-initial.png' });
  // DOM の形を調べる
  const info = await page.evaluate(() => {
    const grid = document.querySelector('[aria-label="部品の在庫"]');
    const cell = document.querySelector('[role="gridcell"]');
    return {
      gridRole: grid?.getAttribute('role'),
      cellAttrs: cell ? [...cell.attributes].map(a => `${a.name}=${a.value}`) : null,
      row: cell?.closest('[role="row"]') ? [...cell.closest('[role="row"]').attributes].map(a => `${a.name}=${a.value}`) : null,
      noteCells: [...document.querySelectorAll('.ssg-body-cell--has-note')].map(c => [c.closest('[role="row"]')?.getAttribute('aria-rowindex'), c.getAttribute('aria-description')]),
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(consoleMsgs.join('\n'));
  await browser.close();
})();
