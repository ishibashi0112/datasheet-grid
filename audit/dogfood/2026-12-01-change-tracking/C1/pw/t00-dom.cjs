const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  await L.shot(page, '00-initial');
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row[data-row-key]');
    return { rowCls: row?.className, rowAttrs: [...row.attributes].map(a=>a.name+'='+a.value).join(' '), cell: row?.querySelector('.ssg-body-cell')?.outerHTML.slice(0, 400), header: document.querySelector('.ssg-row-header-cell')?.outerHTML.slice(0,400), headerParent: document.querySelector('.ssg-row-header-cell')?.closest('[data-row-key]')?.className };
  });
  console.log(JSON.stringify(html, null, 1));
  await L.checkMarks(page, 'init');
  console.log(logs.join('\n'));
  await browser.close();
})();
