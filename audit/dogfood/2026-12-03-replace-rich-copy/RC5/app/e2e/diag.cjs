// 開発時の Solid の診断を集める(いろいろな操作を一通り)
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const mark = (s) => logs.push(`### ${s}`)
  const cell = (r, c) => `[data-row-key="${r}"] [data-ssg-col-key="${c}"]`
  mark('検索と置換')
  await page.click(cell(1, 'item')); await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(300)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  mark('すべて置換'); await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(500)
  mark('Esc → 元に戻す'); await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  mark('やり直す'); await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(300)
  mark('範囲だけ'); await page.click(cell(3, 'borrower')); await page.click(cell(15, 'memo'), { modifiers: ['Shift'] }); await page.keyboard.press('Control+h'); await page.keyboard.press('Control+a'); await page.keyboard.type('ケース付き'); await page.waitForTimeout(300); await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.press('Control+a'); await page.keyboard.type('ケースあり'); await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(500)
  mark('選択の列'); await page.click('input[aria-label="検索文字列"]', { clickCount: 3 }); await page.keyboard.type('総務部'); await page.waitForTimeout(300); await page.click('input[aria-label="置換後の文字"]', { clickCount: 3 }); await page.keyboard.type('管理部'); await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(500)
  mark('スクロール'); await page.mouse.move(600, 500); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 9000); await page.waitForTimeout(100) } await page.mouse.wheel(0, -1e6); await page.waitForTimeout(300)
  mark('コピー / 切り取り / 貼り付け'); await page.keyboard.press('Escape'); await page.click(cell(2, 'borrower')); await page.click(cell(4, 'memo'), { modifiers: ['Shift'] }); await page.keyboard.press('Control+c'); await page.waitForTimeout(200); await page.click(cell(20, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(200)
  await page.click(cell(8, 'memo')); await page.keyboard.press('Control+x'); await page.click(cell(9, 'memo')); await page.keyboard.press('Control+v'); await page.waitForTimeout(200)
  mark('並べ替え / 絞り込み'); await app(() => window.__app.grid().applyState({ sort: [{ columnKey: 'memo', direction: 'asc' }] })); await page.waitForTimeout(300); await app(() => window.__app.grid().applyState({ sort: [], filters: { columnFilters: { dept: { kind: 'set', values: ['hr'] } } } })); await page.waitForTimeout(300); await app(() => window.__app.grid().applyState({ filters: { columnFilters: {} } })); await page.waitForTimeout(300)
  mark('保存'); await page.click('[data-testid=save]'); await page.waitForTimeout(900)
  mark('表を隠す / 出す'); await page.keyboard.press('Control+h'); await page.waitForTimeout(100); await page.click('[data-testid=toggle-grid]'); await page.waitForTimeout(300); await page.click('[data-testid=toggle-grid]'); await page.waitForTimeout(500)
  mark('ダーク'); await page.click('[data-testid=dark]'); await page.waitForTimeout(300)
  if (mode === 'store') { mark('store を直接'); await app(() => window.__app.mutateStore((rows) => { rows[0].memo = '直接' })); await page.waitForTimeout(300) }
  const out = []
  for (const l of logs) { if (l.includes('[vite]')) continue; if (l.startsWith('###')) { out.push(l); continue } const m = l.match(/\[([A-Z_]{6,})\] (effect "[^"]+"|[^\n]{0,100})/); out.push(m ? `  ${m[1]} ${m[2]}` : '  ' + l.slice(0, 200)) }
  console.log(out.join('\n'))
  await browser.close()
})()
