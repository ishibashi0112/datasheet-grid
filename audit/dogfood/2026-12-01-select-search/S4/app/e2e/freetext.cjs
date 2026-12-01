const { open, shot, clickCell, cellText, imeType, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const pop = () => page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => (o.getAttribute('aria-selected') === 'true' ? '*' : '') + o.querySelector('.ssg-select-editor-option-label').textContent).join(','));
  const raw = (k) => page.evaluate((k) => { const rc = window.__rowsChanges.at(-1); return rc ? JSON.stringify(rc.find(r => r.id === k)?.inspector) : '(no change)'; }, k);
  const cases = [
    ['a 新しい名前 Enter', 'IN-00002', async () => { await imeType(page, cdp, 'がいぶ やまかわ', '外部 山川'); await page.waitForTimeout(250); console.log('   list:', await pop()); await page.keyboard.press('Enter'); }],
    ['b 読みだけ打って Enter', 'IN-00003', async () => { await imeType(page, cdp, 'すずき', 'すずき'); await page.waitForTimeout(250); console.log('   list:', await pop()); await page.keyboard.press('Enter'); }],
    ['c 名前(空白なし) Enter', 'IN-00004', async () => { await imeType(page, cdp, 'さとういちろう', '佐藤一郎'); await page.waitForTimeout(250); console.log('   list:', await pop()); await page.keyboard.press('Enter'); }],
    ['c2 名前(全角空白) Tab', 'IN-00005', async () => { await imeType(page, cdp, 'たなか みさき', '田中　美咲'); await page.waitForTimeout(250); await page.keyboard.press('Tab'); }],
    ['d ↓ で候補へ入って Enter', 'IN-00006', async () => { await imeType(page, cdp, 'すずき', 'すずき'); await page.waitForTimeout(250); await page.keyboard.press('ArrowDown'); console.log('   list:', await pop()); await page.keyboard.press('Enter'); }],
    ['e 外のボタンを押す', 'IN-00007', async () => { await imeType(page, cdp, 'ほしの', '星野'); await page.waitForTimeout(250); await page.click('text=設備を入力'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); }],
    ['f 別のセルを押す', 'IN-00008', async () => { await imeType(page, cdp, 'つきの', '月野'); await page.waitForTimeout(250); await clickCell(page, 'IN-00010', 'note'); }],
    ['g 固定行を押す', 'IN-00009', async () => { await imeType(page, cdp, 'ひの', '日野'); await page.waitForTimeout(250); const b = await page.locator('main [data-ssg-pinned=top] [data-ssg-col-key="note"]').first().boundingBox(); await page.mouse.click(b.x + 20, b.y + b.height / 2); }],
    ['h 展開トグルを押す', 'IN-00010', async () => { await imeType(page, cdp, 'みずの', '水野'); await page.waitForTimeout(250); const b = await cellBox(page, 'IN-00010', '__ssg_detail_toggle__'); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }],
    ['i 空にして Enter', 'IN-00011', async () => { await page.keyboard.press('F2'); await page.keyboard.press('Backspace'); await page.waitForTimeout(250); await page.keyboard.press('Enter'); }],
  ];
  for (const [name, key, fn] of cases) {
    const before = await cellText(page, key, 'inspector');
    await clickCell(page, key, 'inspector');
    await fn();
    await page.waitForTimeout(300);
    console.log(name, '| before', before, '| after', JSON.stringify(await cellText(page, key, 'inspector')), '| raw', await raw(key), '| editor', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')));
    if (await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover'))) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  }
  await shot(page, '17-freetext');
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
