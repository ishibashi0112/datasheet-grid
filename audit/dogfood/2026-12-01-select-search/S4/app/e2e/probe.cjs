const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '00-initial');
  // DOM の構造を少し見る
  const info = await page.evaluate(() => {
    const cell = document.querySelector('main [role="gridcell"]');
    const row = cell?.closest('[role="row"]');
    return { cellAttrs: cell ? [...cell.attributes].map(a => `${a.name}=${a.value}`) : null, rowAttrs: row ? [...row.attributes].map(a => `${a.name}=${a.value}`) : null };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
