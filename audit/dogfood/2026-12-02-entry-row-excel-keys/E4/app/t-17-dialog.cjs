const { open, rowsLen, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const fi = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${(a.className || '').toString().slice(0, 30)} ${a.getAttribute('aria-label') || (a.textContent || '').slice(0, 12)}`; });
  const st = async (l) => {
    const s = await page.evaluate(() => {
      const g = window.__e4.dialogGrid();
      const dlg = document.querySelector('dialog');
      return { open: dlg?.open ?? null, act: g?.getActiveCell(), rows: (window.__dlgRows || null), nr: dlg?.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), ed: dlg?.querySelector('[role=group][aria-label$="を編集"]')?.getAttribute('aria-label') ?? null };
    });
    console.log(l.padEnd(30), JSON.stringify(s), 'focus=', await fi());
  };
  // キーボードでダイアログを開く
  await page.getByRole('button', { name: '申請をまとめて入力…' }).focus();
  await k.press('Enter');
  await page.waitForTimeout(300);
  await st('opened');
  await page.screenshot({ path: SHOTS + '17a-dialog.png' });
  for (let i = 0; i < 6; i++) { await k.press('Tab'); await st('Tab ' + (i + 1)); if ((await fi()).includes('ssg-ime')) break; }
  await k.press('ArrowDown');
  await st('ArrowDown');
  await k.press('End');
  await st('End (empty new row, last col)');
  await k.press('Tab');
  await st('Tab on empty new row last col');
  await k.press('Shift+Tab');
  await st('Shift+Tab back');
  await k.press('Home');
  await k.type('2026-12-22'); await k.press('Tab');
  await st('draft');
  await k.press('End');
  await k.press('Tab');
  await page.waitForTimeout(200);
  await st('Tab on draft last col (not editing)');
  await page.screenshot({ path: SHOTS + '17b-dialog-after-tab.png' });
  // 戻って、もう 1 行を Escape で
  await k.press('Shift+Tab'); await page.waitForTimeout(100);
  await st('Shift+Tab back');
  await k.press('Home');
  await k.type('2026-12-23'); await k.press('Tab');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await st('Escape on draft (not editing)');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await st('Escape again');
  console.log('main rows', await rowsLen(page));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
