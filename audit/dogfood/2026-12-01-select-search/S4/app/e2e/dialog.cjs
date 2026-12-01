const { open, shot, clickCell, cellText, visibleOption, imeType, partQueryFor } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  await page.click('text=ダイアログで開く');
  await page.waitForTimeout(400);
  const D = 'dialog';
  console.log('dialog open', await page.evaluate(() => document.querySelector('dialog').open));
  await clickCell(page, 'IN-00003', 'equipmentId', { gridSel: D, dbl: true });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); return { parentIsDialog: p?.parentElement?.tagName, inDialog: !!p?.closest('dialog'), rect: p?.getBoundingClientRect().toJSON() }; });
  console.log('popover', info);
  const vo = await visibleOption(page, 2);
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role=option]')?.id, [vo.x, vo.y]);
  console.log('topmost at option?', hit === vo.id, vo.text);
  await shot(page, '14-dialog-open');
  await page.mouse.click(vo.x, vo.y);
  await page.waitForTimeout(300);
  console.log('dialog cell', await cellText(page, 'IN-00003', 'equipmentId', D), '| main cell', await cellText(page, 'IN-00003', 'equipmentId'));
  // 打って選ぶ(IME)
  await clickCell(page, 'IN-00004', 'equipmentId', { gridSel: D });
  await imeType(page, cdp, 'れいきゃくとう', '冷却塔');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('dialog IME commit', await cellText(page, 'IN-00004', 'equipmentId', D), await cellText(page, 'IN-00004', 'location', D));
  // loadOptions in dialog
  const eq = await cellText(page, 'IN-00005', 'equipmentId', D);
  const [k, t] = partQueryFor(eq);
  // 交換部品の列は見えているか
  let pb = await page.locator(`dialog [data-row-key="IN-00005"] [data-ssg-col-key="partId"]`).first().boundingBox();
  console.log('part cell in dialog', pb);
  if (pb) {
    await page.mouse.click(pb.x + 30, pb.y + pb.height / 2);
    await imeType(page, cdp, k, t);
    await page.waitForTimeout(1000);
    await shot(page, '14b-dialog-part');
    const vo2 = await visibleOption(page, 0);
    console.log('part list in dialog', vo2 && vo2.text, await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')?.closest('dialog')));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    console.log('part cell', await cellText(page, 'IN-00005', 'partId', D));
  }
  // Escape: 編集中 → 取り消し(ダイアログは閉じない)→ もう一度で閉じる
  await clickCell(page, 'IN-00006', 'equipmentId', { gridSel: D });
  await page.keyboard.type('CT', { delay: 20 });
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc1 dialog open', await page.evaluate(() => document.querySelector('dialog').open), 'editor', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc2 dialog open', await page.evaluate(() => document.querySelector('dialog').open));
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
