const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.locator('.ssg-body-row[data-row-key="P000013"] [data-ssg-col-key="price"]').click({ button: 'right' });
  await sleep(600);
  await shot(page, '14b');
  console.log(await page.evaluate(() => { const m = document.querySelector('[role="menu"]'); return m ? m.outerHTML.slice(0, 2000) : 'no menu; ' + [...document.body.children].map((c) => c.tagName + '.' + c.className).join(','); }));
  console.log(logs.join('\n'));
  await browser.close();
})();
