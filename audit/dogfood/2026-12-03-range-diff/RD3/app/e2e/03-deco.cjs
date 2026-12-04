// 範囲の飾り: 警告・位置・見た目
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?deco=all', dsf: Number(process.env.DSF || 1) });
  await sleep(1000);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(800);
  console.log('decorations in DOM:', await page.locator('.ssg-range-decoration').count());
  // 最初の補正のある行へ
  const target = await page.evaluate(() => {
    const c = window.__app.corrections();
    const name = c.find((x) => x.columnKey === 'name');
    const price = c.find((x) => x.columnKey === 'price');
    return { name, price, first: c.slice(0, 5) };
  });
  console.log(JSON.stringify(target));
  for (const [label, t] of [['price', target.price], ['name', target.name]]) {
    await page.evaluate((code) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(code), { align: 'center' }); }, t.code);
    await sleep(600);
    const info = await page.evaluate(({ code, key }) => {
      const cell = document.querySelector(`[data-row-key="${code}"] [data-col-key="${key}"], [data-row-key="${code}"][data-col-key="${key}"]`);
      const deco = document.querySelector(`[data-ssg-range-decoration="fix:${code}:${key}"]`);
      const label = deco?.querySelector('.ssg-range-decoration-label') ?? null;
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
      return { cell: r(cell), deco: r(deco), label: r(label), labelText: label?.textContent, decoHTML: deco?.outerHTML.slice(0, 400), cellAttrs: cell ? [...cell.attributes].map(a => a.name + '=' + a.value).join(' ') : null };
    }, { code: t.code, key: t.columnKey });
    console.log(label, JSON.stringify(info));
    await shot(page, `03-deco-${label}`);
  }
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
