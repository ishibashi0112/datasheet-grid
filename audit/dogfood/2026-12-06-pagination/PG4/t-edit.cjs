// 2 ページ目以降でキーボード・IME で直す → 貼り付け・Delete・元に戻す → 保存の中身
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(600);
  const cdp = await context.newCDPSession(page);

  const st = () =>
    page.evaluate(() => {
      const h = window.__pg4.main.current;
      const a = h.getActiveCell();
      return { page: h.getPageInfo().page, active: a, key: a ? h.getRowKey(a.row) : null, focus: document.activeElement?.className };
    });
  const lastChange = () => page.evaluate(() => JSON.stringify(window.__pg4.rowsChanges.slice(-1)[0]));
  const row = (id) => page.evaluate((id) => JSON.stringify(window.__pg4.rows().find((r) => r.id === id)), id);

  // 社員番号の欄から探して 3 ページ目の E0045 へ
  await page.keyboard.press('Tab');
  await page.keyboard.type('E0045');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('after find:', JSON.stringify(await st()));

  // IME オンのまま「山田」と打つ(CDP)
  await cdp.send('Input.imeSetComposition', { text: 'やまだ', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(150);
  const composing = await page.evaluate(() => ({ editor: !!document.querySelector('.ssg-cell-editor, [class*="editor"] input'), imeVal: document.querySelector('.ssg-ime-input')?.value }));
  console.log('composing:', JSON.stringify(composing));
  await page.screenshot({ path: 'shots/07-ime-composing.png' });
  await cdp.send('Input.imeSetComposition', { text: '山田', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(100);
  await cdp.send('Input.insertText', { text: '山田' });
  await page.waitForTimeout(300);
  const editing = await page.evaluate(() => {
    const el = document.activeElement;
    return { tag: el?.tagName, cls: el?.className, value: el?.value, label: el?.getAttribute('aria-label') };
  });
  console.log('after IME commit:', JSON.stringify(editing));
  await page.screenshot({ path: 'shots/08-ime-editing.png' });
  await page.keyboard.type(' 花子');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('E0045 after edit:', await row('E0045'), 'change:', await lastChange(), JSON.stringify(await st()));

  // 内線の列へ → 打ち始め(数字)→ Enter
  await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  console.log('at:', JSON.stringify(await st()));
  await page.keyboard.type('9045');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('E0045:', await row('E0045'), 'change:', await lastChange());

  // メモを Delete
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  console.log('at:', JSON.stringify(await st()));
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  console.log('E0045 after Delete:', await row('E0045'), 'change:', await lastChange());

  // メモを Ctrl+C → 下の 3 セルを Shift+↓ で選んで Ctrl+V
  await page.keyboard.press('ArrowDown');
  await page.evaluate(() => window.__pg4.main.current.setCellValues?.([{ rowKey: 'E0046', columnKey: 'memo', value: '社内報の担当' }]));
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('paste fill change:', await lastChange(), JSON.stringify(await st()));

  // ページの末尾で 3 行の TSV を貼る(はみ出し分はどこへ)
  await page.evaluate(() => navigator.clipboard.writeText('メモ1\nメモ2\nメモ3'));
  await page.keyboard.press('Control+ArrowDown'); // ページの末尾(E0060)
  await page.waitForTimeout(150);
  console.log('at page end:', JSON.stringify(await st()));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('paste 3 rows at page end change:', await lastChange());
  console.log('E0060', await row('E0060'), 'E0061', await row('E0061'), 'E0062', await row('E0062'));

  // 別のページへ移ってから Ctrl+Z
  await page.locator('.app > .grid-wrap .ssg-pager-button--page[aria-label="ページ 5"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('moved to page 5:', JSON.stringify(await st()));
  // 表へ戻る(Shift+Tab)
  for (let i = 0; i < 10; i++) {
    const c = await page.evaluate(() => document.activeElement?.className || '');
    if (c.includes('ssg-ime-input') || c.includes('ssg-shell')) break;
    await page.keyboard.press('Shift+Tab');
  }
  console.log('back in grid:', JSON.stringify(await st()));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('after undo:', JSON.stringify(await st()), 'change:', await lastChange());
  console.log('E0060', await row('E0060'));

  // 保存の中身
  const changes = await page.evaluate(() => {
    const c = window.__pg4.main.current.getChanges();
    return c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join(',')}`);
  });
  console.log('getChanges:', JSON.stringify(changes));
  await page.locator('.actions button', { hasText: '保存' }).click();
  await page.waitForTimeout(1200);
  const saves = await page.evaluate(() => window.__pg4Server.saves.map((s) => s.map((r) => `${r.id}:${r.columnKeys.join(',')}:${r.row.name}/${r.row.ext}/${r.row.memo}`)));
  console.log('server saves:', JSON.stringify(saves, null, 1));
  console.log('status:', await page.locator('.status').textContent());
  console.log('getChanges after save:', await page.evaluate(() => window.__pg4.main.current.getChanges().rowCount));
  console.log('all rowsChanges:', JSON.stringify(await page.evaluate(() => window.__pg4.rowsChanges)));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
