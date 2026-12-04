const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForTimeout(800);
  await page.locator('[data-script="kanto"]').click();
  await page.waitForFunction(() => (window.__scriptDone ?? 0) >= 1, null, { timeout: 30000 });
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => ({
    log: window.__toolLog,
    chat: [...document.querySelectorAll('.chat li')].map((l) => l.textContent),
    state: window.__app.customerGrid.current?.getState(),
    dialogOpen: !!document.querySelector('[data-slot="dialog-content"][data-open]'),
  }));
  save('t04-kanto.json', out);
  console.log(JSON.stringify(out.chat, null, 1));
  for (const e of out.log) console.log(e.name, JSON.stringify(e.input).slice(0, 300), '\n  =>', JSON.stringify(e.output).slice(0, 1500));
  await page.screenshot({ path: __dirname + '/shots/04-kanto.png' });
  console.log(JSON.stringify(logs.filter((l) => l.type !== 'debug' && l.type !== 'info').map((l) => l.text.slice(0, 200)), null, 1));
  await browser.close();
})();
