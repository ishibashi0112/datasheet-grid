const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('main [role="row"]')].slice(0, 6);
    return rows.map(r => [...r.attributes].map(a => `${a.name}=${a.value.slice(0,40)}`).join(' | '));
  });
  console.log(info.join('\n'));
  const cell = await page.evaluate(() => { const c = document.querySelector('main [data-ssg-col-key="equipmentId"]:not([role="columnheader"])'); return c?.outerHTML.slice(0, 400); });
  console.log(cell);
  await browser.close();
})();
