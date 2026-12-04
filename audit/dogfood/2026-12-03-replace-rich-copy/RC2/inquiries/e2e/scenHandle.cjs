const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  const initial = await L.serverRows();
  const exp = initial.filter((r) => r.customer === 'Tokyo Denki Co., Ltd.').length;
  // guide pattern: openFind then await replaceAll immediately (same tick)
  const res = await page.evaluate(async () => {
    const h = window.__rc2.handle();
    window.__rc2.rowsChanges.length = 0;
    h.openFind({ query: 'Tokyo Denki Co., Ltd.', replace: true });
    const r = await h.replaceAll('Tokyo Denki Corporation');
    return { r, calls: window.__rc2.rowsChanges.length, changed: window.__rc2.rowsChanges.flatMap((c) => c.changed).length };
  });
  console.log('expected', exp, 'replaceAll right after openFind ->', res);
  await page.waitForTimeout(300);
  console.log('bar', await L.findState(page));
  // replaceNext right after openFind
  const res2 = await page.evaluate(async () => {
    const h = window.__rc2.handle();
    window.__rc2.rowsChanges.length = 0;
    h.openFind({ query: 'Sendai Software Inc.', replace: true });
    const r = h.replaceNext('Sendai Software K.K.');
    await new Promise((r) => setTimeout(r, 300));
    const r2 = h.replaceNext('Sendai Software K.K.');
    return { r, r2, changed: window.__rc2.rowsChanges.flatMap((c) => c.changed).map((c) => c.id) };
  });
  console.log('replaceNext right after openFind ->', res2);
  // replaceAll with no query open (bar closed)
  const res3 = await page.evaluate(async () => {
    const h = window.__rc2.handle();
    h.closeFind();
    const r = await h.replaceAll('x');
    return r;
  });
  console.log('replaceAll with bar closed ->', res3);
  // replaceAll while previous replaceAll running
  const res4 = await page.evaluate(async () => {
    const h = window.__rc2.handle();
    window.__rc2.rowsChanges.length = 0;
    h.openFind({ query: 'Globex Japan K.K.', replace: true });
    const [a, b] = await Promise.all([h.replaceAll('Globex Japan Co.'), h.replaceAll('Globex Japan Co.')]);
    return { a, b, calls: window.__rc2.rowsChanges.length, changed: window.__rc2.rowsChanges.flatMap((c) => c.changed).length };
  });
  console.log('two concurrent replaceAll ->', res4, 'expected', initial.filter((r) => r.customer === 'Globex Japan K.K.').length);
  // replaceAll with empty string (delete text)
  const res5 = await page.evaluate(async () => {
    const h = window.__rc2.handle();
    window.__rc2.rowsChanges.length = 0;
    h.openFind({ query: ' (返金の依頼)', replace: true });
    const r = await h.replaceAll('');
    return { r, sample: window.__rc2.rowsChanges.flatMap((c) => c.changed).slice(0, 2) };
  });
  console.log('replace with empty ->', JSON.stringify(res5));
  // in-selection via handle: selectRange then openFind? (no option) — check behaviour
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR|503/.test(l)).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
