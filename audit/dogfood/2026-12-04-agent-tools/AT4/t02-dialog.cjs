const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.waitForTimeout(500);
  const dom = await page.evaluate(() => {
    const content = document.querySelector('[data-slot="dialog-content"]');
    const grid = content.querySelector('.ssg-root');
    const inertEls = [...document.querySelectorAll('[inert]')].map((e) => e.tagName + '#' + e.id + '.' + e.className);
    return {
      tag: content.tagName,
      attrs: [...content.attributes].map((a) => a.name + '=' + a.value).join(' | '),
      parent: content.parentElement.tagName + '.' + content.parentElement.className,
      matchesModal: content.matches(':modal'),
      popoverOpen: content.matches(':popover-open'),
      gridInside: !!grid,
      inertEls,
      assistantInert: document.getElementById('assistant').closest('[inert]') !== null,
      activeEl: document.activeElement?.tagName + '.' + document.activeElement?.className,
    };
  });
  console.log(JSON.stringify(dom, null, 1));
  await page.screenshot({ path: __dirname + '/shots/02-dialog.png' });
  console.log(JSON.stringify(logs.filter((l) => l.type !== 'debug'), null, 1));
  await browser.close();
})();
