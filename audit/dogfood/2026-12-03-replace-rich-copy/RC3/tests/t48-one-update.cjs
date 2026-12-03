// すべて置換の途中に外から 1 回だけ更新(applyRows)が来る → 更新は残るか / Promise の結果
const L = require('./lib.cjs');
const delay = Number(process.argv[2] ?? 200);
const throttle = Number(process.argv[3] ?? 1);
const count = Number(process.argv[4] ?? 1);
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const res = await page.evaluate(async ([delay, count]) => {
    const h = window.__rc3.handle();
    h.openFind({ query: '(株)', replace: true });
    const t0 = performance.now();
    const p = h.replaceAll('株式会社');
    const updates = [];
    for (let i = 0; i < count; i++) {
      await new Promise((r) => setTimeout(r, delay));
      const ids = [2, 50000 + i]; // 2 は (株) の行、もう 1 つは任意
      h.applyRows((rows) => rows.map((r) => (ids.includes(r.id) ? { ...r, stock: 9000 + i } : r)), { undoable: false });
      updates.push(Math.round(performance.now() - t0));
    }
    const result = await p;
    const t = Math.round(performance.now() - t0);
    await new Promise((r) => setTimeout(r, 300));
    const rows = window.__rc3.rows();
    return { result, t, updates, row2: { maker: rows[1].maker, stock: rows[1].stock }, row50000: { maker: rows[49999].maker, stock: rows[49999].stock }, left: rows.filter((r) => r.maker.includes('(株)')).length, msg: document.querySelector('.ssg-find-bar-message')?.textContent };
  }, [delay, count]);
  console.log(`delay ${delay} x${count} CPU ${throttle}x`, JSON.stringify(res));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
