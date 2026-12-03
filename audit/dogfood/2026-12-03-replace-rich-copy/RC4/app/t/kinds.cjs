// 列の種類ごとの置換(select の名前 / 値、チップ、日付、検査で断る、空にする)
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('.ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+h');
  const run = async (q, r, how = 'all') => {
    const before = await page.evaluate(() => window.__app.rowsChangeLog.length);
    await page.locator('main .ssg-find-bar-input').first().fill(q);
    await page.waitForTimeout(350);
    const count = await page.evaluate(() => document.querySelector('main .ssg-find-bar-count')?.textContent);
    await page.locator('main .ssg-find-bar-input').nth(1).fill(r);
    if (how === 'all') await page.locator('main .ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
    else await page.locator('main .ssg-find-bar-input').nth(1).press('Enter');
    await page.waitForTimeout(500);
    const res = await page.evaluate((b) => {
      const ent = window.__app.rowsChangeLog.slice(b);
      const diffs = ent.flatMap((e) => e.diffs);
      const byKey = {};
      for (const d of diffs) { const k = `${d.key}: ${JSON.stringify(d.before)} → ${JSON.stringify(d.after)}`; byKey[k] = (byKey[k] || 0) + 1; }
      return { calls: ent.length, cells: diffs.length, sample: Object.entries(byKey).slice(0, 4), msg: document.querySelector('main .ssg-find-bar-message')?.textContent, countAfter: document.querySelector('main .ssg-find-bar-count')?.textContent };
    }, before);
    console.log(`「${q}」→「${r}」(${how}) 当たり ${count}:`, JSON.stringify(res));
  };
  await run('情報システム', '総務');           // select の名前 → 別の候補の名前(値は general?)
  await run('人事', '人事部');                // 候補に無い名前(select は飛ばす / 用語・説明は?)
  await run('経理', 'acct');                 // 候補の値になる名前
  await run('下書き', '公開');                // チップの列
  await run('2025-', '2024-');               // 日付の列
  await run('しんせい', 'シンセイ');          // 読み = reject
  await run('経費申請', '');                 // 用語が空 = reject、説明は部分
  await run('application', 'Form');          // 大文字小文字
  const st = await page.evaluate(() => {
    const r = window.__app.rows();
    return { cat: r.slice(0, 20).map((x) => x.category).join(','), changes: window.__app.main().getChanges().cellCount };
  });
  console.log(st);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
