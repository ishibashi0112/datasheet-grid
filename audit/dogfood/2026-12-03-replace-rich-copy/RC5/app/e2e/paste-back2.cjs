// copyHeaders のコピーを貼り直すとき、どの操作を挟むと見出しの行が値として入るか
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
function diff(a, b) {
  const out = []
  for (let i = 0; i < a.length; i++) for (const k of Object.keys(a[i])) if (a[i][k] !== b[i][k]) out.push(`${a[i].id}.${k}:${a[i][k]}→${b[i][k]}`)
  return out
}
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const snap = () => app(() => window.__app.rows())
  const cell = (r, c) => `[data-row-key="${r}"] [data-ssg-col-key="${c}"]`
  const only = process.argv[4] ? process.argv[4].split(',') : null
  const cases = {
    'なにもしない': async () => {},
    'Esc を押す': async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(100) },
    '別のセルを押すだけ': async () => { await page.click(cell(8, 'memo')); await page.waitForTimeout(100) },
    'F2 で編集を始めて Esc': async () => { await page.click(cell(8, 'memo')); await page.keyboard.press('F2'); await page.waitForTimeout(100); await page.keyboard.press('Escape'); await page.waitForTimeout(100) },
    '別の行のセルを打ち直す': async () => { await page.click(cell(5, 'memo')); await page.keyboard.type('編集'); await page.keyboard.press('Enter'); await page.waitForTimeout(200) },
    'コピーした範囲のセルを打ち直す': async () => { await page.click(cell(2, 'borrower')); await page.keyboard.type('山田 次郎'); await page.keyboard.press('Enter'); await page.waitForTimeout(200) },
    'Delete で別のセルを空に': async () => { await page.click(cell(6, 'memo')); await page.keyboard.press('Delete'); await page.waitForTimeout(200) },
    '置換を 1 件': async () => { await page.keyboard.press('Control+h'); await page.keyboard.type('ケース付き'); await page.waitForTimeout(300); await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('ケースあり'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.keyboard.press('Escape') },
    'すべて置換': async () => { await page.keyboard.press('Control+h'); await page.keyboard.type('ケース付き'); await page.waitForTimeout(300); await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('ケースあり'); await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(600) },
    '保存(markChangesSaved)だけ': async () => { await page.click(cell(5, 'memo')); await page.keyboard.type('編集'); await page.keyboard.press('Enter'); await page.waitForTimeout(100); await page.click(cell(1, 'lendNo')); await page.keyboard.press('Control+c'); await page.waitForTimeout(100) },
    '大きくスクロール': async () => { await page.mouse.move(600, 500); await page.mouse.wheel(0, 20000); await page.waitForTimeout(300); await page.mouse.wheel(0, -1e6); await page.waitForTimeout(300) },
    '元に戻す(別の編集を)': async () => { await page.click(cell(5, 'memo')); await page.keyboard.type('編集'); await page.keyboard.press('Enter'); await page.waitForTimeout(100); await page.keyboard.press('Control+z'); await page.waitForTimeout(200) },
  }
  for (const [name, between] of Object.entries(cases)) {
    if (name === '保存(markChangesSaved)だけ') continue
    if (only && !only.includes(name)) continue
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    await page.click(cell(2, 'borrower')); await page.click(cell(3, 'dept'), { modifiers: ['Shift'] })
    await page.keyboard.press('Control+c'); await page.waitForTimeout(200)
    await between()
    const s0 = await snap()
    await page.click(cell(20, 'borrower')); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
    const d = diff(s0, await snap())
    const headerAsValue = d.some((x) => x.includes('→貸出先') || x.includes('→部署'))
    console.log(`[${name}] 見出しが値に: ${headerAsValue ? 'はい' : 'いいえ'} ${d.join(' | ')}`)
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
