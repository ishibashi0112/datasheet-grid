const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto('http://localhost:5635/min.html?case=ok'); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(300)
  const click = async (key, col) => { const b = await page.evaluate(({ key, col }) => { const e = document.querySelector(`[role="row"][data-pane="center"][data-row-key="${key}"] [data-ssg-col-key="${col}"]`).getBoundingClientRect(); return { x: e.x + e.width - 10, y: e.y + e.height / 2 } }, { key, col }); await page.mouse.click(b.x, b.y) }
  await click('a1', 'amount'); await page.keyboard.press('Alt+Shift+ArrowUp'); await page.waitForTimeout(200)
  console.log('金額の列で Alt+Shift+↑', JSON.stringify(await page.evaluate(() => window.getGrid().getState().closedTreeRows)))
  await click('a1', 'name'); await page.keyboard.press('Alt+Shift+ArrowUp'); await page.waitForTimeout(200)
  console.log('品名の列で Alt+Shift+↑', JSON.stringify(await page.evaluate(() => window.getGrid().getState().closedTreeRows)))
  // 子の行で Alt+Shift+↑(親を閉じる?)
  await click('a1x', 'name'); await page.keyboard.press('Alt+Shift+ArrowUp'); await page.waitForTimeout(200)
  console.log('子の行で Alt+Shift+↑', JSON.stringify(await page.evaluate(() => window.getGrid().getState().closedTreeRows)))
  // ←/→
  await click('a', 'name'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200)
  console.log('← ', JSON.stringify(await page.evaluate(() => [window.getGrid().getState().closedTreeRows, window.getGrid().getActiveCell()])))
  // ctx.tree の setOpen: ダブルクリックで開閉? (印以外のダブルクリック)
  await browser.close()
})()
