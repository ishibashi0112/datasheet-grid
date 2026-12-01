// 使い方: node perf.cjs <url> <label>
const { open, cellLocator } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
const label = process.argv[3] ?? '';
async function instrument(page) {
  await page.evaluate(() => {
    window.__ev = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__ev.push({ name: e.name, start: e.startTime, dur: e.duration, proc: e.processingEnd - e.processingStart });
    }).observe({ type: 'event', durationThreshold: 16, buffered: false });
    window.__lt = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lt.push({ start: e.startTime, dur: e.duration }); }).observe({ type: 'longtask' });
  });
}
// keydown から、条件が満たされた後の次の描画(rAF×2)までの時間
async function timeKey(page, key, cond) {
  await page.evaluate((cond) => {
    window.__done = null;
    window.__t0 = null;
    const onKey = () => { window.__t0 = performance.now(); window.removeEventListener('keydown', onKey, true); };
    window.addEventListener('keydown', onKey, true);
    const check = new Function('return (' + cond + ')');
    const tick = () => {
      if (window.__t0 != null && check()) {
        requestAnimationFrame(() => requestAnimationFrame(() => { window.__done = performance.now() - window.__t0; }));
        return;
      }
      setTimeout(tick, 1);
    };
    tick();
  }, cond);
  await page.keyboard.press(key);
  await page.waitForFunction(() => window.__done != null, null, { timeout: 30000 });
  return page.evaluate(() => window.__done);
}
async function timeIme(page, text, cond) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  await page.waitForTimeout(50);
  await page.evaluate((cond) => {
    window.__done = null; window.__t0 = performance.now();
    const check = new Function('return (' + cond + ')');
    const tick = () => { if (check()) { requestAnimationFrame(() => requestAnimationFrame(() => { window.__done = performance.now() - window.__t0; })); return; } setTimeout(tick, 1); };
    setTimeout(tick, 0);
  }, cond);
  await cdp.send('Input.insertText', { text });
  await page.waitForFunction(() => window.__done != null, null, { timeout: 30000 });
  return page.evaluate(() => window.__done);
}
(async () => {
  const { browser, page, logs } = await open(url);
  await instrument(page);
  const res = { label, openF2: [], openEnter: [], openType: [], chars: [], ime: [], escape: [] };
  for (let rep = 0; rep < 3; rep++) {
    const rk = ['r3', 'r5', 'r7'][rep];
    const cell = await cellLocator(page, rk, 'partCode');
    await cell.click();
    await page.waitForTimeout(300);
    res.openF2.push(await timeKey(page, 'F2', "document.querySelector('[role=listbox] [role=option]')"));
    await page.waitForTimeout(300);
    res.escape.push(await timeKey(page, 'Escape', "!document.querySelector('.ssg-select-editor-popover')"));
    await page.waitForTimeout(300);
    res.openEnter.push(await timeKey(page, 'Enter', "document.querySelector('[role=listbox] [role=option]')"));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    // 打ち始め 's' → 続けて 'us304'
    res.openType.push(await timeKey(page, 's', "document.querySelector('[role=listbox] [role=option]')"));
    const seq = 'us3';
    let q = 's';
    const cs = [];
    for (const ch of seq) {
      q += ch;
      cs.push(await timeKey(page, ch, `document.querySelector('[role=combobox]')?.value === '${q}' && document.querySelector('[role=option] mark')?.textContent.toLowerCase() === '${q}'.toLowerCase()`).catch(e => 'ERR'));
    }
    // 消す(Backspace)
    cs.push(await timeKey(page, 'Backspace', "document.querySelector('[role=combobox]')?.value === 'sus'"));
    res.chars.push(cs);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  // IME の確定で打ち始め(imeDirectInput)
  for (let rep = 0; rep < 2; rep++) {
    const cell = await cellLocator(page, ['r9', 'r11'][rep], 'partCode');
    await cell.click();
    await page.waitForTimeout(300);
    res.ime.push(await timeIme(page, 'ぼると', "document.querySelector('[role=listbox] [role=option]')"));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  const lt = await page.evaluate(() => window.__lt.map(e => Math.round(e.dur)));
  const ev = await page.evaluate(() => window.__ev.filter(e => e.dur >= 50).map(e => `${e.name}:${Math.round(e.dur)}(proc ${Math.round(e.proc)})`));
  const r = (a) => a.map(x => typeof x === 'number' ? Math.round(x) : x);
  console.log(JSON.stringify({ label: res.label, openF2: r(res.openF2), openEnter: r(res.openEnter), openType: r(res.openType), chars: res.chars.map(r), escape: r(res.escape), imeOpen: r(res.ime), longtasksMax: Math.max(0, ...lt), longtasks: lt.length, slowEvents: ev.slice(0, 30) }));
  const errs = logs.filter(l => !l.includes('React DevTools'));
  if (errs.length) console.log(errs.join('\n'));
  await browser.close();
})();
