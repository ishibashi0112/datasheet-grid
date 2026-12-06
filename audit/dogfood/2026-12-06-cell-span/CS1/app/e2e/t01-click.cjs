// 結合のいろいろな位置を押す
const { open, shot, pt, hit, state } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const results = [];
  async function clickAt(label, rowKey, colKey, fy = 0.5) {
    const p = await pt(page, rowKey, colKey, fy);
    if (!p) { results.push({ label, err: 'row not rendered' }); return; }
    const h = await hit(page, p.x, p.y);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
    const s = await state(page);
    results.push({ label, hit: h, active: s.active, activeKey: s.activeKey, sel: JSON.stringify(s.sel) });
  }
  // 部署(営業部) rows 1..159。チーム 第一チーム 1..39
  await clickAt('部署 先頭行', 1, 'dept');
  await clickAt('部署 10 行目', 10, 'dept');
  await clickAt('部署 18 行目(画面下の端近く)', 18, 'dept');
  await clickAt('チーム 5 行目', 5, 'team');
  await clickAt('チーム 2 行目の上端', 2, 'team', 0.05);
  await clickAt('在籍 2 行目 (1-3 の結合)', 2, 'active');
  await clickAt('在籍 3 行目の下端', 3, 'active', 0.95);
  await clickAt('ふつうのセル 氏名 7', 7, 'name');
  // スクロールして画面の上で切れている所
  await page.evaluate(() => window.__grid.scrollToRow(30, { align: 'start' }));
  await page.waitForTimeout(300);
  await shot(page, 't01-scrolled30');
  const topKey = await page.evaluate(() => {
    const rhs = [...document.querySelectorAll('.ssg-body-row[data-pane="left"]')].map((r) => ({ k: r.getAttribute('data-row-key'), y: r.getBoundingClientRect().y }));
    return rhs.sort((a, b) => a.y - b.y).filter((r) => r.y >= 150).slice(0, 3);
  });
  results.push({ topKey });
  await clickAt('スクロール後 部署 33 行目 (上で切れた結合の中)', 33, 'dept');
  await clickAt('スクロール後 チーム 35 行目', 35, 'team');
  await clickAt('スクロール後 チーム 41 行目(第二チーム)', 41, 'team');
  const scrollTop = await page.evaluate(() => document.querySelector('.ssg-root [data-ssg-scroll], .ssg-scroll, .ssg-body-scroll')?.scrollTop);
  results.push({ scrollTop });
  for (const r of results) console.log(JSON.stringify(r));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
