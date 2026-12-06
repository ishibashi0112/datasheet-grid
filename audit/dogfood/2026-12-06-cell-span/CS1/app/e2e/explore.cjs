const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '01-initial');
  const info = await page.evaluate(() => {
    const spanned = [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 12).map((el) => ({
      cls: el.className, rs: el.getAttribute('data-ssg-row-span'), cs: el.getAttribute('data-ssg-col-span'), ars: el.getAttribute('aria-rowspan'), acs: el.getAttribute('aria-colspan'),
      text: el.textContent, attrs: [...el.attributes].map((a) => a.name + '=' + a.value).join(' '), parent: el.parentElement?.className + ' ' + el.parentElement?.getAttribute('data-row-key'),
      h: el.getBoundingClientRect().height, y: el.getBoundingClientRect().y,
    }));
    const firstRow = document.querySelector('.ssg-body-row');
    return { spanned, rowHtml: firstRow?.outerHTML.slice(0, 3000) };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
