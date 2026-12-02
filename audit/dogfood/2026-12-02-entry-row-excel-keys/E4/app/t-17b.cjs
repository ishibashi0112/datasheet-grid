const { open, rowsLen, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const fi = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${(a.className || '').toString().slice(0, 20)} ${a.getAttribute('aria-label') || (a.textContent || '').slice(0, 12)}`; });
  const st = async (l) => {
    const s = await page.evaluate(() => {
      const g = window.__e4.dialogGrid();
      const dlg = document.querySelector('dialog');
      return { open: dlg?.open ?? null, act: g?.getActiveCell(), rows: window.__dlgRows, nr: dlg?.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), ed: dlg?.querySelector('[role=group][aria-label$="を編集"]')?.getAttribute('aria-label') ?? null };
    });
    console.log(l.padEnd(34), JSON.stringify(s), 'focus=', await fi());
  };
  await page.getByRole('button', { name: '申請をまとめて入力…' }).focus();
  await k.press('Enter');
  await page.waitForTimeout(300);
  await k.press('Tab'); await k.press('Tab');
  await k.press('ArrowDown');
  await k.type('2026-12-22'); await k.press('Tab');
  await st('draft');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await st('Escape on draft (not editing)');
  await k.type('2026-12-22');
  await st('typing (editing)');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await st('Escape in editor');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await st('Escape on empty new row');
  // 2 行入れて「表へ反映」
  await page.getByRole('button', { name: '申請をまとめて入力…' }).focus();
  await k.press('Enter');
  await page.waitForTimeout(300);
  await k.press('Tab'); await k.press('Tab'); await k.press('ArrowDown');
  await k.type('2026-12-22'); await k.press('Enter');
  await k.type('2026-12-23'); await k.press('Enter');
  await st('2 rows added');
  await page.screenshot({ path: SHOTS + '17c-dialog-2rows.png' });
  // 表へ反映ボタンへ: Tab で
  for (let i = 0; i < 14; i++) { await k.press('Tab'); const f = await fi(); console.log('  tab', i, f); if (f.includes('表へ反映')) break; }
  await st('focus on apply');
  await k.press('Enter');
  await page.waitForTimeout(300);
  console.log('main rows', await rowsLen(page), JSON.stringify(await page.evaluate(() => { const c = window.__e4.grid().getChanges(); return { added: c.addedCount, keys: c.added.map((a) => a.row.date) }; })));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
