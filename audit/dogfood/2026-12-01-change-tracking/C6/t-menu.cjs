// 右クリックの revertItems の中身の組み合わせ
const L = require('./lib.cjs');
const { launch, cell } = L;
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=1&n=2000`);
  const items = async (rowKey, col, label) => {
    await cell(page, rowKey, col).click({ button: 'right' });
    await page.waitForTimeout(300);
    const it = await page.locator('.ssg-menu-panel [role="menuitem"]').allTextContents();
    console.log(label.padEnd(44), JSON.stringify(it));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  };
  // 行 1000001: 担当者だけ直す / 行 1000002: 担当者と数量
  await cell(page, 1000001, 'staff').dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('西村'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'staff').dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('東'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'qty').click(); await page.keyboard.type('5'); await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await cell(page, 1000010, 'date').click();
  await items(1000001, 'staff', '1 セルだけ未保存の行の、そのセル');
  await items(1000001, 'customer', '1 セルだけ未保存の行の、別のセル');
  await items(1000002, 'staff', '2 セル未保存の行の、未保存のセル');
  await items(1000002, 'customer', '2 セル未保存の行の、別のセル');
  await items(1000003, 'staff', '未保存の無い行');
  // 範囲(1000001〜1000003 × 担当者)を選んで
  await cell(page, 1000001, 'staff').click(); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await items(1000002, 'staff', '範囲の中の未保存のセル');
  await cell(page, 1000001, 'staff').click(); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await items(1000003, 'staff', '範囲の中の未保存でないセル');
  // 1 セルだけの範囲 = 押したセル
  await cell(page, 1000001, 'staff').click();
  await items(1000001, 'staff', 'アクティブセル = 押したセル');
  // 行番号
  const rh = page.locator('.ssg-body-row[data-row-key="1000002"] .ssg-row-header-cell').first();
  await rh.click({ button: 'right' }); await page.waitForTimeout(300);
  console.log('行番号(2 セル未保存)'.padEnd(44), JSON.stringify(await page.locator('.ssg-menu-panel [role="menuitem"]').allTextContents()));
  await page.keyboard.press('Escape');
  const rh1 = page.locator('.ssg-body-row[data-row-key="1000001"] .ssg-row-header-cell').first();
  await rh1.click({ button: 'right' }); await page.waitForTimeout(300);
  console.log('行番号(1 セル未保存)'.padEnd(44), JSON.stringify(await page.locator('.ssg-menu-panel [role="menuitem"]').allTextContents()));
  console.log(logs.join('\n'));
  await browser.close();
})();
