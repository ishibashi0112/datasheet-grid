// aria-live の知らせの変化と読み上げの名前
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('.ssg-body-cell').nth(3).click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log(await page.locator('.ssg-root .ssg-find-bar').first().ariaSnapshot());
  await page.evaluate(() => {
    window.__live = [];
    const bar = document.querySelector('.ssg-root .ssg-find-bar');
    const regions = [...document.querySelectorAll('[aria-live]')];
    const obs = new MutationObserver(() => {
      for (const r of document.querySelectorAll('[aria-live]')) {
        const t = r.textContent;
        const k = r.className;
        const last = window.__live.filter((x) => x.k === k).at(-1);
        if (!last || last.t !== t) window.__live.push({ k, t, at: performance.now() | 0 });
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true });
    window.__liveObs = obs;
  });
  await page.keyboard.type('問合せ', { delay: 50 });
  await page.waitForTimeout(400);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await page.keyboard.type('問い合わせ');
  // 3 回続けて置換(同じ知らせ)
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
  // 読み取り専用の列に当たる文字で置換(飛ばす知らせ)
  await page.evaluate(() => window.__live.push({ k: '----', t: 'G- で検索' }));
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('G-000');
  await page.waitForTimeout(400);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('X-');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  const live = await page.evaluate(() => window.__live);
  for (const l of live) console.log(String(l.at).padStart(6), l.k.padEnd(40), JSON.stringify(l.t).slice(0, 120));
  console.log(await page.locator('.ssg-root .ssg-find-bar').first().ariaSnapshot());
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
