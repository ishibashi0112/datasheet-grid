// 速さの計測(本番ビルドで回す)。引数: URL ラベル
// 例: node e2e/perf.cjs 'http://localhost:5643/?newRow=1&track=rows' A1
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const url = process.argv[2];
const label = process.argv[3] || 'run';
const out = { label, url };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 820 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await cdp.send('Performance.getMetrics'); return Math.round(m.metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1024 / 1024 * 10) / 10; };

  const tNav = Date.now();
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell', { timeout: 120000 });
  await page.waitForFunction(() => performance.getEntriesByName('e3-first-frame').length > 0, null, { timeout: 120000 });
  out.wallLoadMs = Date.now() - tNav;
  out.firstRender = await page.evaluate(() => {
    const a = performance.getEntriesByName('e3-app-start')[0].startTime;
    const b = performance.getEntriesByName('e3-first-frame')[0].startTime;
    return { appStartAt: Math.round(a), renderMs: Math.round(b - a), firstFrameAt: Math.round(b) };
  });
  const cfg = await page.evaluate(() => window.__e3.config);
  out.config = cfg;
  await sleep(1500); // 遅延読み込みの先読みなどを待つ
  out.heapAfterLoadMB = await heap();

  // keydown の時刻を記録し、onRowsChange → 次のフレームまでを見る
  await page.evaluate(() => {
    window.addEventListener('keydown', () => { window.__e3.lastKeyAt = performance.now(); }, true);
    window.__e3.events = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__e3.events.push({ name: e.name, duration: e.duration, start: e.startTime }); }).observe({ type: 'event', durationThreshold: 16, buffered: false });
  });
  const lastTiming = () => page.evaluate(() => window.__e3.frameTimings.at(-1));
  const timingsCount = () => page.evaluate(() => window.__e3.frameTimings.length);
  const waitTiming = async (n0, timeout = 60000) => { await page.waitForFunction((n0) => window.__e3.frameTimings.length > n0, n0, { timeout }); await sleep(50); return lastTiming(); };
  const afterFrame = (fnSrc) => page.evaluate((src) => new Promise((res) => {
    const t0 = performance.now();
    const ret = (0, eval)(src)(window.__e3.grid());
    const t1 = performance.now();
    requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = () => res({ callMs: t1 - t0, toFrameMs: performance.now() - t0, ret }); ch.port2.postMessage(null); });
  }), fnSrc.toString());
  const colIndex = (key) => page.evaluate((k) => window.__e3.grid().getColIndex(k), key);
  const focusGrid = () => page.evaluate(() => window.__e3.grid().focus());

  // 1. Ctrl+End
  await page.locator('.ssg-body-cell').first().click();
  await sleep(200);
  await page.evaluate(() => { window.__e3.events = []; });
  await page.keyboard.press('Control+End');
  await sleep(600);
  out.ctrlEnd = await page.evaluate(() => ({ active: window.__e3.grid().getActiveCell(), events: window.__e3.events.filter((e) => e.name === 'keydown').map((e) => e.duration) }));

  // 2. focusNewRow()
  out.focusNewRow = cfg.USE_NEW_ROW ? await afterFrame((g) => g.focusNewRow()) : null;
  await sleep(300);

  // 3. 入力行で 20 行足す(A)/ applyRows で末尾へ 20 行足す(B)
  const add = [];
  if (cfg.USE_NEW_ROW) {
    for (let i = 0; i < 20; i += 1) {
      await page.evaluate(() => window.__e3.grid().focusNewRow());
      await page.keyboard.type(`Z-${String(i).padStart(4, '0')}`);
      const n0 = await timingsCount();
      await page.keyboard.press('Enter');
      const t = await waitTiming(n0);
      add.push(t);
    }
  } else {
    for (let i = 0; i < 20; i += 1) {
      const n0 = await timingsCount();
      await page.evaluate((i) => {
        window.__e3.lastKeyAt = performance.now();
        window.__e3.grid().applyRows((prev) => [...prev, { id: `new-b-${i}`, code: `Z-${i}`, name: '', category: '', warehouse: '', location: '', unit: '個', bookQty: 0, countQty: null, price: null, countedAt: null, staff: '', status: '未確認', note: '' }]);
      }, i);
      add.push(await waitTiming(n0));
    }
  }
  out.addRow = { keyToFrame: add.map((t) => r1(t.keyToFrame)), median: r1(median(add.map((t) => t.keyToFrame))), max: r1(Math.max(...add.map((t) => t.keyToFrame))) };
  out.rowsAfterAdd = await page.evaluate(() => window.__e3.rows().length);

  // 4. ふつうのセルの編集の確定(20 回)
  const qtyCol = await colIndex('countQty');
  const edits = [];
  for (let i = 0; i < 20; i += 1) {
    await page.evaluate(([r, c]) => window.__e3.grid().selectCell(r, c, { scrollIntoView: true }), [500 + i, qtyCol]);
    await focusGrid();
    await page.keyboard.type(String(100 + i));
    const n0 = await timingsCount();
    await page.keyboard.press('Enter');
    edits.push(await waitTiming(n0));
  }
  out.cellEdit = { median: r1(median(edits.map((t) => t.keyToFrame))), max: r1(Math.max(...edits.map((t) => t.keyToFrame))) };

  // 5. Ctrl+D で 10,000 行(担当者の列)
  const staffCol = await colIndex('staff');
  await page.evaluate(([c]) => { const g = window.__e3.grid(); g.selectRange({ start: { row: 1000, col: c }, end: { row: 10999, col: c } }, { scrollIntoView: true }); }, [staffCol]);
  await focusGrid();
  let n0 = await timingsCount();
  await page.keyboard.press('Control+d');
  const fillDown = await waitTiming(n0);
  out.ctrlD10k = { keyToFrame: r1(fillDown.keyToFrame), rowsChangeToFrame: r1(fillDown.rowsChangeToFrame) };
  out.ctrlD10kCheck = await page.evaluate(() => {
    const g = window.__e3.grid(); const rows = window.__e3.rows();
    // 並べ替えなし・絞り込みなしなので view index = source index
    const first = rows[1000].staff; let same = 0;
    for (let i = 1000; i < 11000; i += 1) if (rows[i].staff === first) same += 1;
    const c = g.getChanges();
    return { first, same, cellCount: c.cellCount, rowCount: c.rowCount };
  });
  // 元に戻す
  n0 = await timingsCount();
  await page.keyboard.press('Control+z');
  const undoD = await waitTiming(n0);
  out.ctrlD10kUndo = r1(undoD.keyToFrame);

  // 6. Ctrl+Enter で 50,000 セル(備考の列 50,000 行)
  const noteCol = await colIndex('note');
  await page.evaluate(([c]) => { const g = window.__e3.grid(); g.selectRange({ start: { row: 2000, col: c }, end: { row: 51999, col: c } }, { scrollIntoView: false }); g.setActiveCell({ row: 2000, col: c }, { scrollIntoView: true }); }, [noteCol]);
  // setActiveCell は選択を変えるかもしれないので選び直す
  await page.evaluate(([c]) => { const g = window.__e3.grid(); g.selectRange({ start: { row: 2000, col: c }, end: { row: 51999, col: c } }); }, [noteCol]);
  await focusGrid();
  await page.keyboard.press('F2');
  await page.keyboard.type('recount');
  n0 = await timingsCount();
  await page.keyboard.press('Control+Enter');
  const fillSel = await waitTiming(n0);
  out.ctrlEnter50k = { keyToFrame: r1(fillSel.keyToFrame), rowsChangeToFrame: r1(fillSel.rowsChangeToFrame) };
  out.ctrlEnter50kCheck = await page.evaluate(() => {
    const rows = window.__e3.rows(); let n = 0;
    for (let i = 2000; i < 52000; i += 1) if (rows[i].note === 'recount') n += 1;
    const c = window.__e3.grid().getChanges();
    return { written: n, cellCount: c.cellCount, selection: window.__e3.grid().getSelection() };
  });
  n0 = await timingsCount();
  await page.keyboard.press('Control+z');
  out.ctrlEnter50kUndo = r1((await waitTiming(n0)).keyToFrame);

  // 7. Ctrl+X で 20,000 行(棚番)→ 備考の列の 60,000 行目へ貼る → 元に戻す
  const locCol = await colIndex('location');
  const before = await page.evaluate(() => window.__e3.rows().slice(0, 20000).map((r) => r.location));
  await page.evaluate(([c]) => { const g = window.__e3.grid(); g.selectRange({ start: { row: 0, col: c }, end: { row: 19999, col: c } }, { scrollIntoView: true }); }, [locCol]);
  await focusGrid();
  let t0 = Date.now();
  await page.keyboard.press('Control+x');
  await page.waitForSelector('.ssg-copy-range, [class*="copy-range"]', { timeout: 10000 }).catch(() => null);
  out.ctrlX20kWallMs = Date.now() - t0;
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  out.ctrlX20kClipboardLines = clip.split(/\r?\n/).filter((l, i, a) => !(i === a.length - 1 && l === '')).length;
  await page.evaluate(([c]) => { const g = window.__e3.grid(); g.selectCell(60000, c, { scrollIntoView: true }); }, [noteCol]);
  await focusGrid();
  n0 = await timingsCount();
  await page.keyboard.press('Control+v');
  const pasteT = await waitTiming(n0);
  out.paste20k = { keyToFrame: r1(pasteT.keyToFrame), rowsChangeToFrame: r1(pasteT.rowsChangeToFrame) };
  out.paste20kCheck = await page.evaluate((before) => {
    const rows = window.__e3.rows(); let srcEmpty = 0, dstOk = 0;
    for (let i = 0; i < 20000; i += 1) { if (rows[i].location === '') srcEmpty += 1; if (rows[60000 + i].note === before[i]) dstOk += 1; }
    const c = window.__e3.grid().getChanges();
    return { srcEmpty, dstOk, cellCount: c.cellCount, rowsChangeCount: window.__e3.rowsChangeCount };
  }, before);
  n0 = await timingsCount();
  await page.keyboard.press('Control+z');
  out.paste20kUndo = r1((await waitTiming(n0)).keyToFrame);
  out.paste20kUndoCheck = await page.evaluate((before) => {
    const rows = window.__e3.rows(); let srcOk = 0, dstEmpty = 0;
    for (let i = 0; i < 20000; i += 1) { if (rows[i].location === before[i]) srcOk += 1; if (rows[60000 + i].note === '') dstEmpty += 1; }
    return { srcOk, dstEmpty, cellCount: window.__e3.grid().getChanges().cellCount };
  }, before);

  // 8. 5,000 行をまとめて消す(applyRows)→ getChanges / revertChanges
  out.delete5k = await page.evaluate(() => new Promise((res) => {
    const g = window.__e3.grid();
    const rows = window.__e3.rows();
    const keep = new Set(rows.slice(70000, 75000).map((r) => r.id));
    const t0 = performance.now();
    g.applyRows(rows.filter((r) => !keep.has(r.id)));
    const t1 = performance.now();
    requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = () => res({ callMs: t1 - t0, toFrameMs: performance.now() - t0 }); ch.port2.postMessage(null); });
  }));
  await sleep(300);
  out.getChangesAfterDelete = await page.evaluate(() => {
    const g = window.__e3.grid(); const ts = [];
    let c;
    for (let i = 0; i < 3; i += 1) { const t0 = performance.now(); c = g.getChanges(); ts.push(performance.now() - t0); }
    return { ms: ts.map((x) => Math.round(x * 10) / 10), removedCount: c.removedCount, addedCount: c.addedCount, cellCount: c.cellCount, rowCount: c.rowCount, len: window.__e3.rows().length };
  });
  out.revertChanges = await afterFrame((g) => g.revertChanges());
  await sleep(300);
  out.afterRevert = await page.evaluate(() => { const c = window.__e3.grid().getChanges(); return { len: window.__e3.rows().length, rowCount: c.rowCount, addedCount: c.addedCount, removedCount: c.removedCount, cellCount: c.cellCount, order: window.__e3.rows().slice(69999, 70002).map((r) => r.id) }; });

  // 9. 並べ替えの間に入力行へ打つ
  out.sort = await afterFrame((g) => g.applyState({ sort: [{ columnKey: 'name', direction: 'asc' }] }));
  await sleep(500);
  if (cfg.USE_NEW_ROW) {
    const sortAdd = [];
    for (let i = 0; i < 5; i += 1) {
      await page.evaluate(() => window.__e3.grid().focusNewRow());
      await page.keyboard.press('Tab'); // 品名
      await page.keyboard.type(`aa${i}`);
      const n1 = await timingsCount();
      await page.keyboard.press('Enter');
      sortAdd.push(await waitTiming(n1));
    }
    out.sortedAdd = { keyToFrame: sortAdd.map((t) => r1(t.keyToFrame)), median: r1(median(sortAdd.map((t) => t.keyToFrame))) };
    out.sortedAddCheck = await page.evaluate(() => {
      const g = window.__e3.grid(); const rows = window.__e3.rows();
      const added = rows.slice(-5);
      return { addedViewIdx: added.map((r) => g.getViewRowIndex(r.id)), names: added.map((r) => r.name), codes: added.map((r) => r.code), active: g.getActiveCell(), newRowState: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') };
    });
  } else {
    const sortAdd = [];
    for (let i = 0; i < 5; i += 1) {
      const n1 = await timingsCount();
      await page.evaluate((i) => { window.__e3.lastKeyAt = performance.now(); window.__e3.grid().applyRows((prev) => [...prev, { id: `new-s-${i}`, code: `S-${i}`, name: `aa${i}`, category: '', warehouse: '', location: '', unit: '個', bookQty: 0, countQty: null, price: null, countedAt: null, staff: '', status: '未確認', note: '' }]); }, i);
      sortAdd.push(await waitTiming(n1));
    }
    out.sortedAdd = { keyToFrame: sortAdd.map((t) => r1(t.keyToFrame)), median: r1(median(sortAdd.map((t) => t.keyToFrame))) };
  }
  // 並べ替えの間の 1 セル編集
  const sortedEdits = [];
  for (let i = 0; i < 5; i += 1) {
    await page.evaluate(([r, c]) => window.__e3.grid().selectCell(r, c, { scrollIntoView: true }), [300 + i, qtyCol]);
    await focusGrid();
    await page.keyboard.type(String(5 + i));
    const n1 = await timingsCount();
    await page.keyboard.press('Enter');
    sortedEdits.push(await waitTiming(n1));
  }
  out.sortedCellEdit = { median: r1(median(sortedEdits.map((t) => t.keyToFrame))) };

  out.heapAfterOpsMB = await heap();
  out.logs = logs;
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync(path.join(__dirname, `../../perf-${label}.json`), JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
