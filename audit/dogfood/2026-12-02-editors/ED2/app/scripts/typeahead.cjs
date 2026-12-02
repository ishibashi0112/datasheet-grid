const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const state = async (label) => {
    const s = await page.evaluate(() => ({
      hl: document.querySelector('.ssg-select-editor-option--highlighted')?.textContent,
      checked: [...document.querySelectorAll('.ssg-select-editor-option--checked')].map((e) => e.textContent),
      chips: document.querySelector('.ssg-cell-editor-input--multi')?.innerText.replace(/\n×/g, '').split('\n'),
      focus: document.activeElement?.className,
    }));
    log(label.padEnd(14), JSON.stringify(s));
  };
  for (const id of [7, 6]) {
    await (await cell(page, id, 'tags')).click();
    log('row', id, 'before', JSON.stringify((await row(page, id)).tags));
    await page.keyboard.press('c'); await page.waitForTimeout(150); await state('after c');
    await page.keyboard.press('Space'); await page.waitForTimeout(150); await state('after Space');
    await page.keyboard.press('u'); await page.waitForTimeout(150); await state('after u');
    await page.keyboard.press('Space'); await page.waitForTimeout(150); await state('after Space');
    await page.keyboard.press('Tab'); await page.waitForTimeout(150);
    log('row', id, 'after Tab', JSON.stringify((await row(page, id)).tags));
  }
  // same via Enter-open
  await (await cell(page, 8, 'tags')).click();
  log('row 8 before', JSON.stringify((await row(page, 8)).tags));
  await page.keyboard.press('Enter'); await page.waitForTimeout(150); await state('Enter-open');
  await page.keyboard.press('c'); await page.waitForTimeout(150); await state('after c');
  await page.keyboard.press('Space'); await page.waitForTimeout(150); await state('after Space');
  await page.keyboard.press('u'); await page.waitForTimeout(150); await state('after u');
  await page.keyboard.press('Space'); await page.waitForTimeout(150); await state('after Space');
  await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  log('row 8 after Tab', JSON.stringify((await row(page, 8)).tags));
  console.log(logs.join('\n'));
  await browser.close();
})();
