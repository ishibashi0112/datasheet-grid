const { open, focusInfo } = require('./t-common.cjs');
(async () => {
  const { browser, page } = await open();
  for (let n = 0; n < 16; n++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => { const a = document.activeElement; return `${a.tagName} role=${a.getAttribute('role')} cls=${(a.className||'').toString().slice(0,60)} label=${a.getAttribute('aria-label')} text=${(a.textContent||'').slice(0,30)}`; });
    console.log(n + 1, f);
  }
  await browser.close();
})();
