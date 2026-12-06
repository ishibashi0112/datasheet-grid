const { open, shot, clickCell, logSince } = require('./lib.cjs');
(async () => {
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const bar = (page) => page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' '));
  for (const q of ['', '?nospan=1']) {
    const { browser, page } = await open({ query: q });
    await clickCell(page, 2, 'name');
    // UI: Ctrl+H → 第一チーム → 第1チーム → すべて置換
    await page.keyboard.press('Control+h'); await page.waitForTimeout(200);
    await page.keyboard.type('第一チーム'); await page.waitForTimeout(800);
    pr(q, 'before', await bar(page));
    const inputs = await page.$$('.ssg-find-bar input');
    await inputs[1].click(); await page.keyboard.type('第1チーム');
    await (await page.$('.ssg-find-bar button:has-text("すべて置換")')).click(); await page.waitForTimeout(1500);
    pr(q, 'UI replace all', await bar(page), (await logSince(page, 0)).map((e) => e.n));
    await page.keyboard.press('Escape');
    // ハンドル
    await clickCell(page, 2, 'name');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    const r = await page.evaluate(async () => { window.__grid.openFind({ query: '第二チーム', replace: true }); await new Promise((res) => setTimeout(res, 800)); return window.__grid.replaceAll('第2チーム'); });
    pr(q, 'handle replaceAll', r);
    // 選んだ範囲だけ: 部署の結合 1 つを選んで 営業部→営業本部
    await browser.close();
  }
})();
