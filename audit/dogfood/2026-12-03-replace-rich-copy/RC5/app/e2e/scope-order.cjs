// 「選んだ範囲だけ」: 範囲 → Ctrl+H → 打つ → チェック の順と、範囲 → Ctrl+H → チェック → 打つ の順
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  const bar = () => app(() => { const b = document.querySelector('.ssg-bottom-bar, [class*="bottom"]'); return [...document.querySelectorAll('[class*="bar"]')].map((e) => e.className).filter((c) => /bottom/.test(c)).join('|') })
  const sel = () => app(() => document.querySelectorAll('.ssg-body-cell[aria-selected="true"]').length)
  const footer = () => app(() => { const all = [...document.querySelectorAll('*')].filter((e) => /^範囲 /.test(e.textContent?.trim() || '') && e.children.length === 0); return all.map((e) => e.textContent).join(',') })
  for (const order of ['type-then-check', 'check-then-type']) {
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    await page.click('[data-row-key="3"] [data-ssg-col-key="borrower"]')
    await page.click('[data-row-key="15"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
    console.log(order, '範囲を選んだ後', await footer(), '選ばれたセル', await sel())
    await page.keyboard.press('Control+h')
    await page.waitForTimeout(200)
    console.log('  Ctrl+H の後', await footer(), await sel())
    if (order === 'type-then-check') {
      await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
      console.log('  打った後', await footer(), await sel())
      await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
    } else {
      await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
      console.log('  チェックの後', await footer(), await sel(), await app(() => document.querySelector('.ssg-find-bar-check input').checked))
      await page.click('input[aria-label="検索文字列"]')
      await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
    }
    console.log('  最後', await footer(), await sel(), 'チェック', await app(() => document.querySelector('.ssg-find-bar-check input').checked), '件数', await page.textContent('.ssg-find-bar-count'), '知らせ', await page.textContent('.ssg-find-bar-message'), '薄い色', await app(() => document.querySelectorAll('.ssg-find-scope-overlay').length))
    await shot(page, `scope-order-${mode}-${order}`)
  }
  // 検索の文字を先に入れてから範囲を選び、チェック
  await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
  await page.click('[data-row-key="3"] [data-ssg-col-key="borrower"]')
  await page.click('[data-row-key="15"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
  console.log('打つ → 範囲 → チェック', await footer(), await sel(), 'チェック', await app(() => document.querySelector('.ssg-find-bar-check input').checked), '件数', await page.textContent('.ssg-find-bar-count'), '知らせ', await page.textContent('.ssg-find-bar-message'), '薄い色', await app(() => document.querySelectorAll('.ssg-find-scope-overlay').length))
  await shot(page, `scope-order-${mode}-type-range-check`)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
