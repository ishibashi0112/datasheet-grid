// Scenario 2: keyboard-only menu: Shift+F10 / ContextMenu, arrows, Home/End, first letter, Enter, Esc, focus return
const L = require('./lib');
const { launch, gotoGrid, clickCell, menuItems, state, rows, clip, SHOTS } = L;
const focused = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a) return null;
  return (a.getAttribute('role') || a.tagName) + ':' + (a.querySelector?.('.ssg-menu-label')?.textContent ?? a.getAttribute('aria-label') ?? a.className).slice(0, 50);
});
(async () => {
  const mac = process.env.MAC === '1';
  const mod = mac ? 'Meta' : 'Control';
  const { browser, page, logs } = await launch({ mac });
  await gotoGrid(page, '/orders');
  await clickCell(page, 'o-3', 'amount');
  await page.keyboard.press('ArrowDown'); // o-4 amount
  await page.keyboard.press('Shift+ArrowDown'); // o-4..o-5
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  console.log('Shift+F10 focus:', await focused(page));
  const box = await page.locator('[role="menu"]').boundingBox();
  const cell = await L.cellBox(page, 'o-5', 'amount');
  const cell4 = await L.cellBox(page, 'o-4', 'amount');
  console.log('menu at', JSON.stringify(box), 'active cell o-5? box', JSON.stringify(cell), 'o-4', JSON.stringify(cell4));
  console.log('items', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: `${SHOTS}/s2-shiftf10.png` });
  const seq = [];
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(k);
    seq.push(k + '=>' + (await focused(page)));
  }
  console.log(seq.join('\n'));
  // first-letter navigation
  await page.keyboard.press('Home');
  for (const ch of ['d', 'd', 's', 'i']) {
    await page.keyboard.press(ch);
    console.log('letter', ch, '=>', await focused(page));
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  console.log('after Esc focus:', await focused(page), 'menus', await page.locator('[role="menu"]').count(), 'active', JSON.stringify((await state(page)).activeCell));
  // Menu key
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(250);
  console.log('ContextMenu key menus:', await page.locator('[role="menu"]').count(), 'focus', await focused(page));
  // run Copy with Enter (focus on first item = Cut, ArrowDown = Copy)
  await page.keyboard.press('ArrowDown');
  console.log('focus before Enter', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('clipboard after Enter on Copy:', JSON.stringify(await clip(page)), 'focus', await focused(page));
  // Tab closes
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  console.log('after Tab: menus', await page.locator('[role="menu"]').count(), 'focus', await focused(page));
  // Space runs
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  // go to "Sort descending" via End then Up a few
  const before = await rows(page);
  await page.keyboard.press('Home');
  let f = '';
  for (let i = 0; i < 20 && !/Sort descending/.test(f); i++) { await page.keyboard.press('ArrowDown'); f = await focused(page); }
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
  console.log('after Space on Sort descending: sort', JSON.stringify((await state(page)).sort), 'focus', await focused(page));
  // keyboard copy & paste with Meta/Ctrl
  await page.keyboard.press(`${mod}+c`);
  await page.waitForTimeout(200);
  console.log(`${mod}+C clipboard`, JSON.stringify(await clip(page)));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
