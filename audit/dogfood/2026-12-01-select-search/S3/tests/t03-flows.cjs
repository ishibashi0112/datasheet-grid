const { launch, BASE, shot, cellOf, rowOf, changeCount, probe, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + (process.env.PATH_ || '/employees'));
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1000);
  const P = process.env.P || '03';

  // A. Department: type "sal" + Enter
  await cellOf(page, 'E00003', 'department').click();
  await page.keyboard.type('sal', { delay: 80 });
  await page.waitForTimeout(200);
  log('A popover', JSON.stringify(await popoverInfo(page)).slice(0, 400));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('A row', JSON.stringify(await rowOf(page, 'E00003')).slice(0, 200), 'changes', await changeCount(page));
  const active = await page.evaluate(() => {
    const a = document.querySelector('[aria-selected="true"].ssg-body-cell');
    return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null;
  });
  log('A active after Enter', active);

  // B. IME on F2: kana filter via searchText
  await cellOf(page, 'E00004', 'department').click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  log('B F2 popover', JSON.stringify(await popoverInfo(page)).slice(0, 300));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'かいはつ', selectionStart: 4, selectionEnd: 4 });
  await page.waitForTimeout(150);
  log('B composing', JSON.stringify(await popoverInfo(page)).slice(0, 300));
  await page.screenshot({ path: shot(P + '-B-composing.png') });
  await cdp.send('Input.insertText', { text: '開発' });
  await page.waitForTimeout(200);
  const b = await popoverInfo(page);
  log('B committed 開発', b.inputValue, b.optionCount, b.options.slice(0, 3).map((o) => o.text + (o.hl ? '*' : '')).join(' | '));
  await page.screenshot({ path: shot(P + '-B-kanji.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  log('B after Esc row', JSON.stringify(await rowOf(page, 'E00004'))?.slice(0, 120));

  // B2. Kana via IME
  await page.keyboard.press('F2');
  await cdp.send('Input.imeSetComposition', { text: 'えいぎょう', selectionStart: 5, selectionEnd: 5 });
  await cdp.send('Input.insertText', { text: 'えいぎょう' });
  await page.waitForTimeout(200);
  const b2 = await popoverInfo(page);
  log('B2 kana', b2.inputValue, b2.optionCount, b2.options.slice(0, 3).map((o) => o.text + (o.hl ? '*' : '')).join(' | '));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  log('B2 row', JSON.stringify(await rowOf(page, 'E00004')).slice(0, 160), 'changes', await changeCount(page));

  // C. Manager loadOptions: dblclick, type romaji, Enter, undo/redo
  await cellOf(page, 'E00030', 'managerId').dblclick();
  await page.waitForTimeout(100);
  log('C loading', JSON.stringify((await popoverInfo(page)).status));
  await page.waitForTimeout(700);
  await page.keyboard.type('sato', { delay: 80 });
  await page.waitForTimeout(900);
  const c = await popoverInfo(page);
  log('C sato', c.inputValue, c.optionCount, c.options.slice(0, 3).map((o) => o.text + (o.hl ? '*' : '')).join(' | '));
  await page.screenshot({ path: shot(P + '-C-sato.png') });
  const before = await changeCount(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const rC = await rowOf(page, 'E00030');
  log('C row', rC.managerId, rC.managerName, 'changes +', (await changeCount(page)) - before);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  const rCu = await rowOf(page, 'E00030');
  log('C undo', rCu.managerId, rCu.managerName);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  const rCr = await rowOf(page, 'E00030');
  log('C redo', rCr.managerId, rCr.managerName);
  log('C probe', JSON.stringify(await probe(page)).slice(0, 500));

  // D. Manager fast typing + Enter immediately
  await page.evaluate(() => { globalThis.__s3probe.loadCalls = []; globalThis.__s3probe.aborts = 0; });
  await cellOf(page, 'E00031', 'managerId').click();
  await page.keyboard.type('suzuki', { delay: 0 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const rD = await rowOf(page, 'E00031');
  log('D row', rD.managerId, rD.managerName, 'probe', JSON.stringify(await probe(page)).slice(0, 400));

  // E. failure
  await page.locator('[data-testid=fail-toggle]').check();
  await cellOf(page, 'E00032', 'managerId').dblclick();
  await page.waitForTimeout(900);
  const e = await popoverInfo(page);
  log('E failed', JSON.stringify(e.status), e.expanded);
  const failHtml = await page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.outerHTML);
  log('E html', failHtml);
  await page.screenshot({ path: shot(P + '-E-failed.png') });
  await page.evaluate(() => { document.querySelector('[data-testid=fail-toggle]'); });
  // untoggle by JS on the settings to avoid blurring the editor
  await page.evaluate(() => {});
  log('E active element', await page.evaluate(() => document.activeElement?.className));
  await browser.close();
  console.log('--- logs');
  logs.forEach((l) => console.log(l.type, l.text.slice(0, 400)));
})();
