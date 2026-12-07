const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar, cellBox } = require('./common.cjs');
const G = '[aria-label="発注先"]';
const dlgState = (page) => page.evaluate(() => { const d = document.querySelector('.ssg-note-editor'); if (!d) return null; const t = d.querySelector('textarea'); return { label: d.getAttribute('aria-label'), value: t.value, parent: d.parentElement?.className?.slice(0, 60), focus: document.activeElement === t, rect: d.getBoundingClientRect().toJSON() }; });
const changes = async (page, n) => (await logSince(page, n)).filter((e) => e.kind.includes('suppliers')).map((e) => (e.change ? `${e.kind} ${e.change.type} ${e.change.rowKey}/${e.change.columnKey} ${JSON.stringify(e.change.note?.text ?? null)}` : `${e.kind} ${e.length ?? ''}`));
const modalOpen = (page) => page.evaluate(() => !!document.querySelector('.mantine-Modal-content'));
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  await page.getByRole('button', { name: '発注先', exact: true }).click();
  await page.waitForSelector(`${G} [data-row-key="sup-1"]`, { timeout: 5000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '../shots/19-modal.png' });
  // メニュー
  let n = await logLen(page);
  await rightClick(page, 'sup-2', 'contact', G);
  const menuParent = await page.evaluate(() => { const m = document.querySelector('[role="menu"]'); return m ? { parent: m.parentElement.className.slice(0, 80), inModal: !!m.closest('.mantine-Modal-root, .mantine-Modal-inner'), rect: m.getBoundingClientRect().toJSON() } : null; });
  console.log('メニュー', JSON.stringify(await menuItems(page)), JSON.stringify(menuParent));
  await page.screenshot({ path: '../shots/20-modal-menu.png' });
  { const tb = await page.locator('.mantine-Modal-title').boundingBox(); await page.mouse.click(tb.x + 5, tb.y + 5); } // モーダルの中のメニューの外を押して閉じる
  await page.waitForTimeout(400);
  console.log('外を押した後 モーダル?', await modalOpen(page), 'menu', !!(await menuItems(page)));
  // メニューから行を挿入
  await rightClick(page, 'sup-3', 'name', G);
  await clickMenu(page, '下に行を挿入');
  console.log('挿入', await changes(page, n));
  // メモを編集(既存)
  await rightClick(page, 'sup-2', 'contact', G);
  await clickMenu(page, 'メモを編集');
  await page.waitForTimeout(300);
  console.log('メモ画面', JSON.stringify(await dlgState(page)));
  await page.screenshot({ path: '../shots/21-modal-note.png' });
  await page.getByRole('dialog', { name: /メモ/ }).getByRole('button', { name: '保存' }).click();
  await page.waitForTimeout(300);
  console.log('保存ボタン後: 画面', JSON.stringify(await dlgState(page)), 'モーダル', await modalOpen(page));
  // もう一度開いて書き、モーダルの中の外(タイトル)を押す
  await click(page, 'sup-2', 'contact', {}, G);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+End');
  await page.keyboard.type('。午前中なら可');
  const title = await page.locator('.mantine-Modal-title').boundingBox();
  await page.mouse.click(title.x + 5, title.y + 5);
  await page.waitForTimeout(300);
  console.log('モーダルの中の外を押した', JSON.stringify(await dlgState(page)), await changes(page, n), 'モーダル', await modalOpen(page));
  // 右端の列(リードタイム)でメモ → 位置
  await click(page, 'sup-5', 'leadDays', {}, G);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  const cb = await cellBox(page, 'sup-5', 'leadDays', G);
  console.log('右端のセル', JSON.stringify(cb), 'メモ画面', JSON.stringify(await dlgState(page)), 'viewport', page.viewportSize());
  await page.screenshot({ path: '../shots/22-modal-note-right.png' });
  await page.keyboard.type('繁忙期は +5 日');
  // モーダルの外(オーバーレイ)を押す → モーダルが閉じる?メモは保存される?
  await page.mouse.click(30, 700);
  await page.waitForTimeout(600);
  console.log('オーバーレイを押した: モーダル', await modalOpen(page), 'メモ画面', JSON.stringify(await dlgState(page)), await changes(page, n));
  console.log('notes(suppliers の server)', JSON.stringify(await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 1000)); return window.__mn1.serverLog.filter((l) => l.kind.includes('suppliers')).map((l) => [l.detail.type, l.detail.rowKey, l.detail.columnKey, l.detail.note?.text, l.ok]); })));
  // 開き直して印が残っているか
  await page.getByRole('button', { name: '発注先', exact: true }).click();
  await page.waitForSelector(`${G} [data-row-key="sup-1"]`, { timeout: 5000 });
  await page.waitForTimeout(500);
  console.log('開き直した後の印', await page.evaluate((G) => [...document.querySelectorAll(`${G} .ssg-body-cell--has-note`)].map((c) => `${c.closest('[role="row"]').getAttribute('data-row-key')}/${c.getAttribute('data-ssg-col-key')}`), G));
  console.log('開き直した後の行', await page.evaluate((G) => [...document.querySelectorAll(`${G} [data-pane="center"][data-row-key]`)].map((r) => r.getAttribute('data-row-key')), G));
  // Shift+F10 in modal
  await click(page, 'sup-1', 'name', {}, G);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  console.log('Shift+F10 in modal', JSON.stringify(await menuItems(page)), 'focus', await page.evaluate(() => document.activeElement?.textContent));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  console.log('(開き直した後)Esc 後 モーダル', await modalOpen(page));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
