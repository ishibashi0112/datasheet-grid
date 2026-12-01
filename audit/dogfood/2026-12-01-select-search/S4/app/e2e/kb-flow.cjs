const { open, shot, clickCell, cellText } = require('./lib.cjs');
const act = () => (globalThis.__page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.toString().slice(0,40)} role=${a?.getAttribute('role')} label=${a?.getAttribute('aria-label')} val=${a?.value ?? ''}`; }));
(async () => {
  const { browser, page, logs } = await open();
  globalThis.__page = page;
  // ツールバーの「遅延」の select にフォーカスしてから Tab でグリッドへ
  await page.focus('select');
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press('Tab');
    const a = await act();
    console.log(`Tab${i} →`, a);
    if (a.includes('ssg-ime-input') || a.includes('role=grid')) break;
  }
  // 矢印で最初のセル → 設備の列へ
  await page.keyboard.press('ArrowDown');
  console.log('active', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  await page.keyboard.press('ArrowRight');
  console.log('active', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  // 「設備」までは?
  const colEq = await page.evaluate(() => window.__getGrid()?.getColIndex('equipmentId'));
  console.log('colIndex equipment', colEq);
  for (let i = 0; i < 5; i++) {
    const a = await page.evaluate(() => window.__getGrid()?.getActiveCell());
    if (a.col >= colEq) break;
    await page.keyboard.press('ArrowRight');
  }
  console.log('active at eq', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  // 旧コードで探す: 旧B0104 (EQ-0005 の旧コード)
  await page.keyboard.type('b0107', { delay: 60 });
  await page.waitForTimeout(300);
  console.log('typed', await act(), await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  console.log('after Tab', await act(), await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  const rowKey = await page.evaluate(() => { const a = window.__getGrid().getActiveCell(); return document.querySelector(`[data-row-index="${a.row}"]`)?.getAttribute('data-row-key'); });
  console.log('row', rowKey, 'eq=', await cellText(page, rowKey, 'equipmentId'), 'loc=', await cellText(page, rowKey, 'location'));
  // 設置場所は読み取り専用 → Tab で点検者へ
  await page.keyboard.press('Tab');
  console.log('active', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  // 点検者: 読みで「すずき」→ Enter
  await page.keyboard.type('suzuki', { delay: 40 });
  await page.waitForTimeout(300);
  console.log('inspector typed', await act(), await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  console.log('after down', await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  // ひらがなを IME で確定して探す
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'すずき', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(100);
  console.log('composing', await act());
  await cdp.send('Input.insertText', { text: 'すずき' });
  await page.waitForTimeout(300);
  console.log('ime committed', await act(), await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))));
  await shot(page, '06-inspector-ime');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  console.log('inspector cell', await cellText(page, rowKey, 'inspector'), await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  // 結果: search なし select。打つ「要」→ タイプアヘッド?
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('result editor', await act(), await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))));
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(250);
  console.log('result', await cellText(page, rowKey, 'result'), 'next', await cellText(page, rowKey, 'nextDate'), 'date', await cellText(page, rowKey, 'date'));
  // 次回点検日 (読み取り専用) → Tab → 交換部品
  await page.keyboard.press('Tab');
  console.log('active', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  await page.keyboard.type('ベ', { delay: 40 }).catch(e => console.log('type err', e.message));
  await page.waitForTimeout(200);
  console.log('part typed', await act());
  await page.waitForTimeout(900);
  console.log('part opts', await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('part', await cellText(page, rowKey, 'partId'), await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  // 備考列へ移って、最後の列で Tab → 外へ?
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  console.log('active note', await page.evaluate(() => window.__getGrid()?.getActiveCell()));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('Tab at last col →', await act());
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  console.log('rowsChanges', await page.evaluate(() => window.__rowsChanges.length));
  await browser.close();
})();
