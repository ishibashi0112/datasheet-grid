const { open, active } = require('./t-common.cjs');
(async () => {
  const { browser, page } = await open();
  const k = page.keyboard;
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  // A: 行番号をクリック → Shift+↓
  await page.locator('.ssg-body-row[aria-rowindex="5"] [role=rowheader]').click();
  console.log('A click rowheader', await sel(), JSON.stringify(await active(page)));
  await k.press('Shift+ArrowDown');
  console.log('A Shift+Down', await sel(), JSON.stringify(await active(page)));
  // B: セル → Shift+Space → Shift+↓
  await page.locator('.ssg-body-row[aria-rowindex="10"] .ssg-body-cell').nth(2).click();
  await k.press('Shift+Space');
  console.log('B Shift+Space', await sel(), JSON.stringify(await active(page)));
  await k.press('Shift+ArrowDown');
  console.log('B Shift+Down', await sel(), JSON.stringify(await active(page)));
  // C: 行番号を Shift+クリック
  await page.locator('.ssg-body-row[aria-rowindex="10"] .ssg-body-cell').nth(2).click();
  await k.press('Shift+Space');
  await page.locator('.ssg-body-row[aria-rowindex="12"] [role=rowheader]').click({ modifiers: ['Shift'] });
  console.log('C Shift+click rowheader', await sel());
  // D: Ctrl+Space → Shift+→
  await k.press('Control+Space');
  console.log('D Ctrl+Space', await sel());
  await k.press('Shift+ArrowRight');
  console.log('D Shift+Right', await sel());
  await browser.close();
})();
