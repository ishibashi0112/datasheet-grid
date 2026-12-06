const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.screenshot({ path: __dirname + '/shots/01_load.png' });
  const info = await page.evaluate(() => {
    const root = document.querySelector('.invoice-grid');
    const spanned = [...root.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 12).map((el) => ({
      key: el.closest('[data-row-key]')?.getAttribute('data-row-key'),
      col: el.getAttribute('data-col-key'),
      rs: el.getAttribute('data-ssg-row-span'), cs: el.getAttribute('data-ssg-col-span'),
      ars: el.getAttribute('aria-rowspan'), acs: el.getAttribute('aria-colspan'),
      h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width, text: el.textContent,
    }));
    const firstRow = root.querySelector('[data-row-key]');
    return { spanned, firstRowHtml: firstRow?.outerHTML.slice(0, 1500), rowCount: window.__app.rows().length };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
