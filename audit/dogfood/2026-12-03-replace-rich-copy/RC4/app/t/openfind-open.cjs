// 検索バーが開いているときに openFind({ query, replace: true }) → replaceAll(ガイドの「社名を一括で直す」の書き方)
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('.ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+f');
  await page.keyboard.type('申請');
  await page.waitForTimeout(400);
  console.log('開いている検索:', await page.evaluate(() => document.querySelector('main .ssg-find-bar-input')?.value), await page.evaluate(() => document.querySelector('main .ssg-find-bar-count')?.textContent));
  await page.getByRole('button', { name: '「問合せ」を「問い合わせ」に統一' }).click();
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const diffs = window.__app.rowsChangeLog.flatMap((e) => e.diffs);
    const kinds = {};
    for (const d of diffs) { const k = d.key + ':' + (String(d.after).includes('問い合わせ') && String(d.before).includes('問合せ') ? 'ok' : 'NG'); kinds[k] = (kinds[k] || 0) + 1; }
    return { status: document.querySelector('[data-testid=app-status]').textContent, q: document.querySelector('main .ssg-find-bar-input')?.value, cells: diffs.length, kinds, sample: diffs.filter((d) => !String(d.before).includes('問合せ')).slice(0, 3) };
  });
  console.log(JSON.stringify(r, null, 1));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
