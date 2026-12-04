const { launch, checkDecorations, sleep } = require('./helpers.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5671/';
  const { browser, page, logs } = await launch({ url });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('auto'); });
  await sleep(300);
  for (const n of [0, 200, 1200]) {
    // 1 セルずつの飾り(n 個)。名札はなし
    await page.evaluate((n) => {
      const rows = window.__app.rows();
      const cols = ['q1', 'q2', 'q3', 'q4', 'memo'];
      const list = [];
      for (let i = 0; i < n; i++) {
        const r = rows[(i * 7) % rows.length];
        list.push({ id: `cell-${i}`, rowKeys: [r.code], columnKeys: [cols[i % cols.length]], color: '#7c3aed', fill: true });
      }
      window.__app.setExtra(list);
    }, n);
    await sleep(800);
    const c = await checkDecorations(page);
    console.log(`n=${n} frames in DOM`, await page.evaluate(() => document.querySelectorAll('.ssg-range-decoration').length), 'check', c.checkedFrames, c.problems.length);
    // スクロールの速さ(フレームの間隔)
    const r = await page.evaluate(async () => {
      const s = document.querySelector('.ssg-scroll-container');
      const times = [];
      let last = performance.now();
      for (let i = 0; i < 120; i++) {
        s.scrollTop += 60;
        await new Promise((res) => requestAnimationFrame(res));
        const now = performance.now();
        times.push(now - last);
        last = now;
      }
      s.scrollTop = 0;
      times.sort((a, b) => a - b);
      return { median: times[60].toFixed(1), p95: times[114].toFixed(1), max: times[119].toFixed(1) };
    });
    console.log(`   scroll frame ms`, JSON.stringify(r));
    // 飾りを変える時間(全部の id の範囲を 1 行ずらす)
    const t = await page.evaluate(async () => {
      const t0 = performance.now();
      window.__app.setExtra((prev) => prev.map((d) => ({ ...d, rowKeys: [window.__app.rows()[(window.__app.rows().findIndex((r) => r.code === d.rowKeys[0]) + 1) % 600].code] })));
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      return (performance.now() - t0).toFixed(1);
    });
    console.log(`   update all ${n} decorations → 2 frames ms`, t);
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
