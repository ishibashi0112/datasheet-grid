const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? `${a.getAttribute('role') || a.tagName}:${(a.querySelector?.('.ssg-menu-label')?.textContent ?? a.textContent ?? '').slice(0, 20)}` : null; });
const menuRect = (page) => page.evaluate(() => document.querySelector('[role="menu"]')?.getBoundingClientRect().toJSON());
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  await click(page, 'part-3', 'name');
  const cb = await require('./common.cjs').cellBox(page, 'part-3', 'name');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  console.log('Shift+F10: フォーカス', await focused(page), 'menu', JSON.stringify(await menuRect(page)), 'cell', JSON.stringify(cb));
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'End', 'ArrowDown', 'Home', 'ArrowUp']) { await page.keyboard.press(k); console.log(' ', k, '→', await focused(page)); }
  // 頭文字(Excel は下線のアクセスキー、ほかのメニューは頭文字で移る)
  await page.keyboard.press('Home');
  await page.keyboard.type('メ');
  console.log('  「メ」→', await focused(page));
  await page.keyboard.press('KeyN');
  console.log('  N →', await focused(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('Esc: menu', !!(await menuItems(page)), 'フォーカス', await focused(page), 'bar', await bar(page));
  // メニューキー
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(250);
  console.log('ContextMenu キー: menu', !!(await menuItems(page)), await focused(page));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('Tab: menu', !!(await menuItems(page)), 'フォーカス', await focused(page));
  // キーボードだけで範囲を選び、メニュー → 下に 2 行を挿入
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  console.log('範囲', await bar(page));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  console.log(JSON.stringify(await menuItems(page)));
  // 「下に 2 行を挿入」まで ↓
  for (let i = 0; i < 6; i++) { const f = await focused(page); if (f.includes('下に')) break; await page.keyboard.press('ArrowDown'); }
  console.log('選んだ', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const ids = (await page.evaluate(() => window.__mn1.rows().map((r) => r.id))).slice(0, 8);
  console.log('挿入後', ids, 'bar', await bar(page), 'フォーカス', await focused(page));
  // そのまま値を打つ
  await page.keyboard.type('新規部品A');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('打った後', JSON.stringify((await page.evaluate(() => window.__mn1.rows().slice(3, 6).map((r) => [r.id, r.name])))), await bar(page));
  // Shift+F2 → 書く → Ctrl+Enter → フォーカスの戻り先
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('仮登録。品番は後で');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('メモ後 フォーカス', await focused(page), 'bar', await bar(page));
  await page.keyboard.press('ArrowRight');
  console.log('→ で動く?', await bar(page));
  // Enter で開いたメニュー項目「メモを追加」の後
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  for (let i = 0; i < 12; i++) { const f = await focused(page); if (f.includes('メモ')) break; await page.keyboard.press('ArrowDown'); }
  console.log('メモ項目', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('メニューから開いたメモ画面のフォーカス', await focused(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('Esc 後 フォーカス', await focused(page), await bar(page));
  // 行番号のメニューはキーで開かない(ドキュメント)
  // Space で実行
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown'); // 切り取り
  await page.keyboard.press('ArrowDown'); // コピー
  console.log('Space 前', await focused(page));
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  console.log('Space でコピー: menu', !!(await menuItems(page)), 'clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
