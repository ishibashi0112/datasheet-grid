const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('議事録', { delay: 50 });
  await page.waitForTimeout(5000);
  // 親(子を持つ行)の集計を、2 つの考え方で比べる。見えている行を全部なめる。
  const res = await page.evaluate(async () => {
    const A = window.__expected({}).out;
    const B = window.__expected({ filteredParentAsLeaf: true }).out;
    const byIdA = new Map(A.map((e) => [e.id, e]));
    const byIdB = new Map(B.map((e) => [e.id, e]));
    const g = window.__t2.grid();
    // スクロールしながら DOM の集計の文字を集める
    let okA = 0, okB = 0, diffCases = 0, n = 0;
    const sc = document.querySelector('.ssg-scroll-container');
    for (let top = 0; top < Math.min(sc.scrollHeight, 36 * 4000); top += 36 * 30) {
      sc.scrollTop = top;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const el of document.querySelectorAll('.ssg-body-row[data-pane="center"]')) {
        const k = el.dataset.rowKey;
        const a = byIdA.get(k), b = byIdB.get(k);
        if (!a || !b) continue;
        const got = el.querySelector('[data-ssg-col-key="modifiedAt"]').textContent.replace(/^最大/, '').trim();
        const gotS = el.querySelector('[data-ssg-col-key="size"]').textContent.trim();
        n++;
        if (a.mtimeText !== b.mtimeText || a.sizeText !== b.sizeText) {
          diffCases++;
          if (got === a.mtimeText && gotS === a.sizeText) okA++;
          if (got === b.mtimeText && gotS === b.sizeText) okB++;
        }
      }
    }
    return { n, diffCases, okA, okB };
  });
  console.log(JSON.stringify(res));
  await browser.close();
})();
