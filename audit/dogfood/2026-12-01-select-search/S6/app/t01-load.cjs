const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  console.log(await shot(page, '01-load'));
  const html = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-body-cell');
    const row = cell?.closest('[data-row-key], [role=row]');
    return { cell: cell?.outerHTML.slice(0, 400), rowAttrs: row ? [...row.attributes].map(a => a.name + '=' + a.value).join(' ') : null };
  });
  console.log(JSON.stringify(html, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
