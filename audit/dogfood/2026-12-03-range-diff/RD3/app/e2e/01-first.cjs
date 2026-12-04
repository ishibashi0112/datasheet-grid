const { open, shot, barText, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await sleep(1000);
  console.log('before import bar:', await barText(page));
  await shot(page, '01-initial');
  const t0 = Date.now();
  await page.click('[data-testid=import-sample]');
  const samples = [];
  for (let i = 0; i < 200; i++) {
    const txt = await barText(page);
    samples.push([Date.now() - t0, txt]);
    if (i === 1) await shot(page, '01-comparing');
    if (!/比べ/.test(txt) && i > 0) break;
    await sleep(50);
  }
  console.log(samples.filter((s, i) => i < 5 || i === samples.length - 1));
  await sleep(500);
  console.log('after bar:', await barText(page));
  console.log('summary:', await page.textContent('[data-testid=summary]'));
  console.log('message:', await page.textContent('[data-testid=message]'));
  console.log('events:', JSON.stringify(await page.evaluate(() => window.__app.events.map(e => ({ t: Math.round(e.t - window.__app.importAt), type: e.type, d: e.detail })))));
  await shot(page, '01-after-import');
  console.log(logs.join('\n'));
  await browser.close();
})();
