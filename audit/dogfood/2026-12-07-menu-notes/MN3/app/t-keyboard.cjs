const { open, activeInfo, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('rows=2000&failRate=0');
  const out = [];
  const ok = (label, cond, extra = '') => { const s = `${cond ? 'OK ' : 'NG '} ${label} ${extra}`; out.push(s); console.log(s); };
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  // 1) Tab でグリッドへ
  await page.mouse.click(700, 15); // ページの何もない所(見出しの横)
  let n = 0, f;
  for (; n < 40; n++) {
    await page.keyboard.press('Tab');
    f = await activeInfo(page);
    if (f.cls && f.cls.includes('ssg-shell')) break;
  }
  ok('Tab reaches grid', f.cls && f.cls.includes('ssg-shell'), `tabs=${n + 1} ${JSON.stringify(f)} active=${JSON.stringify(await g(() => window.__mn3.grid().getActiveCell()))}`);
  await page.screenshot({ path: 'shots/kb-tab-in.png' });
  // 2) 矢印で移動 → 範囲
  await page.keyboard.press('ArrowDown');
  ok('arrow sets active cell', true, JSON.stringify(await g(() => window.__mn3.grid().getActiveCell())));
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  const sel = await g(() => window.__mn3.grid().getSelection());
  ok('range by keyboard', true, JSON.stringify(sel));
  // 3) Shift+F10
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  let m = await menuItems(page);
  f = await activeInfo(page);
  ok('Shift+F10 opens, focus on first item', m.items && f.role === 'menuitem', `${JSON.stringify(f)} ${m.items && m.items[0]}`);
  // 名前
  const names = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem]')].map((e) => e.getAttribute('aria-label') || null));
  ok('aria-label on items (should be null if name from content)', true, JSON.stringify(names));
  for (const name of ['切り取り', 'コピー', '貼り付け', '内容を消す', 'メモを追加', '上に 3 行を挿入', '3 行を削除']) {
    const c = await page.getByRole('menuitem', { name, exact: true }).count();
    ok(`getByRole menuitem exact "${name}"`, c === 1, `count=${c}`);
  }
  const snap = await page.locator('[role=menu]').ariaSnapshot();
  console.log('--- aria snapshot of menu\n' + snap);
  // 4) ↓ でコピー → Enter
  await page.keyboard.press('ArrowDown');
  f = await activeInfo(page);
  const focusedText = await page.evaluate(() => document.activeElement.textContent);
  ok('ArrowDown to コピー', focusedText.startsWith('コピー'), focusedText);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const expected = await g(() => { const r = window.__mn3.rows(); return [1, 2, 3].map((i) => [r[i].memo, String(r[i].amount)].join('\t')).join('\n'); });
  ok('copy via keyboard menu', clip.replace(/\r/g, '') === expected, JSON.stringify(clip));
  f = await activeInfo(page);
  ok('focus back to grid after item', f.cls && f.cls.includes('ssg-shell'), JSON.stringify(f));
  // 5) Home / End / 端で回る / 頭文字
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  await page.keyboard.press('End');
  let t = await page.evaluate(() => document.activeElement.textContent);
  ok('End → last', t.includes('降順'), t);
  await page.keyboard.press('ArrowDown');
  t = await page.evaluate(() => document.activeElement.textContent);
  ok('ArrowDown wraps to first', t.startsWith('切り取り'), t);
  await page.keyboard.press('ArrowUp');
  t = await page.evaluate(() => document.activeElement.textContent);
  ok('ArrowUp wraps to last', t.includes('降順'), t);
  await page.keyboard.press('Home');
  t = await page.evaluate(() => document.activeElement.textContent);
  ok('Home → first', t.startsWith('切り取り'), t);
  const rowsBefore = await g(() => window.__mn3.rowsChanges.length);
  await page.keyboard.press('k');
  await page.waitForTimeout(200);
  t = await page.evaluate(() => document.activeElement.textContent);
  const menuStill = await page.evaluate(() => !!document.querySelector('[role=menu]'));
  const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor, [class*="editor"] input, textarea.ssg-editor'));
  ok('letter key in menu: menu stays / no edit starts', menuStill && !editing && (await g(() => window.__mn3.rowsChanges.length)) === rowsBefore, `focus=${t} menu=${menuStill} editing=${editing}`);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  ok('Space executes (on first item = cut)', true, `menu after space=${await page.evaluate(() => !!document.querySelector('[role=menu]'))} clip=${JSON.stringify(await page.evaluate(() => navigator.clipboard.readText()))}`);
  await page.keyboard.press('Escape'); // 切り取りの点線をやめる
  await page.waitForTimeout(200);
  // 6) Tab で閉じる
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  f = await activeInfo(page);
  ok('Tab closes menu → grid', !(await page.evaluate(() => !!document.querySelector('[role=menu]'))) && f.cls && f.cls.includes('ssg-shell'), JSON.stringify(f));
  // 7) メニューキー
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(300);
  ok('ContextMenu key opens', !!(await page.evaluate(() => document.querySelector('[role=menu]'))));
  // メモを追加 を矢印で選ぶ
  for (let i = 0; i < 8; i++) {
    t = await page.evaluate(() => document.activeElement.textContent);
    if (t.startsWith('メモ')) break;
    await page.keyboard.press('ArrowDown');
  }
  t = await page.evaluate(() => document.activeElement.textContent);
  const ks = await page.evaluate(() => document.activeElement.getAttribute('aria-keyshortcuts'));
  ok('reach メモを追加 by arrows', t.startsWith('メモを追加'), `${t} keyshortcuts=${ks}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  f = await activeInfo(page);
  const dl = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && { name: d.getAttribute('aria-label'), modal: d.getAttribute('aria-modal'), labelledby: d.getAttribute('aria-labelledby') }; });
  ok('menu → note dialog, focus textarea', f.tag === 'TEXTAREA' && dl, `${JSON.stringify(f)} ${JSON.stringify(dl)}`);
  const active = await g(() => window.__mn3.grid().getActiveCell());
  await page.keyboard.type('キーボードだけで書いたメモ');
  // Tab の順(中)
  await page.keyboard.press('Tab');
  let f2 = await activeInfo(page);
  await page.keyboard.press('Tab');
  let f3 = await activeInfo(page);
  ok('Tab order in dialog', true, `1st Tab=${JSON.stringify(f2)} 2nd Tab=${JSON.stringify(f3)} dialogOpen=${await page.evaluate(() => !!document.querySelector('[role=dialog]'))}`);
  await page.screenshot({ path: 'shots/kb-note-tab.png' });
  const ch = await g(() => window.__mn3.noteChanges.slice(-1)[0]?.change);
  ok('after Tab out of dialog: saved?', true, JSON.stringify(ch));
  // 8) Shift+F2 で書いて Ctrl+Enter → 戻り先
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  f = await activeInfo(page);
  console.log('focus before Shift+F2', JSON.stringify(f));
  if (!(f.cls && f.cls.includes('ssg-shell'))) await page.evaluate(() => window.__mn3.grid().focus());
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('書き直した');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  f = await activeInfo(page);
  ok('Ctrl+Enter → focus to grid, same active cell', f.cls && f.cls.includes('ssg-shell') && JSON.stringify(await g(() => window.__mn3.grid().getActiveCell())) === JSON.stringify(active), `${JSON.stringify(f)} active=${JSON.stringify(await g(() => window.__mn3.grid().getActiveCell()))} was=${JSON.stringify(active)}`);
  ok('last change', true, JSON.stringify(await g(() => window.__mn3.noteChanges.slice(-1)[0]?.change)));
  // aria-description of active cell
  const desc = await page.evaluate(() => { const id = document.activeElement.getAttribute('aria-activedescendant'); const el = id && document.getElementById(id); return el && { desc: el.getAttribute('aria-description'), role: el.getAttribute('role') }; });
  ok('active cell aria-description has note', desc && desc.desc && desc.desc.includes('書き直した'), JSON.stringify(desc));
  // 9) キーで行を削除 → フォーカス
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  for (let i = 0; i < 10; i++) {
    t = await page.evaluate(() => document.activeElement.textContent);
    if (t.includes('削除') && !t.includes('メモ')) break;
    await page.keyboard.press('ArrowDown');
  }
  const keyBefore = await g(() => window.__mn3.grid().getRowKey(window.__mn3.grid().getActiveCell().row));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  f = await activeInfo(page);
  ok('delete row via keyboard → focus grid', f.cls && f.cls.includes('ssg-shell'), `${JSON.stringify(f)} active=${JSON.stringify(await g(() => window.__mn3.grid().getActiveCell()))} deleted=${keyBefore} exists=${await g((k) => window.__mn3.rows().some((r) => r.id === k), keyBefore)}`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
