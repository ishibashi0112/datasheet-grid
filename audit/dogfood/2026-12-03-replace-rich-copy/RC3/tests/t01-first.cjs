const { open, shot } = require('./lib.cjs');
(async () => {
  const url = process.argv[2] ?? 'http://localhost:5663/';
  const t0 = Date.now();
  const { browser, page, logs } = await open(url);
  console.log('loaded in', Date.now() - t0, 'ms');
  await shot(page, '01-initial');
  // DOM の形を調べる
  const info = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-body-cell');
    const row = cell?.closest('[data-row-key]');
    return {
      cellAttrs: cell ? [...cell.attributes].map((a) => `${a.name}=${a.value}`) : null,
      rowAttrs: row ? [...row.attributes].map((a) => `${a.name}=${a.value}`).slice(0, 10) : null,
      roots: document.querySelectorAll('.ssg-root').length,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
