const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const r = await page.evaluate(() => {
    const b = document.querySelector('[data-slot="dialog-backdrop"]');
    const a = document.getElementById('assistant');
    const rect = a.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + 50, rect.top + 100);
    return {
      backdrop: b ? [...b.attributes].map((x) => x.name + '=' + x.value).join(' | ') : null,
      backdropPopover: b?.matches(':popover-open'),
      elementAtAssistant: top?.tagName + '.' + top?.className + ' slot=' + top?.getAttribute('data-slot'),
    };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
