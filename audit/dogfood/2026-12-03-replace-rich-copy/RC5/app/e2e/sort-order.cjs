// 並べ替え中の置換の順を詳しく
const { open } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=signal`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const init = await app(() => window.__app.rows())
  const memo = new Map(init.map((r) => [r.id, r.memo]))
  console.log([26, 27, 35, 38, 41, 44, 56, 71, 72].map((id) => `${id}:${memo.get(id)}`).join(' | '))
  await app(() => window.__app.grid().applyState({ sort: [{ columnKey: 'memo', direction: 'asc' }] }))
  await page.waitForTimeout(300)
  await page.click('.ssg-body-row[data-row-index="0"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
  // 画面の順(検索の当たりの順)を ↓ で 12 回たどる
  const order = []
  for (let i = 0; i < 12; i++) {
    order.push(await app(() => document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key') + '@' + document.querySelector('.ssg-find-mark--current')?.closest('[data-row-index]')?.getAttribute('data-row-index')))
    await page.keyboard.press('Enter'); await page.waitForTimeout(80)
  }
  console.log('検索の当たりの順(行キー@画面の行)', order.join(' '))
  await page.keyboard.press('Shift+Enter')
  for (let i = 0; i < 11; i++) { await page.keyboard.press('Shift+Enter'); await page.waitForTimeout(50) }
  console.log('先頭へ戻った', await app(() => document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key')), await page.textContent('.ssg-find-bar-count'))
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社')
  const seq = []
  for (let i = 0; i < 6; i++) {
    const cur = await app(() => document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]')?.getAttribute('data-row-key') + '@' + document.querySelector('.ssg-find-mark--current')?.closest('[data-row-index]')?.getAttribute('data-row-index'))
    const before = await app(() => window.__app.rows())
    await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    const after = await app(() => window.__app.rows())
    const ch = after.filter((r, j) => r.memo !== before[j].memo).map((r) => r.id)
    const newPos = await app((id) => document.querySelector(`.ssg-body-row[data-row-key="${id}"]`)?.getAttribute('data-row-index') ?? '(見えない)', ch[0])
    seq.push(`カレント ${cur} → 置換 ${ch} (新しい位置 ${newPos})`)
  }
  console.log(seq.join('\n'))
  await browser.close()
})()
