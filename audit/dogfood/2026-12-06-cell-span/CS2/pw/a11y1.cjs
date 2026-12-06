const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  for (const [x, y, label] of [[100, 300, 'team merge'], [800, 396, 'trip merge'], [530, 396, 'plain']]) {
    await page.mouse.click(x, y); await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const act = document.activeElement;
      const id = act?.getAttribute('aria-activedescendant');
      const el = id && document.getElementById(id);
      const describedBy = el?.getAttribute('aria-describedby');
      return {
        focus: act?.className?.toString().slice(0, 60),
        activeEl: el ? el.outerHTML.slice(0, 500) : null,
        desc: describedBy ? describedBy.split(' ').map((d) => document.getElementById(d)?.textContent).join(' | ') : null,
      };
    });
    console.log(label, JSON.stringify(r, null, 1));
    const snap = await page.accessibility?.snapshot?.({ interestingOnly: true }).catch(() => null);
  }
  // Playwright の aria スナップショットで結合のセル
  const yaml = await page.locator('[role="grid"]').ariaSnapshot();
  console.log(yaml.split('\n').slice(0, 40).join('\n'));
  await browser.close();
})();
