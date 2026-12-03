// copyHeaders のコピーをこのグリッドへ貼り直す(すぐ / 編集の後 / 並べ替えの後)
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
function diff(a, b) {
  const out = []
  for (let i = 0; i < a.length; i++) for (const k of Object.keys(a[i])) if (a[i][k] !== b[i][k]) out.push({ id: a[i].id, k, from: a[i][k], to: b[i][k] })
  return out
}
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const snap = () => app(() => window.__app.rows())
  const cell = (r, c) => `[data-row-key="${r}"] [data-ssg-col-key="${c}"]`
  // 1) 貸出先〜部署 × 行 2〜3 をコピー → 行 20 の貸出先へすぐ貼る
  let s0 = await snap()
  await page.click(cell(2, 'borrower')); await page.click(cell(3, 'dept'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
  await page.click(cell(10, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  console.log('すぐ貼る:', JSON.stringify(diff(s0, await snap())))
  // 2) コピー → ほかのセルを編集 → 貼る
  s0 = await snap()
  await page.click(cell(2, 'borrower')); await page.click(cell(3, 'dept'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
  await page.click(cell(5, 'memo')); await page.keyboard.type('編集'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  await page.click(cell(12, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  console.log('編集の後に貼る:', JSON.stringify(diff(s0, await snap())))
  // 3) コピー → 検索と置換 → 貼る
  s0 = await snap()
  await page.click(cell(2, 'borrower')); await page.click(cell(3, 'dept'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
  await page.keyboard.press('Control+h'); await page.keyboard.type('ケース付き'); await page.waitForTimeout(300)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('ケースあり'); await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(600)
  await page.click(cell(14, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  const d3 = diff(s0, await snap())
  console.log('置換の後に貼る:', JSON.stringify(d3.filter((x) => x.k !== 'memo')), 'memo の変化', d3.filter((x) => x.k === 'memo').length)
  // 4) コピー → 並べ替え → 貼る(見出しも値として入る、と書いてある)
  s0 = await snap()
  await page.click(cell(2, 'borrower')); await page.click(cell(3, 'dept'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
  await app(() => window.__app.grid().applyState({ sort: [{ columnKey: 'lendNo', direction: 'desc' }] })); await page.waitForTimeout(300)
  await app(() => window.__app.grid().applyState({ sort: [] })); await page.waitForTimeout(300)
  await page.click(cell(16, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  console.log('並べ替えて戻した後に貼る:', JSON.stringify(diff(s0, await snap())))
  // 5) 切り取り → 貼る(見出しは入らない)
  s0 = await snap()
  await page.click(cell(30, 'memo')); await page.click(cell(31, 'memo'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+x'); await page.waitForTimeout(200)
  await page.click(cell(40, 'memo')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
  console.log('切り取り → 貼る:', JSON.stringify(diff(s0, await snap())))
  console.log('getChanges', JSON.stringify(await app(() => { const c = window.__app.grid().getChanges(); return { rows: c.rowCount, cells: c.cellCount } })))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
