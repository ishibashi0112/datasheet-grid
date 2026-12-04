// 英語の画面に日本語が残っていないか(グリッドが出す文字・属性)
const { open, shot } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scanFn = () => {
  const re = /[　-〿぀-ヿ一-鿿！-～]/;
  const hits = [];
  const data = new Set(window.__rd2.rows().map((r) => r.nameJa).concat(window.__rd2.baseline().map((r) => r.nameJa)));
  const isData = (t) => [...data].some((d) => t.includes(d)) || t.includes('佐藤');
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('[data-testid=toolbar], h1, header')) continue;
    for (const a of ['aria-label', 'aria-description', 'title', 'data-ssg-tooltip', 'placeholder', 'aria-roledescription', 'aria-valuetext']) {
      const v = el.getAttribute(a);
      if (v && re.test(v) && !isData(v)) hits.push(`${a}="${v}" <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
    for (const n of el.childNodes) if (n.nodeType === 3 && re.test(n.textContent) && !isData(n.textContent)) hits.push(`text "${n.textContent.trim()}" in <${el.tagName.toLowerCase()} class="${el.className}">`);
  }
  return [...new Set(hits)];
};
(async () => {
  const { browser, page, logs } = await open('/');
  const all = new Set();
  const scan = async (label) => { const h = await page.evaluate(scanFn); h.forEach((x) => all.add(`${label}: ${x}`)); };
  await scan('initial');
  await page.click('[data-testid=showOriginal]');
  await page.click('[data-testid=moving]');
  await sleep(500);
  const next = page.locator('.ssg-bar-diff-nav-btn').nth(1);
  for (let i = 0; i < 8; i++) await next.click();
  await sleep(300);
  await scan('nav');
  // ツールチップ(▲ ▼・変更のセル・削除の行・追加の行の行番号)
  const hov = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) { const b = await l.boundingBox(); if (b) { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await sleep(900); } } };
  const tips = [];
  for (const sel of ['.ssg-bar-diff-nav-btn >> nth=0', '.ssg-bar-diff-nav-btn >> nth=1', '.ssg-body-cell--unsaved', '.ssg-row-header-cell--removed', '.ssg-row-header-cell--unsaved', '.ssg-range-decoration']) {
    await hov(sel);
    tips.push(sel + ' => ' + (await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], .ssg-tooltip')].map((e) => e.textContent).join(' | '))));
    await scan('hover ' + sel);
  }
  console.log(tips.join('\n'));
  // 列メニュー・フィルター・ツールパネル
  await page.hover('[role=columnheader][data-ssg-col-key="warehouse"]');
  await page.click('button[aria-label="Column menu for Warehouse"]');
  await sleep(400); await scan('column menu');
  await page.getByRole('menuitem', { name: /Manage filters/ }).click().catch(() => {});
  await sleep(1200); await scan('tool panel');
  await shot(page, 'en-toolpanel');
  await page.keyboard.press('Escape'); await sleep(300);
  // 選択範囲
  await page.locator('.ssg-body-cell[data-ssg-col-key="qty"]').nth(2).click();
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await sleep(300); await scan('selection');
  // 読み上げの名前: 削除の行・追加の行の行番号
  console.log('a11y:', JSON.stringify(await page.evaluate(() => ({
    removedHeader: document.querySelector('.ssg-row-header-cell--removed')?.textContent,
    addedHeader: document.querySelector('.ssg-row-header-cell--added')?.getAttribute('aria-description'),
    changedHeader: document.querySelector('.ssg-row-header-cell--unsaved')?.getAttribute('aria-description'),
    changedCell: document.querySelector('.ssg-body-cell--unsaved')?.getAttribute('aria-description'),
    decoCell: [...document.querySelectorAll('.ssg-body-cell[aria-description]')].map((c) => c.getAttribute('aria-description')).filter((d) => /Recount|Price|佐藤/.test(d)).slice(0, 3),
    grid: document.querySelector('[role=grid]')?.getAttribute('aria-label'),
  }))));
  console.log('--- CJK hits ---\n' + [...all].join('\n'));
  console.log(logs.join('\n'));
  await browser.close();
})();
