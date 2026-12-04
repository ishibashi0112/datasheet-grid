const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  const one = async (q, r, label) => {
    await page.fill(L.F.query, q); await L.waitCount(page);
    await page.fill(L.F.repl, r);
    await (await L.btn(page, 'Replace')).click();
    await page.waitForTimeout(300);
    const s1 = await L.findState(page);
    await (await L.btn(page, 'Replace all')).click();
    await page.waitForTimeout(500);
    const s2 = await L.findState(page);
    console.log(label.padEnd(12), '| Replace:', s1.msg, '(', s1.count, ') | Replace all:', s2.msg, '(', s2.count, ')');
  };
  await one('2026-09-1', '2026-10-1', 'date col');
  await one('Suzuki Ken', 'Kato Ken', 'not option');
  await one('acme corp.', 'Acme Corp.', 'unchanged');
  await one('INQ-0000', 'X', 'readonly');
  // same message twice: announce? check live region text changes
  console.log('JP', (await L.scanJapaneseUi(page)).filter((s) => !/Unsaved \(was/.test(s)));
  await L.shot(page, 'reasons.png', { clip: { x: 900, y: 140, width: 500, height: 200 } });
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
