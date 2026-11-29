const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  await page.selectOption('[data-testid="fail-mode"]', 'never');
  const cell = (rowKey, colKey) => page.evaluate(([r, c]) => {
    const el = document.querySelector(`[role="row"][data-row-key="${r}"] [role="gridcell"][data-ssg-col-key="${c}"]`);
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, text: el.textContent.trim() };
  }, [rowKey, colKey]);
  const activeKey = () => page.evaluate(() => {
    const a = window.__grid.getActiveCell();
    const el = document.querySelector('[role="gridcell"][aria-selected="true"], .ssg-body-cell--active');
    return JSON.stringify({ active: a, domActive: el?.getAttribute('data-ssg-col-key') || null, bottom: [...document.querySelectorAll('.ssg-root *')].find((e) => /^セル /.test(e.textContent || '') && e.children.length === 0)?.textContent });
  });
  const server = (id) => page.evaluate((id) => window.__server.getServerRow(id), id);
  // 1) 状態のセル(行 3)を選んでから、配送を開閉のボタンで閉じる
  let c = await cell(3, 'status');
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(200);
  console.log('状態を選ぶ:', await activeKey());
  const b = await L.groupBox(page, 'shipping');
  await page.mouse.move(b.x + 30, b.y + b.h / 2);
  await page.click('.ssg-col-group-cell[data-ssg-col-group="shipping"] .ssg-col-group-toggle');
  await page.waitForTimeout(400);
  console.log('配送を閉じた後:', await activeKey());
  await L.shot(page, '16-after-close');
  const before = await server(3);
  await page.keyboard.type('8');
  await page.waitForTimeout(200);
  await L.shot(page, '16-typing');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const after = await server(3);
  const diff = Object.keys(after).filter((k) => after[k] !== before[k]).map((k) => `${k}: ${before[k]} → ${after[k]}`);
  console.log('「8」+ Enter で変わったサーバーの値:', diff.join(', '));
  // 2) 開き直す
  c = await cell(5, 'qty');
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(200);
  console.log('閉じた状態で数量(行5)を選ぶ:', await activeKey());
  await page.mouse.move(b.x + 30, b.y + b.h / 2);
  await page.click('.ssg-col-group-cell[data-ssg-col-group="shipping"] .ssg-col-group-toggle');
  await page.waitForTimeout(400);
  console.log('配送を開いた後:', await activeKey());
  await L.shot(page, '16-after-open');
  // 3) setColumnGroupOpen で
  c = await cell(6, 'memo');
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('money', false));
  await page.waitForTimeout(300);
  console.log('メモ(行6)→ 金額を API で閉じる:', await activeKey());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
