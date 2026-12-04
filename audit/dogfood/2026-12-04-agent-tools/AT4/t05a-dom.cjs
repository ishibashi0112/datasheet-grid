const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const html = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('[data-slot="dialog-content"] [role="columnheader"]')];
    const h = hs.find((x) => x.textContent.includes('地域'));
    return h ? h.outerHTML : hs.map((x) => x.textContent).join('|');
  });
  console.log(html.slice(0, 3000));
  await page.screenshot({ path: __dirname + '/shots/05a.png' });
  await browser.close();
})();
