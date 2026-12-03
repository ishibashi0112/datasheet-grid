const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const hl = () => page.locator('.ssg-select-editor-option--highlighted').innerText().catch(() => null);
  // tags row 5 (billable)
  await (await cell(page, 5, 'tags')).click();
  log('row5 tags', JSON.stringify((await row(page, 5)).tags));
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ssg-select-editor-popover--multi');
  log('hint', JSON.stringify(await page.locator('.ssg-select-editor-popover--multi').innerText()));
  log('highlight at open', await hl());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  log('hl', await hl());
  await page.keyboard.press('Space'); // conference? 
  await page.keyboard.press('Home');
  log('hl after Home', await hl());
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('row5 after', JSON.stringify((await row(page, 5)).tags), 'active', (await editorInfo(page))?.cls);
  // Click toggles, then click outside commits (blur)
  await (await cell(page, 6, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-select-editor-option', { hasText: 'Urgent' }).click();
  await page.locator('.ssg-select-editor-option', { hasText: 'Internal' }).click();
  log('after clicks still open', await page.locator('.ssg-select-editor-popover--multi').count(), 'row6', JSON.stringify((await row(page, 6)).tags));
  await page.locator('h1').click();
  await page.waitForTimeout(200);
  log('after blur row6', JSON.stringify((await row(page, 6)).tags));
  // Backspace removes last, chip x
  await (await cell(page, 9, 'tags')).click();
  log('row9 tags', JSON.stringify((await row(page, 9)).tags));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  log('chips after BS', await page.locator('.ssg-cell-editor-input--multi').innerText());
  await page.locator('.ssg-cell-editor-input--multi button').first().click();
  log('chips after x', await page.locator('.ssg-cell-editor-input--multi').innerText().catch(() => 'n/a'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('row9 after', JSON.stringify((await row(page, 9)).tags));
  // Escape cancels
  await (await cell(page, 10, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  log('row10 after Esc', JSON.stringify((await row(page, 10)).tags));
  // typeahead 'u' in no-search column
  await (await cell(page, 10, 'tags')).click();
  await page.keyboard.press('u');
  await page.waitForTimeout(150);
  log('typeahead u -> hl', await hl(), 'editor?', (await editorInfo(page))?.cls);
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  log('row10 after Tab', JSON.stringify((await row(page, 10)).tags), 'active col', await page.evaluate(() => window.__grid.getActiveCell?.()?.columnKey ?? JSON.stringify(window.__grid.getState?.().activeCell)));
  // no change commit -> no onRowsChange
  const n0 = await page.evaluate(() => window.__rowsChanges.length);
  await (await cell(page, 11, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('noop commit rowsChanges +', (await page.evaluate(() => window.__rowsChanges.length)) - n0);
  // attendees search
  await (await cell(page, 6, 'attendees')).click();
  log('row6 attendees', JSON.stringify((await row(page, 6)).attendees));
  await page.keyboard.type('sato');
  await page.waitForTimeout(250);
  log('search opts', JSON.stringify(await page.locator('.ssg-select-editor-option').allInnerTexts()));
  await page.screenshot({ path: 'shots/attendees-search.png', clip: { x: 500, y: 150, width: 500, height: 450 } });
  await page.keyboard.press('ArrowDown');
  log('hl', await hl());
  await page.keyboard.press('Space');
  log('search box value', await page.locator('.ssg-multi-select-editor-search').inputValue());
  await page.locator('.ssg-multi-select-editor-search').fill('');
  await page.keyboard.type('はなこ');
  await page.waitForTimeout(250);
  log('はなこ opts', JSON.stringify(await page.locator('.ssg-select-editor-option').allInnerTexts()));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('zzz');
  await page.waitForTimeout(250);
  log('zzz', JSON.stringify(await page.locator('.ssg-select-editor-popover--multi').innerText()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('row6 attendees after', JSON.stringify((await row(page, 6)).attendees), 'editing?', (await editorInfo(page))?.cls);
  console.log(logs.join('\n'));
  await browser.close();
})();
