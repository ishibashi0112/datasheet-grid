const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const rowsAt = (idx) => page.evaluate((idx) => idx.map((i) => window.__e4.rows()[i]), idx);
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  // A: 日付だけの範囲
  await page.locator('.ssg-body-row[aria-rowindex="5"] .ssg-body-cell').nth(0).click();
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown');
  console.log('A sel', await sel(), 'act', JSON.stringify(await active(page)));
  await k.press('Control+;');
  console.log('A ->', JSON.stringify((await rowsAt([3, 4, 5])).map((r) => r.date)));
  // B: 日付 + 社員の範囲
  await page.locator('.ssg-body-row[aria-rowindex="11"] .ssg-body-cell').nth(0).click();
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowRight');
  console.log('B sel', await sel());
  await k.press('Control+;');
  console.log('B ->', JSON.stringify((await rowsAt([9, 10])).map((r) => [r.date, r.employee])));
  // C: マウスでドラッグ選択した範囲(日付 + 社員)
  const c1 = page.locator('.ssg-body-row[aria-rowindex="21"] .ssg-body-cell').nth(0);
  const c2 = page.locator('.ssg-body-row[aria-rowindex="22"] .ssg-body-cell').nth(1);
  const b1 = await c1.boundingBox(); const b2 = await c2.boundingBox();
  await page.mouse.move(b1.x + 10, b1.y + 10); await page.mouse.down(); await page.mouse.move(b2.x + 10, b2.y + 10, { steps: 5 }); await page.mouse.up();
  console.log('C sel', await sel());
  await k.press('Control+;');
  console.log('C ->', JSON.stringify((await rowsAt([19, 20])).map((r) => [r.date, r.employee])));
  // D: 出勤(text)+ 退勤(text)の範囲
  await page.locator('.ssg-body-row[aria-rowindex="31"] .ssg-body-cell').nth(2).click();
  await k.press('Shift+ArrowRight');
  await k.press('Control+;');
  console.log('D text cols ->', JSON.stringify((await rowsAt([29])).map((r) => [r.clockIn, r.clockOut])));
  // E: 入力行の日付で Ctrl+;
  await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  console.log('E act', JSON.stringify(await active(page)));
  await k.press('Control+;');
  await page.waitForTimeout(100);
  console.log('E new row ->', await rowsLen(page), await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')), JSON.stringify(await active(page)));
  // F: 入力行で Ctrl+D
  await k.press('Tab');
  await k.press('Control+d');
  await page.waitForTimeout(100);
  console.log('F new row Ctrl+D ->', await rowsLen(page), await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')), JSON.stringify(await active(page)));
  await page.screenshot({ path: SHOTS + '09-newrow-excelkeys.png' });
  // G: 入力行で Shift+Space
  await k.press('Shift+Space');
  console.log('G new row Shift+Space sel', await sel());
  // H: 入力行で Ctrl+V(1 行)
  await page.evaluate(() => navigator.clipboard.writeText('2026-12-20\t高橋 翔\t09:10\t18:20\t45\t在宅\tpasted'));
  await k.press('Home');
  await k.press('Control+v');
  await page.waitForTimeout(100);
  console.log('H paste on new row ->', await rowsLen(page), JSON.stringify((await page.evaluate(() => window.__e4.rows().slice(-1)))), await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')), JSON.stringify(await active(page)));
  const c = await changes(page);
  console.log('changes', c.rowCount, c.cellCount, c.addedCount, JSON.stringify(c.added.map((a) => a.row)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
