const { open, shot, sleep, frames, changes } = require('./lib.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5643/?rows=2000';
  const { browser, page, logs } = await open(base);
  const settle = async () => { await frames(page, 3); await sleep(200); };
  const st = () => page.evaluate(() => ({ len: window.__e3.rows().length, cnt: window.__e3.rowsChangeCount, nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), ae: document.activeElement?.className?.toString().slice(0, 40) || document.activeElement?.tagName, editing: !!document.querySelector('.ssg-root input, .ssg-root textarea') }));
  // d1: 編集中に h1(フォーカスを取らない)を押す
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('d-001');
  console.log('d1 editing', JSON.stringify(await st()));
  await page.locator('h1').click(); await settle();
  console.log('d1 after h1 click', JSON.stringify(await st()));
  await sleep(500);
  console.log('d1 later', JSON.stringify(await st()));
  // d1b: 下書き(編集していない)で h1 を押す
  await page.locator('h1').click(); await settle();
  console.log('d1b after h1 click again', JSON.stringify(await st()));
  // d2: 下書きのまま「ダーク」以外の外のボタン(保存)を押す
  await page.keyboard.press('Escape'); await settle();
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('d-002');
  await page.keyboard.press('Tab'); await settle();
  console.log('d2 draft', JSON.stringify(await st()));
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await settle();
  console.log('d2 after 保存 click', JSON.stringify(await st()), await page.getByTestId('message').textContent());
  await sleep(1200);
  console.log('d2 after save', JSON.stringify(await st()), await page.getByTestId('message').textContent(), JSON.stringify(await changes(page)));
  // d3: 編集中のまま保存ボタン
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('d-003');
  console.log('d3 editing', JSON.stringify(await st()));
  console.log('d3 save disabled?', await page.getByRole('button', { name: '保存', exact: true }).isDisabled());
  const box = await page.getByRole('button', { name: '保存', exact: true }).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await settle();
  console.log('d3 save disabled after click?', await page.getByRole('button', { name: '保存', exact: true }).isDisabled());
  console.log('d3 after 保存 click', JSON.stringify(await st()), await page.getByTestId('message').textContent());
  await sleep(1200);
  console.log('d3 after save', JSON.stringify(await st()), await page.getByTestId('message').textContent(), JSON.stringify(await changes(page)));
  // d4: 下書きのままグローバルフィルターの入力欄を押す
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('d-004');
  await page.keyboard.press('Tab'); await settle();
  await page.getByPlaceholder('グローバルフィルター').click(); await settle();
  console.log('d4 after filter input click', JSON.stringify(await st()));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
