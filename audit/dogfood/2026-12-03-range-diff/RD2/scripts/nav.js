// ▼ で変更を順に回る: 順番・削除の行の目印・端からの戻り
const { open, barText, shot } = require('./common');
(async () => {
  const { browser, page, logs } = await open('/');
  const next = page.locator('.ssg-bar-diff-nav-btn').nth(1);
  const prev = page.locator('.ssg-bar-diff-nav-btn').nth(0);
  const seen = [];
  for (let i = 0; i < 125; i++) {
    await next.click();
    await page.waitForTimeout(60);
    const s = await page.evaluate(() => {
      const target = document.querySelector('.ssg-body-row--change-target');
      const act = document.querySelector('[aria-selected="true"].ssg-body-cell, .ssg-body-cell--active');
      const grid = window.__rd2.grid();
      const ac = grid.getActiveCell?.();
      return {
        target: target ? target.getAttribute('data-row-key') : null,
        targetIdx: target ? Number(target.getAttribute('data-row-index')) : null,
        active: ac ? `${ac.rowIndex}:${ac.colIndex}` : null,
        activeKey: act ? act.closest('[data-row-key]')?.getAttribute('data-row-key') + '/' + act.getAttribute('data-ssg-col-key') : null,
        focus: document.activeElement?.className?.toString().slice(0, 60),
      };
    });
    seen.push(s);
  }
  // 種類ごとに数える
  const targets = seen.filter((s) => s.target).length;
  console.log('steps', seen.length, 'removed-targets', targets);
  console.log(seen.slice(0, 12).map((s) => JSON.stringify(s)).join('\n'));
  console.log('...');
  console.log(seen.slice(100, 125).map((s) => JSON.stringify(s)).join('\n'));
  // 一意な場所の数
  const uniq = new Set(seen.map((s) => s.target ? 'R:' + s.target : 'A:' + s.activeKey));
  console.log('unique stops', uniq.size);
  await shot(page, 'nav-after');
  // ▲ も
  await prev.click(); await page.waitForTimeout(100);
  console.log('after prev', await page.evaluate(() => { const ac = window.__rd2.grid().getActiveCell?.(); return JSON.stringify(ac); }));
  console.log(logs.join('\n'));
  await browser.close();
})();
