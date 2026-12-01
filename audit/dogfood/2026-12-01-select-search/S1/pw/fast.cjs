// 速い入力(delay 0)+ すぐ Enter / Tab、editorEnterMove 'right'、数量の reject、長い品名の一覧
const { open, shot, clickCell, sleep, listState, rows, changeCount, ime } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  // 1) delay 0 でコードを打ってすぐ Tab
  const data = [
    ['C-0007', 'CAP-N-M10-45', '3'],
    ['C-1234', 'BRG-SUS-6201', '12'],
    ['C-0420', 'ORG-S-P22', '100'],
    ['C-1888', 'SPR-AL-D8-30', '7'],
    ['C-0009', 'NUT-BS-M12', '50'],
  ];
  await clickCell(page, 0, 'customer');
  const t0 = Date.now();
  for (const [c, p, q] of data) {
    await page.keyboard.type(c, { delay: 0 });
    await page.keyboard.press('Tab');
    await page.keyboard.type(p, { delay: 0 });
    await page.keyboard.press('Tab');
    // 品名〜単価を飛ばして数量へ
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    await page.keyboard.type(q, { delay: 0 });
    await page.keyboard.press('Enter'); // 下へ
    // 次の行の得意先へ戻る: Home
    await page.keyboard.press('Home');
  }
  console.log('fast entry ms', Date.now() - t0);
  await sleep(300);
  let r = await rows(page);
  data.forEach(([c, p, q], i) => {
    const ok = r[i].customer === c && r[i].productCode === p && r[i].qty === Number(q) && r[i].productName !== '';
    console.log('row', i, ok ? 'OK' : 'NG', JSON.stringify({ c: r[i].customer, p: r[i].productCode, n: r[i].productName, q: r[i].qty }));
  });
  console.log('changes', await changeCount(page), 'fillRows', await page.evaluate(() => window.__s1.fillRowCalls.length));

  // 2) 数量の reject
  await clickCell(page, 0, 'qty');
  await page.keyboard.type('0');
  await page.keyboard.press('Enter');
  await sleep(200);
  const st = await page.evaluate(() => ({ ed: !!document.querySelector('.ssg-cell-editor'), msg: [...document.querySelectorAll('[role="alert"]')].map((e) => e.textContent) }));
  console.log('qty 0 → editor still open?', JSON.stringify(st));
  await shot(page, '27-qty-reject');
  await page.keyboard.press('Escape');
  await page.keyboard.type('1.5');
  await page.keyboard.press('Enter');
  await sleep(200);
  console.log('qty 1.5 →', JSON.stringify(await page.evaluate(() => ({ ed: !!document.querySelector('.ssg-cell-editor'), msg: [...document.querySelectorAll('[role="alert"]')].map((e) => e.textContent) }))));
  await page.keyboard.press('Escape');
  r = await rows(page);
  console.log('qty row0 still', r[0].qty);

  // 3) Enter で右へ
  await page.locator('[data-testid="enter-move"]').getByText('右').click();
  await sleep(100);
  await clickCell(page, 7, 'customer');
  await page.keyboard.type('C-0300');
  await page.keyboard.press('Enter');
  await page.keyboard.type('WSH-SUS-M8');
  await page.keyboard.press('Enter');
  await sleep(200);
  const ac = await page.locator('.ssg-bar--bottom').textContent();
  console.log('enterMove right: bottom bar', ac);
  r = await rows(page);
  console.log('row7', JSON.stringify(r[7]));

  // 4) 長い品名
  await clickCell(page, 9, 'productCode');
  await page.keyboard.type('CAP-N-M16');
  await sleep(250);
  await shot(page, '28-long-desc');
  const trunc = await page.evaluate(() => [...document.querySelectorAll('.ssg-select-editor-option')].slice(0, 3).map((o) => { const d = o.querySelector('.ssg-select-editor-option-description'); const l = o.querySelector('.ssg-select-editor-option-label'); return { d: d.textContent, dOver: d.scrollWidth > d.clientWidth, lOver: l.scrollWidth > l.clientWidth, title: o.getAttribute('title') }; }));
  console.log('trunc', JSON.stringify(trunc));
  console.log(logs.join('\n'));
  await browser.close();
})();
