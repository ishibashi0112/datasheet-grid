// 最小再現: 一覧を開いたまま表を縦に送って、編集中のセルを見えない所へ出す
const { open, shot } = require('./lib.cjs');
const base = process.argv[2]; const tag = process.argv[3]; const key = process.argv[4] ?? 'b';
(async () => {
  const { browser, page } = await open(base + '?case=scroll', { viewport: { width: 800, height: 600 } });
  const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="8"] [data-ssg-col-key="${key}"]`).first();
  await cell.click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  const r = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor'); const h = document.querySelector('.ssg-root')?.getBoundingClientRect(); const f = (el) => el ? Math.round(el.getBoundingClientRect().top) : null; return { popTop: f(p), editorTop: f(e), gridTop: Math.round(h.top) }; });
  const a = await r();
  await page.mouse.move(500, 350);
  for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(120); }
  await page.waitForTimeout(300);
  const b = await r();
  console.log(tag, key, JSON.stringify({ open: a, afterScroll: b }), await shot(page, `m03-${tag}-${key}`));
  await browser.close();
})();
