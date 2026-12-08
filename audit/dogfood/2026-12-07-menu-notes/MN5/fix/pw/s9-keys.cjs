// キーボードだけの流れと読み上げの名前・axe
const L = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await L.setup('');
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  await L.clickCell(page, 'H-000003', 'staff');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  out('sel', await page.evaluate(() => window.__mn5.grid.getSelection()));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  out('menu', await L.menuItems(page));
  out('menu a11y', { label: await page.locator('.ssg-menu-panel').getAttribute('aria-label'), copy: await page.getByRole('menuitem', { name: 'コピー' }).count(), copyKeys: await page.getByRole('menuitem', { name: 'コピー' }).getAttribute('aria-keyshortcuts'), del: await page.getByRole('menuitem', { name: '3 行を削除' }).count(), note: await page.getByRole('menuitem', { name: 'メモを追加' }).getAttribute('aria-keyshortcuts') });
  // axe(メニュー)
  await page.addScriptTag({ content: fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd()] }), 'utf8') });
  const axeMenu = await page.evaluate(async () => { const r = await axe.run(document.querySelector('.ssg-menu-panel')); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help })); });
  out('axe menu', axeMenu);
  await page.keyboard.press('ArrowDown'); // コピー
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out('clipboard', await L.readClipboard(page));
  out('focus after copy', await L.activeInfo(page));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown'); // 切り取り→コピー→貼り付け→(区切り飛ばし)上に 3 行
  out('focused item', (await L.activeInfo(page)).text);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('rows after insert', await L.idsAround(page, 1, 1, 6));
  out('active after insert', await page.evaluate(() => window.__mn5.grid.getActiveCell()));
  out('focus after insert', await L.activeInfo(page));
  // 入れた行にキーで書く
  await page.keyboard.type('kb');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out('typed into inserted', (await L.rowsInfo(page, [])).head.slice(0, 6));
  // Shift+F2 でメモ → Ctrl+Enter → 戻り先
  await page.keyboard.press('ArrowUp');
  const ac0 = await page.evaluate(() => window.__mn5.grid.getActiveCell());
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  const dlg = page.getByRole('dialog');
  out('dialog a11y', { count: await dlg.count(), name: await dlg.getAttribute('aria-label'), textboxName: await page.getByRole('textbox', { name: 'メモの文' }).count(), describedby: await page.locator('.ssg-note-editor-input').getAttribute('aria-describedby') });
  const axeDlg = await page.evaluate(async () => { const r = await axe.run(document.querySelector('[role="dialog"]')); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help })); });
  out('axe dialog', axeDlg);
  await page.keyboard.type('キーボードだけで書いた');
  // Tab で動く先(フォーカスの閉じ込め)
  const tabs = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); tabs.push((await L.activeInfo(page))); }
  out('tab order in dialog', tabs.map((t) => t.tag + ':' + t.text));
  await page.locator('.ssg-note-editor-input').focus();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  out('after save focus', await L.activeInfo(page));
  out('active same?', { before: ac0, after: await page.evaluate(() => window.__mn5.grid.getActiveCell()) });
  await page.keyboard.press('ArrowRight');
  out('arrow works', await page.evaluate(() => window.__mn5.grid.getActiveCell()));
  // アクティブセルの読み上げの説明
  out('aria-description of noted cell', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--has-note')].map((c) => c.getAttribute('aria-description')).slice(0, 3)));
  // 強制カラー
  await page.emulateMedia({ forcedColors: 'active' });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s9-forced-menu.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s9-forced-note.png' });
  await page.keyboard.press('Escape');
  console.log('LOGS', logs.join('\n'));
  await browser.close();
})();
