const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  await page.screenshot({ path: 'shots/01-initial.png' });
  const info = await page.evaluate(() => {
    const spanned = [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 12).map((el) => ({
      row: el.closest('[data-row-key]')?.getAttribute('data-row-key'),
      attrs: [...el.attributes].map((a) => `${a.name}=${a.value}`).join(' '),
      text: el.textContent,
    }));
    const firstCell = document.querySelector('.ssg-body-cell');
    return { spanned, first: firstCell && [...firstCell.attributes].map((a) => `${a.name}=${a.value}`).join(' '), rowSample: document.querySelector('[data-row-key]')?.outerHTML.slice(0, 600) };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
