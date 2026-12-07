const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  await page.evaluate(() => { window.__pastes = []; document.addEventListener('paste', (e) => { const s = getSelection(); window.__pastes.push({ target: e.target.className || e.target.tagName, active: document.activeElement.className, anchor: s.anchorNode && (s.anchorNode.parentElement?.className || s.anchorNode.nodeName), type: s.type, data: e.clipboardData?.getData('text/plain'), prevented: e.defaultPrevented }); }, true); document.addEventListener('paste', (e) => { window.__pastes.push({ bubbleEnd: true, prevented: e.defaultPrevented }); }, false); });
  await L.writeClipboard(page, 'XX1');
  await L.clickCell(page, 'H-000020', 'staff');
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  console.log('A pastes', JSON.stringify(await page.evaluate(() => window.__pastes)));
  console.log('A H20', (await L.rowsInfo(page, ['H-000020'])).pick['H-000020'].row.staff);
  await page.evaluate(() => { window.__pastes = []; });
  // 2 回目
  await L.clickCell(page, 'H-000021', 'staff');
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  console.log('B pastes', JSON.stringify(await page.evaluate(() => window.__pastes)));
  console.log('B H21', (await L.rowsInfo(page, ['H-000021'])).pick['H-000021'].row.staff);
  console.log(logs.join('\n'));
  await browser.close();
})();
