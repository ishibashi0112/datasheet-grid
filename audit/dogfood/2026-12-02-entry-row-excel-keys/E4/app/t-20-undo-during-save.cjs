const { open, changes, rowsLen, SHOTS } = require('./t-common.cjs');
(async () => {
  for (const scenario of ['undo-add', 'undo-delete']) {
    const { browser, page, logs } = await open();
    const k = page.keyboard;
    await page.evaluate(() => { window.__e4.server.settings.delayMs = 2000; window.__e4.server.settings.failEvery = 0; });
    const brief = async (l) => {
      const c = await changes(page);
      const srv = await page.evaluate(() => window.__e4.server.snapshot().length);
      console.log(scenario, l.padEnd(22), `rows=${await rowsLen(page)} server=${srv} added=[${c.added.map((a) => a.row.date).join(', ')}] upd=${c.rowCount} removed=[${c.removed.map((r) => r.key).join(', ')}] has5=${await page.evaluate(() => window.__e4.rows().some((r) => r.id === 'att-000005'))}`);
    };
    if (scenario === 'undo-add') {
      await page.locator('.ssg-shell').focus();
      await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
      await k.type('2026-12-18'); await k.press('Enter');
      await brief('added');
      await page.getByRole('button', { name: '保存' }).click();
      await page.locator('.ssg-shell').focus();
      await k.press('Control+z');
      await brief('Ctrl+Z during save');
    } else {
      await page.locator('.ssg-body-row[aria-rowindex="6"] .ssg-body-cell').nth(2).click();
      await k.press('Shift+Space');
      await page.getByRole('button', { name: '選んだ行を消す' }).click();
      await brief('deleted row 5');
      await page.getByRole('button', { name: '保存' }).click();
      await page.locator('.ssg-shell').focus();
      await k.press('Control+z');
      await brief('Ctrl+Z during save');
    }
    await page.waitForTimeout(2300);
    await brief('after save');
    await page.screenshot({ path: SHOTS + `20-${scenario}.png` });
    await browser.close();
    console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  }
})();
