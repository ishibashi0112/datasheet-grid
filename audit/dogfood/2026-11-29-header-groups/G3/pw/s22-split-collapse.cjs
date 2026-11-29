const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] x=${x.x} w=${x.w} "${x.text}"${x.cls.includes('closed') ? ' closed' : ''}`).join(' | '));
    console.log('   visible cols:', (await L.colHeaders(page)).map((c) => `${c.key}[${c.pane}]`).join(' '));
  };
  await L.pinVia(page, 'status', '左に固定');
  await dump('状態を左に固定:');
  await L.shot(page, '22-status-left');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  await dump('配送を閉じる:');
  await L.shot(page, '22-status-left-closed');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(300);
  await L.pinVia(page, 'status', '固定しない');
  // keep の列(状態)を隠してから閉じる
  await L.openToolPanelColumns(page, 'company');
  const hs = await page.$$('[role="dialog"] .ssg-chooser-toggle');
  for (const h of hs) if ((await h.textContent()).trim() === '状態') await h.click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  await dump('状態を隠して配送を閉じる:');
  await L.shot(page, '22-keep-hidden-closed');
  // 住所を右に固定してから閉じる
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(300);
  await L.pinVia(page, 'address', '右に固定');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(300);
  await dump('状態は隠したまま、住所を右に固定して閉じる:');
  await L.shot(page, '22-address-right-closed');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
