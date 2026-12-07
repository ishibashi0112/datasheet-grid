// 欄の中のキー・貼り付け・コピー・Ctrl+Z、欄の無い列での ↑、待つ間の並べ替え
const { open, counts, filters, filterInput, activeCell } = require('../pw/lib.cjs');
(async () => {
  const { browser, context, page, logs } = await open(process.argv[2] || '');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const out = [];
  const fe = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.split(' ')[0]} ${a?.getAttribute('aria-label') ?? ''} val=${a?.value ?? ''}`; });
  const clickBody = async (key, rowOffset = 15) => { const hb = await page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"], .ssg-header-cell[data-ssg-col-key="${key}"]`).last().boundingBox(); await page.mouse.click(hb.x + 20, hb.y + hb.height + rowOffset); await page.waitForTimeout(150); };
  // 1) 欄の無い列(時刻・確認者)で ↑
  for (const k of ['time', 'confirmer']) {
    const hb = await page.locator(`.ssg-header-cell[data-ssg-col-key="${k}"]`).first().boundingBox();
    await page.mouse.click(hb.x + 20, hb.y + hb.height + 40 + 15);
    await page.waitForTimeout(150);
    const ac = await activeCell(page);
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(150);
    out.push(`${k} の 1 行目で ↑: active前=${JSON.stringify(ac)} 後=${JSON.stringify(await activeCell(page))} focus=${await fe()}`);
  }
  // 2) 表のセルを編集 → 欄に打つ → 欄の中で Ctrl+Z
  await clickBody('count');
  await page.keyboard.type('77');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const key0 = await page.evaluate(() => window.__grid.getRowKey(0));
  out.push('1 行目の件数を 77 に: changes=' + await page.evaluate(() => window.__grid.getChanges().cellCount));
  await (await filterInput(page, 'note')).click();
  await page.keyboard.type('要確');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  out.push(`欄の中で Ctrl+Z: 欄=${await (await filterInput(page, 'note')).inputValue()} changes=${await page.evaluate(() => window.__grid.getChanges().cellCount)} f=${JSON.stringify((await filters(page)).columnFilters)}`);
  await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(500);
  // 3) 欄で Ctrl+C / Ctrl+V
  await page.evaluate(() => navigator.clipboard.writeText('表から'));
  await (await filterInput(page, 'note')).click();
  await page.keyboard.type('報告');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  out.push('欄で Ctrl+C の後のクリップボード=' + JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.evaluate(() => navigator.clipboard.writeText('翌日\t要確認\n2行目'));
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  out.push(`TSV を欄へ Ctrl+V: 欄=${JSON.stringify(await (await filterInput(page, 'note')).inputValue())} f=${JSON.stringify((await filters(page)).columnFilters.note ?? null)} changes=${await page.evaluate(() => window.__grid.getChanges().cellCount)}`);
  await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(500);
  // 4) 打った直後(300ms 以内)に列見出しを押して並べ替え
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('田中');
  await page.locator('.ssg-header-cell[data-ssg-col-key="count"]').first().click({ position: { x: 20, y: 10 }, modifiers: ['Shift'] });
  await page.waitForTimeout(700);
  out.push(`打って直ぐに並べ替え: f=${JSON.stringify((await filters(page)).columnFilters.staff ?? null)} sort=${JSON.stringify((await page.evaluate(() => window.__grid.getState().sort)))} shown=${(await counts(page)).shown} 欄=${await (await filterInput(page, 'staff')).inputValue()}`);
  // 5) 打った直後にほかの欄を押す
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('鈴木');
  await (await filterInput(page, 'note')).click();
  await page.keyboard.type('要');
  await page.waitForTimeout(700);
  out.push(`打って直ぐにほかの欄へ: f=${JSON.stringify((await filters(page)).columnFilters)} shown=${(await counts(page)).shown}`);
  // 6) 打った直後に縦にスクロール
  await (await filterInput(page, 'note')).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('本部');
  const box = await page.locator('.ssg-shell').boundingBox();
  await page.mouse.move(box.x + 500, box.y + 400);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(700);
  out.push(`打って直ぐに縦スクロール: f=${JSON.stringify((await filters(page)).columnFilters.note)} shown=${(await counts(page)).shown} scrollTop=${await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)} focus=${await fe()}`);
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 300)).join('\n'));
  await browser.close();
})();
