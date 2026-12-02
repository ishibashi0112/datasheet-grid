const { open, reset, SHOTS, printLogs } = require('./lib');
(async () => {
  await reset();
  const { browser, page, logs } = await open({});
  await page.click('[data-testid=add]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/e1-newrow-empty.png` });
  const html = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-ssg-new-row]')];
    return rows.map((r) => r.outerHTML.slice(0, 2500));
  });
  console.log(html.join('\n----\n'));
  const active = await page.evaluate(() => ({ ae: document.activeElement?.outerHTML.slice(0, 300) }));
  console.log(active);
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR'));
  await browser.close();
})();
