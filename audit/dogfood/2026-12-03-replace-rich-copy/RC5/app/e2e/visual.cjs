// 見た目: 置換の段・「選んだ範囲だけ」の薄い色(固定列をまたぐ)・知らせ・ダーク
const { open, shot } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
const tag = process.argv[3] || 'dev'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=signal`, { dpr: 2 })
  for (const dark of [false, true]) {
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    if (dark) { await page.click('[data-testid=dark]'); await page.waitForTimeout(300) }
    // 範囲: 貸出番号(固定列)〜メモ × 行 3〜12
    await page.click('[data-row-key="3"] [data-ssg-col-key="lendNo"]')
    await page.click('[data-row-key="12"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
    await page.keyboard.press('Control+h')
    await page.click('.ssg-find-bar-check input')
    await page.click('input[aria-label="検索文字列"]')
    await page.keyboard.type('0')
    await page.waitForTimeout(400)
    await page.click('input[aria-label="置換後の文字"]')
    await page.keyboard.type('O')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    const ov = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bg: getComputedStyle(e).backgroundColor, pane: e.closest('[data-pane]')?.getAttribute('data-pane') ?? e.parentElement.className } }))
    console.log(dark ? 'ダーク' : 'ライト', '薄い色', JSON.stringify(ov), '知らせ', await page.textContent('.ssg-find-bar-message'), '件数', await page.textContent('.ssg-find-bar-count'))
    await shot(page, `visual-${tag}-${dark ? 'dark' : 'light'}`, { clip: { x: 0, y: 60, width: 1400, height: 560 } })
    // 横にスクロールして固定列の下へ中央の薄い色が潜るか
    await page.mouse.move(700, 500); await page.mouse.wheel(300, 0); await page.waitForTimeout(300)
    await shot(page, `visual-${tag}-${dark ? 'dark' : 'light'}-hscroll`, { clip: { x: 0, y: 60, width: 1400, height: 560 } })
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]')).join('\n').slice(0, 2000))
  await browser.close()
})()
