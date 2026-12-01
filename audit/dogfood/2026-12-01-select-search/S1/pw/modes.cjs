// 開き方 / Escape / グリッドの外 / 元に戻す
const { open, shot, clickCell, dblCell, sleep, listState, rows, changeCount, ime } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const sel = () => page.evaluate(() => { const a = document.activeElement; return { tag: a.tagName, role: a.getAttribute('role'), testid: a.closest('[data-testid]')?.getAttribute('data-testid'), selStart: a.selectionStart, selEnd: a.selectionEnd, value: a.value }; });
  // 準備: 行 0 に得意先 C-1500 と品番
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-1500');
  await page.keyboard.press('Tab');
  await page.keyboard.type('NUT-SUS-M8');
  await page.keyboard.press('Enter');
  await sleep(200);
  let r = await rows(page);
  console.log('prep', r[0].customer, r[0].productCode, r[0].productName, r[0].unitPrice, 'changes', await changeCount(page));

  // 1) ダブルクリック
  await dblCell(page, 0, 'customer');
  await sleep(250);
  console.log('1) dbl', JSON.stringify(await listState(page)), JSON.stringify(await sel()));
  await shot(page, '07-dbl-open');
  // 2) 打たずに Enter
  const c0 = await changeCount(page);
  await page.keyboard.press('Enter');
  await sleep(200);
  console.log('2) enter no-type: changes +', (await changeCount(page)) - c0, 'active row', await page.evaluate(() => document.querySelector('.ssg-bottom-bar')?.textContent ?? [...document.querySelectorAll('[class*="bottom"]')].map(e=>e.className).join(',')));
  // 3) F2 → 打つ → Escape
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('F2');
  await sleep(150);
  console.log('3) F2', JSON.stringify(await sel()));
  await page.keyboard.type('xyz');
  console.log('3) typed', JSON.stringify(await listState(page)));
  await page.keyboard.press('Escape');
  await sleep(150);
  r = await rows(page);
  console.log('3) after esc customer', r[0].customer, JSON.stringify(await listState(page)));
  // 4) Enter キーで開く
  await page.keyboard.press('Enter');
  await sleep(150);
  console.log('4) Enter open', JSON.stringify(await listState(page)), JSON.stringify(await sel()));
  // 5) 開いたまま、グリッドの外の Mantine の入力欄を押す
  await page.keyboard.type('大');
  await page.locator('[data-testid="subject"] input, input[data-testid="subject"]').first().click();
  await sleep(250);
  r = await rows(page);
  console.log('5) outside click: customer', r[0].customer, 'list', JSON.stringify(await listState(page)), 'focus', JSON.stringify(await sel()));
  await page.keyboard.type('件名テスト');
  console.log('5) typed in mantine', await page.locator('input[data-testid="subject"]').inputValue().catch(async () => await page.locator('[data-testid="subject"] input').inputValue()));

  // 6) allowFreeText: IME で確定した名前のまま外を押す
  await clickCell(page, 1, 'staff');
  await ime(page, 'やまだたろう', '山田太郎');
  await sleep(200);
  console.log('6) staff ime', JSON.stringify(await listState(page)));
  await page.locator('input[data-testid="order-no"]').click();
  await sleep(250);
  r = await rows(page);
  console.log('6) staff after outside', JSON.stringify(r[1].staff), 'focus', JSON.stringify(await sel()));
  // 7) allowFreeText: 半角で打って外を押す / Tab
  await clickCell(page, 2, 'staff');
  await page.keyboard.type('yamada');
  await page.keyboard.press('Tab');
  await sleep(150);
  r = await rows(page);
  console.log('7) staff yamada tab', JSON.stringify(r[2].staff));
  // 7b) 候補の名前と同じ文字(ひらがな・空白なし)
  await clickCell(page, 3, 'staff');
  await ime(page, 'さとうけんいち', '佐藤健一');
  await page.keyboard.press('Enter');
  await sleep(150);
  r = await rows(page);
  console.log('7b) staff 佐藤健一(空白なし) →', JSON.stringify(r[3].staff));
  await clickCell(page, 4, 'staff');
  await ime(page, 'さとうけんいち', 'さとう けんいち');
  await page.keyboard.press('Enter');
  await sleep(150);
  r = await rows(page);
  console.log('7c) staff ひらがな(読み) →', JSON.stringify(r[4].staff));
  // 7d) 打った後に一覧をマウスで選ぶ
  await clickCell(page, 5, 'staff');
  await page.keyboard.type('2');
  await sleep(150);
  console.log('7d) list', JSON.stringify(await listState(page)));
  const opt = page.locator('[role="option"]').nth(1);
  const optText = await opt.textContent();
  await opt.click();
  await sleep(150);
  r = await rows(page);
  console.log('7d) clicked', optText, '→', JSON.stringify(r[5].staff));

  // 8) fillRow の後の元に戻す / やり直し
  const before = (await rows(page))[0];
  await clickCell(page, 0, 'productCode');
  await page.keyboard.press('F2');
  await page.keyboard.type('BRG-S-6204');
  await page.keyboard.press('Enter');
  await sleep(200);
  r = await rows(page);
  console.log('8) after select', r[0].productCode, r[0].productName, r[0].unit, r[0].unitPrice);
  await page.keyboard.press('Control+z');
  await sleep(200);
  r = await rows(page);
  console.log('8) undo1', r[0].productCode, r[0].productName, r[0].unit, r[0].unitPrice, 'match before?', JSON.stringify(r[0]) === JSON.stringify(before));
  await page.keyboard.press('Control+Shift+z');
  await sleep(200);
  r = await rows(page);
  console.log('8) redo', r[0].productCode, r[0].productName, r[0].unit, r[0].unitPrice);
  console.log(logs.join('\n'));
  await browser.close();
})();
