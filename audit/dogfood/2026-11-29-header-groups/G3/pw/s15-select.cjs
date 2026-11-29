const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const sel = () => page.evaluate(() => JSON.stringify({ sel: window.__grid.getSelection(), active: window.__grid.getActiveCell() }));
  const bottom = () => page.evaluate(() => document.querySelector('.ssg-root')?.innerText.split('\n').slice(-6).join(' | '));
  // 配送の見出しを押す
  let b = await L.groupBox(page, 'shipping');
  await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
  await page.waitForTimeout(300);
  console.log('配送を押す:', await sel());
  await L.shot(page, '15-select-shipping');
  // Shift + 金額
  b = await L.groupBox(page, 'money');
  await page.keyboard.down('Shift');
  await page.mouse.click(b.x + b.w / 2 + 40, b.y + b.h / 2);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log('Shift+金額:', await sel());
  // 連絡先 → 押したまま横へ住所まで
  b = await L.groupBox(page, 'contactInfo');
  const addr = await L.headerBox(page, 'address');
  await L.dragFrom(page, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, { x: addr.x + 50, y: b.y + b.h / 2 });
  console.log('連絡先から住所まで引く:', await sel());
  await L.shot(page, '15-drag-select');
  // コピー(読み込み済みの行だけ)
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(300);
  const txt = await page.evaluate(() => navigator.clipboard.readText());
  console.log('コピー行数:', txt.split('\n').length, JSON.stringify(txt.slice(0, 120)));
  // 閉じたグループの見出しを押す
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  b = await L.groupBox(page, 'shipping');
  await page.mouse.click(b.x + 10, b.y + b.h - 6);
  await page.waitForTimeout(300);
  console.log('閉じた配送を押す:', await sel());
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(300);
  console.log('配送を開いた後:', await sel());
  // 幅: 金額の右端を引く
  const widthsOf = () => page.evaluate(() => ['qty', 'unitPrice', 'amount', 'address', 'deliveryDate', 'status'].map((k) => `${k}=${Math.round(document.querySelector(`[role="columnheader"][data-ssg-col-key="${k}"]`)?.getBoundingClientRect().width)}`).join(' '));
  console.log('幅 前:', await widthsOf());
  b = await L.groupBox(page, 'money');
  await L.dragFrom(page, { x: b.x + b.w - 2, y: b.y + b.h / 2 }, { x: b.x + b.w + 150, y: b.y + b.h / 2 });
  console.log('金額の右端 +150:', await widthsOf(), JSON.stringify(await page.evaluate(() => window.__grid.getState().columnWidths)));
  b = await L.groupBox(page, 'money');
  await L.dragFrom(page, { x: b.x + b.w - 2, y: b.y + b.h / 2 }, { x: b.x + 20, y: b.y + b.h / 2 });
  console.log('金額の右端 → 左端近く:', await widthsOf(), JSON.stringify(await page.evaluate(() => window.__grid.getState().columnWidths)));
  // 閉じた配送の右端を引く
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  b = await L.groupBox(page, 'shipping');
  await L.dragFrom(page, { x: b.x + b.w - 2, y: b.y + b.h / 2 }, { x: b.x + b.w + 60, y: b.y + b.h / 2 });
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(300);
  console.log('閉じた配送の右端 +60 → 開く:', await widthsOf());
  // ダブルクリック
  b = await L.groupBox(page, 'shipping');
  await page.mouse.dblclick(b.x + b.w - 2, b.y + b.h / 2);
  await page.waitForTimeout(500);
  console.log('配送の右端をダブルクリック:', await widthsOf());
  await L.shot(page, '15-after-resize');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
