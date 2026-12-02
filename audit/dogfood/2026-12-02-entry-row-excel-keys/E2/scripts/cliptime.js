const { open, reset, cellR } = require('./lib');
(async () => {
  await reset('never');
  for (const key of ['Control+c', 'Control+x']) for (const path of ['/', '/min?v=excel-track']) {
    const { browser, page } = await open({ path });
    const k = page.keyboard;
    await page.evaluate(() => navigator.clipboard.writeText('SENTINEL'));
    if (path === '/') await (await cellR(page, 'exp-00011', 'description')).click();
    else await page.locator('[role=row][data-row-key="b"] [data-ssg-col-key="name"]').first().click();
    await page.evaluate(() => {
      window.__ev = [];
      for (const t of ['copy', 'cut', 'keydown']) document.addEventListener(t, (e) => window.__ev.push(`${t}${e.clipboardData ? '(cd)' : ''}@${Math.round(performance.now())}`), true);
      const ow = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = (t) => { window.__ev.push(`writeText@${Math.round(performance.now())}`); return ow(t); };
    });
    await k.press(key);
    const reads = [];
    for (const ms of [0, 10, 30, 80, 200]) { await page.waitForTimeout(ms ? ms - (reads.length ? [0, 10, 30, 80, 200][reads.length - 1] : 0) : 0); reads.push(`${ms}ms:${(await page.evaluate(() => navigator.clipboard.readText())).slice(0, 12)}`); }
    console.log(key, path.padEnd(18), reads.join(' | '), '| events', (await page.evaluate(() => window.__ev)).join(','));
    await browser.close();
  }
})();
